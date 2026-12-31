// The spot map: a pin for each place in map-places.js. What is open is kept in the address,
// so it can be shared: #place/tab/LaMMA map/hour, up to the last one that is not
// the default. For example #Baratti, or #Baratti/LaMMA/gusts/2026-12-24T14Z. An
// hour marked in the Compare table is like #Baratti/ECMWF@2026-12-24T14Z.

// LaMMA publishes images only, so this shows the part of its 1.5 km map around
// the spot. x0/y0 is the pixel of the reference lon/lat on each 850x657 image;
// the scale is the same on all of them.
const LAMMA = 'https://www.lamma.toscana.it/models/ww3hrecm/last/';
const LAMMA_AREAS = [
    { id: 'D', south: 44.2, lon: 8.4, lat: 44.4, x0: 80.5, y0: 72.5 }, // Genova
    { id: 'A', south: 43.36, lon: 9.2, lat: 44.2, x0: 37, y0: 39.5 },
    { id: 'B', south: 42.99, lon: 9.4, lat: 43.3, x0: 37, y0: 92 },
    { id: 'C', south: -90, lon: 10, lat: 43, x0: 53.5, y0: 39.5 }
];
const LAMMA_PX = { lon: 547, lat: 657 };
const LAMMA_FRAME = { left: 38, right: 764, top: 41, bottom: 617 };
// The scales printed on the right of LaMMA's images, which the crop leaves out:
// the first colour is below the first value, then each colour starts at its value.
const LAMMA_SCALES = {
    wind10: { unit: 'kt', values: [1, 3, 6, 10, 16, 21, 27, 33, 40, 47, 55, 63],
        colors: ['#fff', '#f0ffff', '#a9dce7', '#50a5f5', '#00d278', '#00a000', '#e11400', '#a50000', '#f0f', '#ffaaff', '#ff9600', '#f96401', '#969696'] },
    windgust: { unit: 'kt', values: [6, 10, 16, 21, 27, 33, 40, 47, 55, 63],
        colors: ['#f5ffff', '#50a5f5', '#00d278', '#00a000', '#e11400', '#a50000', '#f0f', '#ffaaff', '#ff9600', '#f96401', '#969696'] },
    swh: { unit: 'm', values: [.1, .3, .5, .8, 1.25, 1.6, 2, 2.5, 3, 4, 5, 6, 7, 8, 9],
        colors: ['#01ff84', '#0ff', '#0dd', '#6363ff', '#0000e1', '#840094', '#b5199d', '#d464c3', '#ce0000', '#f00', '#ffc300', '#fff05a', '#d3d3d3', '#bababa', '#a0a0a0', '#5b5b5b'] },
    mwp: { unit: 's', values: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
        colors: ['#00ce7b', '#0a0', '#7bce00', '#ffce00', '#ff6d00', '#dc0000', '#a00000', '#dc84d1', '#b5199d', '#640078', '#dcdcdc', '#aaa', '#6e6e6e', '#464646'] }
};
const CROP = { width: 300, height: 240 };

// `slug` is the name in the address
const LAMMA_LAYERS = [
    { id: 'wind10', slug: 'wind', label: 'Wind' },
    { id: 'windgust', slug: 'gusts', label: 'Gusts' },
    { id: 'swh', slug: 'waves', label: 'Wave height' },
    { id: 'mwp', slug: 'period', label: 'Period' }
];

// `time` is null for about now, which is also shown for an hour LaMMA does not have
Vue.component('lamma-crop', {
    props: ['at', 'name', 'layer', 'time'],
    data() {
        return { forecast: lammaForecast, error: false, layers: LAMMA_LAYERS };
    },
    template: `
        <div class="lamma" v-bind:class="{night: night}">
            <div class="widget-switch" role="group" aria-label="LaMMA map">
                <button v-for="l in layers" v-bind:key="l.id" type="button" v-bind:aria-pressed="String(layer === l.id)" v-on:click="$emit('update:layer', l.id)">{{ l.label }}</button>
            </div>
            <p v-if="missed" class="spot-note" role="status">LaMMA's charts do not cover {{ missed.day }}, {{ missed.hour }}: this is about now.</p>
            <div class="lamma-time"><img v-bind:src="src" alt="" v-show="!error"></div>
            <div class="lamma-crop">
                <img v-bind:src="src" v-bind:style="crop.image" v-bind:alt="'LaMMA map around ' + name" v-show="!error" v-on:load="error = false" v-on:error="error = true">
                <span v-if="!error" class="lamma-pin" v-bind:style="crop.pin"></span>
                <p v-else role="status">This LaMMA map is not available. Try another hour.</p>
            </div>
            <div v-if="!error" class="lamma-scale" role="img" v-bind:aria-label="'Colour scale in ' + scale.unit + ', from ' + scale.values[0] + ' to ' + scale.values[scale.values.length - 1]">
                <span v-for="(color, i) in scale.colors" v-bind:key="layer + i"><i v-bind:style="{background: color}"></i><b v-if="i">{{ scale.values[i - 1] }}</b><b v-else class="unit">{{ scale.unit }}</b></span>
            </div>
            <div class="lamma-steps" role="group" aria-label="Forecast hour">
                <template v-for="n in [-6, -1, 0, 1, 6]">
                    <button v-if="n" v-bind:key="n" type="button" v-bind:disabled="tick + n < 1 || tick + n > forecast.steps"
                        v-on:click="go(tick + n)">{{ n > 0 ? '+' : '−' }}{{ Math.abs(n) }} h</button>
                    <button v-else key="reset" type="button" class="now" v-bind:disabled="tick === start && !missed" v-on:click="go(start)"
                        title="Italian time. Back to about now"><span>{{ shown.day }}</span> <strong>{{ shown.hour }}<i v-if="tick !== start"
                        class="bi bi-arrow-counterclockwise" role="img" aria-label="Back to about now"></i></strong></button>
                </template>
            </div>
            <p class="spot-note">The map says the time in UTC, the button in Italian time. Maps are darker at night. <a v-bind:href="src" target="_blank" rel="noopener">Full map</a>,
                from <a href="https://www.lamma.toscana.it/" target="_blank" rel="noopener">Consorzio LaMMA</a>.</p>
        </div>`,
    computed: {
        area() { return LAMMA_AREAS.find(area => this.at[0] >= area.south); },
        src() { return LAMMA + this.layer + '.' + this.area.id + '.' + this.tick + '.png' + lammaVersion(); },
        start() { return lammaNow(); },
        asked() { return this.time === null ? this.start : lammaTick(this.forecast.run, this.time); },
        covered() { return this.asked >= 1 && this.asked <= this.forecast.steps; },
        tick() { return this.covered ? this.asked : this.start; },
        shown() { return lammaTime(this.forecast.run, this.tick); },
        night() { return isNight(this.forecast.run + (this.tick - 1) * HOUR, this.at); },
        missed() { return this.time === null || this.covered ? null : lammaTime(this.time, 1); },
        scale() { return LAMMA_SCALES[this.layer]; },
        crop() {
            const x = this.area.x0 + (this.at[1] - this.area.lon) * LAMMA_PX.lon;
            const y = this.area.y0 + (this.area.lat - this.at[0]) * LAMMA_PX.lat;
            const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
            // More sea than land: the spot sits right of centre
            const left = clamp(x - CROP.width * .65, LAMMA_FRAME.left, LAMMA_FRAME.right - CROP.width);
            const top = clamp(y - CROP.height / 2, LAMMA_FRAME.top, LAMMA_FRAME.bottom - CROP.height);
            const percent = value => (value * 100).toFixed(2) + '%';
            return {
                image: { width: percent(850 / CROP.width), left: percent(-left / CROP.width), top: percent(-top / CROP.height) },
                pin: { left: percent((x - left) / CROP.width), top: percent((y - top) / CROP.height) }
            };
        }
    },
    methods: {
        go(tick) { this.$emit('update:time', tick === this.start ? null : this.forecast.run + (tick - 1) * HOUR); }
    }
});

// What the pins, the buttons and the colours of the map mean. The info button opens it.
Vue.component('map-help', {
    data: () => ({ days: ALERT_DAYS, trusted: ALERT_TRUSTED * 100, home: PLACES.find(place => place.id === COAST.home).name,
        speeds: [5, 10, 15, 20, 25, 30, 40].map(knots => ({ knots: knots, color: shade(WIND_SCALE, knots) })) }),
    template: `
        <div class="map-help">
            <!-- A click on the dialog itself is one outside its content -->
            <dialog ref="help" aria-label="How to read the map" v-on:click.self="$refs.help.close()">
                <div>
                    <header>
                        <h2>How to read the map</h2>
                        <button type="button" class="btn-close" aria-label="Close" v-on:click="$refs.help.close()"></button>
                    </header>
                    <h3>The spots</h3>
                    <ul class="legend">
                        <li><span class="pin"><i class="bi bi-webcam" aria-hidden="true"></i></span> With a webcam, and maybe a wind station</li>
                        <li><span class="pin"><i class="bi bi-graph-up" aria-hidden="true"></i></span> With a wind station only</li>
                        <li><span class="pin"><i class="bi bi-water" aria-hidden="true"></i></span> With forecasts only</li>
                        <li><span class="pin open"><i class="bi bi-water" aria-hidden="true"></i></span> The spot that is open</li>
                    </ul>
                    <p>Click or tap a spot to open it. Zoom in if you see only dots.</p>
                    <h3>The rings: good hours in the next {{ days }} days</h3>
                    <ul class="legend">
                        <li><span class="pin surf"></span> Surf</li>
                        <li><span class="pin wind"></span> Wind</li>
                        <li><span class="pin surf wind"></span> Both, not always at the same time</li>
                        <li><span class="pin surf wind surf-rough wind-rough"></span> Paler: less sure, with a trust below {{ trusted }}%</li>
                    </ul>
                    <p>With a mouse, stay on a spot to see when. Coming up has the whole list.</p>
                    <h3>The buttons</h3>
                    <ul class="legend">
                        <li><i class="bi bi-house-fill" aria-hidden="true"></i> Opens {{ home }}, and goes back to now</li>
                        <li><i class="bi bi-wind" aria-hidden="true"></i> Shows the wind: the streaks move with it, and the colours are its speed</li>
                        <li><i class="bi bi-cloud-lightning-rain-fill" aria-hidden="true"></i> Shows the rain of the last two hours, from the radars, where it should go in the next one, and the lightning</li>
                    </ul>
                    <div class="speeds"><span v-for="speed in speeds" v-bind:key="speed.knots" v-bind:style="{background: speed.color}">{{ speed.knots }}</span> knots</div>
                    <p>Play the wind or drag its slider to see the next days. It also goes to the hour marked in the Compare table.</p>
                    <p>The rain is sand-coloured where it is very light, then blue, and yellow to red where it is heavy. The next hour is an estimate: it moves the rain as it moved until now, with some help from a forecast model, so it can miss new showers. Lightning is <span class="flash">violet</span>: the clouds that flashed in about ten minutes, as a satellite sees them, not where it struck. The last pictures are some minutes old, so do not count on them to be safe from a storm. Live strikes opens the map of Blitzortung.org, with every strike as it happens.</p>
                </div>
            </dialog>
        </div>`,
    methods: {
        show() { this.$refs.help.showModal(); }
    }
});

new Vue({ el: '#site-menu', data: { live: LIVE_LINKS } });

const TABS = ['Compare', 'LaMMA'].concat(...PLACES.map(place => place.widgets.map(widget => widget.label)));

new Vue({
    el: '#spot-map',
    data: {
        id: null,
        chosen: 'Compare', // the label of a Windguru widget, Compare or LaMMA
        hour: null, // the hour marked in the Compare table
        model: null, // that of the last mark, also when it is gone
        layer: 'wind10', // of the LaMMA tab, as is the time, which follows the marked hour
        time: null,
        wind: false, // the moving wind on the map, see wind.js
        rain: false, // the radar and the lightning, see rain.js
        block: mixBlock,
        alerts: [], // the good hours of the next week, see alerts.js
        filter: 'all',
        filters: [{ id: 'all', label: 'All' }, { id: 'webcam', label: 'Webcam' }, { id: 'station', label: 'Wind station' }]
    },
    computed: {
        place() { return PLACES.find(place => place.id === this.id); },
        visible() { return PLACES.filter(place => this.filter === 'all' || place.has.includes(this.filter)); },
        nearest() {
            const away = place => distance(place.at, this.place.at);
            return PLACES.filter(place => place.live.length).sort((a, b) => away(a) - away(b))[0];
        },
        tabs() {
            return ['Compare'].concat(this.place.widgets.map(widget => widget.label), 'LaMMA');
        },
        // Not every place has every forecast: without the chosen one it is Compare
        tab() {
            return !this.place || this.tabs.includes(this.chosen) ? this.chosen : this.tabs[0];
        },
        // Whether the mix is in view, in the Compare table
        mixed() { return Boolean(this.place) && this.tab === 'Compare' && this.block.shown; },
        address() { return this.link(this.id); },
        widget() {
            return this.place.widgets.find(widget => widget.label === this.tab);
        }
    },
    watch: {
        visible() { this.draw(); },
        alerts() { this.draw(); },
        tab() { this.load(); },
        // One at a time: both have colours, and a bar in the same place
        wind(on) {
            this.press(this.windButton, on);
            if (on) this.rain = false;
        },
        rain(on) {
            this.press(this.rainButton, on);
            if (on) this.wind = false;
        },
        // Without a new entry in the history: Back goes to the place before
        address(address) {
            if (this.place && location.hash !== address) history.replaceState(null, '', address);
        },
        id(id, before) {
            this.load();
            [before, id].forEach(key => this.mark(key));
            this.$nextTick(() => {
                // The map has a different size with a spot open, see map.css
                this.map.invalidateSize({ pan: false });
                if (this.place) this.center();
                else this.map.fitBounds(this.bounds);
                this.$refs.panel.scrollTop = 0;
                // On a phone the page scrolls, not the panel
                if (this.place && this.$refs.panel.getBoundingClientRect().top < 0) this.$refs.panel.scrollIntoView();
            });
        }
    },
    methods: {
        // forecast-widget waits to be told to load
        load() {
            this.$nextTick(() => { if (this.$refs.widget) this.$refs.widget.load(); });
        },
        offers(link) {
            return link.has.map(kind => kind === 'webcam' ? 'webcam' : 'wind station').join(' and ');
        },
        // The address of a place with the tab, the LaMMA map and the hour open now
        link(id) {
            const parts = [id];
            if (this.chosen !== 'Compare') parts.push(this.chosen);
            else if (this.hour) parts.push(this.hour);
            if (this.chosen === 'LaMMA' && (this.layer !== 'wind10' || this.time !== null)) {
                parts.push(LAMMA_LAYERS.find(layer => layer.id === this.layer).slug);
                if (this.time !== null) parts.push(hourText(this.time));
            }
            return '#' + parts.join('/');
        },
        // Marks an hour in the Compare table, or none, and the LaMMA maps go to it
        follow(mark) {
            const [time, before] = [markTime(mark), markTime(this.hour)];
            if (time !== null || this.time === before) this.time = time;
            this.hour = mark;
            if (mark) this.model = mark.split('@')[0];
        },
        // Moves the LaMMA maps to a time, or to about now, and the mark in the Compare
        // table goes with them. It stays in its model; without one it goes in the mix,
        // or in the model that reaches furthest. The table does not have older hours.
        move(time) {
            this.time = time;
            const hidden = !this.model || this.model === MIX.label && !this.block.shown;
            const model = !hidden ? this.model : this.block.shown ? MIX.label : MODELS[MODELS.length - 1].label;
            this.hour = time !== null && time > Date.now() - COMPARE_PAST * HOUR ? model + '@' + hourText(time) : null;
        },
        open(id) { location.hash = id ? this.link(id) : ''; },
        // Everything back to about now: the Compare table, the LaMMA maps and the wind
        resetTime() {
            this.hour = null;
            this.time = null;
            this.$nextTick(() => {
                this.$refs.wind.jump();
                if (this.$refs.compare) this.$refs.compare.rewind();
            });
        },
        center() { this.map.setView(this.place.at, Math.max(this.map.getZoom(), 12)); },
        press(button, on) {
            button.classList.toggle('on', on);
            button.setAttribute('aria-pressed', String(on));
        },
        // Under the zoom buttons: home, which also goes back to now, the wind and the rain
        addButtons() {
            const home = PLACES.find(place => place.id === COAST.home);
            const control = L.control({ position: 'topleft' });
            control.onAdd = () => {
                const bar = L.DomUtil.create('div', 'leaflet-bar');
                const link = L.DomUtil.create('a', 'home', bar);
                link.href = '#' + COAST.home;
                link.title = 'Home: ' + home.name + ', now';
                link.setAttribute('role', 'button');
                link.setAttribute('aria-label', link.title);
                link.innerHTML = '<i class="bi bi-house-fill" aria-hidden="true"></i>';
                L.DomEvent.disableClickPropagation(bar);
                L.DomEvent.on(link, 'click', event => {
                    L.DomEvent.preventDefault(event);
                    this.resetTime();
                    // Already open, but the map may have been moved
                    if (this.id === COAST.home) this.center();
                    // Once the address of the place open now has lost its hour, or it would take over
                    else this.$nextTick(() => this.open(COAST.home));
                });
                [this.windButton, this.rainButton] = [['wind', 'Wind on the map', 'bi-wind'], ['rain', 'Rain and lightning on the map', 'bi-cloud-lightning-rain-fill']].map(([name, title, icon]) => {
                    const button = L.DomUtil.create('a', 'switch', bar);
                    button.href = '#';
                    button.title = title;
                    button.setAttribute('role', 'button');
                    button.setAttribute('aria-label', title);
                    button.setAttribute('aria-pressed', 'false');
                    button.innerHTML = '<i class="bi ' + icon + '" aria-hidden="true"></i>';
                    L.DomEvent.on(button, 'click', event => {
                        L.DomEvent.preventDefault(event);
                        this[name] = !this[name];
                    });
                    return button;
                });
                return bar;
            };
            control.addTo(this.map);
            this.addInfo();
        },
        // Under the others, or in the other corner on a phone, where the map is too low for one more
        addInfo() {
            const phone = window.matchMedia('(max-width: 767.98px)');
            const corner = () => phone.matches ? 'topright' : 'topleft';
            const control = L.control({ position: corner() });
            control.onAdd = () => {
                const bar = L.DomUtil.create('div', 'leaflet-bar');
                const info = L.DomUtil.create('a', 'info', bar);
                info.href = '#';
                info.title = 'How to read the map';
                info.setAttribute('role', 'button');
                info.setAttribute('aria-label', info.title);
                info.innerHTML = '<i class="bi bi-info-lg" aria-hidden="true"></i>';
                L.DomEvent.disableClickPropagation(bar);
                L.DomEvent.on(info, 'click', event => {
                    L.DomEvent.preventDefault(event);
                    this.$refs.help.show();
                });
                return bar;
            };
            control.addTo(this.map);
            phone.addEventListener('change', () => control.setPosition(corner()));
        },
        read() {
            const [id, tab, slug, hour] = decodeURIComponent(location.hash.slice(1)).split('/');
            this.id = PLACES.some(place => place.id === id) ? id : null;
            if (!this.id) return;
            this.chosen = TABS.find(name => name === tab) || 'Compare';
            if (this.chosen === 'LaMMA') {
                this.layer = (LAMMA_LAYERS.find(layer => layer.slug === slug) || LAMMA_LAYERS[0]).id;
                this.move(readHour(hour) || null);
            } else this.follow(readMark(tab));
            // A mistyped address is put right, even if nothing else changed
            if (location.hash !== this.address) history.replaceState(null, '', this.address);
        },
        mark(id) {
            const pin = this.pins[id];
            if (pin && pin.getElement()) pin.getElement().classList.toggle('open', id === this.id);
        },
        draw() {
            PLACES.forEach(place => this.pins[place.id][this.visible.includes(place) ? 'addTo' : 'removeFrom'](this.map));
            this.mark(this.id);
            this.visible.forEach(this.ring);
        },
        // A ring around the pin for each sport with good hours, paler if all
        // have little trust, and the first ones of each in its tooltip
        ring(place) {
            const pin = this.pins[place.id].getElement();
            let tip = '<strong>' + place.name + '</strong>';
            Object.keys(ALERT_KINDS).forEach(kind => {
                const alerts = this.alerts.filter(alert => alert.place === place.id && alert.kind === kind);
                pin.classList.toggle(kind, alerts.length > 0);
                pin.classList.toggle(kind + '-rough', alerts.length > 0 && alerts.every(alert => alert.rough));
                if (!alerts.length) return;
                const [first, { label, icon }] = [alerts[0], ALERT_KINDS[kind]];
                tip += '<div class="' + kind + '"><i class="bi ' + icon + '" aria-hidden="true"></i> ' + label + ' ' + first.day + ', ' + first.span + ', ' + first.values
                    + (first.sure ? ' (' + first.sure.replace('<', '&lt;') + ')' : '') + '</div>';
            });
            pin.setAttribute('aria-label', place.name);
            this.pins[place.id].setTooltipContent(tip);
        }
    },
    mounted() {
        this.bounds = L.latLngBounds(PLACES.map(place => place.at)).pad(.05);
        this.map = L.map('map');
        // Pins shrink to dots when zoomed out, or they would cover each other
        this.map.on('zoomend', () => {
            this.map.getContainer().classList.toggle('far', this.map.getZoom() < 11);
        });
        this.map.fitBounds(this.bounds);
        this.addButtons();
        this.$refs.wind.attach(this.map);
        this.$refs.rain.attach(this.map);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(this.map);
        if (COAST.logo) {
            L.marker(PLACES.find(place => place.id === COAST.home).at, {
                icon: L.divIcon({ className: 'logo', html: '<img src="' + COAST.logo.file + '" alt="' + COAST.logo.name + '">', iconSize: [0, 0] }),
                interactive: false, keyboard: false, zIndexOffset: -10000
            }).addTo(this.map);
        }
        this.pins = {};
        PLACES.forEach(place => {
            const icon = place.has.includes('webcam') ? 'webcam' : place.has.length ? 'graph-up' : 'water';
            this.pins[place.id] = L.marker(place.at, {
                icon: L.divIcon({ className: 'pin', html: '<i class="bi bi-' + icon + '" aria-hidden="true"></i>', iconSize: [30, 30] })
            }).on('click', () => this.open(place.id)).on('mouseover', event => {
                // Below the pins that are close to the top of the map
                const pin = event.target;
                const below = this.map.latLngToContainerPoint(pin.getLatLng()).y < 140;
                Object.assign(pin.getTooltip().options, { direction: below ? 'bottom' : 'top', offset: [0, below ? 16 : -16] });
            }).bindTooltip(place.name, { className: 'pin-tip', opacity: 1 });
        });
        this.draw();
        window.addEventListener('hashchange', this.read);
        this.read();
    }
});
