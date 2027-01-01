const LAMMA_URL = 'http://www.lamma.rete.toscana.it/models/';
const LAMMA_HR_ZOOM_URL = 'https://www.lamma.toscana.it/models/';

// One LaMMA map. Dims while the next image loads, and fetches the following
// step in advance so that stepping forward is quick.
Vue.component('forecast-map', {
    props: ['title', 'src', 'next', 'night'],
    data: () => ({status: 'loading'}), // loading | ready | error
    template: `
        <figure v-bind:class="status">
            <figcaption>{{ title }}</figcaption>
            <div class="picture">
                <!-- Lazy, so that the page does not count as loading until LaMMA answers -->
                <img loading="lazy" v-bind:src="src" v-bind:alt="title + ' map'" v-on:load="loaded" v-on:error="status = 'error'" />
                <div v-if="night && status !== 'error'" class="dark"></div>
            </div>
            <p v-if="status === 'error'" role="status">This map is not available. Try another step.</p>
        </figure>`,
    watch: {
        src() {
            this.status = 'loading';
        }
    },
    methods: {
        loaded() {
            this.status = 'ready';
            new Image().src = this.next;
        }
    }
})

new Vue({
    el: '#site-menu',
    data: {live: LIVE_LINKS}
})

// What is open is kept in the address, so it can be shared, except for what is as
// at the start: classic.html#spot/tab/hr/period/gusts/zoom/hour. For example
// classic.html#hr/2026-12-24T14Z, or classic.html#Baratti/WG. Instead of the tab
// there can be an hour marked in the Compare table, like ECMWF@2026-12-24T14Z.
var app = new Vue({
    el: '#lamma-surf',
    data: {
        forecast: lammaForecast,
        time: null, // null for about now
        hr: false,
        period: false,
        gust: false,
        zoom: false,
        spot: null, // the open one, and its tab
        tab: COMPARE,
        mark: null
    },
    computed: {
        model() {
            return this.hr ? 'ww3hrecm' : 'ww3lrecm';
        },
        start() {
            return lammaNow();
        },
        // An hour before the start of the forecast becomes about now
        tick() {
            return this.time === null || this.time < this.forecast.run ? this.start : lammaTick(this.forecast.run, this.time);
        },
        shown() {
            return lammaTime(this.forecast.run, this.tick);
        },
        // The maps cover the whole coast: the sun is that of the home spot
        night() {
            return isNight(this.forecast.run + (this.tick - 1) * HOUR, SPOTS.find(spot => spot.id === COAST.home).at);
        },
        address() {
            return '#' + [
                this.spot,
                this.spot && (this.tab === COMPARE ? this.mark : this.tab),
                this.hr && 'hr',
                this.period && 'period',
                this.gust && 'gusts',
                this.zoom && 'zoom',
                this.time !== null && this.time !== markTime(this.mark) && hourText(this.time)
            ].filter(Boolean).join('/');
        },
        area() {
            if (this.hr) return this.zoom ? 'A' : 'AA';
            return this.zoom ? 'M' : 'A';
        },
        maps() {
            const wind = this.gust ? {title: 'Wind gusts', layer: 'windgust'} : {title: 'Wind at 10 m', layer: 'wind10'};
            const waves = this.period ? {title: 'Wave period', layer: 'mwp'} : {title: 'Wave height', layer: 'swh'};
            return [waves, wind];
        }
    },
    watch: {
        address() { this.write(); }
    },
    methods: {
        // Without new entries in the history, or Back would go through every step
        write() {
            if ((location.hash || '#') !== this.address) history.replaceState(null, '', this.address === '#' ? location.pathname : this.address);
        },
        read() {
            const parts = decodeURIComponent(location.hash.slice(1)).split('/');
            // Old addresses are like #/model/ww3hrecm/tick/30
            this.hr = parts.includes('hr') || parts.includes('ww3hrecm');
            this.period = parts.includes('period');
            this.gust = parts.includes('gusts');
            this.zoom = parts.includes('zoom');
            const spot = SPOTS.find(spot => parts.includes(spot.id));
            const widget = spot && spot.widgets.find(widget => parts.includes(widget.label));
            this.spot = spot ? spot.id : null;
            this.tab = widget ? widget.label : COMPARE;
            this.mark = parts.map(readMark).find(Boolean) || null;
            // The maps are at the marked hour, unless they were moved to another one
            this.time = readHour(parts.find(part => /^\d{4}-\d\d-\d\dT\d\dZ$/.test(part))) || markTime(this.mark);
            this.write();
        },
        // Marks an hour in a Compare table, or none, and the maps go to it
        follow(mark) {
            const [time, before] = [markTime(mark), markTime(this.mark)];
            if (time !== null || this.time === before) this.time = time;
            this.mark = mark;
        },
        changed(spot, tab) {
            if (spot !== this.spot) this.follow(null);
            this.spot = spot;
            this.tab = tab;
        },
        restore() {
            this.$refs.spots.restore(this.spot, this.tab);
        },
        handleKeyDown(event) {
            // Leave browser shortcuts such as Ctrl+R alone
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === 'ArrowRight') this.step(1);
            if (event.key === 'ArrowLeft') this.step(-1);
            if (event.key === 'r') this.reset();
            if (event.key === 'g') this.toggle_gust();
            if (event.key === 'p') this.toggle_period();
            if (event.key === 'z') this.toggle_zoom();
            if (event.key === 'h') this.swap_model();
        },
        map_url(layer, tick) {
            const base = this.hr && this.zoom ? LAMMA_HR_ZOOM_URL : LAMMA_URL;
            return base + this.model + '/last/' + layer + '.' + this.area + '.' + tick + '.png' + lammaVersion();
        },
        go(tick) {
            this.time = tick === this.start ? null : this.forecast.run + (Math.max(1, tick) - 1) * HOUR;
        },
        // Back to about now, also without the hour marked in a Compare table
        reset() {
            this.mark = null;
            this.time = null;
        },
        step(n) {
            this.go(this.tick + n);
        },
        swap_model() {
            this.hr = !this.hr;
        },
        toggle_zoom() {
            this.zoom = !this.zoom;
        },
        toggle_period() {
            this.period = !this.period;
        },
        toggle_gust() {
            this.gust = !this.gust;
        }
    },
    created() {
        this.read();
    },
    mounted() {
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('hashchange', () => {
            this.read();
            this.restore();
        });
        // Bootstrap, which opens the spot, is only there once the page is complete
        document.addEventListener('DOMContentLoaded', this.restore);
    }
})
