// Every sound is synthesised here; nothing is loaded.
const Snd = (() => {
  let c, out, noise, crowd, beatOn = false, beatT = 0, beatI = 0, on = true, music = true, stompT = 0; const last = {};
  const now = () => c.currentTime, gate = (k, t) => { const n = performance.now(); if (n - (last[k] || 0) < t) return true; last[k] = n; return false; };
  const env = (g, t, a, v, d, end = .0001) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, .0002), t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); };
  function tone(f0, f1, v, d, type = 'sine', a = .002, t = now(), dst = out) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + d); env(g, t, a, v, d); o.connect(g).connect(dst); o.start(t); o.stop(t + a + d + .05); return o; }
  function hiss(f, q, v, d, type = 'bandpass', a = .003, t = now(), f2, dst = out) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + a + d); b.Q.value = q; env(g, t, a, v, d); s.connect(b).connect(g).connect(dst); s.start(t, Math.random() * 2); s.stop(t + a + d + .05); }
  const api = {
    get on() { return on; }, get ready() { return !!c; },
    init() {
      if (c) { if (c.state === 'suspended') c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { c = new AC(); } catch { return; }
      const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; out = c.createGain(); out.gain.value = on ? .85 : 0; out.connect(cp).connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .72 + w * .28; d[i] = b * 1.6; }
      // crowd bed: three vowel-shaped bands
      crowd = c.createGain(); crowd.gain.value = .05; crowd.connect(out); [[420, .8, 1], [900, 1.1, .7], [2100, 1.4, .28]].forEach(([f, q, v], i) => { const s = c.createBufferSource(), bq = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = .62 + i * .17; bq.type = 'bandpass'; bq.frequency.value = f; bq.Q.value = q; g.gain.value = v; l.frequency.value = .17 + i * .13; lg.gain.value = v * .3; l.connect(lg).connect(g.gain); l.start(); s.connect(bq).connect(g).connect(crowd); s.start(0, i); });
    },
    toggle() { on = !on; if (c) out.gain.setTargetAtTime(on ? .85 : 0, now(), .05); return on; }, set(v) { on = v; if (c) out.gain.value = v ? .85 : 0; },
    suspend(v) { if (c) v ? c.suspend() : c.resume(); },
    crowd(h, dt) { if (!c) return; crowd.gain.setTargetAtTime(.035 + h * h * .26, now(), .25); this.beat(); },
    bounce(v = 3) { if (!c || gate('b', 45)) return; const k = clamp(v / 6, .12, 1); tone(168, 62, .5 * k, .11); tone(420, 210, .12 * k, .05, 'triangle'); hiss(1800, .8, .09 * k, .03); },
    swish() { if (!c) return; hiss(3400, .7, .5, .2, 'bandpass', .012, now(), 1500); hiss(6500, .6, .2, .13, 'highpass', .01); },
    rim(v = 3) { if (!c || gate('r', 60)) return; const k = clamp(v / 6, .1, 1); [[438, .22], [911, .16], [1390, .11], [2230, .06]].forEach(([f, a]) => tone(f * rnd(.985, 1.015), f * .99, a * k, .34, 'triangle')); hiss(2600, 1, .12 * k, .04); },
    board(v = 3) { if (!c || gate('bd', 80)) return; const k = clamp(v / 7, .15, 1); tone(205, 120, .4 * k, .16, 'triangle'); hiss(700, 1.2, .22 * k, .07); },
    slam() { if (!c) return; tone(120, 34, .95, .42); tone(260, 80, .4, .2, 'square'); this.rim(8); hiss(900, .7, .5, .2); [310, 523, 787].forEach(f => tone(f, f * .97, .1, .75, 'triangle')); },
    squeak() { if (!c || gate('sq', 210)) return; const t = now(), f = rnd(1500, 2500), o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(1.12, 1.35), t + .05); o.frequency.linearRampToValueAtTime(f * .92, t + .1); b.type = 'bandpass'; b.frequency.value = f * 1.4; b.Q.value = 5; env(g, t, .008, .045, .085); o.connect(b).connect(g).connect(out); o.start(t); o.stop(t + .15); },
    whoosh(v = .2) { if (c) hiss(700, .9, v, .16, 'bandpass', .05, now(), 1900); },
    smack() { if (!c) return; tone(240, 85, .6, .13, 'triangle'); hiss(1700, .6, .5, .07); },
    whistle() { if (!c) return; const t = now(); for (const [s, d] of [[0, .42]]) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2750; l.frequency.value = 38; lg.gain.value = 130; l.connect(lg).connect(o.frequency); env(g, t + s, .015, .07, d); o.connect(g).connect(out); o.start(t + s); l.start(t + s); o.stop(t + s + d + .1); l.stop(t + s + d + .1); } },
    buzzer() { if (!c) return; const t = now(); for (const f of [186, 233, 279]) { const o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 1500; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.setValueAtTime(.16, t + 1.05); g.gain.exponentialRampToValueAtTime(.0001, t + 1.25); o.connect(b).connect(g).connect(out); o.start(t); o.stop(t + 1.3); } },
    cheer(v = .6) { if (!c) return; const t = now(); [[520, 1, .9], [980, 1.2, .7], [1750, 1.2, .4], [3000, 1, .18]].forEach(([f, q, a]) => hiss(f, q, a * v * .55, 2.2 + v, 'bandpass', .22, t + rnd(.05), f * 1.12)); for (let i = 0; i < 3 * v; i++) { const s = t + rnd(.2, 1.4), f = rnd(1300, 2100); tone(f, f * rnd(1.2, 1.6), .018 * v, .3, 'sine', .04, s); } },
    groan(v = .4) { if (!c) return; const t = now(); [[400, 1.3, 1], [760, 1.5, .6]].forEach(([f, q, a]) => hiss(f * 1.15, q, a * v * .5, 1.2, 'bandpass', .15, t, f * .72)); },
    perfect() { if (!c) return; const t = now(); [784, 1175, 1568].forEach((f, i) => tone(f, f, .1, .22, 'sine', .004, t + i * .045)); },
    heat() { if (!c) return; hiss(300, .5, .7, .7, 'lowpass', .15, now(), 2600); [220, 277, 330, 440].forEach((f, i) => tone(f, f, .11, .5, 'sawtooth', .01, now() + i * .07)); },
    ui(k = 0) { if (!c) return; tone([520, 700, 380][k], [620, 1040, 300][k], .1, .07, 'triangle'); },
    count(n) { if (c) tone(n ? 440 : 880, n ? 440 : 880, .2, n ? .16 : .5, 'square'); },
    organ(i = 0) { if (!c) return; const L = [[[392, 0], [523, .16], [659, .32], [784, .48], [659, .8], [784, .96]], [[523, 0], [523, .18], [523, .36], [659, .54], [587, .8], [698, .98], [784, 1.16]], [[330, 0], [392, .14], [440, .28], [392, .42], [523, .56], [523, .84]]][i % 3], t = now() + .05; for (const [f, s] of L) for (const [m, v] of [[1, .07], [2, .035], [3, .018], [.5, .04]]) tone(f * m, f * m, v, .24, 'sine', .012, t + s); },
    stomp(t) { tone(82, 40, .5, .16, 'sine', .004, t); hiss(300, .8, .22, .09, 'bandpass', .004, t); }, clap(t) { for (let i = 0; i < 4; i++) hiss(rnd(1200, 2100), .9, .15, .06, 'bandpass', .002, t + i * .011); },
    chant() { if (!c || now() < stompT) return; const t = now() + .05; this.stomp(t); this.stomp(t + .3); this.clap(t + .6); stompT = t + 1.2; },
    music(v) { beatOn = v; beatI = 0; if (c) beatT = now() + .1; }, setMusic(v) { music = v; },
    beat() { // menu loop, 94 bpm
      if (!beatOn || !music || !on) return; const st = 60 / 94 / 4; if (beatT < now() - .3) beatT = now() + .05;
      while (beatT < now() + .18) { const i = beatI % 64, s = i % 16, bar = i >> 4, t = beatT + (s % 2 ? st * .16 : 0); if ([0, 7, 10].includes(s) || bar === 3 && s === 14) tone(128, 38, .55, .2, 'sine', .003, t); if (s === 4 || s === 12) { this.clap(t); hiss(2200, .7, .2, .12, 'bandpass', .002, t); } if (s % 2 === 0 || bar % 2 && s === 15) hiss(8200, 1, s % 4 === 2 ? .085 : .05, s % 8 === 6 ? .12 : .035, 'highpass', .002, t); const B_ = [55, 55, 65.4, 49][bar]; if ([0, 3, 6, 10, 13].includes(s)) tone(B_ * (s === 13 ? 1.5 : 1), B_, .3, .2, 'triangle', .006, t); if (s === 2 || s === 8 && bar % 2) for (const m of [4, 4.76, 5.99]) tone(B_ * m, B_ * m, .035, .22, 'sawtooth', .01, t); beatT += st; beatI++; }
    }
  }; return api;
})();
