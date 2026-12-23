// The Compare tab of both pages: one block of rows for each model, from
// Open-Meteo (free for non-commercial use, no key needed).
// Unlike the Windguru widgets it has no limit on the number of spots.
// Wind models have no waves: each one is shown with the wave model of the same
// weather centre, if there is one. To add a model, add its Open-Meteo names here.
// The finest grid comes first.
const MODELS = [
    { label: 'AROME-HD', grid: '1.5 km', wind: 'meteofrance_arome_france_hd', waves: 'meteofrance_wave', wavesLabel: 'MFWAM' },
    { label: 'ICON-2I', grid: '2 km', wind: 'italia_meteo_arpae_icon_2i' },
    { label: 'ICON-EU', grid: '7 km', wind: 'icon_eu', waves: 'ewam', wavesLabel: 'EWAM' },
    { label: 'ECMWF', grid: '9 km', wind: 'ecmwf_ifs', waves: 'ecmwf_wam', wavesLabel: 'ECMWF WAM' } // no swell data
];

// Colour scales: [value, red, green, blue], blended in between
const WIND_SCALE = [[3, 255, 255, 255], [8, 150, 240, 240], [13, 100, 230, 120], [18, 240, 235, 90], [24, 255, 170, 70], [31, 255, 110, 100], [42, 235, 120, 235]];
// Up to 0.4 m and 6 s there is little to surf: no colour
const HEIGHT_SCALE = [[.4, 255, 255, 255], [.5, 244, 247, 255], [.6, 236, 242, 255], [.8, 218, 229, 255], [1, 200, 215, 255], [1.5, 160, 182, 255], [2, 140, 150, 250], [2.5, 165, 140, 245], [3.5, 210, 130, 230], [5, 245, 120, 180]];
const HEAT_SCALE = [[-5, 170, 190, 255], [5, 200, 230, 255], [12, 255, 255, 225], [20, 255, 240, 130], [28, 255, 190, 80], [36, 255, 120, 90]];
const CLOUD_SCALE = [[0, 255, 255, 255], [100, 165, 170, 175]];
const RAIN_SCALE = [[0, 235, 245, 255], [1, 190, 220, 255], [4, 130, 180, 255], [12, 190, 130, 235]];
const PERIOD_SCALE = [[6, 255, 255, 255], [7, 255, 230, 170], [9, 255, 200, 115], [13, 255, 145, 90]];

// `short` is for phones, where the names would take half of the screen
const PARAMETERS = [
    { label: 'Wind speed', short: 'Wind', unit: 'knots', shortUnit: 'kt', from: 'wind', field: 'wind_speed_10m', scale: WIND_SCALE },
    { label: 'Wind gusts', short: 'Gusts', unit: 'knots', shortUnit: 'kt', from: 'wind', field: 'wind_gusts_10m', scale: WIND_SCALE },
    { label: 'Wind direction', short: 'Dir.', from: 'wind', field: 'wind_direction_10m', arrow: true },
    { label: 'Air temperature', short: 'Air', unit: '°C', from: 'wind', field: 'temperature_2m', scale: HEAT_SCALE },
    { label: 'Feels like', short: 'Feels', unit: '°C', from: 'wind', field: 'apparent_temperature', scale: HEAT_SCALE },
    { label: 'High clouds', short: 'Cloud H', unit: '%', from: 'wind', field: 'cloud_cover_high', scale: CLOUD_SCALE, hideZero: true },
    { label: 'Mid clouds', short: 'Cloud M', unit: '%', from: 'wind', field: 'cloud_cover_mid', scale: CLOUD_SCALE, hideZero: true },
    { label: 'Low clouds', short: 'Cloud L', unit: '%', from: 'wind', field: 'cloud_cover_low', scale: CLOUD_SCALE, hideZero: true },
    { label: 'Rain', short: 'Rain', unit: 'mm', from: 'wind', field: 'precipitation', scale: RAIN_SCALE, digits: 1, hideZero: true },
    { label: 'Wave height', short: 'Waves', unit: 'm', from: 'waves', field: 'wave_height', scale: HEIGHT_SCALE, digits: 1 },
    { label: 'Wave period', short: 'Period', unit: 's', from: 'waves', field: 'wave_period', scale: PERIOD_SCALE, needs: 'wave_height' },
    { label: 'Wave direction', short: 'Dir.', from: 'waves', field: 'wave_direction', arrow: true, needs: 'wave_height' },
    { label: 'Swell height', short: 'Swell', unit: 'm', from: 'waves', field: 'swell_wave_height', scale: HEIGHT_SCALE, digits: 1 },
    { label: 'Swell period', short: 'Period', unit: 's', from: 'waves', field: 'swell_wave_period', scale: PERIOD_SCALE, needs: 'swell_wave_height' },
    { label: 'Swell direction', short: 'Dir.', from: 'waves', field: 'swell_wave_direction', arrow: true, needs: 'swell_wave_height' }
];
const COMPARE_DAYS = 16; // as far as Open-Meteo goes; the table stops where the last model does
const COMPARE_STEP = 1; // hours

function shade(scale, value) {
    const next = scale.findIndex(stop => stop[0] >= value);
    // Scales that start from white have no colour below their first value
    if (next === 0) return String(scale[0].slice(1)) === '255,255,255' ? 'none' : 'rgb(' + scale[0].slice(1) + ')';
    if (next < 0) return 'rgb(' + scale[scale.length - 1].slice(1) + ')';
    const [from, to] = [scale[next - 1], scale[next]];
    const part = (value - from[0]) / (to[0] - from[0]);
    return 'rgb(' + [1, 2, 3].map(i => Math.round(from[i] + (to[i] - from[i]) * part)) + ')';
}

function openMeteo(host, path, at, from, extra) {
    const fields = PARAMETERS.filter(parameter => parameter.from === from).map(parameter => parameter.field);
    const query = new URLSearchParams(Object.assign({
        latitude: at[0], longitude: at[1], hourly: fields, models: MODELS.map(model => model[from]).filter(Boolean),
        forecast_days: COMPARE_DAYS, timezone: 'Europe/Rome', cell_selection: 'sea'
    }, extra));
    return fetch('https://' + host + '.open-meteo.com/v1/' + path + '?' + query).then(response => {
        if (!response.ok) throw new Error('Open-Meteo: ' + response.status);
        return response.json();
    }).then(data => data.hourly);
}

// Going back to a place does not ask for its data again, for half an hour
const compareCache = {};
function compareData(at) {
    const kept = compareCache[at];
    if (kept && Date.now() - kept.time < 30 * 60 * 1000) return kept.data;
    const data = Promise.all([
        openMeteo('api', 'forecast', at, 'wind', { wind_speed_unit: 'kn' }),
        // Wind is still worth showing without waves
        openMeteo('marine-api', 'marine', at, 'waves').catch(() => null)
    ]);
    compareCache[at] = { time: Date.now(), data: data };
    data.then(([, waves]) => { if (!waves) delete compareCache[at]; }, () => { delete compareCache[at]; });
    return data;
}

function compareTable([wind, waves]) {
    const now = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Rome' });
    const start = now.slice(0, 10) + 'T' + String(Math.floor(now.slice(11, 13) / COMPARE_STEP) * COMPARE_STEP).padStart(2, '0');
    const sources = { wind: wind, waves: waves };
    // The last hour with a value in any model
    const end = [wind, waves].filter(Boolean).reduce((last, source) => Object.keys(source).filter(key => key !== 'time').reduce((latest, key) => {
        let i = source[key].length - 1;
        while (i >= 0 && source[key][i] === null) i--;
        return i >= 0 && source.time[i] > latest ? source.time[i] : latest;
    }, last), start);
    const times = wind.time.filter(time => time >= start && time <= end && time.slice(11, 13) % COMPARE_STEP === 0);
    const hours = times.map((time, i) => ({ label: time.slice(11, 13), first: i > 0 && time.slice(11, 13) === '00' }));
    const days = [];
    times.forEach(time => {
        const name = new Date(time.slice(0, 10) + 'T12:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
        if (days.length && days[days.length - 1].name === name) days[days.length - 1].span++;
        else days.push({ name: name, span: 1 });
    });

    // Where each hour of the table is in each source
    const places = {};
    Object.keys(sources).forEach(from => { if (sources[from]) places[from] = times.map(time => sources[from].time.indexOf(time)); });
    const groups = MODELS.map(model => {
        const rows = PARAMETERS.map(parameter => {
            const source = model[parameter.from] && sources[parameter.from];
            const values = source && source[parameter.field + '_' + model[parameter.from]];
            const needed = parameter.needs && source && source[parameter.needs + '_' + model[parameter.from]];
            if (!values) return null;
            const cells = places[parameter.from].map((index, i) => {
                const value = values[index];
                const missing = value === null || value === undefined || (parameter.needs && !(needed && needed[index] >= .05));
                const cell = { first: hours[i].first, value: missing ? null : value };
                if (missing) return cell;
                if (parameter.arrow) cell.turn = { transform: 'rotate(' + value + 'deg)' };
                else {
                    cell.text = value.toFixed(parameter.digits || 0).replace(/^-0$/, '0');
                    if (parameter.hideZero && !Number(cell.text)) return { first: cell.first, value: 0 };
                    // By the rounded value, so that equal numbers look the same
                    cell.style = { background: shade(parameter.scale, Number(cell.text)) };
                }
                return cell;
            });
            // A model without data here answers with nothing, or with only zeros
            const known = parameter.hideZero ? cell => cell.value !== null : cell => cell.value;
            if (!cells.some(known)) return null;
            // One empty cell stands for all the hours after the end of the model
            let length = cells.length;
            while (cells[length - 1].value === null) length--;
            return { parameter: parameter, cells: cells.slice(0, length), rest: cells.length - length };
        }).filter(Boolean);
        const firstWaves = rows.find(row => row.parameter.from === 'waves');
        if (firstWaves) firstWaves.source = model.wavesLabel;
        return { model: model, rows: rows };
    }).filter(group => group.rows.length);
    return Object.freeze({ hours: hours, days: days, groups: groups });
}

Vue.component('model-compare', {
    props: ['at'],
    data: () => ({ status: 'loading', table: null, waves: true }), // loading | ready | error
    template: `
        <div class="compare">
            <div v-if="status !== 'ready'" class="widget-status" role="status">
                <template v-if="status === 'error'">The forecast did not load. <button type="button" v-on:click="load">Retry</button></template>
                <template v-else><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading forecast…</template>
            </div>
            <template v-else>
                <div class="compare-scroll" tabindex="0" role="region" aria-label="Forecast by model"
                    v-on:keydown.left.stop v-on:keydown.right.stop>
                    <table>
                        <tbody v-for="group in table.groups" v-bind:key="group.model.label">
                            <tr class="days">
                                <th scope="rowgroup">{{ group.model.label }}<small class="long"> {{ group.model.grid }}</small></th>
                                <th v-for="day in table.days" v-bind:key="day.name" v-bind:colspan="day.span" scope="colgroup"><span>{{ day.span > 2 ? day.name : day.name.slice(0, 3) }}</span></th>
                            </tr>
                            <tr class="hours">
                                <th></th>
                                <td v-for="(hour, i) in table.hours" v-bind:key="i" v-bind:class="{first: hour.first}">{{ hour.label }}</td>
                            </tr>
                            <template v-for="row in group.rows">
                                <tr v-if="row.source" class="source" v-bind:key="row.source">
                                    <th><span>Waves: {{ row.source }}</span></th>
                                    <td v-for="(day, i) in table.days" v-bind:key="i" v-bind:colspan="day.span" v-bind:class="{first: i > 0}"></td>
                                </tr>
                                <tr v-bind:key="row.parameter.label">
                                    <th scope="row" v-bind:aria-label="row.parameter.label"><span class="long">{{ row.parameter.label }}<small v-if="row.parameter.unit"> {{ row.parameter.unit }}</small></span><span
                                        class="short">{{ row.parameter.short }}<small v-if="row.parameter.unit"> {{ row.parameter.shortUnit || row.parameter.unit }}</small></span></th>
                                    <td v-for="(cell, i) in row.cells" v-bind:key="i" v-bind:class="{first: cell.first}" v-bind:style="cell.style"><i v-if="cell.turn"
                                        class="bi bi-arrow-down" role="img" v-bind:aria-label="'from ' + cell.value + '°'" v-bind:title="'from ' + cell.value + '°'" v-bind:style="cell.turn"></i><template v-else>{{ cell.text }}</template></td>
                                    <td v-if="row.rest" key="rest" v-bind:colspan="row.rest"></td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </div>
                <p class="spot-note">Italian time. Arrows point where the wind and the waves are going. Waves are wind sea and swell together. Each model stops at a different point: AROME-HD after about two days, ECMWF after two weeks, when it is only a rough idea. ICON-2I has no wave model, and ECMWF gives no separate swell here. Hours without clouds or rain are blank.
                    <template v-if="!waves">Waves are not available right now.</template>
                    Data from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>
            </template>
        </div>`,
    methods: {
        load() {
            this.status = 'loading';
            compareData(this.at).then(data => {
                this.waves = Boolean(data[1]);
                this.table = compareTable(data);
                this.status = 'ready';
            }).catch(() => { this.status = 'error'; });
        }
    },
    created() { this.load(); }
});
