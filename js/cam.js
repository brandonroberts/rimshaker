// Camera shooting for the 3-point contest: opens the camera, follows the player's arms and feeds shots to the game.
const Cam = {
  on: false, det: new ShotDetector(), worker: null, stream: null, run: 0, practice: null, need: 2,
  video: null, busy: false, grab: null, lock: null,

  // Get ready to shoot. The game starts by itself after the practice shots, so nobody has to walk back to the phone.
  async open() {
    const run = ++this.run; this.det.reset(); this.practice = []; this.need = this.det.calibrated ? 1 : 2; $('camset').hidden = false; $('camdots').hidden = true; $('camretry').hidden = true;
    $('camview').append($('camfeed')); $('camhud').hidden = true;
    try {
      this.say('Allow the camera', 'It watches your arms to see when you shoot. The video stays on this device.');
      await this.start(); if (run !== this.run) return;
      this.say('Loading shot tracking', 'About 8 MB, the first time only.'); await this.loadPose(); if (run !== this.run) return;
      this.on = true; this.newStat(); this.times = null; $('camdots').hidden = false; this.dots(); this.prompt(); this.loop(run);
    } catch (e) {
      if (run !== this.run) return; this.close(); $('camset').hidden = false; $('camretry').hidden = false;
      const n = e && e.name; this.say(n === 'NotAllowedError' ? 'The camera is blocked' : n === 'NotFoundError' ? 'No camera found' : n === 'NotReadableError' ? 'The camera is busy' : 'Camera shooting did not start',
        n === 'NotAllowedError' ? 'Allow the camera for this site in your browser settings, then try again.' : n === 'NotFoundError' ? 'Shoot with the button on this device.' : n === 'NotReadableError' ? 'Close other apps that use the camera, then try again.' : String(e && e.message || e));
    }
  },
  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('This browser has no camera support.'), { name: 'NotFoundError' });
    const run = this.run; if (!this.stream) { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); if (run !== this.run) { s.getTracks().forEach(t => t.stop()); return; } this.stream = s; }
    const v = this.video = $('camvid'); v.srcObject = this.stream; await v.play();
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim */ }
  },
  loadPose() {
    return this.pose ||= new Promise((ok, no) => {
      const w = this.worker = new Worker('js/pose-worker.js'), fail = m => { this.pose = null; w.terminate(); no(new Error(m)); };
      w.onerror = e => fail(e.message || 'Shot tracking could not load.');
      w.onmessage = ({ data: d }) => { if (d.ready) { w.onmessage = e => this.result(e.data); ok(); } else if (d.error) fail(d.error); };
    });
  },
  close() { // also turns the camera light off
    this.run++; this.on = false; this.busy = false; this.practice = null; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.video) this.video.srcObject = null;
    this.lock?.release?.().catch(() => { }); this.lock = null; $('camset').hidden = true; $('camhud').hidden = true;
  },
  // Coming back from a pause or another app, where the browser may have taken the camera away.
  async resume() { if (!this.on) return; if (this.stat && this.pausedAt) this.stat.idle += performance.now() - this.pausedAt; this.pausedAt = 0; this.times = null; const live = this.stream?.getVideoTracks()[0]?.readyState === 'live'; try { if (!live) this.stream = null; await this.start(); } catch { this.close(); call('Camera lost', 'Use the Shoot button', 3); } },

  loop(run) {
    const next = () => { if (run !== this.run) return; const v = this.video; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((now, m) => step(this.clock(m, performance.now()))); else requestAnimationFrame(() => { const t = v.currentTime * 1000; if (t !== this.lastT) step(t); else next(); }); };
    const step = t => { if (run !== this.run) return; this.lastT = t; if (!this.busy && !UI.paused) this.send(t); next(); };
    next();
  },
  // Shots are timed to a few hundredths of a second, so do not trust a browser's frame times until they check out
  // against the real clock. In order of preference: media time, capture time, then when the frame reached us.
  clock(m, now) {
    const T = this.times ||= []; T.push([m.mediaTime * 1000, m.captureTime, now]); if (T.length > 30) T.shift();
    const good = i => { if (!T.every(q => Number.isFinite(q[i]))) return false; let bad = 0; for (let k = 1; k < T.length; k++) if (T[k][i] <= T[k - 1][i] || Math.abs(T[k][i] - T[k - 1][i] - T[k][2] + T[k - 1][2]) > 80) bad++; const run = (T[T.length - 1][i] - T[0][i]) / (now - T[0][2]); return bad <= T.length * .2 && run > .85 && run < 1.15; };
    if (T.length >= 10 && this.stat.seen % 10 === 0) { const c = good(0) ? 0 : good(1) ? 1 : 2; if (c !== this.src) { this.src = c; this.det.reset(); } } // a new clock must not land mid-shot
    this.stat.seen++; return T[T.length - 1][this.src];
  },
  src: 0, stat: null,
  newStat() { this.stat = { t0: performance.now(), idle: 0, seen: 0, done: 0, ms: 0, none: 0, hands: 0, torso: 0, start: 0, release: 0, cancel: 0, soon: 0, off: [] }; },
  report() {
    const s = this.stat; if (!s || !s.done) return ''; const sec = (performance.now() - s.t0 - s.idle) / 1000, pc = n => Math.round(n / s.done * 100) + '%', v = this.video;
    return `Tracking: camera ${(s.seen / sec).toFixed(0)} fps, tracked ${(s.done / sec).toFixed(0)} fps, ${Math.round(s.ms / s.done)} ms each, clock ${['media', 'capture', 'arrival'][this.src]}, video ${v?.videoWidth}x${v?.videoHeight}, torso ${Math.round(s.torso / Math.max(1, s.done - s.none))} px, nobody ${pc(s.none)}, hands unclear ${pc(s.hands)}. Shots: started ${s.start}, released ${s.release}, dropped ${s.cancel}, too soon ${s.soon}. Rhythm ${Math.round(this.det.tempo)} ms, reach ${this.det.level.toFixed(2)}, off by ${s.off.map(o => Math.round(o * 100)).join(' ') || 'none'}`;
  },
  send(t) {
    const v = this.video; if (!v.videoWidth) return; const k = Math.min(1, 320 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
    if (!this.grab || this.grab.canvas.width !== w || this.grab.canvas.height !== h) { const c = document.createElement('canvas'); c.width = w; c.height = h; this.grab = c.getContext('2d', { willReadFrequently: true }); $('camlines').setAttribute('viewBox', `0 0 ${w} ${h}`); }
    this.grab.drawImage(v, 0, 0, w, h); const buf = this.grab.getImageData(0, 0, w, h).data.buffer; this.busy = true; this.sent = performance.now(); this.worker.postMessage({ buf, w, h, t, now: performance.now() }, [buf]);
  },
  result(d) {
    this.busy = false; if (!this.on) return; if (d.error) { this.close(); call('Tracking stopped', 'Use the Shoot button', 3); return; }
    const e = this.det.feed(d.t, d.pts), s = this.stat; s.done++; s.ms += performance.now() - this.sent; if (!d.pts) s.none++; else { s.torso += this.det.scale; if (Math.max(d.pts[5].v, d.pts[6].v) < .5) s.hands++; } this.draw(d.pts); if (this.practice) this.rehearse(e); else if (S.mode === 'three' && S.phase === 'three' && !UI.paused) this.play(e);
  },
  draw(p) {
    const f = $('camfeed'), st = this.det.state; f.dataset.s = st; if (!p) { $('camarm').setAttribute('points', ''); return; }
    $('camarm').setAttribute('points', [5, 3, 1, 2, 4, 6].map(i => `${p[i].x.toFixed(1)},${p[i].y.toFixed(1)}`).join(' '));
  },

  // ---- practice shots
  prompt() {
    const lost = this.det.state === 'lost', n = this.need - this.practice.length, key = lost + '/' + n; if (key === this.shown) return; this.shown = key;
    if (lost) this.say('Step back', 'Prop the phone up facing you. Stand about two big steps away, with your head and waist in view and your hands down.');
    else this.say(n === this.need ? n === 1 ? 'Take a practice shot' : 'Take 2 practice shots' : 'One more', 'Bring the ball up, reach high to release, then drop your hands. An imaginary ball is fine.');
  },
  rehearse(e) {
    if (e?.type === 'finish') { this.practice.push(e); Snd.ui(1); this.dots(); if (this.practice.length >= this.need) { this.det.calibrate(this.practice); return this.begin(); } }
    this.prompt();
  },
  dots() { $('camdots').innerHTML = Array.from({ length: this.need }, (_, i) => `<i class="${i < this.practice.length ? 'on' : ''}"></i>`).join(''); },
  say(a, b) { $('camh').textContent = a; $('camp').textContent = b; if (a !== 'Step back') this.shown = this.shown && this.on ? this.shown : ''; },
  begin() { this.practice = null; $('camset').hidden = true; $('camhud').append($('camfeed')); $('camhud').hidden = false; this.newStat(); startGame(); },

  // ---- in the contest
  play(e) {
    if (!e) return; if (e.type in this.stat) this.stat[e.type]++; const p = PL[0]; S.rate = IDEAL * SHOT_T * 1000 / this.det.tempo;
    if (e.type === 'start') { this.live = S.go >= 0 && !S.done && ball.st === 'held' && !p.act; if (this.live) act('s', true); }
    else if (e.type === 'release') { if (this.live) { const off = this.det.judge(e.ms, e.err); this.stat.off.push(off); Inp.sk = clamp(IDEAL + off * .22, .4, 1.08); act('s', false); } else if (S.go >= 0 && !S.done && S.left > 0) { this.stat.soon++; call('Too soon', 'Wait for the ball', 1); } this.live = false; }
    else if (e.type === 'cancel' && this.live || e.type === 'finish' && e.short && this.live) { Inp.sCancel = true; Inp.shoot = false; this.live = false; }
  }
};
