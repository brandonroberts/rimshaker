// Renderer, planar floor reflection, bloom and final grade.
const COARSE = matchMedia('(pointer:coarse)').matches;
// Workarounds learned from GPU crashes on this device, kept between visits.
const Fix = {
  key: 'rimshaker.fix2',
  tier: COARSE ? 1 : 0, // 0 full, 1 phones, 2 minimal
  mat: 0,     // 0 full lighting, 1 no environment light, 2 simple lighting, 3 unlit
  tex: COARSE ? 1 : 0, // 0 canvas uploads, 1 plain bytes, 2 also half size, 3 flat colours
  noShadow: 0, noPost: 0, skip: [], log: [],
  load() { try { Object.assign(this, JSON.parse(localStorage.getItem(this.key))); } catch { /* none, or private mode */ } },
  save() { const { tier, mat, tex, noShadow, noPost, skip, log } = this; try { localStorage.setItem(this.key, JSON.stringify({ tier, mat, tex, noShadow, noPost, skip, log })); return true; } catch { return false; } },
  text() { return `level ${this.tier}, light ${this.mat}, texture ${this.tex}, shadow ${this.noShadow ? 'off' : 'on'}, effects ${this.noPost ? 'off' : 'on'}, hidden ${this.skip.join(' ') || 'none'}`; }
};
Fix.load();
const litMaterial = o => {
  if (Fix.mat < 2) return new THREE.MeshStandardMaterial(o);
  const { roughness, metalness, envMapIntensity, ...a } = o; if (Fix.mat < 3) return new THREE.MeshLambertMaterial(a);
  const { emissive, emissiveIntensity, emissiveMap, bumpMap, bumpScale, ...b } = a; return new THREE.MeshBasicMaterial(b);
};
// Textures painted on a 2D canvas. Handing the canvas itself to the GPU crashes some phones (seen on Mali-G715), so
// they paint on the CPU and upload plain bytes, with mipmaps built here and sRGB decoded in the shader.
function canvasTexture(cv, srgb, anisotropy) {
  if (!Fix.tex) { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t; }
  const all = []; for (let w = cv.width, h = cv.height; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { all.push({ width: w, height: h, data: new Uint8Array(w * h * 4) }); if (w === 1 && h === 1) break; }
  const read = () => {
    all[0].data.set(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    for (let l = 1; l < all.length; l++) {
      const { width: W, height: H, data: a } = all[l - 1], { width: w, height: h, data: b } = all[l], dx = W > 1 ? 4 : 0, dy = H > 1 ? W * 4 : 0;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0, i = y * (H > 1 ? 2 : 1) * W * 4; x < w; x++, i += dx * 2) for (let c = 0; c < 4; c++, o++) b[o] = a[i + c] + a[i + dx + c] + a[i + dy + c] + a[i + dx + dy + c] + 2 >> 2;
    }
  };
  const use = Fix.tex === 1 ? all : Fix.tex === 2 ? [all[1]] : [all[all.length - 1]], t = new THREE.DataTexture(use[0].data, use[0].width, use[0].height); // 2: half size, 3: one flat colour
  t.generateMipmaps = false; t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  if (use.length > 1) { t.mipmaps = use; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anisotropy; }
  const up = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate').set;
  Object.defineProperty(t, 'needsUpdate', { set(v) { if (v) read(); up.call(t, v); } }); // clones share these bytes
  t.needsUpdate = true; return t;
}
const Q = {
  scale: 1, tier: Fix.tier,
  ...[
    { pr: 2, shadow: 2048, crowd: 1, msaa: 4, floor: 4096, canRefl: true },
    { pr: 1.25, shadow: 1024, crowd: .6, msaa: 0, floor: 2048, canRefl: false },
    { pr: 1, shadow: 0, crowd: .4, msaa: 0, floor: 1024, canRefl: false }
  ][Fix.tier]
};
Q.pr = Math.min(devicePixelRatio || 1, Q.pr); Q.refl = Q.canRefl; if (Fix.noShadow) Q.shadow = 0;
const R = {};
const LAYER_REFL = 1;

// What the renderer is doing now, and what to change if the GPU crashes while doing it.
const Crash = { stage: 'starting', gpu: 'unknown GPU', fix: null, at(stage, fix) { this.stage = stage; this.fix = fix; } };
const simplerLight = () => Fix.mat < 3 ? { mat: Fix.mat + 1 } : null;
const lighterLoad = () => Fix.tier < 2 ? { tier: Fix.tier + 1 } : Fix.noPost ? null : { noPost: 1 };

// Browsers refuse new 3D contexts for a while after a GPU crash. Reload once they allow one again.
function reloadWhenReady() {
  const tryIt = () => { if (!document.hidden && document.createElement('canvas').getContext('webgl2')) location.reload(); else setTimeout(tryIt, 5000); };
  setTimeout(tryIt, 5000);
}

// The browser took the GPU away. Remember a workaround for the step that failed, then start again.
function onContextLost() {
  if (R.lost) return; R.lost = true;
  if (document.hidden) { document.addEventListener('visibilitychange', () => location.reload(), { once: true }); return; } // dropped in the background, not a crash
  if (typeof Cam === 'object' && Cam.stream) { Crash.at('camera shooting', {}); Opt.shoot = 'tap'; saveOpt(); Cam.close(); } // blame the tracker, not the graphics
  Fix.log.push(Crash.stage); const again = Crash.fix && Fix.log.length < 12; if (again) Object.assign(Fix, Crash.fix); const saved = Fix.save();
  loadFailed(again && saved ? 'The 3D graphics crashed. Trying again without the part that failed. This can take a few minutes.' : 'The 3D graphics keep crashing on this device.', crashText());
  if (again && saved) reloadWhenReady();
}
const crashText = () => `${Crash.gpu}. Failed: ${Fix.log.join('; ') || 'none'}. Now: ${Fix.text()}`;

function initRender(canvas) {
  canvas.addEventListener('webglcontextlost', onContextLost);
  let why = ''; canvas.addEventListener('webglcontextcreationerror', e => { why = e.statusMessage || ''; });
  let r; try { r = R.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: Q.tier ? 'default' : 'high-performance', stencil: false }); } catch (e) { R.blocked = true; throw new Error(why || e.message); }
  { const g = r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); Crash.gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); }
  r.setPixelRatio(1); r.autoClear = false;
  r.shadowMap.enabled = Q.shadow > 0; r.shadowMap.type = Q.tier ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
  r.toneMapping = Fix.noPost ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  if (Fix.tex) for (const [chunk, v] of [['map_fragment', 'sampledDiffuseColor'], ['emissivemap_fragment', 'emissiveColor']]) {
    THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].replace(/(vec4 \w+ = texture2D\([^;]*;)/, `$1 ${v}.rgb = mix(pow(${v}.rgb * .9478672986 + .0521327014, vec3(2.4)), ${v}.rgb * .0773993808, step(${v}.rgb, vec3(.04045)));`);
  }
  R.scene = new THREE.Scene(); R.scene.background = new THREE.Color(0x07060a);
  R.scene.fog = new THREE.FogExp2(0x0d0a12, .0085);
  R.cam = new THREE.PerspectiveCamera(40, 1, .1, 170);
  R.rc = new THREE.PerspectiveCamera(); R.rc.matrixAutoUpdate = false; R.rc.matrixWorldAutoUpdate = false; R.rc.layers.set(LAYER_REFL);
  const gl = r.getContext(); let type = THREE.HalfFloatType;
  if (Q.tier > 1 || !r.extensions.get('EXT_color_buffer_half_float') && !r.extensions.get('EXT_color_buffer_float')) type = THREE.UnsignedByteType;
  Q.msaa = Math.min(Q.msaa, gl.getParameter(gl.MAX_SAMPLES) || 0);
  R.type = type;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  R.main = rt({ depthBuffer: true, samples: Q.msaa });
  R.refl = rt({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  R.half = rt(); R.down = [0, 1, 2, 3, 4].map(() => rt()); R.up = [0, 1, 2, 3].map(() => rt());

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  R.fsScene = new THREE.Scene(); R.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  R.fs = new THREE.Mesh(tri, null); R.fs.frustumCulled = false; R.fsScene.add(R.fs);
  const vs = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  R.mDown = mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
    vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(24.));}
    void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625;
    if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.9,l);}
    gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
  R.mUp = mat(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;
    vec3 s(vec2 o){return texture2D(t,vUv+o*px).rgb;}
    void main(){vec3 c=s(vec2(0.))*4.+(s(vec2(-1.,0.))+s(vec2(1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*2.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));
    gl_FragColor=vec4(c/16.*.85+texture2D(b,vUv).rgb,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
  R.mOut = mat(`varying vec2 vUv;uniform sampler2D t,b,h;uniform float time,rad,exp_,sat,flash,fade,dim;uniform vec3 tint;uniform vec2 ctr;
    vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 b_=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b_*x,0.,1.);}
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    void main(){vec2 d=vUv-ctr;vec3 c;float r2=dot(vUv-.5,vUv-.5);
      vec2 ca=(vUv-.5)*r2*.006;c=vec3(texture2D(t,vUv-ca).r,texture2D(t,vUv).g,texture2D(t,vUv+ca).b);
      if(rad>.002){vec3 a=vec3(0.);float n=hash(gl_FragCoord.xy)*.12;for(int i=0;i<8;i++)a+=texture2D(h,vUv-d*rad*(float(i)/8.+n)).rgb;c=mix(c,a/8.,smoothstep(.06,.42,length(d))*min(1.,rad*9.));}
      c=max(c,vec3(0.));c+=texture2D(b,vUv).rgb*.32;c*=exp_;c+=flash*vec3(1.,.95,.86);
      c=aces(c*1.02);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);
      c=mix(c,c*mix(vec3(.93,.97,1.1),vec3(1.05,1.01,.93),smoothstep(.1,.75,l)),.75);
      c*=1.-r2*.85;c*=mix(1.,.42,dim);c*=fade;
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.022;gl_FragColor=vec4(c,1.);}`,
    { t: { value: null }, b: { value: null }, h: { value: null }, time: { value: 0 }, rad: { value: 0 }, exp_: { value: 1 }, sat: { value: 1.12 }, flash: { value: 0 }, fade: { value: 0 }, dim: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, ctr: { value: new THREE.Vector2(.5, .5) } });
  R.uRes = { value: new THREE.Vector2(1, 1) }; R.uRefl = { value: R.refl.texture }; R.uReflK = { value: 1 }; R.time = { value: 0 };
  R.uRim = { value: new THREE.Color(.5, .6, .9) };
}

function sizeRender(w, h) {
  R.cssW = w; R.cssH = h;
  const k = Q.pr * Q.scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
  if (W === R.W && H === R.H) return;
  R.W = W; R.H = H; R.r.setSize(W, H, false);
  R.main.setSize(W, H); R.uRes.value.set(W, H);
  const f = Math.min(1, 640 / Math.max(W, H)) ; if (Q.canRefl) R.refl.setSize(Math.max(2, W * f | 0), Math.max(2, H * f | 0));
  let a = W >> 1 || 1, b = H >> 1 || 1; R.half.setSize(a, b);
  R.down.forEach((t, i) => { a = a >> 1 || 1; b = b >> 1 || 1; t.setSize(a, b); if (R.up[i]) R.up[i].setSize(a, b); });
  R.cam.aspect = w / h; R.cam.updateProjectionMatrix();
}

function pass(m, target) { R.fs.material = m; R.r.setRenderTarget(target); R.r.render(R.fsScene, R.fsCam); }

// Test each graphics feature by itself, simplest first, then draw each object once on its own. This keeps every GPU
// job short, and if one crashes the device we know which one to leave out next time.
async function warmUp(pause) {
  const { r, scene, cam } = R, gl = r.getContext(), px = new Uint8Array(4), undo = [], key = A.L.key, env = scene.environment;
  const flush = () => { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return !gl.isContextLost(); };
  const draw = async (name, fix, shadow = false) => { Crash.at(name, fix); r.shadowMap.needsUpdate = shadow; r.setRenderTarget(Fix.noPost ? null : R.main); r.clear(); r.render(scene, cam); const ok = flush(); await pause(); return ok && !R.lost; };
  const objs = scene.children.filter(o => !o.isLight && !o.isCamera && o !== key.target);
  objs.forEach(o => { undo.push([o, o.visible, o.frustumCulled]); o.traverse(c => { if (c !== o) undo.push([c, c.visible, c.frustumCulled]); }); o.visible = false; });

  key.castShadow = false; scene.environment = null;
  if (!await draw('empty scene', simplerLight())) return false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); quad.frustumCulled = false; quad.position.copy(cam.position).add(new THREE.Vector3(0, 0, -3).applyQuaternion(cam.quaternion)); quad.quaternion.copy(cam.quaternion); scene.add(quad);
  const probe = async (name, fix, material, shadow) => { quad.material = material; quad.receiveShadow = !!shadow; const ok = await draw(name, fix, shadow); material.dispose(); return ok; };
  const map = A.ftex, O = { map, roughness: .5 };
  if (!await probe('plain test', lighterLoad(), new THREE.MeshBasicMaterial())) return false;
  if (!await probe('texture test', Fix.tex < 3 ? { tex: Fix.tex + 1 } : null, new THREE.MeshBasicMaterial({ map }))) return false;
  if (Fix.mat < 3 && !await probe('simple light test', { mat: 3 }, new THREE.MeshLambertMaterial({ map }))) return false;
  if (Fix.mat < 2 && !await probe('full light test', { mat: 2 }, new THREE.MeshStandardMaterial(O))) return false;
  scene.environment = env;
  if (Fix.mat < 1 && !await probe('environment light test', { mat: 1 }, new THREE.MeshStandardMaterial(O))) return false;
  key.castShadow = Q.shadow > 0;
  if (Q.shadow && Fix.mat < 3) { quad.castShadow = true; if (!await probe('shadow test', { noShadow: 1 }, litMaterial(O), true)) return false; }
  scene.remove(quad); quad.geometry.dispose();

  for (let i = 0; i < objs.length; i++) {
    const o = objs[i]; if (Fix.skip.includes(i)) { scene.remove(o); continue; }
    const types = new Set(); let lit = false; o.traverse(c => { c.visible = true; c.frustumCulled = false; for (const m of [].concat(c.material || [])) { types.add(m.type); lit ||= m.lights || /Standard|Lambert/.test(m.type); } });
    const name = `object ${i} ${o.type} ${[...types].join('+')}`, hide = { skip: [...Fix.skip, i] };
    if (!await draw(name, lit && simplerLight() || hide)) return false;
    if (Q.shadow && !await draw(name + ' shadow', { noShadow: 1 }, true)) return false;
    o.visible = false;
  }
  for (const [o, v, f] of undo) { o.visible = v; o.frustumCulled = f; }
  Crash.at('full frame', Fix.noPost ? lighterLoad() : { noPost: 1 }); renderFrame(); if (!flush()) return false; await pause(); if (R.lost) return false;
  Crash.at('playing', lighterLoad());
  return true;
}

const _flipY = new THREE.Matrix4().makeScale(1, -1, 1);
function renderFrame() {
  const { r, scene, cam, rc } = R;
  cam.updateMatrixWorld();
  r.shadowMap.needsUpdate = true;
  if (Q.refl) {
    // Mirror the camera in the floor. The extra flip keeps triangle winding; the floor shader samples with v inverted.
    rc.matrixWorld.copy(cam.matrixWorld).premultiply(_flipY).multiply(_flipY);
    rc.matrixWorldInverse.copy(rc.matrixWorld).invert();
    rc.projectionMatrix.copy(cam.projectionMatrix); rc.projectionMatrix.elements[9] *= -1;
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    r.setRenderTarget(R.refl); r.clear(); r.render(scene, rc);
  }
  r.setRenderTarget(Fix.noPost ? null : R.main); r.clear(); r.render(scene, cam); if (Fix.noPost) return;
  const D = R.mDown.uniforms, U = R.mUp.uniforms;
  D.t.value = R.main.texture; D.px.value.set(1 / R.W, 1 / R.H); D.th.value = 0; pass(R.mDown, R.half);
  let src = R.half;
  R.down.forEach((t, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.th.value = i ? 0 : 1.15; pass(R.mDown, t); src = t; });
  for (let i = 3; i >= 0; i--) { U.t.value = src.texture; U.b.value = R.down[i].texture; U.px.value.set(1 / src.width, 1 / src.height); pass(R.mUp, R.up[i]); src = R.up[i]; }
  const O = R.mOut.uniforms; O.t.value = R.main.texture; O.b.value = R.up[0].texture; O.h.value = R.half.texture; O.time.value = R.time.value;
  pass(R.mOut, null);
}
