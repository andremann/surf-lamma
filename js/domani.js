// The pages domani.html and oggi.html: where to go for the wind tomorrow, or in what is
// left of today, in Italian. Without wind it is where to surf, if the waves are good. What they show is in day-page.js.
// For every place and hour it takes the mix of the models in compare.js, and the
// best run of daylight hours wins. But if home is good enough it comes first, and the
// others are only those that are as good or better. It comes first with too much wind
// too: then the others are those where it is less.

// The places of the map, see PLACES in map.js, without those that the alerts
// leave to a spot next to them
const CANDIDATES = SPOTS.map(spot => ({ id: spot.id, name: spot.name, at: spot.at }));
LIVE_LINKS.filter(link => link.at).forEach(link => {
    if (CANDIDATES.some(place => String(place.at) === String(link.at))) return;
    CANDIDATES.push({ id: link.name.replace(/\W+/g, '-'), name: link.name.replace(/ \d+$/, ''), at: link.at });
});
const DAY_PLACES = CANDIDATES.filter(place => !COAST.skip[place.id]);
// The surf spots, whatever they are for the wind, and all those to ask the forecast for
const SURF_PLACES = CANDIDATES.filter(place => COAST.surf.includes(place.id));
const ALL_PLACES = CANDIDATES.filter(place => DAY_PLACES.includes(place) || SURF_PLACES.includes(place));
// Waves above these metres are drawn breaking, and with wind he surfs them however short they are
const ROLLING = 1.5;
// Which of the two pages this is
const TODAY = /oggi/.test(location.pathname);
const HOME = DAY_PLACES.find(place => place.id === COAST.home);

// Where the land is for the places that do not face west like most of the coast, see
// COAST.land. Estimates from the map.
const LANDS = { Baratti: [60, 200], Perelli: [300, 110], Carbonifera: [300, 110], Castiglione: [330, 120], 'Marina-di-Grosseto': [330, 120] };

// How good a wind is, in knots, from 0 to 1, blended in between
const WIND_VALUE = [[8, 0], [WINDY.wind, .5], [16, .9], [19, 1], [25, 1], [32, .5], [40, 0]];
// Too much to go out: the mean wind of the best hours, or the strongest gust in them, in knots
const GALE = { wind: 32, gusts: 40 };
// Less wind is too much with high waves: the strongest gust, in knots, with the highest waves, in metres
const ROUGH = { gusts: 30, height: 2 };
const WINDS = [['nord', 'Tramontana'], ['nord-est', 'Grecale'], ['est', 'Levante'], ['sud-est', 'Scirocco'],
    ['sud', 'Ostro'], ['sud-ovest', 'Libeccio'], ['ovest', 'Ponente'], ['nord-ovest', 'Maestrale']];
// The Douglas scale: each name is for waves up to that height
const SEAS = [[.1, 'Quasi calmo'], [.5, 'Poco mosso'], [1.25, 'Mosso'], [2.5, 'Molto mosso'], [4, 'Agitato'], [6, 'Molto agitato'], [Infinity, 'Grosso']];

const known = value => value !== null && value !== undefined;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

// The lowest and the highest of some values, like 18–24, or one number if they are the same.
// The characters around the dash, which do not show, keep the two on one line.
function rangeOf(values, digits = 0) {
    const [low, high] = [Math.min(...values), Math.max(...values)].map(value => value.toFixed(digits).replace('.', ','));
    return low === high ? low : low + '\u2060–\u2060' + high;
}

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

// The daylight hours of a day at a place, each with the mix of the models. Of today only
// those from now on.
function dayHours(place, wind, waves, date) {
    const winds = MODELS.map(model => model.wind);
    const now = italianHour(); // slow, and there are hundreds of hours
    return wind.time.map((time, i) => {
        if (time.slice(0, 10) !== date || time < now || isNight(fromItalian(time), place.at)) return null;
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

// Whether there is still time to go out on a day: enough daylight hours somewhere
function daylight(date) {
    const now = italianHour();
    const hours = Array.from({ length: 24 }, (none, i) => date + 'T' + String(i).padStart(2, '0') + ':00').filter(time => time >= now);
    return DAY_PLACES.some(place => hours.filter(time => !isNight(fromItalian(time), place.at)).length >= PROMISING_HOURS);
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

// The best run of hours to surf without a wing, by the rule of the Compare table, or null.
// Higher and longer waves are better, and clean ones: with little wind, or from the land.
function surfRun(hours) {
    const good = hours.map(hour => promising(hour.height, hour.period, hour.wind, hour.direction, hour.gusts));
    let best = null;
    for (let from = 0; from < hours.length; from++) {
        let to = from;
        while (to < hours.length && good[to]) to++;
        if (to - from >= PROMISING_HOURS) {
            const values = hours.slice(from, to).map(hour => hour.height ** 2 * hour.period * (hour.fromLand || hour.wind < 6 ? 1 : .8)).sort((a, b) => b - a).slice(0, 4);
            const value = values.reduce((sum, value) => sum + value, 0);
            if (!best || value > best.value) best = { from: from, to: to, value: value, windy: false, surf: true };
        }
        from = Math.max(from, to - 1);
    }
    return best;
}

// A place with its best hours, in the words of the page: those for the wind, or a run of its own
function advice(place, hours, found) {
    const run = found || bestRun(hours);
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
    const all = field => inside.map(hour => hour[field]).filter(known);
    const rough = gusts >= ROUGH.gusts && Number(Math.max(0, ...all('height')).toFixed(1)) >= ROUGH.height;
    const landward = inside.filter(hour => hour.fromLand).length * 2 > inside.length;
    return {
        id: place.id, name: place.name, value: run.value, windy: run.windy, surf: Boolean(run.surf), away: distance(place.at, HOME.at),
        from: label(inside[0].time), to: String(Number(label(inside[inside.length - 1].time)) + 1),
        wind: Math.round(average('wind')), gusts: gusts, winds: rangeOf(all('wind')), blows: rangeOf(all('gusts')),
        gale: run.windy && (Math.round(average('wind')) >= GALE.wind || gusts >= GALE.gusts) || Boolean(run.windy || run.surf) && rough, degrees: degrees, windFrom: windOf(degrees)[0], windName: windOf(degrees)[1],
        sea: height === null ? null : { height: rangeOf(all('height'), 1), meters: height, period: Math.round(average('period')), name: SEAS.find(([top]) => height <= top)[1] },
        air: Math.round(average('air')), sky: skyOf(average('clouds'), rain / inside.length), rain: rain >= .1 ? rain.toFixed(1).replace('.', ',') : null,
        agree: models.filter(wind => Math.round(wind) >= WINDY.wind).length, models: models.length,
        hours: hours.map((hour, i) => ({
            label: label(hour.time), wind: Math.round(hour.wind), height: known(hour.height) ? hour.height : 0, degrees: hour.direction, from: windOf(hour.direction)[0],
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

// What the weather is like now at a place, for the drawing when the day is over
function weatherNow(wind, waves) {
    const now = italianHour();
    const at = source => field => source ? source[field + '_mix'][source.time.indexOf(now)] : null;
    const [air, sea] = [at(wind), at(waves)];
    if (!known(air('wind_speed_10m'))) return null;
    return {
        wind: Math.round(air('wind_speed_10m')), degrees: air('wind_direction_10m'), windFrom: windOf(air('wind_direction_10m'))[0],
        sky: skyOf(air('cloud_cover'), air('precipitation') || 0),
        sea: known(sea('wave_height')) ? { meters: sea('wave_height'), height: sea('wave_height').toFixed(1).replace('.', ',') } : null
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
    template: DAY_PAGE,
    data: { today: TODAY, status: 'loading', date: null, ranked: [], enough: WINDY.wind, named: false, playing: false, from: 0, head: [30, -96], now: null, asked: null, sun: 0, home: HOME.name, homeId: HOME.id }, // loading | ready | over (it is getting dark) | error
    computed: {
        day() {
            return this.date && new Date(this.date + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
        },
        best() { return this.ranked[0]; },
        // Two more with wind or waves, and not too much, not next door to the ones before
        others() {
            return this.ranked.slice(1).reduce((chosen, one) => {
                const far = [this.best].concat(chosen).every(other => distance(this.at(one), this.at(other)) >= 10);
                return (one.windy || one.surf) && !one.gale && far && chosen.length < 2 ? chosen.concat(one) : chosen;
            }, []);
        },
        verdict() {
            const best = this.best;
            if (this.status === 'over') return { go: false, title: 'Per oggi è finita.', text: (this.light === 'night' ? 'È buio' : 'Il sole se ne va') + ': se ne riparla domani.' };
            if (this.status !== 'ready') return { go: true };
            const day = this.today ? 'Oggi' : 'Domani';
            const near = best.id === HOME.id ? ' a km0:' : ':'; // no need to travel
            if (best.gale) return { go: false, storm: true, title: day + ' è troppo!', text: 'Burrasca ' + this.toPlace(best.name) + ': meglio guardare il mare da riva.' };
            if (best.surf) return { go: true, title: 'Si surfa' + near };
            if (!best.windy) return { go: false, title: day + ' si riposa.', text: (this.today ? 'Da adesso in poi vento' : 'Vento') + ' non ce n\'è abbastanza, da nessuna parte.' };
            if (best.agree * 2 <= best.models) return { go: true, title: 'Forse sì:' };
            return { go: true, title: (best.wind >= 16 ? 'Si vola' : 'Si esce') + near };
        },
        // Waves to surf, with the wing if there is wind to go out: by the rule of the Compare table
        surf() {
            if (this.status === 'ready' && this.best.surf) return true;
            const sea = this.status === 'ready' && this.verdict.go && this.best.sea;
            return Boolean(sea) && (this.rolling > 0 || PROMISING.waves.some(least => Number(sea.meters.toFixed(1)) >= least.height && sea.period >= least.period));
        },
        // The size of the breaking waves in the drawing, or 0 without them. By the height as shown.
        rolling() {
            const meters = this.shown && this.shown.sea ? Number(this.shown.sea.meters.toFixed(1)) : 0;
            return meters > ROLLING ? Math.min(1.5, .6 + .25 * meters) : 0;
        },
        // The scene that takes presses
        flies() { return this.status === 'ready' && this.verdict.go && !this.surf; },
        // Who is in the drawing without wind or with too much, and where the head is
        who() {
            if (this.verdict.go || this.light) return null;
            return this.verdict.storm ? { name: 'Enrico', at: 'translate(7 -116)' } : { name: 'Fulvio', at: 'translate(' + this.head.join(' ') + ')', says: '#@%&?!' };
        },
        // The weather in the drawing: that of the best hours, or the one of now when the day is over
        shown() { return this.status === 'ready' ? this.best : this.status === 'over' ? this.now : null; },
        mood() { return this.shown ? this.shown.sky.mood : 'sunny'; },
        // When the day is over: it is dark when the sun is 6 degrees down
        light() { return this.status !== 'over' ? null : this.sun < -6 ? 'night' : 'sunset'; },
        // The sun goes down to the horizon, and then quickly behind it
        sunLevel() { return this.light && { '--sun': Math.round(this.sun > 0 ? Math.max(190, 490 - 14 * this.sun) : Math.min(720, 490 - 130 * this.sun)) + 'px' }; },
        // For the drawing
        knots() { return this.shown ? this.shown.wind : this.status === 'over' ? 4 : 10; },
        toLeft() { return Boolean(this.shown) && this.shown.degrees < 180; }, // the wind comes from the east
        streaks() { return Math.min(16, Math.round(this.knots / 2)); },
        streakTime() { return Math.max(1.2, 40 / Math.max(5, this.knots)); },
        clouds() {
            const some = ['translate(690 210) scale(1.1)', 'translate(960 290) scale(.8)'];
            return this.mood === 'mixed' ? some : some.concat('translate(380 190) scale(.9)', 'translate(60 260) scale(1.2)', 'translate(1010 150) scale(1)');
        }
    },
    methods: {
        // From the drawing it waits with to that of the forecast: one fades into the other,
        // where the browser can do it
        fade(change) {
            if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
            const fading = document.startViewTransition(() => { change(); return this.$nextTick(); });
            fading.ready.catch(() => {}); // it may be skipped, and the change is made anyway
            return fading.updateCallbackDone;
        },
        // Takes over from the height he has now, as he may be jumping
        press(event) {
            if (!this.flies || event.button) return;
            if (this.playing) this.$refs.ride.press();
            else {
                this.from = -new DOMMatrix(getComputedStyle(this.$refs.jump).transform).f;
                this.playing = true;
            }
        },
        // The name of a place after 'at', in Italian: "a Lillatro", but "ai Tre ponti"
        toPlace(name) { return (/^Tre /.test(name) ? 'ai ' : 'a ') + name; },
        at(one) { return ALL_PLACES.find(place => place.id === one.id).at; },
        // Higher waves for a rougher sea, and the highest with too much wind. Wider than the drawing by one wave on each side, for the movement.
        wave(level, scale) {
            const meters = this.shown && this.shown.sea ? this.shown.sea.meters : .5;
            const top = (this.verdict.storm ? 110 : Math.min(70, 8 + 24 * meters)) * scale;
            let path = 'M-300,' + level;
            for (let x = -300; x < 1500; x += 300) path += ' q75,' + -top + ' 150,0 t150,0';
            return path + ' V720 H-300 Z';
        },
        lookOut() { this.sun = sunHeight(Date.now(), HOME.at); },
        // The weather of now close to home. Without an answer the drawing has a calm evening.
        askNow() {
            this.asked = italianHour();
            const days = { forecast_days: COMPARE_DAYS };
            return Promise.all([
                alertData('api', 'forecast', [HOME.at], 'wind', Object.assign({ wind_speed_unit: 'kn', hourly: ALERT_FIELDS.wind.concat('cloud_cover', 'precipitation') }, days)),
                alertData('marine-api', 'marine', [HOME.at], 'waves', days).catch(() => [null])
            ]).then(([[wind], [waves]]) => {
                addMix(wind, 'wind', italianHour(), undefined, [{ field: 'cloud_cover' }]);
                if (waves) addMix(waves, 'waves', italianHour());
                const now = Object.freeze(weatherNow(wind, waves));
                return this.fade(() => { this.now = now; });
            }).catch(() => {});
        },
        load(ahead) {
            const days = ahead === undefined ? this.today ? 0 : 1 : ahead;
            this.status = 'loading';
            // Noon does not depend on the change to summer time
            const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
            this.date = new Date(Date.parse(today + 'T12:00Z') + days * 24 * HOUR).toISOString().slice(0, 10);
            // Only today can be over
            if (this.today && !daylight(this.date)) {
                this.lookOut();
                this.status = 'over';
                return this.askNow();
            }
            const positions = ALL_PLACES.map(place => place.at);
            // The icons are in a font that the browser asks for only when there is one to show.
            // Without waiting they would come late, and move the words next to them.
            const icons = document.fonts ? Promise.race([document.fonts.load('1rem bootstrap-icons'), new Promise(done => setTimeout(done, 3000))]).catch(() => {}) : null;
            return Promise.all([
                alertData('api', 'forecast', positions, 'wind', {
                    wind_speed_unit: 'kn', forecast_days: days + 1,
                    hourly: ALERT_FIELDS.wind.concat('temperature_2m', 'cloud_cover', 'precipitation')
                }),
                alertData('marine-api', 'marine', positions, 'waves', { forecast_days: days + 1 }).catch(() => null),
                // Where each model ends, for its weight in the mix: the same for all the places
                alertData('api', 'forecast', [HOME.at], 'wind', { hourly: 'wind_speed_10m', forecast_days: COMPARE_DAYS }),
                alertData('marine-api', 'marine', [HOME.at], 'waves', { hourly: 'wave_height', forecast_days: COMPARE_DAYS }).catch(() => null),
                icons
            ]).then(([wind, waves, [allWind], allWaves]) => {
                const now = italianHour();
                wind.forEach(one => addMix(one, 'wind', now, lastTimes(allWind, 'wind'), [{ field: 'cloud_cover' }]));
                if (!allWaves) waves = null;
                if (waves) waves.forEach(one => addMix(one, 'waves', now, lastTimes(allWaves[0], 'waves')));
                const hoursAt = place => {
                    const i = ALL_PLACES.indexOf(place);
                    return dayHours(place, wind[i], waves && waves[i], this.date);
                };
                // Differences this small mean nothing
                const par = (one, other) => one.value >= other.value * .97;
                const surfing = () => SURF_PLACES.map(place => {
                    const hours = hoursAt(place);
                    const run = surfRun(hours);
                    return run && advice(place, hours, run);
                }).filter(Boolean).sort((a, b) => a.gale - b.gale || b.value - a.value);
                let ranked = DAY_PLACES.map(place => advice(place, hoursAt(place))).filter(Boolean);
                if (!ranked.length) throw new Error('No data');
                // No need to travel when there is wind at home, or waves to surf. With too much it
                // is still the place to tell about.
                const homeHours = hoursAt(HOME);
                const windy = advice(HOME, homeHours);
                const waving = COAST.surf.includes(HOME.id) && surfRun(homeHours);
                const home = windy && windy.windy ? windy : waving ? advice(HOME, homeHours, waving) : null;
                if (home) {
                    // Wind is better than waves alone
                    const flying = ranked.filter(one => one.windy && !one.gale && (home.surf || home.gale || par(one, home))).sort((a, b) => b.value - a.value);
                    const better = home.surf || home.gale ? flying.concat(surfing().filter(one => home.gale || par(one, home))) : flying;
                    return this.fade(() => {
                        this.ranked = Object.freeze([home].concat(better.filter(one => one.id !== home.id)));
                        this.status = 'ready';
                    });
                }
                // A place with too much wind comes after any other with enough
                const order = one => one.windy ? one.gale ? 1 : 2 : 0;
                ranked.sort((a, b) => order(b) - order(a) || b.value - a.value);
                if (!ranked[0].windy) {
                    const waves = surfing();
                    if (waves.length) ranked = waves;
                }
                // Of those on par the closest to home wins
                const close = ranked.filter(one => order(one) === order(ranked[0]) && par(one, ranked[0])).sort((a, b) => a.away - b.away);
                return this.fade(() => {
                    this.ranked = Object.freeze([close[0]].concat(ranked.filter(one => one !== close[0])));
                    this.status = 'ready';
                });
            }).catch(() => { this.status = 'error'; });
        }
    },
    created() {
        this.load();
        // While the page is open the sun goes down, the weather changes every hour, and a new day comes
        setInterval(() => {
            if (this.status !== 'over') return;
            this.lookOut();
            if (italianHour().slice(0, 10) !== this.date) this.load();
            else if (italianHour() !== this.asked) this.askNow();
        }, 60000);
    }
});
