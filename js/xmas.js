// Christmas decorations, from 21 December to 6 January included, Italian time:
// snow in the header, lights under it and a hat on the logo. See css/xmas.css.
function isXmas(date) {
    const day = date.toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).slice(5, 10); // MM-DD
    return day >= '12-21' || day <= '01-06';
}

if (isXmas(new Date())) {
    document.documentElement.classList.add('xmas');
    const add = (parent, name) => {
        const element = parent.appendChild(document.createElement('div'));
        element.className = name;
        element.setAttribute('aria-hidden', 'true');
        return element;
    };
    // Outside #site-menu, which Vue draws again
    const header = document.querySelector('.navbar');
    const snow = add(header, 'xmas-snow');
    const flakes = Math.min(45, Math.round(window.innerWidth / 22));
    for (let i = 0; i < flakes; i++) {
        const flake = add(snow, 'xmas-flake');
        const size = 2 + Math.random() * 3;
        const seconds = 6 + Math.random() * 7;
        flake.style.cssText = 'left:' + Math.random() * 100 + '%;top:' + Math.random() * 100 + '%;width:' + size + 'px;height:' + size + 'px;opacity:' + (.35 + Math.random() * .5)
            + ';animation-duration:' + seconds + 's;animation-delay:-' + Math.random() * seconds + 's';
    }
    add(header, 'xmas-lights');
}
