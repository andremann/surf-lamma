// Used for the places of any coast

// Approximate, in km: enough to compare places along this coast
function distance(a, b) {
    return 111 * Math.hypot(a[0] - b[0], (a[1] - b[1]) * .73);
}

// The Windy forecast for a place: its own address if it has one, otherwise
// AROME winds at the nearest kite spot, with the map centred on the place
function windyUrl(place) {
    if (place.windy) return place.windy;
    const spot = WINDY_SPOTS.slice().sort((a, b) => distance(a.at, place.at) - distance(b.at, place.at))[0];
    const format = position => position.map(degrees => degrees.toFixed(3));
    return 'https://www.windy.com/' + format(spot.at).join('/') + '/wind?arome,' + format(place.at).join(',') + ',11,p:kitespots';
}
