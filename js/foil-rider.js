// A surprise in domani.html: who presses on the drawing while he flies, rides. Hold to rise
// on the foil, let go to sink. If the board touches the water he falls. If the foil
// comes out of the water he jumps, and to stay up when he is back it takes a new press.
// Lengths are those of the drawing of the rider, from where he usually is, and the times
// are in seconds.
const RIDE = {
    water: -76, breach: 37, // where the board touches the water, and where the foil comes out
    lift: 230, sink: 170, drag: 1.1, // in the water
    jump: 290, fall: 420, landing: .35, // in the air, and the part of the speed left after it
    pace: 8, // metres a second
    harder: 1500, hardest: 1.8, // it sinks faster and faster: twice after so many metres
    chop: 80, choppy: 600, // the push of the waves, all of it after so many metres
    takeOff: 1.5 // from the water to the usual height, after a fall
};

function newRide() {
    return { height: 0, speed: 0, tilt: 0, lift: false, air: false, over: false, metres: 0, splashes: 0 };
}

// Moves everything on by some time
function rideOn(ride, time) {
    ride.metres += RIDE.pace * time;
    if (ride.air) ride.speed -= RIDE.fall * time;
    else {
        const moment = ride.metres / RIDE.pace;
        const push = RIDE.chop * Math.min(1, ride.metres / RIDE.choppy) * (Math.sin(moment * 2.1) + Math.sin(moment * 3.7)) / 2;
        const sink = RIDE.sink * Math.min(RIDE.hardest, 1 + ride.metres / RIDE.harder);
        ride.speed = (ride.speed + ((ride.lift ? RIDE.lift : -sink) + push) * time) * Math.exp(-RIDE.drag * time);
    }
    ride.height += ride.speed * time;
    if (!ride.air && ride.height >= RIDE.breach) {
        ride.air = true;
        ride.lift = false;
        ride.speed = RIDE.jump + .3 * Math.max(0, ride.speed);
        ride.splashes++;
    } else if (ride.air && ride.height <= RIDE.breach && ride.speed < 0) {
        ride.air = false;
        ride.speed *= RIDE.landing;
        ride.splashes++;
    }
    // The nose goes up and down with him
    const tilt = Math.max(-13, Math.min(10, -ride.speed * .06));
    ride.tilt += (tilt - ride.tilt) * Math.min(1, 9 * time);
    if (ride.height <= RIDE.water) {
        ride.over = true;
        ride.lift = false;
        ride.speed = 0;
        ride.height = RIDE.water;
        ride.splashes++;
    }
}

// How the body gives way, as it is not one piece with the board. `load` goes from 1, all on
// the back foot, to -1, on the front one, and `squat` is how far the hips are down. Both
// follow the board like something on a spring.
const LOAD = { full: 9, early: .1, spring: 90, damp: 11 }; // `full`: the degrees of pitch for all the load on a foot
const SQUAT = { spring: 75, damp: 7.5, most: 34, least: -12 };
const newFlex = () => ({ load: 0, loading: 0, squat: 0, rising: 0, tilt: 0, height: 0, time: 0 });
// One for all the riders, so that he keeps his pose from one to the other
const FLEX = newFlex();

// Moves the body on by some time, for where the board is now. Nose up, with a negative
// tilt, is weight on the back foot. `push` is what the feet do before the board answers.
function flexOn(flex, tilt, height, time, push) {
    if (!time) return;
    const within = (value, most) => Math.max(-most, Math.min(most, value));
    const turning = within((tilt - flex.tilt) / time, 60);
    const climbing = within((height - flex.height) / time, 500);
    const load = within(-(tilt + LOAD.early * turning) / LOAD.full + (push || 0), 1);
    flex.loading += ((load - flex.load) * LOAD.spring - flex.loading * LOAD.damp) * time;
    flex.load += flex.loading * time;
    // The board goes up or down at once, and the hips come after it
    flex.rising += (flex.squat * SQUAT.spring + (climbing - flex.rising) * SQUAT.damp) * time;
    flex.squat = Math.max(SQUAT.least, Math.min(SQUAT.most, flex.squat + (climbing - flex.rising) * time));
    flex.tilt = tilt;
    flex.height = height;
    flex.time += time;
}

const FEET = [[-46, -88], [26, -90]];
const LEG = [38, 46]; // shin and thigh
const turned = ([x, y], degrees) => {
    const [cos, sin] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
    return [x * cos - y * sin, x * sin + y * cos];
};
const plus = (a, b) => [a[0] + b[0], a[1] + b[1]];

// The knee or the elbow between two points, on one side or the other
function joint(from, to, [first, second], side) {
    const [x, y] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(x, y);
    const along = Math.min(first, (long * long + first * first - second * second) / (2 * long));
    const out = side * Math.sqrt(first * first - along * along);
    return [from[0] + (x * along - y * out) / long, from[1] + (y * along + x * out) / long];
}

// Where everything is for a flex, as in FALL below. When he surfs, the front hand holds
// the wing and the other arm is for balance.
function flyPose(flex, surf) {
    const { load, squat, tilt, time } = flex;
    const sway = (seconds, size) => size * Math.sin(time * 2 * Math.PI / seconds);
    let hip = [-12 - 21 * load + sway(4.3, 2.5), -149 + squat + 8 * Math.abs(load) + sway(2.9, 1.5)];
    // Not further than the legs are long
    FEET.concat(FEET).forEach(foot => {
        const far = Math.hypot(hip[0] - foot[0], hip[1] - foot[1]) / (LEG[0] + LEG[1] - 1.5);
        if (far > 1) hip = foot.map((value, i) => value + (hip[i] - value) / far);
    });
    // He stays more upright than the board, and folds when he squats
    const lean = -.6 * tilt - 7 * load + .7 * squat + sway(5.1, 1.5);
    const shoulder = plus(hip, turned([-8, -56], lean));
    const head = plus(shoulder, turned([-3, -32], -.4 * tilt + .5 * squat + 4 * load + sway(3.7, 3)));
    // The wing stays up when the hips go down
    const turn = -.5 * tilt - 4 * load + sway(4.7, 2);
    const held = point => plus(plus(shoulder, [0, -.35 * squat]), turned(point, turn));
    const front = held(surf ? [74, -70] : [76, -67]);
    const back = surf ? plus(shoulder, turned([-62, -4], 16 * load - 1.2 * squat + sway(3.1, 7))) : held([41, -34]);
    return {
        body: [].concat(FEET[0], joint(FEET[0], hip, LEG, -1), hip, joint(FEET[1], hip, LEG, 1), FEET[1], shoulder,
            joint(shoulder, back, surf ? [36, 34] : [30, 26], -1), back, joint(shoulder, front, [54, 56], 1), front, head),
        wing: [...held([118, -104]), 48 + turn, 1.2, 1.2],
        board: [0, 0, 0]
    };
}
const STANDING = flyPose(newFlex());

// How he falls and gets up again: the board stops and he goes over it, comes back to it
// without the wing, climbs on, kneels, lifts the wing and stands up. For some moments,
// in seconds, where everything is while the board is on the water, with the surface at
// about -56:
// - body: the foot, knee and hip, the other knee and foot, the shoulder, the elbow and
//   hand at the back, those at the front, and the head
// - wing: where its front is, how it is turned, and its size across and along
// - board: how far it is moved, and how it is turned
const FALL = [
    Object.assign({ at: 0 }, STANDING),
    { at: .22, body: [-42, -89, -24, -120, 8, -148, 40, -124, 28, -90, 34, -202, 62, -224, 86, -246, 88, -212, 132, -260, 50, -232], wing: [186, -275, 74, 1.2, 1.2], board: [3, 3, 8] },
    { at: .5, body: [18, -136, 40, -154, 72, -154, 62, -124, 36, -112, 116, -146, 136, -134, 158, -120, 144, -142, 170, -134, 138, -128], wing: [250, -222, 66, 1.15, 1.1], board: [-4, 0, 3] },
    { at: .8, body: [74, -112, 92, -92, 118, -74, 108, -76, 84, -92, 148, -34, 166, -16, 182, 2, 172, -26, 192, -10, 164, -14], wing: [252, -172, 34, 1, .85], board: [-8, 0, -4] },
    { at: 1.15, body: [96, -34, 110, -14, 130, 4, 118, 14, 100, 8, 140, 44, 150, 64, 160, 82, 160, 54, 176, 66, 146, 72], wing: [236, -138, 4, .9, .6], board: [-6, 0, 2] },
    { at: 1.7, body: [128, 64, 122, 34, 112, 2, 106, 36, 100, 66, 98, -44, 78, -40, 62, -56, 112, -30, 128, -44, 94, -74], wing: [224, -138, 0, .88, .58], board: [-3, 0, 0] },
    { at: 2.3, body: [58, 62, 52, 34, 40, 0, 34, 36, 28, 66, 28, -58, 4, -68, -12, -84, 42, -66, 52, -84, 26, -90], wing: [214, -138, 0, .88, .58], board: [0, 0, 0] },
    { at: 2.85, body: [-66, -34, -42, -46, -16, -68, -34, -40, -56, -24, 16, -106, 0, -98, -8, -82, 34, -100, 42, -82, 32, -130], wing: [196, -138, 0, .88, .58], board: [0, 3, 2] },
    { at: 3.4, body: [-54, -84, -12, -87, -34, -116, 4, -87, -38, -84, -14, -168, 8, -152, 34, -146, 20, -160, 48, -156, -8, -199], wing: [150, -160, -4, .95, .7], board: [0, 1, -1] },
    { at: 4, body: [-54, -84, -12, -87, -30, -118, 4, -87, -38, -84, -20, -173, 4, -178, 23, -190, 34, -186, 49, -228, -22, -205], wing: [80, -272, 35, 1.15, 1.1], board: [0, 0, 0] },
    { at: 4.6, body: [-54, -84, -20, -89, -26, -122, 20, -124, 26, -90, -28, -178, -4, -198, 13, -222, 26, -190, 46, -257, -31, -210], wing: [84, -298, 43, 1.2, 1.2], board: [0, 0, 1] },
    Object.assign({ at: 5.2 }, STANDING)
];
const FALL_SPLASH = .72; // when he reaches the water
const FALL_LASTS = FALL[FALL.length - 1].at;

// A smooth curve through the moments
function fallPose(time) {
    let i = 0;
    while (i < FALL.length - 2 && FALL[i + 1].at <= time) i++;
    const [a, b] = [FALL[i], FALL[i + 1]];
    const [before, after] = [FALL[i - 1], FALL[i + 2]];
    const long = b.at - a.at;
    const t = Math.max(0, Math.min(1, (time - a.at) / long));
    const curve = part => a[part].map((from, k) => {
        const to = b[part][k];
        // Still at the start and at the end
        const leave = before ? (to - before[part][k]) / (b.at - before.at) : 0;
        const arrive = after ? (after[part][k] - from) / (after.at - a.at) : 0;
        return from + (to - from) * t * t * (3 - 2 * t) + long * (leave * t * (1 - t) * (1 - t) - arrive * t * t * (1 - t));
    });
    return { body: curve('body'), wing: curve('wing'), board: curve('board') };
}

// The lines of the body through its points
function bodyLines(body) {
    const point = i => body[2 * i].toFixed(1) + ',' + body[2 * i + 1].toFixed(1);
    const line = (...points) => 'M' + points.map(point).join(' L');
    // The back is a little round
    const [x, y, toX, toY] = [body[4], body[5], body[10], body[11]];
    const round = ' Q' + ((x + toX) / 2 + (toY - y) * .12).toFixed(1) + ',' + ((y + toY) / 2 - (toX - x) * .12).toFixed(1) + ' ';
    return [line(0, 1, 2, 3, 4), line(2) + round + point(5), line(5, 6, 7), line(5, 8, 9)].join(' ');
}

// How much an animation of the page has turned something and moved it up
function moved(element) {
    const matrix = new DOMMatrix(getComputedStyle(element).transform);
    return { tilt: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, height: -matrix.f };
}

Vue.component('foil-figure', {
    props: ['pose'],
    template: `
        <g>
            <use href="#board" v-bind:transform="'translate(' + pose.board[0].toFixed(1) + ' ' + pose.board[1].toFixed(1) + ') rotate(' + pose.board[2].toFixed(1) + ' 0 -72)'" />
            <use href="#wing" v-bind:transform="'translate(' + pose.wing[0].toFixed(1) + ' ' + pose.wing[1].toFixed(1) + ') rotate(' + pose.wing[2].toFixed(1) + ') scale(' + pose.wing[3].toFixed(3) + ' ' + pose.wing[4].toFixed(3) + ')'" />
            <path class="body" v-bind:d="lines" />
            <circle class="head" v-bind:cx="pose.body[20].toFixed(1)" v-bind:cy="pose.body[21].toFixed(1)" r="15" />
        </g>`,
    computed: { lines() { return bodyLines(this.pose.body); } }
});

// The rider that goes by himself, in the animations of domani.css: here only his body
// answers to them. With `surf`, on a wave with the wing left to flap in a hand.
Vue.component('self-rider', {
    props: { surf: Boolean },
    data() { return { pose: Object.freeze(flyPose(FLEX, this.surf)) }; },
    template: `
        <g v-if="surf">
            <use href="#board" />
            <g v-bind:transform="'translate(' + pose.body[18].toFixed(1) + ' ' + pose.body[19].toFixed(1) + ')'"><g class="luff"><use href="#wing" transform="rotate(-82) scale(.95 1.2)" /></g></g>
            <path class="body" v-bind:d="lines" />
            <circle class="head" v-bind:cx="pose.body[20].toFixed(1)" v-bind:cy="pose.body[21].toFixed(1)" r="15" />
        </g>
        <foil-figure v-else v-bind:pose="pose"></foil-figure>`,
    computed: { lines() { return bodyLines(this.pose.body); } },
    mounted() {
        // Standing for who does not want things to move
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const [bob, jump] = [this.$el.closest('.bob'), this.$el.closest('.jump')];
        let before = null;
        const draw = now => {
            const time = before === null ? 0 : Math.min(.034, (now - before) / 1000);
            before = now;
            const board = moved(bob);
            // The wave has him nose down all the time, and moves him less
            if (this.surf) board.tilt = (board.tilt - 8) * 2.5;
            else {
                const { tilt, height } = moved(jump);
                board.tilt += tilt;
                board.height += height;
            }
            flexOn(FLEX, board.tilt, board.height, time);
            this.pose = Object.freeze(flyPose(FLEX, this.surf));
            this.frame = requestAnimationFrame(draw);
        };
        this.frame = requestAnimationFrame(draw);
    },
    beforeDestroy() { cancelAnimationFrame(this.frame); }
});

// The rider in the drawing, instead of the one that jumps by himself. `from` is the height
// that one had. After a fall he takes off again, and `close` gives way to the other.
Vue.component('foil-rider', {
    props: ['from'],
    data() {
        return {
            ride: Object.assign(newRide(), { height: this.from, air: this.from > RIDE.breach, lift: this.from <= RIDE.breach }),
            leaving: false, // going back to the usual height
            fall: 0, // seconds since he fell
            wet: false, // whether he has reached the water
            pose: Object.freeze(flyPose(FLEX))
        };
    },
    template: `
        <g>
            <path v-if="ride.splashes" v-bind:key="ride.splashes" class="splash once" d="M-44,14 L-78,-22 M-20,4 L-34,-52 M6,2 L8,-64 M32,4 L52,-46 M56,14 L92,-16" />
            <g v-if="wet" transform="translate(142 6)"><path class="splash once" d="M-44,14 L-78,-22 M-20,4 L-34,-52 M6,2 L8,-64 M32,4 L52,-46 M56,14 L92,-16" /></g>
            <g v-bind:transform="'translate(0 ' + (-ride.height).toFixed(1) + ') rotate(' + ride.tilt.toFixed(1) + ')'">
                <foil-figure v-bind:pose="pose"></foil-figure>
            </g>
        </g>`,
    methods: {
        press() {
            if (this.leaving && this.ride.height > RIDE.water / 2) {
                this.leaving = false;
                Object.assign(this.ride, newRide(), { height: this.ride.height, tilt: this.ride.tilt });
            }
            this.ride.lift = !this.leaving && !this.ride.over && !this.ride.air;
        },
        release() { this.ride.lift = false; },
        // The finger was there to scroll the page
        cancel() {
            this.release();
            if (!this.ride.over) this.leave();
        },
        leave() {
            this.leaving = true;
            this.left = { height: this.ride.height, tilt: this.ride.tilt, time: 0 };
        },
        // Up on the foil, or down from a jump, with the nose up on the way up
        goBack(time) {
            const part = Math.min(1, (this.left.time += time) / RIDE.takeOff);
            this.ride.height = this.left.height * (1 - part * part * (3 - 2 * part));
            this.ride.tilt = this.left.tilt * (1 - part) + this.left.height * .1 * Math.sin(Math.PI * part);
            if (part === 1) this.$emit('close');
            return part < 1;
        },
        // The feet go first: to the back to rise, to the front to sink
        move(time) {
            if (this.ride.over) {
                // From the pose he had when he fell
                const part = Math.max(0, 1 - this.fall / FALL[1].at);
                const { body, wing, board } = fallPose(this.fall);
                const last = flyPose(FLEX);
                const from = (now, name) => now.map((value, i) => value + (last[name][i] - STANDING[name][i]) * part);
                this.pose = Object.freeze({ body: from(body, 'body'), wing: from(wing, 'wing'), board: board });
                return;
            }
            const bob = moved(this.$el.closest('.bob'));
            const push = this.leaving || this.ride.air ? 0 : this.ride.lift ? .45 : -.25;
            flexOn(FLEX, this.ride.tilt + bob.tilt, this.ride.height + bob.height, time, push);
            this.pose = Object.freeze(flyPose(FLEX));
        },
        draw(now) {
            const time = Math.min(.034, (now - (this.before || now)) / 1000);
            this.before = now;
            if (this.leaving) {
                if (!this.goBack(time)) return;
            } else if (this.ride.over) {
                this.fall += time;
                this.ride.tilt *= Math.exp(-12 * time);
                if (this.fall > FALL_SPLASH) this.wet = true;
                if (this.fall >= FALL_LASTS) {
                    this.ride.over = this.wet = false;
                    this.fall = 0;
                    // As he stands at the end of the fall
                    const bob = moved(this.$el.closest('.bob'));
                    Object.assign(FLEX, newFlex(), { tilt: this.ride.tilt + bob.tilt, height: this.ride.height + bob.height });
                    this.leave();
                }
            } else rideOn(this.ride, time);
            this.move(time);
            this.frame = requestAnimationFrame(this.draw);
        }
    },
    mounted() {
        window.addEventListener('pointerup', this.release);
        window.addEventListener('pointercancel', this.cancel);
        window.addEventListener('blur', this.release);
        this.frame = requestAnimationFrame(this.draw);
    },
    beforeDestroy() {
        this.$emit('close'); // also when the scene changes
        cancelAnimationFrame(this.frame);
        window.removeEventListener('pointerup', this.release);
        window.removeEventListener('pointercancel', this.cancel);
        window.removeEventListener('blur', this.release);
    }
});

// Who surfs without a wing, when there are waves but no wind: low on a small board, he
// bends and stretches to go faster, with the arms out for balance
const SURF_FEET = [[-44, -86], [36, -88]];
function surfPose(time) {
    const sway = (seconds, size, late) => size * Math.sin((time - (late || 0)) * 2 * Math.PI / seconds);
    const pump = sway(4, 1);
    const hip = [-16 + 5 * pump, -133 - 8 * pump];
    const shoulder = plus(hip, turned([10, -55], 14 - 9 * pump + sway(5.3, 2)));
    const back = plus(shoulder, turned([-60, -14], 14 * sway(4, 1, .4) + sway(3.1, 5)));
    const front = plus(shoulder, turned([62, 4], -12 * sway(4, 1, .3) + sway(3.7, 5)));
    const head = plus(shoulder, [9 + 2 * pump, -31]);
    return [].concat(SURF_FEET[0], joint(SURF_FEET[0], hip, LEG, -1), hip, joint(SURF_FEET[1], hip, LEG, 1), SURF_FEET[1], shoulder,
        joint(shoulder, back, [34, 32], -1), back, joint(shoulder, front, [34, 32], 1), front, head);
}

Vue.component('wave-surfer', {
    data: () => ({ body: Object.freeze(surfPose(0)) }),
    template: `
        <g transform="translate(-52 34) rotate(12)">
            <path class="wake" d="M-98,-68 Q-126,-80 -152,-76 M-92,-56 Q-118,-60 -140,-50" />
            <path class="blade" d="M-72,-72 L-80,-50 Q-66,-55 -56,-71 Z" />
            <path class="board" d="M-96,-77 Q-96,-82 -84,-82 Q10,-80 70,-87 Q92,-90 104,-95 Q111,-97 111,-92 Q110,-87 96,-82 Q60,-71 0,-70 Q-60,-69 -88,-73 Q-96,-74 -96,-77 Z" />
            <path class="body" v-bind:d="lines" />
            <circle class="head" v-bind:cx="body[20].toFixed(1)" v-bind:cy="body[21].toFixed(1)" r="15" />
        </g>`,
    computed: { lines() { return bodyLines(this.body); } },
    mounted() {
        // Still for who does not want things to move
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let start = null;
        const draw = now => {
            if (start === null) start = now;
            this.body = Object.freeze(surfPose((now - start) / 1000));
            this.frame = requestAnimationFrame(draw);
        };
        this.frame = requestAnimationFrame(draw);
    },
    beforeDestroy() { cancelAnimationFrame(this.frame); }
});
