// The spot map: a pin for each spot in spots.js, plus one for each live link in
// links.js that does not belong to a spot. The open place is kept in the
// address (map.html#Baratti), so it can be shared.
const PLACES = SPOTS.map(spot => ({
    id: spot.id,
    name: spot.name,
    at: spot.at,
    live: LIVE_LINKS.filter(link => link.spot === spot.id),
    windy: WINDY_LINKS.filter(link => link.spot === spot.id)
}));

LIVE_LINKS.filter(link => link.at).forEach(link => {
    const same = PLACES.find(place => String(place.at) === String(link.at));
    if (same) same.live.push(link);
    else PLACES.push({ id: link.name.replace(/\W+/g, '-'), name: link.name.replace(/ \d+$/, ''), at: link.at, live: [link], windy: [] });
});

PLACES.forEach(place => {
    place.has = ['station', 'webcam'].filter(kind => place.live.some(link => link.has.includes(kind)));
});
// Approximate, in km: enough to compare places along this coast
function distance(a, b) {
    return 111 * Math.hypot(a[0] - b[0], (a[1] - b[1]) * .73);
}

// Windguru spots to pick from: those in spots.js, and live links with their own number
const FORECASTS = SPOTS.map(spot => ({ name: spot.name, at: spot.forecastAt || spot.at, spot: spot, widgets: spot.widgets }))
    .concat(LIVE_LINKS.filter(link => link.windguru).map(link => ({
        name: link.name, at: link.at, widgets: link.arome === false ? [wg(link.windguru)] : [wg(link.windguru), aromeHd(link.windguru)]
    })));

// Every place gets the Windguru forecasts of its own spot, or of the nearest
// one, unless its link says not to
PLACES.forEach(place => {
    place.widgets = [];
    if (place.live.some(link => link.windguru === false)) return;
    const own = FORECASTS.find(forecast => forecast.spot && forecast.spot.id === place.id);
    const forecast = own || FORECASTS.slice().sort((a, b) => distance(a.at, place.at) - distance(b.at, place.at))[0];
    const arome = place.live.every(link => link.arome !== false);
    place.widgets = forecast.widgets.filter(widget => arome || widget.label !== 'AROME-HD');
    const km = Math.round(distance(forecast.at, place.at));
    if (own) place.note = own.spot.note;
    else if (km >= 1) place.note = 'This Windguru forecast is for ' + forecast.name + ', about ' + km + ' km away.';
});
// Down the coast, which runs south-east: by latitude alone Salivoli would come
// after Perelli and Carbonifera
const alongCoast = place => place.at[0] - place.at[1] / 2;
PLACES.sort((a, b) => alongCoast(b) - alongCoast(a));

// LaMMA publishes images only, so this shows the part of its 1.5 km map around
// the spot. x0/y0 is the pixel of the reference lon/lat on each 850x657 image;
// the scale is the same on all three.
const LAMMA = 'https://www.lamma.toscana.it/models/ww3hrecm/last/';
const LAMMA_AREAS = [
    { id: 'A', south: 43.36, lon: 9.2, lat: 44.2, x0: 37, y0: 39.5 },
    { id: 'B', south: 42.99, lon: 9.4, lat: 43.3, x0: 37, y0: 92 },
    { id: 'C', south: -90, lon: 10, lat: 43, x0: 53.5, y0: 39.5 }
];
const LAMMA_PX = { lon: 547, lat: 657 };
const LAMMA_FRAME = { left: 38, right: 764, top: 41, bottom: 617 };
const LAMMA_STEPS = 85; // hourly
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

Vue.component('lamma-crop', {
    props: ['at', 'name'],
    data() {
        const start = lammaNow();
        return {
            run: lammaRun(), tick: start, start: start, last: LAMMA_STEPS, layer: 'wind10', error: false,
            layers: [{ id: 'wind10', label: 'Wind' }, { id: 'windgust', label: 'Gusts' }, { id: 'swh', label: 'Wave height' }, { id: 'mwp', label: 'Period' }]
        };
    },
    template: `
        <div class="lamma">
            <div class="widget-switch" role="group" aria-label="LaMMA map">
                <button v-for="l in layers" v-bind:key="l.id" type="button" v-bind:aria-pressed="String(layer === l.id)" v-on:click="layer = l.id">{{ l.label }}</button>
            </div>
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
                    <button v-if="n" v-bind:key="n" type="button" v-bind:disabled="tick + n < 1 || tick + n > last"
                        v-on:click="tick += n">{{ n > 0 ? '+' : '−' }}{{ Math.abs(n) }} h</button>
                    <button v-else key="reset" type="button" class="now" v-bind:disabled="tick === start" v-on:click="tick = start"
                        title="Italian time. Back to about now"><span>{{ time.day }}</span> <strong>{{ time.hour }}<i v-if="tick !== start"
                        class="bi bi-arrow-counterclockwise" role="img" aria-label="Back to about now"></i></strong></button>
                </template>
            </div>
            <p class="spot-note">The map says the time in UTC, the button in Italian time. <a v-bind:href="src" target="_blank" rel="noopener">Full map</a>,
                from <a href="https://www.lamma.toscana.it/" target="_blank" rel="noopener">Consorzio LaMMA</a>.</p>
        </div>`,
    computed: {
        area() { return LAMMA_AREAS.find(area => this.at[0] >= area.south); },
        src() { return LAMMA + this.layer + '.' + this.area.id + '.' + this.tick + '.png'; },
        time() { return lammaTime(this.run, this.tick); },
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
    }
});

new Vue({ el: '#site-menu', data: { live: LIVE_LINKS } });

const HOME = '3P'; // the spot the home button of the map goes to

new Vue({
    el: '#spot-map',
    data: {
        id: null,
        chosen: 'Compare', // or LaMMA, or the label of a Windguru widget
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
            return this.place.widgets.map(widget => widget.label).concat('LaMMA', 'Compare');
        },
        // Not every place has every forecast
        tab() {
            return !this.place || this.tabs.includes(this.chosen) ? this.chosen : 'Compare';
        },
        widget() {
            return this.place.widgets.find(widget => widget.label === this.tab);
        }
    },
    watch: {
        visible() { this.draw(); },
        tab() { this.load(); },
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
        open(id) { location.hash = id || ''; },
        center() { this.map.setView(this.place.at, Math.max(this.map.getZoom(), 12)); },
        // Under the zoom buttons
        addHome() {
            const home = PLACES.find(place => place.id === HOME);
            const control = L.control({ position: 'topleft' });
            control.onAdd = () => {
                const bar = L.DomUtil.create('div', 'leaflet-bar');
                const link = L.DomUtil.create('a', 'home', bar);
                link.href = '#' + HOME;
                link.title = 'Home: ' + home.name;
                link.setAttribute('role', 'button');
                link.setAttribute('aria-label', link.title);
                link.innerHTML = '<i class="bi bi-house-fill" aria-hidden="true"></i>';
                L.DomEvent.disableClickPropagation(bar);
                L.DomEvent.on(link, 'click', event => {
                    L.DomEvent.preventDefault(event);
                    // Already open, but the map may have been moved
                    if (this.id === HOME) this.center();
                    else this.open(HOME);
                });
                return bar;
            };
            control.addTo(this.map);
        },
        read() {
            const id = decodeURIComponent(location.hash.slice(1));
            this.id = PLACES.some(place => place.id === id) ? id : null;
        },
        mark(id) {
            const pin = this.pins[id];
            if (pin && pin.getElement()) pin.getElement().classList.toggle('open', id === this.id);
        },
        draw() {
            PLACES.forEach(place => this.pins[place.id][this.visible.includes(place) ? 'addTo' : 'removeFrom'](this.map));
            this.mark(this.id);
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
        this.addHome();
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(this.map);
        this.pins = {};
        PLACES.forEach(place => {
            const icon = place.has.includes('webcam') ? 'webcam' : place.has.length ? 'graph-up' : 'water';
            this.pins[place.id] = L.marker(place.at, {
                title: place.name,
                alt: place.name,
                icon: L.divIcon({ className: 'pin', html: '<i class="bi bi-' + icon + '" aria-hidden="true"></i>', iconSize: [30, 30] })
            }).on('click', () => this.open(place.id));
        });
        this.draw();
        window.addEventListener('hashchange', this.read);
        this.read();
    }
});
