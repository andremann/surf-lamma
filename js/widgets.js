// Loads Windguru widgets on demand: a spot is fetched the first time its panel
// is opened, then kept. If a spot has several widgets, only the selected one is
// fetched. The last viewed widget is also fetched in the background on the next
// visit, so it is usually ready by the time its panel is opened.
// The Compare tab (compare.js) needs no Windguru.
const COMPARE = 'Compare';
const LAST_WIDGET_KEY = 'surf-lamma:last-widget';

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
    data: () => ({
        spots: SPOTS,
        selected: Object.fromEntries(SPOTS.map(spot => [spot.id, spot.widgets.length ? spot.widgets[0].uid : COMPARE])),
        compared: Object.fromEntries(SPOTS.map(spot => [spot.id, false])) // table asked for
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
                                <button v-for="widget in spot.widgets" v-bind:key="widget.uid" type="button"
                                    v-bind:aria-pressed="String(selected[spot.id] === widget.uid)"
                                    v-on:click="select(spot.id, widget.uid)">{{ widget.label }}</button>
                                <button type="button" v-bind:aria-pressed="String(selected[spot.id] === 'Compare')"
                                    v-on:click="select(spot.id, 'Compare')">Compare</button>
                            </div>
                            <compare-help v-if="selected[spot.id] === 'Compare'"></compare-help>
                            <ul class="spot-links">
                                <li v-for="link in links(spot.id)" v-bind:key="link.url">
                                    <a v-bind:href="link.url" target="_blank" rel="noopener">{{ link.label }}
                                        <live-icons v-if="link.has" v-bind:has="link.has"></live-icons></a>
                                </li>
                            </ul>
                        </div>
                        <model-compare v-if="compared[spot.id]" v-show="selected[spot.id] === 'Compare'" v-bind:at="spot.at"></model-compare>
                        <p v-if="spot.note && selected[spot.id] !== 'Compare'" class="spot-note">{{ spot.note }}</p>
                        <forecast-widget v-for="widget in spot.widgets" v-bind:key="widget.uid"
                            v-show="selected[spot.id] === widget.uid" ref="widgets" v-bind:widget="widget"></forecast-widget>
                    </div>
                </div>
            </div>
        </div>`,
    methods: {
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
            try {
                if (uid === COMPARE) localStorage.removeItem(LAST_WIDGET_KEY);
                else localStorage.setItem(LAST_WIDGET_KEY, uid);
            } catch (e) { /* storage blocked */ }
        },
        select(id, uid) {
            this.selected[id] = uid;
            this.view(id);
        }
    },
    mounted() {
        this.$el.addEventListener('show.bs.collapse', event => {
            this.view(event.target.dataset.spot);
        });

        // A tall panel closing above can push the opened spot off screen
        this.$el.addEventListener('shown.bs.collapse', event => {
            const item = event.target.closest('.accordion-item');
            if (item.getBoundingClientRect().top < 0) item.scrollIntoView();
        });

        let last = null;
        try { last = localStorage.getItem(LAST_WIDGET_KEY); } catch (e) { /* storage blocked */ }
        const spot = this.spots.find(spot => spot.widgets.some(widget => widget.uid === last));
        if (spot) {
            this.selected[spot.id] = last;
            this.load(last);
        }
    }
});
