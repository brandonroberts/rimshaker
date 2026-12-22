// Player bodies: lofted geometry, painted 1024 atlas, flat 17-bone rig posed by IK.
const B = { hip: 0, spine: 1, chest: 2, neck: 3, head: 4, lua: 5, lfa: 6, lh: 7, rua: 8, rfa: 9, rh: 10, lth: 11, lsh: 12, lf: 13, rth: 14, rsh: 15, rf: 16 };
const LEN = { ua: .33, fa: .31, th: .47, sh: .46, sx: .226, hx: .105 };
const BIND = [[0, 1.04, 0], [0, 1.18, 0], [0, 1.34, 0], [0, 1.64, 0], [0, 1.72, .01],
  [.226, 1.565, 0], [.226, 1.235, 0], [.226, .925, 0], [-.226, 1.565, 0], [-.226, 1.235, 0], [-.226, .925, 0],
  [.105, 1.02, 0], [.105, .55, 0], [.105, .09, 0], [-.105, 1.02, 0], [-.105, .55, 0], [-.105, .09, 0]];
const SW = { skin: 0, lip: 1, hair: 2, shoe: 3, shoe2: 4, sole: 5, sock: 6, band: 7, sleeve: 8, shorts: 9, trim: 10, dark: 11 };

class GeoB {
  constructor() { this.p = []; this.uv = []; this.si = []; this.sw = []; this.m = []; this.n = []; this.ix = []; }
  sw_(i) { return [(i * 64 + 32) / 1024, 1 - 992 / 1024]; }
  // rings: {c:[x,y,z], rx, rz, e, w:[[bone,w],..]|fn(a), r:rough, o:ao, v, s:swatch, fn(a)->scale}
  loft(rings, seg, o = {}) {
    const base = this.p.length / 3, part = { from: base }, ax = o.axis || 'y';
    rings.forEach((g, i) => {
      for (let j = 0; j <= seg; j++) {
        const u = j / seg, a = -Math.PI / 2 + u * TAU, sa = Math.sin(a), ca = Math.cos(a), e = 2 / (g.e || 2);
        const X = -Math.sign(sa) * Math.pow(Math.abs(sa), e) * g.rx, Z = -Math.sign(ca) * Math.pow(Math.abs(ca), e) * g.rz, f = g.fn ? g.fn(a) : 1;
        if (ax === 'y') this.p.push(g.c[0] + X * f, g.c[1] + (g.dy ? g.dy(a) : 0), g.c[2] + Z * f); else this.p.push(g.c[0] + X * f, g.c[1] + Z * f, g.c[2]);
        this.vtx(g, u, o, a);
      }
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1; this.ix.push(a, c, b, b, c, d);
    }
    return this.finish(part, o);
  }
  vtx(g, u, o, a) {
    const uv = o.uv ? o.uv(u, g.v ?? 0, g) : this.sw_(g.s ?? o.s ?? 0); this.uv.push(uv[0], uv[1]);
    const w = typeof g.w === 'function' ? g.w(a) : g.w || o.w; const [w0, w1] = [w[0], w[1] || [0, 0]];
    this.si.push(w0[0], w1[0], 0, 0); this.sw.push(w0[1], w1[1], 0, 0);
    this.m.push(g.r ?? o.r ?? .6, (g.o ?? 1) * (o.ao ? o.ao(a, g) : 1));
  }
  blob(c, r, o, nu = 10, nv = 7) { // ellipsoid
    const rings = []; for (let i = 0; i <= nv; i++) { const t = i / nv * Math.PI, s = Math.max(.001, Math.sin(t)); rings.push({ c: [c[0], c[1] + Math.cos(t) * r[1], c[2]], rx: r[0] * s, rz: r[2] * s }); }
    return this.loft(rings, nu, o);
  }
  finish(part, o) {
    // Outward-facing winding, then smooth normals welded by position.
    const to = this.p.length / 3, P = this.p, n = new Float32Array((to - part.from) * 3), start = part.ix ?? this._lastIx ?? 0;
    let cx = 0, cy = 0, cz = 0; const N = to - part.from; for (let i = part.from; i < to; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= N; cy /= N; cz /= N;
    const face = (k, cb) => { const [a, b, c] = [this.ix[k], this.ix[k + 1], this.ix[k + 2]].map(q => q * 3), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; cb(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, a, b, c); };
    let vol = 0; for (let k = start; k < this.ix.length; k += 3) face(k, (x, y, z, a) => { vol += x * (P[a] - cx) + y * (P[a + 1] - cy) + z * (P[a + 2] - cz); });
    if (vol < 0 !== !!o.flip) for (let k = start; k < this.ix.length; k += 3) { const t = this.ix[k + 1]; this.ix[k + 1] = this.ix[k + 2]; this.ix[k + 2] = t; }
    for (let k = start; k < this.ix.length; k += 3) face(k, (x, y, z, a, b, c) => { for (const q of [a, b, c]) { const i = q - part.from * 3; n[i] += x; n[i + 1] += y; n[i + 2] += z; } });
    const map = new Map(); for (let i = 0; i < N; i++) { const q = (part.from + i) * 3, key = Math.round(P[q] * 2e4) + ',' + Math.round(P[q + 1] * 2e4) + ',' + Math.round(P[q + 2] * 2e4), e = map.get(key); if (e) { e[0] += n[i * 3]; e[1] += n[i * 3 + 1]; e[2] += n[i * 3 + 2]; e.push(i); } else map.set(key, [n[i * 3], n[i * 3 + 1], n[i * 3 + 2], i]); }
    for (const e of map.values()) { const l = Math.hypot(e[0], e[1], e[2]) || 1; for (let k = 3; k < e.length; k++) { n[e[k] * 3] = e[0] / l; n[e[k] * 3 + 1] = e[1] / l; n[e[k] * 3 + 2] = e[2] / l; } }
    for (const v of n) this.n.push(v); this._lastIx = this.ix.length;
  }
  build() {
    const g = new THREE.BufferGeometry(), A = (n, a, s, T = Float32Array) => g.setAttribute(n, new THREE.BufferAttribute(new T(a), s));
    A('position', this.p, 3); A('normal', this.n, 3); A('uv', this.uv, 2); A('skinIndex', this.si, 4, Uint16Array); A('skinWeight', this.sw, 4); A('aM', this.m, 2); g.setIndex(this.ix); return g;
  }
}

// ---- head shape, shared by skin and hair shell
const HC = [0, 1.812, .02], HS = 1.15;
function headR(az, th) {
  const st = Math.sin(th), ct = Math.cos(th), dx = st * Math.sin(az), dz = st * Math.cos(az), dy = ct;
  const G = (a0, y0, sa, sy) => Math.exp(-(((az - a0) / sa) ** 2) - ((dy - y0) / sy) ** 2);
  let x = dx * .089, y = dy * .128, z = dz * .106;
  if (dy < 0) { x *= 1 - .24 * Math.pow(-dy, 1.4); if (dz < 0) z *= 1 - .3 * -dy; } if (dz < 0 && dy > 0) z *= 1.1;
  let d = 0;
  if (dz > -.2) d = .026 * G(0, -.17, .12, .13) + .012 * G(0, .06, .08, .2) + .007 * G(0, .23, .55, .07) - .012 * (G(.36, .08, .16, .09) + G(-.36, .08, .16, .09)) + .006 * (G(.66, -.12, .25, .16) + G(-.66, -.12, .25, .16)) + .009 * G(0, -.46, .25, .07) + .012 * G(0, -.8, .4, .15) - .004 * G(0, -.62, .3, .05);
  return [x + dx * d, y + dy * d, z + dz * d, dx, dy, dz];
}
const hairLine = az => { const a = Math.abs(az); return a < .85 ? .60 - .06 * Math.cos(a * 3) : a < 1.25 ? lerp(.6, -.12, sm(a, .85, 1.15)) : a < 1.6 ? .0 : lerp(.05, -.5, sm(a, 1.6, 2.2)); };
function hairH(style, az, dy, dx, dz) {
  const top = sm(dy, .35, .8), n = (Math.sin(az * 9 + dy * 14) * Math.sin(az * 5 - dy * 19) + 1) * .5;
  switch (style) {
    case 'buzz': return .005; case 'short': return .012 + .014 * top + n * .004; case 'fade': return .004 + .026 * top + n * .003;
    case 'afro': return .055 + .022 * sm(dy, -.2, .7) + n * .007; case 'hightop': return dy > .3 ? 0 : .004;
    case 'mohawk': return Math.abs(dx) < .22 ? .05 : .003; case 'bun': return .009; case 'dreads': return .02 + n * .008;
  } return .005;
}

function buildBody(d) {
  const g = new GeoB(), k = d.bulk, k2 = Math.sqrt(k), H = B;
  const tor = (u, v) => [u, 1 - v * 448 / 1024];
  const T = (y, rx, rz, w, z = 0, r = .78, o = 1) => ({ c: [0, y, z], rx: rx * k2 * (y < 1.3 ? k2 : 1), rz: rz * k, e: 2.5, w, v: clamp((1.67 - y) / .66), r, o });
  g.loft([
    T(1.005, .158, .124, [[H.hip, 1]], 0, .8, .6), T(1.06, .160, .124, [[H.hip, 1]], 0, .8, .8), T(1.12, .157, .118, [[H.hip, .7], [H.spine, .3]]), T(1.18, .157, .114, [[H.spine, .9], [H.hip, .1]]),
    T(1.25, .163, .117, [[H.spine, .8], [H.chest, .2]], .004), T(1.32, .178, .126, [[H.spine, .35], [H.chest, .65]], .006), T(1.39, .196, .136, [[H.chest, 1]], .008), T(1.45, .208, .141, [[H.chest, 1]], .008), T(1.51, .212, .137, [[H.chest, 1]], .004),
    T(1.56, .200, .120, [[H.chest, 1]], -.002), T(1.595, .172, .104, [[H.chest, 1]], -.006), T(1.62, .138, .092, [[H.chest, 1]], -.008, .55), T(1.645, .098, .082, [[H.chest, .7], [H.neck, .3]], -.006, .5), T(1.668, .068, .068, [[H.chest, .4], [H.neck, .6]], -.002, .5)
  ], 32, { uv: tor });
  // neck
  g.loft([{ c: [0, 1.63, -.004], rx: .082 * k2, rz: .078 * k2, w: [[H.chest, .7], [H.neck, .3]] }, { c: [0, 1.68, 0], rx: .069 * k2, rz: .070 * k2, w: [[H.neck, 1]] }, { c: [0, 1.73, .004], rx: .066 * k2, rz: .068 * k2, w: [[H.neck, .5], [H.head, .5]], o: .7 }, { c: [0, 1.78, .008], rx: .062, rz: .066, w: [[H.head, 1]], o: .5 }], 16, { s: SW.skin, r: .48 });
  // head
  const NU = 40, NV = 30, grid = (f, o) => {
    const base = g.p.length / 3;
    for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) {
      const az = -Math.PI + j / NU * TAU, th = .0001 + i / NV * (Math.PI - .0002), q = f(az, th);
      g.p.push(HC[0] + q[0] * HS, HC[1] + q[1] * HS, HC[2] + q[2] * HS); const s = .5 + .5 * Math.sign(az) * Math.pow(Math.abs(az) / Math.PI, .6);
      g.vtx({ w: [[H.head, 1]], s: o.s, r: o.r, o: o.s === undefined ? 1 - .45 * sm(-q[4], .5, 1) : 1 }, s, o.s === undefined ? { uv: () => [s * 640 / 1024, 1 - (448 + i / NV * 512) / 1024] } : {}, 0);
    }
    for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = base + i * (NU + 1) + j, b = a + 1, c = a + NU + 1, e = c + 1; g.ix.push(a, c, b, b, c, e); }
    g.finish({ from: base }, {});
  };
  grid(headR, { r: .46 });
  for (const s of [-1, 1]) g.blob([s * .092 * HS, HC[1] - .004, HC[2] - .012], [.012, .032, .02], { s: SW.skin, w: [[H.head, 1]], r: .5 }, 8, 6);
  if (d.hair !== 'bald') {
    grid((az, th) => { const q = headR(az, th), h = q[4] > hairLine(az) ? hairH(d.hair, az, q[4], q[3], q[5]) : -.02; if (d.hair === 'hightop' && q[4] > .42) { const f = .046; return [q[0] * 1.07, Math.max(q[1], lerp(q[1], .128 + f, sm(q[4], .40, .72))), q[2] * 1.07, q[3], q[4], q[5]]; } return [q[0] + q[3] * h, q[1] + q[4] * h, q[2] + q[5] * h, q[3], q[4], q[5]]; }, { s: SW.hair, r: .92 });
    const hw = { s: SW.hair, w: [[H.head, 1]], r: .9 };
    if (d.hair === 'bun') g.blob([0, HC[1] + .115, HC[2] - .095], [.05, .046, .05], hw, 12, 8);
    if (d.hair === 'dreads') for (let i = 0; i < 26; i++) {
      const row = i % 2, a = 1.15 + (i / 25) * (TAU - 2.3), X = Math.sin(a), Z = Math.cos(a), L = .13 + (i * 7 % 5) * .012 + row * .02, r0 = .093 + row * .016, y0 = HC[1] + .06;
      g.loft([[0, .008, 0], [.35, .013, .012], [.75, .013, .016], [1, .007, .012]].map(([t, r, o]) => ({ c: [X * (r0 + o) * 1.03, y0 - t * L * 1.15, HC[2] - .01 + Z * (r0 + .012 + o) * 1.08], rx: r, rz: r })), 6, hw);
    }
  }
  if (d.band) g.loft([.034, .042, .074, .082].map((y, i) => { const f = Math.sqrt(1 - (y / .15) ** 2), e = (i % 3 ? .009 : .001) + (d.hair === 'afro' ? .02 : d.hair === 'short' ? .014 : .010); return { c: [0, HC[1] + y * HS, HC[2]], rx: (.09 * f + e) * HS, rz: (.116 * f + e) * HS }; }), 28, { s: SW.band, w: [[H.head, 1]], r: .9 });

  for (const s of [1, -1]) {
    const L = s > 0, ua = L ? H.lua : H.rua, fa = L ? H.lfa : H.rfa, h = L ? H.lh : H.rh, X = s * .226, slv = d.slv && !L;
    // arm
    const A = (y, r, w, o = {}) => ({ c: [X + (o.x || 0) * s, 1.565 + y, o.z || 0], rx: r * k * 1.13, rz: r * k * 1.13 * (o.f || 1.06), w: w === 1 ? [[ua, 1]] : w === 0 ? [[fa, 1]] : [[ua, w], [fa, 1 - w]], s: o.s ?? (slv && y < -.12 && y > -.6 ? SW.sleeve : SW.skin), r: slv && y < -.12 ? .75 : .46, o: o.o ?? 1 });
    const ar = [A(.0705, .0004, 1), A(.068, .014, 1), A(.056, .036, 1), A(.034, .054, 1), A(0, .067, 1), A(-.05, .067, 1), A(-.1, .0595, 1, { z: .004 })]; if (slv) ar.push(A(-.119, .057, 1, { z: .005 }), A(-.121, .0585, 1, { z: .005 }));
    ar.push(A(-.16, .056, 1, { z: .007 }), A(-.21, .052, 1, { z: .005 }), A(-.26, .046, 1), A(-.295, .043, .92), A(-.315, .0425, .72), A(-.33, .043, .5), A(-.345, .0435, .28), A(-.365, .0455, .08), A(-.41, .046, 0, { z: .003 }), A(-.46, .042, 0), A(-.52, .035, 0), A(-.58, .029, 0), A(-.65, .0265, 0, { f: .8, s: SW.skin }));
    g.loft(ar, 14, {});
    if (d.band || d.no % 2) g.loft([[-.575, .032], [-.572, .038], [-.618, .037], [-.622, .030]].map(([y, r]) => ({ c: [X, 1.565 + y, 0], rx: r * k, rz: r * k * .95 })), 12, { s: SW.band, w: [[fa, 1]], r: .9 });
    // hand: palm faces local -z
    const hw = { s: SW.skin, w: [[h, 1]], r: .5 }, y0 = .925, hs = 1.12;
    g.loft([[.012, .024, .02, 0], [-.02, .031, .0195, 0], [-.055, .041, .019, -.002], [-.09, .043, .0175, -.004], [-.104, .038, .013, -.006], [-.108, .02, .006, -.007]].map(([y, a, b, z]) => ({ c: [X, y0 + y * hs, z], rx: a * hs, rz: b * hs, e: 2.6 })), 12, hw);
    for (let f = 0; f < 4; f++) { const fx = (-.031 + f * .0207) * hs, fl = [.075, .088, .083, .066][s > 0 ? 3 - f : f]; g.loft([[0, .0098, 0], [.33, .0106, -.004], [.66, .0096, -.012], [.93, .0078, -.022], [1, .003, -.025]].map(([t, r, z]) => ({ c: [X + fx * (1 + t * .16), y0 + (-.096 - t * fl) * hs, (z - .005) * hs], rx: r * hs, rz: r * hs })), 7, hw); }
    g.loft([[0, .012], [.35, .0135], [.75, .0115], [1, .004]].map(([t, r]) => ({ c: [X - s * (.03 + .04 * Math.sin(t * 1.5)) * hs, y0 + (-.02 - t * .078) * hs, (-.012 - t * .014) * hs], rx: r * hs, rz: r * hs })), 7, hw);

    // leg
    const th = L ? H.lth : H.rth, sh = L ? H.lsh : H.rsh, ft = L ? H.lf : H.rf, HX = s * .105, legs = d.slv && L, sk = legs ? SW.sleeve : SW.skin;
    const W = (y, r, w, z = 0, sw = sk, o = 1) => ({ c: [HX, y, z], rx: r * k * 1.06, rz: r * k * 1.13, w: w === 1 ? [[th, 1]] : w === 0 ? [[sh, 1]] : [[th, w], [sh, 1 - w]], s: sw, r: sw === SW.skin ? .46 : .82, o });
    g.loft([W(.86, .092, 1, 0, sk, .3), W(.76, .087, 1, .004, sk, .4), W(.68, .075, 1, .004, sk, .55), W(.62, .066, 1, .002, sk, .8), W(.59, .062, .88), W(.57, .0605, .7, .003), W(.55, .060, .5, .006), W(.53, .058, .3, .004), W(.505, .056, .1), W(.47, .058, 0, -.008), W(.42, .061, 0, -.014), W(.36, .057, 0, -.012), W(.31, .048, 0, -.007), W(.30, .046, 0, -.006), W(.298, .050, 0, -.006, SW.sock), W(.24, .042, 0, -.002, SW.sock), W(.16, .038, 0, 0, SW.sock), W(.1, .042, 0, .004, SW.sock)], 16, {});
    // shoe
    const S = (z, w, h, y = 0, sw = SW.shoe, r = .42) => ({ c: [HX, y + h / 2, z], rx: w, rz: h / 2, e: 3, s: sw, r }), F = { axis: 'z', w: [[ft, 1]] }, q = 1.1;
    g.loft([S(-.088, .012, .05, .02), S(-.084, .034, .085, .012), S(-.06, .043, .115, .01), S(-.02, .045, .118, .01), S(.02, .045, .108, .01), S(.055, .045, .094, .01, SW.shoe), S(.056, .0465, .096, .01, SW.shoe2), S(.095, .049, .078, .01, SW.shoe2), S(.096, .048, .076, .01, SW.shoe), S(.115, .050, .068, .01), S(.155, .049, .058, .01), S(.19, .041, .048, .01), S(.212, .024, .034, .012), S(.219, .008, .018, .016)].map(o => ({ ...o, rx: o.rx * q, c: [o.c[0], o.c[1] * q, o.c[2] * q] , rz: o.rz * q })), 16, F);
    g.loft([S(-.094, .02, .024, 0), S(-.088, .038, .03, 0), S(-.05, .049, .032, 0), S(.02, .046, .028, 0), S(.09, .053, .028, 0), S(.15, .054, .028, 0), S(.195, .046, .028, .001), S(.224, .026, .024, .003), S(.23, .008, .012, .008)].map(o => ({ ...o, rx: o.rx * q, rz: o.rz * q, c: [o.c[0], o.c[1] * q, o.c[2] * q], s: SW.sole, r: .55 })), 16, F);
    g.loft([[.075, .046, .06], [.12, .045, .057], [.155, .046, .056], [.168, .044, .053], [.160, .039, .047], [.13, .038, .045]].map(([y, a, b]) => ({ c: [HX, y * q, -.012], rx: a * q, rz: b * q })), 14, { s: SW.shoe2, w: [[ft, .75], [sh, .25]], r: .6 });

    // shorts leg
    const uvS = (u, v) => [(640 + u * 384) / 1024, 1 - (448 + v * 256) / 1024];
    const Sh = (y, rx, rz, hw_, o = 1, x = 0) => ({ c: [HX + x * s, y, 0], rx: rx * k, rz: rz * k, e: 2.3, v: clamp((1.06 - y) / .46), w: hw_ > 0 ? (a => { const f = Math.max(0, -Math.sin(a) * s * .25) ; return [[th, clamp(1 - hw_ - f)], [H.hip, clamp(hw_ + f)]]; }) : [[th, 1]], o, r: .8, fn: y < .8 ? a => 1 + .035 * Math.sin(a * 5 + y * 20 + s) * sm(.8 - y, 0, .15) : null });
    g.loft([Sh(1.055, .078, .108, .95, 1, -.03), Sh(1.02, .1, .125, .8, 1, -.012), Sh(.97, .110, .132, .5), Sh(.91, .114, .134, .22), Sh(.84, .117, .134, .06), Sh(.76, .121, .135, 0), Sh(.68, .125, .137, 0), Sh(.605, .129, .14, 0), Sh(.6, .124, .135, 0, .5), Sh(.66, .112, .122, 0, .15), Sh(.74, .1, .11, 0, .08)], 20, { uv: uvS });
  }
  // pelvis and waistband
  const Pv = (y, a, b, sw, r = .8) => ({ c: [0, y, 0], rx: a * k, rz: b * k, e: 2.6, s: sw, r });
  g.loft([Pv(.9, .05, .07, SW.shorts), Pv(.93, .12, .11, SW.shorts), Pv(.98, .168, .126, SW.shorts), Pv(1.03, .170, .130, SW.shorts), Pv(1.052, .166, .130, SW.shorts), Pv(1.054, .168, .132, SW.trim), Pv(1.074, .166, .130, SW.trim), Pv(1.077, .156, .120, SW.trim)], 28, { w: [[H.hip, 1]] });
  return g.build();
}

// ---- painted skin/jersey atlas
function paintAtlas(cv, d, team, home) {
  const g = cv.getContext('2d'), skin = d.skin, J = home ? team.a : team.b === '#ffffff' || lum(team.b) > .8 ? team.b : team.b, K = home ? (lum(team.a) > .5 ? team.b : '#ffffff') : (lum(J) > .5 ? team.a : team.a), ac = team.c === J ? K : team.c, dark = shade(skin, -.35);
  g.fillStyle = J; g.fillRect(0, 0, 1024, 448);
  // side panels
  for (const u of [0, 512, 1024]) { g.fillStyle = K; g.fillRect(u - 62, 0, 124, 448); g.fillStyle = ac; g.fillRect(u - 48, 0, 96, 448); g.fillStyle = shade(J, -.16); g.fillRect(u - 30, 0, 60, 448); }
  // mesh weave
  g.fillStyle = 'rgba(0,0,0,.055)'; for (let y = 0; y < 448; y += 6) for (let x = (y / 6 % 2) * 4; x < 1024; x += 8) g.fillRect(x, y, 3, 2);
  // skin above the straps
  const trim = (path, w) => { g.save(); path(); g.lineWidth = w; g.strokeStyle = K; g.stroke(); g.lineWidth = w * .45; g.strokeStyle = ac; g.stroke(); path(); g.fillStyle = skin; g.fill(); g.restore(); };
  g.fillStyle = skin; g.fillRect(0, 0, 1024, 22);
  for (const u of [0, 512, 1024]) trim(() => { g.beginPath(); g.ellipse(u, 30, 78, 168, 0, 0, TAU); }, 20);
  trim(() => { g.beginPath(); g.ellipse(768, 6, 118, 112, 0, 0, TAU); }, 20); trim(() => { g.beginPath(); g.ellipse(256, 6, 112, 62, 0, 0, TAU); }, 20);
  g.fillStyle = skin; for (const u of [0, 512, 1024]) { g.beginPath(); g.ellipse(u, 30, 78, 168, 0, 0, TAU); g.fill(); }
  
  // lettering
  const txt = (t, x, y, px, sx, font = FONT_D, wt = 900, max) => { g.save(); g.translate(x, y); g.font = `${wt} ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width * sx; g.scale(max && w > max ? sx * max / w : sx, 1); g.lineJoin = 'round'; g.lineWidth = px * .11; g.strokeStyle = ac === K ? shade(J, -.3) : ac; if (px > 60) g.strokeText(t, 0, 0); g.fillStyle = K; g.fillText(t, 0, 0); g.restore(); };
  txt(String(d.no), 256, 268, 224, 1.35); txt(d.n.split(' ').pop().toUpperCase(), 256, 122, 48, 1.4, FONT_U, 700, 270);
  txt((home ? team.name : team.city).toUpperCase(), 768, 170, 62, 1.4, FONT_D, 900, 340); txt(String(d.no), 768, 290, 158, 1.35);
  // shorts
  g.fillStyle = J; g.fillRect(640, 448, 384, 256); for (const x of [640, 832, 1024]) { g.fillStyle = K; g.fillRect(x - 34, 448, 68, 256); g.fillStyle = ac; g.fillRect(x - 24, 448, 48, 256); g.fillStyle = shade(J, -.16); g.fillRect(x - 13, 448, 26, 256); }
  g.fillStyle = K; g.fillRect(640, 672, 384, 32); g.fillStyle = ac; g.fillRect(640, 682, 384, 9);
  g.fillStyle = 'rgba(0,0,0,.055)'; for (let y = 448; y < 672; y += 6) for (let x = 640 + (y / 6 % 2) * 4; x < 1024; x += 8) g.fillRect(x, y, 3, 2);
  // ---- head
  g.save(); g.beginPath(); g.rect(0, 448, 640, 512); g.clip(); g.fillStyle = skin; g.fillRect(0, 448, 640, 512);
  const U = az => 320 + 320 * Math.sign(az) * Math.pow(Math.abs(az) / Math.PI, .6), V = dy => 448 + Math.acos(clamp(dy, -1, 1)) / Math.PI * 512;
  const soft = (x, y, rx, ry, col, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const red = shade(skin, -.12); soft(U(.7), V(-.15), 60, 34, '#c8553d', .16); soft(U(-.7), V(-.15), 60, 34, '#c8553d', .16);
  for (const s of [-1, 1]) {
    const x = U(s * .37), y = V(.07);
    soft(x, y, 46, 26, dark, .75);
    g.fillStyle = '#f4efe8'; g.beginPath(); g.ellipse(x, y, 21, 8.6, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a2214'; g.beginPath(); g.ellipse(x - s * 1.5, y, 10, 8.4, 0, 0, TAU); g.fill(); g.fillStyle = '#0b0705'; g.beginPath(); g.ellipse(x - s * 1.5, y, 5.4, 4.8, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - s * 1.5 + 4, y - 3, 2.2, 1.9, 0, 0, TAU); g.fill();
    g.strokeStyle = '#140c08'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y + 1, 22, 10, 0, Math.PI * 1.04, Math.PI * 1.96); g.stroke();
    g.strokeStyle = shade(d.hc, -.1); g.globalAlpha = .92; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(U(s * .2), V(.2)); g.quadraticCurveTo(U(s * .38), V(.29), U(s * .62), V(.21)); g.stroke(); g.globalAlpha = 1;
    soft(U(s * .1), V(-.27), 14, 7, '#1a0c06', .7); // nostrils
  }
  soft(320, V(-.32), 60, 9, dark, .5); soft(U(.13), V(-.1), 16, 34, dark, .35); soft(U(-.13), V(-.1), 16, 34, dark, .35);
  g.fillStyle = shade(skin, -.3); g.beginPath(); g.moveTo(U(-.3), V(-.45)); g.quadraticCurveTo(300, V(-.38), 320, V(-.4)); g.quadraticCurveTo(340, V(-.38), U(.3), V(-.45)); g.quadraticCurveTo(320, V(-.6), U(-.3), V(-.45)); g.fill();
  g.strokeStyle = '#1c0d08'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(U(-.3), V(-.45)); g.quadraticCurveTo(320, V(-.475), U(.3), V(-.45)); g.stroke();
  soft(320, V(-.63), 44, 8, dark, .5);
  if (d.beard) {
    g.fillStyle = d.hc; g.globalAlpha = d.beard > 1 ? .9 : .42; g.beginPath(); g.moveTo(U(-1.35), V(.02)); g.lineTo(U(-1.12), V(-.2)); g.quadraticCurveTo(U(-.75), V(-.42), U(-.42), V(-.36)); g.quadraticCurveTo(320, V(-.27), U(.42), V(-.36)); g.quadraticCurveTo(U(.75), V(-.42), U(1.12), V(-.2)); g.lineTo(U(1.35), V(.02)); g.lineTo(U(1.5), V(-.75)); g.quadraticCurveTo(320, V(-1), U(-1.5), V(-.75)); g.closePath();
    g.moveTo(U(-.34), V(-.4)); g.quadraticCurveTo(320, V(-.34), U(.34), V(-.4)); g.quadraticCurveTo(U(.4), V(-.5), U(.3), V(-.57)); g.quadraticCurveTo(320, V(-.64), U(-.3), V(-.57)); g.quadraticCurveTo(U(-.4), V(-.5), U(-.34), V(-.4)); g.fill('evenodd'); g.globalAlpha = 1;
  }
  if (d.hair === 'bald') { soft(320, V(.9), 330, 60, d.hc, .16); }
  else { g.fillStyle = d.hc; g.globalAlpha = .75; g.beginPath(); g.moveTo(0, 448); for (let i = 0; i <= 60; i++) { const az = -Math.PI + i / 60 * TAU; g.lineTo(U(az), V(hairLine(az) - .02)); } g.lineTo(640, 448); g.fill(); g.globalAlpha = 1; }
  g.restore();
  // swatches
  const sleeve = K === '#ffffff' ? '#f2f2f2' : K, sws = [skin, dark, d.hc, home ? J : K, K === '#ffffff' ? '#f4f4f4' : K, '#f3f1ec', '#f4f4f2', K === '#ffffff' ? '#ffffff' : ac, sleeve, J, K, '#101014'];
  sws.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 64, 960, 64, 64); });
}

let bumpTex; function bodyBump() {
  if (bumpTex) return bumpTex; const [c, g] = mkCanvas(512, 512); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.save(); g.filter = 'blur(3px)'; g.lineCap = 'round';
  const wr = (x0, y0, w, h, n) => { g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); for (let i = 0; i < n; i++) { const x = x0 + rnd(w), y = y0 + rnd(h), l = rnd(20, 60), a = rnd(-.5, .5) + (Math.random() < .5 ? 1.57 : .5); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; g.lineWidth = rnd(2, 6); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + rnd(-8, 8), y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.restore(); };
  wr(0, 70, 512, 154, 110); wr(320, 226, 192, 124, 60); g.restore(); bumpTex = safeTexture(new THREE.CanvasTexture(c)); return bumpTex;
}

// ---- rig
const _v = () => new THREE.Vector3(), V1 = _v(), V2 = _v(), V3 = _v(), V4 = _v(), V5 = _v(), V6 = _v(), vX = _v(), vY = _v(), vZ = _v();
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qh = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), m0 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);

class Body {
  constructor() {
    const bones = BIND.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
    const inv = BIND.map(b => new THREE.Matrix4().makeTranslation(-b[0], -b[1], -b[2]));
    this.sk = new THREE.Skeleton(bones, inv); this.bones = bones;
    [this.cv] = mkCanvas(1024, 1024); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; safeTexture(this.tex);
    this.uGlow = { value: 0 };
    const m = this.mat = litMaterial({ map: this.tex, bumpMap: bodyBump(), bumpScale: 2.2, envMapIntensity: .55 });
    if (Fix.mat < 3) m.onBeforeCompile = s => {
      s.uniforms.uRim = R.uRim; s.uniforms.uGlow = this.uGlow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aM;varying vec2 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;uniform vec3 uRim;uniform float uGlow;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vM.y;reflectedLight.indirectSpecular*=vM.y;reflectedLight.directDiffuse*=mix(1.,vM.y,.5);')
        .replace('#include <opaque_fragment>', 'float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6);outgoingLight+=(uRim*(.35+.65*diffuseColor.rgb)*fr*.85+vec3(2.2,.55,.08)*fr*uGlow)*vM.y;\n#include <opaque_fragment>');
    };
    this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), m); this.mesh.frustumCulled = false; this.mesh.bindMode = 'detached'; this.mesh.bind(this.sk, new THREE.Matrix4());
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.layers.enable(LAYER_REFL); this.s = 1; this.J = BIND.map(() => new THREE.Vector3());
  }
  dress(d, team, home) { this.d = d; this.s = d.h / 2; this.mesh.geometry.dispose(); this.mesh.geometry = buildBody(d); paintAtlas(this.cv, d, team, home); this.tex.needsUpdate = true; this.mesh.scale.setScalar(this.s); }
  set(i, pos, q) { this.J[i].copy(pos); this.bones[i].matrixWorld.compose(pos, q, ONE); }
  // y axis = -dir, z axis toward `front`
  basis(dir, front, out) { vY.copy(dir).negate(); vX.crossVectors(vY, front); if (vX.lengthSq() < 1e-7) vX.set(1, 0, 0); vX.normalize(); vZ.crossVectors(vX, vY); m0.makeBasis(vX, vY, vZ); return out.setFromRotationMatrix(m0); }
  limb(iu, a, target, l1, l2, pole, flipFront, wrist) {
    // a: root joint, returns with bones iu, iu+1, iu+2 set (iu+2 orientation left to caller unless wrist given)
    V4.copy(target).sub(a); let D = V4.length(), mx = (l1 + l2) * .9995; if (D < .12) { D = .12; } V4.normalize(); if (D > mx) D = mx;
    const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), x = l1 * ca, h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    V5.copy(pole).addScaledVector(V4, -pole.dot(V4)); if (V5.lengthSq() < 1e-6) V5.set(0, 0, 1); V5.normalize();
    V6.copy(a).addScaledVector(V4, x).addScaledVector(V5, h); // elbow
    V2.copy(a).addScaledVector(V4, D); // end
    V3.copy(V5); if (flipFront) V3.negate();
    V1.copy(V6).sub(a).normalize(); this.basis(V1, V3, q0); this.set(iu, a, q0);
    V1.copy(V2).sub(V6).normalize(); this.basis(V1, V3, q0); this.set(iu + 1, V6, q0);
    if (wrist !== undefined) { eu.set(-wrist, 0, 0); q1.setFromEuler(eu); q0.multiply(q1); this.set(iu + 2, V2, q0); }
    return V2;
  }
  pose(x, y, z, yaw, p) {
    const m = this.mesh; m.position.set(x, y, z); m.rotation.y = yaw;
    eu.set(p[4], p[3], p[5]); qh.setFromEuler(eu); const hip = this._h ||= _v(); hip.set(p[0], p[1], p[2]); this.set(0, hip, qh);
    eu.set(p[7], p[6], p[8]); q2.setFromEuler(eu); q2.premultiply(qh); q1.slerpQuaternions(qh, q2, .5); const qc = this._qc ||= new THREE.Quaternion(); qc.copy(q2);
    const sp = this._s ||= _v(), ch = this._c ||= _v(), nk = this._n ||= _v(), hd = this._hd ||= _v();
    sp.set(0, .14, 0).applyQuaternion(qh).add(hip); this.set(1, sp, q1);
    ch.set(0, .16, 0).applyQuaternion(q1).add(sp); this.set(2, ch, qc);
    nk.set(0, .30, 0).applyQuaternion(qc).add(ch);
    eu.set(p[10], p[9], 0); q0.setFromEuler(eu); q1.slerpQuaternions(qc, q0, .5); this.set(3, nk, q1);
    hd.set(0, .08, .01).applyQuaternion(q1).add(nk); this.set(4, hd, q0);
    const sj = this._sj ||= _v(), tg = this._t ||= _v(), po = this._p ||= _v();
    for (const s of [1, -1]) {
      const L = s > 0, h = L ? 21 : 24; tg.set(p[h], p[h + 1], p[h + 2]);
      const up = sm(tg.y - ch.y, .2, .8);
      sj.set(s * (.226 - .03 * up), .225 + .06 * up, sm(tg.z, .2, .6) * .04).applyQuaternion(qc).add(ch);
      const e = p[L ? 27 : 28]; po.set(s * (.5 + .1 * up), -.75, e).applyQuaternion(qh);
      this.limb(L ? 5 : 8, sj, tg, LEN.ua, LEN.fa, po, true, p[L ? 29 : 30]);
      const f = L ? 11 : 16, fy = p[f + 4], fp = p[f + 3], fx = p[f], fz = p[f + 2];
      sj.set(s * .105, -.02, 0).applyQuaternion(qh).add(hip);
      // ankle rises and shifts as the foot pitches about the ball of the foot
      const a = Math.max(0, fp), ax = .12 * (1 - Math.cos(a)), ay = .12 * Math.sin(a);
      tg.set(fx + Math.sin(fy) * ax, p[f + 1] + .09 + ay, fz + Math.cos(fy) * ax);
      po.set(Math.sin(fy) * .8 + s * .18, .1, Math.cos(fy)); po.y += .2;
      const end = this.limb(L ? 11 : 14, sj, tg, LEN.th, LEN.sh, po, false);
      eu.set(fp, fy, 0); q0.setFromEuler(eu); const fo = this._f ||= _v(); fo.copy(end); this.set(L ? 13 : 16, fo, q0);
    }
    this.sk.update?.call(this.sk);
  }
  // world position of a bone joint offset by a local vector
  world(i, ox, oy, oz, out) { out.set(ox, oy, oz).applyMatrix4(this.bones[i].matrixWorld); const s = this.s, m = this.mesh, c = Math.cos(m.rotation.y), n = Math.sin(m.rotation.y), X = out.x * s, Z = out.z * s; out.set(m.position.x + X * c + Z * n, m.position.y + out.y * s, m.position.z - X * n + Z * c); return out; }
}
