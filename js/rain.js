// The rain of the last two hours over the map, from the weather radars, and with it the
// lightning seen by the Meteosat satellite. Nothing is asked for until it is turned on.
const RAIN_INDEX = 'https://api.rainviewer.com/public/weather-maps.json';
const RAIN_ZOOM = 7; // the most detail that RainViewer gives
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
    data: () => ({ status: 'loading', times: [], step: 0, playing: false, until: undefined, now: Date.now(), strikes: 'https://map.blitzortung.org/' }), // loading | ready | error
    template: `
        <div v-show="on" class="wind-bar rain-bar" role="group" aria-label="Rain and lightning on the map" v-on:keydown.stop>
            <div v-if="status === 'error'">The radar did not load. <button type="button" class="retry" v-on:click="load">Retry</button></div>
            <div v-else-if="status === 'loading'" role="status"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading radar…</div>
            <template v-else>
                <button type="button" class="play" v-bind:aria-label="playing ? 'Pause' : 'Play the last two hours'" v-on:click="playing = !playing"><i class="bi" v-bind:class="playing ? 'bi-pause-fill' : 'bi-play-fill'" aria-hidden="true"></i></button>
                <div class="when">
                    <div><strong>{{ clock(times[step]) }}, <span class="minus">−</span>{{ age }}<span class="ago"> ago</span></strong> <span class="flashes"><i class="bi bi-lightning-fill" aria-hidden="true"></i> {{ lightning }} <a v-bind:href="strikes" target="_blank" rel="noopener" title="Every strike as it happens, on Blitzortung.org">Live strikes</a></span></div>
                    <input type="range" min="0" v-bind:max="times.length - 1" v-bind:value="step" aria-label="Time of the radar" v-bind:aria-valuetext="label" v-on:input="playing = false; step = Number($event.target.value)">
                    <div class="credits">Weather data by <a href="https://www.rainviewer.com/" target="_blank" rel="noopener">RainViewer</a>, lightning by <a href="https://view.eumetsat.int/" target="_blank" rel="noopener">EUMETSAT</a></div>
                </div>
            </template>
        </div>`,
    computed: {
        age() {
            const minutes = Math.round((this.now - this.times[this.step]) / 60000);
            return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
        },
        label() { return this.clock(this.times[this.step]) + ', ' + this.age + ' ago'; },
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
                this.step = this.times.length - 1;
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
            const atEnd = this.step >= this.times.length - 1;
            const seen = this.times[this.step];
            if (this.status !== 'ready') this.status = 'loading';
            this.asked = Date.now();
            fetch(RAIN_INDEX).then(response => {
                if (!response.ok) throw new Error('RainViewer: ' + response.status);
                return response.json();
            }).then(({ host, radar }) => {
                if (!radar.past.length) throw new Error('No radar');
                this.host = host;
                this.paths = {};
                radar.past.forEach(({ time, path }) => { this.paths[time * 1000] = path; });
                this.times = radar.past.map(({ time }) => time * 1000);
                Object.keys(this.frames).filter(time => !this.paths[time]).forEach(this.drop);
                // Lightning that was late may have come
                Object.values(this.frames).filter(frame => !frame.until || frame.until < frame.time - FLASHES.every).forEach(frame => this.drop(frame.time));
                this.step = atEnd ? this.times.length - 1 : Math.max(0, this.times.indexOf(seen));
                this.status = 'ready';
                this.now = Date.now();
                this.show();
            }).catch(() => { if (this.status !== 'ready') this.status = 'error'; });
        },
        // The layers of a time, there but not in view
        frame(time) {
            if (this.frames[time]) return this.frames[time];
            const frame = this.frames[time] = { time: time, ready: false, until: undefined, flashes: null };
            frame.rain = L.tileLayer(this.host + this.paths[time] + '/512/{z}/{x}/{y}/2/1_1.png', {
                pane: 'rain', opacity: 0, tileSize: 512, zoomOffset: -1, maxNativeZoom: RAIN_ZOOM + 1, maxZoom: 19
            }).on('load', () => { frame.ready = true; }).addTo(this.map);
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
