// Rules, movement, ball physics, player actions. No graphics or sound in here.
const DIFF = [
  { name: 'Rookie', sig: .125, react: .42, steal: .35, spd: .93, gap: 1.75, help: .5, win: .016 },
  { name: 'Pro', sig: .085, react: .26, steal: .7, spd: 1, gap: 1.35, help: .8, win: .004 },
  { name: 'All-star', sig: .058, react: .15, steal: 1.1, spd: 1.045, gap: 1.12, help: 1, win: -.004 }];
const IDEAL = .775, SHOT_CLOCK = 14;
const S = { phase: 'menu', mode: 'exh', q: 1, qn: 4, qLen: 60, clock: 60, shot: SHOT_CLOCK, score: [0, 0], line: [[], []], ctrl: 0, diff: 1, t: 0, pt: 0, hype: .2, teams: [TEAMS[0], TEAMS[5]], demo: false, lastTouch: 0, pass: null, first: 0 };
const Inp = { x: 0, y: 0, wx: 0, wz: 0, turbo: false, shoot: false, sDown: false, sUp: false, pDown: false, mDown: false, sk: null, sCancel: false, idle: 0 }; // sk: release timing measured by the camera

class Ball {
  constructor() { this.p = { x: 0, y: BALL_R, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.st = 'loose'; this.by = null; this.spin = { x: 0, y: 0, z: 0 }; this.live = true; this.reset(); }
  reset() { this.shot = null; this.rim = 0; this.inNet = 0; this.age = 0; this.made = false; this.prevY = this.p.y; this.sndT = 0; }
  launch(tx, ty, tz, deg) {
    const p = this.p, dx = tx - p.x, dz = tz - p.z, d = Math.max(.02, hyp(dx, dz)), dy = ty - p.y, a = deg * Math.PI / 180; let den = d * Math.tan(a) - dy, an = a; if (den < .05) { an = Math.atan2(dy + d * .9 + .25, d); den = d * Math.tan(an) - dy; }
    const v = Math.sqrt(GRAV * d * d / (2 * Math.cos(an) ** 2 * den)), h = v * Math.cos(an); this.v = { x: dx / d * h, y: v * Math.sin(an), z: dz / d * h }; this.spin = { x: -dz / d * 11, y: 0, z: dx / d * 11 };
  }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / .0035)), h = dt / n, p = this.p, v = this.v; this.age += dt; this.sndT -= dt;
    for (let i = 0; i < n; i++) {
      this.prevY = p.y; p.x += v.x * h; p.z += v.z * h; p.y += v.y * h - .5 * GRAV * h * h; v.y -= GRAV * h;
      if (this.inNet > 0) { this.inNet -= h; v.x *= 1 - 9 * h; v.z *= 1 - 9 * h; if (v.y < -3.1) v.y += (-3.1 - v.y) * 16 * h; }
      if (p.y < BALL_R) { p.y = BALL_R; if (v.y < 0) { const s = -v.y; v.y = s > .7 ? s * .74 : 0; v.x *= .9; v.z *= .9; this.spin.z = -v.x / BALL_R * .6; this.spin.x = v.z / BALL_R * .6; if (s > .8) Bus.emit('bounce', { v: s, x: p.x, z: p.z }); } if (v.y === 0) { v.x *= 1 - .7 * h; v.z *= 1 - .7 * h; } }
      if (p.y > 1.5) for (const sd of [1, -1]) if (p.x * sd > 11.8) this.hoop(sd, h);
      if (p.y < 1.4 && Math.abs(p.x) > 15.7 && Math.abs(p.z) < .7) { v.x *= -.4; p.x = Math.sign(p.x) * 15.7; }
      if (Math.abs(p.z) > 10 && p.y < 1) { v.z *= -.4; p.z = Math.sign(p.z) * 10; } if (Math.abs(p.x) > 17 && p.y < 1.2) { v.x *= -.4; p.x = Math.sign(p.x) * 17; }
    }
  }
  hoop(sd, h) {
    const p = this.p, v = this.v, hx = sd * HOOP_X, dx = p.x - hx, d = hyp(dx, p.z);
    // backboard slab
    const fx = sd * BOARD_X; if (Math.abs(p.z) < .915 + BALL_R * .6 && p.y > 2.9 - BALL_R * .5 && p.y < 3.97 + BALL_R * .5) {
      const front = (fx - p.x) * sd, back = (p.x - (fx + sd * .05)) * sd; if (front < BALL_R && front > -.05 && v.x * sd > 0) { p.x = fx - sd * BALL_R; const s = Math.abs(v.x); v.x *= -.62; v.y *= .97; this.touch(); Bus.emit('board', { v: s, side: sd }); } else if (back < BALL_R && back > -.05 && v.x * sd < 0) { p.x = fx + sd * (.05 + BALL_R); v.x *= -.5; Bus.emit('board', { v: 2, side: sd }); }
    }
    // rim torus
    if (d > 1e-4 && Math.abs(p.y - RIM_Y) < .2 && this.inNet <= 0) {
      const R0 = RIM_R + .009, nx = p.x - (hx + dx / d * R0), ny = p.y - RIM_Y, nz = p.z - p.z / d * R0, l = Math.hypot(nx, ny, nz), m = BALL_R + .0105;
      if (l < m) { const ux = nx / l, uy = ny / l, uz = nz / l; p.x += ux * (m - l); p.y += uy * (m - l); p.z += uz * (m - l); const vn = v.x * ux + v.y * uy + v.z * uz; if (vn < 0) { const e = 1.52; v.x -= vn * ux * e; v.y -= vn * uy * e; v.z -= vn * uz * e; v.x *= .97; v.z *= .97; this.touch(); if (this.sndT <= 0) { this.sndT = .05; Bus.emit('rim', { v: -vn, side: sd }); } } }
    }
    if (this.prevY > RIM_Y && p.y <= RIM_Y && d < RIM_R - .01 && v.y < 0 && !this.made) { this.made = true; this.inNet = .3; onBasket(this, sd); }
  }
  touch() { this.rim++; }
}
const ball = new Ball();

class Pl {
  constructor(i) { this.i = i; this.team = i < 3 ? 0 : 1; this.slot = i % 3; this.pose = POSE(); this.off = POSE(); this.tgt = POSE(); this.on = true; this.stats = {}; this.reset(); this.x = i * 2 - 5; this.z = 0; this.d = TEAMS[0].pl[0]; }
  reset() { Object.assign(this, { y: 0, vx: 0, vz: 0, vy: 0, mx: 0, mz: 0, turbo: false, yaw: 0, spin: 0, act: null, at: 0, ph: Math.random(), key: '', sd: -1, u: 0, cross: -1, spinT: -1, st: 1, streak: 0, heat: false, cSteal: 0, cJump: 0, cCatch: 0, cMove: 0, boost: 0, holdT: 0, lx: 0, wind: 0, cele: 0, relT: -1, stunT: 0, look: 0 }); this.ai = { think: 0, spot: null, spotT: 0, cut: 0, drive: 0, jumpAt: -1, side: 1, probe: null, fake: 0 }; }
  get s() { return this.d.h / 2; }
  get maxV() { return 4.55 + (this.d.spd - 60) * .021; }
}
const PL = [0, 1, 2, 3, 4, 5].map(i => new Pl(i));
const mates = p => PL.filter(q => q.team === p.team && q !== p && q.on), foes = p => PL.filter(q => q.team !== p.team && q.on);
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z), dHoop = (p, t = p.team) => hyp(p.x - hoopX(t), p.z);
const holder = () => ball.st === 'held' ? ball.by : null;
const offTeam = () => { if (ball.by && ball.st === 'held') return ball.by.team; if (ball.st === 'pass' || ball.st === 'oop') return ball.pass.to.team; if (ball.st === 'shot') return ball.shot.p.team; return S.poss; };
const local = (p, x, y, z) => { const s = p.s, c = Math.cos(p.yaw + p.spin), n = Math.sin(p.yaw + p.spin); return { x: p.x + s * (x * c + z * n), y: p.y + s * y, z: p.z + s * (-x * n + z * c) }; };
const toLocal = (p, w) => { const s = p.s, c = Math.cos(p.yaw + p.spin), n = Math.sin(p.yaw + p.spin), dx = (w.x - p.x) / s, dz = (w.z - p.z) / s; return [dx * c - dz * n, (w.y - p.y) / s, dx * n + dz * c]; };

// ---------- shooting
function contest(p) {
  const hx = hoopX(p.team); let c = 0; for (const o of foes(p)) { const d = dist(o, p); if (d > 2.2 || o.stunT > 0) continue; const f = ((o.x - p.x) * (hx - p.x) + (o.z - p.z) * -p.z) / (d * dHoop(p) + 1e-4); c = Math.max(c, clamp(1.25 - d / 1.75) * (f > .2 ? 1 : f > -.3 ? .6 : .3) * (o.y > .15 ? 1.2 : .62)); } return clamp(c);
}
function shotWindow(p) {
  const d = dHoop(p); let w = .026 + .036 * (p.d.sht - 60) / 40 - .018 * contest(p) - Math.max(0, d - 8.2) * .007; if (d < 4.5) w += .006; if (p.team === 0) w += DIFF[S.diff].win; if (p.heat) w = w * 1.55 + .012; if (S.mode === 'three') w += .004; return clamp(w, .011, .09);
}
function dunkRange(p) { return p.d.dnk < 74 ? 1.6 : 2.0 + (p.d.dnk - 74) * .09; }

function startShoot(p) { // chooses dunk, layup or jumper
  if (p.act || p !== holder()) return; const d = dHoop(p), hx = hoopX(p.team), sp = hyp(p.vx, p.vz), to = sp > .5 ? (p.vx * (hx - p.x) + p.vz * -p.z) / (sp * d + .01) : 0, behind = (p.x - hx) * Math.sign(hx) > -.1;
  if (S.mode !== 'three') {
    if (!behind && d < dunkRange(p) && ((to > .45 && sp > 2.6) || (d < 1.9 && p.d.dnk > 85)) && (p.turbo || p.d.dnk > 84 || d < 2)) return startDunk(p);
    if ((d < 3.4 && to > .35 && sp > 1.6) || d < 1.75) return startLayup(p);
  }
  p.act = 'shot'; p.at = 0; p.relT = -1; p.jumped = false; p.cross = -1; p.spinT = -1; p.lean = clamp(-to * sp / 5, -1, 1); p.vx *= .32; p.vz *= .32; p.k = 0; Bus.emit('windup', p);
}
function releaseShot(p, k) {
  if (p.act !== 'shot' || p.relT >= 0 || p !== holder()) return;
  if (k < .30) { p.act = 'fake'; p.at = 0; Bus.emit('fake', p); for (const o of foes(p)) if (o.i !== S.ctrl || S.demo) if (dist(o, p) < 2.6 && !o.act && Math.random() < .42 - .1 * S.diff) o.ai.jumpAt = .02; return; }
  const hx = hoopX(p.team), d = dHoop(p), c = contest(p), gw = shotWindow(p), off = k - IDEAL, del = Math.abs(off) - gw, three = isThree(p.x, p.z, p.team); let e;
  const perfect = del <= 0; if (perfect) e = c > .78 ? rnd(0, .14) : rnd(0, .022); else e = .036 + del * .92 + c * .11 + (three ? .012 : 0) + Math.max(0, d - 8.4) * .02 + rnd(-.032, .05); if (e > .095) e = .165 + (e - .095) * .8;
  e = Math.min(e, .62); p.relT = 0; if (S.rate) p.at = k * SHOT_T; ball.st = 'shot'; ball.by = null; const b = local(p, ...p.pose.slice(31, 34)); Object.assign(ball.p, b); ball.reset();
  const ux = (hx - b.x), uz = -b.z, l = hyp(ux, uz) || 1, al = e * Math.sign(off || 1) * (e > .15 ? rnd(.75, 1) : 1), lt = e * rnd(-.62, .62); ball.launch(hx + ux / l * al - uz / l * lt, RIM_Y, uz / l * al + ux / l * lt, lerp(61, 50.5, sm(d, 1, 7)));
  ball.shot = { p, three, d, perfect, c, kind: 'jump', off, live: S.clock }; p.stats.fga++; if (three) p.stats.tpa++; credit(p); Bus.emit('release', ball.shot);
}
function startLayup(p) {
  const hx = hoopX(p.team); p.act = 'lay'; p.at = 0; p.relT = -1; p.cross = -1; p.spinT = -1; p.p0 = { x: p.x, z: p.z }; const d = dHoop(p), ux = (p.x - hx) / d, uz = p.z / d, r = Math.min(d, .62); p.p1 = { x: hx + ux * r, z: uz * r }; if ((p.p1.x - hx) * Math.sign(hx) > .1) p.p1.x = hx + Math.sign(hx) * .1; p.T = .52 + .05 * d; p.sd = p.z * Math.sign(hx) > 0 ? 1 : -1; Bus.emit('layup', p);
}
function startDunk(p, oop) {
  const hx = hoopX(p.team), d = dHoop(p), ux = (p.x - hx) / d, uz = p.z / d, s = p.s; let ax = ux, az = uz; if (ux * Math.sign(hx) > -.3) { ax = -Math.sign(hx) * .5; az = Math.sign(uz || 1) * .86; }
  const pool = oop ? ['power'] : p.d.dnk > 91 ? (d > 2.6 ? DUNKS : ['power', 'tomahawk']) : p.d.dnk > 82 ? (d > 2.6 ? ['tomahawk', 'power', 'clutch', 'cradle'] : ['power', 'tomahawk']) : ['tomahawk', 'power'];
  p.act = 'dunk'; p.at = 0; p.relT = -1; p.cross = -1; p.spinT = -1; p.oop = !!oop; p.type = pick(pool); p.p0 = { x: p.x, z: p.z }; p.p1 = { x: hx + ax * .46 * s, z: az * .46 * s }; p.T = (oop ? .86 : .60) + .075 * d + (['windmill', 'spin', 'clutch'].includes(p.type) ? .08 : 0); p.H = RIM_Y + .13 - 2.30 * s; p.dYaw = Math.atan2(-ax, -az); p.beat = null; Bus.emit('dunkup', p);
}
function doPass(p, to, lob) {
  if (!to || p !== holder() || p.act && p.act !== 'inb' && p.act !== 'fake') return;
  p.act = 'pass'; p.at = 0; p.passTo = to; p.lob = lob; p.cross = -1; p.spinT = -1; const a = Math.atan2(to.x - p.x, to.z - p.z); p.look = a;
}
function throwPass(p) {
  const to = p.passTo; ball.st = 'pass'; ball.by = null; ball.reset(); const f = { ...ball.p }; let d = dist(p, to); credit(p);
  if (p.lob && canOop(to)) { startDunk(to, true); const q = .6, T = to.T * q; ball.st = 'oop'; ball.pass = { from: p, to, f, t: 0, T }; Bus.emit('pass', { p, to, lob: true }); return; }
  const near = foes(p).some(o => dist(o, p) < 1.5); ball.pass = { from: p, to, f, t: 0, T: Math.max(.16, d / 13.5), bounce: near && d > 2.5 && d < 7, chk: {} }; Bus.emit('pass', { p, to });
}
const canOop = m => { const d = dHoop(m); return !m.act && d < 5.2 && d > .9 && m.d.dnk > 74 && (m.x - hoopX(m.team)) * Math.sign(m.x) < -.2 && foes(m).filter(o => dHoop(o, m.team) < d - .1 && dist(o, m) < 1.5).length === 0; };
function doSteal(p) { if (p.act || p.cSteal > 0 || p.y > 0) return; p.act = 'steal'; p.at = 0; p.did = false; p.cSteal = .75; Bus.emit('swipe', p); }
function doJump(p) { if (p.act || p.cJump > 0 || p.y > 0) return; p.act = 'jump'; p.at = 0; p.vy = 4.25 + (p.d.dnk - 60) * .014; p.vx *= .75; p.vz *= .75; p.cJump = .25; Bus.emit('jump', p); }
function doMove(p) {
  if (p !== holder() || p.act || p.cross >= 0 || p.spinT >= 0 || p.cMove > 0) return; const sp = hyp(p.vx, p.vz); let spin = p.turbo && sp > 3; p.cMove = .16; p.boost = .5; p.st = Math.max(0, p.st - .07);
  if (spin) { p.spinT = 0; p.spinDir = p.sd; p.sd *= -1; p.u = .1; } else { p.sd *= -1; p.cross = 0; p.u = .05; } Bus.emit('cross', { p, spin });
  let near = null, nd = 1.9; for (const o of foes(p)) { const d = dist(o, p); if (d < nd && o.stunT <= 0 && !o.y) { nd = d; near = o; } }
  if (near) { let ch = .09 + (p.d.spd - near.d.def) / 140 + (near.act === 'steal' ? .4 : 0) + (hyp(near.vx, near.vz) > 4 ? .08 : 0); if (p.team === 1) ch *= .55 + .2 * S.diff; if (Math.random() < ch) { near.act = 'stun'; near.at = 0; near.stunT = 1.0; near.vx *= .4; near.vz *= .4; Bus.emit('ankles', { p, o: near }); } }
}
function credit(p) { S.lastTouch = p.team; }

// ---------- possession
function gain(p, how) {
  const prev = S.poss, was = ball.shot; ball.st = 'held'; ball.by = p; ball.reset(); credit(p); p.u = .02; p.cross = -1; p.spinT = -1; p.holdT = .16; if (p.act === 'jump' || p.act === 'steal') { if (p.y <= 0) p.act = null; }
  if (how === 'reb' && was) { p.stats.reb++; Bus.emit('reb', { p, off: was.p.team === p.team }); } if (how === 'steal') p.stats.stl++;
  if (p.team !== prev || how === 'reb') { S.shot = SHOT_CLOCK; S.feed = null; } S.poss = p.team; if (p.team !== prev) { for (const q of PL) { q.ai.drive = 0; q.ai.cut = 0; q.ai.spotT = 0; } Bus.emit('turn', { p, how }); }
  if (p.team === 0 && !S.demo) S.ctrl = p.i; else if (p.team !== 0 && p.team !== prev && !S.demo) { const m = guardOf(p); if (m) S.ctrl = m.i; }
}
function loose(vx, vy, vz) { ball.st = 'loose'; ball.by = null; ball.v = { x: vx, y: vy, z: vz }; ball.age = 0; ball.made = false; }

function onBasket(b, side) {
  const team = side > 0 ? 0 : 1;
  if (S.mode === 'three') { onThreeMade(b); return; } if (!['live', 'buzz'].includes(S.phase)) return;
  const sh = b.shot || { p: PL[team * 3], d: 1, kind: 'tip', c: 0 }, own = sh.p.team !== team, p = own ? PL[team * 3] : sh.p, pts = sh.three && !own ? 3 : 2; S.score[team] += pts; S.line[team][S.q - 1] = (S.line[team][S.q - 1] || 0) + pts;
  if (!own) { p.stats.pts += pts; p.stats.fgm++; if (sh.three) p.stats.tpm++; p.streak++; if (p.streak >= 3 && !p.heat) { p.heat = true; Bus.emit('heat', p); } }
  let ast = null; if (S.feed && S.feed.to === p && S.t - S.feed.t < 4.5 && S.feed.from.team === team) { ast = S.feed.from; ast.stats.ast++; } S.feed = null;
  p.cele = 1.8; p.celeV = sh.kind === 'dunk' ? 1 : sh.three ? 0 : Math.random() < .5 ? 2 : 0;
  const buzzer = S.phase === 'buzz'; Bus.emit('score', { team, p, pts, sh, ast, swish: !b.rim, buzzer, side }); S.hype = clamp(S.hype + (sh.kind === 'dunk' ? .5 : pts === 3 ? .4 : .25));
  if (buzzer) endQuarter(); else beginInbound(1 - team, side, 'made');
}
function missed(p) { p.streak = 0; if (p.heat) { p.heat = false; Bus.emit('cool', p); } }

function beginInbound(team, side, why, at) {
  S.phase = 'inbound'; S.pt = 0; S.poss = team; S.shot = SHOT_CLOCK; const sp = at || { x: side * (CL + .5), z: Math.sign(ball.p.z || rnd(-1, 1)) * 1.35 }; const T = PL.filter(p => p.team === team && p.on);
  T.sort((a, b) => dist(a, sp) - dist(b, sp)); const inb = T[0], rest = T.slice(1).sort((a, b) => a.slot - b.slot), rec = rest[0]; const inw = at ? { x: clamp(sp.x + (hoopX(team) > 0 ? 1.6 : -1.6), -CL + 1.5, CL - 1.5), z: sp.z * .55 } : { x: side * (CL - 5), z: sp.z * 1.7 };
  S.inb = { p: inb, rec, sp, inw, why, got: why !== 'made' }; if (why !== 'made') { ball.st = 'held'; ball.by = inb; ball.reset(); inb.act = null; } for (const p of PL) { p.ai.drive = p.ai.cut = 0; p.ai.spotT = 0; } if (!S.demo && team === 0) S.ctrl = rec.i; else if (!S.demo) { const m = guardOf(rec); if (m) S.ctrl = m.i; }
  Bus.emit('inbound', { team, why });
}
function stepInbound(dt) {
  const I = S.inb, p = I.p, d = dist(p, I.sp);
  if (!I.got) { if ((hyp(ball.p.x - p.x, ball.p.z - p.z) < 1 && ball.p.y < 1.8 && S.pt > .5) || S.pt > 2.4) { I.got = true; ball.st = 'held'; ball.by = p; ball.reset(); } }
  if (I.got && !p.act && (d < .35 || S.pt > 3.4)) { p.act = 'inb'; p.at = 0; if (d > .35) { p.x = lerp(p.x, I.sp.x, .5); p.z = lerp(p.z, I.sp.z, .5); } }
  if (p.act === 'inb') { p.vx = p.vz = 0; p.x = damp(p.x, I.sp.x, 8, dt); p.z = damp(p.z, I.sp.z, 8, dt); if (p.at > .32 && (dist(I.rec, I.inw) < 1.6 || S.pt > 4.2)) { S.phase = 'live'; ball.by = p; doPass(p, I.rec); } }
}
function turnover(team, why, at) { S.score; Bus.emit('whistle', { why }); beginInbound(team, 0, why, at || { x: clamp(ball.p.x, -CL + 2, CL - 2), z: Math.sign(ball.p.z || 1) * (CW + .45) }); }

function endQuarter() {
  Bus.emit('buzzer', {}); if (S.q >= S.qn && S.score[0] !== S.score[1]) { S.phase = 'over'; S.pt = 0; Bus.emit('over', { win: S.score[0] > S.score[1] }); return; } S.phase = 'break'; S.pt = 0; Bus.emit('break', { q: S.q });
}
function nextQuarter() { S.q++; S.clock = S.q > S.qn ? Math.min(60, S.qLen) : S.qLen; S.phase = 'inbound'; S.shot = SHOT_CLOCK; place('side'); const team = S.q % 2 ? S.first : 1 - S.first; ball.p = { x: 0, y: 1, z: -CW }; beginInbound(team, 0, 'start', { x: 0, z: -(CW + .45) }); Bus.emit('quarter', { q: S.q }); }
function place(how) {
  const T = how === 'tip' ? [[-3.2, 3], [-3.6, -3], [-.55, 0], [3.2, -3], [3.6, 3], [.55, 0]] : [[-3, 2.5], [-6, -2.5], [1, 0], [3, 2.5], [6, -2.5], [2, 1]];
  PL.forEach((p, i) => { const hs = { streak: p.streak, heat: p.heat }; p.reset(); Object.assign(p, hs); p.x = T[i][0]; p.z = T[i][1]; p.yaw = Math.atan2(-p.x, -p.z); });
}
function newGame(o) {
  Object.assign(S, { phase: 'intro', pt: 0, q: 1, clock: o.qLen, shot: SHOT_CLOCK, score: [0, 0], line: [[], []], hype: .35, demo: false, feed: null, inb: null, ctrl: 2 }, o); for (const p of PL) { p.d = S.teams[p.team].pl[p.slot]; p.on = true; p.streak = 0; p.heat = false; p.stats = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, dnk: 0 }; }
  place('tip'); ball.reset(); ball.st = 'tip'; ball.by = null; ball.p = { x: 0, y: 1.15, z: 0 }; ball.v = { x: 0, y: 0, z: 0 }; Bus.emit('newgame', {});
}
function beginTip() { S.phase = 'tip'; S.pt = 0; S.ctrl = 2; ball.st = 'tip'; ball.p = { x: 0, y: 1.2, z: 0 }; ball.v = { x: 0, y: 0, z: 0 }; S.tossed = false; PL[2].ai.jumpAt = -1; Bus.emit('tip', {}); }
function stepTip(dt) {
  const a = PL[2], b = PL[5]; if (!S.tossed && S.pt > 1.0) { S.tossed = true; ball.v.y = 7.0; S.tipAI = [.62 + Math.abs(gauss()) * .1, .60 + gauss() * [.16, .1, .06][S.diff]]; Bus.emit('whistle', { why: 'tip' }); }
  if (!S.tossed) return; ball.p.y += ball.v.y * dt - .5 * GRAV * dt * dt; ball.v.y -= GRAV * dt; const t = S.pt - 1; if (t > S.tipAI[1]) doJump(b); if (S.demo && t > S.tipAI[0]) doJump(a);
  if (ball.v.y < 0) { let w = null, bh = 0; for (const p of [a, b]) { const h = p.y + 2.52 * p.s; if (p.y > .1 && h > ball.p.y && h > bh) { bh = h; w = p; } } if (!w && ball.p.y < 2.1) w = Math.random() < .3 ? a : b; if (w) { S.phase = 'live'; S.first = w.team; S.poss = w.team; ball.st = 'pass'; const to = PL[w.team * 3]; ball.pass = { from: w, to, f: { ...ball.p }, t: 0, T: .55, chk: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } }; if (!S.demo) S.ctrl = w.team === 0 ? 0 : 0; Bus.emit('tipped', { w }); } }
}

// ---------- per-player step
function stepPlayer(p, dt) {
  p.at += dt; p.cSteal -= dt; p.cJump -= dt; p.cCatch -= dt; p.cMove -= dt; p.boost -= dt; p.holdT -= dt; p.stunT -= dt; p.cele -= dt; if (p.relT >= 0) p.relT += dt;
  const has = holder() === p, D = p.team === 1 ? DIFF[S.diff].spd : 1; let ml = hyp(p.mx, p.mz), free = !p.act || p.act === 'pass' && p.at > .18, sp;
  const tb = p.turbo && ml > .3 && (p.st > .02 || p.heat); p.st = clamp(p.st + (tb ? -(p.heat ? 0 : .17) : .13) * dt); p.tb = tb;
  let top = p.maxV * D * (tb ? 1.4 : 1) * (has ? .95 : 1) * (p.boost > 0 ? 1.13 : 1) * (p.act === 'steal' ? .55 : 1) * (!has && offTeam() !== p.team ? 1.05 : 1) * (p.cSteal > .4 && !p.act ? .7 : 1);
  if (free || p.act === 'steal') {
    const wx = p.mx / Math.max(1, ml) * top, wz = p.mz / Math.max(1, ml) * top, dx = wx - p.vx, dz = wz - p.vz, l = hyp(dx, dz), acc = (ml > .1 ? 25 : 30) * (p.d.spd / 85) * dt, k = l > acc ? acc / l : 1; p.vx += dx * k; p.vz += dz * k; const c = Math.cos(p.yaw), n = Math.sin(p.yaw); p.lx = damp(p.lx, clamp((dx * c - dz * n) / 9, -1, 1), 7, dt);
    if (l > 6.5 && p.y <= 0 && Math.random() < dt * 9) Bus.emit('squeak', p);
  } else { p.lx = damp(p.lx, 0, 8, dt); if (p.y <= 0) { const f = p.act === 'shot' ? 7 : 4.5; p.vx *= Math.exp(-f * dt); p.vz *= Math.exp(-f * dt); } }
  if (p.act !== 'lay' && p.act !== 'dunk' && p.act !== 'hang') { p.x += p.vx * dt; p.z += p.vz * dt; if (p.y > 0 || p.vy > 0) { p.y += p.vy * dt; p.vy -= PGRAV * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; p.landed = p.at; Bus.emit('land', p); } } }
  sp = hyp(p.vx, p.vz);
  // actions
  const hx = hoopX(p.team);
  switch (p.act) {
    case 'shot': { p.k = p.at * (S.rate || 1) / SHOT_T; if (p.k > .42 && !p.jumped) { p.jumped = true; p.vy = 3.4; } if (p.relT < 0) { if (S.rate) p.k = Math.min(p.k, 1); else if (p.k > 1.08) releaseShot(p, 1.08); /* the camera says when a real shot is over */ if (!has && p.relT < 0) p.act = null; } else if (p.y <= 0 && p.relT > .5) p.act = null; break; }
    case 'fake': if (p.at > .16) p.act = null; break;
    case 'lay': { const q = Math.min(1, p.at / p.T); p.x = lerp(p.p0.x, p.p1.x, q); p.z = lerp(p.p0.z, p.p1.z, q); p.y = 4 * .72 * q * (1 - q); if (q > .54 && p.relT < 0 && has) {
      const c = contest(p), diff = p.team === 1 ? [.045, .02, 0][S.diff] : 0, r = Math.random(), miss = .07 + c * .42 + diff * 2 - (p.d.dnk + p.d.sht - 160) * .004; p.relT = 0; const b = local(p, ...p.pose.slice(31, 34)); Object.assign(ball.p, b); ball.st = 'shot'; ball.by = null; ball.reset(); const bad = r < miss && !p.heat, a = rnd(TAU), e = bad ? rnd(.2, .3) : rnd(0, .03); ball.launch(hx + Math.cos(a) * e, RIM_Y, Math.sin(a) * e, 60); ball.shot = { p, three: false, d: dHoop(p), kind: 'layup', c, perfect: false }; p.stats.fga++; credit(p); Bus.emit('release', ball.shot);
    } if (q >= 1) { p.act = null; p.vx = (p.p1.x - p.p0.x) / p.T * .4; p.vz = (p.p1.z - p.p0.z) / p.T * .4; p.y = 0; Bus.emit('land', p); } if (!has && p.relT < 0) { p.act = 'fall'; p.vy = 0; } break; }
    case 'dunk': { const q = Math.min(1, p.at / p.T), e = 1 - Math.pow(1 - q, 1.12); p.x = lerp(p.p0.x, p.p1.x, e); p.z = lerp(p.p0.z, p.p1.z, e); p.y = p.H * (1 - (1 - q / .88) ** 2); if (p.type === 'spin') p.spin = TAU * sm(q, .08, .82);
      if (!has && !p.oop) { p.act = 'fall'; p.vy = 1; p.spin = 0; break; } if (p.oop && !has && q > .7 && ball.st !== 'oop') { p.act = 'fall'; p.vy = 1; break; }
      if (q > .62 && !p.beat && has) for (const o of foes(p)) if (o.y > .12 && dist(o, p) < 1.25) { p.beat = o; const ch = clamp(.34 + (o.d.def - p.d.dnk) / 55) * (p.heat ? .4 : 1) * (o.team === 1 ? .55 + .25 * S.diff : 1); if (Math.random() < ch) { block(o, p); p.act = 'fall'; p.vy = 0; p.spin = 0; return; } break; }
      if (q >= 1) slam(p); break; }
    case 'hang': { p.y = damp(p.y, RIM_Y + .02 - 2.24 * p.s, 18, dt); if (p.at > p.hangT) { p.act = 'fall'; p.vy = -.4; p.vx = -Math.sin(p.yaw) * 1.1; p.vz = -Math.cos(p.yaw) * 1.1; Bus.emit('drop', p); } break; }
    case 'fall': p.spin = 0; if (p.y <= 0 && p.at > .05) p.act = null; break;
    case 'jump': if (p.y <= 0 && p.at > .1) p.act = null; else if (S.phase === 'live' || S.phase === 'buzz') tryBlock(p); break;
    case 'steal': if (p.at > .13 && !p.did) { p.did = true; tryStealHit(p); } if (p.at > .40) p.act = null; break;
    case 'pass': if (p.at > .1 && has && p.passTo) { const t = p.passTo; throwPass(p); p.passTo = null; } if (p.at > .34) p.act = null; break;
    case 'stun': if (p.at > 1.0) p.act = null; break;
  }
  if (p.cross >= 0) { p.cross += dt / .34; if (p.cross >= 1) p.cross = -1; }
  if (p.spinT >= 0) { p.spinT += dt / .42; p.spin = p.spinDir * TAU * sm(p.spinT); if (p.spinT >= 1) { p.spinT = -1; p.spin = 0; } }
  // facing
  const bh = holder(), off = offTeam() === p.team; let w = p.yaw;
  if (p.act === 'shot' || p.act === 'fake' || p.act === 'lay') w = Math.atan2(hx - p.x, -p.z); else if (p.act === 'dunk' || p.act === 'hang') w = p.dYaw; else if (p.act === 'pass') w = p.look; else if (p.act === 'inb') w = Math.atan2(S.inb.inw.x - p.x, S.inb.inw.z - p.z);
  else if (S.phase === 'tip' || S.phase === 'intro') w = Math.atan2(-p.x, -p.z); else if (sp > (off ? 1.1 : 5.4) || tb && sp > 2) w = Math.atan2(p.vx, p.vz); else if (has) w = Math.atan2(hx - p.x, -p.z); else { const f = !off && bh ? bh : ball.p; w = Math.atan2(f.x - p.x, f.z - p.z); }
  if (p.act !== 'stun' && p.act !== 'fall') p.yaw += angDiff(p.yaw, w) * (1 - Math.exp(-(p.act ? 16 : 11) * dt));
  // bounds
  const inb = p.act === 'inb' || S.phase === 'inbound' && S.inb.p === p || p.act === 'pass' && Math.abs(p.z) > CW; const mx = inb ? CL + .8 : CL - .05 + (has ? -.12 : .45), mz = inb ? CW + .8 : CW - .05 + (has ? -.12 : .45); p.x = clamp(p.x, -mx, mx); p.z = clamp(p.z, -mz, mz);
}
function slam(p) {
  const hx = hoopX(p.team), sd = Math.sign(hx); p.act = 'hang'; p.at = 0; p.hangT = p.type === 'power' ? .75 : .5; p.spin = 0; p.vx = p.vz = 0; ball.st = 'shot'; ball.by = null; ball.reset(); ball.p = { x: hx, y: RIM_Y + .1, z: 0 }; ball.v = { x: 0, y: -7.5, z: 0 }; ball.shot = { p, three: false, d: hyp(p.p0.x - hx, p.p0.z), kind: 'dunk', type: p.oop ? 'oop' : p.type, poster: p.beat, c: 0 }; p.stats.fga++; p.stats.dnk++; credit(p);
  if (p.beat) { p.beat.act = p.beat.y > 0 ? 'fall' : 'stun'; p.beat.at = 0; p.beat.stunT = 1; p.beat.vx += Math.sin(p.yaw) * 2; } Bus.emit('slam', { p, side: sd, poster: p.beat });
}
function block(o, p) { o.stats.blk++; const a = Math.atan2(p.x - hoopX(p.team), p.z) + rnd(-.7, .7), v = rnd(3.5, 6); loose(Math.sin(a) * v, rnd(1, 2.6), Math.cos(a) * v); ball.shot = null; ball.blk = 1; credit(o); missed(p); p.cCatch = .4; o.cCatch = .15; Bus.emit('block', { o, p }); S.hype = clamp(S.hype + .3); }
function tryBlock(p) {
  if (ball.st !== 'shot' || !ball.shot || ball.shot.p.team === p.team || ball.age > .42 || ball.rim || ball.shot.kind === 'dunk') return; const h = local(p, -.1, 2.44, .3), d = Math.hypot(h.x - ball.p.x, (h.y - ball.p.y) * .8, h.z - ball.p.z);
  if (d < .40 && !ball.shot['b' + p.i]) { ball.shot['b' + p.i] = 1; const ch = clamp((ball.shot.kind === 'layup' ? .42 : .34) + (p.d.def - 80) / 60) * (ball.shot.p.heat ? .6 : 1) * (p.i === S.ctrl && !S.demo ? 1.7 : 1); if (Math.random() < ch) block(p, ball.shot.p); }
}
function tryStealHit(p) {
  const h = holder(); if (!h || h.team === p.team || S.phase !== 'live') return; const d = dist(p, h); if (d > 1.45 || h.act === 'dunk' || h.act === 'lay' || h.act === 'shot' && h.k > .35) return;
  const b = ball.p, near = hyp(b.x - p.x, b.z - p.z); let ch = .17 + (p.d.def - h.d.spd) / 170 + (near < .85 ? .12 : 0) + (h.cross >= 0 ? .1 : 0) + (h.spinT >= 0 ? -.1 : 0); if (p.team === 1) ch *= DIFF[S.diff].steal; else ch *= 1.15; if (h.heat) ch *= .7;
  if (Math.random() < ch) { h.cCatch = .7; h.act = null; if (Math.random() < .55) { gain(p, 'steal'); } else { const a = Math.atan2(p.x - h.x, p.z - h.z) + rnd(-.8, .8); loose(Math.sin(a) * 4, 1.5, Math.cos(a) * 4); ball.shot = null; credit(p); p.stats.stl++; } Bus.emit('steal', { p, h }); S.hype = clamp(S.hype + .15); } else p.cSteal = .95;
}

// ---------- pose selection with inertial blending
const SNAP = { lay: 22, dunk: 16, shot: 15, pass: 24, steal: 24, jump: 18, stun: 14 };
function animate(p, dt) {
  const T = p.tgt, sp = hyp(p.vx, p.vz) / p.s, has = holder() === p, t = S.t + p.i * 1.7, off = offTeam() === p.team; let key;
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw), v = hyp(p.vx, p.vz) || 1, dz = (p.vx * n + p.vz * c) / v, dx = (p.vx * c - p.vz * n) / v, run = clamp((sp - .25) / 6.2);
  if (p.act === 'shot' || p.act === 'fake') { key = p.act === 'fake' ? 'fake' : p.relT >= 0 ? 'rel' : 'shot'; pShot(T, t, p.act === 'fake' ? .32 * (1 - p.at / .16) : Math.min(p.relT >= 0 ? p.at / SHOT_T : p.k, 1), p.act === 'fake' ? -1 : p.relT, p.lean || 0); }
  else if (p.act === 'lay') { key = p.relT >= 0 ? 'layr' : 'lay'; pLayup(T, t, p.at / p.T, p.relT, p.sd); } else if (p.act === 'dunk') { key = 'dunk'; pDunk(T, t, p.at / p.T, p.type, -1); } else if (p.act === 'hang') { key = 'hang'; pDunk(T, t, 1, p.type, p.at); }
  else if (p.act === 'jump') { key = 'jump'; const reb = ball.st !== 'held' && !(ball.st === 'shot' && !ball.rim && ball.shot && ball.shot.p.team !== p.team); pReach(T, t, sm(p.at, 0, .16) * (p.y > 0 ? 1 : .5), reb || has); if (has) { key = 'jumph'; put(T, 24, -.1, 2.0, .3); put(T, 21, .12, 2.0, .3); put(T, 31, 0, 2.02, .36); } }
  else if (p.act === 'pass') { key = 'pass'; pMove(T, t, { v: sp, dx, dz, ph: p.ph, lx: p.lx, mode: 'off' }); pPass(T, t, p.at / .3); } else if (p.act === 'inb') { key = 'inb'; pStand(T, t); pHold(T, t); put(T, 31, 0, 1.5, .32); put(T, 21, .11, 1.48, .28, -.11, 1.48, .28); } else if (p.act === 'stun') { key = 'stun'; pStand(T, t); pStun(T, t, p.at); }
  else if (p.act === 'fall') { key = 'fall'; pStand(T, t); T[12] = .1; T[17] = .16; T[14] = T[19] = .8; put(T, 21, .55, 1.4, .15, -.55, 1.4, .15); T[1] = .92; }
  else if (S.pre && S.pre[p.i]) { key = 'pre' + S.pre[p.i].name; S.pre[p.i](T, t); }
  else if (p.cele > 0 && !has && sp < 3.2 && S.phase !== 'live') { key = 'cele'; pCheer(T, t, p.celeV); }
  else if (S.phase === 'over' && S.pt > .5) { const w = S.score[p.team] > S.score[1 - p.team]; key = 'end'; w ? pCheer(T, t, p.i % 3) : pSad(T, t); }
  else {
    const low = p.y <= 0 && !has && ball.st === 'loose' && ball.p.y < .7 && hyp(ball.p.x - p.x, ball.p.z - p.z) < 1.2, df = !off && !p.tb && sp < 5.6 && S.phase !== 'over' && S.phase !== 'break' && S.phase !== 'menu' && Math.abs(p.x - ball.p.x) < 11;
    key = has ? 'drib' : df ? 'def' : 'move'; const o = { v: sp, dx, dz, ph: p.ph, lx: p.lx, mode: df ? 'def' : 'off' }; pMove(T, t, o);
    if (has) { if (S.phase === 'inbound' || p.holdT > 0 || S.mode === 'three') { key = 'hold'; pHold(T, t); } else { o.u = p.u; o.sd = p.sd; o.cross = p.cross; let nd = 9; for (const q of foes(p)) nd = Math.min(nd, dist(q, p)); p.low = damp(p.low || 0, p.cross >= 0 ? .75 : p.spinT >= 0 ? .4 : nd < 1.6 && sp < 2.5 ? .45 : 0, 8, dt); o.low = p.low; pDribble(T, t, o); } }
    else if (low) { key = 'grab'; T[1] -= .3; T[4] += .35; T[7] += .4; const b = toLocal(p, ball.p); put(T, 24, b[0] - .1, b[1] + .05, b[2]); put(T, 21, b[0] + .1, b[1] + .05, b[2]); }
    else if (off && ball.st === 'pass' && ball.pass.to === p) { key = 'catch'; put(T, 21, .13, 1.35, .42, -.13, 1.35, .42); T[29] = T[30] = -.4; }
    else if (df && bhNear(p)) { T[24 + 1] = 1.62; T[24 + 2] = .42; T[24] = -.3; }
  }
  const strd = lerp(key === 'def' ? .95 : 1.35, 3.15, run); p.ph = (p.ph + sp * dt / strd) % 1;
  if (has && !p.act && S.phase === 'live' && S.mode !== 'three') { const f = p.cross >= 0 ? 1 / .34 : lerp(1.75, 2.35, run), u0 = p.u; p.u += dt * f; if (u0 < .5 && p.u >= .5) Bus.emit('bounce', { v: 3.4, x: ball.p.x, z: ball.p.z, dr: 1 }); if (p.u >= 1) p.u -= 1; }
  // look at the ball
  const bl = toLocal(p, ball.p), la = Math.atan2(bl[0], bl[2]); if (!has && !p.act && key !== 'end' && key !== 'cele' && !key.startsWith('pre')) { T[9] = clamp(la, -1.1, 1.1) * .8; T[10] = clamp(-(bl[1] - 1.7) / (hyp(bl[0], bl[2]) + .8), -.7, .5) * .7; }
  if (key !== p.key) { if (p.key) for (let i = 0; i < PN; i++) p.off[i] = p.pose[i] - T[i]; else p.off.fill(0); p.key = key; }
  const k = Math.exp(-(SNAP[p.act] || 11) * dt); for (let i = 0; i < PN; i++) { p.off[i] *= k; p.pose[i] = T[i] + p.off[i]; }
  if (p.act === 'hang') { const rx = hoopX(p.team), g = (sx) => toLocal(p, { x: rx - Math.sin(p.yaw) * .2 + Math.cos(p.yaw) * sx, y: RIM_Y + .02, z: -Math.cos(p.yaw) * .2 - Math.sin(p.yaw) * sx }), k2 = sm(p.at, 0, .1), r = g(-.09); for (let i = 0; i < 3; i++) p.pose[24 + i] = lerp(p.pose[24 + i], r[i], k2); if (p.type === 'power' || p.type === 'clutch') { const l = g(.13); for (let i = 0; i < 3; i++) p.pose[21 + i] = lerp(p.pose[21 + i], l[i], k2); } }
}
const bhNear = p => { const h = holder(); return h && h.team !== p.team && dist(h, p) < 2.3; };

// ---------- ball
function stepBallState(dt) {
  const b = ball;
  if (b.st === 'held') { const p = b.by, w = local(p, p.pose[31], p.pose[32], p.pose[33]); const vx = p.vx, vz = p.vz; b.p.x = w.x; b.p.y = Math.max(BALL_R, w.y); b.p.z = w.z; b.v.x = vx; b.v.z = vz; b.v.y = 0; const r = p.act ? 2 : 9; b.spin.x = Math.cos(p.yaw) * r; b.spin.z = -Math.sin(p.yaw) * r; }
  else if (b.st === 'pass') {
    const q = b.pass; q.t += dt; const f = Math.min(1, q.t / q.T), rem = q.T - q.t, to = q.to, ex = to.x + to.vx * Math.max(0, rem) * .9 + Math.sin(to.yaw) * .3, ez = to.z + to.vz * Math.max(0, rem) * .9 + Math.cos(to.yaw) * .3, ey = to.y + 1.3 * to.s; b.p.x = lerp(q.f.x, ex, f); b.p.z = lerp(q.f.z, ez, f);
    if (q.bounce) { const m = .58, was = q.bd; b.p.y = f < m ? lerp(q.f.y, BALL_R, (f / m) ** 1.25) : lerp(BALL_R, ey, 1 - (1 - (f - m) / (1 - m)) ** 1.6); if (f >= m && !was) { q.bd = 1; Bus.emit('bounce', { v: 4, x: b.p.x, z: b.p.z }); } } else b.p.y = lerp(q.f.y, ey, f) + Math.sin(f * Math.PI) * Math.min(.5, q.T * .45);
    b.spin.x = 14; b.spin.z = 6;
    if (S.phase === 'live') for (const o of PL) if (o.on && o.team !== to.team && !q.chk[o.i] && o.stunT <= 0 && b.p.y < o.y + 2.45 && hyp(o.x - b.p.x, o.z - b.p.z) < .66) { q.chk[o.i] = 1; let ch = .26 + (o.d.def - 80) / 110 - (f < .16 ? .2 : 0) + (o.act === 'steal' || o.act === 'jump' ? .3 : 0); if (o.team === 1) ch *= [.6, .85, 1.05][S.diff]; if (Math.random() < ch) { gain(o, 'steal'); Bus.emit('steal', { p: o, h: q.from, pick: 1 }); return; } }
    if (f >= 1) { S.feed = { from: q.from, to, t: S.t }; const wasIn = S.phase; gain(to, 'pass'); Bus.emit('caught', to); }
  } else if (b.st === 'oop') {
    const q = b.pass, to = q.to; q.t += dt; const f = Math.min(1, q.t / q.T), e = .6, hx = lerp(to.p0.x, to.p1.x, 1 - Math.pow(1 - e, 1.12)), hz = lerp(to.p0.z, to.p1.z, 1 - Math.pow(1 - e, 1.12)), hy = to.H * (1 - (1 - e / .88) ** 2) + 2.2 * to.s; b.p.x = lerp(q.f.x, hx, f); b.p.z = lerp(q.f.z, hz, f); b.p.y = lerp(q.f.y, hy, f) + Math.sin(f * Math.PI) * 1.0; b.spin.x = 8; if (f >= 1) { if (to.act === 'dunk') { S.feed = { from: q.from, to, t: S.t }; gain(to, 'pass'); to.holdT = 0; } else loose(0, 0, 0); }
  } else if (b.st === 'shot' || b.st === 'loose') {
    const r0 = b.rim, ph = S.phase; b.step(dt); if (S.mode === 'three') return;
    if (b.st === 'shot' && !b.made && (b.p.y < 2.6 && b.v.y < 0 && b.age > .3 && (b.rim || b.shot.kind !== 'dunk')) && !b.counted) { b.counted = 1; if (b.shot) { missed(b.shot.p); Bus.emit('miss', b.shot); } b.keep = b.shot; }
    if (b.made && b.p.y < 1) { b.st = 'loose'; } if (S.phase === 'live' && (b.rim && !b.made || b.st === 'loose' || (b.st === 'shot' && b.v.y < 0 && b.p.y < 2.4))) grab();
    if (S.phase === 'live' && (Math.abs(b.p.x) > CL + .25 || Math.abs(b.p.z) > CW + .25) && b.p.y < 1.2) turnover(1 - S.lastTouch, 'Out of bounds', Math.abs(b.p.z) > CW ? { x: clamp(b.p.x, -CL + 2, CL - 2), z: Math.sign(b.p.z) * (CW + .45) } : { x: Math.sign(b.p.x) * (CL + .5), z: clamp(b.p.z, -5, 5) || 2 });
  }
  if (b.st === 'held') b.counted = 0;
}
function grab() {
  const b = ball; let best = null, bd = 1e9; for (const p of PL) { if (!p.on || p.cCatch > 0 || p.stunT > 0 || p.act && p.act !== 'jump' && p.act !== 'steal') continue; const d = hyp(p.x - b.p.x, p.z - b.p.z), top = p.y + (p.act === 'jump' ? 2.5 : 2.2) * p.s; if (d < .74 && b.p.y < top && b.p.y > p.y - .1 && (b.v.y < 1.5 || b.p.y < 1.4)) { const e = d - p.y * .35 - (p.d.def - 80) * .004; if (e < bd) { bd = e; best = p; } } } if (best) { if (!b.counted && b.shot && !b.made) missed(b.shot.p); gain(best, b.shot && b.rim ? 'reb' : 'loose'); }
}

function collide(dt) {
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = PL[i], b = PL[j]; if (!a.on || !b.on) continue; if (Math.abs(a.y - b.y) > 1.2) continue; let dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || .01; const m = .37 * (a.d.bulk + b.d.bulk) * (a.team === b.team ? .8 : 1); if (d < m) { const fixed = q => ['dunk', 'hang', 'lay', 'inb'].includes(q.act); dx /= d; dz /= d; const o = m - d, wa = fixed(a) ? 0 : b.d.bulk, wb = fixed(b) ? 0 : a.d.bulk, w = wa + wb || 1; a.x -= dx * o * wa / w; a.z -= dz * o * wa / w; b.x += dx * o * wb / w; b.z += dz * o * wb / w; const H = holder(); if (H === a && b.stunT <= 0 && a.team !== b.team || H === b && a.stunT <= 0 && a.team !== b.team) { const f = Math.exp(-3.2 * dt); H.vx *= f; H.vz *= f; H.bump = .2; } const rv = (b.vx - a.vx) * dx + (b.vz - a.vz) * dz; if (rv < 0) { const k = .55 * rv; if (wa) { a.vx += dx * k; a.vz += dz * k; } if (wb) { b.vx -= dx * k; b.vz -= dz * k; } } } }
}

function step(dt) {
  S.t += dt; S.pt += dt; S.hype = damp(S.hype, .16 + (S.phase === 'live' && S.q >= S.qn && Math.abs(S.score[0] - S.score[1]) < 6 ? .2 : 0), .28, dt);
  if (S.mode === 'three' && S.phase !== 'menu') { stepThree(dt); return; }
  if (S.phase === 'menu') { for (const p of PL) if (p.on) animate(p, dt); stepBallState(dt); return; }
  if (S.phase === 'tip') stepTip(dt);
  if (S.phase === 'live') {
    S.clock -= dt; const h = holder(); if (!(ball.st === 'shot' || h && (h.act === 'dunk' || h.act === 'lay')) && ball.st !== 'oop') S.shot -= dt; if (ball.rim && ball.st === 'shot') S.shot = Math.max(S.shot, 8);
    if (S.clock <= 0) { S.clock = 0; if (ball.st === 'shot' || ball.st === 'oop' || h && (h.act === 'dunk' || h.act === 'lay' && h.relT < 0 || h.act === 'shot' && h.k > .5)) { S.phase = 'buzz'; S.pt = 0; Bus.emit('buzz', {}); } else endQuarter(); }
    else if (S.shot <= 0) { const h2 = offTeam(); S.shot = 0; Bus.emit('shotclock', {}); turnover(1 - h2, 'Shot clock'); }
  } else if (S.phase === 'buzz') { const h = holder(); if (S.pt > 3 || ball.st === 'loose' || ball.st === 'held' && !(h.act === 'dunk' || h.act === 'lay' || h.act === 'shot') || ball.st === 'shot' && ball.p.y < 1.6 && ball.v.y < 0) endQuarter(); }
  if (S.phase === 'inbound') stepInbound(dt);
  if (S.phase === 'break' && S.pt > (S.brk || 4.2)) nextQuarter();
  for (const p of PL) { p.mx = p.mz = 0; p.turbo = false; if (S.phase === 'live' || S.phase === 'inbound' || S.phase === 'buzz') brain(p, dt); }
  if (!S.demo) userCtl(PL[S.ctrl], dt);
  for (const p of PL) stepPlayer(p, dt); collide(dt); for (const p of PL) animate(p, dt); stepBallState(dt);
}

// ---------- the person playing
function passTarget(p) {
  let best = null, bs = -9; const l = hyp(Inp.wx, Inp.wz); for (const m of mates(p)) { const d = dist(p, m) || 1, dot = l > .25 ? ((m.x - p.x) * Inp.wx + (m.z - p.z) * Inp.wz) / (d * l) : 0; let open = 9; for (const o of foes(p)) open = Math.min(open, dist(o, m)); const s = dot * 2.4 + Math.min(open, 3) * .3 - dHoop(m) * .03; if (s > bs) { bs = s; best = m; } } return best;
}
function userCtl(p, dt) {
  if (S.phase === 'tip') { if (Inp.sDown && S.tossed) doJump(p); return clearEdges(); } if (S.phase !== 'live' && S.phase !== 'inbound' && S.phase !== 'buzz') return clearEdges();
  const l = hyp(Inp.wx, Inp.wz), has = holder() === p; Inp.idle = l > .18 ? 0 : Inp.idle + dt; const pinned = S.phase === 'inbound' && (S.inb.p === p || S.inb.rec === p);
  if (!pinned) { if (l > .18) { p.mx = Inp.wx; p.mz = Inp.wz; p.turbo = Inp.turbo; } else if (has || Inp.idle < .3 && offTeam() !== 0) { p.mx = p.mz = 0; p.turbo = false; } }
  if (S.phase === 'live' || S.phase === 'buzz') {
    if (has) { p.turbo = Inp.turbo && l > .18; if (Inp.sDown && !p.act) startShoot(p); if (p.act === 'shot' && p.relT < 0 && Inp.sUp) releaseShot(p, p.k); if (Inp.pDown) { const m = passTarget(p); if (m) doPass(p, m, canOop(m)); } if (Inp.mDown) doMove(p); }
    else if (offTeam() === 1 || ball.st === 'loose' || ball.st === 'shot') { if (Inp.sDown) doJump(p); if (Inp.mDown) doSteal(p); if (Inp.pDown) switchPlayer(); }
    else if (Inp.sDown && ball.st === 'pass' && ball.pass.to === p) p.ai.quick = 1;
  } else if (Inp.pDown && offTeam() === 1) switchPlayer();
  clearEdges();
}
function clearEdges() { Inp.sDown = Inp.sUp = Inp.pDown = Inp.mDown = Inp.sCancel = false; Inp.sk = null; }
function switchPlayer() { const f = holder() || ball.p; let best = null, bd = 1e9; for (let i = 0; i < 3; i++) if (i !== S.ctrl) { const d = hyp(PL[i].x - f.x, PL[i].z - f.z); if (d < bd) { bd = d; best = i; } } S.ctrl = best; Inp.idle = 0; Bus.emit('switch', PL[best]); }

// ---------- three-point contest
const RACKS = [[.75, 7.0], [4.75, 5.85], [7.55, 0], [4.75, -5.85], [.75, -7.0]].map(([a, z]) => ({ x: HOOP_X - a, z }));
const xb = [0, 1, 2, 3, 4, 5].map(() => { const b = new Ball(); b.live = false; return b; });
function newThree(o) {
  Object.assign(S, { mode: 'three', phase: 'three', pt: 0, clock: 60, score: [0, 0], demo: false, ctrl: 0, rack: 0, left: 5, made: 0, res: [], hype: .3, run: 0, xi: 0, done: false, rate: 0 }, o); PL.forEach((p, i) => { p.reset(); p.on = i === 0; p.d = S.teams[p.team].pl[p.slot]; p.stats = { fga: 0, fgm: 0, tpa: 0, tpm: 0 }; }); const best = S.teams[0].pl.slice().sort((a, b) => b.sht - a.sht)[0]; PL[0].d = best; const p = PL[0]; p.x = RACKS[0].x; p.z = RACKS[0].z; p.yaw = Math.atan2(HOOP_X - p.x, -p.z); xb.forEach(b => { b.live = false; }); ball.reset(); ball.st = 'held'; ball.by = p; S.go = -3; Bus.emit('newgame', { three: true });
}
function onThreeMade(b) { const m = b.money, pts = m ? 2 : 1; S.score[0] += pts; S.made++; S.run++; S.res[b.idx] = pts; PL[0].stats.tpm++; if (S.run >= 4) PL[0].heat = true; S.hype = clamp(S.hype + .22); Bus.emit('score', { team: 0, p: PL[0], pts, sh: b.shot, swish: !b.rim, side: 1, three: true, money: m, run: S.run }); }
function stepThree(dt) {
  const p = PL[0]; if (S.go < 0) { const a = Math.ceil(-S.go); S.go += dt; const b = Math.ceil(-S.go); if (a !== b) Bus.emit('count', b); clearEdges(); } else if (!S.done) { S.clock -= dt; if (S.clock <= 0) { S.clock = 0; S.done = true; S.endT = 0; Bus.emit('buzzer', {}); } }
  if (S.done) { S.endT += dt; if (S.endT > 2.2 && S.phase !== 'over3') { S.phase = 'over3'; Bus.emit('over3', {}); } }
  const rk = RACKS[S.rack], d = rk ? dist(p, rk) : 0; p.mx = p.mz = 0;
  if (!S.done && S.go >= 0) {
    if (d > .12 && !p.act) { const k = Math.min(1, d * 2.5); p.mx = (rk.x - p.x) / d * k; p.mz = (rk.z - p.z) / d * k; p.turbo = d > 1; }
    if (ball.st !== 'held' && p.relT > .30 && S.left > 0 && d < .4) { ball.reset(); ball.st = 'held'; ball.by = p; p.act = null; p.relT = -1; p.y = 0; p.vy = 0; p.key = 'x'; }
    if (ball.st === 'held') { if (Inp.sDown && !p.act && d < .5) { startShoot(p); } if (p.act === 'shot' && p.relT < 0 && Inp.sCancel) p.act = null; else if (p.act === 'shot' && p.relT < 0 && Inp.sUp) { const k = Inp.sk ?? p.k; if (k < .3) p.act = null; else releaseShot(p, k); } }
  } clearEdges();
  stepPlayer(p, dt); if (p.act === 'fake') p.act = null; animate(p, dt);
  if (ball.st === 'shot' && !ball.handed) { const b = xb[S.xi++ % xb.length]; Object.assign(b.p, ball.p); Object.assign(b.v, ball.v); Object.assign(b.spin, ball.spin); b.reset(); b.live = true; b.st = 'shot'; b.shot = ball.shot; b.idx = S.rack * 5 + 5 - S.left; b.money = S.left === 1; ball.st = 'gone'; ball.p = { x: 0, y: -5, z: 0 }; S.left--; if (S.left === 0) { if (S.rack < 4) { S.rack++; S.left = 5; S.wait = 1; } else S.last = 1; } Bus.emit('racked', {}); }
  if (ball.st === 'held') { if (d > .5 && !p.act) { ball.p = { x: 0, y: -5, z: 0 }; } else stepBallState(dt); }
  let any = false; for (const b of xb) if (b.live) { b.step(dt); if (!b.made && !b.cnt && b.p.y < 2.4 && b.v.y < 0 && b.age > .4) { b.cnt = 1; S.run = 0; p.heat = false; S.res[b.idx] = 0; Bus.emit('miss', b.shot); } if (b.made || b.cnt) { if (b.age > 3.2) b.live = false; } else any = true; if (b.age < .1) b.cnt = 0; }
  if (S.left === 0 && !any && !S.done) { S.done = true; S.endT = 0; Bus.emit('buzzer', {}); }
}
