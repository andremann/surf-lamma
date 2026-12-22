// Small icons that say what a live page offers
Vue.component('live-icons', {
    props: ['has'],
    template: `
        <span class="live-icons">
            <i v-if="has.includes('station')" class="bi bi-graph-up" role="img" aria-label="wind readings"></i>
            <i v-if="has.includes('webcam')" class="bi bi-webcam" role="img" aria-label="webcam"></i>
        </span>`
})
