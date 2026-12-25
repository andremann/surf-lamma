// The coast around Genova, for genova.html: what spots.js and links.js are for
// Livorno, where every field is explained. The two pages do not link to each other.
// There are no Windguru forecasts here: the limit of 20 is for the whole site.
const SPOTS = [
    { id: 'Voltri', name: 'Voltri', at: [44.4265, 8.7510], windy: 'https://www.windy.com/44.426/8.751/wind?arome,44.356,8.751,11,p:kitespots', widgets: [] },
    { id: 'Varazze', name: 'Varazze', at: [44.3579, 8.5768], windy: 'https://www.windy.com/44.358/8.577/wind?arome,44.288,8.577,11,p:kitespots', widgets: [] }
];

// East to west
const LIVE_LINKS = [
    { name: 'Levanto', has: ['webcam'], at: [44.1697, 9.6071], windy: 'https://www.windy.com/44.170/9.607/wind?arome,44.100,9.607,11,p:kitespots', windguru: false, url: 'https://levanto.panomax.com' },
    { name: 'Recco', has: ['webcam'], at: [44.3599, 9.1412], windy: 'https://www.windy.com/44.360/9.141/wind?arome,44.290,9.141,11,p:kitespots', windguru: false, url: 'https://www.skylinewebcams.com/it/webcam/italia/liguria/genova/spiaggia-di-recco.html' },
    { name: 'Bogliasco', has: ['webcam'], at: [44.3772, 9.0684], windy: 'https://www.windy.com/44.377/9.068/wind?arome,44.307,9.068,11,p:kitespots', windguru: false, url: 'https://www.skylinewebcams.com/it/webcam/italia/liguria/genova/borgo-bogliasco.html' },
    { name: 'Voltri 1', has: ['webcam'], spot: 'Voltri', url: 'https://www.skylinewebcams.com/it/webcam/italia/liguria/genova/voltri-genova.html' },
    { name: 'Voltri 2', has: ['webcam'], spot: 'Voltri', url: 'https://www.skylinewebcams.com/it/webcam/italia/liguria/genova/genova-voltri.html' },
    { name: 'Arenzano', has: ['webcam'], at: [44.4035, 8.6868], windy: 'https://www.windy.com/44.404/8.687/wind?arome,44.334,8.687,11,p:kitespots', windguru: false, url: 'https://arenzano.panomax.com' },
    { name: 'Varazze', has: ['webcam'], spot: 'Varazze', url: 'https://varazze.panomax.com' },
    { name: 'Celle Ligure', has: ['webcam'], at: [44.3375, 8.5427], windy: 'https://www.windy.com/44.337/8.543/wind?arome,44.267,8.543,11,p:kitespots', windguru: false, url: 'https://www.ti-at.it/upload/panoramica000M.jpg' },
    { name: 'Albissola', has: ['webcam'], at: [44.3267, 8.5032], windy: 'https://www.windy.com/44.327/8.503/wind?arome,44.257,8.503,11,p:kitespots', windguru: false, url: 'https://vedetta.org/webcam/italia/liguria/savona/albissola-marina/' }
];

const WINDY_SPOTS = []; // so everything with an `at` needs its own `windy`

const COAST = {
    id: 'genova',
    home: 'Varazze',
    land: [290, 40], // the coast faces south to south-east
    order: at => at[1], // from east to west
    cell: at => [Math.floor(at[0] * 4) / 4, Math.round(at[1] * 4) / 4],
    grid: { south: 43.7, north: 44.8, west: 7.9, east: 10.1, rows: 9, cols: 13 },
    surf: ['Levanto', 'Recco', 'Bogliasco', 'Voltri', 'Arenzano', 'Varazze', 'Celle-Ligure', 'Albissola'],
    skip: {}
};
