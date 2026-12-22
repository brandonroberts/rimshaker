// Shared helpers, court dimensions and team data.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.73; };
const hyp = Math.hypot;

// Court, in metres. x runs the length, z the width. Team 0 attacks +x.
const CL = 14.325, CW = 7.62, HOOP_X = 12.75, RIM_Y = 3.048, RIM_R = .2286, BALL_R = .121;
const BOARD_X = 13.105, THREE_R = 7.24, CORNER_Z = 6.71, GRAV = 9.81, PGRAV = 12.5;
const hoopX = team => team === 0 ? HOOP_X : -HOOP_X;
const isThree = (x, z, team) => {
  const dx = Math.abs(hoopX(team) - x), side = team === 0 ? 1 : -1;
  if (x * side > CL - 4.27) return Math.abs(z) > CORNER_Z;
  return hyp(dx, z) > THREE_R;
};

// Every team and player here is invented.
// skin, hair style, hair colour, beard, headband, sleeve
const P = (n, no, h, bulk, spd, sht, dnk, def, skin, hair, hc, beard, band, slv) =>
  ({ n, no, h, bulk, spd, sht, dnk, def, skin, hair, hc, beard, band, slv });
const TEAMS = [
  { city: 'Bayport', name: 'Breakers', ab: 'BAY', a: '#0a7f8c', b: '#ffffff', c: '#ff6b4a', motif: 'wave', pl: [
    P('Milo Vance', 3, 1.88, .94, 93, 90, 78, 80, '#8a5a3c', 'fade', '#17110e', 1, 0, 1),
    P('Cass Whitlock', 21, 2.0, 1, 84, 88, 86, 82, '#e2b08c', 'short', '#6b4322', 0, 1, 0),
    P('Tank Osei', 44, 2.13, 1.16, 72, 68, 92, 92, '#6a4430', 'buzz', '#120d0b', 2, 0, 0)] },
  { city: 'Ironwood', name: 'Forge', ab: 'IRN', a: '#e8591a', b: '#23242a', c: '#ffd9a0', motif: 'anvil', pl: [
    P('Dash Kincaid', 1, 1.86, .95, 95, 82, 84, 82, '#74492f', 'dreads', '#1a120d', 1, 1, 0),
    P('Boone Hartley', 17, 2.02, 1.08, 80, 84, 88, 86, '#d9a27c', 'bun', '#3a2415', 2, 0, 1),
    P('Goliath Reyes', 50, 2.16, 1.2, 68, 64, 95, 94, '#a8714b', 'bald', '#1a120d', 2, 0, 0)] },
  { city: 'Crestline', name: 'Owls', ab: 'CRE', a: '#6b1f4f', b: '#f6e7cd', c: '#f2b33d', motif: 'owl', pl: [
    P('Nico Farrow', 11, 1.9, .94, 88, 96, 74, 78, '#c98d64', 'short', '#20140d', 0, 0, 1),
    P('Theo Brandt', 8, 2.01, .98, 82, 95, 80, 80, '#ecc3a3', 'afro', '#a2562a', 0, 1, 0),
    P('Silas Crane', 33, 2.14, 1.06, 74, 82, 84, 90, '#7d5038', 'hightop', '#140e0b', 1, 0, 1)] },
  { city: 'Volt City', name: 'Surge', ab: 'VLT', a: '#ffcc12', b: '#17181c', c: '#ffffff', motif: 'bolt', pl: [
    P('Jax Underhill', 0, 1.85, .92, 98, 86, 88, 78, '#66412d', 'mohawk', '#d8b04a', 0, 0, 0),
    P('Remy Laurent', 24, 1.98, .98, 92, 84, 94, 80, '#93603f', 'afro', '#1b130f', 1, 1, 1),
    P('Omari Finch', 55, 2.09, 1.08, 80, 72, 93, 86, '#5c3a29', 'fade', '#0f0b09', 1, 0, 0)] },
  { city: 'Northgate', name: 'Frost', ab: 'NOR', a: '#8fd3f2', b: '#12305c', c: '#ffffff', motif: 'flake', pl: [
    P('Lev Marchetti', 7, 1.91, .97, 86, 92, 76, 88, '#efc9ac', 'bun', '#c99a55', 1, 1, 0),
    P('Ansel Pike', 14, 2.03, 1.02, 82, 86, 84, 92, '#b57c56', 'fade', '#1d140f', 0, 0, 1),
    P('Bjorn Tolliver', 35, 2.17, 1.18, 70, 70, 88, 97, '#e9bd9c', 'short', '#d3b06a', 2, 0, 0)] },
  { city: 'Redstone', name: 'Racers', ab: 'RED', a: '#c4192b', b: '#ffffff', c: '#1c1c22', motif: 'wing', pl: [
    P('Zeke Dunmore', 5, 1.89, .96, 96, 88, 90, 86, '#7a4d34', 'dreads', '#d9b25c', 1, 0, 1),
    P('Malik Stroud', 23, 2.02, 1.04, 90, 90, 96, 88, '#6b432b', 'buzz', '#120d0a', 0, 1, 0),
    P('Wes Granger', 41, 2.15, 1.14, 78, 78, 94, 95, '#c78f69', 'hightop', '#241710', 2, 0, 0)] },
];
// Bright grounds take dark lettering.
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
const inkOn = h => lum(h) > .55 ? '#15151a' : '#ffffff';
const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f(n >> 8 & 255) << 8) + f(n & 255)).toString(16).slice(1); };

// Team emblem, drawn centred in a unit circle scaled by r.
function drawMotif(g, motif, r, col, col2) {
  g.save(); g.fillStyle = col; g.strokeStyle = col; g.lineJoin = 'round'; g.lineCap = 'round';
  const poly = pts => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r)); g.closePath(); g.fill(); };
  if (motif === 'wave') {
    for (let k = 0; k < 3; k++) {
      const y = (-.3 + k * .36) * r; g.lineWidth = r * .17; g.beginPath(); g.moveTo(-.78 * r, y + .1 * r);
      g.bezierCurveTo(-.5 * r, y - .42 * r, -.2 * r, y - .3 * r, 0, y); g.bezierCurveTo(.2 * r, y + .3 * r, .5 * r, y + .25 * r, .78 * r, y - .14 * r); g.stroke();
    }
  } else if (motif === 'anvil') {
    poly([[-.8, -.36], [.62, -.36], [.62, -.08], [.24, .06], [.18, .34], [.46, .46], [.46, .62], [-.46, .62], [-.46, .46], [-.18, .34], [-.22, .06], [-.5, -.04]]);
    g.fillStyle = col2; poly([[-.05, -.92], [.14, -.62], [.42, -.74], [.2, -.46], [-.24, -.46]]);
  } else if (motif === 'owl') {
    poly([[-.72, -.72], [-.3, -.46], [0, -.52], [.3, -.46], [.72, -.72], [.7, .2], [.36, .66], [0, .8], [-.36, .66], [-.7, .2]]);
    for (const s of [-1, 1]) { g.fillStyle = col2; g.beginPath(); g.arc(s * .3 * r, -.06 * r, .25 * r, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(s * .27 * r, -.06 * r, .12 * r, 0, TAU); g.fill(); }
    g.fillStyle = col2; poly([[-.1, .16], [.1, .16], [0, .4]]);
  } else if (motif === 'bolt') poly([[.2, -.92], [-.56, .14], [-.08, .14], [-.24, .92], [.56, -.22], [.08, -.22]]);
  else if (motif === 'flake') {
    g.lineWidth = r * .12; for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -.86 * r); g.moveTo(-.2 * r, -.74 * r); g.lineTo(0, -.52 * r); g.lineTo(.2 * r, -.74 * r); g.stroke(); g.restore(); }
  } else { for (let k = 0; k < 3; k++) poly([[-.84 + k * .16, -.5 + k * .36], [.86 - k * .2, -.5 + k * .36], [.62 - k * .2, -.26 + k * .36], [-.6 + k * .16, -.26 + k * .36]]); }
  g.restore();
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', Fix.tex ? { willReadFrequently: true } : undefined)]; };
const FONT_D = '"Big Shoulders Display", "Saira Condensed", Impact, sans-serif', FONT_U = '"Saira Condensed", "Arial Narrow", Arial, sans-serif';

// Tiny event bus so the simulation never touches graphics or sound.
const Bus = { h: {}, on(e, f) { (this.h[e] ||= []).push(f); }, emit(e, d) { (this.h[e] || []).forEach(f => f(d)); } };
