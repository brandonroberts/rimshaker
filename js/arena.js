// The building: floor, stands, crowd, lights, hoops, nets, boards.
const A = { ex: { value: .15 }, wave: { value: -99 }, hoops: [], home: null, away: null };
const refl = o => { o.traverse(c => c.layers.enable(LAYER_REFL)); return o; };
const std = (c, r = .6, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: .6, ...o });
const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const FL = 33.4, FW = 20.6; // painted floor area

function paintCourt(home) {
  const W = Q.floor, H = Math.round(W * FW / FL), k = W / FL; if (!A.fcv) { [A.fcv] = mkCanvas(W, H); }
  const g = A.fcv.getContext('2d'), X = x => (x + FL / 2) * k, Z = z => (z + FW / 2) * k;
  // planks
  const rows = Math.round(FW / .078), rh = H / rows;
  g.fillStyle = '#c98f52'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) { let x = -rnd(1.6) * k; while (x < W) { const w = rnd(.7, 2.1) * k, t = Math.random(), h = 29 + t * 5, l = 56 + rnd(-5.5, 5.5); g.fillStyle = `hsl(${h},${50 + rnd(-6, 6)}%,${l}%)`; g.fillRect(x, r * rh, w, rh + .6); g.fillStyle = 'rgba(70,36,12,.28)'; g.fillRect(x + w - 1, r * rh, 1.2, rh); x += w; } g.fillStyle = 'rgba(70,36,12,.2)'; g.fillRect(0, r * rh, W, Math.max(1, k * .004)); }
  g.lineWidth = 1; for (let i = 0; i < 5200; i++) { const x = rnd(W), y = rnd(H), l = rnd(40, 260); g.strokeStyle = `rgba(${Math.random() < .5 ? '92,48,16' : '255,222,170'},${rnd(.03, .11)})`; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y + rnd(-2, 2), x + l * .6, y + rnd(-2, 2), x + l, y); g.stroke(); }
  const a = home.a, ink = inkOn(a);
  // apron
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = a; g.globalAlpha = .96; g.beginPath(); g.rect(0, 0, W, H); g.rect(X(-CL), Z(-CW), 2 * CL * k, 2 * CW * k); g.fill('evenodd'); g.restore();
  g.save(); g.globalAlpha = .55; g.fillStyle = a; g.beginPath(); g.rect(0, 0, W, H); g.rect(X(-CL), Z(-CW), 2 * CL * k, 2 * CW * k); g.fill('evenodd'); g.restore();
  // lighter wood inside the arc
  const arcPath = s => { const hx = s * HOOP_X, th = Math.asin(CORNER_Z / THREE_R), ex = hx - s * Math.cos(th) * THREE_R; g.beginPath(); g.moveTo(X(s * CL), Z(-CORNER_Z)); g.lineTo(X(ex), Z(-CORNER_Z)); if (s > 0) g.arc(X(hx), Z(0), THREE_R * k, Math.PI + th, Math.PI - th, true); else g.arc(X(hx), Z(0), THREE_R * k, -th, th, false); g.lineTo(X(s * CL), Z(CORNER_Z)); };
  for (const s of [-1, 1]) { g.save(); arcPath(s); g.closePath(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#b9824c'; g.globalAlpha = .55; g.fill(); g.restore(); }
  // painted keys
  for (const s of [-1, 1]) { const x0 = Math.min(s * CL, s * (CL - 5.79)); g.save(); g.globalAlpha = .9; g.fillStyle = a; g.fillRect(X(x0), Z(-2.44), 5.79 * k, 4.88 * k); g.restore(); }
  g.save(); g.globalAlpha = .9; g.fillStyle = a; g.beginPath(); g.arc(X(0), Z(0), 1.83 * k, 0, TAU); g.fill(); g.restore();
  // lines
  g.strokeStyle = '#fffaf0'; g.lineWidth = .055 * k; g.lineCap = 'butt'; g.strokeRect(X(-CL), Z(-CW), 2 * CL * k, 2 * CW * k);
  const line = (...p) => { g.beginPath(); g.moveTo(X(p[0]), Z(p[1])); g.lineTo(X(p[2]), Z(p[3])); g.stroke(); }, arc = (x, z, r, a0, a1) => { g.beginPath(); g.arc(X(x), Z(z), r * k, a0, a1); g.stroke(); };
  line(0, -CW, 0, CW); arc(0, 0, 1.83, 0, TAU); arc(0, 0, .61, 0, TAU);
  for (const s of [-1, 1]) {
    const f = s * (CL - 5.79); line(s * CL, -2.44, f, -2.44); line(s * CL, 2.44, f, 2.44); line(f, -2.44, f, 2.44); arc(f, 0, 1.83, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2);
    g.save(); g.setLineDash([.38 * k, .38 * k]); arc(f, 0, 1.83, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); g.restore();
    arcPath(s); g.stroke(); arc(s * HOOP_X, 0, 1.22, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2);
    for (const d of [2.13, 2.44, 3.35, 4.27]) for (const z of [-1, 1]) line(s * (CL - d), z * 2.44, s * (CL - d), z * 2.62);
  }
  // centre emblem
  g.save(); g.translate(X(0), Z(0)); g.globalAlpha = .97; g.fillStyle = a; g.beginPath(); g.arc(0, 0, 1.74 * k, 0, TAU); g.fill(); g.lineWidth = .07 * k; g.strokeStyle = home.c; g.beginPath(); g.arc(0, 0, 1.58 * k, 0, TAU); g.stroke(); drawMotif(g, home.motif, 1.28 * k, ink === '#ffffff' ? '#fff' : home.b, home.c); g.restore();
  // baseline and sideline words
  const word = (t, x, z, rot, px, col, sp = 0) => { g.save(); g.translate(X(x), Z(z)); g.rotate(rot); g.font = `900 ${px * k}px ${FONT_D}`; if ('letterSpacing' in g) g.letterSpacing = sp * k + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
  word(home.name.toUpperCase(), -CL - 1.2, 0, -Math.PI / 2, 1.75, ink, .5); word(home.city.toUpperCase(), CL + 1.2, 0, Math.PI / 2, 1.75, ink, .5);
  word('RIMSHAKER', -7.4, CW + 1.05, 0, 1.0, ink, .3); word(home.city.toUpperCase() + ' ' + home.name.toUpperCase(), 7.4, CW + 1.05, 0, 1.0, ink, .3); word('RIMSHAKER', 0, -CW - 1.05, 0, 1.0, ink, .3);
  A.ftex ||= tex(A.fcv); A.ftex.needsUpdate = true;
}

function buildFloor() {
  const m = new THREE.MeshStandardMaterial({ map: A.ftex, roughness: .5, envMapIntensity: .35 });
  if (Q.canRefl) m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tR: R.uRefl, uRes: R.uRes, uRk: R.uReflK });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform sampler2D tR;uniform vec2 uRes;uniform float uRk;
      float h1(float n){return fract(sin(n*127.1)*43758.5453);}`)
      .replace('#include <opaque_fragment>', `
      float ndv=saturate(dot(normal,normalize(vViewPosition)));float row=floor(vW.z/.0785);float pl=floor(vW.x/1.35+h1(row)*7.);
      vec2 ruv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;ruv+=(vec2(h1(row+pl*17.),h1(row*3.+pl*5.))-.5)*vec2(.005,.009);
      float sp=.0075;vec3 rc=texture2D(tR,ruv,.6).rgb*.28;rc+=(texture2D(tR,ruv+vec2(0.,sp),1.2).rgb+texture2D(tR,ruv-vec2(0.,sp),1.2).rgb)*.19;rc+=(texture2D(tR,ruv+vec2(sp*.6,sp*2.2),2.).rgb+texture2D(tR,ruv+vec2(-sp*.6,-sp*2.2),2.).rgb)*.17;
      float F=mix(.115,.72,pow(1.-ndv,3.2));outgoingLight=outgoingLight*(1.-F*.55*uRk)+rc*F*uRk;
      #include <opaque_fragment>`);
  };
  const f = new THREE.Mesh(new THREE.PlaneGeometry(FL, FW), m); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; R.scene.add(f);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), std(0x0b0a0e, .8)); o.rotation.x = -Math.PI / 2; o.position.y = -.02; R.scene.add(o); A.floor = f;
}

// Rounded-rectangle path around the court at distance d from the first row.
const RA = 18.0, RB = 11.0, RR = 3.2;
function ringLen(d) { return 4 * (RA + RB - 2 * RR) + TAU * (RR + d); }
function ringAt(s, d) {
  const r = RR + d, a = RA - RR, b = RB - RR, q = Math.PI / 2 * r, seg = [2 * a, q, 2 * b, q, 2 * a, q, 2 * b, q]; let i = 0; while (s > seg[i] && i < 7) s -= seg[i++];
  const cor = (cx, cz, a0) => { const t = a0 + s / r; return [cx + Math.cos(t) * r, cz + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; };
  switch (i) { case 0: return [a - s, -b - r, 0, -1]; case 1: { const t = -Math.PI / 2 - s / r; return [-a + Math.cos(t) * r, -b + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; } case 2: return [-a - r, -b + s, -1, 0];
    case 3: { const t = Math.PI - s / r; return [-a + Math.cos(t) * r, b + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; } case 4: return [-a + s, b + r, 0, 1]; case 5: { const t = Math.PI / 2 - s / r; return [a + Math.cos(t) * r, b + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; }
    case 6: return [a + r, b - s, 1, 0]; default: { const t = -s / r; return [a + Math.cos(t) * r, -b + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; } }
}
const LOW = { n: 15, d: .86, y0: .35, h: .42 }, UP = { n: 13, d: .86, y0: 9.6, h: .62, off: 15.4 };
const rowPos = (deck, i) => ({ d: (deck.off || 0) + i * deck.d, y: deck.y0 + i * deck.h });

function buildStands() {
  const N = 128, pos = [], col = [], ix = [], prof = [];
  const add = (d, y, c) => prof.push([d, y, c]);
  add(-.35, 0, .5); add(-.35, LOW.y0, .5); for (let i = 0; i < LOW.n; i++) { const r = rowPos(LOW, i); add(r.d - .3, r.y, .55); add(r.d + LOW.d - .3, r.y, .35); add(r.d + LOW.d - .3, r.y + LOW.h, .3); }
  const e = rowPos(LOW, LOW.n); add(e.d + 1.6, e.y, .2); add(e.d + 1.6, UP.y0 - 1.5, .14); add(UP.off - .6, UP.y0 - 1.5, .1); add(UP.off - .6, UP.y0 + .7, .3); add(UP.off - .35, UP.y0 + .7, .3); add(UP.off - .35, UP.y0, .3);
  for (let i = 0; i < UP.n; i++) { const r = rowPos(UP, i); add(r.d - .3, r.y, .4); add(r.d + UP.d - .3, r.y, .25); add(r.d + UP.d - .3, r.y + UP.h, .22); }
  const f = rowPos(UP, UP.n); add(f.d + 1, f.y, .1); add(f.d + 1, 27, .05);
  for (const [d, y, c] of prof) for (let j = 0; j <= N; j++) { const q = ringAt(j / N * ringLen(d) * .99999, d); pos.push(q[0], y, q[1]); col.push(c * .32, c * .29, c * .36); }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals();
  R.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, envMapIntensity: .25 })));
  // ribbon LED around the upper deck, and court-side boards
  const ribbon = (d, y, h, rep, t, k) => {
    const p = [], u = [], x = [], M = 160; for (let j = 0; j <= M; j++) { const q = ringAt(j / M * ringLen(d) * .99999, d); p.push(q[0], y, q[1], q[0], y + h, q[1]); u.push(-j / M * rep, 0, -j / M * rep, 1); if (j < M) x.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setIndex(x);
    const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false })); m.material.color.setScalar(k); m.frustumCulled = false; R.scene.add(refl(m)); return m;
  };
  [A.ledCv] = mkCanvas(2048, 64); A.ledT = tex(A.ledCv); A.ledT.wrapS = THREE.RepeatWrapping; ribbon(UP.off - .66, UP.y0 - .85, 1.25, 10, A.ledT, 1.7);
  [A.adCv] = mkCanvas(2048, 128); A.adT = tex(A.adCv); A.adT.wrapS = THREE.RepeatWrapping;
  A.ads = []; const board = (x0, z0, x1, z1, ry) => { const L = Math.hypot(x1 - x0, z1 - z0), t = A.adT.clone(); t.repeat.set(L / 14, 1); t.offset.x = rnd(); A.ads.push(t); const m = new THREE.Mesh(new THREE.BoxGeometry(L, .82, .12), [0, 0, 0, 0, 1, 0].map(f => f ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.25, 1.25), fog: false }) : std(0x0c0c10, .5))); m.position.set((x0 + x1) / 2, .42, (z0 + z1) / 2); m.rotation.y = ry; R.scene.add(refl(m)); };
  board(-12.5, -10.25, 12.5, -10.25, 0); board(-17.3, -9, -17.3, -2.6, Math.PI / 2); board(-17.3, 2.6, -17.3, 9, Math.PI / 2); board(17.3, -9, 17.3, -2.6, -Math.PI / 2); board(17.3, 2.6, 17.3, 9, -Math.PI / 2); board(-14, 10.25, -3, 10.25, Math.PI); board(3, 10.25, 14, 10.25, Math.PI);
}

function paintLED(home, away) {
  let g = A.ledCv.getContext('2d'); const grd = g.createLinearGradient(0, 0, 2048, 0); grd.addColorStop(0, home.a); grd.addColorStop(.5, shade(home.a, -.45)); grd.addColorStop(1, home.a); g.fillStyle = grd; g.fillRect(0, 0, 2048, 64);
  g.textBaseline = 'middle'; g.font = `900 52px ${FONT_D}`; g.fillStyle = inkOn(home.a); const w = [home.city.toUpperCase() + ' ' + home.name.toUpperCase(), 'MAKE SOME NOISE', 'RIMSHAKER']; w.forEach((t, i) => { g.fillText(t, 60 + i * 700, 36); g.save(); g.translate(600 + i * 700, 32); drawMotif(g, home.motif, 24, home.c === home.a ? '#fff' : home.c, home.a); g.restore(); }); A.ledT.needsUpdate = true;
  g = A.adCv.getContext('2d'); const ads = [['RIMSHAKER', '#f7f4ee', '#15151a'], ['BOUNCEWELL SHOES', '#15151a', '#ffffff'], [home.name.toUpperCase(), home.a, inkOn(home.a)], ['PEAK FIZZ', '#e2f04f', '#1b2410']];
  ads.forEach(([t, b, c], i) => { g.fillStyle = b; g.fillRect(i * 512, 0, 512, 128); g.fillStyle = c; g.font = `900 86px ${FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(t).width; g.save(); g.translate(i * 512 + 256, 70); g.scale(Math.min(1.15, 440 / m), 1); g.fillText(t, 0, 0); g.restore(); }); A.adT.needsUpdate = true; A.ads.forEach(t => { t.needsUpdate = true; });
}

function buildCrowd() {
  // One low-poly fan: tapered torso, head, two arms that lift with excitement. aPart 0 shirt, 1 skin, 2 arm, 3 hair, 4 legs
  const p = [], n = [], part = [], ix = [];
  const push = (geo, id, m) => { if (geo.index === null) geo = geo; geo.applyMatrix4(m); const b = p.length / 3, a = geo.attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); part.push(typeof id === 'function' ? id(a.position.getY(i), a.position.getZ(i)) : id); } if (geo.index) for (const i of geo.index.array) ix.push(b + i); else for (let i = 0; i < a.position.count; i++) ix.push(b + i); };
  const M = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  push(new THREE.CylinderGeometry(.2, .15, .52, 6, 1, true), 0, M(0, .68, 0, 1, 1, .66)); push(new THREE.SphereGeometry(.2, 6, 2, 0, TAU, 0, Math.PI / 2), 0, M(0, .94, 0, 1, .4, .66));
  push(new THREE.SphereGeometry(.108, 7, 5), (y, z) => y > 1.17 || z < -.03 ? 3 : 1, M(0, 1.14, .01, .92, 1.15, 1)); push(new THREE.BoxGeometry(.34, .2, .42), 4, M(0, .44, .12));
  for (const s of [-1, 1]) push(new THREE.CylinderGeometry(.052, .036, .46, 4, 1, true), 2, M(s * .205, .73, .03));
  const mk = (list) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(ix);
    const I = new Float32Array(list.length * 4), C = new Float32Array(list.length * 3), S = new Float32Array(list.length * 3), bs = new THREE.Box3();
    list.forEach((o, i) => { I.set([o.x, o.y, o.z, o.a], i * 4); C.set(o.c, i * 3); S.set([o.sk, o.r, o.hr], i * 3); bs.expandByPoint(new THREE.Vector3(o.x, o.y, o.z)); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 3)); g.instanceCount = list.length; bs.expandByScalar(1.5); g.boundingSphere = bs.getBoundingSphere(new THREE.Sphere()); g.boundingBox = bs;
    const mesh = new THREE.Mesh(g, A.crowdMat); mesh.matrixAutoUpdate = false; R.scene.add(mesh); return mesh;
  };
  A.uHome = { value: new THREE.Color() }; A.uSpot = { value: new THREE.Color(1, .9, .8) };
  A.crowdMat = new THREE.ShaderMaterial({
    uniforms: { t: R.time, ex: A.ex, wv: A.wave, home: A.uHome, spot: A.uSpot },
    vertexShader: `attribute float aPart;attribute vec4 iP;attribute vec3 iC,iS;uniform float t,ex,wv;uniform vec3 home,spot;varying vec3 vC;
      vec3 skin(float k){return mix(mix(vec3(.08,.035,.02),vec3(.30,.14,.07),smoothstep(0.,.5,k)),vec3(.62,.36,.24),smoothstep(.5,1.,k));}
      void main(){vec3 p=position;float r=iS.y;float e=clamp(ex*1.5-r*.55,0.,1.);float ang=atan(iP.z,iP.x);float w=exp(-pow(mod(ang-wv+9.42478,6.28318)-3.14159,2.)*9.)*step(-50.,wv);e=max(e,w);
      float ph=r*40.;float j=abs(sin(t*(5.+r*2.5)+ph))*e;float stand=smoothstep(.25,.6,e);
      if(aPart>1.5&&aPart<2.5){float up=smoothstep(.35,.8,e)*step(.3,fract(r*7.3));if(up>.01){float a=up*(2.65+.3*sin(t*9.+ph));vec2 q=vec2(p.y-.93,p.z);float c=cos(a),s=sin(a);p.y=.93+q.x*c-q.y*s;p.z=q.x*-s+q.y*c;p.x*=1.+up*.35;}}
      if(aPart<3.5){p.y+=stand*.34;}else{p.z*=1.-stand*.6;p.y*=1.+stand*.6;}
      p.y+=j*.16;p.x+=sin(t*1.3+ph)*.02;p*=.94+.14*fract(r*13.7);
      float c=cos(iP.w),s=sin(iP.w);vec3 n=normal;p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iP.xyz;n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
      vec3 col=aPart<.5?iC:aPart<1.5?skin(iS.x):aPart<2.5?mix(iC,skin(iS.x),(1.-smoothstep(.70,.72,position.y))*step(.35,fract(r*3.1))):aPart<3.5?mix(vec3(.012,.008,.007),vec3(.22,.12,.05),iS.z*iS.z):vec3(.02,.022,.035);
      vec3 toC=normalize(vec3(-iP.x*.6,6.-iP.y*.4,-iP.z));float dl=max(0.,dot(n,toC))*.8+.2;float up_=n.y*.5+.5;float dist=length(iP.xz*vec2(.6,1.));
      float fall=.95/(1.+pow(max(0.,dist-9.)*.105,2.)*3.2)+.055;vC=col*(spot*dl*fall*1.15+home*up_*.22+vec3(.02,.02,.035));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(max(vC,0.),1.);}'
  });
  A.crowd = []; const secs = {}, flash = [];
  const seat = (deck, i, dens) => {
    const { d, y } = rowPos(deck, i), L = ringLen(d), n = Math.floor(L / .62); for (let k = 0; k < n; k++) {
      const u = k / n; if ((u * 40 + .5) % 1 < .085 || Math.random() > dens) continue; const q = ringAt(u * L, d + .12); if (deck === LOW && i < 1 && q[3] > .9 && Math.abs(q[0]) < 3.4) continue;
      const fan = Math.random(), hm = fan < .42, r = Math.random(); const c = hm ? A.hC : fan < .5 ? A.aC : pick(A.pal);
      const o = { x: q[0] + rnd(-.06, .06), y, z: q[1] + rnd(-.05, .05), a: Math.atan2(-q[2], -q[3]), c, team: hm ? 0 : fan < .5 ? 1 : 2, sk: Math.random(), r, hr: Math.random() };
      const key = (deck === UP ? 'u' : 'l') + (Math.abs(q[3]) > .75 ? (q[3] > 0 ? 'zp' : 'zn') + (q[0] > 0 ? 'a' : 'b') : q[2] > 0 ? 'xp' : 'xn'); (secs[key] ||= []).push(o); if (Math.random() < .14) flash.push(o.x, o.y + 1.2, o.z, r * 97 % 1);
    }
  };
  A.pal = ['#d8d4cc', '#2c2f3a', '#8a2f2f', '#2f4a7a', '#c9a35a', '#3c3c3c', '#6f7f8c', '#a34d6b', '#e8e8e8', '#1c1c22', '#49624a'].map(c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; });
  for (let i = 0; i < LOW.n; i++) seat(LOW, i, .96); for (let i = 0; i < UP.n; i++) seat(UP, i, .9 * Q.crowd);
  for (const k in secs) { secs[k].sort((a, b) => (a.r * 57.3 % 1) - (b.r * 57.3 % 1)); const m = mk(secs[k]); m.userData.list = secs[k]; A.crowd.push(m); }
  // camera flashes and phone lights
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(flash.filter((_, i) => i % 4 < 3), 3)); fg.setAttribute('r', new THREE.Float32BufferAttribute(flash.filter((_, i) => i % 4 === 3), 1));
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: R.time, ex: A.ex, res: R.uRes }, vertexShader: `attribute float r;uniform float t,ex;uniform vec2 res;varying float v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float s=floor(t*3.+r*31.);float h=fract(sin(s*12.98+r*781.2)*43758.5);float on=step(1.-.012-.1*ex*ex,h);float f=fract(t*3.+r*31.);v=on*exp(-f*7.);gl_PointSize=v>.02?res.y*.42/-m.z:0.;}`, fragmentShader: 'varying float v;void main(){vec2 d=gl_PointCoord-.5;float a=exp(-dot(d,d)*34.);gl_FragColor=vec4(vec3(2.2,2.4,2.8)*v*a,a*v);}' });
  const fp = new THREE.Points(fg, fm); fp.frustumCulled = false; R.scene.add(fp);
}

function buildLights() {
  const S = R.scene, L = A.L = {};
  L.hemi = new THREE.HemisphereLight(0xdfe6ff, 0x8a5a34, .62); S.add(L.hemi);
  const k = L.key = new THREE.DirectionalLight(0xfff2df, 2.5); k.position.set(5, 19, 7); k.castShadow = Q.shadow > 0; k.shadow.mapSize.setScalar(Q.shadow || 512); k.shadow.bias = -.0006; k.shadow.normalBias = .025; k.shadow.radius = 3.2;
  const c = k.shadow.camera; c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 4; c.far = 36; S.add(k, k.target);
  L.f1 = new THREE.DirectionalLight(0xbcd0ff, .85); L.f1.position.set(-14, 12, -10); L.f2 = new THREE.DirectionalLight(0xffd9b0, .55); L.f2.position.set(-3, 9, 16); S.add(L.f1, L.f2);
  for (const q of [L.hemi, k, L.f1, L.f2]) q.layers.enable(LAYER_REFL);
  // ceiling rig
  const g = new THREE.Group(), bar = std(0x1a1a20, .5, .6), panel = new THREE.MeshBasicMaterial({ color: new THREE.Color(7.5, 7.1, 6.4), fog: false }), pg = new THREE.BoxGeometry(1.5, .08, .7), hs = new THREE.BoxGeometry(1.7, .3, .9);
  const cones = []; for (const z of [-9.5, -4.2, 4.2, 9.5]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(44, .18, .18), bar); t.position.set(0, 19.4, z); g.add(t); const t2 = t.clone(); t2.position.y = 20.4; g.add(t2);
    for (let x = -18; x <= 18; x += 4.5) { const h = new THREE.Mesh(hs, bar), q = new THREE.Mesh(pg, panel); h.position.set(x, 18.95, z); q.position.set(x, 18.76, z); q.layers.enable(LAYER_REFL); g.add(h, q); if (Math.abs(x) < 15) cones.push([x, z]); }
  }
  for (let x = -20; x <= 20; x += 8) { const t = new THREE.Mesh(new THREE.BoxGeometry(.18, .18, 26), bar); t.position.set(x, 20.4, 0); g.add(t); }
  S.add(g);
  // soft shafts under the rig
  const cg = new THREE.CylinderGeometry(.5, 3.1, 15.5, 14, 1, true), cm = A.beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: .03 }, c: { value: new THREE.Color(1, .93, .82) } }, vertexShader: 'varying vec3 n,v;varying float y;void main(){y=uv.y;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalMatrix*mat3(instanceMatrix)*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v;varying float y;uniform float k;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(c*k*f*smoothstep(0.,.95,y)*smoothstep(1.5,7.,length(v)),1.);}' });
  const im = new THREE.InstancedMesh(cg, cm, cones.length); const m = new THREE.Matrix4(); cones.forEach(([x, z], i) => { m.makeTranslation(x, 11, z); im.setMatrixAt(i, m); }); im.frustumCulled = false; S.add(im);
  // moving team-colour spotlights
  A.movers = []; for (let i = 0; i < 6; i++) { const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec3 n,v;varying float y;void main(){y=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: cm.fragmentShader }); const g2 = new THREE.CylinderGeometry(.15, 1.7, 26, 16, 1, true); g2.translate(0, -13, 0); const q = new THREE.Mesh(g2, mt); q.position.set(-15 + i * 6, 18.6, i % 2 ? -8 : 8); q.frustumCulled = false; S.add(q); A.movers.push(q); }
  // image-based light from the same rig
  const es = new THREE.Scene(); es.background = new THREE.Color(.05, .045, .06); const em = (w, h, d, x, y, z, r, gr, b) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gr, b) })); q.position.set(x, y, z); es.add(q); };
  for (const z of [-6, -2, 2, 6]) for (const x of [-9, -3, 3, 9]) em(2.2, .1, .9, x, 11, z, 15, 14, 12); em(40, .1, 40, 0, -4, 0, .5, .3, .16); em(30, 2, .1, 0, 3, -16, .5, .6, 1); em(30, 2, .1, 0, 3, 16, .5, .6, 1); em(.1, 2, 30, 17, 3, 0, 1, .5, .3); em(.1, 2, 30, -17, 3, 0, 1, .5, .3);
  const pm = new THREE.PMREMGenerator(R.r); S.environment = pm.fromScene(es, .03).texture;
}

// ---- hoops
function buildHoop(side) {
  const S = R.scene, G = new THREE.Group(), H = { side, G, bend: 0, bv: 0, shake: 0, light: 0 }; S.add(G);
  const x = v => side * v, box = (w, h, d, px, py, pz, m, p = G, sh = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); b.castShadow = sh; b.receiveShadow = true; p.add(b); return b; };
  const pad = H.pad = std(0xffffff, .55), steel = std(0x1c1d22, .35, .7), st = H.stand = new THREE.Group(); G.add(st);
  box(2.0, .42, 1.25, x(17.05), .24, 0, pad, st); box(.5, 1.5, .8, x(16.2), 1.0, 0, pad, st);
  const arm = (x0, y0, x1, y1, t, z) => { const L = Math.hypot(x1 - x0, y1 - y0), b = box(L, t, t, x((x0 + x1) / 2), (y0 + y1) / 2, z, steel, st); b.rotation.z = Math.atan2(y1 - y0, x(x1 - x0)); if (side < 0) b.rotation.z = Math.atan2(y1 - y0, -(x1 - x0)); return b; };
  arm(16.6, .5, 14.3, 3.35, .2, 0); arm(17.2, .5, 14.0, 3.75, .13, .24); arm(17.2, .5, 14.0, 3.75, .13, -.24); arm(14.4, 3.35, 13.2, 3.35, .15, 0); arm(14.1, 3.75, 13.2, 3.75, .1, .3); arm(14.1, 3.75, 13.2, 3.75, .1, -.3);
  const bd = H.board = new THREE.Group(); bd.position.set(x(BOARD_X), 3.43, 0); G.add(bd);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.07, 1.83), new THREE.MeshStandardMaterial({ color: 0xcfe4ee, transparent: true, opacity: .13, roughness: .04, metalness: .1, envMapIntensity: 2.4, depthWrite: false })); glass.position.x = x(.02); bd.add(glass);
  const [c, g] = mkCanvas(366, 214); g.strokeStyle = '#fff'; g.lineWidth = 11; g.strokeRect(5, 5, 356, 204); g.lineWidth = 10; g.strokeRect(122, 78, 122, 92);
  const mk = new THREE.Mesh(new THREE.PlaneGeometry(1.83, 1.07), new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, side: THREE.DoubleSide, roughness: .5, depthWrite: false })); mk.rotation.y = -side * Math.PI / 2; mk.position.x = x(-.001); bd.add(mk);
  const fr = std(0x2a2c33, .4, .6); box(.07, .05, 1.9, x(.02), .56, 0, fr, bd); box(.07, 1.12, .05, x(.02), 0, .94, fr, bd); box(.07, 1.12, .05, x(.02), 0, -.94, fr, bd); box(.1, .1, 1.92, x(.02), -.56, 0, pad, bd);
  H.led = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }); for (const z of [-.905, .905]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.02, 1.02, .02), H.led); l.position.set(x(-.02), 0, z); bd.add(l); } const lt = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, 1.8), H.led); lt.position.set(x(-.02), .525, 0); bd.add(lt);
  box(.22, .42, .72, x(.12), .86, 0, steel, bd); const clk = new THREE.Mesh(new THREE.PlaneGeometry(.68, .38), new THREE.MeshBasicMaterial({ map: A.clkT, color: new THREE.Color(1.9, 1.9, 1.9), fog: false })); clk.rotation.y = -side * Math.PI / 2; clk.position.set(x(.005), .86, 0); bd.add(clk);
  const rm = H.rim = new THREE.Group(); rm.position.set(x(BOARD_X), RIM_Y, 0); G.add(rm); const or = std(0xe8451a, .32, .35, { emissive: 0x4a1000 });
  const t = new THREE.Mesh(new THREE.TorusGeometry(RIM_R + .009, .0105, 10, 40), or); t.rotation.x = Math.PI / 2; t.position.x = x(-(BOARD_X - HOOP_X)); t.castShadow = true; rm.add(t);
  box(.13, .03, .13, x(-.075), -.005, 0, or, rm); box(.02, .15, .18, x(-.012), -.03, 0, or, rm); for (const s of [-1, 1]) { const b = box(.16, .012, .02, x(-.1), -.035, s * .06, or, rm); b.rotation.y = side * s * -.35; }
  // net: verlet grid hung from the rim
  const C = 14, N = 7, n = H.net = { C, N, p: new Float32Array(C * N * 3), q: new Float32Array(C * N * 3), r: [], hot: 1 }; const wr = [1, .92, .82, .74, .68, .64, .63], len = .44;
  for (let j = 0; j < N; j++) for (let i = 0; i < C; i++) { const a = (i + (j % 2) * .5) / C * TAU, k = (j * C + i) * 3, r = RIM_R * wr[j]; n.p[k] = n.q[k] = x(HOOP_X) + Math.cos(a) * r; n.p[k + 1] = n.q[k + 1] = RIM_Y - j / (N - 1) * len; n.p[k + 2] = n.q[k + 2] = Math.sin(a) * r; }
  n.home = n.p.slice(); const con = (a, b, k = 1) => { const d = Math.hypot(n.p[a * 3] - n.p[b * 3], n.p[a * 3 + 1] - n.p[b * 3 + 1], n.p[a * 3 + 2] - n.p[b * 3 + 2]); n.r.push([a, b, d, k]); };
  const cords = []; for (let j = 0; j < N - 1; j++) for (let i = 0; i < C; i++) { const a = j * C + i, b = (j + 1) * C + i, c2 = (j + 1) * C + (j % 2 ? (i + 1) % C : (i + C - 1) % C); con(a, b); con(a, c2); cords.push(a, b, a, c2); } for (let j = 1; j < N; j++) for (let i = 0; i < C; i++) con(j * C + i, j * C + (i + 1) % C, .25);
  // each cord is a camera-facing ribbon
  const m = cords.length / 2; n.cords = cords; n.g = new THREE.BufferGeometry(); n.va = new THREE.BufferAttribute(new Float32Array(m * 12), 3); n.vb = new THREE.BufferAttribute(new Float32Array(m * 12), 3); n.va.setUsage(THREE.DynamicDrawUsage); n.vb.setUsage(THREE.DynamicDrawUsage);
  const sd = new Float32Array(m * 4), id = []; for (let i = 0; i < m; i++) { sd.set([-1, 1, -1, 1], i * 4); id.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); } n.g.setAttribute('position', n.va); n.g.setAttribute('dir', n.vb); n.g.setAttribute('sd', new THREE.BufferAttribute(sd, 1)); n.g.setIndex(id);
  n.mesh = new THREE.Mesh(n.g, A.netMat ||= new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 dir;attribute float sd;varying float s,h;void main(){vec4 m=viewMatrix*vec4(position,1.);vec3 d=mat3(viewMatrix)*dir;vec3 o=normalize(cross(d,m.xyz));m.xyz+=o*sd*max(.0055,-m.z*.0007);s=sd;h=position.y;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float s,h;void main(){float k=.62+.38*sqrt(max(0.,1.-s*s*.8));gl_FragColor=vec4(vec3(.98,.95,.9)*k*(.72+.5*smoothstep(2.6,3.05,h)),1.);}' })); n.mesh.frustumCulled = false; S.add(n.mesh);
  refl(G); refl(n.mesh); glass.layers.disable(LAYER_REFL); return H;
}
function stepNet(H, dt, balls) {
  const n = H.net, { p, q, C, N } = n; for (const b of balls) if (Math.abs(b.p.x - H.side * HOOP_X) < .6 && Math.abs(b.p.z) < .6 && b.p.y > 2.2 && b.p.y < 3.4) n.hot = 1.6; if (Math.abs(H.bend) > .002) n.hot = 1.2;
  if (n.hot <= 0) return; n.hot -= dt; const h = Math.min(dt, .02), dr = -H.bend * .3;
  for (let i = C; i < C * N; i++) { const k = i * 3; for (let a = 0; a < 3; a++) { const v = (p[k + a] - q[k + a]) * .965; q[k + a] = p[k + a]; p[k + a] += v + (a === 1 ? -9.8 * h * h : 0) + (n.home[k + a] - p[k + a]) * (a === 1 ? .02 : .035); } }
  for (let i = 0; i < C; i++) p[i * 3 + 1] = n.home[i * 3 + 1] + dr;
  for (let it = 0; it < 5; it++) {
    for (const [a, b, d, s] of n.r) { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.hypot(dx, dy, dz) || 1e-6, f = (l - d) / l * .5 * s * (l > d ? 1 : .35), ta = a < C, tb = b < C; if (!ta) { const m = tb ? 2 : 1; p[i] += dx * f * m; p[i + 1] += dy * f * m; p[i + 2] += dz * f * m; } if (!tb) { const m = ta ? 2 : 1; p[j] -= dx * f * m; p[j + 1] -= dy * f * m; p[j + 2] -= dz * f * m; } }
    for (const b of balls) for (let i = C; i < C * N; i++) { const k = i * 3, dx = p[k] - b.p.x, dy = p[k + 1] - b.p.y, dz = p[k + 2] - b.p.z, l = Math.hypot(dx, dy, dz); if (l < BALL_R + .012 && l > 1e-5) { const f = (BALL_R + .012 - l) / l; p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f; } }
  }
  n.dirty = true;
}
function drawNet(H) {
  const n = H.net; if (!n.dirty && n.drawn) return; n.dirty = false; n.drawn = true; const P_ = n.p, a = n.va.array, d = n.vb.array;
  for (let i = 0, k = 0; i < n.cords.length; i += 2, k += 12) { const s = n.cords[i] * 3, e = n.cords[i + 1] * 3, dx = P_[e] - P_[s], dy = P_[e + 1] - P_[s + 1], dz = P_[e + 2] - P_[s + 2]; for (let v = 0; v < 4; v++) { const o = v < 2 ? s : e; a[k + v * 3] = P_[o]; a[k + v * 3 + 1] = P_[o + 1]; a[k + v * 3 + 2] = P_[o + 2]; d[k + v * 3] = dx; d[k + v * 3 + 1] = dy; d[k + v * 3 + 2] = dz; } }
  n.va.needsUpdate = n.vb.needsUpdate = true;
}

// ---- centre-hung scoreboard
function buildJumbo() {
  const G = new THREE.Group(); G.position.set(0, 13.9, 0); R.scene.add(G); [A.jCv] = mkCanvas(768, 432); A.jT = tex(A.jCv); const fr = std(0x101116, .4, .6);
  const b = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.6, 4.4), fr); G.add(b);
  const feed = A.feed = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, on: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,u*vec2(.7,.62)+vec2(.15,.16)).rgb;c=c/(1.+c*.35);vec2 g=abs(fract(u*vec2(160.,90.))-.5);gl_FragColor=vec4(c*1.25*(1.-.35*max(g.x,g.y)),1.);}' });
  const sm_ = new THREE.MeshBasicMaterial({ map: A.jT, color: new THREE.Color(1.35, 1.35, 1.35), fog: false }), P_ = (w, h, x, y, z, ry, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = ry; G.add(q); };
  P_(5.7, 3.2, 0, 0, 2.23, 0, sm_); P_(5.7, 3.2, 0, 0, -2.23, Math.PI, sm_); P_(4.1, 3.2, 3.03, 0, 0, Math.PI / 2, sm_); P_(4.1, 3.2, -3.03, 0, 0, -Math.PI / 2, sm_);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, .55, 40, 1, true), new THREE.MeshBasicMaterial({ map: A.ledT, side: THREE.DoubleSide, color: new THREE.Color(1.6, 1.6, 1.6), fog: false })); ring.position.y = -2.2; G.add(ring);
  for (const [x, z] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 6), fr); c.position.set(x, 4.6, z); G.add(c); } refl(G); A.jumbo = G;
}
function paintBoards(s) {
  let g = A.clkCv.getContext('2d'); g.fillStyle = '#08080a'; g.fillRect(0, 0, 256, 144); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 104px ${FONT_U}`; g.fillStyle = '#ff3b22'; g.fillText(s.shot, 128, 62); g.font = `700 46px ${FONT_U}`; g.fillStyle = '#ffc24a'; g.fillText(s.clock, 128, 122); A.clkT.needsUpdate = true;
  g = A.jCv.getContext('2d'); const H = s.home, V = s.away; g.fillStyle = '#0b0b10'; g.fillRect(0, 0, 768, 432);
  [[H, s.score[0], 0], [V, s.score[1], 1]].forEach(([t, n, i]) => { const x = i * 384; g.fillStyle = i ? t.b === '#ffffff' ? t.a : t.b : t.a; g.fillRect(x, 0, 384, 292); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 384, 84); const bg = g.fillStyle; const ink = inkOn(i ? t.b === '#ffffff' ? t.a : t.b : t.a); g.fillStyle = ink; g.textAlign = 'center'; g.font = `900 64px ${FONT_D}`; g.fillText(t.name.toUpperCase(), x + 192, 46); g.font = `900 220px ${FONT_D}`; g.fillText(n, x + 192, 196); });
  g.fillStyle = '#fff'; g.font = `900 126px ${FONT_D}`; g.textAlign = 'center'; g.fillText(s.msg || s.clock, 384, 368, 740); g.font = `700 54px ${FONT_U}`; if (!s.msg) { g.textAlign = 'left'; g.fillText(s.q, 36, 368); g.textAlign = 'right'; g.fillStyle = '#ff5a3c'; g.fillText(s.shot, 732, 368); } A.jT.needsUpdate = true;
}

function buildProps() {
  // scorer's table, benches, photographers
  const S = R.scene, dk = std(0x15151b, .5); const tb = new THREE.Mesh(new THREE.BoxGeometry(5.6, .78, .7), dk); tb.position.set(0, .39, 10.05); S.add(tb);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, .7), new THREE.MeshBasicMaterial({ map: A.adT, color: new THREE.Color(1.2, 1.2, 1.2), fog: false })); face.position.set(0, .4, 9.69); face.rotation.y = Math.PI; S.add(refl(face));
}

function dressArena(home, away) {
  A.home = home; A.away = away; paintCourt(home); paintLED(home, away);
  const h = new THREE.Color(home.a), v = new THREE.Color(away.a), w = new THREE.Color(home.b === '#ffffff' ? '#f2f2f2' : home.b); A.uHome.value.copy(h).multiplyScalar(.7).addScalar(.04);
  for (const m of A.crowd) { const a = m.geometry.attributes.iC; m.userData.list.forEach((o, i) => { if (o.team === 2) return; const q = o.team ? v : (o.r * 31 % 1 < .7 ? h : w); a.setXYZ(i, q.r, q.g, q.b); }); a.needsUpdate = true; }
  for (const H of A.hoops) H.pad.color.set(home.a); A.movers.forEach((m, i) => { m.material.uniforms.c.value.set([home.a, home.c, home.a][i % 3]); });
  R.uRim.value.copy(h).lerp(new THREE.Color(1, 1, 1), .55);
}

function initArena(home, away) {
  A.hC = [.5, .5, .5]; A.aC = [.5, .5, .5]; [A.clkCv] = mkCanvas(256, 144); A.clkT = tex(A.clkCv);
  paintCourt(home); buildFloor(); buildStands(); buildLights(); buildCrowd(); buildJumbo(); A.hoops = [buildHoop(1), buildHoop(-1)]; buildProps(); dressArena(home, away);
}

function updateArena(dt, t, S) {
  A.ledT.offset.x = t * .035; for (const a of A.ads) a.offset.x += dt * .02;
  A.movers.forEach((m, i) => { const u = m.material.uniforms, k = damp(u.k.value, A.show || 0, 2.5, dt); u.k.value = k; m.visible = k > .002; m.rotation.x = Math.sin(t * .9 + i * 1.1) * .55 * (i % 2 ? -1 : 1) + (i % 2 ? -.35 : .35); m.rotation.z = Math.cos(t * .7 + i * 2.3) * .5; });
  for (const H of A.hoops) {
    H.bv += (-H.bend * 260 - H.bv * 7) * dt; H.bend += H.bv * dt; H.rim.rotation.z = H.side * H.bend; H.shake = damp(H.shake, 0, 3.2, dt); H.board.rotation.z = H.side * H.bend * .1 + Math.sin(t * 38) * H.shake * .012; H.board.position.y = 3.43 + Math.sin(t * 31) * H.shake * .01;
    H.light = Math.max(0, H.light - dt); H.led.color.setRGB(H.light > 0 ? 6 : 0, 0, 0); drawNet(H);
  }
}
