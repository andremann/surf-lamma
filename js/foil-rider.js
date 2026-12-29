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

// How he falls and gets up again: the board stops and he goes over it, comes back to it
// without the wing, climbs on, kneels, lifts the wing and stands up. For some moments,
// in seconds, where everything is while the board is on the water, with the surface at
// about -56:
// - body: the foot, knee and hip, the other knee and foot, the shoulder, the elbow and
//   hand at the back, those at the front, and the head
// - wing: where its front is, how it is turned, and its size across and along
// - board: how far it is moved, and how it is turned
const FALL = [
    { at: 0, body: [-46, -88, -50, -122, -24, -146, 24, -126, 26, -90, -34, -202, -8, -226, 13, -236, 26, -208, 48, -269, -38, -234], wing: [90, -306, 48, 1.2, 1.2], board: [0, 0, 0] },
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
    { at: 5.2, body: [-46, -88, -50, -122, -24, -146, 24, -126, 26, -90, -34, -202, -8, -226, 13, -236, 26, -208, 48, -269, -38, -234], wing: [90, -306, 48, 1.2, 1.2], board: [0, 0, 0] }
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
    return [line(0, 1, 2, 3, 4), line(2, 5), line(5, 6, 7), line(5, 8, 9)].join(' ');
}

// The rider in the drawing, instead of the one that jumps by himself. `from` is the height
// that one had. After a fall he takes off again, and `close` gives way to the other.
Vue.component('foil-rider', {
    props: ['from'],
    data() {
        return {
            ride: Object.assign(newRide(), { height: this.from, air: this.from > RIDE.breach, lift: this.from <= RIDE.breach }),
            leaving: false, // going back to the usual height
            fall: 0, // seconds since he fell
            wet: false // whether he has reached the water
        };
    },
    template: `
        <g>
            <path v-if="ride.splashes" v-bind:key="ride.splashes" class="splash once" d="M-44,14 L-78,-22 M-20,4 L-34,-52 M6,2 L8,-64 M32,4 L52,-46 M56,14 L92,-16" />
            <g v-if="wet" transform="translate(142 6)"><path class="splash once" d="M-44,14 L-78,-22 M-20,4 L-34,-52 M6,2 L8,-64 M32,4 L52,-46 M56,14 L92,-16" /></g>
            <g v-bind:transform="'translate(0 ' + (-ride.height).toFixed(1) + ') rotate(' + ride.tilt.toFixed(1) + ')'">
                <use href="#board" v-bind:transform="'translate(' + pose.board[0].toFixed(1) + ' ' + pose.board[1].toFixed(1) + ') rotate(' + pose.board[2].toFixed(1) + ' 0 -72)'" />
                <use href="#wing" v-bind:transform="'translate(' + pose.wing[0].toFixed(1) + ' ' + pose.wing[1].toFixed(1) + ') rotate(' + pose.wing[2].toFixed(1) + ') scale(' + pose.wing[3].toFixed(3) + ' ' + pose.wing[4].toFixed(3) + ')'" />
                <path class="body" v-bind:d="lines" />
                <circle class="head" v-bind:cx="pose.body[20].toFixed(1)" v-bind:cy="pose.body[21].toFixed(1)" r="15" />
            </g>
        </g>`,
    computed: {
        pose() { return fallPose(this.ride.over ? this.fall : 0); },
        lines() { return bodyLines(this.pose.body); }
    },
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
                    this.leave();
                }
            } else rideOn(this.ride, time);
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
