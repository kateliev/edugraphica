/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The portable engine's setting: a small glade, as in a book illustration, no real place. Grass, trodden earth,
// wheel marks and two trees; all round it the ground thins out into the plain backdrop (the sky's horizon colour),
// with only a blurred hint of hills and woods behind. Everything is placed by a fixed seed.
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';

let seed = 4711;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
// The glade is an ellipse, longer along the belt's way (x). A driven machine gives its own, wider one, and may ask for a pit.
const GLADE0 = { cx: .4, cz: -1.2, a: 8.6, b: 7 };
let GLADE = GLADE0;
let PIT = null;
export const inPit = (x, z, m = 0) => PIT && x > PIT.x0 - m && x < PIT.x1 + m && z > PIT.z0 - m && z < PIT.z1 + m;
export const edge = (x, z) => Math.hypot((x - GLADE.cx) / GLADE.a, (z - GLADE.cz) / GLADE.b);   // 1 on the rim
// Wheel marks: under the engine and back along the way it was pulled in, curving to the front.
const WAY = x => x < 2.6 ? 0 : .085 * (x - 2.6) ** 2;
const rutAt = (x, z) => { const d = Math.abs(Math.abs(z - WAY(x)) - .69 * Math.hypot(1, .17 * Math.max(0, x - 2.6))); return (1 - smooth(.04, .2, d)) * smooth(-1.6, -.4, x); };
const height = (x, z) => inPit(x, z, .05) ? PIT.y : (noise(x / 3.4 + 5, z / 3.4) - .5) * .22 * smooth(2.6, 6, Math.hypot(x, z)) - .022 * rutAt(x, z) * smooth(2.9, 3.6, x);

export function setPlace({ glade, pit } = {}) { GLADE = glade || GLADE0; PIT = pit || null; }

// A ground that thins out towards the backdrop, in two coats: the plain one reaches far out, the one with relief ends
// at the rim, as if only the middle were in focus. at(x, z) → [x, y, z]; paint(c, x, z, e) colours a point.
export function softGround(group, { at, paint, relief, fine = 10, turn = 300 }) {
  const radii = [0]; for (let r = .12; r < 42; r += r < fine ? .11 : r * .07) radii.push(r);
  const N = turn, pos = [], col = [], soft = [], idx = [], c = new THREE.Color();
  for (const r of radii) for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, [x, y, z] = at(r * Math.cos(a), r * Math.sin(a)), e = edge(x, z);
    pos.push(x, y, z); paint(c, x, z, e);
    const a1 = Math.pow(1 - smooth(.8, 2.9, e + (noise(x / 4, z / 4) - .5) * .3), 1.5);
    soft.push(c.r, c.g, c.b, a1); col.push(c.r, c.g, c.b, a1 * (1 - smooth(.75, 1.35, e)));
  }
  for (let j = 0; j < radii.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; idx.push(a, b, b + N, a, b + N, a + N); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); geo.computeVertexNormals();
  const plain = geo.clone(); plain.setAttribute('color', new THREE.Float32BufferAttribute(soft, 4));
  const under = new THREE.Mesh(plain, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, envMapIntensity: .35, dithering: true }));
  under.renderOrder = -1.5; under.receiveShadow = true;
  const ground = new THREE.Mesh(geo, addSurfaceNoise(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, metalness: 0, envMapIntensity: .35 }), relief));
  ground.renderOrder = -1; ground.receiveShadow = true; group.add(under, ground);
}

export function createField(stage) {
  const scene = new THREE.Group(); stage.scenery.add(scene);
  const C = h => new THREE.Color(h), g1 = C('#4f6a2c'), g2 = C('#74823c'), dirt = C('#786847'), wash = C('#8c9c5c');
  softGround(scene, { at: (x, z) => [x, height(x, z), z], relief: { mottle: 1.1, color: .16, rough: 0, wave: 0, dent: .4, dentFreq: 2.3, peel: .12, peelFreq: 21, peelRough: 0 }, paint(c, x, z, e) {
    c.copy(g1).lerp(g2, noise(x / 2.2, z / 2.2) * .6 + noise(x * 1.1, z * 1.1) * .4);
    const bare = (1 - smooth(1.5, 3.3, Math.hypot(x * .74, z) + (noise(x * 1.3, z * 1.3) - .5) * 1.5)) * .75;    // trodden earth round the engine
    c.lerp(dirt, Math.max(bare, rutAt(x, z) * .8 * (1 - smooth(.75, 1.15, e))));
    c.lerp(wash, smooth(.7, 1.5, e));   // out of focus: one soft tone
  } });

  // ---- behind it all: hills and woods so far out of focus that only their tones are left
  // (half floats: eight bits would show as a weave in tones this soft)
  const W = 256, H = 64, px = new Float32Array(W * H * 4);
  const blot = (x, y, rx, ry, hex, o) => { const k = C(hex);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const dx = ((i - x + W * 1.5) % W) - W / 2, q = Math.hypot(dx / rx, (j - y) / ry); if (q >= 1) continue;
      const a = o * (1 - q * q) ** 2, n = (j * W + i) * 4, A = a + px[n + 3] * (1 - a);
      [k.r, k.g, k.b].forEach((v, e) => { px[n + e] = (v * a + px[n + e] * px[n + 3] * (1 - a)) / A; }); px[n + 3] = A;
    } };
  for (let i = 0; i < 12; i++) blot(W * i / 12 + rnd() * 11, 29, 26 + rnd() * 16, 9 + rnd() * 8, '#b4ccc2', .55);
  for (let i = 0; i < 20; i++) blot(rnd() * W, 25 + rnd() * 3, 7 + rnd() * 10, 7 + rnd() * 7, '#9ab583', .42);
  const tex = new THREE.DataTexture(Uint16Array.from(px, v => THREE.DataUtils.toHalfFloat(v)), W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.wrapS = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 62, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false, dithering: true, side: THREE.BackSide }));
  haze.position.y = 1; haze.renderOrder = -2; scene.add(haze);
  stage.onPalette(p => haze.material.color.set(p.haze || '#ffffff'));

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const inst = (g, m, list) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((e, i) => { o.setMatrixAt(i, M.compose(new THREE.Vector3(...e.p), Q.setFromEuler(E.set(e.tx || 0, e.ry, 0)), new THREE.Vector3(e.s, e.s * (e.h || 1), e.s))); if (e.c) o.setColorAt(i, e.c); }); o.frustumCulled = false; scene.add(o); return o; };

  // ---- grass: tufts of thin blades, thick round the clearing and thinner further out
  const blades = []; for (let i = 0; i < 7; i++) { const a = rnd() * 6.3, d = rnd() * .05, h = .08 + rnd() * .1, lean = .05 + rnd() * .05, w = .006, x = Math.cos(a) * d, z = Math.sin(a) * d, px = -Math.sin(a) * w, pz = Math.cos(a) * w; const A = [x - px, 0, z - pz], B = [x + px, 0, z + pz], T = [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean]; blades.push(...A, ...B, ...T, ...B, ...A, ...T); }   // both faces, so that both take the light from above
  const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const tufts = []; while (tufts.length < 4600) {
    const r = 1.12 * Math.sqrt(rnd()), a = rnd() * 6.283, x = GLADE.cx + GLADE.a * r * Math.cos(a), z = GLADE.cz + GLADE.b * r * Math.sin(a), thin = smooth(.72, 1.12, r);
    if (rnd() < thin || Math.hypot(x * .74, z) < 2.1 + rnd() * 1.5 || rutAt(x, z) > .15 || inPit(x, z, .4)) continue;
    tufts.push({ p: [x, height(x, z) - .01, z], ry: a * 7, s: (.75 + rnd() * .9) * (1 - .5 * thin), c: C('#466326').lerp(C('#84873f'), rnd() * .8).lerp(wash, thin * .7) });
  }
  inst(tuft, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .3 }), tufts).receiveShadow = true;

  // ---- trees: a trunk and a crown of a few soft round masses
  const paint = (g, hex) => { const k = C(hex), n = g.index ? g.toNonIndexed() : g, a = []; for (let i = 0; i < n.attributes.position.count; i++) a.push(k.r, k.g, k.b); n.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n; };
  // Crown: a dark core with a coat of small leaf clusters standing off it every way. The clusters are lit as
  // one round mass (their normals point out of the crown), so the tree reads soft, not like a heap of chips.
  const makeTree = (n, w, h, y0, big = 1) => {
    const lobes = [[0, 0, 0, 1], [.5, -.2, .25, .62], [-.5, -.12, .2, .6], [.1, -.22, -.55, .62], [-.1, .3, .1, .68], [.3, .18, -.25, .6]].map(([x, y, z, r]) => ({ c: new THREE.Vector3(x * w, y0 + h / 2 + y * h, z * w), r, w: r * w * .72, h: r * h * .5 }));
    const gs = [paint(new THREE.CylinderGeometry(.09, .2, y0 + h * .4, 9).translate(0, (y0 + h * .4) / 2, 0), '#5b4833'), ...lobes.map(l => paint(new THREE.IcosahedronGeometry(1, 2).scale(l.w * .86, l.h * .86, l.w * .86).translate(...l.c), '#3c5a28'))];
    const p = [], nr = [], co = [], lo = C('#4d6f2e'), hi = C('#8aa34c'), v = new THREE.Vector3(), c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(0, y0 + h * .42, 0);
    for (let i = 0; i < n; i++) {
      const l = lobes[i % 3 ? 1 + Math.floor(rnd() * 5) : 0], t = rnd() * 6.283, y = rnd() * 2 - 1, q = Math.sqrt(1 - y * y), d = .9 + rnd() * .2;
      v.set(q * Math.cos(t) * l.w * d, y * l.h * d, q * Math.sin(t) * l.w * d).add(l.c);
      const s = (.05 + rnd() * .075) * big, n1 = v.clone().sub(mid).normalize().lerp(v.clone().sub(l.c).normalize(), .5).normalize();
      a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); b.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(a).normalize();
      c.copy(lo).lerp(hi, .55 * (v.y - y0) / h + .45 * rnd());
      const A = v.clone().addScaledVector(a, s), B = v.clone().addScaledVector(b, s * .7), D = v.clone().addScaledVector(a, -s), E2 = v.clone().addScaledVector(b, -s * .7);
      for (const k of [A, B, D, A, D, E2, A, D, B, A, E2, D]) { p.push(k.x, k.y, k.z); nr.push(n1.x, n1.y, n1.z); co.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3));
    return mergeBufferGeometries([...gs, g]);
  };
  // Two trees. One that comes between the camera and the engine dissolves (by a screen pattern, so it needs no sorting).
  const trees = [[6.6, -6.4, .74, makeTree(9000, 2.2, 3.9, 1.5)], [-2.6, -8, .62, makeTree(6000, 1.3, 4.8, 1.2)]].map(([x, z, s, geo]) => {
    const fade = { value: 1 }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .5 });
    m.onBeforeCompile = sh => { sh.uniforms.uFade = fade; sh.fragmentShader = 'uniform float uFade;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) >= uFade) discard;`); };
    const o = new THREE.Mesh(geo, m); o.position.set(x, height(x, z) - .1, z); o.rotation.y = x; o.scale.setScalar(s); o.castShadow = true; scene.add(o);   // no shadow on itself: the crown stays soft
    return { o, x, z, fade };
  });
  return { scene, tick(camera, target) {
    const px = camera.position.x - target.x, pz = camera.position.z - target.z, d = Math.hypot(px, pz) || 1;
    for (const k of trees) {
      const x = k.x - target.x, z = k.z - target.z, along = (x * px + z * pz) / d, off = Math.abs(x * pz - z * px) / d;   // how far towards the camera, how far off its line
      k.fade.value = 1 - smooth(.5, 2.5, along) * (1 - smooth(3.4, 5, off)); k.o.visible = k.fade.value > .01;
    }
  } };
}
