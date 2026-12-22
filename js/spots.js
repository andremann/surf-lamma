// Windguru spot forecasts, listed north to south.
// To add a spot, add an entry here: the page builds its panel automatically.
// `spot`, `model` and `uid` come from the embed code Windguru gives you
// (the s=, m= and uid= values). Anything in `options` overrides the defaults.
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

const SPOTS = [
    {
        id: '3P', name: 'Tre ponti', widgets: [
            { spot: 48999, model: 100, uid: 'wg_fwdg_48999_100_1670408121149', options: { fhours: 336 } },
            {
                spot: 48999, model: 52, uid: 'wg_fwdg_48999_52_1740142617593', options: {
                    idbs: null, // null = leave the parameter out
                    ts: null,
                    p: 'WINDSPD,GUST,MWINDSPD,SMER,HTSGW,PERPW,DIRPW,SWELL1,SWPER1,SWDIR1,SWELL2,SWPER2,SWDIR2,TMP,WCHILL,CDC,TCDC,APCP1s,RATING'
                }
            }
        ]
    },
    { id: 'Quercianella', name: 'Quercianella', widgets: [{ spot: 49000, model: 100, uid: 'wg_fwdg_49000_100_1694415054160', options: { fhours: 336 } }] },
    { id: 'Vada', name: 'Vada', widgets: [{ spot: 49002, model: 100, uid: 'wg_fwdg_49002_100_1741093526118' }] },
    { id: 'Donoratico', name: 'Marina di Donoratico', widgets: [{ spot: 49005, model: 100, uid: 'wg_fwdg_49005_100_1694415252564' }] },
    { id: 'Sanvi', name: 'San Vincenzo', widgets: [{ spot: 49006, model: 100, uid: 'wg_fwdg_49006_100_1740141738824' }] },
    { id: 'Baratti', name: 'Baratti', widgets: [{ spot: 49008, model: 100, uid: 'wg_fwdg_49008_100_1740901537473' }] },
    { id: 'Perelli', name: 'Perelli', widgets: [{ spot: 49009, model: 100, uid: 'wg_fwdg_49009_100_1740142045133' }] },
    { id: 'PuntaAla', name: 'Punta Ala', widgets: [{ spot: 49012, model: 3, uid: 'wg_fwdg_49012_3_1775469658383' }] },
    { id: 'Castiglione', name: 'Castiglione della Pescaia', widgets: [{ spot: 719383, model: 100, uid: 'wg_fwdg_719383_100_1740142339475' }] }
];
