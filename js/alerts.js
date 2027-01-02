// The good hours of the next week for every place on the map: the rings around the
// pins and the "Coming up" list. The rules are those of the boxes in the Compare
// table, see judge in compare.js, without the borderline ones. The table has boxes
// for every model; here the finest model with good hours on a day speaks for it.
const ALERT_DAYS = 7;
const ALERT_FIELDS = {
    wind: ['wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m'],
    waves: ['wave_height', 'wave_period']
};
// Trust: how many forecasts out of those that could have said otherwise agree that
// at least half of the hours of an alert are good. For the wind they are the models
// themselves if at least ALERT_MODELS reach those hours, which is about three
// days. Later they are the 51 runs of ECMWF, all from a slightly different start.
// For surf each of them is combined with each wave model. Open-Meteo has no wave
// runs, and a few models that agree can all be wrong: each counts as many times as
// there are ALERT_ERRORS, with lower and higher waves. The typical error, as a part
// of the height, is an assumption: 12% now and 4% more each day; a third of it for
// the period. So the trust is an estimate.
const ALERT_MODELS = 3;
const ALERT_RUNS = 'ecmwf_ifs025';
const ALERT_ERRORS = [-1.28, -.52, 0, .52, 1.28]; // the middles of five equal parts of a bell curve
// Wave models that only have a say in the trust, besides those of the table
const ALERT_WAVES = ['gwam'];
// Alerts with less trust than this are paler
const ALERT_TRUSTED = .5;
// and with less than this they are not shown
const ALERT_LEAST = .3;

// One request for all the places, given as positions
function alertData(host, path, positions, from, extra) {
    const query = new URLSearchParams(Object.assign({
        latitude: positions.map(at => at[0]), longitude: positions.map(at => at[1]),
        hourly: ALERT_FIELDS[from], models: MODELS.map(model => model[from]).filter(Boolean).concat(from === 'waves' ? ALERT_WAVES : []),
        forecast_days: ALERT_DAYS + 1, timezone: 'Europe/Rome', cell_selection: 'sea'
    }, extra));
    return fetch('https://' + host + '.open-meteo.com/v1/' + path + '?' + query).then(response => {
        if (!response.ok) throw new Error('Open-Meteo: ' + response.status);
        return response.json();
    }).then(data => [].concat(data).map(one => one.hourly));
}

// Every place counts towards the limits of Open-Meteo, so what came is kept for an hour
// for who else needs it, and for the next visits in the cache of the browser: it is too
// big for localStorage. `key` is all that the data depend on, besides the coast and the
// models. Not after midnight, as the forecasts start from the day they are asked for.
// Gives the answer and when it was asked for.
const DATA_KEPT = HOUR;
const dataKept = {};
function keptData(name, key, ask) {
    const id = JSON.stringify([name, key, italianHour().slice(0, 10), MODELS.map(model => model.wind)]);
    const fresh = data => data && Date.now() - data.asked < DATA_KEPT;
    const old = dataKept[id];
    if (old && (!old.asked || fresh(old))) return old.data;
    const store = 'surf-lamma-' + COAST.id + '-' + name;
    const address = './kept/' + encodeURIComponent(id);
    const inCache = typeof caches === 'undefined' ? Promise.resolve(null)
        : caches.open(store).then(cache => cache.match(address)).then(found => found && found.json()).catch(() => null);
    const entry = dataKept[id] = {};
    entry.data = inCache.then(data => fresh(data) ? data : ask().then(answer => {
        const data = { asked: Date.now(), answer: answer };
        if (typeof caches !== 'undefined') {
            // Instead of the one before
            const text = JSON.stringify(data);
            caches.delete(store).then(() => caches.open(store)).then(cache => cache.put(address, new Response(text))).catch(() => { /* no room: ask again */ });
        }
        return data;
    })).then(data => {
        entry.asked = data.asked;
        return data;
    });
    entry.data.catch(() => { delete dataKept[id]; });
    return entry.data;
}

// The wind at all the places, for the alerts and for the map, see wind.js
function placesWind() {
    const positions = PLACES.map(place => place.at);
    return keptData('places', [positions, ALERT_DAYS, ALERT_FIELDS.wind], () => alertData('api', 'forecast', positions, 'wind', { wind_speed_unit: 'kn' }));
}

// The sessions of a place: runs of good hours, each with a link to the table
function placeAlerts(place, wind, waves) {
    joinWaves(wind, waves);
    const moments = wind.time.map(fromItalian);
    const hours = moments.map(moment => ({ night: isNight(moment, place.at) }));
    const sources = { wind: wind, waves: waves };
    const getter = model => (from, field) => {
        const values = model[from] && sources[from] && sources[from][field + '_' + dataName(model, from)];
        return i => values ? values[i] : null;
    };
    const models = MODELS.map(model => {
        const get = getter(model);
        return { label: model.label, get: get, marks: judge(hours, get) };
    });
    const known = value => value !== null && value !== undefined;
    return [{ kind: 'wind', mark: 'solid', needs: [['wind', 'wind_speed_10m']] },
        { kind: 'surf', mark: 'good', needs: [['wind', 'wind_speed_10m'], ['waves', 'wave_height']] }].reduce((alerts, { kind, mark, needs }) => {
        const covers = models.map(model => moments.map((moment, i) => needs.every(need => known(model.get(...need)(i)))));
        const good = models.map((model, m) => moments.map((moment, i) => covers[m][i] && model.marks[mark][i]));
        const day = i => wind.time[i].slice(0, 10);
        // The finer models have the last word on a day, up to where they end
        const settled = (m, i) => models.slice(0, m).some((model, finer) => covers[finer][i] && good[finer].some((mark, k) => mark && day(k) === day(i)));
        const taken = {};
        models.forEach((model, m) => moments.forEach((moment, start) => {
            if (!good[m][start] || taken[start] || settled(m, start)) return;
            const run = { place: place.id, kind: kind, hours: [] };
            let from = m;
            for (let i = start; i < moments.length && !taken[i]; i++) {
                // Where a model ends in the middle of good hours, the next one goes on
                while (from < models.length && !covers[from][i]) from++;
                if (from === models.length || !good[from][i]) break;
                const value = (source, field) => models[from].get(source, field)(i);
                taken[i] = true;
                run.hours.push({ time: moments[i], model: models[from].label, wind: value('wind', 'wind_speed_10m'), gusts: value('wind', 'wind_gusts_10m'), direction: value('wind', 'wind_direction_10m'),
                    height: value('waves', 'wave_height'), period: value('waves', 'wave_period') });
            }
            if (run.hours.length) alerts.push(run);
        }));
        return alerts;
    }, []);
}

// The share of forecasts that agree with an alert, or null if it is not known.
// `runs` is for its cell, and is needed only without enough models.
function alertTrust(alert, wind, waves, runs) {
    const at = alert.hours.map(hour => wind.time.findIndex(time => fromItalian(time) === hour.time));
    const covers = values => values && at.every(i => values[i] !== null && values[i] !== undefined);
    const average = values => values.slice(0, 72).reduce((sum, value) => sum + value, 0) / 72;
    let winds = MODELS.map(model => ({ speed: wind['wind_speed_10m_' + model.wind], direction: wind['wind_direction_10m_' + model.wind], gusts: wind['wind_gusts_10m_' + model.wind] || [] })).filter(one => covers(one.speed));
    if (winds.length < ALERT_MODELS) {
        if (!runs) return null;
        // The runs are for 25 km of sea: brought to the usual wind of the spot,
        // by the detailed forecast of the same centre for the first three days
        const local = Math.min(1.5, Math.max(.6, average(wind.wind_speed_10m_ecmwf_ifs) / average(runs.wind_speed_10m)));
        winds = Object.keys(runs).filter(key => key.startsWith('wind_speed_10m')).map(key => ({
            speed: runs[key].map(speed => speed === null ? null : speed * local), direction: runs[key.replace('speed', 'direction')],
            gusts: [] // not asked for, to save on the limits of Open-Meteo
        })).filter(one => covers(one.speed));
    }
    const enough = good => at.filter(good).length * 2 >= at.length;
    let votes;
    if (alert.kind === 'wind') votes = winds.map(one => enough(i => Math.round(one.speed[i]) >= WINDY.wind));
    else {
        const seas = MODELS.map(model => model.waves).filter(Boolean).concat(ALERT_WAVES)
            .map(name => ({ height: waves['wave_height_' + name], period: waves['wave_period_' + name] }))
            // Some have only zeros where they see land
            .filter(sea => covers(sea.height) && at.some(i => sea.height[i] > 0));
        const error = .12 + .04 * Math.max(0, alert.hours[0].time - Date.now()) / HOUR / 24;
        votes = [].concat(...seas.map(sea => [].concat(...ALERT_ERRORS.map(part => winds.map(one => enough(i =>
            promising(sea.height[i] * (1 + part * error), sea.period[i] * (1 + part * error / 3), one.speed[i], one.direction[i], one.gusts[i])))))));
    }
    return votes.length ? votes.filter(Boolean).length / votes.length : null;
}

// Puts the trust in the alerts. Runs count a lot towards the limits of Open-Meteo:
// they are asked only for the cells that need them.
function trustAlerts(alerts, wind, waves) {
    const place = alert => PLACES.findIndex(place => place.id === alert.place);
    const trust = (alert, runs) => alertTrust(alert, wind[place(alert)], waves && waves[place(alert)], runs);
    alerts.forEach(alert => { alert.trust = trust(alert); });
    const open = comingAlerts(alerts, true).filter(alert => alert.trust === null && COAST.skip[alert.place] !== 'always');
    if (!open.length) return Promise.resolve(true);
    const cells = open.map(alert => String(COAST.cell(PLACES[place(alert)].at))).filter((cell, i, all) => all.indexOf(cell) === i);
    return alertData('ensemble-api', 'ensemble', cells.map(cell => cell.split(',')), 'wind', {
        wind_speed_unit: 'kn', hourly: ['wind_speed_10m', 'wind_direction_10m'], models: ALERT_RUNS
    }).then(runs => {
        alerts.filter(alert => alert.trust === null).forEach(alert => {
            const cell = cells.indexOf(String(COAST.cell(PLACES[place(alert)].at)));
            if (cell >= 0) alert.trust = trust(alert, runs[cell]);
        });
        return true;
    }).catch(() => false);
}

function trustText(trust) {
    if (trust === null) return '';
    return trust < .1 ? '<10%' : trust > .9 ? '>90%' : Math.round(trust * 20) * 5 + '%';
}

// Other places or rules make alerts from before useless
function alertsKey() {
    return JSON.stringify([PLACES.map(place => [place.id, place.at]), PROMISING, COAST.land, WINDY, PROMISING_HOURS, ALERT_DAYS, 'finest good model', MODELS]);
}

// GitHub prepares the alerts every hour, see tools/alerts.js, and puts them in the
// branch `data`. Gives null if they are not there, too old, or for other rules: then
// the page works them out by itself.
const ALERTS_READY = 'https://raw.githubusercontent.com/andremann/surf-lamma/data/' + COAST.id + '.json';
const ALERTS_READY_KEPT = 3 * HOUR; // GitHub can be late, or skip an hour
const ALERTS_READY_WAIT = 5000; // milliseconds
function readyAlerts() {
    const late = new Promise((resolve, reject) => setTimeout(() => reject(new Error('Too slow')), ALERTS_READY_WAIT));
    const asked = fetch(ALERTS_READY).then(response => response.ok ? response.json() : null);
    return Promise.race([asked, late])
        .then(ready => ready && ready.key === alertsKey() && Date.now() - ready.time < ALERTS_READY_KEPT ? ready.alerts : null)
        .catch(() => null);
}

// Those worked out here are kept for an hour, also for the next visit
const ALERTS_KEPT = 'surf-lamma-alerts-' + COAST.id;
function loadAlerts(progress) {
    const key = alertsKey();
    try {
        const kept = JSON.parse(localStorage.getItem(ALERTS_KEPT));
        if (kept && kept.key === key && Date.now() - kept.time < HOUR) return Promise.resolve({ alerts: kept.alerts, waves: true });
    } catch (error) { /* no storage: ask again */ }
    return readyAlerts().then(ready => ready ? { alerts: ready, waves: true } : workOutAlerts(progress).then(({ alerts, waves, trusted }) => {
        try {
            if (waves && trusted) localStorage.setItem(ALERTS_KEPT, JSON.stringify({ key: key, time: Date.now(), alerts: alerts }));
        } catch (error) { /* no storage */ }
        return { alerts: alerts, waves: waves };
    }));
}

// `progress` is told the part of the forecasts that has come, from 0 to 1: wind,
// waves, and the runs for the trust. `trusted` is false if those did not come.
function workOutAlerts(progress) {
    let come = 0;
    const count = data => { progress(++come / 3); return data; };
    progress(0);
    return Promise.all([
        placesWind().then(({ answer }) => answer).then(count),
        // Wind is still worth showing without waves
        alertData('marine-api', 'marine', PLACES.map(place => place.at), 'waves').catch(() => null).then(count)
    ]).then(([wind, waves]) => {
        const alerts = [].concat(...PLACES.map((place, i) => placeAlerts(place, wind[i], waves && waves[i])));
        return trustAlerts(alerts, wind, waves).then(trusted => ({ alerts: alerts, waves: Boolean(waves), trusted: trusted }));
    });
}

function italian(moment, options) {
    return new Date(moment).toLocaleString('en-GB', Object.assign({ timeZone: 'Europe/Rome' }, options)).replace(',', '');
}

// What is left of the alerts from now to a week ahead, with the words to show them.
// `all` includes those that are not shown.
function comingAlerts(alerts, all) {
    const start = Math.floor(Date.now() / HOUR) * HOUR;
    const coming = alerts.filter(alert => alert.kind !== 'surf' || COAST.surf.includes(alert.place)).map(alert => {
        const hours = alert.hours.filter(hour => hour.time >= start);
        // One that starts within the week is shown to its end
        if (!hours.length || hours[0].time >= start + ALERT_DAYS * 24 * HOUR) return null;
        const hour = moment => italian(moment, { hour: '2-digit' });
        return {
            place: alert.place, kind: alert.kind, hours: hours, start: hours[0].time,
            day: italian(hours[0].time, { weekday: 'short', day: 'numeric', month: 'short' }),
            span: hour(hours[0].time) + '–' + hour(hours[hours.length - 1].time + HOUR),
            values: alertValues(alert.kind, hours) + (alert.kind === 'surf' ? ', wind from ' : ', from ') + meanWind(hours).name,
            trust: alert.trust, sure: trustText(alert.trust),
            rough: alert.trust === null || alert.trust < ALERT_TRUSTED,
            link: '#' + alert.place + '/' + hours[0].model + '@' + hourText(hours[0].time)
        };
    }).filter(Boolean).sort((a, b) => a.start - b.start);
    if (all) return coming;
    // Without a trust, for lack of data, they stay
    const likely = coming.filter(alert => alert.trust === null || alert.trust >= ALERT_LEAST);
    return likely.filter(alert => {
        if (alert.kind === 'surf') return true;
        const instead = COAST.skip[alert.place];
        return instead !== 'always' && !likely.some(other => other.place === instead && other.day === alert.day && other.kind === alert.kind);
    });
}

// `icon` is from Bootstrap Icons, except for the wave, which is in map.css;
// `box` the class of the boxes in the Compare table
const ALERT_KINDS = {
    surf: { label: 'Surf', icon: 'bi-barrel', box: 'surfing' },
    wind: { label: 'Wind', icon: 'bi-wind', box: 'windsurfing' }
};

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// Where the wind comes from on average, in degrees and as a compass point. Strong
// hours count more, and 350 and 10 degrees make 0, not 180.
function meanWind(hours) {
    const sum = part => hours.reduce((total, hour) => total + hour.wind * part(hour.direction * Math.PI / 180), 0);
    const degrees = (Math.atan2(sum(Math.sin), sum(Math.cos)) * 180 / Math.PI + 360) % 360;
    return { degrees: Math.round(degrees), name: COMPASS[Math.round(degrees / 22.5) % 16] };
}

function highest(hours, field, digits) {
    return Math.max(...hours.map(hour => hour[field] || 0)).toFixed(digits || 0);
}

function alertValues(kind, hours) {
    const top = (field, digits) => highest(hours, field, digits);
    return kind === 'surf' ? 'up to ' + top('height', 1) + ' m, ' + top('period') + ' s' : 'up to ' + top('wind') + ' knots, gusts ' + top('gusts');
}

// The button on the map with the list of what is coming. `change` gives the alerts.
Vue.component('coming-up', {
    data: () => ({ status: 'loading', progress: null, alerts: [], waves: true, days: ALERT_DAYS, kinds: ALERT_KINDS, help: false }), // loading | ready | error
    template: `
        <div class="coming-up">
            <button type="button" class="opener" v-on:click="show"><i class="bi bi-bell-fill" aria-hidden="true"></i> Coming up
                <span v-if="status === 'ready'" class="count">{{ groups.length }}</span>
                <span v-else-if="status === 'loading' && progress !== null" class="count loading">{{ Math.round(progress * 100) }}%</span></button>
            <!-- A click on the dialog itself is one outside its content -->
            <dialog ref="list" aria-label="Coming up" v-on:click.self="$refs.list.close()">
                <div>
                    <header>
                        <h2>Good hours<span class="long"> in the</span><span class="short">,</span> next {{ days }} days</h2>
                        <button type="button" class="help" title="How to read the alerts" v-bind:aria-expanded="String(help)" v-on:click="explain"><i class="bi bi-info-circle" aria-hidden="true"></i> <span>How to read this</span></button>
                        <button type="button" class="btn-close" aria-label="Close" v-on:click="$refs.list.close()"></button>
                    </header>
                    <div v-if="help" class="explained">
                        <p>The % is trust: how many forecasts agree, out of all the models for the first three days or so, then of 51 runs of ECMWF. It is an estimate, and rougher for surf. Below 50% is paler, and below 30% is left out.</p>
                        <p>Waves, period, wind and gusts are the highest of those hours. The wind direction is the mean: SW comes from the south-west, and the arrow points where it goes.</p>
                        <p>The rules are those of the boxes in the Compare table, borderline ones left out. Surf alerts are only for the known surf spots. The alert is for the most detailed model with good hours that day. Hours are in Italian time. Data from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>
                    </div>
                    <div v-if="status !== 'ready'" class="widget-status" role="status">
                        <template v-if="status === 'error'">The forecast did not load. <button type="button" v-on:click="load">Retry</button></template>
                        <template v-else><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading forecast…</template>
                    </div>
                    <template v-else>
                        <p v-if="!waves" class="spot-note">Waves are not available right now: this is only about wind.</p>
                        <p v-if="!groups.length">Nothing good in sight, for now.</p>
                        <section v-for="group in groups" v-bind:key="group.key" v-bind:class="{rough: group.rough}">
                            <h3>{{ group.day }} <span class="key" v-bind:class="kinds[group.kind].box"><i class="bi" v-bind:class="kinds[group.kind].icon" aria-hidden="true"></i> {{ kinds[group.kind].label }}</span></h3>
                            <ul>
                                <li v-for="line in group.lines" v-bind:key="line.key" v-bind:class="{rough: line.rough}">
                                    <span class="when">{{ line.span }}</span> <b>{{ line.sure && '(' + line.sure + ')' }}</b>
                                    <span class="what"><span v-if="group.kind === 'surf'" class="waves">{{ line.height }} m {{ line.period }} s</span>
                                        <span v-bind:title="'Mean wind from ' + line.from.name + ', ' + line.from.degrees + '°'"><i class="bi bi-arrow-down" aria-hidden="true" v-bind:style="{transform: 'rotate(' + line.from.degrees + 'deg)'}"></i> {{ line.from.name }}</span>
                                        <span>{{ line.wind }} kt<template v-if="group.kind === 'wind'">, gusts {{ line.gusts }}</template></span></span>
                                    <span class="where"><a v-for="alert in line.alerts" v-bind:key="alert.link" v-bind:href="alert.link" v-bind:title="alert.values" v-on:click="$refs.list.close()">{{ alert.name }}</a></span>
                                </li>
                            </ul>
                        </section>
                    </template>
                </div>
            </dialog>
        </div>`,
    computed: {
        // One entry for each day and sport: good hours usually come to many spots at once
        groups() {
            const groups = [];
            this.alerts.forEach(alert => {
                const key = alert.day + alert.kind;
                let group = groups.find(group => group.key === key);
                if (!group) groups.push(group = { key: key, day: alert.day, kind: alert.kind, start: alert.start, alerts: [] });
                group.start = Math.min(group.start, alert.start);
                group.alerts.push(Object.assign({ name: PLACES.find(place => place.id === alert.place).name }, alert));
            });
            groups.forEach(group => {
                group.rough = group.alerts.every(alert => alert.rough);
                // Spots with the same hours and trust share a line, the most trusted first
                group.lines = [];
                group.alerts.forEach(alert => {
                    const key = alert.span + ' ' + alert.sure;
                    let line = group.lines.find(line => line.key === key);
                    if (!line) group.lines.push(line = { key: key, span: alert.span, sure: alert.sure, trust: alert.trust, rough: true, alerts: [] });
                    line.rough = line.rough && alert.rough;
                    line.alerts.push(alert);
                });
                group.lines.forEach(line => {
                    const hours = [].concat(...line.alerts.map(alert => alert.hours));
                    Object.assign(line, { from: meanWind(hours), wind: highest(hours, 'wind'), gusts: highest(hours, 'gusts'), height: highest(hours, 'height', 1), period: highest(hours, 'period') });
                });
                group.lines.sort((a, b) => b.trust - a.trust);
            });
            return groups.sort((a, b) => a.start - b.start);
        }
    },
    methods: {
        explain() {
            this.help = !this.help;
            this.$refs.list.scrollTop = 0; // where the explanation is
        },
        show() {
            this.$refs.list.showModal();
            // The page may have been open for hours
            if (this.status === 'ready') this.load();
        },
        load() {
            if (this.status === 'error') this.status = 'loading';
            loadAlerts(part => { this.progress = part; }).then(({ alerts, waves }) => {
                this.alerts = Object.freeze(comingAlerts(alerts));
                this.waves = waves;
                this.status = 'ready';
                this.$emit('change', this.alerts);
            }).catch(() => { if (this.status !== 'ready') this.status = 'error'; });
        }
    },
    created() { this.load(); }
});
