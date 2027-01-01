/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// What the driven machines (thresher.js, pump.js) share: small geometry helpers in world metres, the driving
// belt and the moving grain, straw and water. A driven machine is a function of the kit from engine.js:
//   ({ add, MAT, std, emit, root }) → { place, home, speed, glade?, pit?, shadowSize, anchors, update(dt, { k, turn, exploded }) }
//   add(parent, part id, object)   place = the setting it opens with: 'field' (and no other) or 'sea'
//     speed = revolutions a minute at the start   pit = a hole in the ground (field.js)
//   k = speed of the engine 0…1, turn = how far the flywheel has turned in this frame (radians)
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, UP, canvasTex } from '../../assets/js/explorer/geometry.js';

export const FLY = { x: -.79, y: 1.97, r: .76, z: .6 };   // the flywheel: middle, radius, the belt's line

const M4 = new THREE.Matrix4(), ONE = new V3(1, 1, 1);
export const mesh = (g, m) => new THREE.Mesh(g, m);
export const group = (...c) => { const g = new THREE.Group(); c.flat(9).forEach(o => o && g.add(o)); return g; };
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(M4.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), ONE));
export const merge = (...list) => mergeBufferGeometries(list.flat(9).map(g => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  return n;
}), false);
export const box = (x0, x1, y0, y1, z0, z1) => at(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// a board of thickness th from (x0, y0) to (x1, y1), between z0 and z1
export const slab = (x0, y0, x1, y1, th, z0, z1) => at(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), th, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, Math.atan2(y1 - y0, x1 - x0));
export const rod = (a, b, r, seg = 16, r2 = r) => { a = new V3(...a); const d = new V3(...b).sub(a);
  return new THREE.CylinderGeometry(r2, r, d.length(), seg).applyMatrix4(M4.compose(a.addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), ONE)); };
export const discZ = (x, y, z0, z1, r, seg = 32) => at(new THREE.CylinderGeometry(r, r, z1 - z0, seg), x, y, (z0 + z1) / 2, Math.PI / 2);
export const pipe = (pts, r, seg = 48, t = .2) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'catmullrom', t), seg, r, 20, false);
// A belt pulley about the z axis, middle at the origin: rim, hub, four arms.
export function pulley(r, w, arms = 4) {
  const tube = (a, h) => new THREE.LatheGeometry([[a - .014, -h / 2], [a, -h / 2], [a, h / 2], [a - .014, h / 2], [a - .014, -h / 2]].map(p => new THREE.Vector2(...p)), 40).rotateX(Math.PI / 2);
  return merge(tube(r, w), new THREE.CylinderGeometry(.045, .045, w * 1.1, 20).rotateX(Math.PI / 2), r > .09 ? [...Array(arms)].map((_, i) => at(new THREE.BoxGeometry(r - .02, .03, .022).translate((r - .02) / 2, 0, 0), 0, 0, 0, 0, 0, i / arms * 2 * Math.PI)) : []);
}

// A wooden wedge against a wheel of radius r that stands on the ground at x; side = +1 or -1 along x.
export function chock(x, r, side, z0, z1) {
  const a = .38, t = Math.tan(a), y = x0 => r * (1 - Math.cos(a)) + t * (x0 - r * Math.sin(a)), e = r * .85;   // its slope touches the tyre
  const s = new THREE.Shape([[r * Math.sin(a) - r * (1 - Math.cos(a)) / t, -.03], [e, -.03], [e, y(e)], [r * Math.sin(a) - r * (1 - Math.cos(a)) / t, 0]].map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, -(z1 - z0) / 2);
  return at(g, x, 0, (z0 + z1) / 2, 0, side < 0 ? Math.PI : 0);
}
// A bevel gear wheel about the z axis, its teeth towards the point (0, 0, h) where the two axes meet.
export function bevel(r, h, n) {
  const l = Math.hypot(r, h), f = .24, c = h / l, k = r / l, gs = [new THREE.CylinderGeometry(r * (1 - f) - .006 * c, r - .006 * c, h * f, 40).rotateX(Math.PI / 2).translate(0, 0, h * f / 2), new THREE.CylinderGeometry(r * .99, r * .99, .016, 40).rotateX(Math.PI / 2).translate(0, 0, -.007)];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, C = Math.cos(a), S = Math.sin(a), m = 1 - f / 2, along = new V3(-k * C, -k * S, c), up = new V3(c * C, c * S, k), side = new V3().crossVectors(up, along);
    gs.push(new THREE.BoxGeometry(Math.PI * r * m / n, .016, l * f).applyMatrix4(new THREE.Matrix4().makeBasis(side, up, along).setPosition(r * m * C, r * m * S, h * f / 2)));
  }
  return merge(gs);
}

// Broken stones in one mesh: n of them, where(i) → [x, y, z, size]
export function rocks(n, where) {
  let seed = 31; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return merge([...Array(n)].map((_, i) => { const [x, y, z, s] = where(i), g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, k = {};
    for (let j = 0; j < p.count; j++) { const id = [p.getX(j), p.getY(j), p.getZ(j)].map(v => v.toFixed(3)).join(), f = k[id] ||= .75 + r() * .5; p.setXYZ(j, p.getX(j) * f, p.getY(j) * f * .8, p.getZ(j) * f); }
    g.computeVertexNormals(); return at(g.scale(s, s, s), x, y, z, r() * 6, r() * 6, r() * 6); }));
}
// A heap of them round (x, z): radius r, height h; a full cone underneath, so that it has no holes
export const heap = (x, z, r, h, n, size) => { let seed = 3 + Math.round(Math.abs(x * 91 + z * 57)); const q = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return merge(at(new THREE.ConeGeometry(r * .94, h * .94, 28), x, h * .47, z), rocks(n, () => { const a = q() * 6.3, d = Math.sqrt(q()); return [x + Math.cos(a) * d * r, h * (1 - d) + size * .2, z + Math.sin(a) * d * r, size * (.7 + q() * .7)]; })); };
// A barrel standing at the origin
export const barrel = (r, h) => new THREE.LatheGeometry([[0, 0], [r * .84, 0], [r * .95, h * .25], [r, h * .5], [r * .95, h * .75], [r * .84, h], [r * .78, h], [r * .78, h - .03], [0, h - .03]].map(p => new THREE.Vector2(...p)), 28);
export const hoops = (r, h) => merge([[.06, .87], [.27, .965], [.73, .965], [.94, .87]].map(([f, k]) => new THREE.CylinderGeometry(r * k + .004, r * k + .004, .035, 28, 1, true).translate(0, h * f, 0)));

// A flat belt round two pulleys a and b ({ x, y, r }). crossed: the runs cross between them, each with half a turn in
// it, so the second pulley turns the other way. move(s) runs it on by s metres (the way the flywheel turns).
export function belt(a, b, z, w, crossed, sag = .05) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), phi = Math.atan2(b.y - a.y, b.x - a.x), be = Math.acos((a.r + (crossed ? b.r : -b.r)) / d), PI = Math.PI;
  const pts = [], on = (c, t, f) => pts.push({ x: c.x + c.r * Math.cos(t), y: c.y + c.r * Math.sin(t), f, nx: Math.cos(t), ny: Math.sin(t), s: 1 });
  const arc = (c, t0, t1, f) => { for (let i = 0; i <= 40; i++) on(c, t0 + (t1 - t0) * i / 40, f); };
  const run = (f0, f1) => { const p = pts[pts.length - 1]; return q => { for (let i = 1; i < 48; i++) { const f = i / 48, x = p.x + (q.x - p.x) * f, y = p.y + (q.y - p.y) * f - sag * 4 * f * (1 - f); pts.push({ x, y, f: f0 + (f1 - f0) * f, run: f }); } }; };
  const end = (c, t) => ({ x: c.x + c.r * Math.cos(t), y: c.y + c.r * Math.sin(t) });
  arc(a, phi + be, phi - be + 2 * PI, 0);
  if (crossed) { run(0, 1)(end(b, phi - be + PI)); arc(b, phi - be + PI, phi + be - PI, 1); run(1, 2)(end(a, phi + be)); }
  else { run(0, 0)(end(b, phi - be)); arc(b, phi - be, phi + be, 0); run(0, 0)(end(a, phi + be)); }
  pts.push({ ...pts[0], f: crossed ? 2 : 0 });
  let L = 0; const pos = [], uv = [], idx = [];
  pts.forEach((p, i) => {
    const q = pts[Math.max(0, i - 1)], n = pts[Math.min(pts.length - 1, i + 1)]; if (i) L += Math.hypot(p.x - q.x, p.y - q.y);
    const tx = n.x - q.x, ty = n.y - q.y, l = Math.hypot(tx, ty) || 1, ca = Math.cos(PI * p.f), sa = Math.sin(PI * p.f), side = crossed && p.run ? .022 * Math.sin(PI * p.run) * (p.f < 1 ? 1 : -1) : 0;
    for (const s of [-1, 1]) { pos.push(p.x - ty / l * sa * s * w / 2, p.y + tx / l * sa * s * w / 2, z + ca * s * w / 2 + side); uv.push(L, (s + 1) / 2); }
  });
  for (let i = 0; i < uv.length; i += 2) uv[i] /= L;
  for (let i = 0; i < pts.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tex = canvasTex(2048, 32, (c, W, H) => {
    c.fillStyle = '#6b4a30'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${i % 2 ? '30,16,8' : '190,140,95'},${.05 + .09 * ((i * 37) % 10) / 10})`; c.fillRect((i * 173) % W, 0, 6 + (i * 29) % 40, H); }
    c.fillStyle = '#3c2616'; c.fillRect(0, 0, W, 2); c.fillRect(0, H - 2, W, 2);
    for (const x of [200, 1100]) { c.fillStyle = '#4a2f1c'; c.fillRect(x, 0, 46, H); c.fillStyle = '#d8c39a'; for (let i = 0; i < 4; i++) for (const k of [8, 34]) c.fillRect(x + k, 4 + i * 7, 5, 3); }   // laced joints
  });
  tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 8;
  const o = mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .5 }));
  return { o, length: L, move: s => { tex.offset.x = (tex.offset.x - s / L) % 1; } };
}

// Things that travel along paths (grain, straw, water drops), each at its own place on its own path.
//   paths: lists of [x, y, z?] points   spread: how far they stray across (z) and along the height
//   show(p): false hides one at that place   lie: sticks lie along the way they go
export function flow({ paths, n, geo, mat, speed, across = .5, stray = .03, lie = false, mid = 0 }) {
  const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P = paths.map(pts => { const v = pts.map(p => new V3(p[0], p[1], p[2] ?? 0)), at = [0]; for (let i = 1; i < v.length; i++) at.push(at[i - 1] + v[i].distanceTo(v[i - 1])); return { v, at, L: at[at.length - 1] }; });
  const total = P.reduce((s, p) => s + p.L, 0), list = [];
  for (const p of P) for (let i = 0, m = Math.round(n * p.L / total); i < m && list.length < n; i++) list.push({ p, s: rnd() * p.L, v: .8 + rnd() * .4, z: (rnd() - .5) * across, y: (rnd() - .5) * 2 * stray, a: rnd() * 6.3, size: .75 + rnd() * .5 });
  const pos = new V3(), dir = new V3(), q = new THREE.Quaternion(), e = new THREE.Euler(), q2 = new THREE.Quaternion(), sc = new V3();
  return { o, update(ds, show) {
    list.forEach((c, i) => {
      c.s = (c.s + ds * speed * c.v) % c.p.L; let j = 1; while (c.p.at[j] < c.s) j++;
      const f = (c.s - c.p.at[j - 1]) / (c.p.at[j] - c.p.at[j - 1]); dir.subVectors(c.p.v[j], c.p.v[j - 1]).normalize();
      pos.lerpVectors(c.p.v[j - 1], c.p.v[j], f); pos.z += c.z + mid; pos.y += c.y; pos.x += c.y * Math.sin(c.a);
      if (lie) { q.setFromUnitVectors(UP, dir); q.multiply(q2.setFromEuler(e.set(.5 * Math.sin(c.a * 3), 0, .5 * Math.cos(c.a * 5)))); } else q.setFromEuler(e.set(c.a, c.a * 2, 0));
      o.setMatrixAt(i, M4.compose(pos, q, sc.setScalar(!show || show(pos) ? c.size : 0)));
    });
    for (let i = list.length; i < n; i++) o.setMatrixAt(i, M4.makeScale(0, 0, 0));
    o.instanceMatrix.needsUpdate = true;
  } };
}
