/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — the stage: renderer, camera, sky, light, water, scenery, studio.
// Model-agnostic: a model plugs in its waterline footprint and floor height, and its size class
// through `opts.scale` (1 = a dinghy-sized model, ~4 = a 40 m ship): scenery, fog, waves,
// shadows and the studio floor grow with it so every model sits in a believable world.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { canvasTex, rnd } from './geometry.js';
import { createDrawn, DRAWING, DRAWN } from './drawn.js';

export const COL = { top: '#2c82cf', mid: '#8fc9ee', horizon: '#d6ecf8', deep: '#0b4c70', shallow: '#1d88ad', skyRefl: '#a7d6f1', seabed: '#0e5677', ground: '#9a9670' };
const HB_N = 32;   // waterline samples passed to the water shader

// Light of a scene besides COL; a palette may override any of these keys too.
// envI scales the sky reflections on the model (each material keeps its own envMapIntensity as the base);
// relief scales the surface relief of surface.js (the explorer applies it).
const LIGHT = { sun: '#fff3df', sunI: 2.1, sunDir: [5, 8, 4.5], hemiSky: '#dff1ff', hemiGround: '#2c5d74', hemiI: .35, envGround: '#2f6f8f', envI: 1, relief: 1,
  exposure: 1, glow: '#ffffff', glowA: 0, clouds: 0, cloudC: '#ffffff', cloudS: '#9aa9b6' };

// opts: { scale = 1, view: { minDistance, maxDistance, fov }, marks = false, scenery = true, shadowMap = 2048,
//         waterAlpha = .56, ground, palette: { …COL/LIGHT keys }, palettes: [{ key, …COL/LIGHT keys }] }
//   waterAlpha: how opaque the sea is next to the model (lower shows more of the hull under water).
//   ground: { y } — a model on land (a building): no sea, a plain unlit far ground at height y instead
//   (colour palette.ground: give it the horizon colour and it melts into the sky); the model adds its
//   own terrain near it to `scenery`.
//   studioDisc: false — the Studio floor is the plain stage colour, with no lighter disc and rings;
//   { color, r } — a pool of that colour (exact, not tone-mapped) under the model, r × scale metres across,
//   fading into the stage colour, no rings.
//   paper: true — the sky and the far ground keep their exact colours (no tone mapping), so a horizon
//   colour equal to the page colour (--stage) shows as exactly that: the scene can melt into the page.
//   palette overrides the base sky, sea and light (e.g. a darker sea). palettes are presets on top of
//   that base (the first one is the start): setPalette(key) switches, onPalette(fn) lets a model
//   recolour its own scenery. scenery: false leaves out the islands and clouds.
//   A palette with drawn: true or { …settings } shows the scene as an ink-and-wash drawing (drawn.js);
//   swatch: a CSS background for its button in the looks (default: sky over sea).
//   farGround: false hides the far ground of a land stage in that palette (the sky then comes down to the
//   model's own terrain, with no seam at the horizon: right for the drawn look, where it melts into paper).
//   stageColor: the Studio colour in that palette, over the page's (--stage).
//   tune({ …keys }) changes the current palette live (developer panel): only what changed is redone.
export function createStage(canvas, opts = {}) {
  const k = opts.scale || 1, rk = Math.sqrt(k), C = { ...COL, ...LIGHT, ...opts.palette };
  THREE.ColorManagement.legacyMode = false;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;   // cutaway views clip selected materials

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.view?.fov || 34, 1, .05 * rk, 2200 * k);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .08;
  controls.minDistance = opts.view?.minDistance ?? .8; controls.maxDistance = opts.view?.maxDistance ?? 20; controls.maxPolarAngle = 1.62;
  controls.autoRotateSpeed = .6;

  // ---- sky (also the image-based light, so metal and gloss reflect it)
  const SUN = new THREE.Vector3(5, 8, 4.5).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(C.top) }, mid: { value: new THREE.Color(C.mid) }, bottom: { value: new THREE.Color(C.horizon) }, sunDir: { value: SUN },
      glowC: { value: new THREE.Color() }, glowA: { value: 0 }, cloudC: { value: new THREE.Color() }, cloudS: { value: new THREE.Color() }, cloudA: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top, mid, bottom, sunDir, glowC, cloudC, cloudS; uniform float glowA, cloudA; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(mid, top, pow(clamp(h,0.0,1.0), 0.55));
        c = mix(bottom, c, smoothstep(-0.01, 0.16, h));
        float s = max(dot(d, sunDir), 0.0);
        c += glowC * glowA * pow(s, 3.0) * (1.0 - smoothstep(0.0, 0.45, h));   // warm light low round the sun (dawn)
        if (cloudA > 0.0 && h > 0.0) {   // thin streaks on a flat cloud deck: perspective lays them along the horizon
          vec2 p = d.xz / (h + 0.05);
          float n = fbm(p * vec2(0.35, 1.6) + vec2(3.0, 0.0)), m = fbm(p * 1.3 + vec2(-5.0, 2.0));
          float dens = smoothstep(0.52, 0.78, n * 0.75 + m * 0.35) * cloudA * smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.55, 0.95, h));
          c = mix(c, mix(cloudS, cloudC, smoothstep(0.35, 0.8, m) * 0.6 + pow(s, 2.0) * 0.4), dens);
        }
        c += vec3(1.0,0.93,0.78) * (pow(s, 900.0) * 6.0 + pow(s, 14.0) * 0.16);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });
  if (opts.paper) skyMat.toneMapped = false;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900 * k, 48, 24), skyMat);
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(), envSkyMat = skyMat.clone();   // the environment map is made in setPalette
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), envSkyMat));
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32), new THREE.MeshBasicMaterial({ color: C.envGround }));
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -1.5; envScene.add(envGround);
  let envRT = null;

  const hemi = new THREE.HemisphereLight(C.hemiSky, C.hemiGround, C.hemiI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(C.sun, C.sunI);
  sun.position.copy(SUN).multiplyScalar(14 * k);
  sun.castShadow = true; const sm = opts.shadowMap || 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2 * k, far: 30 * k });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .02 * rk;
  scene.add(sun, sun.target);
  const fog = new THREE.Fog(C.horizon, 70 * k, 420 * k);
  scene.fog = fog;

  // ---- water: see-through near the model so underwater parts stay visible; hidden inside the hull footprint
  const waterUniforms = {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color(C.deep) }, uShallow: { value: new THREE.Color(C.shallow) },
    uSkyC: { value: new THREE.Color(C.skyRefl) }, uHorizon: { value: new THREE.Color(C.horizon) }, uSun: { value: SUN },
    uBoatInv: { value: new THREE.Matrix4() }, uHB: { value: new Array(HB_N).fill(0) }, uX0: { value: 0 }, uX1: { value: 0 },
    uK: { value: k }, uRK: { value: rk }, uA: { value: opts.waterAlpha ?? .56 },
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600 * k, 1600 * k, 1, 1), new THREE.ShaderMaterial({
    uniforms: waterUniforms, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep, uShallow, uSkyC, uHorizon, uSun; uniform mat4 uBoatInv; uniform float uHB[${HB_N}]; uniform float uX0, uX1, uK, uRK, uA;
      varying vec3 vW;
      float hbAt(float x){
        float f = clamp((x - uX0) / max(uX1 - uX0, 1e-4), 0.0, 1.0) * ${HB_N - 1}.0; int i = int(floor(f)); int j = i + 1; if (j > ${HB_N - 1}) j = ${HB_N - 1};
        float a = 0.0, b = 0.0;
        for (int k = 0; k < ${HB_N}; k++) { if (k == i) a = uHB[k]; if (k == j) b = uHB[k]; }
        return mix(a, b, fract(f));
      }
      vec2 wv(vec2 p, vec2 d, float k, float a, float s){ return d * (a * k * cos(dot(p, d) * k + uTime * s)); }
      void main(){
        vec3 bl = (uBoatInv * vec4(vW, 1.0)).xyz;
        float inX = step(uX0, bl.x) * step(bl.x, uX1);
        float dz = abs(bl.z) - hbAt(bl.x);
        if (inX > 0.5 && dz < -0.003) discard;
        float dx = max(uX0 - bl.x, bl.x - uX1);
        float d = inX > 0.5 ? dz : length(max(vec2(dx, dz), 0.0));
        vec2 p = vW.xz / uRK;   // bigger models: longer waves
        vec2 g = wv(p, normalize(vec2(1.0, .35)), 1.25, .03, 1.1) + wv(p, normalize(vec2(-.45, 1.0)), 2.2, .014, 1.7)
               + wv(p, normalize(vec2(.7, -.8)), 4.9, .005, 2.4) + wv(p, normalize(vec2(-.9, -.25)), 9.7, .0022, 3.3)
               + wv(p, normalize(vec2(.25, .95)), 18.0, .0009, 4.6) + wv(p, normalize(vec2(.95, .1)), 31.0, .0004, 6.0);
        g /= uRK;   // same wave steepness at every scale
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float ndv = max(dot(n, V), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.15, 1.0, ndv));
        col = mix(col, uSkyC, fres * 0.85);
        vec3 R = reflect(-V, n);
        col += vec3(1.0, 0.95, 0.82) * (pow(max(dot(R, uSun), 0.0), 220.0) * 2.4 + pow(max(dot(R, uSun), 0.0), 24.0) * 0.08);
        float foam = (1.0 - smoothstep(0.0, 0.07 * uRK, d)) * (0.6 + 0.4 * sin(uTime * 2.3 + (bl.x * 23.0 + bl.z * 13.0) / uRK));
        col = mix(col, vec3(0.94, 0.97, 1.0), foam * 0.7);
        col = mix(col, uHorizon, smoothstep(40.0 * uK, 420.0 * uK, length(vW.xz)));
        float a = mix(uA, 1.0, smoothstep(1.4 * uK, 7.0 * uK, length(vW.xz)));
        a = max(a, foam * 0.75);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);
  const seabed = new THREE.Mesh(new THREE.PlaneGeometry(1600 * k, 1600 * k), new THREE.MeshBasicMaterial({ color: C.seabed }));
  seabed.rotation.x = -Math.PI / 2; seabed.position.y = -5 * k; scene.add(seabed);
  // ---- land: a far ground in place of the sea (made only for models on land, so a ship's page has no extra shader)
  const onLand = !!opts.ground;
  let ground = null;
  if (onLand) {
    ground = new THREE.Mesh(new THREE.PlaneGeometry(1600 * k, 1600 * k), new THREE.MeshBasicMaterial({ color: C.ground, toneMapped: !opts.paper }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = opts.ground.y ?? 0; scene.add(ground);
    water.visible = seabed.visible = false;
  }

  // ---- distant islands, clouds and (for sailing models) two race marks
  const scenery = new THREE.Group(); scene.add(scenery);   // a model may add its own backdrop here (shown on the water only)
  const scenic = opts.scenery !== false;
  const land = new THREE.MeshStandardMaterial({ color: '#5f9a5a', flatShading: true, roughness: .9 });
  const rock = new THREE.MeshStandardMaterial({ color: '#c9b98d', flatShading: true, roughness: 1 });
  for (const [x, z, r, h] of scenic ? [[-90, -150, 28, 11], [70, -190, 40, 16], [210, -60, 34, 10], [-210, 60, 46, 18], [40, 240, 30, 9], [-120, 220, 22, 7]] : []) {
    const g = new THREE.IcosahedronGeometry(1, 1); g.scale(r * k, h * k, r * k * .75);
    const m = new THREE.Mesh(g, land); m.position.set(x * k, -h * k * .35, z * k); m.rotation.y = rnd() * 6; scenery.add(m);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r * k * 1.08, r * k * 1.15, 1.2 * k, 9), rock); b.position.set(x * k, -.3 * k, z * k); b.scale.z = .78; scenery.add(b);
  }
  const cloud = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, emissive: '#ffffff', emissiveIntensity: .35, fog: false });
  for (const [x, y, z, s] of scenic ? [[-160, 70, -320, 1], [120, 85, -360, 1.3], [320, 60, -80, .9], [-330, 90, 120, 1.2]] : []) {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10 + rnd() * 9, 1), cloud); m.position.set((i - 2.5) * 13 + rnd() * 6, rnd() * 7, rnd() * 10); g.add(m); }
    g.position.set(x * k, y * k, z * k); g.scale.setScalar(s * k); scenery.add(g);
  }
  const marks = [];
  if (opts.marks) for (const [x, z, c] of [[-24, -20, '#ff6a1a'], [26, -14, '#f2c12e']]) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: c, roughness: .5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 1.1, 18), mat); body.position.y = .35; g.add(body);
    const top = new THREE.Mesh(new THREE.ConeGeometry(.45, .5, 18), mat); top.position.y = 1.15; g.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.47, .5, .14, 18), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5 })); band.position.y = .55; g.add(band);
    g.position.set(x * k, 0, z * k); g.scale.setScalar(rk); scenery.add(g); marks.push(g);
  }

  // ---- studio: plain floor with a soft shadow
  const studio = new THREE.Group(); studio.visible = false; scene.add(studio);
  // (no depth: its rim would be an edge to the drawn look's ink)
  const shadowFloor = new THREE.Mesh(new THREE.CircleGeometry(6 * k, 64), new THREE.ShadowMaterial({ opacity: .2, depthWrite: false }));
  shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.receiveShadow = true; studio.add(shadowFloor);
  const sd = opts.studioDisc, pool = sd?.color && new THREE.Color(sd.color).convertLinearToSRGB(), rgb = pool && [pool.r, pool.g, pool.b].map(v => Math.round(v * 255)).join();
  const disc = new THREE.Mesh(new THREE.CircleGeometry((sd?.r ?? 4.2) * k, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: !pool, map: canvasTex(512, 512, (c, w) => {
    const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    if (pool) { gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.45, `rgba(${rgb},.85)`); gr.addColorStop(1, `rgba(${rgb},0)`); }
    else { gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    c.fillStyle = gr; c.fillRect(0, 0, w, w);
    if (pool) return;
    c.strokeStyle = 'rgba(40,80,110,.18)'; c.lineWidth = 2; for (const r of [.2, .32, .44]) { c.beginPath(); c.arc(w / 2, w / 2, w * r, 0, Math.PI * 2); c.stroke(); }
  }) }));
  disc.rotation.x = -Math.PI / 2; if (sd !== false) studio.add(disc);

  // Model hooks
  function setWaterline({ x0, x1, hb }) {   // model-local x range and half-breadths at the waterline
    waterUniforms.uX0.value = x0; waterUniforms.uX1.value = x1;
    const out = waterUniforms.uHB.value;
    for (let i = 0; i < HB_N; i++) { const f = i / (HB_N - 1) * (hb.length - 1), a = Math.floor(f), b = Math.min(a + 1, hb.length - 1); out[i] = hb[a] + (hb[b] - hb[a]) * (f - a); }
  }
  function setFloor(y) { shadowFloor.position.y = y; disc.position.y = y - .002 * rk; }
  function setShadowSize(r) {   // half-size of the sun's shadow box: bigger models need more, small ones keep the detail
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix();
  }
  let mode = 'water', pageStage = null;
  function setMode(m, stageColor) {
    mode = m; pageStage = stageColor; const w = mode === 'water';
    scenery.visible = sky.visible = w; studio.visible = !w;
    water.visible = seabed.visible = w && !onLand; if (ground) ground.visible = w && palette.farGround !== false;
    // the studio has no haze: push the fog out of reach instead of removing it, which would rebuild every shader
    fog.near = w ? 70 * k : 1e7; fog.far = w ? 420 * k : 2e7;
    scene.background = w ? null : new THREE.Color(palette.stageColor || stageColor || '#d3e8f5');
    controls.maxPolarAngle = w ? 1.62 : 1.78;
  }
  // Scene colour presets: sky, clouds, sea, fog, sun and fill light, and the reflections made from them.
  const palettes = (opts.palettes?.length ? opts.palettes : [{ key: 'base' }]).map(p => ({ ...C, ...p }));
  const paletteHooks = [];
  let palette = null;
  // keys that change the sky, so the reflections made from it must be made again
  const SKY = ['top', 'mid', 'horizon', 'sunDir', 'glow', 'glowA', 'cloudC', 'cloudS', 'clouds', 'envGround'];
  function setPalette(key) { palette = palettes.find(x => x.key === key) || palettes[0]; apply(palette, true); }
  function tune(o) { Object.assign(palette, o); apply(palette, SKY.some(x => x in o)); }
  function apply(p, sky) {
    SUN.set(...p.sunDir).normalize();
    for (const u of [skyMat.uniforms, envSkyMat.uniforms]) {
      u.top.value.set(p.top); u.mid.value.set(p.mid); u.bottom.value.set(p.horizon); u.sunDir.value.copy(SUN);
      u.glowC.value.set(p.glow); u.glowA.value = p.glowA; u.cloudC.value.set(p.cloudC); u.cloudS.value.set(p.cloudS); u.cloudA.value = p.clouds;
    }
    waterUniforms.uDeep.value.set(p.deep); waterUniforms.uShallow.value.set(p.shallow); waterUniforms.uSkyC.value.set(p.skyRefl); waterUniforms.uHorizon.value.set(p.horizon);
    seabed.material.color.set(p.seabed); fog.color.set(p.horizon); envGround.material.color.set(p.envGround);
    if (ground) { ground.material.color.set(p.ground); ground.visible = mode === 'water' && p.farGround !== false; }
    if (mode !== 'water') scene.background = new THREE.Color(p.stageColor || pageStage || '#d3e8f5');
    hemi.color.set(p.hemiSky); hemi.groundColor.set(p.hemiGround); hemi.intensity = p.hemiI;
    sun.color.set(p.sun); sun.intensity = p.sunI; sun.position.copy(SUN).multiplyScalar(14 * k);
    renderer.toneMappingExposure = p.exposure;
    if (sky) { envRT?.dispose(); envRT = pmrem.fromScene(envScene, .04); scene.environment = envRT.texture; }
    applyEnvI();
    setDrawn(p);
    paletteHooks.forEach(f => f(p));
  }
  function applyEnvI() {   // also called by the explorer once the model is in the scene
    scene.traverse(o => { for (const m of o.isMesh ? [].concat(o.material) : []) if ('envMapIntensity' in m) {
      m.userData.envBase ??= m.envMapIntensity; m.envMapIntensity = m.userData.envBase * palette.envI;
    } });
  }
  function onPalette(fn) { paletteHooks.push(fn); fn(palette); }
  // The drawn look: made the first time a palette asks for it, so other pages never build it.
  let drawn = null;
  function setDrawn(p) {
    DRAWING.value = p.drawn ? 1 : 0;
    if (!p.drawn) return;
    drawn ??= createDrawn(renderer);
    drawn.set({ ...DRAWN, ...(p.drawn === true ? {} : p.drawn) });   // from the defaults: nothing left over from another look
  }
  function render() { if (palette.drawn) drawn.render(scene, camera); else renderer.render(scene, camera); }
  setPalette(palettes[0].key);

  function tick(t, root) {
    waterUniforms.uTime.value = t;
    waterUniforms.uBoatInv.value.copy(root.matrixWorld).invert();
    marks.forEach((m, i) => { m.position.y = Math.sin(t * 1.1 + i * 2) * .06; m.rotation.z = Math.sin(t * .8 + i) * .06; });
  }

  return { renderer, scene, camera, controls, sun, scenery, scale: k, palettes, get palette() { return palette; }, get drawn() { return drawn; },
    setWaterline, setFloor, setShadowSize, setMode, setPalette, tune, onPalette, applyEnvI, tick, render };
}
