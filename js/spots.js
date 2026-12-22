// Windguru spot forecasts, listed north to south.
// To add a spot, add an entry to SPOTS below: the page builds its panel
// automatically. `spot`, `model` and `uid` come from the embed code Windguru
// gives you (the s=, m= and uid= values). Anything in `options` overrides the
// defaults. A spot with several widgets gets a button for each, named by
// `label`; the first one is shown by default.
// `note` is an optional line shown above the forecast.
const WINDGURU_DEFAULTS = {
    mw: 84,
    wj: 'knots',
    tj: 'c',
    waj: 'm',
    odh: 0,
    doh: 24,
    fhours: 240,
    hrsm: 2,
    vt: 'forecasts',
    lng: 'en',
    idbs: 1,
    ts: 2,
    p: 'WINDSPD,GUST,SMER,HTSGW,PERPW,DIRPW,SWELL1,SWPER1,SWDIR1,SWELL2,SWPER2,SWDIR2,TMP,WCHILL,CDC,APCP1s,RATING'
};

// WG and AROME-HD forecasts for a Windguru spot number (the number in the address
// of the spot's page, windguru.cz/<number>). The uid only has to be unique on the
// page; it follows the format of Windguru's own embed codes.
function wg(spot) {
    return { label: 'WG', spot: spot, model: 100, uid: 'wg_fwdg_' + spot + '_100_1740142617593' };
}

function aromeHd(spot) {
    return {
        label: 'AROME-HD',
        spot: spot,
        model: 52,
        uid: 'wg_fwdg_' + spot + '_52_1740142617593',
        options: {
            idbs: null, // null = leave the parameter out
            ts: null,
            p: 'WINDSPD,GUST,MWINDSPD,SMER,HTSGW,PERPW,DIRPW,SWELL1,SWPER1,SWDIR1,SWELL2,SWPER2,SWDIR2,TMP,WCHILL,CDC,TCDC,APCP1s,RATING'
        }
    };
}

const SPOTS = [
    {
        id: '3P', name: 'Tre ponti', widgets: [
            { label: 'WG', spot: 48999, model: 100, uid: 'wg_fwdg_48999_100_1670408121149', options: { fhours: 336 } },
            aromeHd(48999)
        ]
    },
    {
        id: 'Quercianella', name: 'Quercianella', widgets: [
            { label: 'WG', spot: 49000, model: 100, uid: 'wg_fwdg_49000_100_1694415054160', options: { fhours: 336 } },
            aromeHd(49000)
        ]
    },
    {
        id: 'Lillatro', name: 'Lillatro', widgets: [
            wg(49001),
            aromeHd(49001)
        ]
    },
    {
        id: 'Vada', name: 'Vada', widgets: [
            { label: 'WG', spot: 49002, model: 100, uid: 'wg_fwdg_49002_100_1741093526118' },
            aromeHd(49002)
        ]
    },
    {
        id: 'Donoratico', name: 'Marina di Donoratico', widgets: [
            { label: 'WG', spot: 49005, model: 100, uid: 'wg_fwdg_49005_100_1694415252564' },
            aromeHd(49005)
        ]
    },
    {
        id: 'Sanvi', name: 'San Vincenzo', widgets: [
            { label: 'WG', spot: 49006, model: 100, uid: 'wg_fwdg_49006_100_1740141738824' },
            aromeHd(49006)
        ]
    },
    {
        id: 'Baratti', name: 'Baratti', widgets: [
            { label: 'WG', spot: 49008, model: 100, uid: 'wg_fwdg_49008_100_1740901537473' },
            aromeHd(49008)
        ]
    },
    {
        id: 'Perelli', name: 'Perelli', widgets: [
            { label: 'WG', spot: 49009, model: 100, uid: 'wg_fwdg_49009_100_1740142045133' },
            aromeHd(49009)
        ]
    },
    {
        id: 'Carbonifera', name: 'Carbonifera', note: 'This Windguru forecast is for Follonica, about 7 km away.',
        widgets: [
            wg(49010),
            aromeHd(49010)
        ]
    },
    {
        id: 'Puntone', name: 'Puntone', widgets: [
            wg(49011),
            aromeHd(49011)
        ]
    },
    {
        id: 'PuntaAla', name: 'Punta Ala', widgets: [
            { label: 'GFS', spot: 49012, model: 3, uid: 'wg_fwdg_49012_3_1775469658383' },
            aromeHd(49012)
        ]
    },
    {
        id: 'Castiglione', name: 'Castiglione della Pescaia', widgets: [
            { label: 'WG', spot: 719383, model: 100, uid: 'wg_fwdg_719383_100_1740142339475' },
            aromeHd(719383)
        ]
    }
];
