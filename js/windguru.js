// Loads Windguru widgets on demand: a spot is fetched the first time its panel
// is opened, then kept. The last opened spot is also fetched in the background
// on the next visit, so it is usually ready by the time it is opened.
const LAST_SPOT_KEY = 'surf-lamma:last-spot';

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

Vue.component('windguru-widget', {
    props: ['widget'],
    data: () => ({ status: 'idle' }), // idle | loading | ready | error
    template: `
        <div>
            <div v-show="status !== 'ready'" class="widget-status" role="status">
                <template v-if="status === 'error'">
                    Windguru did not respond.
                    <button type="button" class="btn btn-sm btn-secondary" v-on:click="load">Retry</button>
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
    data: () => ({ spots: SPOTS }),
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
                        <windguru-widget v-for="widget in spot.widgets" v-bind:key="widget.uid"
                            v-bind:ref="spot.id" v-bind:widget="widget"></windguru-widget>
                    </div>
                </div>
            </div>
        </div>`,
    methods: {
        load(id) {
            (this.$refs[id] || []).forEach(widget => widget.load());
        }
    },
    mounted() {
        this.$el.addEventListener('show.bs.collapse', event => {
            const id = event.target.dataset.spot;
            this.load(id);
            try { localStorage.setItem(LAST_SPOT_KEY, id); } catch (e) { /* storage blocked */ }
        });
        try { this.load(localStorage.getItem(LAST_SPOT_KEY)); } catch (e) { /* storage blocked */ }
    }
});
