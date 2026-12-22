// Turns arm positions into shots. Heights are measured from the shoulders, in torso lengths, so distance from the
// camera does not matter: hands at the waist are about -1, at the shoulders 0, and straight overhead about 1.
class ShotDetector {
  constructor() { this.level = .7; this.tempo = 0; this.scale = 0; this.reset(); }
  reset() { this.state = 'lost'; this.trace = []; this.last = null; this.seen = 0; }
  get calibrated() { return this.tempo > 0; }

  // pts: nose, then shoulders, elbows, wrists and hips as left, right pairs. t in ms. Returns an event or null.
  feed(t, pts) {
    const h = pts && this.height(pts);
    if (h === null || h === undefined || h === false) { if (t - this.seen > 500 && this.state !== 'lost') { const up = this.state === 'up'; this.state = 'lost'; this.last = null; return up ? { type: 'cancel' } : null; } return null; }
    this.seen = t; const a = this.last, b = this.last = { t, h }; this.h = h;
    if (this.state === 'lost' || this.state === 'down') { if (h < -.1) this.state = 'ready'; return null; } // hands must drop before the next shot
    if (this.state === 'ready') {
      if (h < 0 || !a) return null; this.state = 'up'; this.done = false; const t0 = cross(a, b, 0); this.trace = [{ t: t0, h: 0 }, b]; this.t0 = t0; this.gap = b.t - a.t;
      return this.release() || { type: 'start' };
    }
    this.trace.push(b);
    if (h < -.1) { this.state = 'ready'; const tr = this.trace, peak = Math.max(...tr.map(q => q.h)); return this.done ? { type: 'finish', trace: tr, peak } : peak > .4 ? { type: 'finish', trace: tr, peak, short: true } : { type: 'cancel' }; }
    if (t - this.t0 > 2500 && !this.done) { this.state = 'down'; return { type: 'cancel' }; }
    return this.release();
  }
  release() { if (this.done) return null; const T = timeTo(this.trace, this.level); if (T === null) return null; this.done = true; const n = this.trace.length; return { type: 'release', ms: T - this.t0, err: .3 * Math.hypot(this.gap, this.trace[n - 1].t - this.trace[n - 2].t) }; }

  height(p) {
    const [, sl, sr, , , wl, wr, hl, hr] = p, ok = q => q.v > .5; if (!ok(sl) || !ok(sr)) return null;
    const sx = (sl.x + sr.x) / 2, sy = (sl.y + sr.y) / 2, wide = Math.hypot(sl.x - sr.x, sl.y - sr.y) * 1.4, tall = ok(hl) && ok(hr) ? Math.hypot((hl.x + hr.x) / 2 - sx, (hl.y + hr.y) / 2 - sy) : 0, s = Math.max(wide, tall);
    this.scale = this.scale && Math.abs(s / this.scale - 1) < .6 ? this.scale + (s - this.scale) * .1 : s;
    const w = [wl, wr].filter(q => q.v > .3); if (!w.length) return null;
    return (sy - Math.min(...w.map(q => q.y))) / this.scale;
  }

  // Learn how high and how fast this player shoots.
  calibrate(shots) {
    this.level = Math.min(.95, Math.max(.35, median(shots.map(s => s.peak)) * .8));
    const ms = shots.map(s => timeTo(s.trace, this.level)).map((t, i) => t === null ? null : t - shots[i].trace[0].t).filter(v => v !== null);
    this.past = ms; this.tempo = Math.min(1500, Math.max(120, median(ms))); return this.tempo;
  }
  // How this shot compares with the player's own rhythm: 0 is on it, +.2 is 20% slow. The rhythm is the middle of their
  // last few shots, so it follows them when real shots run faster or slower than practice. err is how far the camera's
  // frame rate could have put the timing out, in ms, which is not held against the player.
  judge(ms, err = 0) {
    const off = ms / this.tempo - 1, slack = Math.min(.3, err / this.tempo);
    this.past = [...this.past, ms].slice(-5); this.tempo = Math.min(1500, Math.max(120, median(this.past)));
    return Math.sign(off) * Math.max(0, Math.abs(off) - slack);
  }
}
const cross = (a, b, h) => b.h === a.h ? b.t : a.t + (b.t - a.t) * Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h)));
const timeTo = (tr, h) => { for (let i = 1; i < tr.length; i++) if (tr[i].h >= h && tr[i - 1].h < h) return cross(tr[i - 1], tr[i], h); return null; };
const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
if (typeof module === 'object') module.exports = { ShotDetector };
