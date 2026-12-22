// Windguru spot forecasts, listed north to south.
// To add a spot, add an entry to SPOTS below: the page builds its panel
// automatically. `spot`, `model` and `uid` come from the embed code Windguru
// gives you (the s=, m= and uid= values). Anything in `options` overrides the
// defaults. A spot with several widgets gets a button for each, named by
// `label`; the first one is shown by default.
// `at` is the position on the map page; `forecastAt` is where the Windguru
// forecast is for, if that is somewhere else.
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

// The two models below are only shown on the map page
function gfs(spot) {
    return { label: 'GFS', spot: spot, model: 3, uid: 'wg_fwdg_' + spot + '_3_1740142617593' };
}

// Windguru calls it IFS-HRES
function ecmwf(spot) {
    return { label: 'ECMWF', spot: spot, model: 117, uid: 'wg_fwdg_' + spot + '_117_1740142617593' };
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
        id: '3P', name: 'Tre ponti', at: [43.5105, 10.3189], widgets: [
            { label: 'WG', spot: 48999, model: 100, uid: 'wg_fwdg_48999_100_1670408121149', options: { fhours: 336 } },
            aromeHd(48999)
        ]
    },
    {
        id: 'Quercianella', name: 'Quercianella', at: [43.4588, 10.3650], widgets: [
            { label: 'WG', spot: 49000, model: 100, uid: 'wg_fwdg_49000_100_1694415054160', options: { fhours: 336 } },
            aromeHd(49000)
        ]
    },
    {
        id: 'Lillatro', name: 'Lillatro', at: [43.3818, 10.4305], widgets: [
            wg(49001),
            aromeHd(49001)
        ]
    },
    {
        id: 'Vada', name: 'Vada', at: [43.3390, 10.4550], widgets: [
            wg(1354841),
            aromeHd(1354841)
        ]
    },
    {
        id: 'Bibbona', name: 'Marina di Bibbona', at: [43.2465, 10.5249], widgets: [
            wg(49004),
            aromeHd(49004)
        ]
    },
    {
        id: 'Donoratico', name: 'Marina di Donoratico', at: [43.1791, 10.5365], widgets: [
            { label: 'WG', spot: 49005, model: 100, uid: 'wg_fwdg_49005_100_1694415252564' },
            aromeHd(49005)
        ]
    },
    {
        id: 'Sanvi', name: 'San Vincenzo', at: [43.0950, 10.5420], widgets: [
            { label: 'WG', spot: 49006, model: 100, uid: 'wg_fwdg_49006_100_1740141738824' },
            aromeHd(49006)
        ]
    },
    {
        id: 'Baratti', name: 'Baratti', at: [42.9986, 10.5100], widgets: [
            { label: 'WG', spot: 49008, model: 100, uid: 'wg_fwdg_49008_100_1740901537473' },
            aromeHd(49008)
        ]
    },
    {
        id: 'Perelli', name: 'Perelli', at: [42.9530, 10.5930], widgets: [
            { label: 'WG', spot: 49009, model: 100, uid: 'wg_fwdg_49009_100_1740142045133' },
            aromeHd(49009)
        ]
    },
    {
        id: 'Carbonifera', name: 'Carbonifera', at: [42.9500, 10.6830], forecastAt: [42.9190, 10.7570], note: 'This Windguru forecast is for Follonica, about 7 km away.',
        widgets: [
            wg(49010),
            aromeHd(49010)
        ]
    },
    {
        id: 'Puntone', name: 'Puntone', at: [42.8893, 10.7850], widgets: [
            wg(1111129),
            aromeHd(1111129)
        ]
    },
    {
        id: 'PuntaAla', name: 'Punta Ala', at: [42.8110, 10.7610], widgets: [
            wg(49012),
            aromeHd(49012)
        ]
    },
    {
        id: 'Castiglione', name: 'Castiglione della Pescaia', at: [42.7610, 10.8730], widgets: [
            { label: 'WG', spot: 719383, model: 100, uid: 'wg_fwdg_719383_100_1740142339475' },
            aromeHd(719383)
        ]
    }
];
