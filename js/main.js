// Boot, camera director, replay, event wiring and the frame loop.
let bodies = [], last = 0, clockT = 0, timeScale = 1, tsTarget = 1, tsHold = 0, hitStop = 0, viewShift = [0, 0];
const camMode = () => Opt.cam !== 'auto' ? Opt.cam : R.cssW / R.cssH < 1.05 ? 'end' : 'side';

// ---------- camera
const Cine = {
  pos: null, look: null, fov: 40, foc: { x: 0, z: 0 }, snap: true, t: 0, mode: 'game', punch: 0, fwd: null,
  skip() { if (Rep.on) { if (Rep.t - Rep.fr[0].t > .25) Rep.stop(); return true; } if (S.phase === 'intro' && S.pt > .5) { S.pt = 99; return true; } return false; },
  update(dt) {
    this.t += dt; const asp = R.cssW / R.cssH, V = THREE.Vector3; this.pos ||= new V(0, 6, 14); this.look ||= new V(0, 1, 0); let p = [0, 0, 0], l = [0, 0, 0], fov = 40, k = 5, sx = 0, sy = 0; this.fwd = null;
    const hf = (deg, lo, hi) => clamp(2 * Math.atan(Math.tan(deg * Math.PI / 360) / asp) * 180 / Math.PI, lo, hi);
    if (Rep.on) { const c = Rep.cam(); p = c.p; l = c.l; fov = c.f; k = 60; }
    else if (S.phase === 'menu') { const a = Math.sin(this.t * .22) * .34; const D = asp < 1 ? 5.0 : 5.6; p = [Math.sin(a) * D, 1.35 + Math.sin(this.t * .17) * .12, Math.cos(a) * D]; l = [0, 1.32, 0]; fov = asp < 1 ? hf(27, 30, 58) : 34; if (asp < 1) sy = .23; else sx = -.17; k = 4; }
    else if (S.phase === 'intro') { const t = S.pt; if (t < 2.5) { const q = sm(t, 0, 2.6); p = [lerp(-15, -4, q), lerp(15.5, 5, q), lerp(17, 13, q)]; l = [lerp(2, 0, q), lerp(9, 1.6, q), 0]; fov = hf(58, 38, 66); } else { const q = (t - 2.5) / 2.3; p = [lerp(-1.5, 1.3, q), lerp(.8, 1.25, q), lerp(4.3, 4.9, q)]; l = [0, asp < 1 ? 1.15 : 1.35, 0]; fov = hf(36, 32, 54); if (this.icut !== 1) { this.icut = 1; this.snap = true; wipe(); } } k = 7; }
    else if (S.phase === 'over' || S.phase === 'over3') { const w = S.mode === 'three' ? PL[0] : PL[S.score[0] > S.score[1] ? bestOf(0) : bestOf(1)], a = this.t * .35; p = [w.x + Math.cos(a) * 4.2, 1.7, w.z + Math.sin(a) * 4.2]; l = [w.x, 1.35, w.z]; fov = hf(38, 34, 56); k = 3; }
    else if (S.phase === 'break') { const a = this.t * .22; p = [Math.cos(a) * 15, 8.5, Math.sin(a) * 13]; l = [0, 5.4, 0]; fov = hf(64, 44, 68); k = 2.5; }
    else if (S.mode === 'three') { const s = PL[0], dx = HOOP_X - s.x, dz = -s.z, d = hyp(dx, dz), ux = dx / d, uz = dz / d; p = [s.x - ux * 3.9 - Math.abs(uz) * 1.1, 2.9, s.z - uz * 3.9 + ux * .9 * Math.sign(uz || 1)]; l = [lerp(s.x, HOOP_X, .55), 2.0, lerp(s.z, 0, .55)]; fov = hf(46, 40, 66); k = 3.2; this.fwd = [ux, uz]; }
    else {
      const u = PL[S.ctrl], b = ball.p, w = S.phase === 'inbound' ? .55 : .35, tx = lerp(b.x, u.x, w), tz = lerp(b.z, u.z, w), F = this.foc; if (this.snap) { F.x = tx; F.z = tz; } F.x = damp(F.x, tx, 3.6, dt); F.z = damp(F.z, tz, 3.6, dt); this.punch = damp(this.punch, S.camPunch || 0, 4, dt); const z = this.punch;
      if (camMode() === 'side') { const x = clamp(F.x, -9.2, 9.2); p = [x * .93, lerp(7.3, 5, z), lerp(17.4, 12.6, z) + F.z * .16]; l = [x, lerp(1.25, 2.1, z), F.z * .42 - .5]; fov = hf(46, 27, 62); this.fwd = [0, -1]; }
      else { const f = clamp(F.x, -12, 9.6), at = sm(f, -9, 3); p = [f - lerp(8.8, 9.9, at) + z * 3.2, lerp(6.9, 6.3, at) - z * 1.6, F.z * .62]; l = [f + 3.4, lerp(.7, 1.15, at) + z * .7, F.z * .74]; fov = hf(39, 40, 60); sy = asp < 1 ? .035 : 0; this.fwd = [1, 0]; } k = 6;
    }
    if (this.snap) { this.pos.set(...p); this.look.set(...l); this.fov = fov; this.snap = false; } const q = 1 - Math.exp(-k * dt); this.pos.lerp(_ps.set(...p), q); this.look.lerp(_ps.set(...l), q); this.fov = lerp(this.fov, fov, q);
    FX.shake = damp(FX.shake, 0, 5, dt); const s = FX.shake, t = clockT, c = R.cam; c.position.copy(this.pos); c.position.x += Math.sin(t * 47) * s * .12; c.position.y += Math.sin(t * 53 + 1) * s * .13; c.up.set(Math.sin(t * 41) * s * .018, 1, 0); c.lookAt(this.look); c.fov = this.fov; c.aspect = asp;
    viewShift[0] = damp(viewShift[0], sx, 5, dt); viewShift[1] = damp(viewShift[1], sy, 5, dt); if (Math.abs(viewShift[0]) + Math.abs(viewShift[1]) > .002) c.setViewOffset(1000, 1000 / asp, viewShift[0] * 1000, viewShift[1] * 1000 / asp, 1000, 1000 / asp); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    R.uF.value = c.projectionMatrix.elements[5] * .5;
    // do not let the near stanchion block a behind-the-play view
    for (const H of A.hoops) H.stand.visible = H.board.visible = !(c.position.x * H.side > 13.6 && c.position.y < 9 && !Rep.on);
  }
};
const bestOf = t => [0, 1, 2].map(i => i + t * 3).sort((a, b) => val(PL[b]) - val(PL[a]))[0];

// ---------- replay: a ring of posed frames
const FN = 4 + PN, Rep = {
  buf: [], max: 400, on: false, lastAt: -99, want: null,
  rec() { const f = this.buf.length >= this.max ? this.buf.shift() : { d: new Float32Array(6 * FN), b: [0, 0, 0], q: new THREE.Quaternion() }; f.t = S.t; f.hot = ball.by?.heat || ball.shot?.p.heat; PL.forEach((p, i) => { const o = i * FN; f.d[o] = p.x; f.d[o + 1] = p.y; f.d[o + 2] = p.z; f.d[o + 3] = p.yaw + p.spin; f.d.set(p.pose, o + 4); }); f.b[0] = ball.p.x; f.b[1] = ball.p.y; f.b[2] = ball.p.z; f.st = ball.st; f.q.copy(FX.ball.quaternion); this.buf.push(f); },
  start(o) { const fr = this.buf.filter(f => f.t >= o.at - o.pre && f.t <= o.at + o.post); if (fr.length < 20) return false; Object.assign(this, { on: true, fr, i: 0, t: fr[0].t, o, hitDone: false, style: o.style ?? (Math.random() * 3 | 0), lastAt: S.t }); $('rp').hidden = false; $('rp').textContent = o.title; const s = document.createElement('small'); s.textContent = UI.touch ? 'Tap to skip' : 'Click or press a key to skip'; $('rp').append(s); $('lint').classList.add('on'); $('call').classList.remove('on'); callT = 0; $('touch').hidden = true; wipe(); Cine.snap = true; return true; },
  stop() { if (!this.on) return; this.on = false; $('rp').hidden = true; $('lint').classList.remove('on'); $('touch').hidden = !UI.touch; wipe(); Cine.snap = true; const f = this.o.done; f && f(); },
  step(dt) { const o = this.o, near = this.t > o.at - .55 && this.t < o.at + .15; this.t += dt * (near ? .32 : .62); while (this.i < this.fr.length - 2 && this.fr[this.i + 1].t < this.t) this.i++; if (!this.hitDone && this.t >= o.at) { this.hitDone = true; if (o.side) { const H = A.hoops[o.side > 0 ? 0 : 1]; H.bv = -5.5; H.shake = 1; Snd.slam(); FX.shake = .5; } } if (this.t >= this.fr[this.fr.length - 1].t) { this.stop(); return; } const a = this.fr[this.i], b = this.fr[this.i + 1], k = clamp((this.t - a.t) / (b.t - a.t || 1)); this.cur = { a, b, k }; },
  bp() { const { a, b, k } = this.cur || { a: this.fr[0], b: this.fr[0], k: 0 }; return [0, 1, 2].map(i => lerp(a.b[i], b.b[i], k)); },
  cam() { const c = this.cur || { a: this.fr[0], b: this.fr[0], k: 0 }, o = this.o.p.i * FN, X = lerp(c.a.d[o], c.b.d[o], c.k), Y = lerp(c.a.d[o + 1], c.b.d[o + 1], c.k), Z = lerp(c.a.d[o + 2], c.b.d[o + 2], c.k), sd = this.o.side || Math.sign(X), T = this.t - this.fr[0].t, por = R.cssW < R.cssH;
    if (this.style === 0) return { p: [sd * (HOOP_X + .9), 1.0, 4.4 + T * .25], l: [lerp(X, sd * HOOP_X, .4), 1.5 + Y * .8, Z * .6], f: por ? 64 : 44 }; if (this.style === 1) { const a = -.7 + T * .32; return { p: [X - sd * Math.cos(a) * 4.3, 1.3 + Y * .4, Z + Math.sin(a) * 4.6], l: [X + sd * .4, 1.35 + Y, Z], f: por ? 56 : 42 }; } return { p: [sd * (HOOP_X - 3.4), 5.1, -3.8 + T * .5], l: [lerp(X, sd * HOOP_X, .5), 1.8 + Y * .4, Z * .5], f: por ? 62 : 46 }; }
};

// ---------- bodies on screen
const POSET = POSE();
function drawBodies() {
  for (let i = 0; i < 6; i++) {
    const p = PL[i], b = bodies[i]; b.mesh.visible = p.on; if (!p.on) { shadowAt(i * 3, 0, -9, 0, 0, 0); shadowAt(i * 3 + 1, 0, -9, 0, 0, 0); shadowAt(i * 3 + 2, 0, -9, 0, 0, 0); continue; }
    if (Rep.on) { const { a, b: n, k } = Rep.cur || { a: Rep.fr[0], b: Rep.fr[0], k: 0 }, o = i * FN; for (let j = 0; j < PN; j++) POSET[j] = lerp(a.d[o + 4 + j], n.d[o + 4 + j], k); b.pose(lerp(a.d[o], n.d[o], k), lerp(a.d[o + 1], n.d[o + 1], k), lerp(a.d[o + 2], n.d[o + 2], k), a.d[o + 3] + angDiff(a.d[o + 3], n.d[o + 3]) * k, POSET); }
    else b.pose(p.x, p.y, p.z, p.yaw + p.spin, p.pose);
    b.uGlow.value = damp(b.uGlow.value, p.heat ? .55 + .2 * Math.sin(clockT * 9) : 0, 5, .016);
    const w = _ps; b.world(13, 0, -.05, .08, V1); shadowAt(i * 3, V1.x, V1.y - .05, V1.z, .52, .62); b.world(16, 0, -.05, .08, V1); shadowAt(i * 3 + 1, V1.x, V1.y - .05, V1.z, .52, .62); shadowAt(i * 3 + 2, b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 1.35, .36);
  }
  const bp = Rep.on ? Rep.bp() : [ball.p.x, ball.p.y, ball.p.z]; FX.ball.position.set(...bp); FX.ball.visible = bp[1] > -1; shadowAt(18, bp[0], bp[1] - BALL_R, bp[2], .42, .7); shadowAt(19, 0, -9, 0, 0, 0); FX.sh.instanceMatrix.needsUpdate = true; FX.shA.needsUpdate = true;
}

function markers(dt) {
  const live = !Rep.on && !S.demo && ['live', 'inbound', 'buzz', 'tip'].includes(S.phase), u = PL[S.ctrl], has = holder() === u; FX.ring.visible = live; FX.arrow.visible = live && u.y < .3; const col = new THREE.Color(lum(S.teams[0].c) > .4 ? S.teams[0].c : '#ffffff').multiplyScalar(1.5);
  if (live) { FX.ring.position.set(u.x, .013, u.z); FX.ring.material.uniforms.c.value.copy(u.heat ? new THREE.Color(2.4, .8, .15) : col); FX.ring.material.uniforms.st.value = u.heat ? 1 : u.st; FX.ring.rotation.z = 0; FX.arrow.position.set(u.x, u.y + 2.16 * u.s + .12 + Math.sin(clockT * 5) * .03, u.z); FX.arrow.quaternion.copy(R.cam.quaternion); FX.arrow.material.color.copy(col).multiplyScalar(.9); }
  FX.pt.visible = false; if (live && has && S.phase === 'live') { const m = passTarget(u); if (m) { FX.pt.visible = true; FX.pt.position.set(m.x, .013, m.z); FX.pt.material.uniforms.c.value.set(canOop(m) ? 0xffe04a : 0xffffff); FX.pt.material.uniforms.k.value = .75; } }
  FX.land.visible = false; if (live && ball.st === 'shot' && ball.rim && !ball.made && ball.p.y > 1.8) { const L = landing(); FX.land.visible = true; FX.land.position.set(L.x, .013, L.z); FX.land.scale.setScalar(2.4 + Math.sin(clockT * 12) * .3); FX.land.material.uniforms.c.value.set(0xffffff); }
  const sh = (live || S.mode === 'three') && u.act === 'shot' && !S.demo && !Rep.on; FX.meterA = damp(FX.meterA, sh && (u.relT < .5) ? 1 : 0, 18, dt); FX.meter.visible = FX.meterA > .03;
  if (sh) { const w = shotWindow(u), M = FX.meter.material.uniforms, mx = 1.08; if (u.relT < 0) { M.k.value = Math.min(1, u.k / mx); M.g.value.set((IDEAL - w) / mx, (IDEAL + w) / mx); M.hit.value = 0; } else if (ball.shot && ball.shot.p === u) M.hit.value = ball.shot.perfect ? 1 : 0; const r = R.cam.matrixWorld.elements, d = R.cam.position.distanceTo(_ps.set(u.x, u.y + 1.4, u.z)), sc = clamp(d * .074 * R.cam.fov / 45, .45, 1.8); FX.meter.position.set(u.x + r[0] * (.42 + sc * .35), u.y + 1.5 * u.s, u.z + r[2] * (.42 + sc * .35)); FX.meter.quaternion.copy(R.cam.quaternion); FX.meter.scale.setScalar(sc); }
  FX.meter.material.uniforms.a.value = FX.meterA;
}

// ---------- what happens when things happen
const slow = (s, hold) => { tsTarget = s; tsHold = hold; };
function wire() {
  Bus.on('bounce', e => { Snd.bounce(e.v * (e.dr ? .8 : 1)); if (!e.dr && e.v > 3) dust(e.x, e.z, 3, .5); }); Bus.on('rim', e => { Snd.rim(e.v); A.hoops[e.side > 0 ? 0 : 1].bv -= e.v * .22; }); Bus.on('board', e => { Snd.board(e.v); A.hoops[e.side > 0 ? 0 : 1].shake = Math.min(.5, e.v * .06); });
  Bus.on('squeak', () => Snd.squeak()); Bus.on('jump', p => { Snd.whoosh(.09); dust(p.x, p.z, 3, .6); }); Bus.on('land', p => { dust(p.x, p.z, 4, .7); Snd.bounce(1.1); }); Bus.on('pass', () => Snd.whoosh(.22)); Bus.on('caught', () => Snd.bounce(.8)); Bus.on('swipe', () => Snd.whoosh(.14)); Bus.on('cross', e => { Snd.squeak(); if (e.spin) Snd.whoosh(.16); dust(e.p.x, e.p.z, 4, .8); });
  Bus.on('release', s => { if (s.kind !== 'jump' || S.demo || s.p.i !== S.ctrl) return; const u = s.p, t = s.perfect ? 'Perfect' : s.c > .55 ? 'Contested' : Math.abs(s.off) < .1 ? s.off < 0 ? 'Slightly early' : 'Slightly late' : s.off < 0 ? 'Early' : 'Late'; tipAt(t, s.perfect ? '#59f39a' : '#fff', u.x, u.y + 2.75 * u.s, u.z); if (s.perfect) { Snd.perfect(); sparks(ball.p.x, ball.p.y, ball.p.z, 14, [.5, 3, 1.2], 2); } });
  Bus.on('dunkup', p => { Snd.whoosh(.3); dust(p.x, p.z, 9, 1.3); const mine = !S.demo && p.team === 0, fancy = p.oop || !['power', 'tomahawk'].includes(p.type); S.camPunch = 1; setTimeout(() => { S.camPunch = 0; }, 1500); if (mine && fancy) setTimeout(() => { if (p.act === 'dunk') slow(.42, .3); }, 1000 * p.T * .55); });
  Bus.on('slam', e => { const H = A.hoops[e.side > 0 ? 0 : 1]; H.bv = -6.5; H.shake = 1; Snd.slam(); FX.shake = e.p.team === 0 || S.demo ? 1 : .6; FX.rad = .075; hitStop = e.poster ? .11 : .07; sparks(H.side * HOOP_X, RIM_Y, 0, 26, [3, 2.2, 1.2], 5); const t = e.p.oop ? 'Alley-oop!' : e.poster ? pick(['Posterized!', 'On his head!']) : pick(['Rimshaker!', 'Boom!', 'Hammer!', 'Thunder!']); call(t, e.p.d.n, e.poster || e.p.oop ? 3 : 2); const fancy = e.poster || e.p.oop || ['spin', 'windmill', 'clutch', 'cradle'].includes(e.p.type); if (fancy && S.t - Rep.lastAt > 24 && !S.demo) Rep.want = { at: S.t, pre: 1.35, post: .8, p: e.p, side: e.side, title: e.p.oop ? 'Alley-oop' : 'Replay', style: Math.random() * 3 | 0 }; const v = (e.poster ? 9 : 5) + (fancy ? 3 : 0); if (!Rep.best || v >= Rep.best.v) Rep.best = { v, fr: null, at: S.t, p: e.p, side: e.side }; });
  Bus.on('score', e => {
    const H = A.hoops[e.side > 0 ? 0 : 1], home = e.team === 0, col = new THREE.Color(S.teams[e.team].a); if (e.sh.kind !== 'dunk') { if (e.swish) Snd.swish(); else { Snd.swish(); } } H.net.hot = 1.8; if (e.three) { if (e.money || e.run >= 4) call(e.money ? 'Money ball!' : `${e.run} straight!`, '', 2); Snd.cheer(.35 + Math.min(.5, e.run * .1)); return; }
    if (e.pts === 3) { sparks(H.side * HOOP_X, RIM_Y - .2, 0, 16, [col.r * 3 + .3, col.g * 3 + .3, col.b * 3 + .3], 3); if (e.sh.d > 8.8) call('From way out!', `${e.p.d.n}, ${Math.round(e.sh.d * 3.281)} feet`, 2); else call(e.swish ? 'Splash!' : 'For three!', e.p.d.n, 1); } else if (e.sh.kind !== 'dunk') { if (e.sh.c > .6) call('And he hits it!', e.p.d.n + ', hand in his face', 1); else if (e.ast) call('Nice dime', `${e.ast.d.n} to ${e.p.d.n}`, 0); }
    if (e.buzzer) { call('At the buzzer!', e.p.d.n, 4); H.light = 2; if (e.sh.kind !== 'dunk') Rep.want = { at: S.t, pre: 1.7, post: .7, p: e.p, side: 0, title: 'Buzzer beater', style: 1, rside: e.side }; }
    if (home) { Snd.cheer(e.sh.kind === 'dunk' ? 1 : e.pts === 3 ? .85 : .55); A.ex.boost = Math.max(A.ex.boost || 0, e.sh.kind === 'dunk' ? 1 : e.pts === 3 ? .8 : .55); if (e.sh.kind === 'dunk' || e.pts === 3) A.showT = 2.2; } else { Snd.groan(.5); A.ex.boost = .15; }
  });
  Bus.on('block', e => { Snd.smack(); FX.shake = .55; hitStop = .06; call(pick(['Rejected!', 'Get that out!', 'Denied!']), e.o.d.n, 3); sparks(ball.p.x, ball.p.y, ball.p.z, 14, [2, 2.4, 3], 3); if (e.o.team === 0) { Snd.cheer(.7); A.ex.boost = .8; } }); Bus.on('steal', e => { Snd.smack(); call(e.pick ? 'Picked off' : 'Stripped!', e.p.d.n, 1); if (e.p.team === 0) Snd.cheer(.35); });
  Bus.on('ankles', e => { Snd.squeak(); call('Ankles!', `${e.p.d.n} dropped ${e.o.d.n.split(' ').pop()}`, 2); dust(e.o.x, e.o.z, 12, 1.4); A.ex.boost = .6; if (e.p.team === 0) Snd.cheer(.45); if (!S.demo && e.p.team === 0) slow(.55, .28); }); Bus.on('heat', p => { Snd.heat(); setTimeout(() => call(p.team === 0 ? 'He is on fire!' : 'He is heating up', p.d.n, 4), 700); A.wave.value = clockT; A.waveT = 0; });
  Bus.on('whistle', e => { Snd.whistle(); if (e.why !== 'tip') call(e.why, S.poss === 0 ? S.teams[0].name + ' ball' : S.teams[1].name + ' ball', 2); }); Bus.on('shotclock', () => { Snd.buzzer(); for (const H of A.hoops) H.light = 1; }); Bus.on('buzzer', () => { Snd.buzzer(); for (const H of A.hoops) H.light = 1.6; }); Bus.on('buzz', () => { slow(.5, .9); for (const H of A.hoops) H.light = 3; });
  Bus.on('break', e => { const nm = e.q >= S.qn ? 'Tied up. Overtime' : e.q === 2 ? 'Halftime' : `End of quarter ${e.q}`; setTimeout(() => { if (S.phase === 'break') { lead(nm, `${S.teams[0].name} ${S.score[0]}, ${S.teams[1].name} ${S.score[1]}`); Snd.organ(e.q); } }, 900); A.showT = 4; }); Bus.on('quarter', e => { lead(); wipe(); Cine.snap = true; call(e.q > S.qn ? 'Overtime' : e.q === S.qn ? 'Final quarter' : `Quarter ${e.q}`, '', 2); });
  Bus.on('over', e => { Rep.want = null; const fin = () => { if (e.win) { FX.conf.burst([S.teams[0].a, S.teams[0].b, S.teams[0].c]); Snd.cheer(1); S.hype = 1; A.showT = 12; Snd.organ(1); } else Snd.groan(.7); call(e.win ? 'Final. You win!' : 'Final', `${S.score[0]} to ${S.score[1]}`, 5); setTimeout(() => { if (S.phase === 'over') { results(); Snd.music(true); } }, 3600); }; Cine.snap = true; wipe(); fin(); }); Bus.on('over3', () => { if (S.score[0] >= 14) { FX.conf.burst([S.teams[0].a, S.teams[0].b, S.teams[0].c]); Snd.cheer(1); } setTimeout(() => { if (S.phase === 'over3') { results3(); Snd.music(true); } }, 1500); });
  Bus.on('count', n => { Snd.count(n); call(n ? String(n) : 'Shoot!', '', 3); }); Bus.on('drop', p => { Snd.bounce(1.4); });
}
function lead(t, sub) { const e = $('lead'); e.hidden = !t; if (!t) return; e.textContent = t; const s = document.createElement('small'); s.textContent = sub; e.append(s); }

// ---------- scenes
function dressTeams(h, v) { S.teams = [h, v]; PL.forEach((p, i) => { p.d = S.teams[p.team].pl[p.slot]; bodies[i].dress(p.d, S.teams[p.team], p.team === 0); }); }
function menuTeam() { const h = TEAMS[Opt.home], v = TEAMS[awayIdx()]; S.teams = [h, v]; for (let i = 0; i < 3; i++) { PL[i].d = h.pl[i]; bodies[i].dress(h.pl[i], h, true); } dressArena(h, v); paintBoards({ home: h, away: v, score: [0, 0], clock: '7:30', q: '', shot: 14, msg: 'TONIGHT' }); }
function toMenu() {
  Cam.close();
  Rep.on = false; Rep.want = null; $('rp').hidden = true; $('lint').classList.remove('on'); lead(); S.phase = 'menu'; S.mode = 'exh'; S.demo = false; $('hud').hidden = true; $('menu').hidden = false; PL.forEach((p, i) => { p.reset(); p.on = i < 3; }); const X = [.98, 0, -.95], Z = [-.62, .15, -.75]; for (let i = 0; i < 3; i++) { PL[i].x = X[i]; PL[i].z = Z[i]; PL[i].yaw = X[i] * .22; } S.pre = [pArms, pFinger, (p, t) => { pStand(p, t); put(p, 21, .25, 1.05, .05); p[27] = -.9; p[29] = .3; }]; ball.reset(); ball.st = 'held'; ball.by = PL[1]; S.poss = 0;
  FX.racks.forEach(r => { r.G.visible = false; }); FX.xb.forEach(b => { b.visible = false; }); FX.conf.clear(); A.show = .35; menuTeam(); drawMenu(); Cine.snap = true; Cine.icut = 0; Snd.music(true);
}
function startGame() {
  Snd.music(false); const h = TEAMS[Opt.home], v = TEAMS[awayIdx()], three = Opt.mode === 'three', run = Opt.mode === 'run'; $('menu').hidden = true; $('hud').hidden = false; lead(); Rep.buf.length = 0; Rep.on = false; Rep.want = null; Rep.lastAt = -99; Rep.best = null; FX.conf.clear(); theme(h, v); S.pre = null; UI.last = {}; UI.jmsg = ''; S.camPunch = 0; tsTarget = timeScale = 1; tsHold = 0; Cine.icut = 0;
  if (three) newThree({ teams: [h, v], clock: Cam.on ? 90 : 60 }); else newGame({ mode: 'exh', teams: [h, v], qLen: run ? 60 : Opt.len, diff: run ? RUN_DIFF[Opt.run.g % 5] : Opt.diff, qn: 4 }); const alt = altKit(h, v); PL.forEach((p, i) => { if (p.on) bodies[i].dress(p.d, S.teams[p.team], p.team === 0 || alt); }); $('hud').classList.toggle('three', three); if (A.home !== h || A.away !== v) dressArena(h, v);
  $('th').textContent = three ? 'Score' : h.ab; $('ta').textContent = v.ab; $('sa').hidden = three; $('bug').style.gridTemplateColumns = three ? 'auto auto' : ''; $('touch').hidden = !UI.touch; $('tip').classList.remove('on'); $('call').classList.remove('on'); callT = 0; FX.racks.forEach(r => { r.G.visible = three; r.bl.forEach(b => { b.visible = true; }); }); FX.xb.forEach(b => { b.visible = false; }); Cine.snap = true; wipe(); if (!three) { lead(`${h.name} v ${v.name}`, run ? `Title run, game ${Opt.run.g % 5 + 1} of 5` : `${h.city} at home to ${v.city}`); A.showT = 5; Snd.cheer(.7); Snd.organ(0); }
}

const fill = k => { Q.fill = k; for (const m of A.crowd) m.geometry.instanceCount = Math.ceil(m.userData.list.length * k); }; // seats taken
function applyGfx() {
  const g = Opt.gfx; if (g === 'high') { Q.auto = false; Q.scale = 1; Q.refl = Q.canRefl; fill(Q.crowd); } else if (g === 'low') { Q.auto = false; Q.scale = .62; Q.refl = false; fill(Math.min(.45, Q.crowd)); } else { Q.auto = true; Q.scale = 1; Q.refl = Q.canRefl; fill(Q.crowd); } R.uReflK.value = Q.refl ? 1 : 0; onSize();
}
const onSize = () => { const w = innerWidth, h = innerHeight; if (w > 0 && h > 0) sizeRender(w, h); };

// ---------- frame
function simulate(dt) {
  if (Rep.on) { Rep.step(dt); if (Rep.on) { const b = Rep.bp(); for (const H of A.hoops) stepNet(H, dt * .5, [{ p: { x: b[0], y: b[1], z: b[2] } }]); } return; }
  readInput(); step(dt); if (S.phase === 'intro' && S.pt > 4.8) { S.pt = 0; lead(); Cine.snap = true; wipe(); beginTip(); }
  if (S.phase !== 'menu' && S.mode !== 'three') Rep.rec(); spinBall(FX.ball, S.phase === 'menu' ? { x: .6, y: 11, z: 0 } : ball.spin, dt);
  const act_ = [ball, ...xb.filter(b => b.live)]; for (const H of A.hoops) stepNet(H, dt, act_); xb.forEach((b, i) => { const m = FX.xb[i]; m.visible = b.live; if (b.live) { m.position.set(b.p.x, b.p.y, b.p.z); spinBall(m, b.spin, dt); } });
  if (S.mode === 'three') FX.racks.forEach((r, i) => r.bl.forEach((b, k) => { b.visible = i > S.rack || i === S.rack && k >= 5 - S.left + (ball.st === 'held' ? 1 : 0); }));
  if (Rep.want && S.t > Rep.want.at + Rep.want.post && (S.phase === 'inbound' || S.phase === 'break')) { const w = Rep.want; Rep.want = null; if (!S.demo) Rep.start({ ...w, side: w.side }); } else if (Rep.want && S.t > Rep.want.at + 4) Rep.want = null;
}
function frame(now) {
  requestAnimationFrame(frame); let raw = Math.min(.1, (now - last) / 1000 || .016); last = now; if (R.lost || UI.paused || document.hidden || !$('camset').hidden) return; perf(raw); tick(Math.min(raw, .045)); renderFrame();
}
function tick(raw) {
  clockT += raw; R.time.value = clockT; if (hitStop > 0) { hitStop -= raw; } if (tsHold > 0) tsHold -= raw; else tsTarget = 1; timeScale = damp(timeScale, tsTarget, tsTarget < timeScale ? 22 : 6, raw); const dt = raw * (hitStop > 0 ? .04 : timeScale); if (!$('help').hidden && S.phase !== 'menu') return;
  simulate(dt);
  Cine.update(raw); drawBodies(); markers(raw); updateHUD(raw);
  // atmosphere
  A.ex.boost = damp(A.ex.boost || 0, 0, .75, raw); const base = S.phase === 'menu' ? .22 : S.phase === 'over' && S.score[0] > S.score[1] ? .95 : S.hype * .62; A.ex.value = damp(A.ex.value, clamp(Math.max(base, A.ex.boost)), 5, raw); if (A.waveT !== undefined) { A.waveT += raw * 1.9; A.wave.value = A.waveT - 3.14; if (A.waveT > 7) { A.waveT = undefined; A.wave.value = -99; } }
  A.showT = (A.showT || 0) - raw; if (S.phase !== 'menu') A.show = A.showT > 0 ? .5 : 0; updateArena(raw, clockT, S); Snd.crowd(clamp(A.ex.value * .8 + (S.phase === 'menu' ? -.1 : .1)), raw); if (S.phase === 'live' && !S.demo && S.poss === 1 && S.hype > .3 && !Rep.on) Snd.chant();
  const b = FX.ball.position, hot = !Rep.on && (ball.by?.heat || ball.shot?.p.heat); FX.ballMat.emissiveIntensity = damp(FX.ballMat.emissiveIntensity, hot ? .75 : 0, 6, raw); if (hot && ball.st !== 'gone') for (let i = 0; i < 2; i++) flame(b.x, b.y, b.z); const tb = Rep.on ? Rep.t > Rep.o.at - .9 : ball.st === 'shot' && !ball.made || ball.st === 'oop' || ball.st === 'pass'; updateTrail(b, raw, tb, hot ? new THREE.Color(3, 1, .2) : new THREE.Color(1, .95, .85), hot);
  for (const p of PL) if (p.on && p.tb && !Rep.on && Math.random() < raw * 9) dust(p.x, p.z, 1, .4);
  FX.add.step(raw); FX.nrm.step(raw); FX.conf.step(raw);
  const f = S.phase === 'menu' || Rep.on ? null : ball.p, sx = Rep.on ? Rep.bp()[0] : f ? clamp(lerp(f.x, PL[S.ctrl].x, .3), -11, 11) : 0, sz = f ? f.z * .4 : 0, k = A.L.key; k.target.position.set(sx, 0, sz); k.position.set(sx + 5, 19, sz + 7); k.target.updateMatrixWorld();
  A.feed && (A.feed.uniforms.t.value = R.half.texture); const O = R.mOut.uniforms; FX.rad = damp(FX.rad || 0, 0, 5.5, raw); O.rad.value = FX.rad; if (FX.rad > .002) { _ps.copy(FX.ball.position).project(R.cam); O.ctr.value.set(clamp(_ps.x * .5 + .5), clamp(_ps.y * .5 + .5)); } O.fade.value = damp(O.fade.value, 1, 2.2, raw); O.dim.value = damp(O.dim.value, S.phase === 'over' && !$('res').hidden ? .5 : 0, 4, raw); O.sat.value = damp(O.sat.value, Rep.on ? 1.02 : 1.12, 6, raw);
}
let pf = { a: 16, t: 0, good: 0, cap: .9 };
function perf(raw) { // trade sharpness, then seats, then reflections for a steady frame rate
  if (!Q.auto) return; pf.a = lerp(pf.a, Math.min(raw * 1000, 90), .07); pf.t += raw; if (pf.t < 1.3) return; pf.t = 0;
  if (pf.a > 23 && Q.scale > .55) { Q.scale = Math.max(.55, Q.scale - (pf.a > 36 ? .24 : .12)); pf.cap = Q.scale; pf.good = 0; onSize(); } else if (pf.a > 23 && Q.fill > .5) fill(.5); else if (pf.a > 25 && Q.refl) { Q.refl = false; R.uReflK.value = 0; }
  else if (pf.a < 17.4 && Q.scale < Math.min(1, pf.cap + .1) && ++pf.good > 5) { Q.scale = Math.min(1, Q.scale + .08); pf.good = 0; onSize(); }
}

async function boot() {
  const fonts = Promise.all([`900 40px ${FONT_D.split(',')[0]}`, '600 20px "Saira Condensed"', '800 20px "Saira Condensed"'].map(f => document.fonts.load(f, 'ABC123'))).catch(() => { }); await Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]);
  const pause = () => new Promise(r => setTimeout(r, 16));
  initRender($('view'));
  onSize(); prog(76, 'Laying the hardwood'); await pause(); Crash.at('building arena', simplerLight()); initArena(TEAMS[Opt.home], TEAMS[Opt.away]); prog(88, 'Lining up the players'); await pause(); Crash.at('building players', simplerLight());
  bodies = PL.map(() => { const b = new Body(); R.scene.add(b.mesh); return b; }); initFX(); dressTeams(TEAMS[Opt.home], TEAMS[awayIdx()]); wire(); initUI(); toMenu(); applyGfx(); addEventListener('resize', () => { onSize(); Cine.snap = true; }); prog(96, 'Opening the doors'); await pause();
  tick(.016); if (!await warmUp(pause)) return onContextLost(); if (Fix.log.length) { $('gfxinfo').textContent = crashText(); $('gfxinfo').hidden = false; } if (R.lost) return; $('load').style.opacity = 0; window.hideLoad = setTimeout(() => { $('load').hidden = true; }, 500); if (!window.__manual) requestAnimationFrame(t => { last = t; frame(t); });
}
