// The hidden page domani.html: where to go tomorrow for the wind, in Italian.
// For every place and hour it takes the mix of the models in compare.js, and the
// best run of daylight hours wins.

// The places of the map, see PLACES in map.js, without those that the alerts
// leave to a spot next to them
const CANDIDATES = SPOTS.map(spot => ({ id: spot.id, name: spot.name, at: spot.at }));
LIVE_LINKS.filter(link => link.at).forEach(link => {
    if (CANDIDATES.some(place => String(place.at) === String(link.at))) return;
    CANDIDATES.push({ id: link.name.replace(/\W+/g, '-'), name: link.name.replace(/ \d+$/, ''), at: link.at });
});
const PLACES_TOMORROW = CANDIDATES.filter(place => !COAST.skip[place.id]);
const HOME = PLACES_TOMORROW.find(place => place.id === COAST.home);

// Where the land is for the places that do not face west like most of the coast, see
// COAST.land. Estimates from the map.
const LANDS = { Baratti: [60, 200], Perelli: [300, 110], Carbonifera: [300, 110], Castiglione: [330, 120], 'Marina-di-Grosseto': [330, 120] };

// How good a wind is, in knots, from 0 to 1, blended in between
const WIND_VALUE = [[8, 0], [WINDY.wind, .5], [16, .9], [19, 1], [25, 1], [32, .5], [40, 0]];
const WINDS = [['nord', 'Tramontana'], ['nord-est', 'Grecale'], ['est', 'Levante'], ['sud-est', 'Scirocco'],
    ['sud', 'Ostro'], ['sud-ovest', 'Libeccio'], ['ovest', 'Ponente'], ['nord-ovest', 'Maestrale']];
// The Douglas scale: each name is for waves up to that height
const SEAS = [[.1, 'Quasi calmo'], [.5, 'Poco mosso'], [1.25, 'Mosso'], [2.5, 'Molto mosso'], [4, 'Agitato'], [6, 'Molto agitato'], [Infinity, 'Grosso']];

const known = value => value !== null && value !== undefined;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function windValue(wind) {
    const next = WIND_VALUE.findIndex(([knots]) => knots > wind);
    if (next < 1) return 0;
    const [from, to] = [WIND_VALUE[next - 1], WIND_VALUE[next]];
    return from[1] + (to[1] - from[1]) * (wind - from[0]) / (to[0] - from[0]);
}

function windOf(degrees) {
    return WINDS[Math.round(degrees / 45) % 8];
}

function skyOf(clouds, rain) {
    if (rain >= .3) return { mood: 'rain', icon: 'bi-cloud-rain-heavy-fill', name: 'Pioggia' };
    if (clouds >= 80) return { mood: 'cloudy', icon: 'bi-clouds-fill', name: 'Coperto' };
    if (clouds >= 35) return { mood: 'mixed', icon: 'bi-cloud-sun-fill', name: 'Poco nuvoloso' };
    return { mood: 'sunny', icon: 'bi-sun-fill', name: 'Sereno' };
}

// The daylight hours of a day at a place, each with the mix of the models
function dayHours(place, wind, waves, date) {
    const winds = MODELS.map(model => model.wind);
    return wind.time.map((time, i) => {
        if (time.slice(0, 10) !== date || isNight(fromItalian(time), place.at)) return null;
        const mixed = field => wind[field + '_mix'][i];
        const speeds = winds.map(name => (wind['wind_speed_10m_' + name] || [])[i]);
        if (!known(mixed('wind_speed_10m')) || !known(mixed('wind_direction_10m'))) return null;
        const at = waves ? waves.time.indexOf(time) : -1;
        const sea = field => at < 0 ? null : waves[field + '_mix'][at];
        const hour = {
            time: time, speeds: speeds, wind: mixed('wind_speed_10m'), gusts: mixed('wind_gusts_10m'), direction: mixed('wind_direction_10m'),
            air: mixed('temperature_2m'), clouds: mixed('cloud_cover'), rain: mixed('precipitation') || 0,
            height: sea('wave_height'), period: sea('wave_period')
        };
        const [from, to] = LANDS[place.id] || COAST.land;
        hour.fromLand = from < to ? hour.direction >= from && hour.direction <= to : hour.direction >= from || hour.direction <= to;
        const blows = speeds.filter(known);
        const sure = blows.filter(speed => Math.round(speed) >= WINDY.wind).length / blows.length;
        // Less for uncertain, gusty, offshore or wet hours
        hour.value = windValue(hour.wind) * (.5 + .5 * sure)
            * Math.min(1, Math.max(.6, 1.6 - .4 * hour.gusts / Math.max(1, hour.wind)))
            * (hour.fromLand ? .85 : 1) * (hour.rain >= .3 ? .85 : 1);
        return hour;
    }).filter(Boolean);
}

// The best run of hours of a day: at least PROMISING_HOURS, and longer is better up
// to four. Without wind it is the PROMISING_HOURS with the most.
function bestRun(hours) {
    let best = null;
    const consider = (from, to, value, windy) => { if (!best || value > best.value) best = { from: from, to: to, value: value, windy: windy }; };
    for (let from = 0; from < hours.length; from++) {
        let to = from;
        while (to < hours.length && Math.round(hours[to].wind) >= WINDY.wind) to++;
        if (to - from >= PROMISING_HOURS) {
            const values = hours.slice(from, to).map(hour => hour.value).sort((a, b) => b - a).slice(0, 4);
            consider(from, to, 1 + values.reduce((sum, value) => sum + value, 0), true);
            from = to;
        }
    }
    for (let from = 0; !(best && best.windy) && from + PROMISING_HOURS <= hours.length; from++) {
        // Less than any run with wind
        consider(from, from + PROMISING_HOURS, mean(hours.slice(from, from + PROMISING_HOURS).map(hour => hour.wind)) / 100, false);
    }
    return best;
}

// A place with its best hours, in the words of the page
function advice(place, hours) {
    const run = bestRun(hours);
    if (!run) return null;
    const inside = hours.slice(run.from, run.to);
    const average = field => mean(inside.map(hour => hour[field]).filter(known));
    const degrees = meanWind(inside).degrees;
    const height = average('height');
    const rain = inside.reduce((sum, hour) => sum + hour.rain, 0);
    const gusts = Math.round(Math.max(...inside.map(hour => hour.gusts)));
    const label = time => String(Number(time.slice(11, 13)));
    // Each model by its mean over those hours
    const models = MODELS.map((model, m) => mean(inside.map(hour => hour.speeds[m]).filter(known))).filter(known);
    const landward = inside.filter(hour => hour.fromLand).length * 2 > inside.length;
    return {
        id: place.id, name: place.name, value: run.value, windy: run.windy, away: distance(place.at, HOME.at),
        from: label(inside[0].time), to: String(Number(label(inside[inside.length - 1].time)) + 1),
        wind: Math.round(average('wind')), gusts: gusts, degrees: degrees, windFrom: windOf(degrees)[0], windName: windOf(degrees)[1],
        sea: height === null ? null : { height: height.toFixed(1).replace('.', ','), meters: height, period: Math.round(average('period')), name: SEAS.find(([top]) => height <= top)[1] },
        air: Math.round(average('air')), sky: skyOf(average('clouds'), rain / inside.length), rain: rain >= .1 ? rain.toFixed(1).replace('.', ',') : null,
        agree: models.filter(wind => Math.round(wind) >= WINDY.wind).length, models: models.length,
        hours: hours.map((hour, i) => ({
            label: label(hour.time), wind: Math.round(hour.wind), degrees: hour.direction, from: windOf(hour.direction)[0],
            sky: skyOf(hour.clouds, hour.rain), inside: i >= run.from && i < run.to
        })),
        warnings: [
            run.windy && landward && 'Vento da terra: ti spinge al largo. Non uscire da solo.',
            gusts >= 30 && 'Raffiche forti: solo per esperti.',
            height > 2.5 && 'Mare grosso: solo per esperti.'
        ].filter(Boolean),
        link: './#' + place.id + '/Mix@' + hourText(fromItalian(inside[0].time))
    };
}

// The rider without wind: he sits facing it, then lies down and paddles, dragging the
// wing with his feet, and sits up again. Lengths, and angles in degrees: 0 is to the
// right and 90 down. The head is from the shoulder. The arms are
// the angles of the upper two, always opposite when he paddles, and the bend of the elbows. From one pose to the other the legs pass through the water.
const SITTING = { hip: [23, -17], torso: [53, -82], head: [0, -26], thigh: [50, 214], shin: [40, 127], arms: [120, 120, 67] };
const LYING = { hip: [36, -18], torso: [70, -162], head: [-20, -20], thigh: [43, -11], shin: [38, 18], arms: [180, 0, -10] };
const ARM = [28, 30]; // from the shoulder to the elbow, and to the hand
const CALM_SITS = 7; // seconds, as the others
const CALM_MOVES = 1.8;
const CALM_STROKE = 2.6; // a whole turn of the arms
const CALM_STROKES = 3;

// The drawing after some seconds
function calmPose(seconds) {
    const paddles = CALM_STROKE * CALM_STROKES;
    const time = seconds % (CALM_SITS + 2 * CALM_MOVES + paddles) - CALM_SITS;
    const part = Math.max(0, Math.min(1, time / CALM_MOVES, (2 * CALM_MOVES + paddles - time) / CALM_MOVES));
    const lying = part * part * (3 - 2 * part);
    const turn = Math.max(0, Math.min(paddles, time - CALM_MOVES)) / CALM_STROKE * 360;
    const now = name => SITTING[name].map((value, i) => value + (LYING[name][i] - value) * lying);
    const from = ([x, y], [length, angle]) => [x + length * Math.cos(angle * Math.PI / 180), y + length * Math.sin(angle * Math.PI / 180)];
    const line = points => 'M' + points.map(point => point.map(value => value.toFixed(1)).join(',')).join(' L');
    const hip = now('hip');
    const shoulder = from(hip, now('torso'));
    const knee = from(hip, now('thigh'));
    const [near, far, bend] = now('arms');
    // As in the crawl: almost straight to the front and to the back, bent under water, and more over it
    const arm = angle => {
        const height = Math.sin((angle - turn) * Math.PI / 180);
        const elbow = from(shoulder, [ARM[0], angle - turn]);
        return line([shoulder, elbow, from(elbow, [ARM[1], angle - turn + bend - (lying === 1 ? (height < 0 ? 80 : 40) * height * height : 0)])]);
    };
    return {
        body: line([shoulder, hip, knee, from(knee, now('shin'))]),
        near: arm(near),
        far: arm(far),
        head: now('head').map((value, i) => Number((value + shoulder[i]).toFixed(1)))
    };
}

// `head` tells where the head is
Vue.component('calm-rider', {
    data: () => ({ pose: calmPose(0) }),
    template: `
        <g>
            <path class="body" v-bind:d="pose.far" />
            <path class="board" transform="translate(12 0) scale(-1 1)" d="M-84,4 Q-88,-10 -66,-10 L74,-12 Q104,-14 96,-4 Q70,14 -62,14 Q-80,14 -84,4 Z" />
            <path class="body" v-bind:d="pose.body" />
            <circle class="head" v-bind:cx="pose.head[0]" v-bind:cy="pose.head[1]" r="15" />
            <path class="body" v-bind:d="pose.near" />
        </g>`,
    watch: {
        'pose.head'(head, before) { if (String(head) !== String(before)) this.$emit('head', head); }
    },
    mounted() {
        this.$emit('head', this.pose.head);
        // Only sitting for who does not want things to move
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let start = null;
        const draw = now => {
            if (start === null) start = now;
            this.pose = Object.freeze(calmPose((now - start) / 1000));
            this.frame = requestAnimationFrame(draw);
        };
        this.frame = requestAnimationFrame(draw);
    },
    beforeDestroy() { cancelAnimationFrame(this.frame); }
});

new Vue({
    el: '#domani',
    data: { status: 'loading', date: null, ranked: [], enough: WINDY.wind, named: false, playing: false, from: 0, head: [30, -96] }, // loading | ready | error
    computed: {
        day() {
            return this.date && new Date(this.date + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
        },
        best() { return this.ranked[0]; },
        // Two more with wind, not next door to the ones before
        others() {
            return this.ranked.slice(1).reduce((chosen, one) => {
                const far = [this.best].concat(chosen).every(other => distance(this.at(one), this.at(other)) >= 10);
                return one.windy && far && chosen.length < 2 ? chosen.concat(one) : chosen;
            }, []);
        },
        verdict() {
            const best = this.best;
            if (this.status !== 'ready') return { go: true };
            if (!best.windy) return { go: false, title: 'Domani si riposa.', text: 'Vento non ce n\'è abbastanza, da nessuna parte.' };
            if (best.wind >= 32) return { go: false, storm: true, title: 'Domani è troppo!', text: 'Vento da burrasca: meglio guardare il mare da riva.' };
            if (best.agree * 2 <= best.models) return { go: true, title: 'Forse sì:' };
            return { go: true, title: best.wind >= 16 ? 'Si vola:' : 'Si esce:' };
        },
        // Wind to go out and waves to surf, by the rule of the Compare table
        surf() {
            const sea = this.status === 'ready' && this.verdict.go && this.best.sea;
            return Boolean(sea) && PROMISING.waves.some(least => Number(sea.meters.toFixed(1)) >= least.height && sea.period >= least.period);
        },
        // The scene that takes presses
        flies() { return this.status === 'ready' && this.verdict.go && !this.surf; },
        // Who is in the drawing without wind or with too much, and where the head is
        who() {
            if (this.verdict.go) return null;
            return this.verdict.storm ? { name: 'Enrico', at: 'translate(7 -116)' } : { name: 'Fulvio', at: 'translate(' + this.head.join(' ') + ')', says: '#@%&?!' };
        },
        mood() { return this.status === 'ready' ? this.best.sky.mood : 'sunny'; },
        // For the drawing
        knots() { return this.status === 'ready' ? this.best.wind : 10; },
        toLeft() { return this.status === 'ready' && this.best.degrees < 180; }, // the wind comes from the east
        streaks() { return Math.min(16, Math.round(this.knots / 2)); },
        streakTime() { return Math.max(1.2, 40 / Math.max(5, this.knots)); },
        clouds() {
            const some = ['translate(690 210) scale(1.1)', 'translate(960 290) scale(.8)'];
            return this.mood === 'mixed' ? some : some.concat('translate(380 190) scale(.9)', 'translate(60 260) scale(1.2)', 'translate(1010 150) scale(1)');
        }
    },
    methods: {
        // Takes over from the height he has now, as he may be jumping
        press(event) {
            if (!this.flies || event.button) return;
            if (this.playing) this.$refs.ride.press();
            else {
                this.from = -new DOMMatrix(getComputedStyle(this.$refs.jump).transform).f;
                this.playing = true;
            }
        },
        at(one) { return PLACES_TOMORROW.find(place => place.id === one.id).at; },
        // Higher waves for a rougher sea, and the highest with too much wind. Wider than the drawing by one wave on each side, for the movement.
        wave(level, scale) {
            const meters = this.status === 'ready' && this.best.sea ? this.best.sea.meters : .5;
            const top = (this.verdict.storm ? 110 : Math.min(70, 8 + 24 * meters)) * scale;
            let path = 'M-300,' + level;
            for (let x = -300; x < 1500; x += 300) path += ' q75,' + -top + ' 150,0 t150,0';
            return path + ' V720 H-300 Z';
        },
        load(ahead) {
            const days = ahead || 1;
            this.status = 'loading';
            // Noon does not depend on the change to summer time
            const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
            this.date = new Date(Date.parse(today + 'T12:00Z') + days * 24 * HOUR).toISOString().slice(0, 10);
            const positions = PLACES_TOMORROW.map(place => place.at);
            return Promise.all([
                alertData('api', 'forecast', positions, 'wind', {
                    wind_speed_unit: 'kn', forecast_days: days + 1,
                    hourly: ALERT_FIELDS.wind.concat('temperature_2m', 'cloud_cover', 'precipitation')
                }),
                alertData('marine-api', 'marine', positions, 'waves', { forecast_days: days + 1 }).catch(() => null),
                // Where each model ends, for its weight in the mix: the same for all the places
                alertData('api', 'forecast', [HOME.at], 'wind', { hourly: 'wind_speed_10m', forecast_days: COMPARE_DAYS }),
                alertData('marine-api', 'marine', [HOME.at], 'waves', { hourly: 'wave_height', forecast_days: COMPARE_DAYS }).catch(() => null)
            ]).then(([wind, waves, [allWind], allWaves]) => {
                const now = italianHour();
                wind.forEach(one => addMix(one, 'wind', now, lastTimes(allWind, 'wind'), [{ field: 'cloud_cover' }]));
                if (!allWaves) waves = null;
                if (waves) waves.forEach(one => addMix(one, 'waves', now, lastTimes(allWaves[0], 'waves')));
                const ranked = PLACES_TOMORROW.map((place, i) => advice(place, dayHours(place, wind[i], waves && waves[i], this.date))).filter(Boolean);
                if (!ranked.length) throw new Error('No data');
                ranked.sort((a, b) => b.value - a.value);
                // Differences this small mean nothing: the closest to home wins
                const close = ranked.filter(one => one.windy === ranked[0].windy && one.value >= ranked[0].value * .97).sort((a, b) => a.away - b.away);
                this.ranked = Object.freeze([close[0]].concat(ranked.filter(one => one !== close[0])));
                this.status = 'ready';
            }).catch(() => { this.status = 'error'; });
        }
    },
    created() { this.load(); }
});
