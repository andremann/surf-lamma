// The steps of the LaMMA maps, used by both pages. Step 1 is the start of the
// forecast, 12 UTC, then there is one every hour. The new forecast seems to come
// out around 21 UTC: before that the latest one is from the day before. If that
// changes, only the starting step and the time on the controls are off, as the
// time shown on each map is LaMMA's own.
const HOUR = 60 * 60 * 1000;

function lammaRun() {
    const run = new Date();
    if (run.getUTCHours() < 21) run.setUTCDate(run.getUTCDate() - 1);
    return run.setUTCHours(12, 0, 0, 0);
}

// The step for about now
function lammaNow() {
    return Math.floor((Date.now() - lammaRun()) / HOUR) + 1;
}

// Italian date and time of a step, as in the Compare table
function lammaTime(run, tick) {
    const time = new Date(run + (tick - 1) * HOUR);
    const format = options => time.toLocaleString('en-GB', Object.assign({ timeZone: 'Europe/Rome' }, options));
    return {
        day: format({ weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''),
        hour: format({ hour: '2-digit', minute: '2-digit' })
    };
}
