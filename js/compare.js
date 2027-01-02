// The Compare tab of both pages: one block of rows for each model, from
// Open-Meteo (free for non-commercial use, no key needed).
// Unlike the Windguru widgets it has no limit on the number of spots.
// Wind models have no waves: each one is shown with the wave model of the same
// weather centre. That of ICON-2I has none: it has GFS-Wave, so that each block has
// a different one. To add a model, add its Open-Meteo names here.
// EWAM ends two days before the wind of ICON-EU: `wavesThen`, the world model of the
// same centre, goes on from there. The finest grid comes first. `meta` is the name for the update times, if different.
const MODELS = [
    { label: 'AROME-HD', grid: '1.5 km', wind: 'meteofrance_arome_france_hd', waves: 'meteofrance_wave', wavesLabel: 'MFWAM', wavesGrid: '8 km' },
    { label: 'ICON-2I', grid: '2 km', wind: 'italia_meteo_arpae_icon_2i', waves: 'ncep_gfswave016', wavesLabel: 'GFS-Wave', wavesGrid: '16 km' },
    { label: 'ICON-EU', grid: '7 km', wind: 'icon_eu', meta: 'dwd_icon_eu', waves: 'ewam', wavesLabel: 'EWAM', wavesGrid: '5 km', wavesThen: 'gwam', thenLabel: 'GWAM 25 km' },
    { label: 'ECMWF', grid: '9 km', wind: 'ecmwf_ifs', waves: 'ecmwf_wam', wavesLabel: 'ECMWF WAM', wavesGrid: '9 km' } // no swell data
];

// The first block of the table: all the models blended, like the WG forecast of
// Windguru. Each has a weight, higher for the finer ones, that falls steadily from
// now to where the model ends. So the detailed models lead at first, and none leaves
// a step when it stops. The weights are a judgement, not measured on past forecasts.
// It is not in MODELS: alerts and trust need forecasts that are independent.
const MIX = { label: 'Mix', grid: 'of all models', wind: 'mix', waves: 'mix', wavesLabel: 'mix', wavesGrid: 'of all models' };
const MIX_WEIGHTS = {
    wind: { meteofrance_arome_france_hd: 4, italia_meteo_arpae_icon_2i: 3, icon_eu: 2, ecmwf_ifs: 1 },
    waves: { ewam: 4, meteofrance_wave: 3, ecmwf_wam: 3, ncep_gfswave016: 1, gwam: 1 }
};
// Whether its block is in the table, for all the spots. Kept for the next visit.
const MIX_KEPT = 'surf-lamma-mix';
const mixBlock = Vue.observable({ shown: true });
try { mixBlock.shown = localStorage.getItem(MIX_KEPT) !== 'off'; } catch (error) { /* no storage */ }

function isMix(mark) {
    return Boolean(mark) && mark.startsWith(MIX.label + '@');
}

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
const COMPARE_PAST = 2; // hours shown before the current one, if they are of today

// What makes an hour promising for surfing, from dawn to dusk and with the values as
// shown in the table. Wind from the land keeps the waves clean, so it may be
// stronger; where the land is depends on the coast, see COAST.
// Each of `waves` is enough: longer waves may be a little lower. Gusts have the same
// limit from everywhere, and do not count where a model has none.
const PROMISING = { waves: [{ height: .5, period: 8 }, { height: .6, period: 7 }], wind: 10, landWind: 18, gusts: 18 };
// The same for windsurfing and wingfoiling, in knots: enough wind without the
// gusts, or a little less with good gusts: borderline, the dashed part of a box
const WINDY = { wind: 12, gustyWind: 11, gusts: 15 };

// Good hours in a row need at least this many by day to count
const PROMISING_HOURS = 2;

function promising(height, period, wind, direction, gusts) {
    if ([height, period, wind, direction].some(value => value === null || value === undefined)) return false;
    const [from, to] = COAST.land;
    // The land may be across north, like from 290 to 40
    const fromLand = from < to ? direction >= from && direction <= to : direction >= from || direction <= to;
    return PROMISING.waves.some(least => Number(height.toFixed(1)) >= least.height && Math.round(period) >= least.period)
        && Math.round(wind) <= (fromLand ? PROMISING.landWind : PROMISING.wind)
        && !(Math.round(gusts) > PROMISING.gusts);
}

// The moment of an Italian time like 2026-12-23T10:00. Each is worked out once: it
// is slow, and the alerts ask for the same ones so often that the page would freeze.
const italianMoments = {};
function fromItalian(time) {
    if (!(time in italianMoments)) {
        const asUtc = Date.parse(time + 'Z');
        const italian = new Date(asUtc).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', 'T');
        italianMoments[time] = 2 * asUtc - Date.parse(italian + 'Z');
    }
    return italianMoments[time];
}

// How many degrees the sun is over the horizon at a moment. Approximate, to a few minutes.
function sunHeight(moment, at) {
    const days = moment / 864e5 - 10957.5; // since noon of 1 January 2000
    const rad = Math.PI / 180;
    const anomaly = (357.529 + .98560028 * days) * rad;
    const longitude = (280.459 + .98564736 * days + 1.915 * Math.sin(anomaly) + .02 * Math.sin(2 * anomaly)) * rad;
    const tilt = 23.437 * rad;
    const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
    const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
    const angle = (280.46062 + 360.98564737 * days + at[1]) * rad - ascension;
    return Math.asin(Math.sin(at[0] * rad) * Math.sin(declination) + Math.cos(at[0] * rad) * Math.cos(declination) * Math.cos(angle)) / rad;
}

// Whether the sun is down
function isNight(moment, at) {
    return sunHeight(moment, at) < -.833;
}

// Which hours of a model are promising: `good` for surfing, `windy` for wind sports.
// `gusty` are the windy hours that only the gusts make good, and `solid` the runs of
// windy hours that are not all gusty. `hours` say if they are at night, and `get`
// gives the function from an hour to the value of a field.
// The boxes of the table and the alerts of the map both come from here.
function judge(hours, get) {
    // By day, plus the hour before sunrise and the one after sunset if the
    // daytime hour next to them is just as good
    const near = marks => marks.map((mark, i) => mark && (!hours[i].night || [i - 1, i + 1].some(near => marks[near] && !hours[near].night)));
    const run = (marks, i) => {
        let [from, to] = [i, i];
        while (marks[from - 1]) from--;
        while (marks[to + 1]) to++;
        return [from, to + 1];
    };
    const lit = all => near(all).map((mark, i, marks) => mark && hours.slice(...run(marks, i)).filter(hour => !hour.night).length >= PROMISING_HOURS);
    const [height, period] = ['wave_height', 'wave_period'].map(field => get('waves', field));
    const [speed, direction, gusts] = ['wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m'].map(field => get('wind', field));
    const good = lit(hours.map((hour, i) => promising(height(i), period(i), speed(i), direction(i), gusts(i))));
    const enough = hours.map((hour, i) => Math.round(speed(i)) >= WINDY.wind);
    const windy = lit(hours.map((hour, i) => enough[i] || (Math.round(speed(i)) >= WINDY.gustyWind && Math.round(gusts(i)) >= WINDY.gusts)));
    return {
        good: good,
        windy: windy,
        gusty: windy.map((mark, i) => mark && !enough[i]),
        solid: windy.map((mark, i) => mark && enough.slice(...run(windy, i)).includes(true))
    };
}

function shade(scale, value) {
    const next = scale.findIndex(stop => stop[0] >= value);
    // Scales that start from white have no colour below their first value
    if (next === 0) return String(scale[0].slice(1)) === '255,255,255' ? 'none' : 'rgb(' + scale[0].slice(1) + ')';
    if (next < 0) return 'rgb(' + scale[scale.length - 1].slice(1) + ')';
    const [from, to] = [scale[next - 1], scale[next]];
    const part = (value - from[0]) / (to[0] - from[0]);
    return 'rgb(' + [1, 2, 3].map(i => Math.round(from[i] + (to[i] - from[i]) * part)) + ')';
}

// The name of a model in the data: with `wavesThen` it is that of joinWaves
function dataName(model, from) {
    return from === 'waves' && model.wavesThen ? model.waves + '_' + model.wavesThen : model[from];
}

// The time of the last value, or '' without any
function lastTime(times, values) {
    let i = times.length - 1;
    while (i >= 0 && (!values || values[i] === null || values[i] === undefined)) i--;
    return i >= 0 ? times[i] : '';
}

// Adds the waves of the models with `wavesThen`: their own, then those of the other
// model up to the end of the wind
function joinWaves(wind, waves) {
    if (!waves) return;
    MODELS.filter(model => model.wavesThen).forEach(model => {
        const own = lastTime(waves.time, waves['wave_height_' + model.waves]);
        const end = lastTime(wind.time, wind['wind_speed_10m_' + model.wind]);
        Object.keys(waves).filter(key => key.endsWith('_' + model.waves)).forEach(key => {
            const then = waves[key.slice(0, -model.waves.length) + model.wavesThen];
            waves[key + '_' + model.wavesThen] = waves[key].map((value, i) => waves.time[i] <= own ? value : then && waves.time[i] <= end ? then[i] : null);
        });
    });
}

// When each model of the mix ends, by name
function lastTimes(source, from) {
    const main = from === 'wind' ? 'wind_speed_10m_' : 'wave_height_';
    return Object.fromEntries(Object.keys(MIX_WEIGHTS[from]).map(name => [name, lastTime(source.time, source[main + name])]));
}

// The current hour in Italy, like the times of Open-Meteo
function italianHour() {
    return new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', 'T').slice(0, 13) + ':00';
}

// Adds the blend of the models to a source, `from` wind or waves. `now` is an Italian
// time. Returns the weights of the models at each hour, as parts of 1. `last` has the
// last time of each model, see lastTimes, if the source stops before them.
function addMix(source, from, now, last, extra) {
    const present = value => value !== null && value !== undefined;
    const main = from === 'wind' ? 'wind_speed_10m' : 'wave_height';
    const times = source.time.map(time => Date.parse(time + 'Z'));
    const start = Date.parse(now + 'Z');
    // Some wave models have only zeros where they see land
    const names = Object.keys(MIX_WEIGHTS[from]).filter(name => (source[main + '_' + name] || []).some(value => value > 0));
    const ends = last || lastTimes(source, from);
    const weigh = (name, values) => {
        const end = Date.parse(ends[name] + 'Z') + HOUR;
        return times.map((time, i) => present(values[i]) ? MIX_WEIGHTS[from][name] * Math.min(1, (end - time) / (end - start)) : 0);
    };
    const blend = (field, size) => {
        const parts = names.filter(name => source[field + '_' + name]).map(name => {
            const values = source[field + '_' + name];
            const sizes = size && source[size + '_' + name];
            // Periods and directions count as much as their waves or wind are strong
            const weights = weigh(name, values).map((weight, i) => size ? weight * (sizes && sizes[i] || 0) : weight);
            return { values: values, weights: weights };
        });
        return times.map((time, i) => {
            const total = part => parts.reduce((sum, { values, weights }) => sum + (weights[i] > 0 ? weights[i] * part(values[i]) : 0), 0);
            const weight = total(() => 1);
            if (!weight) return null;
            if (!field.includes('direction')) return total(value => value) / weight;
            // 350 and 10 degrees make 0, not 180
            const turn = Math.PI / 180;
            return (Math.atan2(total(value => Math.sin(value * turn)), total(value => Math.cos(value * turn))) / turn + 360) % 360;
        });
    };
    PARAMETERS.filter(parameter => parameter.from === from).concat(extra || []).forEach(({ field, needs }) => {
        source[field + '_mix'] = blend(field, needs || (field === 'wind_direction_10m' && main));
    });
    const weights = names.map(name => ({ name: name, weights: weigh(name, source[main + '_' + name]) }));
    return times.map((time, i) => {
        const all = weights.reduce((sum, one) => sum + one.weights[i], 0);
        return weights.filter(one => one.weights[i] > 0).map(one => ({ name: one.name, part: one.weights[i] / all }));
    });
}

function openMeteo(host, path, at, from, extra) {
    const fields = PARAMETERS.filter(parameter => parameter.from === from).map(parameter => parameter.field);
    const query = new URLSearchParams(Object.assign({
        latitude: at[0], longitude: at[1], hourly: fields, models: MODELS.map(model => model[from]).concat(from === 'waves' ? MODELS.map(model => model.wavesThen) : []).filter(Boolean),
        forecast_days: COMPARE_DAYS, timezone: 'Europe/Rome', cell_selection: 'sea'
    }, extra));
    return fetch('https://' + host + '.open-meteo.com/v1/' + path + '?' + query).then(response => {
        if (!response.ok) throw new Error('Open-Meteo: ' + response.status);
        return response.json();
    }).then(data => data.hourly);
}

// When the latest forecast of each wind model came out, by label. `run` is the
// hour it starts from. A model whose time is not available is left out.
function modelUpdates() {
    const format = (seconds, options) => new Date(seconds * 1000).toLocaleString('en-GB', options).replace(/,| at/, ''); // depends on the browser
    return Promise.all(MODELS.map(model => fetch('https://api.open-meteo.com/data/' + (model.meta || model.wind) + '/static/meta.json')
        .then(response => response.json()).then(meta => ({
            [model.label]: {
                time: format(meta.last_run_availability_time, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }),
                run: format(meta.last_run_initialisation_time, { hour: '2-digit', timeZone: 'UTC' })
            }
        })).catch(() => ({})))).then(all => Object.assign({}, ...all));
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
    data.updates = modelUpdates(); // apart, so that the table does not wait for it
    compareCache[at] = { time: Date.now(), data: data };
    data.then(([, waves]) => { if (!waves) delete compareCache[at]; }, () => { delete compareCache[at]; });
    return data;
}

function compareTable([wind, waves], at) {
    const now = italianHour();
    const current = now.slice(0, 10) + 'T' + String(Math.floor(now.slice(11, 13) / COMPARE_STEP) * COMPARE_STEP).padStart(2, '0');
    const start = wind.time[Math.max(0, wind.time.indexOf(current + ':00') - COMPARE_PAST)];
    joinWaves(wind, waves);
    const shares = addMix(wind, 'wind', now);
    if (waves) addMix(waves, 'waves', now);
    const sources = { wind: wind, waves: waves };
    // The last hour with a value in any model
    const end = [wind, waves].filter(Boolean).reduce((last, source) => Object.keys(source).filter(key => key !== 'time').reduce((latest, key) => {
        let i = source[key].length - 1;
        while (i >= 0 && source[key][i] === null) i--;
        return i >= 0 && source.time[i] > latest ? source.time[i] : latest;
    }, last), start);
    const times = wind.time.filter(time => time >= start && time <= end && time.slice(11, 13) % COMPARE_STEP === 0);
    const hours = times.map((time, i) => {
        const moment = fromItalian(time);
        return { label: time.slice(11, 13), first: i > 0 && time.slice(11, 13) === '00', night: isNight(moment, at), utc: hourText(moment) };
    });
    const days = [];
    times.forEach(time => {
        const name = new Date(time.slice(0, 10) + 'T12:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
        if (days.length && days[days.length - 1].name === name) days[days.length - 1].span++;
        else days.push({ name: name, span: 1 });
    });

    // Where each hour of the table is in each source
    const places = {};
    Object.keys(sources).forEach(from => { if (sources[from]) places[from] = times.map(time => sources[from].time.indexOf(time)); });
    const groups = [MIX].concat(MODELS).map(model => {
        const rows = PARAMETERS.map(parameter => {
            const source = model[parameter.from] && sources[parameter.from];
            const values = source && source[parameter.field + '_' + dataName(model, parameter.from)];
            const needed = parameter.needs && source && source[parameter.needs + '_' + dataName(model, parameter.from)];
            if (!values) return null;
            const cells = places[parameter.from].map((index, i) => {
                const value = values[index];
                const missing = value === null || value === undefined || (parameter.needs && !(needed && needed[index] >= .05));
                const cell = { first: hours[i].first, night: hours[i].night, value: missing ? null : value };
                if (missing) return cell;
                if (parameter.arrow) cell.turn = { transform: 'rotate(' + value + 'deg)' };
                else {
                    cell.text = value.toFixed(parameter.digits || 0).replace(/^-0$/, '0');
                    if (parameter.hideZero && !Number(cell.text)) return { first: cell.first, night: cell.night, value: 0 };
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
        if (firstWaves) {
            firstWaves.source = model.wavesLabel;
            // The line with the name of the wave model has a cell for each day and night.
            // The name of a second one is where it starts, and at the start of each day.
            const own = model.wavesThen && lastTime(waves.time, waves['wave_height_' + model.waves]);
            const second = i => Boolean(model.wavesThen) && i >= 0 && times[i] > own;
            firstWaves.bands = [];
            firstWaves.cells.forEach((cell, i) => {
                const band = firstWaves.bands[firstWaves.bands.length - 1];
                const starts = second(i) && (cell.first || !second(i - 1));
                if (band && band.night === cell.night && !cell.first && !starts) band.span++;
                else firstWaves.bands.push({ span: 1, first: cell.first, night: cell.night, name: starts ? model.thenLabel : null });
            });
        }
        const get = (from, field) => {
            const values = sources[from] && model[from] && sources[from][field + '_' + dataName(model, from)];
            return i => values ? values[places[from][i]] : null;
        };
        const { good, windy, gusty } = judge(hours, get);
        // What to say about each hour, if anything
        const tips = hours.map((hour, i) => [good[i] && 'surfing', windy[i] && 'windsurfing and wingfoiling' + (gusty[i] ? ' with the gusts' : '')].filter(Boolean).join(', ')).map(tip => tip ? 'Promising for ' + tip : null);
        // A box around the wave or wind rows of each run of promising hours, dashed
        // where they are gusty
        const box = (name, marks, fields, dashed) => {
            const boxed = rows.filter(row => fields.includes(row.parameter.field));
            boxed.forEach((row, line) => row.cells.forEach((cell, i) => {
                if (marks[i]) cell.box = ['box', name, dashed && dashed[i] && 'gusty', line === 0 && 'top', line === boxed.length - 1 && 'bottom', !marks[i - 1] && 'left', !marks[i + 1] && 'right'].filter(Boolean).join(' ');
            }));
        };
        box('surfing', good, ['wave_height', 'wave_period', 'wave_direction']);
        box('windsurfing', windy, ['wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m'], gusty);
        // How much each wind model counts in the mix
        const mixed = model === MIX && places.wind.map(index => 'Wind: ' + shares[index].map(({ name, part }) => MODELS.find(one => one.wind === name).label + ' ' + Math.round(part * 100) + '%').join(', '));
        return { model: model, rows: rows, tips: tips, titles: mixed ? tips.map((tip, i) => (tip ? tip + '. ' : '') + mixed[i]) : tips };
    }).filter(group => group.rows.length);
    return Object.freeze({ hours: hours, days: days, groups: groups });
}

// Next to the Compare tab: shows or hides the mix
Vue.component('mix-toggle', {
    data: () => ({ block: mixBlock }),
    template: `
        <button type="button" class="mix-toggle" role="switch" v-bind:aria-checked="String(block.shown)" title="All the models blended, as the first block of the table"
            v-on:click="toggle"><i class="bi" v-bind:class="block.shown ? 'bi-toggle-on' : 'bi-toggle-off'" aria-hidden="true"></i> Mix</button>`,
    methods: {
        toggle() {
            this.block.shown = !this.block.shown;
            try { localStorage.setItem(MIX_KEPT, this.block.shown ? 'on' : 'off'); } catch (error) { /* no storage */ }
        }
    }
});

// A small made-up table for the explanation, with arrows to what matters. The colours and
// the boxes follow the same rules as the real one. Lengths are those of the drawing.
const SAMPLE = { left: 58, wide: 28, high: 18, hours: 70, wind: 88, air: 200, waves: 284, now: 2.1, marked: 7 };
// Three rows for each of `wind`, `air` and `waves`, the places of the parts from the top
const SAMPLE_ROWS = [
    { name: 'Wind', unit: 'kt', scale: WIND_SCALE, values: [5, 5, 6, 6, 8, 11, 13, 16, 17, 15] },
    { name: 'Gusts', unit: 'kt', scale: WIND_SCALE, values: [7, 7, 8, 9, 11, 15, 17, 21, 23, 20] },
    { name: 'Dir.', turns: [55, 55, 60, 60, 65, 70, 75, 75, 80, 80] },
    { name: 'Air', unit: '°C', scale: HEAT_SCALE, values: [8, 8, 9, 11, 12, 14, 15, 15, 14, 13] },
    { name: 'Clouds', unit: '%', scale: CLOUD_SCALE, hideZero: true, values: [0, 0, 0, 0, 10, 25, 40, 65, 80, 95] },
    { name: 'Rain', unit: 'mm', scale: RAIN_SCALE, digits: 1, hideZero: true, values: [0, 0, 0, 0, 0, 0, 0, .2, .6, 1.4] },
    { name: 'Waves', unit: 'm', scale: HEIGHT_SCALE, digits: 1, values: [.5, .6, .7, .8, .8, .8, .9, 1, 1.1, 1.1] },
    { name: 'Period', unit: 's', scale: PERIOD_SCALE, values: [6, 7, 8, 8, 8, 8, 8, 7, 7, 7] },
    { name: 'Dir.', turns: [60, 60, 60, 60, 60, 60, 65, 65, 70, 70] }
];
// What the arrows point at: the lines of the words with where they are, and the arrow from
// there, with a bend, to its point
const SAMPLE_NOTES = [
    { words: ['The model, its grid', 'and last update'], at: [0, 1], arrow: [16, 19, 9, 28, 11, 40] },
    { words: ['Night'], at: [90, 43], middle: true, arrow: [84, 48, 76, 54, 73, 67] },
    { words: ['Now'], at: [134, 43], middle: true, arrow: [130, 48, 121, 54, 117, 67] },
    { words: ['The hour you marked,', 'with a click or a tap'], at: [262, 27], middle: true, arrow: [262, 45, 270, 54, 268, 67] },
    { words: ['Where the wind', 'is going'], at: [0, 168], arrow: [52, 157, 66, 156, 71, 144] },
    { words: ['Borderline'], at: [160, 178], middle: true, kind: 'windsurfing', arrow: [172, 167, 196, 164, 208, 146] },
    { words: ['Good for windsurfing', 'and wingfoiling'], at: [280, 172], middle: true, kind: 'windsurfing', arrow: [284, 160, 291, 155, 292, 145] },
    { words: ['Blank: no clouds or rain'], at: [134, 273], middle: true, arrow: [124, 262, 130, 256, 130, 243] },
    { words: ['Good for surfing'], at: [142, 369], middle: true, kind: 'surfing', arrow: [136, 357, 143, 352, 144, 341] },
    { words: ['Colours: stronger wind,', 'higher or longer waves'], at: [274, 362], middle: true, arrow: [303, 351, 311, 342, 310, 321] }
];

// The runs of the hours that are marked, as [first, how many]
function sampleRuns(marks) {
    return marks.reduce((runs, mark, i) => {
        if (mark && marks[i - 1]) runs[runs.length - 1][1]++;
        else if (mark) runs.push([i, 1]);
        return runs;
    }, []);
}

Vue.component('compare-sample', {
    data() {
        const { left, wide, high, wind, air, waves } = SAMPLE;
        const [speeds, gusts, , , , , heights, periods] = SAMPLE_ROWS.map(row => row.values);
        const windy = speeds.map((speed, i) => i > 0 && (speed >= WINDY.wind || speed >= WINDY.gustyWind && gusts[i] >= WINDY.gusts));
        const sure = speeds.map((speed, i) => windy[i] && speed >= WINDY.wind);
        const good = speeds.map((speed, i) => i > 0 && PROMISING.waves.some(least => heights[i] >= least.height && periods[i] >= least.period) && speed <= PROMISING.wind && gusts[i] <= PROMISING.gusts);
        // Three rows high. The sides are only at the ends of a run, as in the table.
        const box = (kind, top, whole) => ([first, length]) => {
            const [x, right, bottom] = [left + first * wide, left + (first + length) * wide, top + 3 * high];
            const open = whole && whole[first - 1] ? 'M' + x + ',' + top : 'M' + x + ',' + bottom + ' V' + top;
            const end = whole && whole[first + length] ? ' M' + right + ',' + bottom : ' V' + bottom;
            return { kind: kind, d: open + ' H' + right + end + ' H' + x };
        };
        return Object.freeze({
            size: SAMPLE,
            model: MODELS[0],
            hours: speeds.map((speed, i) => ({ name: String(6 + i).padStart(2, '0'), x: left + i * wide, night: i === 0, marked: i === SAMPLE.marked })),
            rows: SAMPLE_ROWS.map((row, r) => {
                const y = [wind, air, waves][Math.floor(r / 3)] + r % 3 * high;
                return { name: row.name, unit: row.unit, y: y, cells: (row.values || row.turns).map((value, i) => ({
                    x: left + i * wide, night: i === 0, color: row.scale && (value || !row.hideZero) ? shade(row.scale, value) : '#fff',
                    text: row.values && (value || !row.hideZero) ? value.toFixed(row.digits || 0) : null, turn: row.turns ? value : null
                })) };
            }),
            boxes: [].concat(
                sampleRuns(good).map(box('surfing', waves)),
                sampleRuns(sure).map(box('windsurfing', wind, windy)),
                sampleRuns(windy.map((mark, i) => mark && !sure[i])).map(box('windsurfing gusty', wind, windy))
            ),
            notes: SAMPLE_NOTES.map(({ words, at, middle, kind, arrow: [x, y, bendX, bendY, toX, toY] }) => {
                // The two sides of the head, around the way the arrow comes from. That is
                // seen from a point of the curve as far back as the head is long: at the very
                // tip a short curve has turned too much, and the head would look askew.
                const curve = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
                let t = 1;
                while (t > 0 && Math.hypot(curve(x, bendX, toX, t) - toX, curve(y, bendY, toY, t) - toY) < 5.5) t -= .02;
                const from = Math.atan2(curve(y, bendY, toY, t) - toY, curve(x, bendX, toX, t) - toX);
                const side = turn => (toX + 5.5 * Math.cos(from + turn)).toFixed(1) + ',' + (toY + 5.5 * Math.sin(from + turn)).toFixed(1);
                return { words: words, at: at, middle: middle, kind: kind, d: 'M' + [x, y] + ' Q' + [bendX, bendY] + ' ' + [toX, toY] + ' M' + side(.6) + ' L' + [toX, toY] + ' L' + side(-.6) };
            })
        });
    },
    template: `
        <svg class="compare-sample" viewBox="0 -12 340 390" role="img" aria-label="A piece of the table, with arrows to its parts. They are explained below.">
            <text class="model" x="0" y="53">{{ model.label }}</text>
            <text class="quiet" x="0" y="66">{{ model.grid }}</text>
            <text class="quiet" x="0" v-bind:y="size.hours + 12">08:40</text>
            <g v-for="hour in hours" v-bind:key="hour.name">
                <rect v-if="hour.night || hour.marked" v-bind:class="{night: hour.night, marked: hour.marked}" v-bind:x="hour.x" v-bind:y="size.hours" v-bind:width="size.wide - 1" v-bind:height="size.high - 1" />
                <text class="quiet" v-bind:class="{marked: hour.marked}" v-bind:x="hour.x + size.wide / 2" v-bind:y="size.hours + 12.5" text-anchor="middle">{{ hour.name }}</text>
            </g>
            <g v-for="row in rows" v-bind:key="row.y">
                <text x="0" v-bind:y="row.y + 12.5">{{ row.name }}<tspan v-if="row.unit" class="quiet" dx="3">{{ row.unit }}</tspan></text>
                <g v-for="cell in row.cells" v-bind:key="cell.x">
                    <rect v-bind:x="cell.x" v-bind:y="row.y" v-bind:width="size.wide - 1" v-bind:height="size.high - 1" v-bind:fill="cell.color" />
                    <rect v-if="cell.night" class="night" v-bind:x="cell.x" v-bind:y="row.y" v-bind:width="size.wide - 1" v-bind:height="size.high - 1" />
                    <text v-if="cell.text" v-bind:x="cell.x + size.wide / 2" v-bind:y="row.y + 12.5" text-anchor="middle">{{ cell.text }}</text>
                    <path v-else-if="cell.turn !== null" class="turn" d="M0,5 V-5 M-3,-2 L0,-5 L3,-2" v-bind:transform="'translate(' + (cell.x + size.wide / 2) + ' ' + (row.y + size.high / 2) + ') rotate(' + cell.turn + ')'" />
                </g>
            </g>
            <path v-for="(part, i) in ['M0,' + size.hours + ' V' + (size.wind + 3 * size.high), 'M0,' + size.air + ' V' + (size.air + 3 * size.high), 'M0,' + size.waves + ' V' + (size.waves + 3 * size.high)]" v-bind:key="'now' + i" class="now" v-bind:d="part" v-bind:transform="'translate(' + (size.left + size.now * size.wide) + ')'" />
            <path v-for="(box, i) in boxes" v-bind:key="'box' + i" class="frame" v-bind:class="box.kind" v-bind:d="box.d" />
            <g v-for="note in notes" v-bind:key="note.words[0]" class="note" v-bind:class="note.kind">
                <text v-for="(line, i) in note.words" v-bind:key="i" v-bind:x="note.at[0]" v-bind:y="note.at[1] + i * 13" v-bind:text-anchor="note.middle ? 'middle' : null">{{ line }}</text>
                <path v-bind:d="note.d" />
            </g>
        </svg>`
});

// The link next to the tabs that opens the explanation of the table
Vue.component('compare-help', {
    data: () => ({ promising: PROMISING, windy: WINDY, hours: PROMISING_HOURS }),
    template: `
        <div class="compare-help">
            <button type="button" title="How to read the table" v-on:click="$refs.help.showModal()"><i class="bi bi-info-circle" aria-hidden="true"></i> <span>How to read this</span></button>
            <!-- A click on the dialog itself is one outside its content -->
            <dialog ref="help" aria-label="How to read the table" v-on:click.self="$refs.help.close()">
                <div>
                    <header>
                        <h2>How to read the table</h2>
                        <button type="button" class="btn-close" aria-label="Close" v-on:click="$refs.help.close()"></button>
                    </header>
                    <compare-sample></compare-sample>
                    <h3>Promising hours</h3>
                    <ul>
                        <li><span class="key surfing">Surfing</span> waves from {{ promising.waves.map(least => least.height + ' m and ' + least.period + ' s').join(', or ') }}, with wind up to {{ promising.wind }} knots, or {{ promising.landWind }} from the land, and gusts up to {{ promising.gusts }}.</li>
                        <li><span class="key windsurfing">Windsurfing and wingfoiling</span> wind from {{ windy.wind }} knots.</li>
                        <li><span class="key windsurfing gusty">Borderline</span> the dashed part of a box: wind from {{ windy.gustyWind }} knots with gusts from {{ windy.gusts }}.</li>
                        <li>For at least {{ hours }} hours in a row by day, plus the hour before sunrise and the one after sunset if the daytime hour next to them is good too.</li>
                    </ul>
                    <h3>The table</h3>
                    <ul>
                        <li>Click or tap an hour to mark it: the LaMMA maps go to it too, and the address of the page then links to it.</li>
                        <li>Hours are in Italian time. The red line is now, and night hours are light grey.</li>
                        <li>Arrows point where the wind and the waves are going.</li>
                        <li>Waves are wind sea and swell together.</li>
                        <li>Clouds have a row each for high, mid and low ones. Hours without clouds or rain are blank.</li>
                    </ul>
                    <h3>The models</h3>
                    <ul>
                        <li>Mix blends all of them. The detailed models count more at first, and each fades out towards its end. After about five days its wind is ECMWF alone. The switch next to Compare hides it.</li>
                        <li>The others follow, the most detailed first.</li>
                        <li>Under the name is when its latest forecast came out, in Italian time. Waves have updates of their own.</li>
                        <li>Each stops at a different point: AROME-HD after about two days, ECMWF after two weeks, when it is only a rough idea.</li>
                        <li>ICON-2I has no waves, and ECMWF no separate swell.</li>
                    </ul>
                </div>
            </dialog>
        </div>`
});

// An hour of a model in the table, as it is in the address: ECMWF@2026-12-28T08Z
function readMark(text) {
    const [model, hour] = (text || '').split('@');
    return [MIX].concat(MODELS).some(known => known.label === model) && readHour(hour) ? text : null;
}

// The moment of a marked hour, or null
function markTime(mark) {
    return mark ? readHour(mark.split('@')[1]) : null;
}

// `mark` is the hour marked with a click, see readMark, or null
Vue.component('model-compare', {
    props: ['at', 'mark'],
    data: () => ({ status: 'loading', table: null, waves: true, now: null, updates: {}, block: mixBlock }), // loading | ready | error
    template: `
        <div class="compare">
            <div v-if="status !== 'ready'" class="widget-status" role="status">
                <template v-if="status === 'error'">The forecast did not load. <button type="button" v-on:click="load">Retry</button></template>
                <template v-else><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading forecast…</template>
            </div>
            <template v-else>
                <p v-if="!waves" class="spot-note">Waves are not available right now.</p>
                <div class="compare-scroll" tabindex="0" role="region" aria-label="Forecast by model"
                    v-on:keydown.left.stop v-on:keydown.right.stop>
                    <table ref="table" v-on:click="click">
                        <tbody v-for="group in groups" v-bind:key="group.model.label">
                            <tr class="days">
                                <th scope="rowgroup">{{ group.model.label }}<small class="long"> {{ group.model.grid }}</small></th>
                                <th v-for="day in table.days" v-bind:key="day.name" v-bind:colspan="day.span" scope="colgroup"><span>{{ day.span > 2 ? day.name : day.name.slice(0, 3) }}</span></th>
                            </tr>
                            <tr class="hours">
                                <th><span v-if="updates[group.model.label]" v-bind:title="'Last update, in Italian time: forecast of ' + updates[group.model.label].run + ' UTC'"><span class="long">Updated </span>{{ updates[group.model.label].time }}</span></th>
                                <td v-for="(hour, i) in table.hours" v-bind:key="i" v-bind:class="{first: hour.first, night: hour.night}"
                                    v-bind:title="group.titles[i]" v-bind:aria-label="group.tips[i] ? hour.label + ', ' + group.tips[i] : null">{{ hour.label }}</td>
                            </tr>
                            <template v-for="row in group.rows">
                                <tr v-if="row.source" class="source" v-bind:key="row.source">
                                    <th><span>Waves: {{ row.source }} {{ group.model.wavesGrid }}</span></th>
                                    <td v-for="(band, i) in row.bands" v-bind:key="i" v-bind:colspan="band.span" v-bind:class="{first: band.first, night: band.night}"><span v-if="band.name">{{ band.name }}</span></td>
                                    <td v-if="row.rest" key="rest" v-bind:colspan="row.rest"></td>
                                </tr>
                                <tr v-bind:key="row.parameter.label">
                                    <th scope="row" v-bind:aria-label="row.parameter.label"><span class="long">{{ row.parameter.label }}<small v-if="row.parameter.unit"> {{ row.parameter.unit }}</small></span><span
                                        class="short">{{ row.parameter.short }}<small v-if="row.parameter.unit"> {{ row.parameter.shortUnit || row.parameter.unit }}</small></span></th>
                                    <td v-for="(cell, i) in row.cells" v-bind:key="i" v-bind:class="[cell.box, {first: cell.first, night: cell.night}]" v-bind:style="cell.style"><i v-if="cell.turn"
                                        class="bi bi-arrow-down" role="img" v-bind:aria-label="'from ' + cell.value + '°'" v-bind:title="'from ' + cell.value + '°'" v-bind:style="cell.turn"></i><template v-else>{{ cell.text }}</template></td>
                                    <td v-if="row.rest" key="rest" v-bind:colspan="row.rest"></td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                    <div v-if="now" class="now-line" v-bind:style="now" aria-hidden="true"></div>
                </div>
                <p class="spot-note">Data from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>
            </template>
        </div>`,
    computed: {
        groups() { return this.table.groups.filter(group => group.model !== MIX || this.block.shown); }
    },
    watch: {
        mark(mark) {
            if (this.status !== 'ready') return;
            if (mark === this.clicked) this.paint();
            else this.reveal();
        },
        // Without the mix, an hour marked in it goes too
        'block.shown'(shown) {
            if (!shown && isMix(this.mark)) this.$emit('update:mark', null);
        }
    },
    methods: {
        click(event) {
            const cell = event.target.closest('td');
            const row = cell && cell.parentNode;
            const hour = cell && !row.matches('.source') && cell.colSpan === 1 && this.table.hours[cell.cellIndex - 1];
            if (!hour) return;
            const group = this.groups[[...this.$refs.table.tBodies].indexOf(row.parentNode)];
            const mark = group.model.label + '@' + hour.utc;
            // A second click takes the mark away
            this.clicked = mark === this.mark ? null : mark;
            this.$emit('update:mark', this.clicked);
        },
        // Directly on the page, as drawing thousands of cells again would be slow.
        // Returns the marked hour, if it is in the table.
        paint() {
            const before = this.$refs.table.querySelector('.marked');
            if (before) before.classList.remove('marked');
            const [model, utc] = (this.mark || '').split('@');
            const body = this.$refs.table.tBodies[this.groups.findIndex(group => group.model.label === model)];
            const column = this.table.hours.findIndex(hour => hour.utc === utc) + 1;
            if (!body || !column) return null;
            const cell = body.querySelector('.hours').cells[column];
            cell.classList.add('marked');
            return cell;
        },
        // Puts the line at the current time, between the hour before and the next
        tell() {
            const table = this.$refs.table;
            if (!table || !table.offsetWidth) return; // not in view
            const passed = (Date.now() - readHour(this.table.hours[0].utc)) / HOUR;
            const row = table.querySelector('.hours');
            const cell = passed >= 0 && row.cells[Math.floor(passed) + 1];
            this.now = cell ? { left: cell.offsetLeft + passed % 1 * cell.offsetWidth + 'px', top: row.offsetTop + 'px', height: table.offsetHeight - row.offsetTop + 'px' } : null;
        },
        // Scrolls to the marked hour
        reveal() {
            if (!this.$refs.table) return;
            // A link to an hour of the mix shows it, whatever was chosen before
            if (isMix(this.mark) && !this.block.shown) {
                this.block.shown = true;
                this.$nextTick(() => this.reveal());
                return;
            }
            // In the classic view the spot may still be opening
            const opening = this.mark && this.$el.closest('.collapsing');
            if (opening) {
                opening.addEventListener('shown.bs.collapse', () => setTimeout(() => this.reveal()), { once: true });
                return;
            }
            const cell = this.paint();
            if (!cell) {
                // Not in the forecast any more
                if (this.mark) this.$emit('update:mark', null);
                return;
            }
            const names = cell.parentNode.cells[0].offsetWidth;
            const scroll = this.$refs.table.parentNode;
            scroll.scrollLeft = cell.offsetLeft - names - (scroll.clientWidth - names) / 3;
            cell.closest('tbody').scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        },
        // Back to the start of the table, which is about now
        rewind() {
            if (this.$refs.table) this.$refs.table.parentNode.scrollLeft = 0;
        },
        load() {
            this.status = 'loading';
            const asked = compareData(this.at);
            asked.updates.then(updates => { this.updates = Object.freeze(updates); });
            asked.then(data => {
                this.waves = Boolean(data[1]);
                this.table = compareTable(data, this.at);
                this.status = 'ready';
                this.$nextTick(() => {
                    this.reveal();
                    this.sizes.disconnect();
                    this.sizes.observe(this.$refs.table);
                });
            }).catch(() => { this.status = 'error'; });
        }
    },
    created() {
        this.sizes = new ResizeObserver(() => this.tell());
        this.clock = setInterval(() => this.tell(), 60 * 1000);
        this.load();
    },
    beforeDestroy() {
        this.sizes.disconnect();
        clearInterval(this.clock);
    }
});
