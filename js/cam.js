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
      this.on = true; $('camdots').hidden = false; this.dots(); this.prompt(); this.loop(run);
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
  async resume() { if (!this.on) return; const live = this.stream?.getVideoTracks()[0]?.readyState === 'live'; try { if (!live) this.stream = null; await this.start(); } catch { this.close(); call('Camera lost', 'Use the Shoot button', 3); } },

  loop(run) {
    const next = () => { if (run !== this.run) return; const v = this.video; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((_, m) => step(m.mediaTime * 1000)); else requestAnimationFrame(() => { const t = v.currentTime * 1000; if (t !== this.lastT) step(t); else next(); }); };
    const step = t => { if (run !== this.run) return; this.lastT = t; if (!this.busy && !UI.paused) this.send(t); next(); };
    next();
  },
  send(t) {
    const v = this.video; if (!v.videoWidth) return; const k = Math.min(1, 320 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
    if (!this.grab || this.grab.canvas.width !== w || this.grab.canvas.height !== h) { const c = document.createElement('canvas'); c.width = w; c.height = h; this.grab = c.getContext('2d', { willReadFrequently: true }); $('camlines').setAttribute('viewBox', `0 0 ${w} ${h}`); }
    this.grab.drawImage(v, 0, 0, w, h); const buf = this.grab.getImageData(0, 0, w, h).data.buffer; this.busy = true; this.worker.postMessage({ buf, w, h, t, now: performance.now() }, [buf]);
  },
  result(d) {
    this.busy = false; if (!this.on) return; if (d.error) { this.close(); call('Tracking stopped', 'Use the Shoot button', 3); return; }
    const e = this.det.feed(d.t, d.pts); this.draw(d.pts); if (this.practice) this.rehearse(e); else if (S.mode === 'three' && S.phase === 'three' && !UI.paused) this.play(e);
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
  begin() { this.practice = null; $('camset').hidden = true; $('camhud').append($('camfeed')); $('camhud').hidden = false; startGame(); },

  // ---- in the contest
  play(e) {
    if (!e) return; const p = PL[0]; S.rate = IDEAL * SHOT_T * 1000 / this.det.tempo;
    if (e.type === 'start') { this.live = S.go >= 0 && !S.done && ball.st === 'held' && !p.act; if (this.live) act('s', true); }
    else if (e.type === 'release') { if (this.live) { Inp.sk = clamp(IDEAL + this.det.judge(e.ms) * .22, .4, 1.08); act('s', false); } else if (S.go >= 0 && !S.done && S.left > 0) call('Too soon', 'Wait for the ball', 1); this.live = false; }
    else if (e.type === 'cancel' && this.live || e.type === 'finish' && e.short && this.live) { Inp.sCancel = true; Inp.shoot = false; this.live = false; }
  }
};
