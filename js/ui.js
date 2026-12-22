// Menus, score bug, input.
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('rimshaker.' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rimshaker.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const Opt = Object.assign({ home: 0, away: 5, mode: 'exh', diff: 0, len: 60, cam: 'auto', gfx: 'auto', snd: true, run: { g: 0, titles: 0 }, best3: 0, best3cam: 0, shoot: 'tap', seen: false }, store.get('opt', {}));
const saveOpt = () => store.set('opt', Opt);
const UI = { touch: COARSE, paused: false, last: {} };
const setTxt = (id, v) => { if (UI.last[id] !== v) { UI.last[id] = v; $(id).textContent = v; } };
const runOrder = () => [4, 1, 2, 3, 5, 0].filter(i => i !== Opt.home).slice(0, 5), RUN_DIFF = [0, 0, 1, 1, 2];
const fmtClock = c => { if (c < 10) return c.toFixed(1); const t = Math.ceil(c); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// Visitors change strip when the two kits would be hard to tell apart.
const altKit = (h, v) => Math.abs(lum(h.a) - lum(v.b)) < .12 || lum(h.a) > .7 && lum(v.b) > .7;
function theme(h, v) {
  const s = document.documentElement.style, c2 = v.b === '#ffffff' || v.b === '#f6e7cd' ? v.a : v.b === '#17181c' || v.b === '#23242a' ? v.a : v.b; const foe = altKit(h, v) ? v.a : c2;
  s.setProperty('--team', h.a); s.setProperty('--teamInk', inkOn(h.a)); s.setProperty('--team2', h.a === '#6b1f4f' ? h.c : lum(h.a) < .3 ? h.c : h.a); s.setProperty('--foe', foe); s.setProperty('--foeInk', inkOn(foe));
}
function awayIdx() { return Opt.mode === 'run' ? runOrder()[Opt.run.g % 5] : Opt.away; }
function drawMenu() {
  const h = TEAMS[Opt.home]; if (Opt.away === Opt.home) Opt.away = (Opt.home + 1) % TEAMS.length; const v = TEAMS[awayIdx()]; theme(h, v); $('hn').textContent = h.city + ' ' + h.name; $('an').textContent = v.city + ' ' + v.name;
  const av = k => Math.round(h.pl.reduce((a, p) => a + p[k], 0) / 3); $('rate').innerHTML = [['Speed', 'spd'], ['Shooting', 'sht'], ['Dunks', 'dnk'], ['Defence', 'def']].map(([n, k]) => `<div>${n}<i style="--v:${(av(k) - 60) / 38 * 100}%"></i></div>`).join('');
  const seg = (id, val) => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === String(val)); }; seg('mode', Opt.mode); seg('diff', Opt.diff); seg('len', Opt.len); seg('camseg', Opt.cam); seg('gfx', Opt.gfx); seg('shoot', Opt.shoot); $('shoot').hidden = Opt.mode !== 'three'; const cam = Opt.shoot === 'cam';
  $('pick2').hidden = Opt.mode === 'three'; $('a0').style.visibility = $('a1').style.visibility = Opt.mode === 'run' ? 'hidden' : ''; $('opts').hidden = Opt.mode !== 'exh';
  const star = h.pl.slice().sort((a, b) => b.sht - a.sht)[0]; $('info').textContent = Opt.mode === 'exh' ? h.pl.map(p => p.n).join(', ') : Opt.mode === 'run' ? `Game ${Opt.run.g % 5 + 1} of 5, ${DIFF[RUN_DIFF[Opt.run.g % 5]].name} level.${Opt.run.titles ? ' Titles won: ' + Opt.run.titles : ''}` : cam ? `Your real shot, 25 balls in 90 seconds. Best score: ${Opt.best3cam}` : `${star.n} shoots 25 balls in 60 seconds. Best score: ${Opt.best3}`;
  $('play').textContent = Opt.mode === 'three' ? 'Start shooting' : 'Tip off'; for (const i of ['snd', 'snd2']) $(i).textContent = Opt.snd ? 'Sound on' : 'Sound off';
}
function drawKeys() {
  $('keys').innerHTML = (UI.touch ? [['Stick', 'Move. Push it to the edge to sprint'], ['Shoot', 'Hold and release. On defence it jumps to block or rebound'], ['Pass', 'Throws where the stick points. On defence it switches player'], ['Move', 'Crossover, or a spin at full sprint. On defence it steals']] : [['WASD or arrows', 'Move'], ['Shift', 'Sprint'], ['Space', 'Hold and release to shoot. On defence, jump to block or rebound'], ['E or J', 'Pass. On defence, switch player'], ['F or K', 'Crossover, or a spin at full sprint. On defence, steal'], ['C', 'Change camera'], ['Esc or P', 'Pause'], ['Gamepad', 'Left stick, RT sprint, X shoot, A pass, B move']]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
}

const callQ = []; let callT = 0;
function call(t, sub = '', pri = 1) { if (callT > 0 && pri < (call.pri || 0)) return; call.pri = pri; callT = 1.5; const e = $('call'); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
function tipAt(txt, col, x, y, z) { const v = new THREE.Vector3(x, y, z).project(R.cam); const e = $('tip'); e.textContent = txt; e.style.color = col; e.style.left = clamp((v.x * .5 + .5) * R.cssW, 60, R.cssW - 60) + 'px'; e.style.top = clamp((-v.y * .5 + .5) * R.cssH, 110, R.cssH - 40) + 'px'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

let boardT = 0;
function updateHUD(dt) {
  callT -= dt; if (S.phase === 'menu') return; const three = S.mode === 'three', p = PL[S.ctrl];
  setTxt('ph', S.score[0]); if (UI.last.s0 !== S.score[0]) { if (UI.last.s0 !== undefined && S.score[0]) popIt('ph'); UI.last.s0 = S.score[0]; } if (!three) { setTxt('pa', S.score[1]); if (UI.last.s1 !== S.score[1]) { if (S.score[1]) popIt('pa'); UI.last.s1 = S.score[1]; } }
  const clk = fmtClock(Math.max(0, S.clock)); setTxt('clk', clk); setTxt('qt', three ? 'Rack ' + (Math.min(4, S.rack) + 1) : S.q > S.qn ? 'OT' : 'Q' + S.q); setTxt('sc', three ? String(S.left) : String(Math.max(0, Math.ceil(S.shot)))); $('sc').classList.toggle('low', !three && S.shot < 4 && S.phase === 'live');
  setTxt('no', p.d.no); setTxt('nm', p.d.n); $('hot').hidden = !p.heat; $('tb').firstChild.style.transform = `scaleX(${p.heat ? 1 : p.st.toFixed(3)})`; $('tb').firstChild.style.background = p.heat ? '#ff6a2a' : p.st < .2 ? '#ff5340' : '#fff';
  const ctl = UI.touch && !Rep.on && ['tip', 'live', 'inbound', 'buzz', 'three'].includes(S.phase); if (UI.last.ctl !== ctl) { UI.last.ctl = ctl; $('touch').hidden = !ctl; } $('me').hidden = S.phase === 'intro' || S.phase === 'over' || S.phase === 'over3';
  if (ctl) { const off = offTeam() === 0 || three; if (UI.last.off !== off) { UI.last.off = off; const L = off ? ['Shoot', 'Pass', 'Move'] : ['Block', 'Switch', 'Steal'];['bS', 'bP', 'bM'].forEach((b, i) => { $(b).lastElementChild.textContent = L[i]; }); } $('bP').hidden = $('bM').hidden = $('zone').hidden = $('stick').hidden = three; }
  boardT -= dt; if (boardT <= 0) { boardT = S.clock < 10 ? .1 : .33; const key = clk + S.score + Math.ceil(S.shot) + S.q + (UI.jmsg || ''); if (key !== UI.last.bk) { UI.last.bk = key; paintBoards({ home: S.teams[0], away: S.teams[1], score: S.score, clock: clk, q: three ? '3PT' : S.q > S.qn ? 'OT' : 'Q' + S.q, shot: three ? S.left : Math.max(0, Math.ceil(S.shot)), msg: UI.jmsg }); } }
}
const popIt = id => { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
const wipe = () => { const w = $('wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); };

// ---------- results
function results() {
  const el = $('resin'), T = S.teams, w = S.score[0] > S.score[1], run = Opt.mode === 'run'; let head = w ? pick(['You win', 'Winners', 'Ball game']) : 'You lose', note = '';
  if (run) { if (w) { Opt.run.g++; if (Opt.run.g % 5 === 0) { Opt.run.titles++; head = 'Champions'; note = `The ${T[0].name} win the title. Five games, five wins.`; } else note = `Next up: the ${TEAMS[runOrder()[Opt.run.g % 5]].name}, ${DIFF[RUN_DIFF[Opt.run.g % 5]].name} level.`; } else note = 'Same opponent next time. The run is still alive.'; saveOpt(); }
  const row = p => `<tr><td>${p.d.n}</td><td>${p.stats.pts}</td><td>${p.stats.reb}</td><td>${p.stats.ast}</td><td>${p.stats.stl}</td><td>${p.stats.blk}</td><td>${p.stats.fgm}/${p.stats.fga}</td></tr>`, mvp = PL.slice().sort((a, b) => val(b) - val(a))[0];
  el.innerHTML = `<h2>${head}</h2><div class="fs"><div>${T[0].name}<b>${S.score[0]}</b></div><div>${T[1].name}<b>${S.score[1]}</b></div></div><p>${note ? note + ' ' : ''}Player of the game: ${mvp.d.n}, ${mvp.stats.pts} points${mvp.stats.dnk ? ` and ${mvp.stats.dnk} dunk${mvp.stats.dnk > 1 ? 's' : ''}` : ''}.</p><table><tr><th>Player</th><th>Pts</th><th>Reb</th><th>Ast</th><th>Stl</th><th>Blk</th><th>FG</th></tr>${PL.map((p, i) => row(p).replace('<tr>', i === 3 ? '<tr class="t2">' : '<tr>')).join('')}</table><button class="go" id="again">${run ? w ? 'Next game' : 'Try again' : 'Rematch'}</button><button class="alt" id="tomenu">Back to menu</button>`;
  $('res').hidden = false; $('again').onclick = () => { $('res').hidden = true; startGame(); }; $('tomenu').onclick = () => { $('res').hidden = true; toMenu(); };
}
const val = p => p.stats.pts + p.stats.reb * 1.1 + p.stats.ast * 1.4 + p.stats.stl * 2 + p.stats.blk * 2 + (S.score[p.team] > S.score[1 - p.team] ? 4 : 0);
function results3() {
  const s = S.score[0], bk = Cam.on ? 'best3cam' : 'best3', nb = s > Opt[bk]; if (nb) { Opt[bk] = s; saveOpt(); } const tier = s >= 24 ? 'Unreal' : s >= 19 ? 'Sharpshooter' : s >= 14 ? 'Solid night' : s >= 8 ? 'Warming up' : 'Cold hands';
  $('resin').innerHTML = `<h2>${tier}</h2><div class="fs"><div>Your score<b>${s}</b></div><div>Best<b>${Opt[bk]}</b></div></div><p>${nb ? 'New personal best. ' : ''}${S.made} of 25 shots made. A perfect round is 30, because the last ball on each rack counts double.</p>${Cam.on ? `<p style="font-size:13px">${Cam.report()}</p>` : ''}<button class="go" id="again">Shoot again</button><button class="alt" id="tomenu">Back to menu</button>`;
  $('res').hidden = false; $('again').onclick = () => { $('res').hidden = true; if (Cam.on) Cam.open(); else startGame(); }; $('tomenu').onclick = () => { $('res').hidden = true; toMenu(); };
}

// ---------- input
const keys = {}; let stick = null, padPrev = [];
function setTouch(v) { if (UI.touch === v) return; UI.touch = v; $('touch').hidden = !v || S.phase === 'menu'; UI.last.off = UI.last.ctl = undefined; drawKeys(); }
function act(k, down) { if (down) { if (Cine.skip()) return; if (k === 's') { Inp.shoot = true; Inp.sDown = true; Inp.sUp = false; } else if (k === 'p') Inp.pDown = true; else Inp.mDown = true; } else if (k === 's') { if (Inp.shoot) Inp.sUp = true; Inp.shoot = false; } }
function pauseGame(v) { if (S.phase === 'menu' || !$('res').hidden) return; UI.paused = v; $('paused').hidden = !v; Snd.suspend(v); if (v) { drawMenu(); Cam.pausedAt = performance.now(); $('caminfo').textContent = Cam.on ? Cam.report() : ''; } else Cam.resume(); clearEdges(); Inp.shoot = false; for (const k in keys) keys[k] = false; }
const begin = () => Opt.mode === 'three' && Opt.shoot === 'cam' ? Cam.open() : startGame();
function initUI() {
  Snd.set(Opt.snd);
  const on = (id, f) => { $(id).onclick = e => { Snd.init(); Snd.set(Opt.snd); f(e); }; };
  const cyc = (k, d) => { Snd.ui(); do Opt[k] = (Opt[k] + d + TEAMS.length) % TEAMS.length; while (k === 'away' && Opt.away === Opt.home); saveOpt(); drawMenu(); if (k === 'home') menuTeam(); };
  on('h0', () => cyc('home', -1)); on('h1', () => cyc('home', 1)); on('a0', () => cyc('away', -1)); on('a1', () => cyc('away', 1));
  const seg = (id, k, num) => { for (const b of $(id).children) b.onclick = () => { Snd.init(); Snd.ui(); Opt[k] = num ? +b.dataset.v : b.dataset.v; saveOpt(); drawMenu(); if (k === 'gfx') applyGfx(); if (k === 'cam') Cine.snap = true; }; }; seg('mode', 'mode'); seg('diff', 'diff', 1); seg('len', 'len', 1); seg('camseg', 'cam'); seg('gfx', 'gfx'); seg('shoot', 'shoot');
  on('play', () => { Snd.ui(1); if (!Opt.seen) { Opt.seen = true; saveOpt(); $('help').hidden = false; UI.after = begin; } else begin(); });
  on('camcancel', () => { Cam.close(); if (S.phase !== 'menu') toMenu(); }); on('camretry', () => Cam.open()); on('camtap', () => { Cam.close(); Opt.shoot = 'tap'; saveOpt(); drawMenu(); $('res').hidden = true; startGame(); });
  on('how', () => { $('help').hidden = false; UI.after = null; }); on('how2', () => { $('help').hidden = false; UI.after = null; }); on('helpx', () => { $('help').hidden = true; const f = UI.after; UI.after = null; f && f(); });
  const snd = () => { Opt.snd = !Opt.snd; Snd.set(Opt.snd); saveOpt(); drawMenu(); }; on('snd', snd); on('snd2', snd); on('pause', () => pauseGame(true)); on('resume', () => pauseGame(false)); on('quit', () => { pauseGame(false); toMenu(); });
  // touch
  const z = $('zone'), st = $('stick'), nub = st.firstChild, RAD = 52; z.addEventListener('pointerdown', e => { if (stick) return; Snd.init(); z.setPointerCapture(e.pointerId); const r = { x: clamp(e.clientX, 74, innerWidth * .5), y: clamp(e.clientY, 74, innerHeight - 74) }; stick = { id: e.pointerId, ...r }; st.style.left = r.x + 'px'; st.style.bottom = innerHeight - r.y + 'px'; mv(e); e.preventDefault(); });
  const mv = e => { if (!stick || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = hyp(dx, dy); if (l > RAD * 1.35) { const k = (l - RAD * 1.35) / l; stick.x += dx * k; stick.y += dy * k; st.style.left = stick.x + 'px'; st.style.bottom = innerHeight - stick.y + 'px'; dx = e.clientX - stick.x; dy = e.clientY - stick.y; } const m = Math.min(1, hyp(dx, dy) / RAD), a = Math.atan2(dy, dx); Inp.tx = Math.cos(a) * m; Inp.ty = -Math.sin(a) * m; Inp.tt = hyp(dx, dy) > RAD * .93; st.classList.toggle('tb', Inp.tt); nub.style.transform = `translate(${Math.cos(a) * m * RAD}px,${Math.sin(a) * m * RAD}px)`; };
  const upS = e => { if (!stick || e.pointerId !== stick.id) return; stick = null; Inp.tx = Inp.ty = 0; Inp.tt = false; st.classList.remove('tb'); nub.style.transform = ''; st.style.left = st.style.bottom = ''; }; z.addEventListener('pointermove', mv); z.addEventListener('pointerup', upS); z.addEventListener('pointercancel', upS); z.addEventListener('lostpointercapture', upS);
  for (const [id, k] of [['bS', 's'], ['bP', 'p'], ['bM', 'm']]) { const b = $(id); b.addEventListener('pointerdown', e => { Snd.init(); b.setPointerCapture(e.pointerId); b.classList.add('dn'); act(k, true); e.preventDefault(); }); const u = () => { if (!b.classList.contains('dn')) return; b.classList.remove('dn'); act(k, false); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('lostpointercapture', u); }
  $('view').addEventListener('pointerdown', e => { Snd.init(); if (e.pointerType === 'touch') setTouch(true); Cine.skip(); });
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('.sheet')) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const c = e.code, game = S.phase !== 'menu' && $('res').hidden; if (['Escape', 'KeyP'].includes(c)) { if (!$('help').hidden) { $('helpx').click(); return; } if (game) pauseGame(!UI.paused); return; } if (!game || UI.paused || !$('help').hidden) return; if (/^(Arrow|Space|Key[WASDEFJKC]|Shift)/.test(c)) { e.preventDefault(); setTouch(false); document.activeElement?.blur?.(); } keys[c] = true; if (c === 'Space') act('s', true); if (c === 'KeyE' || c === 'KeyJ') act('p', true); if (c === 'KeyF' || c === 'KeyK') act('m', true); if (c === 'KeyC') { Opt.cam = camMode() === 'side' ? 'end' : 'side'; saveOpt(); } });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') act('s', false); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (S.phase !== 'menu') pauseGame(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.phase === 'menu') Snd.suspend(true); else pauseGame(true); } else if (!UI.paused) Snd.suspend(false); });
  drawKeys(); drawMenu();
}
function readInput() {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), t = keys.ShiftLeft || keys.ShiftRight; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } if (Inp.tx || Inp.ty) { x = Inp.tx; y = Inp.ty; t = Inp.tt; }
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.mapping === 'standard') : null; if (gp) { const gx = gp.axes[0], gy = -gp.axes[1]; if (hyp(gx, gy) > .22) { x = gx; y = gy; setTouch(false); } const b = i => gp.buttons[i]?.pressed; if (b(7) || b(5)) t = true; [[2, 's'], [0, 'p'], [1, 'm']].forEach(([i, k]) => { if (b(i) !== !!padPrev[i]) { padPrev[i] = b(i); if (S.phase !== 'menu' && !UI.paused) act(k, b(i)); } }); if (b(9) && !padPrev[9]) pauseGame(!UI.paused); padPrev[9] = b(9); }
  Inp.turbo = !!t; const m = R.cam.matrixWorld.elements; let fx = -m[8], fz = -m[10]; const fl = hyp(fx, fz) || 1; fx /= fl; fz /= fl; if (Cine.fwd) { fx = Cine.fwd[0]; fz = Cine.fwd[1]; } Inp.wx = fx * y - fz * x; Inp.wz = fz * y + fx * x;
}
