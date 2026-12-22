// Procedural animation. Every pose is a flat vector in the player's own space (2 m tall, +z forward, +x left).
// 0-2 hips, 3-5 hips yaw/pitch/roll, 6-8 chest, 9-10 head, 11-15 L foot xyz pitch yaw, 16-20 R foot,
// 21-23 L hand, 24-26 R hand, 27/28 elbow swing (- back, + front), 29/30 wrist flex, 31-33 ball
const PN = 34, SHOT_T = .80;
const POSE = () => new Float32Array(PN);
const put = (p, i, ...v) => { for (let k = 0; k < v.length; k++) p[i + k] = v[k]; };
const mix = (p, i, t, ...v) => { for (let k = 0; k < v.length; k++) p[i + k] = lerp(p[i + k], v[k], t); };

function pStand(p, t, sd = 1) {
  const b = Math.sin(t * 1.9) * .006;
  put(p, 0, 0, .985 + b, 0, 0, .03, 0, 0, .02, 0, 0, 0); put(p, 11, .13, 0, .03 * sd, 0, .16, -.13, 0, -.03 * sd, 0, -.16);
  put(p, 21, .30, .93 + b, .06, -.30, .93 + b, .06, -.6, -.6, .15, .15); put(p, 31, 0, .3, .4);
}

// Running, shuffling and backpedalling. o: v speed, dx/dz local direction, ph gait phase, mode
function pMove(p, t, o) {
  const run = clamp((o.v - .25) / 6.2), w = sm(o.v, .15, 1.4), side = Math.abs(o.dx), amp = (.12 + .36 * run) * w * (1 - side * .3), lift = (.05 + .2 * run) * w;
  pStand(p, t); const def = o.mode === 'def', cr = def ? .15 : .045 * w + .035 * run;
  const wide = def ? .13 : .02 * side; let cL = 0;
  for (const s of [1, -1]) {
    const f = s > 0 ? 11 : 16, a = (o.ph + (s > 0 ? 0 : .5)) * TAU, c = Math.cos(a), n = Math.sin(a), sw = Math.max(0, -n); if (s > 0) cL = c;
    const bx = s * (.12 + wide - .035 * run * (1 - side)), kick = sw * sw * (c < 0 ? 1 : .35) * run * Math.max(0, o.dz);
    p[f] = bx + o.dx * c * amp; p[f + 1] = sw * lift + kick * .24; p[f + 2] = o.dz * c * amp - .06 * run * Math.max(0, o.dz) + (def ? s * .05 : 0);
    p[f + 3] = (n < 0 && c < .3 ? 1.05 * sw : n > 0 && c < -.5 ? (-c - .5) * 1.3 : -.18 * sw) * run * Math.max(.2, o.dz) + .08 * w; p[f + 4] = s * .14 * (1 - run);
  }
  p[1] = .985 - cr + Math.sin(o.ph * TAU * 2 + .6) * .028 * w * (.4 + run); p[0] = o.lx * .05;
  p[3] = -cL * .16 * run; p[6] = cL * .34 * run; p[4] = .06 + .17 * run * Math.max(0, o.dz) - .08 * Math.max(0, -o.dz) * w + (def ? .16 : 0); p[7] = .05 + .1 * run + (def ? .12 : 0);
  p[5] = -o.lx * .22; p[8] = -o.lx * .1; p[9] = 0; p[10] = -.02;
  if (def) {
    const b = Math.sin(t * 5) * .03; put(p, 21, .50, 1.18 + b, .34, -.48, 1.28 - b, .36, -.2, -.2, -.5, -.5);
  } else {
    const sL = -cL; // arms oppose legs
    const hz = .1 + .05 * run, sw = .3 * run + .1 * w; put(p, 21, .27 - .07 * run * Math.max(0, sL), lerp(.95, 1.1 + .13 * sL, run), hz + sL * sw, -.27 + .07 * run * Math.max(0, -sL), lerp(.95, 1.1 - .13 * sL, run), hz - sL * sw, -.9, -.9, .25, .25);
  }
}

// Ball height through one bounce; u=.5 is the floor.
const bounceY = (u, top) => { const w = Math.abs(u - .5) * 2; return .06 + (top - .06) * (1 - (1 - w) * (1 - w)); };
// Dribble laid over a base pose. sd -1 right hand, +1 left. cross>=0: ball travelling between hands.
function pDribble(p, t, o) {
  const run = clamp((o.v - .25) / 6.2), low = o.low || 0, top = lerp(lerp(.90, 1.0, run), .62, low), by = bounceY(o.u, top);
  let sx = o.sd; if (o.cross >= 0) sx = lerp(-o.sd, o.sd, sm(o.cross, .12, .82));
  const bx = sx * (.36 + .05 * run), bz = .26 + .26 * run + (o.cross >= 0 ? .1 : 0), Y = by + .02;
  put(p, 31, bx, Y, bz);
  const hy = Math.max(Y + .125, top * .80), side = o.cross >= 0 ? (o.cross < .5 ? -o.sd : o.sd) : o.sd, h = side > 0 ? 21 : 24, g = side > 0 ? 24 : 21;
  put(p, h, bx * (o.cross >= 0 ? 1.05 : 1), hy, bz - .07); p[side > 0 ? 27 : 28] = -.8; p[side > 0 ? 29 : 30] = .25 + .5 * (1 - sm(hy - Y, .125, .3));
  // guide arm bars the defender
  put(p, g, -side * lerp(.42, .32, run), 1.12, .30 - .12 * run * Math.sin(o.ph * TAU)); p[side > 0 ? 28 : 27] = -.4; p[side > 0 ? 30 : 29] = -.1;
  p[1] -= .055 + low * .13; p[4] += .05 + low * .1; p[7] += .07 + low * .08; p[10] -= .1 + low * .06; p[6] += sx * .12;
  if (o.v < 1) { p[11] += .05; p[16] -= .05; p[13] += .1 * -o.sd; p[18] += .1 * o.sd; }
}
function pHold(p, t) { put(p, 31, -.05, 1.12, .30); put(p, 21, .09, 1.12, .27, -.19, 1.12, .24, -.5, -.5, -.2, -.2); p[1] -= .05; p[7] += .08; }
function ballInHands(p, x, y, z, two = 1) { put(p, 31, x, y, z); put(p, 24, x - .07, y - .10, z - .07); p[30] = -.75; if (two) { put(p, 21, x + .15, y - .02, z - .01); p[29] = -.1; } }

// Jump shot. k is the meter (1 = full); rel is seconds since release or -1.
function pShot(p, t, k, rel, lean) {
  pStand(p, t); const a = sm(k, 0, .3), b = sm(k, .3, .74), dip = Math.sin(clamp(k / .5) * Math.PI);
  put(p, 11, .13, 0, -.03, 0, .12, -.12, 0, .07, 0, .02);
  p[1] = .985 - .17 * dip + .02 * b; p[4] = .1 * dip - .03 * b - lean * .16; p[7] = .12 * dip - .05 * b - lean * .1; p[10] = -.3 * b; p[6] = .06;
  const y = lerp(1.05, 2.03, b), z = lerp(.30, .17, b) + .12 * Math.sin(b * Math.PI), x = lerp(-.04, -.13, b);
  ballInHands(p, x, lerp(.95, y, a), z); p[27] = lerp(-.5, .35, b); p[28] = lerp(-.5, .85, b); p[30] = lerp(-.3, -1.0, b);
  const air = sm(k, .45, .75); p[14] = p[19] = air * .95; p[13] -= .08 * air; p[18] -= .04 * air;
  if (rel >= 0) { const r = sm(rel, 0, .11), d = sm(rel, .55, .95); put(p, 24, lerp(x - .07, -.15, r), lerp(y - .1, 2.24, r) - d * .9, lerp(z - .07, .30, r)); p[30] = lerp(-1, 1.15, r) * (1 - d); put(p, 21, lerp(x + .15, .17, r), lerp(y, 1.98, r) - d * .85, lerp(z, .24, r)); p[14] = p[19] = .95 * (1 - sm(rel, .3, .5)); }
}

function pLayup(p, t, q, rel, sd) {
  pStand(p, t); const a = sm(q, 0, .3), b = sm(q, .25, .85), d = rel >= 0 ? sm(rel, .15, .5) : 0;
  const X = sd * .2, y = lerp(1.0, 2.28, b), z = .30 + .16 * b; put(p, 31, lerp(0, X, b), y, z);
  const h = sd > 0 ? 21 : 24, g = sd > 0 ? 24 : 21, kn = sd > 0 ? 11 : 16, ko = sd > 0 ? 16 : 11;
  put(p, h, lerp(0, X, b) - .02, y - .12 - d * .8, z - .04); p[sd > 0 ? 27 : 28] = .5; p[sd > 0 ? 29 : 30] = rel >= 0 ? .7 : -.95;
  put(p, g, -sd * lerp(.1, .42, b), lerp(1.0, 1.35, b), lerp(.3, .22, b)); p[1] = .96; p[4] = .05; p[7] = -.04; p[5] = sd * .06; p[8] = -sd * .16 * b; p[10] = -.45 * b;
  p[kn] = sd * .12; p[kn + 1] = .5 * b * (1 - d); p[kn + 2] = .2 * b; p[kn + 3] = .5 * b; p[ko + 1] = -.02 * a; p[ko + 2] = -.22 * b * (1 - d); p[ko + 3] = 1.0 * b * (1 - d);
}

const DUNKS = ['tomahawk', 'power', 'windmill', 'spin', 'clutch', 'cradle'];
// q 0..1 takeoff to slam, hang>=0 seconds on the rim.
function pDunk(p, t, q, type, hang) {
  pStand(p, t); const up = sm(q, 0, .45), sl = sm(q, .84, 1), tuck = sm(q, .05, .4) * (1 - .3 * sl);
  p[1] = .98; p[4] = lerp(.1, -.12, up) + sl * .3; p[7] = lerp(.08, -.26, up) + sl * .55; p[10] = -.35 * up + .35 * sl;
  const legs = type === 'power' || type === 'clutch';
  put(p, 11, .13, .16 * tuck + (legs ? .24 : .4) * tuck, (legs ? -.36 : .16) * tuck, 1.0 * tuck, .1); put(p, 16, -.13, .18 * tuck, (legs ? -.36 : -.42) * tuck, 1.1 * tuck, -.1);
  const S = [-.05, 2.30, .44]; let r, l = [.45, 1.5, .1], two = false;
  if (type === 'tomahawk') { const c = sm(q, .05, .5), y = lerp(1.05, 2.16, c); r = [lerp(-.1, -.3, c), y, lerp(.32, -.22, c)]; }
  else if (type === 'power') { const c = sm(q, .05, .55), a = lerp(-.6, 2.05, c); r = [-.08, 1.55 + Math.sin(a) * .62, .05 + Math.cos(a) * .42]; two = true; }
  else if (type === 'windmill') { const a = lerp(.4, -5.3, sm(q, .05, .86)); r = [-.36, 1.5 + Math.sin(a) * .66, Math.cos(a) * .6]; }
  else if (type === 'spin') { const c = sm(q, .1, .55); r = [lerp(-.05, -.22, c), lerp(1.1, 2.2, c), lerp(.34, .05, c)]; two = q < .3; }
  else if (type === 'clutch') { const c = sm(q, .05, .32), d = sm(q, .34, .55), e = sm(q, .55, .84); r = [-.06, lerp(lerp(lerp(1.0, 2.0, c), .92, d), 2.2, e), lerp(lerp(lerp(.32, .22, c), .34, d), .02, e)]; two = true; }
  else { const c = sm(q, .05, .4), d = sm(q, .4, .84), a = c * 2.6; r = [lerp(-.15, -.42, c) + .2 * d, lerp(1.1, lerp(1.35, 2.2, d), c), .36 - Math.sin(a) * .3 + .1 * d]; }
  r = r.map((v, i) => lerp(v, S[i], sl)); put(p, 24, r[0], r[1], r[2]); p[28] = lerp(-.4, .5, up); p[30] = lerp(-.3, .9, sl);
  const m = Math.hypot(r[0], r[1] - 1.5, r[2]) || 1, ox = r[0] / m, oy = (r[1] - 1.5) / m, oz = r[2] / m;
  if (two) { put(p, 31, r[0] + .08, r[1] + .08, r[2] + .05); put(p, 21, r[0] + .22, r[1], r[2]); p[27] = lerp(-.4, .5, up); p[29] = p[30]; }
  else { put(p, 31, r[0] + ox * .1, r[1] + oy * .1 + .05, r[2] + oz * .1 + .04 * (1 - sl)); put(p, 21, lerp(.3, l[0], up), lerp(1, l[1] + .1 * Math.sin(q * 5), up), l[2]); p[27] = -.3; }
  if (hang >= 0) { const sw = Math.sin(hang * 6.5) * Math.exp(-hang * 1.2); p[4] = -.05 + sw * .42; p[7] = .1; p[10] = .1; put(p, 11, .13, .14, -.28 - sw * .3, .9, .1); put(p, 16, -.13, .24, -.2 - sw * .3, .9, -.1); put(p, 24, -.1, 2.24, .36); p[30] = .9; if (two) { put(p, 21, .14, 2.24, .36); p[29] = .9; } }
}

function pReach(p, t, k, two, y = 2.32) { // rebounds, blocks
  pStand(p, t); p[1] = 1.0; p[7] = -.08 * k; p[10] = -.4 * k; p[14] = p[19] = .9 * k; p[12] = .06 * k; p[17] = .14 * k; p[13] = -.12 * k; p[18] = -.2 * k;
  mix(p, 24, k, -.12, y, .26); p[28] = lerp(-.5, .4, k); p[30] = -.35; if (two) { mix(p, 21, k, .12, y, .26); p[27] = p[28]; p[29] = -.35; } else mix(p, 21, k, .4, 1.4, .12); put(p, 31, 0, y + .1, .32);
}
function pSteal(p, t, k) { const s = Math.sin(clamp(k) * Math.PI); p[1] -= .08 * s; p[6] += .6 * s; p[7] += .22 * s; mix(p, 24, s, .12, .82, .72); p[28] = -.3; p[30] = .5; }
function pPass(p, t, k) { const a = sm(k, 0, .4), b = sm(k, .4, .7); put(p, 31, 0, 1.28, .3 + .2 * b); put(p, 21, .11, 1.27, lerp(.24, .64, b) - .06 * a, -.11, 1.27, lerp(.24, .64, b) - .06 * a, -.5, -.5, lerp(-.3, .7, b), lerp(-.3, .7, b)); p[7] += .16 * b; p[13] += .16 * b; }
function pStun(p, t, k) { const s = Math.sin(clamp(k * 1.15) * Math.PI); p[1] -= .34 * s; p[2] -= .16 * s; p[4] -= .28 * s; p[7] += .2 * s; p[5] = .3 * s; p[11] += .24 * s; p[18] += .3 * s; p[14] = -.3 * s; mix(p, 21, s, .62, .7, -.12); mix(p, 24, s, -.6, 1.25, .1); }
function pCheer(p, t, v) {
  pStand(p, t); const b = Math.abs(Math.sin(t * 5.2));
  if (v === 0) { p[1] += .05 * b; p[7] = -.12; p[10] = -.2; put(p, 24, -.22, 2.2 + .1 * b, .12, .1, .1, .1, .1); put(p, 21, .3, 1.0, .1); p[27] = -.6; p[28] = 0; }
  else if (v === 1) { p[7] = .1 + .06 * b; const c = .06 * Math.sin(t * 10); put(p, 21, .5, 1.42 + c, .28, -.5, 1.42 - c, .28, -.7, -.7, .9, .9); p[1] -= .06; }
  else { p[6] = Math.sin(t * 3) * .16; put(p, 21, .13, 1.62, .30, -.13, 1.62, .30, -.2, -.2, -.6, -.6); p[10] = -.16; }
}
function pSad(p, t) { pStand(p, t); p[7] = .28; p[10] = .42; put(p, 21, .2, 1.03, .16, -.2, 1.03, .16, -.9, -.9, .4, .4); }
function pFinger(p, t) { pStand(p, t); p[8] = -.06; p[5] = .03; p[9] = -.28; p[10] = -.12; put(p, 24, -.44, 1.66, .30); p[28] = -.1; p[30] = -.35; put(p, 31, -.46, 2.02, .32); put(p, 21, .22, 1.06, .02); p[27] = -.9; p[29] = .3; p[13] = .1; p[18] = -.04; p[11] = .19; p[16] = -.15; }
function pArms(p, t) { pStand(p, t); const b = Math.sin(t * 1.9) * .008; p[7] = -.04; put(p, 21, -.13, 1.27 + b, .20, .13, 1.32 + b, .24, -.1, -.1, .1, .1); p[11] = .2; p[16] = -.2; }
