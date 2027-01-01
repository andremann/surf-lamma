// What domani.html and oggi.html show: the same page, for tomorrow and for today. See domani.js.
const DAY_PAGE = `
<main id="domani" v-bind:class="[mood, light, {over: status === 'over'}]">
    <header v-bind:class="{playing: flies && playing}" v-on:pointerdown="press" v-on:contextmenu="$event.pointerType !== 'mouse' && playing && $event.preventDefault()">
        <!-- Sky, sea and wing foiler, drawn after the forecast -->
        <svg class="scene" viewBox="0 0 1200 700" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
            <!-- From above: the middle of its front is at 0,0 and the strut goes down -->
            <defs><g id="wing">
                <path class="wing" d="M0,8 C66,8 116,48 119,102 Q60,84 0,118 Q-60,84 -119,102 C-116,48 -66,8 0,8 Z" />
                <path class="panel" d="M72,24 C100,42 117,70 119,102 Q95,95 72,96 Z M-72,24 C-100,42 -117,70 -119,102 Q-95,95 -72,96 Z" />
                <path class="tubes" d="M-121,106 C-138,42 -76,0 0,0 C76,0 138,42 121,106 C112,58 66,22 9,21 L6,118 Q0,128 -6,118 L-9,21 C-66,22 -112,58 -121,106 Z" />
            </g>
            <!-- Under water, but for the top of the mast, until he jumps: the front wing, the small one at the back and what joins them -->
            <g id="foil">
                <path class="foil" d="M-10,-60 V56" />
                <path class="fuselage" d="M-62,57 H38" />
                <path class="blade" d="M-2,60 Q22,44 66,54 Q74,58 64,62 Q30,68 -2,60 Z M-82,59 Q-66,49 -46,55 Q-42,58 -47,61 Q-64,65 -82,59 Z" />
            </g>
            <g id="board">
                <use href="#foil" />
                <path class="board" d="M-84,-66 Q-88,-82 -66,-82 L74,-86 Q104,-88 96,-78 Q70,-60 -62,-58 Q-80,-58 -84,-66 Z" />
            </g>
            </defs>
            <g v-if="light === 'night' && (mood === 'sunny' || mood === 'mixed')" class="stars"><circle v-for="n in 40" v-bind:key="n" v-bind:cx="n * 487 % 1200" v-bind:cy="n * 193 % 430 + 10" v-bind:r="1.5 + n % 3" v-bind:style="{animationDelay: -n * .7 + 's'}" /></g>
            <g v-if="mood !== 'rain' && light !== 'night'" class="sun" v-bind:style="sunLevel">
                <g class="rays"><path v-for="n in 12" v-bind:key="n" d="M-9,-125 L9,-125 L0,-190 Z" v-bind:transform="'rotate(' + n * 30 + ')'" /></g>
                <circle r="100" />
            </g>
            <g v-if="mood !== 'sunny'" class="clouds">
                <path v-for="(cloud, i) in clouds" v-bind:key="i" v-bind:transform="cloud" d="M0,0 a45,45 0 0 1 12,-88 a70,70 0 0 1 130,-22 a55,55 0 0 1 78,42 a35,35 0 0 1 0,68 Z" />
            </g>
            <g v-if="mood === 'rain'" class="drops"><path v-for="n in 26" v-bind:key="n" v-bind:d="'M' + (n * 157 % 1200) + ',' + (n * 71 % 300 + 100) + ' l-8,30'" v-bind:style="{animationDelay: -n * .13 + 's'}" /></g>
            <g class="gusts" v-bind:class="{left: toLeft}"><path v-for="n in streaks" v-bind:key="n" v-bind:d="'M0,' + (150 + n * 83 % 330) + ' h' + (90 + n * 47 % 160)" v-bind:style="{animationDuration: streakTime + 's', animationDelay: -n * .37 * streakTime + 's'}" /></g>
            <path class="wave back" v-bind:d="wave(505, .7)" />
            <!-- Not behind someone on a wave: the foam would hide the board -->
            <rolling-waves v-if="rolling && !surf" v-bind:size="rolling * .7" v-bind:left="toLeft" level="505" v-bind:starts="verdict.go ? [0, .55] : [0, .35, .7]"></rolling-waves>
            <!-- With good waves too, surfing one with the wing left to flap in a hand.
                 Without wind, now sitting on the board and now paddling home. With too much, holding on to it
                 while the wing rolls away.
                 Turned the other way if the wind comes from the right -->
            <g class="rider" v-bind:class="{storm: verdict.storm, surf: surf, breaking: rolling}"><g v-bind:transform="toLeft ? 'translate(960 545) scale(-.76 .76)' : 'translate(900 545) scale(.76)'">
                <g v-if="surf" class="breaker">
                    <!-- High waves break, with white water behind him. The others are only steep. -->
                    <template v-if="rolling">
                    <path d="M-460,90 Q-290,50 -225,-80 Q-190,-170 -105,-172 Q-62,-170 -52,-128 Q-88,-146 -108,-108 Q-128,-10 40,24 Q200,50 420,70 V220 H-460 Z" />
                    <path class="foam" d="M-250,-38 Q-196,-172 -105,-172 Q-62,-170 -52,-128" />
                    <g class="white"><circle v-for="([x, y, r], i) in [[-62, -124, 15], [-84, -104, 17], [-74, -78, 18], [-104, -66, 20], [-92, -38, 22], [-126, -30, 22], [-150, 2, 26], [-108, 2, 26], [-184, 28, 22], [-66, 18, 20]]" v-bind:key="i" v-bind:cx="x" v-bind:cy="y" v-bind:r="r" v-bind:style="{animationDelay: -i * .23 + 's'}" /></g>
                    <circle v-for="(drop, i) in [[-34, -146, 7], [-60, -192, 6], [-22, -112, 5], [-120, -198, 5]]" v-bind:key="i" class="foam" v-bind:cx="drop[0]" v-bind:cy="drop[1]" v-bind:r="drop[2]" />
                    </template>
                    <path v-else d="M-520,90 Q-370,66 -285,-30 Q-215,-112 -150,-104 Q-100,-98 -50,-50 Q10,4 130,32 Q260,56 420,70 V220 H-520 Z" />
                </g>
                <!-- Nobody until the forecast tells who is there -->
                <g v-if="status === 'ready'" class="bob">
                <wave-surfer v-if="surf && best.surf"></wave-surfer>
                <self-rider v-else-if="surf" key="surf" surf></self-rider>
                <!-- He jumps by himself, until someone presses: see foil-rider.js -->
                <foil-rider v-else-if="flies && playing" ref="ride" v-bind:from="from" v-on:close="playing = false"></foil-rider>
                <template v-else-if="verdict.go">
                <path class="splash" d="M-44,14 L-78,-22 M-20,4 L-34,-52 M6,2 L8,-64 M32,4 L52,-46 M56,14 L92,-16" />
                <g ref="jump" class="jump"><self-rider key="fly"></self-rider></g>
                </template>
                <g v-else-if="verdict.storm" transform="translate(0 -42)">
                    <g transform="rotate(-10)">
                        <path class="board" d="M-84,4 Q-88,-10 -66,-10 L74,-12 Q104,-14 96,-4 Q70,14 -62,14 Q-80,14 -84,4 Z" />
                        <path class="body" d="M-134,10 L-96,-8 L-52,-20" />
                        <!-- He lost the wing and throws himself after it, from the hips, with one hand on the board -->
                        <g transform="translate(-52 -20)"><g class="lunge">
                            <path class="body" d="M0,0 L64,-20" />
                            <circle class="head" cx="72" cy="-52" r="15" />
                            <g transform="translate(64 -20)">
                                <path class="body hold" d="M0,0 L28,26" />
                                <g class="reach">
                                    <path class="body" d="M0,0 L44,-22" />
                                    <g transform="translate(44 -22)"><path class="body grasp" d="M0,0 L28,-38" /></g>
                                </g>
                            </g>
                        </g></g>
                    </g>
                    <use class="away" href="#wing" />
                </g>
                <template v-else-if="!light">
                <!-- He drags it with his feet when he paddles -->
                <use href="#wing" transform="translate(192 -62) scale(.8 .56)" />
                <calm-rider v-on:head="head = $event"></calm-rider>
                </template>
                <!-- When he does not go out, a click on the head tells who it is, and what he thinks of it -->
                <g v-if="who" v-bind:transform="who.at">
                    <g v-if="named" class="name">
                        <text v-bind:transform="'translate(-97 -66)' + (toLeft ? ' scale(-1 1)' : '')" text-anchor="middle">{{ who.name }}</text>
                        <path d="M-98,-50 Q-92,-8 -28,-3 M-44,-17 L-27,-3 L-46,9" />
                    </g>
                    <g v-if="named && who.says" class="says">
                        <path d="M40,-82 C71,-82 89,-74 89,-60 C89,-47 71,-38 43,-38 Q32,-23 14,-18 Q24,-29 24,-40 C2,-42 -9,-49 -9,-60 C-9,-74 9,-82 40,-82 Z" />
                        <text v-bind:transform="'translate(40 -53)' + (toLeft ? ' scale(-1 1)' : '')" text-anchor="middle">{{ who.says }}</text>
                    </g>
                    <circle class="touch" r="32" v-on:click="named = !named" />
                </g>
            </g></g></g>
            <path class="wave middle" v-bind:d="wave(560, 1)" />
            <!-- Not under the white words that are there when he does not go out -->
            <rolling-waves v-if="rolling && verdict.go" v-bind:size="rolling" v-bind:left="toLeft" level="612" v-bind:starts="[.3, .8]"></rolling-waves>
            <path class="wave front" v-bind:d="wave(620, 1.2)" />
        </svg>
        <div class="words">
            <h1>{{ today ? 'E oggi' : 'Ma domani' }}<b>?!</b></h1>
            <p class="day">{{ day }}</p>
            <div role="status">
                <p v-if="status === 'loading'" class="answer">Chiedo al vento…</p>
                <p v-else-if="status === 'error'" class="answer">Il vento non risponde. <button type="button" v-on:click="load()">Riprova</button></p>
                <template v-else>
                    <p class="answer">{{ verdict.title }} <!-- Not a press on the drawing, which starts the ride -->
                        <a v-if="verdict.go" class="spot" v-bind:href="best.link" v-bind:title="best.name + ': webcam, stazioni e previsioni'" v-on:pointerdown.stop><strong>{{ best.name }}</strong><i class="bi bi-chevron-right" aria-hidden="true"></i></a></p>
                    <p class="when"><template v-if="verdict.go"><i class="bi bi-clock-fill" aria-hidden="true"></i> dalle {{ best.from }} alle {{ best.to }}</template><template v-else>{{ verdict.text }}</template></p>
                    <p v-if="light && now" class="now">Adesso <a class="spot" v-bind:href="'./#' + homeId">{{ toPlace(home) }}</a>: {{ now.wind }} nodi da {{ now.windFrom }}<template v-if="now.sea">, onde di {{ now.sea.height }} m</template></p>
                </template>
            </div>
        </div>
    </header>

    <section v-if="status === 'ready'">
        <p v-if="!verdict.go" class="where"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i> <template v-if="!verdict.storm">Il meglio che c'è: </template><a class="spot" v-bind:href="best.link"><strong>{{ best.name }}</strong></a>, dalle {{ best.from }} alle {{ best.to }}<template v-if="verdict.storm && others.length">. Meglio
            <template v-for="(other, i) in others">{{ i ? ' o ' : '' }}<a class="spot" v-bind:href="other.link" v-bind:key="other.id"><strong>{{ other.name }}</strong></a></template>, dove è meno forte</template></p>
        <div class="cards">
            <article class="wind">
                <h2><i class="bi bi-wind" aria-hidden="true"></i> Vento</h2>
                <p class="big">{{ best.winds }} <small>nodi</small></p>
                <p><i class="bi bi-arrow-down turn" aria-hidden="true" v-bind:style="{transform: 'rotate(' + best.degrees + 'deg)'}"></i> <strong>{{ best.windName }}</strong> da {{ best.windFrom }}</p>
                <p>raffiche {{ best.blows }} nodi</p>
            </article>
            <article class="sea">
                <h2><i class="bi bi-water" aria-hidden="true"></i> Mare</h2>
                <template v-if="best.sea">
                    <p class="big">{{ best.sea.height }} <small>m</small></p>
                    <p><strong>{{ best.sea.name }}</strong></p>
                    <p>un'onda ogni {{ best.sea.period }} secondi</p>
                </template>
                <p v-else>Onde non disponibili.</p>
            </article>
            <article class="sky">
                <h2><i class="bi" v-bind:class="best.sky.icon" aria-hidden="true"></i> Cielo</h2>
                <p class="big">{{ best.air }}<small>°C</small></p>
                <p><strong>{{ best.sky.name }}</strong></p>
                <p>{{ best.rain ? 'pioggia: ' + best.rain + ' mm' : 'niente pioggia' }}</p>
            </article>
        </div>

        <ul v-if="best.warnings.length" class="warnings">
            <li v-for="warning in best.warnings" v-bind:key="warning"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> {{ warning }}</li>
        </ul>

        <h2>{{ best.surf ? 'Onde ora per ora, in metri' : 'Ora per ora' }}: {{ best.name }}</h2>
        <ol class="hours" tabindex="0" v-bind:aria-label="(best.surf ? 'Onde' : 'Vento') + ' ora per ora ' + toPlace(best.name)">
            <li v-for="hour in best.hours" v-bind:key="hour.label" v-bind:class="{good: hour.inside}">
                <span>{{ hour.label }}</span>
                <i class="bi" v-bind:class="hour.sky.icon" role="img" v-bind:aria-label="hour.sky.name"></i>
                <i v-if="!best.surf" class="bi bi-arrow-down turn" role="img" v-bind:aria-label="'da ' + hour.from" v-bind:style="{transform: 'rotate(' + hour.degrees + 'deg)'}"></i>
                <strong>{{ best.surf ? hour.height.toFixed(1).replace('.', ',') : hour.wind }}</strong>
                <div class="bar"><div v-bind:style="{height: Math.min(100, best.surf ? hour.height * 40 : hour.wind * 3) + '%'}"></div></div>
            </li>
        </ol>

        <template v-if="others.length">
            <h2>{{ verdict.storm ? 'Dove è meno forte' : 'Oppure' }}</h2>
            <ul class="others">
                <li v-for="other in others" v-bind:key="other.id"><a v-bind:href="other.link"><strong>{{ other.name }}</strong>
                    <span><i class="bi bi-clock" aria-hidden="true"></i> {{ other.from }}–{{ other.to }}</span>
                    <span><i class="bi bi-arrow-down turn" aria-hidden="true" v-bind:style="{transform: 'rotate(' + other.degrees + 'deg)'}"></i> {{ other.winds }} nodi</span>
                    <span v-if="other.sea"><i class="bi bi-water" aria-hidden="true"></i> {{ other.sea.height }} m</span></a></li>
            </ul>
        </template>

        <day-links v-bind:today="today"></day-links>
        <footer>
            <p><i class="bi bi-people-fill" aria-hidden="true"></i> <template v-if="best.surf">Vento per la wing non ce n'è, ma le onde sì.</template><template v-else>{{ best.agree === 1 ? '1 modello' : (best.agree || 'Zero') + ' modelli' }} su {{ best.models }} {{ best.agree === 1 ? 'vede' : 'vedono' }} almeno {{ enough }} nodi in quelle ore.</template>
                I numeri sono un mix dei modelli: quelli più dettagliati contano di più. <a v-bind:href="best.link">Guarda la tabella</a>.</p>
            <p>È una previsione: prima di entrare in acqua guarda il mare. Dati di <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>
        </footer>
    </section>
    <section v-else-if="status === 'over'"><day-links v-bind:today="today"></day-links></section>
</main>`;

// Breaking waves with white water, that go with the wind. `starts` tells where each one is
// at first, as a part of its way.
Vue.component('rolling-waves', {
    props: ['size', 'left', 'level', 'starts'],
    template: `
        <g v-bind:transform="left ? 'translate(1200 0) scale(-1 1)' : null">
            <g v-for="start in starts" v-bind:key="start" class="roller" v-bind:style="{'--at': 1800 * start - 300 + 'px', animationDelay: -14 * start + 's'}">
                <g v-bind:transform="'translate(0 ' + level + ') scale(' + size + ')'"><g class="heave">
                    <path class="face" d="M-270,150 Q-115,70 -55,-28 Q-28,-78 28,-74 Q60,-70 58,-40 Q32,-54 24,-24 Q20,50 150,150 Z" />
                    <path class="foam" d="M-46,-40 Q-22,-76 28,-74" />
                    <g class="white">
                        <circle v-for="([x, y, r], i) in foam" v-bind:key="i" v-bind:cx="x" v-bind:cy="y" v-bind:r="r" v-bind:style="{animationDelay: -i * .23 + 's'}" />
                    </g>
                </g></g>
            </g>
        </g>`,
    data: () => ({ foam: [[34, -66, 13], [54, -48, 15], [66, -24, 18], [54, 0, 17], [82, 4, 19], [66, 28, 22], [100, 32, 19], [128, 48, 15], [40, 40, 20], [88, -44, 5], [104, -22, 6], [70, -76, 5], [130, 14, 5]] })
});

// At the end of the page: from today to tomorrow and back, and to the map
Vue.component('day-links', {
    props: ['today'],
    template: `
        <p class="back">
            <a v-if="today" href="./domani.html"><i class="bi bi-sunrise-fill" aria-hidden="true"></i> Ma domani?!</a>
            <a v-else href="./oggi.html"><i class="bi bi-sun-fill" aria-hidden="true"></i> Sì, ma oggi?!</a>
            <a href="./"><i class="bi bi-map" aria-hidden="true"></i> Tutti gli spot sulla mappa</a>
        </p>`
});
