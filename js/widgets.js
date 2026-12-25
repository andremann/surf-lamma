// Loads Windguru widgets on demand: each is fetched the first time its tab is
// chosen, then kept. The Compare tab (compare.js), the one open at first, needs
// no Windguru.
const COMPARE = 'Compare';

function windguruUrl(widget) {
    const params = Object.assign(
        { s: widget.spot, m: widget.model, uid: widget.uid },
        WINDGURU_DEFAULTS,
        widget.options
    );
    return 'https://www.windguru.cz/js/widget.php?' + Object.keys(params)
        .filter(key => params[key] !== null)
        .map(key => key + '=' + params[key])
        .join('&');
}

Vue.component('forecast-widget', {
    props: ['widget'],
    data: () => ({ status: 'idle' }), // idle | loading | ready | error
    template: `
        <div>
            <div v-show="status !== 'ready'" class="widget-status" role="status">
                <template v-if="status === 'error'">
                    Windguru did not respond.
                    <button type="button" v-on:click="load">Retry</button>
                </template>
                <template v-else>
                    <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                    Loading forecast…
                </template>
                <a v-bind:href="'https://www.windguru.cz/' + widget.spot" target="_blank" rel="noopener">Open on Windguru</a>
            </div>
            <div ref="host"></div>
        </div>`,
    methods: {
        load() {
            if (this.status === 'loading' || this.status === 'ready') return;
            this.status = 'loading';
            // Windguru fills (or replaces) this element, so it is created by
            // hand to keep it out of Vue's way.
            const host = this.$refs.host;
            const target = document.createElement('div');
            target.id = this.widget.uid;
            host.replaceChildren(target);

            const observer = new MutationObserver(() => {
                if (host.textContent.trim() || host.querySelector('iframe, table, img')) {
                    observer.disconnect();
                    this.status = 'ready';
                }
            });
            observer.observe(host, { childList: true, subtree: true });

            const script = document.createElement('script');
            script.src = windguruUrl(this.widget);
            script.onerror = () => {
                observer.disconnect();
                script.remove();
                this.status = 'error';
            };
            document.head.appendChild(script);
        }
    }
});

Vue.component('spot-forecasts', {
    props: ['mark'], // see compare.js
    data: () => ({
        spots: SPOTS,
        selected: Object.fromEntries(SPOTS.map(spot => [spot.id, COMPARE])),
        compared: Object.fromEntries(SPOTS.map(spot => [spot.id, false])), // table asked for
        opened: null
    }),
    template: `
        <div class="accordion" id="accordion">
            <div class="accordion-item" v-for="spot in spots" v-bind:key="spot.id">
                <h2 class="accordion-header" v-bind:id="'heading' + spot.id">
                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse"
                        v-bind:data-bs-target="'#collapse' + spot.id" aria-expanded="false"
                        v-bind:aria-controls="'collapse' + spot.id">{{ spot.name }}</button>
                </h2>
                <div v-bind:id="'collapse' + spot.id" class="accordion-collapse collapse"
                    v-bind:data-spot="spot.id" v-bind:aria-labelledby="'heading' + spot.id"
                    data-bs-parent="#accordion">
                    <div class="accordion-body">
                        <div class="spot-bar">
                            <div class="widget-switch" role="group" v-bind:aria-label="spot.name + ' forecast model'">
                                <span class="compare-tab" v-bind:class="{open: selected[spot.id] === 'Compare'}">
                                    <button type="button" v-bind:aria-pressed="String(selected[spot.id] === 'Compare')"
                                        v-on:click="select(spot.id, 'Compare')">Compare</button>
                                    <span class="mix-slide"><mix-toggle></mix-toggle></span>
                                </span>
                                <button v-for="widget in spot.widgets" v-bind:key="widget.uid" type="button"
                                    v-bind:aria-pressed="String(selected[spot.id] === widget.uid)"
                                    v-on:click="select(spot.id, widget.uid)">{{ widget.label }}</button>
                            </div>
                            <compare-help v-if="selected[spot.id] === 'Compare'"></compare-help>
                            <ul class="spot-links">
                                <li v-for="link in links(spot.id)" v-bind:key="link.url">
                                    <a v-bind:href="link.url" target="_blank" rel="noopener">{{ link.label }}
                                        <live-icons v-if="link.has" v-bind:has="link.has"></live-icons></a>
                                </li>
                            </ul>
                        </div>
                        <model-compare v-if="compared[spot.id]" v-show="selected[spot.id] === 'Compare'" v-bind:at="spot.at"
                            v-bind:mark="opened === spot.id ? mark : null" v-on:update:mark="$emit('update:mark', $event)"></model-compare>
                        <p v-if="spot.note && selected[spot.id] !== 'Compare'" class="spot-note">{{ spot.note }}</p>
                        <forecast-widget v-for="widget in spot.widgets" v-bind:key="widget.uid"
                            v-show="selected[spot.id] === widget.uid" ref="widgets" v-bind:widget="widget"></forecast-widget>
                    </div>
                </div>
            </div>
        </div>`,
    computed: {
        // The label of the tab in view
        tab() {
            const spot = this.spots.find(spot => spot.id === this.opened);
            const widget = spot && spot.widgets.find(widget => widget.uid === this.selected[spot.id]);
            return widget ? widget.label : COMPARE;
        }
    },
    watch: {
        opened() { this.$emit('change', this.opened, this.tab); },
        tab() { this.$emit('change', this.opened, this.tab); }
    },
    methods: {
        // Opens a spot on a tab, or closes the open one without an id
        restore(id, label) {
            if (typeof bootstrap === 'undefined') return;
            const panel = id => bootstrap.Collapse.getOrCreateInstance(document.getElementById('collapse' + id), { toggle: false });
            if (!id) {
                if (this.opened) panel(this.opened).hide();
                return;
            }
            const widget = this.spots.find(spot => spot.id === id).widgets.find(widget => widget.label === label);
            this.select(id, widget ? widget.uid : COMPARE);
            const element = document.getElementById('collapse' + id);
            const show = () => element.closest('.accordion-item').scrollIntoView({ behavior: 'instant' });
            if (this.opened === id) return show();
            element.addEventListener('shown.bs.collapse', show, { once: true });
            panel(id).show();
        },
        links(id) {
            const live = LIVE_LINKS.filter(link => link.spot === id);
            return live.map(link => ({ url: link.url, has: link.has, label: live.length > 1 ? link.name : 'Live' }))
                .concat({ url: windyUrl(this.spots.find(spot => spot.id === id)), label: 'Windy' });
        },
        load(uid) {
            this.$refs.widgets.find(item => item.widget.uid === uid).load();
        },
        view(id) {
            const uid = this.selected[id];
            if (uid === COMPARE) this.compared[id] = true;
            else this.load(uid);
        },
        select(id, uid) {
            this.selected[id] = uid;
            this.view(id);
        }
    },
    mounted() {
        this.$el.addEventListener('show.bs.collapse', event => {
            this.opened = event.target.dataset.spot;
            this.view(this.opened);
        });
        // Not when it closes because another one is opening
        this.$el.addEventListener('hide.bs.collapse', event => {
            if (this.opened === event.target.dataset.spot) this.opened = null;
        });

        // A tall panel closing above can push the opened spot off screen
        this.$el.addEventListener('shown.bs.collapse', event => {
            const item = event.target.closest('.accordion-item');
            if (item.getBoundingClientRect().top < 0) item.scrollIntoView();
        });
    }
});
