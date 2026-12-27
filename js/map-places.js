// The places on the map: the spots, plus the live links that do not belong to one.
// Used by the maps and by tools/alerts.js.
const PLACES = SPOTS.map(spot => ({
    id: spot.id,
    name: spot.name,
    at: spot.at,
    windy: spot.windy,
    live: LIVE_LINKS.filter(link => link.spot === spot.id)
}));

LIVE_LINKS.filter(link => link.at).forEach(link => {
    const same = PLACES.find(place => String(place.at) === String(link.at));
    if (same) same.live.push(link);
    else PLACES.push({ id: link.name.replace(/\W+/g, '-'), name: link.name.replace(/ \d+$/, ''), at: link.at, windy: link.windy, live: [link] });
});

PLACES.forEach(place => {
    place.windy = windyUrl(place);
    place.has = ['station', 'webcam'].filter(kind => place.live.some(link => link.has.includes(kind)));
});
// Windguru spots to pick from: those in spots.js, and live links with their own number
const FORECASTS = SPOTS.map(spot => ({ name: spot.name, at: spot.forecastAt || spot.at, spot: spot, widgets: spot.widgets }))
    .concat(LIVE_LINKS.filter(link => link.windguru).map(link => ({
        name: link.name, at: link.at, widgets: [wg(link.windguru)]
    })));

// Every place gets the Windguru forecasts of its own spot, or of the nearest
// one, unless its link says not to
PLACES.forEach(place => {
    place.widgets = [];
    if (place.live.some(link => link.windguru === false)) return;
    const own = FORECASTS.find(forecast => forecast.spot && forecast.spot.id === place.id);
    const forecast = own || FORECASTS.slice().sort((a, b) => distance(a.at, place.at) - distance(b.at, place.at))[0];
    place.widgets = forecast.widgets;
    const km = Math.round(distance(forecast.at, place.at));
    if (own) place.note = own.spot.note;
    else if (km >= 1) place.note = 'This Windguru forecast is for ' + forecast.name + ', about ' + km + ' km away.';
});
PLACES.sort((a, b) => COAST.order(b.at) - COAST.order(a.at));
