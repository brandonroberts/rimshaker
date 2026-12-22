// Computer brains: spacing, cuts, drives, shot choice, man defence, help, boxing out.
const SPOTS = [{ a: .7, z: 6.95, k: 'c' }, { a: .7, z: -6.95, k: 'c' }, { a: 4.7, z: 5.95, k: 'w' }, { a: 4.7, z: -5.95, k: 'w' }, { a: 7.7, z: 0, k: 't' }, { a: 6.6, z: 3.5, k: 't' }, { a: 6.6, z: -3.5, k: 't' }, { a: .5, z: 3.0, k: 'd' }, { a: .5, z: -3.0, k: 'd' }, { a: 4.1, z: 2.4, k: 'e' }, { a: 4.1, z: -2.4, k: 'e' }];
const spotXZ = (s, team) => ({ x: hoopX(team) - Math.sign(hoopX(team)) * s.a, z: s.z });
const guardOf = p => PL.find(q => q.team !== p.team && q.slot === (S.match?.[p.i] ?? p.slot) && q.on);
const go = (p, x, z, tb, r = .25) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d < r) return d; const k = Math.min(1, d / .9); p.mx = dx / d * k; p.mz = dz / d * k; p.turbo = !!tb && d > 1.2; return d; };
const openness = p => { let o = 9; for (const q of foes(p)) if (q.stunT <= 0) o = Math.min(o, dist(p, q)); return o; };
function laneClear(p, x, z, w = .95) { let r = 0; const dx = x - p.x, dz = z - p.z, L = dx * dx + dz * dz || 1; for (const o of foes(p)) { if (o.stunT > 0) continue; const t = ((o.x - p.x) * dx + (o.z - p.z) * dz) / L; if (t < .08 || t > 1) continue; const d = hyp(p.x + dx * t - o.x, p.z + dz * t - o.z); if (d < w) r += 1 - d / w; } return r; }
function shotValue(p) {
  const d = dHoop(p), o = openness(p), r = (p.d.sht - 60) / 40, th = isThree(p.x, p.z, p.team), f = clamp((o - .55) / 1.5, .25, 1); if (d < 2) return 1.5 * clamp((o - .2) / 1.0, .5, 1);
  if (th) return d < 8.5 ? (.17 + .29 * r) * 3 * f * (d > 7.9 ? .85 : 1) : .12; return (.30 + .2 * r) * 2 * f * (d < 4 ? 1.1 : .92);
}

function brain(p, dt) {
  const a = p.ai; a.think -= dt; a.spotT -= dt; a.cut -= dt; a.drive -= dt; if (a.jumpAt >= 0) { a.jumpAt -= dt; if (a.jumpAt < 0) { a.jumpAt = -1; doJump(p); } }
  const h = holder(), off = offTeam() === p.team, hx = hoopX(p.team), sd = Math.sign(hx);
  if (S.phase === 'inbound') { const I = S.inb; if (I.p === p) { if (!I.got) go(p, ball.p.x, ball.p.z, true, .3); else if (p.act !== 'inb') go(p, I.sp.x, I.sp.z, true, .1); return; } if (I.rec === p) { go(p, I.inw.x, I.inw.z, true, .5); return; } if (p.team === S.poss) return spaceOut(p, dt); return defend(p, dt, I.rec); }
  if (ball.st === 'loose' || ball.st === 'shot') return chase(p, dt);
  if (off) { if (h === p) return handle(p, dt); if (ball.st === 'pass' && ball.pass.to === p) { const q = ball.pass, k = clamp((q.T - q.t) / q.T); go(p, lerp(p.x, q.f.x, .12 * k), lerp(p.z, q.f.z, .12 * k), false, .2); return; } return spaceOut(p, dt); }
  defend(p, dt, h || (ball.pass && ball.pass.to) || PL[(1 - p.team) * 3]);
}

function landing() { const b = ball; if (b.st === 'shot' && !b.rim) { const s = b.shot, hx = hoopX(s.p.team), ux = hx - s.p.x, uz = -s.p.z, l = hyp(ux, uz) || 1, k = s.d > 6 ? 1.5 : 1.0; S.rebN ??= rnd(-1, 1); return { x: hx + (ux / l * .7 - uz / l * S.rebN) * k * (Math.abs(ux / l) > .8 ? .4 : .9) - Math.sign(hx) * 1.0, z: (uz / l * .7 + ux / l * S.rebN) * k, t: 1.2 }; } S.rebN = null; const h = Math.max(0, b.p.y - 2.2), vy = b.v.y, t = (vy + Math.sqrt(vy * vy + 2 * GRAV * h)) / GRAV; return { x: b.p.x + b.v.x * t, z: b.p.z + b.v.z * t, t }; }
function chase(p, dt) {
  const L = landing(), T = PL.filter(q => q.team === p.team && q.on).sort((a, b) => dist(a, L) - dist(b, L)), rk = T.indexOf(p), hoopSide = ball.shot ? hoopX(ball.shot.p.team) : 0;
  const own = -Math.sign(hoopX(p.team)) * HOOP_X;
  if (ball.st === 'shot' && !ball.rim && ball.shot.p.team !== p.team && p.i % 3 === ball.shot.p.slot && ball.age < .3) return go(p, ball.shot.p.x, ball.shot.p.z, false, .8);
  if (rk === 0 || rk === 1 && ball.shot) { const off = rk ? .7 : 0; go(p, L.x + off * Math.sign(-L.x), L.z + off * (p.i % 2 ? 1 : -1), rk === 0 && dist(p, L) > 1.4, .18); }
  else if (ball.shot && ball.shot.p.team === p.team) go(p, hoopX(p.team) - Math.sign(hoopX(p.team)) * 9, p.z * .6, false, .5); else if (ball.shot) go(p, own * .55, 3.2 * (p.i % 2 ? 1 : -1), false, .5); else go(p, L.x * .8, L.z * .8, false, 2.5);
  if (p.i === S.ctrl && !S.demo) return;
  if (ball.rim && ball.v.y < 0 && ball.p.y > 2.35 && ball.p.y < 3.25 && hyp(p.x - L.x, p.z - L.z) < .85 && !p.act && Math.random() < dt * (p.team === 1 ? 5 + 4 * S.diff : 8)) doJump(p);
}

function spaceOut(p, dt) {
  const a = p.ai, T = p.team, h = holder() || (S.inb && S.inb.rec) || p, hx = hoopX(T), sd = Math.sign(hx);
  if (a.cut > 0) { const z = a.side * .75; const d = go(p, hx - sd * 1.0, z, true, .3); if (d < .5) a.cut = Math.min(a.cut, .25); return; }
  if (a.spotT <= 0 || !a.spot) {
    let best = null, bs = -99; for (const s of SPOTS) { const q = spotXZ(s, T); let v = -dist(p, q) * .10; v += p.slot === 2 ? ({ d: 1.5, e: .9, c: -.2, w: 0, t: -.3 })[s.k] : ({ d: -1.2, e: -.8, c: .8, w: .9, t: .55 })[s.k]; const dh = hyp(q.x - h.x, q.z - h.z); if (dh < 4.4) v -= (4.4 - dh) * .8; for (const m of mates(p)) if (m !== h && m.ai.spot) { const r = spotXZ(m.ai.spot, T); const e = hyp(q.x - r.x, q.z - r.z); if (e < 4) v -= (4 - e) * .8; } let o = 5; for (const f of foes(p)) o = Math.min(o, hyp(f.x - q.x, f.z - q.z)); v += Math.min(o, 3) * .22 + rnd(.5); if (v > bs) { bs = v; best = s; } } a.spot = best; a.spotT = rnd(2, 4.2);
    const g = guardOf(p); if (dHoop(p) < 9.5 && holder() && dHoop(holder(), T) > 3.4 && (g && dHoop(g, T) > dHoop(p) + .2 && Math.random() < .5 || Math.random() < .14)) { a.cut = rnd(1.0, 1.7); a.side = Math.sign(p.z || 1); }
  }
  const q = spotXZ(a.spot, T), far = dHoop(p) > 11; const d = go(p, q.x, q.z, far || dist(p, q) > 4, .3); if (d < .35 && Math.random() < dt * .5) a.spotT = 0;
}

function handle(p, dt) {
  const a = p.ai, T = p.team, hx = hoopX(T), sd = Math.sign(hx), d = dHoop(p), D = T === 1 ? DIFF[S.diff] : DIFF[1], open = openness(p);
  if (p.act === 'shot') { if (a.rel === undefined || a.rel < 0) a.rel = IDEAL + gauss() * D.sig * (1.25 - (p.d.sht - 60) / 90) * (p.heat ? .55 : 1); if (p.relT < 0 && p.k >= clamp(a.rel, .5, 1.05)) { releaseShot(p, p.k); a.rel = -1; } return; }
  if (p.act) return; a.rel = -1; const urgent = S.shot < 3.2 || S.clock < 2.2; const front = foes(p).some(o => dHoop(o, T) < d - .2 && dist(o, p) < 1.7 && o.stunT <= 0);
  if (d < Math.min(dunkRange(p), 3.6) + .1 && a.drive > 0 && !(front && Math.random() < .8)) { startShoot(p); if (p.act) return; }
  if (a.drive > 0 && front && d > 2.6 && d < 6.2 && Math.random() < dt * 1.3) { startShoot(p); return; }
  if (d < 1.9 && !p.act && Math.random() < dt * 8) { startShoot(p); return; }
  if (a.think <= 0) {
    a.think = rnd(.16, .34); const v = shotValue(p), need = lerp(.80, .42, sm(SHOT_CLOCK - S.shot, 1.5, 10)) + (d > 9.5 ? 9 : 0) - (T === 1 ? S.diff * .02 : 0);
    if (urgent && d < 11) { if (d < 4.5 && !front) a.drive = 1; else { startShoot(p); return; } }
    if (S.shot < SHOT_CLOCK - 1 && v > need && Math.random() < .75) { startShoot(p); return; }
    let bm = null, bv = v + .22; for (const m of mates(p)) { const r = laneClear(p, m.x, m.z, .8); if (dist(p, m) > 13) continue; let mv = shotValue(m) - r * .7 + (m.ai.cut > 0 && dHoop(m) < 4 ? .45 : 0); if (canOop(m) && dist(p, m) < 8 && m.ai.cut > 0) mv += .4; if (mv > bv) { bv = mv; bm = m; } } if (bm && Math.random() < .6) { doPass(p, bm, canOop(bm) && Math.random() < .7); return; }
    if (a.drive <= 0 && d < 10) { const l = laneClear(p, hx, 0); if (l < .12 && Math.random() < .5 || Math.random() < .02 + .018 * (p.d.spd - 70) / 10) { a.drive = rnd(.9, 1.6); a.side = Math.random() < .5 ? 1 : -1; } else if (Math.random() < .35) { const s = pick(SPOTS.filter(q => q.k !== 'd' && q.k !== 'c')); a.probe = spotXZ(s, T); } }
  }
  if (open < 1.7 && front && Math.random() < dt * (a.drive > 0 ? 1.7 : .7) * (T === 1 ? .7 + .3 * S.diff : 1)) doMove(p);
  if (a.drive > 0) { let tx = hx - sd * .4, tz = 0; if (front) { const nx = -(tz - p.z), nz = tx - p.x, l = hyp(nx, nz) || 1; tx += nx / l * 2.1 * a.side; tz += nz / l * 2.1 * a.side; } go(p, tx, tz, p.st > .1, .1); }
  else if (d > 10) { const fast = foes(p).filter(o => dHoop(o, T) < d).length < 2; if (fast) a.drive = 1.2; go(p, hx - sd * 7.9, clamp(p.z, -3.5, 3.5) * .8, fast || d > 16, .4); }
  else { a.probe ||= spotXZ(SPOTS[4], T); if (go(p, a.probe.x, a.probe.z, false, .4) < .5 && Math.random() < dt) a.probe = null; }
  // attack the rim as the lane opens
  if (d < 3.2 && a.drive <= 0 && !front) a.drive = .6;
}

function defend(p, dt, h) {
  const a = p.ai, D = p.team === 1 ? DIFF[S.diff] : DIFF[1], T = 1 - p.team, hx = hoopX(T), sd = Math.sign(hx); let man = PL.find(q => q.team === T && guardOf(q) === p) || h; if (!h) h = man; const dh = dHoop(h, T);
  const rim = { x: hx - sd * .5, z: 0 }; let tx, tz, tb = false; const onBall = man === h, gBall = guardOf(h), beaten = gBall && gBall !== p && (gBall.stunT > 0 || dHoop(gBall, T) > dh + .35) && dh < 7;
  const helper = beaten && PL.filter(q => q.team === p.team && q !== gBall).sort((u, w) => dHoop(u, T) - dHoop(w, T))[0] === p && (a.help ??= Math.random() < D.help);
  if (!beaten) a.help = undefined;
  if (onBall || helper) {
    const lead = .16 + .1 * S.diff, mx = h.x + h.vx * lead, mz = h.z + h.vz * lead, L = hyp(rim.x - mx, rim.z - mz) || 1, gap = helper ? Math.min(L * .55, 1.5) : dh > 9.5 ? 2.6 : dh > 6.4 ? D.gap : Math.min(D.gap * .85, L * .7); tx = mx + (rim.x - mx) / L * gap; tz = mz + (rim.z - mz) / L * gap; tb = dist(p, { x: tx, z: tz }) > 1.5 || dHoop(p, T) > dh + .2;
    const dd = dist(p, h); if (!a.lock) a.lock = 0;
    if (p.i !== S.ctrl || S.demo) {
      if ((h.act === 'shot' && h.relT < 0 || h.act === 'lay' || h.act === 'dunk') && dd < 2.4 && a.jumpAt < 0 && !p.act && a.saw !== h.at) { if (!a.seen) { a.seen = 1; const want = h.act === 'shot' ? .30 : h.act === 'dunk' ? h.T * .45 : .12; a.jumpAt = Math.max(.02, want - h.at + gauss() * .07 + D.react * .45); if (Math.random() > .42 + .16 * S.diff) a.jumpAt = -1; } } else if (h.act !== 'shot' && h.act !== 'lay' && h.act !== 'dunk') a.seen = 0;
      if (dd < 1.35 && !h.act && holder() === h && Math.random() < dt * .42 * D.steal) doSteal(p);
    }
  } else {
    const dm = dHoop(man, T), sag = clamp(.24 + (dist(man, h) - 4) * .025, .18, .42), bx = lerp(man.x, rim.x, sag), bz = lerp(man.z, rim.z, sag); tx = lerp(bx, h.x, .1); tz = lerp(bz, h.z, .1); if (dm > 11) { tx = lerp(man.x, rim.x, .5); tz = man.z * .6; } tb = dist(p, { x: tx, z: tz }) > 2.6;
  }
  go(p, tx, tz, tb, .16);
}
