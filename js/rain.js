// The rain of the last two hours over the map, from the weather radars, where it should go
// in the next one, and with it the
// lightning seen by the Meteosat satellite. Nothing is asked for until it is turned on.
// The first that answers. Both have the same kind of index and pictures, but only LibreWXR
// has the radars of Protezione Civile as they are, and an estimate of the next hour. It is
// the free service of one person, so it may be missing. `zoom` is the most detail to ask for.
const RAIN_SOURCES = [
    { name: 'LibreWXR', link: 'https://librewxr.net/', index: 'https://api.librewxr.net/public/weather-maps.json', zoom: 9,
        from: { name: 'Protezione Civile, OPERA and others', link: 'https://github.com/JoshuaKimsey/LibreWXR#data-sources' } },
    { name: 'RainViewer', link: 'https://www.rainviewer.com/', index: 'https://api.rainviewer.com/public/weather-maps.json', zoom: 7 }
];
const RAIN_WAIT = 8000; // milliseconds for an answer
const RAIN_OLD = 40 * 60000; // a source whose last picture is older than this is not working
const RAIN_FRESH = 5 * 60000; // milliseconds before it looks for new pictures
const RAIN_PLAY = 450; // milliseconds for each picture
const RAIN_REST = 4; // the last one stays as long as so many
// Lightning comes as one picture of the whole area every five minutes, up to about ten
// minutes late. A point is about 2 km wide, as in the data.
const FLASHES = { south: 40, north: 46, west: 6, east: 13.5, width: 420, every: 5 * 60000, back: 4 };
const FLASH_COLOR = [122, 24, 178];

// A picture of the lightning in the five minutes to a time, or null if there is none yet
function flashPicture(time) {
    const project = (lat, lon) => L.CRS.EPSG3857.project(L.latLng(lat, lon));
    const [low, high] = [project(FLASHES.south, FLASHES.west), project(FLASHES.north, FLASHES.east)];
    const height = Math.round(FLASHES.width * (high.y - low.y) / (high.x - low.x));
    return new Promise(done => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => done(image);
        image.onerror = () => done(null);
        image.src = 'https://view.eumetsat.int/geoserver/wms?' + new URLSearchParams({
            service: 'WMS', version: '1.3.0', request: 'GetMap', layers: 'mtg_fd:li_afa', styles: '', format: 'image/png', transparent: true,
            crs: 'EPSG:3857', bbox: [low.x, low.y, high.x, high.y].map(Math.round), width: FLASHES.width, height: height,
            time: new Date(time).toISOString().slice(0, 19) + 'Z'
        });
    });
}

// The index of the first source that works
function rainIndex(sources) {
    const [source, ...others] = sources;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), RAIN_WAIT);
    return fetch(source.index, { signal: stop.signal }).then(response => {
        if (!response.ok) throw new Error(source.name + ': ' + response.status);
        return response.json();
    }).then(({ host, radar: { past, nowcast } }) => {
        if (!past.length || Date.now() - past[past.length - 1].time * 1000 > RAIN_OLD) throw new Error(source.name + ': no radar');
        return { source: source, host: host, past: past, next: nowcast || [] };
    }).catch(error => {
        if (others.length) return rainIndex(others);
        throw error;
    }).finally(() => clearTimeout(timer));
}

// The lightning of the ten minutes to a time, as the pictures of the radar are ten minutes
// apart, in one colour that the rain does not have. For the last ones it may be a little
// older: `until` tells. Null if nothing came.
function flashesAt(time) {
    const last = Math.floor(time / FLASHES.every) * FLASHES.every;
    const times = Array.from({ length: FLASHES.back }, (none, i) => last - i * FLASHES.every);
    return Promise.all(times.map(flashPicture)).then(images => {
        const first = images.findIndex(Boolean);
        if (first < 0) return null;
        const canvas = document.createElement('canvas');
        canvas.width = images[first].width;
        canvas.height = images[first].height;
        const pen = canvas.getContext('2d');
        images.slice(first, first + 2).filter(Boolean).forEach(image => pen.drawImage(image, 0, 0));
        const picture = pen.getImageData(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < picture.data.length; i += 4) {
            if (!picture.data[i + 3]) continue;
            // From light yellow to red: the less blue and green, the more flashes
            const many = 1 - (picture.data[i + 1] + picture.data[i + 2]) / 510;
            picture.data.set(FLASH_COLOR, i);
            picture.data[i + 3] = 255 * Math.min(1, .45 + .55 * many);
        }
        pen.putImageData(picture, 0, 0);
        return { until: times[first], url: canvas.toDataURL() };
    });
}

// The bar at the bottom of the map, as that of the wind, with the time of the picture
Vue.component('rain-map', {
    props: ['on'],
    data: () => ({ status: 'loading', times: [], latest: 0, source: RAIN_SOURCES[0], step: 0, playing: false, until: undefined, now: Date.now(), strikes: 'https://map.blitzortung.org/' }), // loading | ready | error
    template: `
        <div v-show="on" class="wind-bar rain-bar" role="group" aria-label="Rain and lightning on the map" v-on:keydown.stop>
            <div v-if="status === 'error'">The radar did not load. <button type="button" class="retry" v-on:click="load">Retry</button></div>
            <div v-else-if="status === 'loading'" role="status"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading radar…</div>
            <template v-else>
                <button type="button" class="play" v-bind:aria-label="playing ? 'Pause' : 'Play the rain'" v-on:click="playing = !playing"><i class="bi" v-bind:class="playing ? 'bi-pause-fill' : 'bi-play-fill'" aria-hidden="true"></i></button>
                <div class="when">
                    <div><strong>{{ clock(times[step]) }}, <template v-if="ahead">+{{ age }}</template><template v-else><span class="minus">−</span>{{ age }}<span class="ago"> ago</span></template></strong> <span v-if="estimate" class="estimate">estimate</span> <span v-else class="flashes"><i class="bi bi-lightning-fill" aria-hidden="true"></i> {{ lightning }} <a v-bind:href="strikes" target="_blank" rel="noopener" title="Every strike as it happens, on Blitzortung.org">Live strikes</a></span></div>
                    <input type="range" min="0" v-bind:max="times.length - 1" v-bind:value="step" aria-label="Time of the radar" v-bind:aria-valuetext="label" v-on:input="playing = false; step = Number($event.target.value)">
                    <div v-if="latest < times.length - 1" class="days" aria-hidden="true"><i v-bind:style="{left: latest / (times.length - 1) * 100 + '%'}"></i></div>
                    <div class="credits">Weather data by <a v-bind:href="source.link" target="_blank" rel="noopener">{{ source.name }}</a><template v-if="source.from"> (<a v-bind:href="source.from.link" target="_blank" rel="noopener">{{ source.from.name }}</a>)</template>, lightning by <a href="https://view.eumetsat.int/" target="_blank" rel="noopener">EUMETSAT</a></div>
                </div>
            </template>
        </div>`,
    computed: {
        age() {
            const minutes = Math.abs(Math.round((this.now - this.times[this.step]) / 60000));
            return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
        },
        ahead() { return this.times[this.step] > this.now; },
        // After the last picture of the radars
        estimate() { return this.step > this.latest; },
        label() { return this.clock(this.times[this.step]) + ', ' + (this.ahead ? 'in ' + this.age : this.age + ' ago') + (this.estimate ? ', estimate' : ''); },
        lightning() {
            return this.until === undefined ? 'loading' : this.until === null ? 'no data' : 'to ' + this.clock(this.until);
        }
    },
    watch: {
        on(on) {
            this.playing = false;
            this.map.getContainer().classList.toggle('rainy', on);
            if (!on) return this.clear();
            this.now = Date.now();
            if (this.old()) this.load();
            else {
                this.step = this.latest;
                this.show();
            }
        },
        step() { this.show(); },
        playing(playing) {
            clearInterval(this.player);
            this.rest = 0;
            if (!playing) return;
            if (this.step === this.times.length - 1) this.rest = RAIN_REST;
            this.times.forEach(this.frame);
            this.player = setInterval(this.next, RAIN_PLAY);
        }
    },
    methods: {
        attach(map) {
            this.map = map;
            this.frames = {};
            // The map of Blitzortung on the same area. Its zoom counts one less.
            const aim = () => {
                const { lat, lng } = map.getCenter();
                this.strikes = 'https://map.blitzortung.org/#' + [map.getZoom() - 1, lat.toFixed(3), lng.toFixed(3)].join('/');
            };
            map.on('moveend', aim);
            aim();
            [['rain', 250], ['flashes', 251]].forEach(([name, level]) => { map.createPane(name).style.zIndex = level; }); // the tiles are at 200
            map.getContainer().appendChild(this.$el);
            L.DomEvent.disableClickPropagation(this.$el);
            L.DomEvent.disableScrollPropagation(this.$el);
            // New pictures while it is on and in view, but not while it plays
            this.watcher = setInterval(() => {
                if (!this.on || document.hidden) return;
                this.now = Date.now();
                if (this.status === 'ready' && !this.playing && this.old()) this.load();
            }, 30000);
        },
        clock(time) { return italian(time, { hour: '2-digit', minute: '2-digit' }); },
        old() { return this.status !== 'ready' || Date.now() - this.asked > RAIN_FRESH; },
        load() {
            // The pictures stay while it looks for new ones
            const atLatest = this.step === this.latest;
            const seen = this.times[this.step];
            if (this.status !== 'ready') this.status = 'loading';
            this.asked = Date.now();
            rainIndex(RAIN_SOURCES).then(({ source, host, past, next }) => {
                // An estimate has the address that the real picture of that time will have: the
                // time it was made at keeps them apart
                const made = past[past.length - 1].time;
                const picture = after => ({ path }) => host + path + '/512/{z}/{x}/{y}/2/1_1.png' + after;
                const pictures = past.map(picture('')).concat(next.map(picture('?made=' + made)));
                const times = past.concat(next).map(({ time }) => time * 1000);
                this.pictures = {};
                times.forEach((time, i) => { this.pictures[time] = pictures[i]; });
                Object.values(this.frames).filter(frame => frame.picture !== this.pictures[frame.time]
                    // Lightning that was late may have come
                    || !frame.estimate && (!frame.until || frame.until < frame.time - FLASHES.every)).forEach(frame => this.drop(frame.time));
                this.source = source;
                this.times = times;
                this.latest = past.length - 1;
                this.step = atLatest || !times.includes(seen) ? this.latest : times.indexOf(seen);
                this.status = 'ready';
                this.now = Date.now();
                this.show();
            }).catch(() => { if (this.status !== 'ready') this.status = 'error'; });
        },
        // The layers of a time, there but not in view
        frame(time) {
            if (this.frames[time]) return this.frames[time];
            const frame = this.frames[time] = { time: time, picture: this.pictures[time], estimate: time > this.times[this.latest], ready: false, until: undefined, flashes: null };
            frame.rain = L.tileLayer(frame.picture, {
                pane: 'rain', opacity: 0, tileSize: 512, zoomOffset: -1, maxNativeZoom: this.source.zoom + 1, maxZoom: 19
            }).on('load', () => { frame.ready = true; }).addTo(this.map);
            // Nobody knows where the next lightning will be
            if (frame.estimate) {
                frame.until = null;
                return frame;
            }
            flashesAt(time).catch(() => null).then(found => {
                if (this.frames[time] !== frame) return;
                frame.until = found && found.until;
                if (found) {
                    frame.flashes = L.imageOverlay(found.url, [[FLASHES.south, FLASHES.west], [FLASHES.north, FLASHES.east]], { pane: 'flashes', opacity: 0 }).addTo(this.map);
                }
                if (this.on && time === this.times[this.step]) this.show();
            });
            return frame;
        },
        drop(time) {
            const { rain, flashes } = this.frames[time];
            [rain, flashes].forEach(layer => { if (layer) layer.remove(); });
            delete this.frames[time];
        },
        clear() { Object.keys(this.frames).forEach(this.drop); },
        show() {
            if (!this.on || this.status !== 'ready') return;
            const shown = this.frame(this.times[this.step]);
            this.until = shown.until;
            Object.values(this.frames).forEach(({ rain, flashes }) => {
                rain.setOpacity(rain === shown.rain ? .75 : 0);
                if (flashes) flashes.setOpacity(flashes === shown.flashes ? .8 : 0);
            });
        },
        // Waits for a picture that is still loading
        next() {
            if (this.step === this.times.length - 1 && this.rest++ < RAIN_REST) return;
            const step = (this.step + 1) % this.times.length;
            const frame = this.frame(this.times[step]);
            if (!frame.ready || frame.until === undefined) return;
            this.rest = 0;
            this.step = step;
        }
    },
    beforeDestroy() {
        clearInterval(this.player);
        clearInterval(this.watcher);
    }
});
