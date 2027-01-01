// The steps of the LaMMA maps, used by both pages. Step 1 is the start of the
// forecast, then there is one every hour. There are two forecasts a day: from 12 UTC,
// out around 21 UTC, and from 00 UTC, out around 9. The new one takes the place of
// the old one. Which one is there is in LaMMA's DATERUN.txt, but only LaMMA's own
// pages may read it. The detailed maps of both end at the same hour, so only the one
// from 12 UTC has a step 74: that tells them apart, and the date is the latest that
// can be out. So the time on the controls is off if LaMMA skips forecasts for a day
// or more; the one on each map is always right.
const HOUR = 60 * 60 * 1000;
const LAMMA_KINDS = [{ from: 12, out: 20, steps: 85 }, { from: 0, out: 6, steps: 73 }];

// The start of the latest forecast of a kind that can be out at a moment
function lammaRun(kind, now) {
    const run = new Date(now);
    if (run.getUTCHours() < kind.out) run.setUTCDate(run.getUTCDate() - 1);
    return run.setUTCHours(kind.from, 0, 0, 0);
}

const lammaForecast = Vue.observable({ now: Date.now(), run: lammaRun(LAMMA_KINDS[0], Date.now()), steps: LAMMA_KINDS[0].steps });

function lammaExists(step) {
    return new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = 'https://www.lamma.toscana.it/models/ww3hrecm/last/wind10.A.' + step + '.png?' + Date.now(); // not from the cache
    });
}

function lammaCheck() {
    // Without step 1 either, LaMMA is not answering: nothing to learn
    return lammaExists(74).then(long => long ? LAMMA_KINDS[0] : lammaExists(1).then(short => short && LAMMA_KINDS[1])).then(kind => {
        lammaForecast.now = Date.now();
        if (kind) Object.assign(lammaForecast, { run: lammaRun(kind, lammaForecast.now), steps: kind.steps });
    });
}

// Only after the page has loaded: the browser shows it as still loading for as long as it
// waits for a picture asked for before, which is minutes when LaMMA does not answer
if (document.readyState === 'complete') lammaCheck();
else window.addEventListener('load', lammaCheck);
// A new forecast can come out while the page is open
setInterval(() => { if (!document.hidden && Date.now() - lammaForecast.now > HOUR / 4) lammaCheck(); }, HOUR / 60);

// The step for about now
function lammaNow() {
    return Math.floor((lammaForecast.now - lammaForecast.run) / HOUR) + 1;
}

// Added to the address of the maps, which is the same for every forecast: without
// it the browser could show one it kept from the forecast before. LaMMA accepts
// only a number.
function lammaVersion() {
    return '?' + lammaForecast.run;
}

// The step for a time
function lammaTick(run, time) {
    return Math.round((time - run) / HOUR) + 1;
}

// A time as it is in the addresses of both pages, like 2026-12-24T14Z, and back.
// It is in UTC and not a step, which means another hour with every new forecast.
function hourText(time) {
    return new Date(time).toISOString().slice(0, 13) + 'Z';
}

function readHour(text) {
    return Date.parse((text || '').replace(/Z$/, ':00Z'));
}

// A link with an hour opens at that hour, but refreshing the page goes back to now:
// the hour is taken out of the address before the page reads it
(() => {
    const [entry] = performance.getEntriesByType('navigation');
    if (!entry || entry.type !== 'reload') return;
    const parts = decodeURIComponent(location.hash.slice(1)).split('/');
    const kept = parts.filter(part => !readHour(part.split('@').pop()));
    if (kept.length < parts.length) history.replaceState(history.state, '', kept.length ? '#' + kept.join('/') : location.pathname + location.search);
})();

// Italian date and time of a step, as in the Compare table
function lammaTime(run, tick) {
    const time = new Date(run + (tick - 1) * HOUR);
    const format = options => time.toLocaleString('en-GB', Object.assign({ timeZone: 'Europe/Rome' }, options));
    return {
        day: format({ weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''),
        hour: format({ hour: '2-digit', minute: '2-digit' })
    };
}
