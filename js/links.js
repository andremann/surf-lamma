// Live links, listed north to south. They make up the Live menu.
// `spot` is an id from spots.js: the link then appears in that spot's panel.
// `at` is the position on the map page, approximate, for links without a `spot`.
// Links with the same position share a pin.
// `windguru` is the number of the Windguru spot for that place, if there is one;
// without it the map page shows the nearest Windguru forecast, with `false` none.
// Windguru allows 20 different forecasts per domain, see spots.js.
// `windy` is the address for the Windy forecast, where no kite spot of Windy's is
// near; without it the link opens the nearest one, see windyUrl below.
// `has` says what a live page offers: 'webcam', 'station' (wind readings), or both.
const LIVE_LINKS = [
    { name: 'Tirrenia', has: ['webcam'], at: [43.6275, 10.2895], windguru: 48997, url: 'https://www.skylinewebcams.com/it/webcam/italia/toscana/pisa/spiaggia-tirrenia.html' },
    { name: 'Calambrone', has: ['station', 'webcam'], at: [43.5947, 10.2974], windguru: 48998, url: 'https://www.citysurf.it/it/meteo/centralina-meteo-calambrone/' },
    { name: 'Livorno porto', has: ['station', 'webcam'], spot: '3P', url: 'https://www.livornometeo.it' },
    { name: 'Tre ponti', has: ['station'], spot: '3P', url: 'https://app.weathercloud.net/d3336517576#wind' },
    { name: 'Antignano moletto', has: ['webcam'], spot: 'Antignano', url: 'https://www.ilmolettodiantignano.it/webcam' },
    { name: 'Antignano CVA', has: ['webcam'], spot: 'Antignano', url: 'https://rtsp.me/embed/NtednNTh/' },
    // { name: 'CV Antignano', has: ['webcam'], url: 'https://www.cvantignano.it/web/webcam-antignano-livorno.html' },
    { name: 'Hotel Rex', has: ['webcam'], spot: 'Antignano', url: 'https://webcamlivornomare.it' },
    { name: 'Calignaia', has: ['station', 'webcam'], at: [43.4651, 10.3483], windy: 'https://www.windy.com/43.475/10.352/wind?arome,43.405,10.352,11,p:kitespots', windguru: false, url: 'https://stazioni4.soluzionimeteo.it/livorno/indexDesktop.php' },
    { name: 'Quercianella', has: ['webcam'], spot: 'Quercianella', url: 'https://www.bagnipaolieri.it/web/webcam.html' },
    { name: 'Chioma', has: ['webcam'], at: [43.4482, 10.3789], windy: 'https://www.windy.com/43.447/10.384/wind?arome,43.377,10.384,11,p:kitespots', windguru: false, url: 'https://www.porticciolodelchioma.com/web/webcam/' },
    { name: 'Quercetano', has: ['webcam'], at: [43.4076, 10.4053], windguru: 1240006, url: 'https://www.skylinewebcams.com/en/webcam/italia/toscana/livorno/castiglioncello-livorno.html' },
    { name: 'Rosignano', has: ['station', 'webcam'], at: [43.3964, 10.4255], windguru: 1240006, url: 'https://www.rosignanometeo.it' },
    { name: 'Lillatro', has: ['webcam'], spot: 'Lillatro', url: 'https://www.skylinewebcams.com/it/webcam/italia/toscana/livorno/rosignano-solvay.html' },
    { name: 'Gorette', has: ['station', 'webcam'], at: [43.3126, 10.4824], windguru: 663074, url: 'https://spot1.it/stazione-meteo-cecina-mare/' },
    { name: 'Donoratico', has: ['webcam'], spot: 'Donoratico', url: 'https://www.hoteliginepri.it/webcam' },
    { name: 'Donoratico 2', has: ['webcam'], spot: 'Donoratico', url: 'http://87.27.125.200:8080/video/mjpeg/stream2' },
    { name: 'San Vincenzo', has: ['webcam'], spot: 'Sanvi', url: 'https://www.whatsupcams.com/it/webcams/italia/toscana/san-vincenzo-it/bagno-venere-talani-livecam-san-vincenzo-livorno/' },
    { name: 'Baratti', has: ['webcam'], spot: 'Baratti', url: 'https://www.technostorm.it/webcambaratti/' },
    { name: 'Salivoli 1', has: ['station', 'webcam'], at: [42.9314, 10.5068], windy: 'https://www.windy.com/42.937/10.506/wind?arome,42.867,10.506,11,p:kitespots', windguru: 1300433, url: 'https://oltreleali.org/meteo-salivoli/' },
    { name: 'Salivoli 2', has: ['station'], at: [42.9314, 10.5068], url: 'http://tricse.altervista.org/template/indexDesktop.php' },
    { name: 'Carbonifera', has: ['webcam'], spot: 'Carbonifera', url: 'https://www.pappasole.it/en/webcam-weather/' },
    { name: 'Follonica', has: ['station'], spot: 'Carbonifera', url: 'https://gvlnifollonica.it/index.php?option=com_content&view=article&id=97&Itemid=72&lang=en&eprivacy=1' },
    { name: 'Puntone', has: ['station', 'webcam'], spot: 'Puntone', url: 'https://www.marinadiscarlino.com/it/marina/meteo-e-webcam/' },
    { name: 'Punta ala', has: ['station', 'webcam'], spot: 'PuntaAla', url: 'https://www.marinadipuntala.com/meteo-e-webcam/' },
    { name: 'Castiglione', has: ['webcam'], spot: 'Castiglione', url: 'https://www.rivadelsole.it/it/webcam/webcam-spiaggia-villaggio.html' },
    { name: 'Castiglione porto', has: ['webcam'], spot: 'Castiglione', url: 'https://www.ivoplay.it/webcam/porto-castiglione-della-pescaia/' },
    { name: 'Marina di Grosseto', has: ['webcam'], at: [42.7357, 10.9538], windguru: 658834, url: 'https://www.kitesangelsbeach.it/it/live-on-beach/#top' }
];

// Windy's own kite spots along this coast, north to south
const WINDY_SPOTS = [
    { name: 'Marina di Pisa', at: [43.657, 10.280] },
    { name: 'Tirrenia', at: [43.629, 10.287] },
    { name: 'Calambrone', at: [43.584, 10.295] },
    { name: 'Tre Ponti', at: [43.540, 10.299] },
    { name: 'Lillatro', at: [43.379, 10.433] },
    { name: 'Vada', at: [43.339, 10.455] },
    { name: 'Le Gorette', at: [43.328, 10.455] },
    { name: 'Jolly Beach', at: [43.245, 10.522] },
    { name: 'Marina di Donoratico', at: [43.181, 10.536] },
    { name: 'San Vincenzo', at: [43.088, 10.536] },
    { name: 'La Torraccia', at: [43.023, 10.522] },
    { name: 'Baratti', at: [42.997, 10.514] },
    { name: 'Perelli', at: [42.953, 10.593] },
    { name: 'Follonica', at: [42.922, 10.750] },
    { name: 'Puntone di Scarlino', at: [42.890, 10.785] },
    { name: 'Punta Ala', at: [42.811, 10.761] },
    { name: 'Castiglione', at: [42.761, 10.873] },
    { name: 'Kite Beach Fiumara', at: [42.730, 10.963] },
    { name: 'Marina di Grosseto', at: [42.711, 10.983] }
];

// What else is different on each coast. The other one is in genova.js.
const COAST = {
    id: 'livorno',
    home: '3P', // the spot the home button of the map goes to
    logo: { file: './crew.svg', name: '3 Bridges Crew' }, // next to it on the map
    land: [10, 130], // wind from the land, in degrees: right for a coast facing west to south-west
    order: at => at[0] - at[1] / 2, // down the coast, which runs south-east: by latitude alone Salivoli would come after Perelli and Carbonifera
    // The cell of the grid of the ECMWF runs, of a quarter of a degree, on the side of the sea
    cell: at => [Math.round(at[0] * 4) / 4, Math.floor(at[1] * 4) / 4],
    // Where the wind on the map is asked for, see wind.js: a point about every 16 km
    grid: { south: 42.3, north: 44.1, west: 9.3, east: 11.7, rows: 13, cols: 13 },
    // The known surf spots: only these have alerts for surf
    surf: ['Marina-di-Pisa', 'Tirrenia', '3P', 'Antignano', 'Maroccone', 'Quercianella', 'Quercetano', 'Rosignano', 'Lillatro', 'Sanvi', 'Baratti'],
    // Places without alerts for wind: never, or not on a day when the place given here
    // has one. Those for surf depend only on the list above.
    skip: { Calignaia: 'always', Quercetano: 'always', Maroccone: '3P', Chioma: 'Quercianella' }
};
