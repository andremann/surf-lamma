// Live and Windy links, listed north to south. Live links make up the Live menu.
// `spot` is an id from spots.js: the link then appears in that spot's panel.
// `at` is the position on the map page, approximate, for links without a `spot`.
// Links with the same position share a pin.
// `windguru` is the number of the Windguru spot for that place, if there is one;
// without it the map page shows the nearest Windguru forecast, with `false` none.
// `arome: false` leaves out the AROME-HD forecast: Windguru allows 20 different
// forecasts per domain.
// `has` says what a live page offers: 'webcam', 'station' (wind readings), or both.
const LIVE_LINKS = [
    { name: 'Tirrenia', has: ['webcam'], at: [43.6275, 10.2895], windguru: 48997, arome: false, url: 'https://www.skylinewebcams.com/it/webcam/italia/toscana/pisa/spiaggia-tirrenia.html' },
    { name: 'Calambrone', has: ['station', 'webcam'], at: [43.5947, 10.2974], windguru: 48998, url: 'https://www.citysurf.it/it/meteo/centralina-meteo-calambrone/' },
    { name: 'Livorno', has: ['station', 'webcam'], spot: '3P', url: 'https://www.livornometeo.it' },
    { name: 'Tre ponti', has: ['station'], spot: '3P', url: 'https://app.weathercloud.net/d3336517576#wind' },
    { name: 'Antignano', has: ['webcam'], at: [43.4964, 10.3227], windguru: false, url: 'https://rtsp.me/embed/NtednNTh/' },
    // { name: 'CV Antignano', has: ['webcam'], url: 'https://www.cvantignano.it/web/webcam-antignano-livorno.html' },
    { name: 'Hotel Rex', has: ['webcam'], at: [43.4885, 10.3292], windguru: false, url: 'https://webcamlivornomare.it' },
    { name: 'Calignaia', has: ['station', 'webcam'], at: [43.4651, 10.3483], windguru: false, url: 'https://stazioni4.soluzionimeteo.it/livorno/indexDesktop.php' },
    { name: 'Quercianella', has: ['webcam'], spot: 'Quercianella', url: 'https://www.bagnipaolieri.it/web/webcam.html' },
    { name: 'Chioma', has: ['webcam'], at: [43.4482, 10.3789], windguru: false, url: 'https://www.porticciolodelchioma.com/web/webcam/' },
    { name: 'Quercetano', has: ['webcam'], at: [43.4076, 10.4053], windguru: 1240006, arome: false, url: 'https://www.skylinewebcams.com/en/webcam/italia/toscana/livorno/castiglioncello-livorno.html' },
    { name: 'Rosignano', has: ['station', 'webcam'], at: [43.3964, 10.4255], windguru: false, url: 'https://www.rosignanometeo.it' },
    { name: 'Lillatro', has: ['webcam'], spot: 'Lillatro', url: 'https://www.skylinewebcams.com/it/webcam/italia/toscana/livorno/rosignano-solvay.html' },
    { name: 'Gorette Spot1', has: ['station', 'webcam'], at: [43.3126, 10.4824], windguru: 663074, arome: false, url: 'https://spot1.it/stazione-meteo-cecina-mare/' },
    { name: 'Donoratico', has: ['webcam'], spot: 'Donoratico', url: 'https://www.hoteliginepri.it/webcam' },
    { name: 'Donoratico 2', has: ['webcam'], spot: 'Donoratico', url: 'http://87.27.125.200:8080/video/mjpeg/stream2' },
    { name: 'San Vincenzo', has: ['webcam'], spot: 'Sanvi', url: 'https://www.whatsupcams.com/it/webcams/italia/toscana/san-vincenzo-it/bagno-venere-talani-livecam-san-vincenzo-livorno/' },
    { name: 'Baratti', has: ['webcam'], spot: 'Baratti', url: 'https://www.technostorm.it/webcambaratti/' },
    { name: 'Salivoli 1', has: ['station', 'webcam'], at: [42.9374, 10.5058], windguru: 1300433, arome: false, url: 'https://oltreleali.org/meteo-salivoli/' },
    { name: 'Salivoli 2', has: ['station'], at: [42.9374, 10.5058], url: 'http://tricse.altervista.org/template/indexDesktop.php' },
    { name: 'Carbonifera', has: ['webcam'], spot: 'Carbonifera', url: 'https://www.pappasole.it/en/webcam-weather/' },
    { name: 'Follonica', has: ['station'], spot: 'Carbonifera', url: 'https://gvlnifollonica.it/index.php?option=com_content&view=article&id=97&Itemid=72&lang=en&eprivacy=1' },
    { name: 'Punta ala', has: ['station', 'webcam'], spot: 'PuntaAla', url: 'https://www.marinadipuntala.com/meteo-e-webcam/' },
    { name: 'Castiglione', has: ['webcam'], spot: 'Castiglione', url: 'https://www.rivadelsole.it/it/webcam/webcam-spiaggia-villaggio.html' },
    { name: 'Castiglione porto', has: ['webcam'], spot: 'Castiglione', url: 'https://www.ivoplay.it/webcam/porto-castiglione-della-pescaia/' },
    { name: 'Marina di Grosseto', has: ['webcam'], at: [42.7357, 10.9538], windguru: 658834, arome: false, url: 'https://www.kitesangelsbeach.it/it/live-on-beach/#top' }
];

const WINDY_LINKS = [
    { name: 'Tre ponti', spot: '3P', url: 'https://www.windy.com/43.511/10.318/arome/wind?arome,gust,43.485,10.368,11,p:kitespots' },
    { name: 'Quercianella', spot: 'Quercianella', url: 'https://www.windy.com/43.460/10.370/arome/wind?arome,gust,43.384,10.369,11,p:kitespots' },
    { name: 'Lillatro', spot: 'Lillatro', url: 'https://www.windy.com/43.379/10.433/arome/wind?arome,gust,43.225,10.434,10,p:kitespots' },
    { name: 'Vada', spot: 'Vada', url: 'https://www.windy.com/43.339/10.455/arome/wind?arome,gust,43.186,10.454,10,p:kitespots' },
    { name: 'Donoratico', spot: 'Donoratico', url: 'https://www.windy.com/43.181/10.536/arome/wind?arome,gust,43.028,10.535,10,p:kitespots' },
    { name: 'San Vincenzo', spot: 'Sanvi', url: 'https://www.windy.com/43.095/10.542/arome/wind?arome,gust,42.770,10.845,9,p:kitespots' },
    { name: 'Baratti', spot: 'Baratti', url: 'https://www.windy.com/43.001/10.501/arome/wind?arome,gust,42.770,10.845,9,p:kitespots' },
    { name: 'Perelli', spot: 'Perelli', url: 'https://www.windy.com/42.953/10.593/arome/wind?arome,gust,42.840,10.605,11,p:kitespots' },
    { name: 'Carbonifera', spot: 'Carbonifera', url: 'https://www.windy.com/42.953/10.683/arome/wind?arome,gust,42.876,10.683,11,p:kitespots' },
    { name: 'Puntone', spot: 'Puntone', url: 'https://www.windy.com/42.890/10.785/arome/wind?arome,gust,42.796,10.710,11,p:kitespots' },
    { name: 'Punta ala', spot: 'PuntaAla', url: 'https://www.windy.com/42.811/10.761/arome/wind?arome,gust,42.734,10.761,11,p:kitespots' },
    { name: 'Castiglione', spot: 'Castiglione', url: 'https://www.windy.com/42.761/10.873/arome/wind?arome,gust,42.788,10.711,11,p:kitespots' }
];
