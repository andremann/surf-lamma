const LAMMA_URL = 'http://www.lamma.rete.toscana.it/models/';
const LAMMA_HR_ZOOM_URL = 'https://www.lamma.toscana.it/models/';

const router = new VueRouter({
    routes: [
        {path: '/model/:model'},
        {path: '/model/:model/tick/:tick'}
    ]
})

// One LaMMA map. Dims while the next image loads, and fetches the following
// step in advance so that stepping forward is quick.
Vue.component('forecast-map', {
    props: ['title', 'src', 'next'],
    data: () => ({status: 'loading'}), // loading | ready | error
    template: `
        <figure v-bind:class="status">
            <figcaption>{{ title }}</figcaption>
            <img v-bind:src="src" v-bind:alt="title + ' map'" v-on:load="loaded" v-on:error="status = 'error'" />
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

var app = new Vue({
    router,
    el: '#lamma-surf',
    data: {
        run: lammaRun(),
        start: lammaNow(),
        period: false,
        gust: false,
        zoom: false
    },
    computed: {
        model() {
            return this.$route.params.model === 'ww3hrecm' ? 'ww3hrecm' : 'ww3lrecm';
        },
        tick() {
            return Math.max(1, Number(this.$route.params.tick) || this.start);
        },
        time() {
            return lammaTime(this.run, this.tick);
        },
        hr() {
            return this.model === 'ww3hrecm';
        },
        area() {
            if (this.hr) return this.zoom ? 'A' : 'AA';
            return this.zoom ? 'M' : 'A';
        },
        maps() {
            const wind = this.gust ? {title: 'Wind gusts', layer: 'windgust'} : {title: 'Wind at 10 m', layer: 'wind10'};
            const waves = this.period ? {title: 'Wave period', layer: 'mwp'} : {title: 'Wave height', layer: 'swh'};
            return [wind, waves];
        }
    },
    methods: {
        handleKeyDown(event) {
            // Leave browser shortcuts such as Ctrl+R alone
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === 'ArrowRight') this.step(1);
            if (event.key === 'ArrowLeft') this.step(-1);
            if (event.key === 'r') this.go(this.start);
            if (event.key === 'g') this.toggle_gust();
            if (event.key === 'p') this.toggle_period();
            if (event.key === 'z') this.toggle_zoom();
            if (event.key === 'h') this.swap_model();
        },
        map_url(layer, tick) {
            const base = this.hr && this.zoom ? LAMMA_HR_ZOOM_URL : LAMMA_URL;
            return base + this.model + '/last/' + layer + '.' + this.area + '.' + tick + '.png';
        },
        go(tick) {
            this.$router.push('/model/' + this.model + '/tick/' + Math.max(1, tick));
        },
        step(n) {
            this.go(this.tick + n);
        },
        swap_model() {
            this.$router.push('/model/' + (this.hr ? 'ww3lrecm' : 'ww3hrecm') + '/tick/' + this.tick);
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
        // A step kept in an old link or tab is for another day: start from now
        this.$router.replace('/model/' + this.model + '/tick/' + this.start);
    },
    mounted() {
        window.addEventListener('keydown', this.handleKeyDown);
    }
})
