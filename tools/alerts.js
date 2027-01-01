// Prepares the alerts of both maps, with the same code as the pages:
//     node tools/alerts.js FOLDER
// writes livorno.json and genova.json there. GitHub runs it every hour, see
// .github/workflows/alerts.yml. When Open-Meteo does not give all the forecasts, the
// file of that coast is left as it was.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// genova.js has its own links and spots
const COASTS = {
    livorno: ['places', 'links', 'spots', 'compare', 'lamma', 'map-places', 'alerts'],
    genova: ['places', 'genova', 'compare', 'lamma', 'map-places', 'alerts']
};
const TRIES = 3;
const PAUSE = 5000; // milliseconds

const pause = time => new Promise(resolve => setTimeout(resolve, time));

// The few things of a browser that the files need to load. `state.refused` tells a
// problem with the forecasts from one in the code.
function load(coast, state) {
    const page = vm.createContext({
        console, URLSearchParams, setTimeout,
        setInterval() {},
        Vue: { observable: data => data, component() {} },
        Image: class {},
        document: { hidden: true },
        window: { addEventListener() {} }, // nothing that waits for the page to load is needed
        performance: { getEntriesByType: () => [] },
        async fetch(address) {
            try {
                const response = await fetch(address, { signal: AbortSignal.timeout(30000) });
                if (!response.ok) state.refused = response.status;
                return response;
            } catch (error) {
                state.refused = error.message;
                throw error;
            }
        }
    });
    const code = COASTS[coast].map(name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8'));
    vm.runInContext(code.join('\n;\n') + '\n;this.prepare = () => workOutAlerts(() => {}); this.key = alertsKey();', page);
    return page;
}

async function prepare(coast, folder) {
    const state = {};
    for (let i = 0; i < TRIES; i++) {
        if (i) await pause(PAUSE * i);
        state.refused = null;
        try {
            const page = load(coast, state);
            const { alerts, waves, trusted } = await page.prepare();
            if (waves && trusted) {
                fs.writeFileSync(path.join(folder, coast + '.json'), JSON.stringify({ key: page.key, time: Date.now(), alerts: alerts }));
                console.log(coast + ': ' + alerts.length + ' alerts');
                return;
            }
        } catch (error) {
            if (!state.refused) throw error;
        }
    }
    // A warning, not a failure: the next hour may go better, and GitHub sends an email for each failure
    console.log('::warning::' + coast + ': the forecasts did not come (' + state.refused + '), the alerts stay as they were');
}

const folder = process.argv[2];
if (!folder) {
    console.error('Usage: node tools/alerts.js FOLDER');
    process.exit(1);
}
fs.mkdirSync(folder, { recursive: true });
Promise.all(Object.keys(COASTS).map(coast => prepare(coast, folder))).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
