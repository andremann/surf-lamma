// The wind over the map: colours for its speed, as in the Compare table, and streaks
// that move with it. The data are asked for only when it is turned on: the models of
// compare.js at the points of a grid, see COAST.grid, and at the places, so that the
// map says the same as the table there. In between it is an estimate.
const WIND_DAYS = ALERT_DAYS + 1;
const WIND_REACH = 5; // km around a place where its own forecast counts more than the grid
// The sea where the waves come from, around Corsica and Sardinia, for both coasts: a
// point about every 55 km. It is asked for when at least this part of the map shows it.
const WIND_WIDE = { south: 38.5, north: 44.5, west: 7, east: 12.2, rows: 13, cols: 9 };
const WIND_WIDE_SEEN = .25;
// More points where the wind is squeezed between or around the land, which the wide
// grid is too coarse for: the strait of Bonifacio and Capo Corso
const WIND_STRAITS = [[41.42, 8.9], [41.34, 9.08], [41.28, 9.26], [41.24, 9.45], [41.3, 9.7], [43.08, 9.2], [43.08, 9.4], [42.95, 9.56], [42.8, 9.2]];
const WIND_STRAITS_REACH = 16;
const WIND_CELL = 8; // pixels between the points of the screen where the wind is worked out
const WIND_SPEED = 5; // pixels a second for each knot
const WIND_PLAY = 600; // milliseconds for each hour

// The colour of each half knot, as numbers. Below the first value of the scale it is white.
const WIND_COLORS = Array.from({ length: 121 }, (none, i) => (shade(WIND_SCALE, i / 2).match(/\d+/g) || [255, 255, 255]).map(Number));

// The latitudes of the rows of a grid and the longitudes of its columns
function windLines({ south, north, west, east, rows, cols }) {
    return {
        lats: Array.from({ length: rows }, (none, i) => south + (north - south) * i / (rows - 1)),
        lons: Array.from({ length: cols }, (none, i) => west + (east - west) * i / (cols - 1))
    };
}

function windPoints({ lats, lons }) {
    return [].concat(...lats.map(lat => lons.map(lon => [lat, lon])));
}

function windAsk(positions, days, extra) {
    return alertData('api', 'forecast', positions.map(at => at.map(degrees => Number(degrees.toFixed(4)))), 'wind', Object.assign({
        wind_speed_unit: 'kn', hourly: ['wind_speed_10m', 'wind_direction_10m'], forecast_days: days
    }, extra));
}

// The coast, for `days` days
function windData(days) {
    const lines = windLines(COAST.grid);
    const places = PLACES.map(place => place.at);
    return Promise.all([
        keptData('grid', [COAST.grid, days], () => Promise.all([
            windAsk(windPoints(lines), days, { cell_selection: 'nearest' }),
            // Where each model ends, for its weight in the mix
            windAsk([places[0]], COMPARE_DAYS, { hourly: 'wind_speed_10m' })
        ])),
        // The alerts have already asked for these
        days === ALERT_DAYS + 1 ? placesWind() : windAsk(places, days).then(answer => ({ asked: Date.now(), answer: answer }))
    ]).then(([{ asked, answer: [grid, [all]] }, { asked: before, answer: places }]) => {
        const [now, last] = [italianHour(), lastTimes(all, 'wind')];
        grid.concat(places).forEach(one => addMix(one, 'wind', now, last));
        return { asked: Math.min(asked, before), days: days, last: last, lines: lines, grid: grid, places: places, times: grid[0].time.map(fromItalian), wide: null };
    });
}

// The wide area for the same days, as the `wide` of those data. Its points on the
// detailed grid are left out: windField takes them from there.
function windWide(data) {
    const lines = windLines(WIND_WIDE);
    const points = windPoints(lines);
    const { south, north, west, east } = COAST.grid;
    const beyond = ([lat, lon]) => !(lat > south && lat < north && lon > west && lon < east);
    const asked = points.map(beyond);
    const extra = WIND_STRAITS.filter(beyond);
    return keptData('wide', [WIND_WIDE, WIND_STRAITS, COAST.grid, data.days], () => Promise.all([
        windAsk(points.filter((point, i) => asked[i]), data.days, { cell_selection: 'nearest' }),
        windAsk(extra, data.days)
    ])).then(({ answer: [grid, straits] }) => {
        if (grid[0].time[0] !== data.grid[0].time[0]) throw new Error('Different days');
        const now = italianHour();
        grid.concat(straits).forEach(one => addMix(one, 'wind', now, data.last));
        let next = 0;
        return { lines: lines, points: points, grid: asked.map(own => own ? grid[next++] : null), extra: extra, straits: straits };
    });
}

function windName(label) {
    return [MIX].concat(MODELS).find(model => model.label === label).wind;
}

// Values at the points of a grid as a function of the position, or null outside. Along
// with them it gives how many steps of the grid the edge is away.
function windBetween({ lats, lons }, values) {
    return (lat, lon) => {
        const y = (lat - lats[0]) / (lats[1] - lats[0]);
        const x = (lon - lons[0]) / (lons[1] - lons[0]);
        const [row, col] = [Math.floor(y), Math.floor(x)];
        if (row < 0 || col < 0 || row >= lats.length - 1 || col >= lons.length - 1) return null;
        const corner = row * lons.length + col;
        const corners = [values[corner], values[corner + 1], values[corner + lons.length], values[corner + lons.length + 1]];
        if (corners.includes(null)) return null;
        const [up, right] = [y - row, x - col];
        const parts = [(1 - up) * (1 - right), (1 - up) * right, up * (1 - right), up * right];
        return {
            wind: [0, 1, 2].map(k => corners.reduce((sum, one, c) => sum + one[k] * parts[c], 0)),
            edge: Math.min(x, y, lats.length - 1 - y, lons.length - 1 - x)
        };
    };
}

// The same, corrected around some positions by what is known there. `reach` is in km.
function windCorrected(between, positions, values, reach) {
    // How far each one is from what the grid says there
    const spots = positions.map((at, p) => {
        const around = between(...at);
        return values[p] && around && { at: at, off: values[p].map((value, k) => value - around.wind[k]) };
    }).filter(Boolean);
    return (lat, lon) => {
        const found = between(lat, lon);
        if (!found) return null;
        let [total, near] = [0, 0];
        const off = [0, 0, 0];
        spots.forEach(spot => {
            const away = distance(spot.at, [lat, lon]) / reach;
            if (away > 2.5) return;
            const close = Math.exp(-away * away);
            // The closest one counts most, and at the spot itself it is the only one
            const weight = close / (away * away + 1e-4);
            near = Math.max(near, close);
            total += weight;
            spot.off.forEach((value, k) => { off[k] += value * weight; });
        });
        if (total) off.forEach((value, k) => { found.wind[k] += value / total * near; });
        return found;
    };
}

// The wind of a model at an hour, as a function of the position. It gives the speed,
// the direction it goes to, as x and y on the screen, and from 0 to 1 how much to show
// of it: it fades at the edge. Or null outside.
function windField(data, label, i) {
    const name = windName(label);
    const read = one => {
        const [speed, from] = ['wind_speed_10m_', 'wind_direction_10m_'].map(field => one[field + name] && one[field + name][i]);
        if (speed === null || speed === undefined || from === null || from === undefined) return null;
        return [speed, -speed * Math.sin(from * Math.PI / 180), speed * Math.cos(from * Math.PI / 180)];
    };
    const coast = windCorrected(windBetween(data.lines, data.grid.map(read)), PLACES.map(place => place.at), data.places.map(read), WIND_REACH);
    let wide = () => null;
    if (data.wide) {
        const values = data.wide.grid.map((one, p) => {
            if (one) return read(one);
            const found = coast(...data.wide.points[p]);
            return found && found.wind;
        });
        wide = windCorrected(windBetween(data.wide.lines, values), data.wide.extra, data.wide.straits.map(read), WIND_STRAITS_REACH);
    }
    return (lat, lon) => {
        const inner = coast(lat, lon);
        // One step from its edge the detailed grid is on its own
        const part = inner ? Math.min(1, inner.edge) : 0;
        const outer = part < 1 ? wide(lat, lon) : null;
        const [wind, shown] = !outer ? [inner && inner.wind, part]
            : [inner ? outer.wind.map((value, k) => inner.wind[k] * part + value * (1 - part)) : outer.wind, Math.max(part, Math.min(1, outer.edge * 2))];
        return wind && [Math.max(0, wind[0]), wind[1], wind[2], shown];
    };
}

// The two layers on a Leaflet map, below the pins
function windLayer(map) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const [colors, streaks] = ['wind-colors', 'wind-streaks'].map((name, i) => {
        const pane = map.createPane(name);
        pane.style.zIndex = 250 + i; // the tiles are at 200
        return L.DomUtil.create('canvas', 'leaflet-zoom-hide', pane);
    });
    const pen = streaks.getContext('2d');
    let field = null, cells = null, size = null, drops = [], frame = null, last = 0, fading = 0, seen = true;

    const at = (x, y) => cells[Math.floor(y / WIND_CELL) * size.cols + Math.floor(x / WIND_CELL)];
    const inside = drop => drop.x >= 0 && drop.y >= 0 && drop.x < size.x && drop.y < size.y;
    const start = drop => Object.assign(drop, { x: Math.random() * size.x, y: Math.random() * size.y, left: 1 + Math.random() * 3 });

    // The wind for each cell of the screen, and its colours
    function measure() {
        const lons = Array.from({ length: size.cols }, (none, i) => map.containerPointToLatLng([(i + .5) * WIND_CELL, 0]).lng);
        const lats = Array.from({ length: size.rows }, (none, i) => map.containerPointToLatLng([0, (i + .5) * WIND_CELL]).lat);
        cells = [].concat(...lats.map(lat => lons.map(lon => field(lat, lon))));
        colors.width = size.cols;
        colors.height = size.rows;
        const image = colors.getContext('2d').createImageData(size.cols, size.rows);
        cells.forEach((wind, i) => {
            if (!wind) return;
            image.data.set(WIND_COLORS[Math.min(WIND_COLORS.length - 1, Math.round(wind[0] * 2))], i * 4);
            image.data[i * 4 + 3] = 255 * wind[3];
        });
        colors.getContext('2d').putImageData(image, 0, 0);
    }
    // For who does not want animations
    function arrows() {
        const step = 44;
        pen.clearRect(0, 0, size.x, size.y);
        pen.beginPath();
        for (let y = step / 2; y < size.y; y += step) for (let x = step / 2; x < size.x; x += step) {
            const wind = at(x, y);
            if (!wind || wind[0] < 1 || wind[3] < .3) continue;
            const angle = Math.atan2(wind[2], wind[1]);
            const long = Math.min(18, 5 + wind[0] * .6);
            const point = (far, turn) => [x + Math.cos(angle + turn) * far, y + Math.sin(angle + turn) * far];
            pen.moveTo(...point(-long, 0));
            pen.lineTo(...point(long, 0));
            [.35, -.35].forEach(turn => { pen.moveTo(...point(long, 0)); pen.lineTo(...point(long - 6, turn)); });
        }
        pen.stroke();
    }
    function move(now) {
        frame = requestAnimationFrame(move);
        const passed = now - last;
        if (passed < 15) return; // 60 a second are enough
        last = now;
        const seconds = Math.min(passed, 50) / 1000;
        // What was drawn fades away. Not at every frame: such small changes would be
        // rounded to nothing, and leave a shadow behind.
        fading += seconds;
        if (fading > .05) {
            pen.globalCompositeOperation = 'destination-out';
            pen.globalAlpha = Math.min(1, fading * 3.2);
            pen.fillRect(0, 0, size.x, size.y);
            pen.globalCompositeOperation = 'source-over';
            pen.globalAlpha = 1;
            fading = 0;
        }
        pen.beginPath();
        drops.forEach(drop => {
            drop.left -= seconds;
            const wind = drop.left > 0 && inside(drop) && at(drop.x, drop.y);
            if (!wind || wind[3] < .3) return start(drop);
            pen.moveTo(drop.x, drop.y);
            drop.x += wind[1] * WIND_SPEED * seconds;
            drop.y += wind[2] * WIND_SPEED * seconds;
            pen.lineTo(drop.x, drop.y);
        });
        pen.stroke();
    }
    function run() {
        cancelAnimationFrame(frame);
        if (!field || !size) return;
        if (still.matches) arrows();
        else if (seen && !document.hidden) frame = requestAnimationFrame(move);
    }
    // After the map moved or changed size
    function place() {
        if (!field) return;
        const { x, y } = map.getSize();
        if (!x || !y) return;
        size = { x: x, y: y, cols: Math.ceil(x / WIND_CELL), rows: Math.ceil(y / WIND_CELL) };
        const corner = map.containerPointToLayerPoint([0, 0]);
        [colors, streaks].forEach(canvas => L.DomUtil.setPosition(canvas, corner));
        colors.style.width = size.cols * WIND_CELL + 'px';
        colors.style.height = size.rows * WIND_CELL + 'px';
        const sharp = Math.min(2, window.devicePixelRatio || 1);
        streaks.width = x * sharp;
        streaks.height = y * sharp;
        streaks.style.width = x + 'px';
        streaks.style.height = y + 'px';
        pen.scale(sharp, sharp);
        pen.lineWidth = 1.3;
        pen.lineCap = 'round';
        pen.strokeStyle = 'rgba(18, 48, 63, .75)';
        drops = Array.from({ length: Math.min(1400, Math.round(x * y / 420)) }, () => start({}));
        measure();
        run();
    }
    map.on('moveend resize', place);
    document.addEventListener('visibilitychange', run);
    still.addEventListener('change', place);
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(map.getContainer());
    return {
        // Shows a field, or nothing
        show(next) {
            const first = !field;
            field = next;
            map.getContainer().classList.toggle('windy', Boolean(field));
            [colors, streaks].forEach(canvas => { canvas.style.display = field ? '' : 'none'; });
            if (field && (first || !size)) place();
            else if (field) { measure(); run(); }
            else cancelAnimationFrame(frame);
        }
    };
}

// The bar at the bottom of the map with the hour and the model. `mark` is the hour
// marked in the Compare table: the map goes to it, in its model. Without one it is
// AROME-HD, or the mix while it is in view (`mixed`). Where a model has no forecast
// the mix goes on.
Vue.component('wind-map', {
    props: ['on', 'mark', 'mixed'],
    data: () => ({ status: 'loading', start: 0, end: 0, time: null, playing: false, covered: true, widening: false }), // loading | ready | error
    template: `
        <div v-show="on" class="wind-bar" role="group" aria-label="Wind on the map" v-on:keydown.stop>
            <div v-if="status === 'error'">The wind did not load. <button type="button" class="retry" v-on:click="load">Retry</button></div>
            <div v-else-if="status === 'loading'" role="status"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading wind…</div>
            <template v-else>
                <button type="button" class="play" v-bind:aria-label="playing ? 'Pause' : 'Play the forecast'" v-on:click="playing = !playing"><i class="bi" v-bind:class="playing ? 'bi-pause-fill' : 'bi-play-fill'" aria-hidden="true"></i></button>
                <div class="when">
                    <div><strong>{{ label }}</strong> <span><span v-if="widening" class="spinner-border" role="status" aria-label="Loading more of the sea"></span> {{ model }}</span></div>
                    <input type="range" min="0" v-bind:max="hours" v-bind:value="step" aria-label="Hour of the forecast" v-bind:aria-valuetext="label + ', ' + model" v-on:input="playing = false; time = start + $event.target.value * 36e5">
                    <div class="days" aria-hidden="true"><i v-for="part in midnights" v-bind:key="part" v-bind:style="{left: part * 100 + '%'}"></i></div>
                </div>
            </template>
        </div>`,
    computed: {
        wanted() { return this.mark ? this.mark.split('@')[0] : this.mixed ? MIX.label : MODELS[0].label; },
        model() { return this.covered ? this.wanted : MIX.label; },
        hours() { return (this.end - this.start) / HOUR; },
        step() { return (this.time - this.start) / HOUR; },
        label() { return italian(this.time, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(' at', ''); },
        // Where the days start along the slider, as parts of it
        midnights() {
            const parts = [];
            for (let step = 1; step < this.hours; step++) {
                if (italian(this.start + step * HOUR, { hour: '2-digit' }) === '00') parts.push(step / this.hours);
            }
            return parts;
        }
    },
    watch: {
        on(on) {
            this.playing = false;
            if (!on) return this.layer.show(null);
            this.jump();
            if (this.old()) this.load();
            else {
                this.draw();
                this.widen();
            }
        },
        mark(mark, before) {
            // As for the LaMMA maps: without a mark, back to now only if it was still there
            if (mark || this.time === markTime(before)) this.jump();
            this.draw();
        },
        wanted() { this.draw(); },
        time() { this.draw(); },
        playing(playing) {
            clearInterval(this.player);
            if (playing) this.player = setInterval(() => { this.time = this.time >= this.end ? this.start : this.time + HOUR; }, WIND_PLAY);
        }
    },
    methods: {
        attach(map) {
            this.map = map;
            this.layer = windLayer(map);
            map.on('moveend', () => this.widen());
            // Inside the map, to stay above its lower edge, but not to move it
            map.getContainer().appendChild(this.$el);
            L.DomEvent.disableClickPropagation(this.$el);
            L.DomEvent.disableScrollPropagation(this.$el);
        },
        old() {
            return !this.data || Date.now() - this.data.asked > DATA_KEPT || this.data.grid[0].time[0].slice(0, 10) !== italianHour().slice(0, 10);
        },
        // Asks for the wide area once enough of it is in view
        widen() {
            const data = this.data;
            if (!this.on || this.status !== 'ready' || data.wide || this.widening || Date.now() < this.again) return;
            // Some points spread over the map
            const { x, y } = this.map.getSize();
            const inside = (grid, at) => at.lat > grid.south && at.lat < grid.north && at.lng > grid.west && at.lng < grid.east;
            const points = [].concat(...[...Array(12)].map((none, i) => [...Array(12)].map((none, k) => this.map.containerPointToLatLng([(i + .5) * x / 12, (k + .5) * y / 12]))));
            const more = points.filter(at => inside(WIND_WIDE, at) && !inside(COAST.grid, at));
            if (more.length < points.length * WIND_WIDE_SEEN) return;
            if (this.old()) return this.load();
            this.widening = true;
            windWide(data).then(wide => {
                data.wide = wide;
                this.draw();
            }).catch(() => {
                // The coast is still there: no need for an error. It is often the limit for a minute.
                this.again = Date.now() + HOUR / 60;
                setTimeout(() => this.widen(), HOUR / 60 + 1000);
            }).then(() => {
                this.widening = false;
                // Other data may have come in the meantime
                if (this.data !== data) this.widen();
            });
        },
        // To the marked hour, or to now
        jump() {
            const now = Math.floor(Date.now() / HOUR) * HOUR;
            const marked = markTime(this.mark);
            this.playing = false;
            this.start = Math.min(now, marked || now);
            this.time = marked || now;
        },
        load() {
            this.status = 'loading';
            // More days only for an hour that needs them
            const days = this.time > Date.now() + (WIND_DAYS - 1) * 24 * HOUR ? COMPARE_DAYS : WIND_DAYS;
            windData(days).then(data => {
                this.data = data;
                const { time } = data.grid[0];
                this.end = fromItalian(lastTime(time, data.grid[0].wind_speed_10m_mix));
                this.status = 'ready';
                this.draw();
                this.widen();
            }).catch(() => { this.status = 'error'; this.layer.show(null); });
        },
        draw() {
            if (!this.on || !this.data || this.status !== 'ready') return;
            if (this.time > this.end && this.data.days < COMPARE_DAYS) return this.load();
            const i = this.data.times.indexOf(this.time);
            const speeds = this.data.places[0]['wind_speed_10m_' + windName(this.wanted)];
            this.covered = Boolean(speeds) && speeds[i] !== null && speeds[i] !== undefined;
            this.layer.show(i < 0 ? null : windField(this.data, this.model, i));
        }
    },
    beforeDestroy() { clearInterval(this.player); }
});
