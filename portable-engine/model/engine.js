/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Portable steam engine (паролокомобил) — procedural 3D model after the scale model in the Museum of the
// New History of Varna: the kind of engine used to build Varna harbour, 1895–1906.
//
// Sources (see documentation/portable-engine-sources.md):
//   * Photo of the museum model: layout, flywheel side, chimney, cylinder block, governor, handhole.
//   * "Portable engine at the Smithfield Club Show, constructed by Messrs. Ruston, Proctor, and Co.", 1872:
//     side and end elevations. The proportions are measured off it, with the flywheel taken as 5 ft (1.52 m).
//   * Haeder's handbook, 1893, table 114: a 9 × 12 in cylinder at 130 revolutions a minute, 16 indicated hp.
// Not known, so typical practice: everything inside the boiler and the cylinder.
//
// Units: metres. xa = distance back from the smokebox front (0 … 3). World: -x chimney end, +x firebox end,
// +y up (0 = the ground), +z the flywheel side.
//
// The cutaway uses no clipping planes. The boiler is built as two halves that meet at z = 0 and the cylinder as
// two halves that meet at the height of its axis, with true cut faces: the cutaway hides the near (-z) half of
// the one and the upper half of the other.
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, UP, clamp, rnd, canvasTex, displayFont, roundRect } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { belt, chock } from './machine.js';
import { createField, setPlace } from './field.js';
import { createQuay } from './quay.js';

// Day and dawn, over a plain backdrop: the glade thins out into the horizon colour (no far ground). haze tints the
// blurred hills behind it.
const LOOKS = [
  { key: 'day', top: '#6fb0d8', mid: '#b4d9ea', horizon: '#eef2e4', farGround: false, sunI: 1.5, hemiI: .26, envI: .7, exposure: .86, relief: .6, envGround: '#5d6b3c', hemiGround: '#4d5a30',
    swatch: 'linear-gradient(180deg, #7fb6d4, #dbe3d8 54%, #7f9a4c 56%, #55702f)' },
  { key: 'dawn', top: '#7fb0b6', mid: '#cfdcc8', horizon: '#f6e6c4', farGround: false, sun: '#ffc592', sunI: 1.8, exposure: .9, sunDir: [-5, 2.6, 5.5], hemiSky: '#d2e2da', hemiGround: '#4f5230', hemiI: .32,
    envGround: '#5a5a34', envI: .8, glow: '#f2a46e', glowA: .3, haze: '#ffd9b0',
    swatch: 'linear-gradient(180deg, #7ba9a8, #e6d6b2 54%, #8f8a4a 56%, #5b5f2e)' },
];

// Boiler paint (names in engine.json → colours); the first is the colour of the museum model.
export const PAINTS = [['graphite', '#23272a'], ['green', '#16382a'], ['red', '#571b13']];

const XO = 1.6, X = xa => xa - XO;
const BY = 1.275, BR = .43;                   // barrel: axis height, radius
const FR = .49, FB0 = 2.34, FB1 = 3.0;        // outer firebox: radius of its round top, front and back
const IN = { x0: 2.42, x1: 2.92, w: .4, top: 1.43, y0: .42 };   // inner firebox
const SB = .41, SR = .45;                     // smokebox: length, radius
const T = .016, WL = 1.54;                    // plate thickness (drawn a little thick), water level
const CY = 1.97;                              // axis of the cylinder and the crankshaft
const CRX = .81, R = .1525, L = 1.19;         // crankshaft place, crank radius (half of the 12 in stroke), connecting rod
const PIST = .54;                             // piston behind the crosshead
const VX = 2.54, VZ = .225;                   // middle of the slide valve, its line
const ECC = .035, LAP = .015, ADV = Math.asin((LAP + .004) / ECC);   // eccentric throw, steam lap, angle of advance
const HINGE = { x: .36, y: 2.32 };            // chimney hinge
const REAR = { x: 2.62, r: .67, z: .72 }, FRONT = { x: .85, r: .53, z: .62 };
const MAXRPM = 130;

// machine: what the engine drives in the other chapters (createThresher, createPump; see machine.js). There the engine
// is one part, 'engine', without cutaway and road mode (so nothing inside it is built), and the scene, the view and the other parts come from the machine.
export function createEngine({ registry, M, t, machine }) {
  const { PART } = registry, add = machine ? (parent, id, o) => registry.add(parent, 'engine', o) : registry.add;
  const root = new THREE.Group();

  /* =====================================================================
     MATERIALS
     ===================================================================== */
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .3, ...o });
  const MAT = {
    paint: std(PAINTS[0][1], { roughness: .5, metalness: .15, envMapIntensity: .55 }),
    black: std('#121314', { roughness: .65, metalness: .1, envMapIntensity: .5 }),
    wheel: std('#17191a', { roughness: .58, metalness: .12, envMapIntensity: .5 }),
    shell: std('#121314', { roughness: .65, metalness: .1, envMapIntensity: .5, side: THREE.DoubleSide }),
    inside: std('#565049', { roughness: .95, metalness: .1, envMapIntensity: .35, side: THREE.DoubleSide }),
    steel: std('#b9bfc4', { roughness: .27, metalness: .9 }),
    iron: std('#55595d', { roughness: .5, metalness: .6 }),
    brass: std('#c19a4a', { roughness: .3, metalness: .85 }),
    copper: std('#a8623c', { roughness: .38, metalness: .75, side: THREE.DoubleSide }),
    tube: std('#a88a63', { roughness: .42, metalness: .6, envMapIntensity: .6, side: THREE.DoubleSide }),
    wood: std('#4a3220', { roughness: .85, metalness: 0 }),
    leather: std('#2c1a0f', { roughness: .8, metalness: 0, side: THREE.DoubleSide }),
    cut: std('#7a2013', { roughness: .75, metalness: 0, envMapIntensity: .4, side: THREE.DoubleSide }),   // cut faces, as in textbook sections
    coal: std('#1a1614', { roughness: .95, metalness: 0, envMapIntensity: .3 }),
    embers: new THREE.MeshStandardMaterial({ color: '#2a0d00', emissive: '#ff3c06', emissiveIntensity: .6, roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: '#3f8fc4', roughness: .15, metalness: 0, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: '#d5ecf5', roughness: .05, metalness: 0, transparent: true, opacity: .45 }),
    steam: new THREE.MeshBasicMaterial({ color: '#ff8a3c', toneMapped: false, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }),
  };
  MAT.paint.userData.paint = true;
  const NOISE = {
    paint: { mottle: 1.3, color: .035, rough: .1, wave: .06, waveFreq: 2.4, dent: .03, dentFreq: 9, streak: .07, streakFreq: 14, peel: .01, peelFreq: 160, peelRough: .05 },
    metal: { mottle: 3, color: .06, rough: .12, wave: 0, dent: .03, dentFreq: 14, peel: 0, peelRough: .03 },
  };
  for (const m of [MAT.paint, MAT.black, MAT.wheel]) addSurfaceNoise(m, NOISE.paint);
  for (const m of [MAT.steel, MAT.iron, MAT.brass, MAT.wood]) addSurfaceNoise(m, NOISE.metal);

  /* =====================================================================
     GEOMETRY HELPERS
     ===================================================================== */
  const mesh = (g, m) => new THREE.Mesh(g, m);
  const group = (...c) => { const g = new THREE.Group(); c.flat(9).forEach(o => o && g.add(o)); return g; };
  const M4 = new THREE.Matrix4();
  const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
    g.applyMatrix4(M4.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1)));
  const box = (x0, x1, y0, y1, z0, z1) => at(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), X((x0 + x1) / 2), (y0 + y1) / 2, (z0 + z1) / 2);
  function merge(...list) {
    return mergeBufferGeometries(list.flat(9).map(g => {
      const n = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
      return n;
    }), false);
  }
  // Cylinders along the axes, between two places; xa as everywhere.
  const along = (a, b, r, seg = 20, r2 = r) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
    return g.applyMatrix4(M4.compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), new V3(1, 1, 1)));
  };
  const P = (xa, y, z) => new V3(X(xa), y, z);
  const cylX = (x0, x1, y, z, r, seg, r2) => along(P(x0, y, z), P(x1, y, z), r, seg, r2);
  const cylY = (xa, y0, y1, z, r, seg, r2) => along(P(xa, y0, z), P(xa, y1, z), r, seg, r2);
  const cylZ = (xa, y, z0, z1, r, seg, r2) => along(P(xa, y, z0), P(xa, y, z1), r, seg, r2);
  const ball = (xa, y, z, r, a = 16, b = 12) => at(new THREE.SphereGeometry(r, a, b), X(xa), y, z);
  const pipe = (pts, r, seg = 40, bend = .25) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => P(...p)), false, 'catmullrom', bend), seg, r, 12, false);
  // Hexagon bolt heads, pointing along axis.
  const bolts = (pts, r = .012, axis = 'x', h = .012) => pts.map(([xa, y, z]) => {
    const g = new THREE.CylinderGeometry(r, r, h, 6); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
    return at(g, X(xa), y, z);
  });
  const ring = (n, f, a0 = 0) => [...Array(n)].map((_, i) => f(a0 + i / n * Math.PI * 2));

  // Quads with given normals; the winding follows the normal.
  function quads(list) {
    const pos = [], nor = [], a = new V3(), b = new V3(), c = new V3();
    for (const { p, n } of list) {
      a.fromArray(p[0]); b.fromArray(p[1]).sub(a); c.fromArray(p[2]).sub(a);
      const ok = b.cross(c).dot(a.fromArray(n[0])) >= 0;
      for (const i of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(...p[i]); nor.push(...n[i]); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }
  // Half outlines across the boiler, from the top centre line down one side: [z, y, normal z, normal y].
  const arcPath = (r, a1 = Math.PI, n = 30) => [...Array(n + 1)].map((_, i) => { const a = a1 * i / n, s = Math.sin(a), c = Math.cos(a); return [Math.abs(s) < 1e-9 ? 0 : r * s, BY + r * c, s, c]; });
  const archPath = (r, y0) => [...arcPath(r, Math.PI / 2, 16), [r, y0, 1, 0]];
  const boxPath = (w, top, y0, r) => [[0, top, 0, 1], [w - r, top, 0, 1], ...[...Array(7)].map((_, i) => { const a = i / 6 * Math.PI / 2; return [w - r + r * Math.sin(a), top - r + r * Math.cos(a), Math.sin(a), Math.cos(a)]; }), [w, y0, 1, 0]];
  // A bent plate of thickness th along x0…x1 following a half outline, on one side (±1).
  function plate(path, th, x0, x1, side) {
    const Q = [], a = X(x0), b = X(x1), pt = (q, x, o) => [x, q[1] - q[3] * o, side * (q[0] - q[2] * o)];
    for (let i = 0; i < path.length - 1; i++) {
      const p = path[i], q = path[i + 1], n = (e, s) => [0, e[3] * s, side * e[2] * s];
      Q.push({ p: [pt(p, a, 0), pt(p, b, 0), pt(q, b, 0), pt(q, a, 0)], n: [n(p, 1), n(p, 1), n(q, 1), n(q, 1)] });
      Q.push({ p: [pt(p, a, th), pt(p, b, th), pt(q, b, th), pt(q, a, th)], n: [n(p, -1), n(p, -1), n(q, -1), n(q, -1)] });
      for (const [x, s] of [[a, -1], [b, 1]]) Q.push({ p: [pt(p, x, 0), pt(q, x, 0), pt(q, x, th), pt(p, x, th)], n: Array(4).fill([s, 0, 0]) });
    }
    return quads(Q);
  }
  // A flat end plate: the area inside a half outline (optionally without a half disc of radius hole round the axis).
  function wall(path, x0, x1, side, hole = 0) {
    const s = new THREE.Shape(), y1 = path[path.length - 1][1];
    path.forEach(([z, y], i) => (i ? s.lineTo(-side * z, y) : s.moveTo(-side * z, y)));
    s.lineTo(0, y1);
    if (hole) for (const [z, y] of arcPath(hole).reverse()) s.lineTo(-side * z, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(X(x0), 0, 0); return g;
  }
  // Half of a round disc or boss about a line along x, on one side.
  function halfDisc(x0, x1, y, r, side, r2 = r, seg = 24) {
    const g = new THREE.CylinderGeometry(r, r2, x1 - x0, seg, 1, false, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    g.rotateZ(Math.PI / 2); return at(g, X((x0 + x1) / 2), y, 0);
  }
  const halfLathe = (pts, xa, side, seg = 24) => at(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), X(xa), 0, 0);
  // Cut faces at z = 0, a hair in front of the plates they belong to.
  const face = (x0, x1, y0, y1) => quads([{ p: [[X(x0), y0, -.0015], [X(x1), y0, -.0015], [X(x1), y1, -.0015], [X(x0), y1, -.0015]], n: Array(4).fill([0, 0, -1]) }]);
  // Rivets: small domes on a surface, [xa, y, z, normal x, y, z].
  const dome = new THREE.SphereGeometry(.0095, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const rivets = list => merge(list.map(([xa, y, z, nx, ny, nz]) =>
    dome.clone().applyMatrix4(M4.compose(P(xa, y, z), new THREE.Quaternion().setFromUnitVectors(UP, new V3(nx, ny, nz)), new V3(1, 1, 1)))));
  // … in a row round a half outline at xa (even spacing along the outline)
  function rivetRow(path, xa, side, step = .052) {
    const out = []; let d = step / 2, acc = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const p = path[i], q = path[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      while (d <= acc + len) { const f = (d - acc) / len, m = k => p[k] + (q[k] - p[k]) * f; out.push([xa, m(1), side * m(0), 0, m(3), side * m(2)]); d += step; }
      acc += len;
    }
    return out;
  }
  // A wheel about the z axis, centred on the origin.
  function wheelGeo({ r, width, rim, hub, hubW, spokes, sw, st }) {
    const lathe = pts => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72); g.rotateX(Math.PI / 2); return g; };
    const w = width / 2, flat = pts => pts.slice(1).map((p, i) => lathe([pts[i], p]));   // one lathe for each face: crisp edges
    const gs = flat([[r - rim, -w], [r, -w], [r, w], [r - rim, w], [r - rim, -w]]);
    gs.push(...flat([[0, -hubW / 2], [hub * .8, -hubW / 2], [hub, -hubW * .3], [hub, hubW * .3], [hub * .8, hubW / 2], [0, hubW / 2]]));
    for (let i = 0; i < spokes; i++) {
      const g = new THREE.CylinderGeometry(sw * .4, sw * .5, r - rim - hub * .8, 10); g.scale(1, 1, st / sw);
      g.translate(0, (r - rim + hub * .8) / 2, 0); g.rotateZ(i / spokes * Math.PI * 2); gs.push(g);
    }
    return merge(gs);
  }

  const nearSide = [], insideObjs = [], upper = [], cutFaces = [], atWork = [];   // what the cutaway hides, what it shows, the cylinder's upper half; cut faces; things left behind on the road
  let waterObj = null;
  const near = o => { nearSide.push(o); return o; }, inside = o => { insideObjs.push(o); return o; };
  const cut = (...faces) => { if (machine) return null; const m = mesh(merge(...faces), MAT.cut); cutFaces.push(m); return inside(m); };   // cut faces show in the cutaway only
  let plateTex, valveOut;

  /* =====================================================================
     BOILER
     ===================================================================== */
  const barrelPath = arcPath(BR), firePath = archPath(FR, .4), smokePath = arcPath(SR);
  {
    const halves = [1, -1].map(side => {
      const shell = merge(
        plate(barrelPath, T, SB, FB0 + T, side), plate(firePath, T, FB0, FB1, side),
        wall(firePath, FB0, FB0 + T, side, BR - T / 2), wall(firePath, FB1 - T, FB1, side),
        plate(arcPath(BR + .008), .008, 1.36, 1.44, side), plate(arcPath(BR + .01), .01, 2.3, FB0, side),   // butt strap, angle ring at the firebox
      );
      const rows = [1.375, 1.425].flatMap(x => rivetRow(arcPath(BR + .008), x, side)).concat(
        rivetRow(firePath, FB0 + .035, side), rivetRow(firePath, FB1 - .035, side), rivetRow(barrelPath, SB + .04, side));
      for (let y = .44; y < 1.2; y += .06) for (const z of [.44]) rows.push([FB1, y, side * z, 1, 0, 0]);
      for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI / 2; rows.push([FB1, BY + .44 * Math.cos(a), side * .44 * Math.sin(a), 1, 0, 0]); }
      // longitudinal seam low on the barrel
      const sa = 2.0; for (let x = .5; x < 2.28; x += .055) rows.push([x, BY + BR * Math.cos(sa), side * BR * Math.sin(sa), 0, Math.cos(sa), side * Math.sin(sa)]);
      // stay-bolt ends on the flat firebox sides
      for (let y = .52; y < 1.2; y += .12) for (let x = 2.48; x < 2.9; x += .12) rows.push([x, y, side * FR, 0, 0, side]);
      return group(mesh(shell, MAT.paint), mesh(rivets(rows), MAT.paint));
    });
    const c = cut(face(SB, FB0 + T, BY + BR - T, BY + BR), face(SB, FB0 + T, BY - BR, BY - BR + T), face(FB0, FB1, BY + FR - T, BY + FR),
      face(FB0, FB0 + T, .4, BY - BR), face(FB0, FB0 + T, BY + BR, BY + FR), face(FB1 - T, FB1, .4, BY + FR), face(FB0, IN.x0 + T, .4, .435), face(IN.x1 - T, FB1, .4, .435));
    if (c) halves[0].add(c);
    near(halves[1]);
    add(root, 'barrel', group(...halves));
  }
  // Inner firebox (copper): the fire is inside it, water stands round it on every side but the bottom.
  if (!machine) {
    const path = boxPath(IN.w, IN.top, IN.y0, .07), g = new THREE.Group();
    for (const side of [1, -1]) {
      const h = mesh(merge(plate(path, T, IN.x0, IN.x1, side), wall(path, IN.x0, IN.x0 + T, side), wall(path, IN.x1 - T, IN.x1, side)), MAT.copper);
      g.add(side < 0 ? near(h) : h);
      // stays from the crown up to the round top, and side stays through the water
      const st = []; for (let x = 2.5; x < 2.9; x += .1) for (const z of [.07, .2, .3]) st.push(cylY(x, IN.top, BY + Math.sqrt(FR * FR - z * z) - T, side * z, .009, 8));
      const s = mesh(merge(st), MAT.iron); g.add(side < 0 ? near(s) : s);
    }
    g.add(cut(face(IN.x0, IN.x1, IN.top - T, IN.top), face(IN.x0, IN.x0 + T, IN.y0, IN.top), face(IN.x1 - T, IN.x1, IN.y0, .9), face(IN.x1 - T, IN.x1, 1.14, IN.top),
      face(IN.x1, FB1, .885, .9), face(IN.x1, FB1, 1.14, 1.155)));
    add(root, 'firebox', inside(g));
  }
  // Grate and fire.
  const fireMeshes = [];
  if (!machine) {
    const bars = []; for (let z = -.36; z <= .361; z += .045) bars.push(box(IN.x0 + .02, IN.x1 - .02, .53, .56, z - .01, z + .01));
    const lump = (hot, n) => { const l = []; for (let i = 0; i < n; i++) { const s = .022 + rnd() * .022, g = new THREE.IcosahedronGeometry(s, 0);
      l.push(at(g, X(IN.x0 + .05 + rnd() * (IN.x1 - IN.x0 - .1)), .575 + rnd() * (hot ? .05 : .065), (rnd() - .5) * .7, rnd() * 3, rnd() * 3)); } return merge(l); };
    const em = mesh(lump(true, 190), MAT.embers), g = group(mesh(merge(bars), MAT.iron), mesh(lump(false, 130), MAT.coal), em);
    fireMeshes.push(em);
    add(root, 'fire', inside(g), { shadow: false });
  }
  // Fire tubes from the firebox to the smokebox, and the two tube plates they are fixed in.
  if (!machine) {
    const rows = [], tube = (y, z) => { const g = new THREE.CylinderGeometry(.024, .024, IN.x0 - SB + .05, 14, 1, true); g.rotateZ(Math.PI / 2); return at(g, X((IN.x0 + SB) / 2), y, z); };
    for (let y = .95; y < 1.37; y += .068) for (let z = .036; z < .36; z += .07) if (Math.hypot(y - BY, z) < BR - .055) rows.push([y, z]);
    const g = new THREE.Group();
    for (const side of [1, -1]) {
      const ts = mesh(merge(rows.map(([y, z]) => tube(y, side * z))), MAT.tube), pl = mesh(wall(arcPath(BR - T), SB, SB + T, side), MAT.inside);
      if (side < 0) { near(ts); near(pl); } g.add(ts, pl);
    }
    g.add(cut(face(SB, SB + T, BY - BR, BY + BR)));
    add(root, 'tubes', inside(g));
  }
  // Water: a sheet on the cut with the outline of the water space, and the surface behind it.
  if (!machine) {
    const s = new THREE.Shape(), q = (xa, y, i) => (i ? s.lineTo(X(xa), y) : s.moveTo(X(xa), y));
    [[SB + T, WL], [FB1 - T, WL], [FB1 - T, 1.155], [IN.x1, 1.155], [IN.x1, IN.top], [IN.x0, IN.top], [IN.x0, .435], [FB0 + T, .435], [FB0 + T, BY - BR + T], [SB + T, BY - BR + T]].forEach(([x, y], i) => q(x, y, i));
    const sheet = new THREE.ShapeGeometry(s); sheet.translate(0, 0, .002);
    const s2 = new THREE.Shape([[IN.x1, .435], [FB1 - T, .435], [FB1 - T, .885], [IN.x1, .885]].map(([x, y]) => new THREE.Vector2(X(x), y)));
    const leg = new THREE.ShapeGeometry(s2); leg.translate(0, 0, .002);
    const wz = Math.sqrt((BR - T) ** 2 - (WL - BY) ** 2), top = new THREE.PlaneGeometry(FB1 - SB - 2 * T, wz); top.rotateX(-Math.PI / 2);
    waterObj = add(root, 'water', inside(group(mesh(merge(sheet, leg), MAT.water), mesh(at(top, X((FB1 + SB) / 2), WL, wz / 2), MAT.water))), { shadow: false });
  }
  // Smokebox with its door.
  {
    const halves = [1, -1].map(side => {
      const dish = [...Array(11)].map((_, i) => { const a = i / 10 * Math.PI / 2; return new THREE.Vector2(.33 * Math.sin(a), .012 + .055 * Math.cos(a)); });   // the dished door, turned about the boiler's axis
      const door = at(new THREE.LatheGeometry([...dish, new THREE.Vector2(.33, 0)], 30, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), X(0), BY, 0);
      const g = group(mesh(merge(plate(smokePath, T, 0, SB + .03, side), wall(smokePath, 0, T, side)), MAT.black),
        mesh(merge(door, halfDisc(-.012, 0, BY, .355, side, .355, 36)), MAT.black),
        mesh(rivets([...rivetRow(smokePath, .03, side), ...rivetRow(smokePath, SB, side)]), MAT.black));
      return g;
    });
    const c = cut(face(0, SB + .03, BY + SR - T, BY + SR), face(0, SB + .03, BY - SR, BY - SR + T), face(-.012, T, BY - SR, BY + SR)); if (c) halves[0].add(c);
    halves[0].add(mesh(merge([1.13, 1.42].map(y => box(-.085, -.07, y - .018, y + .018, .02, .37)), cylY(-.05, 1.06, 1.49, .375, .016, 12)), MAT.iron));   // hinge straps and hinge pin
    halves[1].add(mesh(merge(cylX(-.13, -.06, BY, -.03, .018), at(new THREE.TorusGeometry(.06, .01, 8, 24), X(-.13), BY, -.03, 0, Math.PI / 2)), MAT.steel));   // closing wheel
    near(halves[1]);
    add(root, 'smokebox', group(...halves));
  }
  // Chimney: a fixed foot and a tall pipe that folds back on a hinge for the road.
  const stack = new THREE.Group();
  {
    const foot = side => halfLathe([[.215, BY + SR - .045], [.2, BY + SR + .0], [.16, BY + SR + .05], [.13, BY + SR + .1], [.125, HINGE.y - .04], [.125, HINGE.y - .035], [.165, HINGE.y - .03], [.165, HINGE.y]], .21, side);
    const pipeGeo = at(new THREE.LatheGeometry([[.165, 0], [.165, .025], [.125, .03], [.12, 1.3], [.145, 1.305], [.145, 1.335], [.12, 1.34], [.125, 1.42], [.2, 2.0], [.215, 2.005], [.215, 2.05], [.18, 2.05], [.108, 1.35], [.108, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 40), .21 - HINGE.x, 0, 0);
    stack.add(mesh(pipeGeo, MAT.black), mesh(merge(bolts(ring(8, a => [XO + .21 - HINGE.x + .148 * Math.cos(a), .03, .148 * Math.sin(a)], .39), .012, 'y', .014)), MAT.iron));
    stack.position.set(X(HINGE.x), HINGE.y, 0);
    const nearFoot = near(mesh(foot(-1), MAT.black)), g = group(mesh(foot(1), MAT.shell), nearFoot, stack, cut(face(.085, .101, BY + SR, HINGE.y), face(.319, .335, BY + SR, HINGE.y)));
    g.add(mesh(merge(cylZ(HINGE.x, HINGE.y, -.06, .06, .016), box(HINGE.x - .05, HINGE.x + .01, HINGE.y - .03, HINGE.y, -.05, .05)), MAT.iron));
    // the fork the folded chimney lies in
    const fy = HINGE.y + .15, arch = at(new THREE.TorusGeometry(.13, .011, 8, 20, Math.PI), X(1.84), fy, 0, 0, Math.PI / 2, Math.PI);
    g.add(mesh(merge(arch, [1, -1].map(s => cylY(1.84, BY + .405, fy, s * .13, .011, 10))), MAT.iron));
    add(root, 'chimney', g);
  }
  // Fire door, ash pan, handhole.
  {
    const ov = (r, x0, x1) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, 36); g.rotateZ(Math.PI / 2); g.scale(1, .8, 1.2); return at(g, X((x0 + x1) / 2), 1.02, 0); };
    const g = group(mesh(merge(ov(.165, FB1, FB1 + .015)), MAT.iron), mesh(merge(ov(.145, FB1 + .015, FB1 + .04)), MAT.black),
      mesh(merge([.96, 1.08].map(y => box(FB1 + .038, FB1 + .05, y - .012, y + .012, -.1, .2)), cylY(FB1 + .03, .9, 1.14, .205, .012, 10),
        pipe([[FB1 + .04, 1.02, -.12], [FB1 + .1, 1.02, -.12], [FB1 + .11, 1.02, -.07], [FB1 + .1, 1.02, -.02], [FB1 + .04, 1.02, -.02]], .008, 24)), MAT.steel));
    add(root, 'firedoor', g);
    const w = .42, a = merge(box(2.38, 2.96, .285, .297, -w, w), box(2.38, 2.96, .285, .4, w - .012, w), box(2.38, 2.96, .285, .4, -w, -w + .012), box(2.38, 2.392, .285, .4, -w, w));
    const flap = at(new THREE.BoxGeometry(.13, .01, 2 * w - .03), .05, -.02, 0, 0, 0, -.5); flap.translate(X(2.95), .395, 0);
    add(root, 'ashpan', mesh(merge(a, flap), MAT.black));
    const oval = (r, z0, z1, kx = 1.15, ky = .9) => { const c = new THREE.CylinderGeometry(r, r, z1 - z0, 36); c.rotateX(Math.PI / 2); c.scale(kx, ky, 1); return at(c, X(2.67), 1.43, (z0 + z1) / 2); };
    const tilt = geo => { geo.translate(-X(2.67), -1.43, -.46); geo.rotateX(-.33); geo.translate(X(2.67), 1.43, .46); return geo; };
    const h = group(mesh(tilt(oval(.125, .42, .478)), MAT.paint), mesh(tilt(oval(.095, .478, .492)), MAT.black),
      mesh(tilt(merge([-.035, .035].map(d => [at(new THREE.BoxGeometry(.03, .13, .024), X(2.67 + d), 1.43, .51), cylZ(2.67 + d, 1.43, .49, .545, .012, 10)]), bolts(ring(8, b => [2.67 + .125 * Math.cos(b), 1.43 + .098 * Math.sin(b), .483], .39), .009, 'z', .01))), MAT.iron));
    add(root, 'handhole', h);
  }

  /* =====================================================================
     THE STEAM ENGINE
     ===================================================================== */
  // Cylinder block. Plan at the height of the axis (x, z): the bore, the valve chest, and the two steam ports that
  // join them on either side of the exhaust port. The lower half carries that plan as its cut face.
  const BL = { x0: 2.28, x1: 2.8, z0: -.17, z1: .31, y0: 1.72, top: 2.16 }, BORE = { x0: 2.33, x1: 2.75, r: .115 }, CH = { x0: 2.37, x1: 2.71, z0: .175, z1: .285 };
  {
    const sh = pts => pts.map(([x, z]) => new THREE.Vector2(X(x), -z));
    const flat = (shape, y) => { const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
    const space = [[BORE.x0, -BORE.r], [BORE.x1, -BORE.r], [BORE.x1, BORE.r], [2.745, BORE.r], [2.62, CH.z0], [CH.x1, CH.z0], [CH.x1, CH.z1], [CH.x0, CH.z1], [CH.x0, CH.z0], [2.46, CH.z0], [2.335, BORE.r], [BORE.x0, BORE.r]];
    const island = [[2.365, BORE.r], [2.715, BORE.r], [2.595, CH.z0], [2.56, CH.z0], [2.56, .135], [2.52, .135], [2.52, CH.z0], [2.485, CH.z0]];
    const body = new THREE.Shape(sh([[BL.x0, BL.z0], [BL.x1, BL.z0], [BL.x1, BL.z1], [BL.x0, BL.z1]])); body.holes.push(new THREE.Path(sh(space)));
    const cutFace = merge(flat(body, CY + .0015), flat(new THREE.Shape(sh(island)), CY + .0015));
    // walls and floor of the hollow spaces (the bore is a round trough)
    const Q = [], wallsOf = (pts, depth) => pts.forEach(([x, z], i) => { const [x2, z2] = pts[(i + 1) % pts.length], n = [z2 - z, 0, x - x2]; Q.push({ p: [[X(x), CY, z], [X(x2), CY, z2], [X(x2), CY - depth, z2], [X(x), CY - depth, z]], n: Array(4).fill(n) }); });
    wallsOf(space.slice(3, 11), .055); wallsOf(island.slice(2), .055);
    const trough = new THREE.CylinderGeometry(BORE.r, BORE.r, BORE.x1 - BORE.x0, 32, 1, true, Math.PI, Math.PI); trough.rotateZ(Math.PI / 2);
    const floor = flat(new THREE.Shape(sh([[CH.x0, BORE.r], [CH.x1 + .04, BORE.r], [CH.x1, CH.z1], [CH.x0, CH.z1]])), CY - .055);
    const hollow = merge(quads(Q), at(trough, X((BORE.x0 + BORE.x1) / 2), CY, 0), floor, [BORE.x0, BORE.x1].map((x, i) => at(new THREE.CircleGeometry(BORE.r, 32, Math.PI, Math.PI), X(x), CY, 0, 0, i ? -Math.PI / 2 : Math.PI / 2)));
    const lo = merge(box(BL.x0, BL.x1, BL.y0, CY, BL.z0, BL.z0 + .012), box(BL.x0, BL.x1, BL.y0, CY, BL.z1 - .012, BL.z1), box(BL.x0, BL.x0 + .012, BL.y0, CY, BL.z0, BL.z1), box(BL.x1 - .012, BL.x1, BL.y0, CY, BL.z0, BL.z1),
      box(BL.x0 - .04, BL.x1 + .04, 1.715, 1.775, BL.z0 - .03, BL.z1 + .01));
    const dims = side => { const g = new THREE.CylinderGeometry(.15, .15, .03, 32, 1, false, side > 0 ? 0 : Math.PI, Math.PI); g.rotateZ(Math.PI / 2); return g; };   // half of an end cover: upper (+) or lower
    const covers = s => [BL.x0 - .015, BL.x1 + .015].map(x => at(dims(s), X(x), CY, 0));
    const coverBolts = s => [BL.x0 - .034, BL.x1 + .034].flatMap(x => bolts([...Array(5)].map((_, i) => { const a = (i + .5) / 5 * Math.PI; return [x, CY + s * .125 * Math.sin(a), .125 * Math.cos(a)]; }), .011));
    const gland = merge(cylX(2.2, 2.27, CY, 0, .045), cylX(2.19, 2.2, CY, 0, .06), cylX(2.22, 2.29, CY, VZ, .024), cylX(2.79, 2.86, CY, VZ, .02));
    const low = group(mesh(merge(lo, covers(-1)), MAT.paint), machine ? null : mesh(hollow, MAT.inside), cut(cutFace),
      mesh(merge(coverBolts(-1), bolts([2.27, 2.4, 2.54, 2.68, 2.81].flatMap(x => [[x, 1.78, BL.z0 - .015], [x, 1.78, BL.z1 - .002]]), .012, 'y'), cylX(2.19, 2.27, CY, 0, .05)), MAT.iron), mesh(gland, MAT.brass));
    add(root, 'cylinder', low);
    // upper half: the block's domed top, and the cover of the valve chest with the maker's plate
    const dome2 = roundRect(-BL.z1, CY, -BL.z0, BL.top, 0, 0, .12, .12);
    const top = new THREE.ExtrudeGeometry(dome2, { depth: BL.x1 - BL.x0 - .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .008, bevelOffset: -.008, bevelSegments: 2, curveSegments: 14 }); top.rotateY(Math.PI / 2); top.translate(X(BL.x0) + .01, 0, 0);
    const cover = box(2.33, 2.75, CY - .13, CY + .12, BL.z1, BL.z1 + .018);
    const bp = []; for (const x of [2.36, 2.54, 2.72]) for (const y of [CY - .105, CY, CY + .095]) if (x !== 2.54 || y !== CY) bp.push([x, y, BL.z1 + .024]);
    plateTex = canvasTex(512, 280, drawPlate);
    const mk = mesh(at(new THREE.PlaneGeometry(.2, .11), X(2.54), CY - .005, BL.z1 + .0195), new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4, metalness: .6 }));
    const up = group(mesh(merge(top, cover, covers(1)), MAT.paint), mesh(merge(coverBolts(1), bolts(bp, .013, 'z')), MAT.iron), mk);
    upper.push(up);
    add(root, 'cylinder', up, { off: [0, 1.25, 0] });
  }
  function drawPlate(c, W, H) {
    c.fillStyle = '#1c1f21'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c8a45a'; c.lineWidth = 10; c.strokeRect(12, 12, W - 24, H - 24);
    c.fillStyle = '#d9b76c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [['RUSTON', 78], ['PROCTOR & Co', 72], ['LINCOLN', 62]].forEach(([s, z], i) => { c.font = `700 ${z}px ${displayFont()}`; c.fillText(s, W / 2, 68 + i * 74); });
  }
  // Steam in the cylinder and the chest: coloured by what the valve lets in and out.
  const steamBox = (x0, x1) => { const g = new THREE.CylinderGeometry(BORE.r - .002, BORE.r - .002, 1, 32, 1, false, Math.PI, Math.PI); g.rotateZ(Math.PI / 2); g.translate(.5, 0, 0); const m = mesh(g, MAT.steam.clone()); m.position.set(X(x0), CY, 0); m.scale.x = x1 - x0; return m; };
  const steam = machine ? null : { F: steamBox(BORE.x0, 2.5), B: steamBox(2.58, BORE.x1), C: mesh(box(CH.x0 + .002, CH.x1 - .002, CY - .05, CY - .003, CH.z0 + .002, CH.z1 - .002), MAT.steam.clone()), E: mesh(box(2.5, 2.58, CY - .05, CY - .003, .137, .215), MAT.steam.clone()) };
  const steamObj = steam && add(root, 'cylinder', group(steam.F, steam.B, steam.C, steam.E), { shadow: false });

  // Piston with its rings and rod; crosshead between the two slide bars.
  const piston = new THREE.Group(), cross = new THREE.Group();
  {
    const w = .08, at0 = (x0, x1, r, s = 36) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, s); g.rotateZ(Math.PI / 2); g.translate((x0 + x1) / 2, 0, 0); return g; };
    if (!machine) piston.add(mesh(merge(at0(-w / 2, w / 2, .11)), MAT.iron), mesh(merge([-.022, .022].map(x => at0(x - .007, x + .007, .1135)), at0(-PIST, -w / 2, .019, 20), at0(w / 2, w / 2 + .02, .026, 6)), MAT.steel));
    if (!machine) add(root, 'piston', inside(group(piston)));
    cross.add(mesh(merge(new THREE.BoxGeometry(.13, .1, .05), new THREE.BoxGeometry(.15, .022, .075).translate(0, .055, 0), new THREE.BoxGeometry(.15, .022, .075).translate(0, -.055, 0), at0(.05, .17, .03, 20)), MAT.iron),
      mesh(merge(new THREE.CylinderGeometry(.022, .022, .11, 18).rotateX(Math.PI / 2), at0(.05, .3, .0188, 20)), MAT.steel));   // the rod again, for when the piston is hidden
    const bars = [1, -1].map(s => box(1.74, 2.25, CY + s * .081 - .014, CY + s * .081 + .014, -.035, .035));
    const stand = merge(box(1.735, 1.765, CY - .1, CY - .067, -.05, .05), box(1.735, 1.765, CY + .067, CY + .1, -.05, .05), [1, -1].map(s => box(1.737, 1.763, 1.67, CY + .09, s * .062 - .012, s * .062 + .012)), box(1.69, 1.81, 1.685, 1.712, -.09, .09));
    add(root, 'crosshead', group(cross, mesh(merge(bars), MAT.steel), mesh(merge(stand, box(2.22, 2.262, CY - .1, CY + .1, -.045, -.03), box(2.22, 2.262, CY - .1, CY + .1, .03, .045)), MAT.iron)));
  }
  // Connecting rod: from the crank pin (its own origin) to the crosshead pin at x = L.
  const rod = new THREE.Group();
  {
    const long = new THREE.CylinderGeometry(.02, .022, L - .1, 18, 10); { const p = long.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .3 * (1 - (p.getY(i) / (L / 2)) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } long.computeVertexNormals(); }
    long.rotateZ(-Math.PI / 2); long.translate(L / 2, 0, 0);
    rod.add(mesh(merge(long, new THREE.BoxGeometry(.13, .1, .062).translate(.008, 0, 0), new THREE.CylinderGeometry(.036, .036, .046, 24).rotateX(Math.PI / 2).translate(L, 0, 0)), MAT.steel),
      mesh(merge(new THREE.CylinderGeometry(.046, .046, .068, 28).rotateX(Math.PI / 2), new THREE.CylinderGeometry(.012, .012, .03, 12).translate(0, .062, 0)), MAT.brass));
    add(root, 'conrod', group(rod));
  }
  // Crankshaft, turning about the z axis at (CRX, CY).
  const shaft = new THREE.Group(), fly = new THREE.Group(), ecc = new THREE.Group();
  for (const g of [shaft, fly, ecc]) g.position.set(X(CRX), CY, 0);
  {
    const z = (x, y, z0, z1, r, s = 28) => new THREE.CylinderGeometry(r, r, z1 - z0, s).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
    const web = s => { const sh = roundRect(-.055, -.05, R + .052, .05, .045, .045, .045, .045); return new THREE.ExtrudeGeometry(sh, { depth: .045, bevelEnabled: false }).translate(0, 0, s > 0 ? .038 : -.083); };
    shaft.add(mesh(merge(z(0, 0, .04, .8, .038), z(0, 0, -.6, -.04, .038), z(R, 0, -.05, .05, .035)), MAT.steel), mesh(merge(web(1), web(-1), z(0, 0, .365, .405, .07)), MAT.iron),
      mesh(merge(z(0, 0, -.5, -.46, .07), z(.045, 0, -.56, -.5, .018)), MAT.iron));   // belt pulley of the governor; small crank of the pump
    add(root, 'crankshaft', group(shaft));
    // flywheel, 1.52 m across
    fly.add(mesh(wheelGeo({ r: .76, width: .17, rim: .05, hub: .095, hubW: .2, spokes: 6, sw: .085, st: .05 }).translate(0, 0, .6), MAT.wheel), mesh(new THREE.BoxGeometry(.024, .1, .07).translate(0, .05, .715), MAT.steel));
    add(root, 'flywheel', group(fly));
  }
  // Eccentric: a disc set off-centre on the shaft; its strap and rod push the slide valve to and fro.
  const eccRod = new THREE.Group(), valveIn = new THREE.Group(), EL = 1.3;   // eccentric rod length, disc centre to the joint
  {
    const ang = Math.PI / 2 + ADV, ex = ECC * Math.cos(ang), ey = ECC * Math.sin(ang);
    ecc.add(mesh(new THREE.CylinderGeometry(.085, .085, .042, 36).rotateX(Math.PI / 2).translate(ex, ey, VZ), MAT.iron));
    const strap = new THREE.TorusGeometry(.094, .014, 10, 40); strap.scale(1, 1, 1.5);
    const rodG = new THREE.CylinderGeometry(.011, .015, EL - .1, 12).rotateZ(-Math.PI / 2).translate(.1 + (EL - .1) / 2, 0, 0);
    eccRod.add(mesh(merge(strap, new THREE.BoxGeometry(.03, .05, .04).translate(.115, 0, 0)), MAT.brass), mesh(merge(rodG, new THREE.CylinderGeometry(.02, .02, .034, 16).rotateX(Math.PI / 2).translate(EL, 0, 0)), MAT.steel));
    eccRod.position.z = VZ;
    const spindleX0 = CRX + EL - VX;   // where the joint is, seen from the valve
    const outer = new THREE.Group(); outer.add(mesh(merge(new THREE.CylinderGeometry(.009, .009, .12 - 0, 12).rotateZ(Math.PI / 2).translate(spindleX0 + .06, 0, 0), new THREE.BoxGeometry(.05, .034, .03).translate(spindleX0 + .01, 0, 0),
      new THREE.CylinderGeometry(.009, .009, .16, 12).rotateZ(Math.PI / 2).translate(.34, 0, 0)), MAT.steel));
    outer.position.set(X(VX), CY, VZ); outer.name = 'spindle';
    valveOut = outer;
    add(root, 'eccentric', group(ecc, eccRod, outer));
    // the slide valve, a shallow box open towards the cylinder (plan x, -z), lower and upper half
    const z0 = CH.z0 - VZ + .001, sh = new THREE.Shape([[-.095, z0], [-.055, z0], [-.055, z0 + .03], [.055, z0 + .03], [.055, z0], [.095, z0], [.095, z0 + .03], [.075, z0 + .058], [-.075, z0 + .058], [-.095, z0 + .03]].map(([x, z]) => new THREE.Vector2(x, -z)));
    const ext = (y0, h) => new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
    const capG = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(0, .001, 0), capM = MAT.brass;
    if (!machine) valveIn.add(mesh(merge(ext(-.05, .05), capG), capM), mesh(new THREE.CylinderGeometry(.009, .009, .46, 12).rotateZ(Math.PI / 2).translate(.03, 0, .012), MAT.steel));
    valveIn.position.set(X(VX), CY, VZ);
    if (!machine) add(root, 'valve', inside(group(valveIn)));
  }
  // Saddle on the barrel and the two crankshaft bearings.
  {
    const g = new THREE.Group();
    for (const s of [1, -1]) {
      const sh = new THREE.Shape(); const z = .29, y0 = BY + Math.sqrt(BR * BR - z * z) - .03;
      sh.moveTo(X(CRX) - .26, y0); sh.lineTo(X(CRX) + .26, y0); sh.quadraticCurveTo(X(CRX) + .09, y0 + .08, X(CRX) + .075, CY - .02); sh.lineTo(X(CRX) + .075, CY + .035); sh.lineTo(X(CRX) - .075, CY + .035); sh.lineTo(X(CRX) - .075, CY - .02); sh.quadraticCurveTo(X(CRX) - .09, y0 + .08, X(CRX) - .26, y0);
      const horn = new THREE.ExtrudeGeometry(sh, { depth: .054, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, s * z - .027);
      const wrap = plate(arcPath(BR + .014, 1.15, 14), .014, CRX - .28, CRX + .28, s);
      const wr = []; for (const x of [CRX - .25, CRX + .25]) for (let a = .15; a < 1.1; a += .17) wr.push([x, BY + (BR + .014) * Math.cos(a), s * (BR + .014) * Math.sin(a), 0, Math.cos(a), s * Math.sin(a)]);
      const h = group(mesh(merge(horn, wrap, rivets(wr)), MAT.paint), mesh(merge(box(CRX - .07, CRX + .07, CY + .035, CY + .062, s * z - .03, s * z + .03), cylZ(CRX, CY, s * z - .043, s * z + .043, .052)), MAT.brass),
        mesh(merge([-.055, .055].map(d => bolts([[CRX + d, CY + .07, s * z]], .012, 'y', .016)), cylY(CRX, CY + .06, CY + .11, s * z, .018, 14, .022)), MAT.steel));
      g.add(s < 0 ? near(h) : h);
    }
    add(root, 'bearings', g);
  }
  // Exhaust: the used steam goes forward through the steam space and up the chimney through a narrow nozzle.
  if (!machine) {
    const g = mesh(merge(pipe([[2.54, 1.74, .1], [2.53, 1.66, .08], [2.4, 1.625, .07], [1.9, 1.625, .07], [.9, 1.625, .07], [.5, 1.625, .07]], .03, 60), pipe([[.5, 1.625, .07], [.38, 1.62, .06], [.24, 1.57, .03], [.21, 1.6, .01], [.21, 1.7, 0]], .03, 40), cylY(.21, 1.68, 1.78, 0, .034, 20, .02)), MAT.copper);
    add(root, 'exhaust', inside(g));
  }

  /* =====================================================================
     CONTROL AND SAFETY
     ===================================================================== */
  // Steam regulator: the stop valve on the back of the boiler top, and its hand wheel.
  const wheelHand = (r, tr = .009) => merge(new THREE.TorusGeometry(r, tr, 8, 32), ring(4, a => new THREE.CylinderGeometry(tr * .7, tr * .7, r * 2, 6).rotateZ(a / 2)), new THREE.CylinderGeometry(.014, .014, .03, 12).rotateX(Math.PI / 2));
  const handWheel = new THREE.Group();
  {
    handWheel.add(mesh(wheelHand(.07), MAT.iron)); handWheel.position.set(X(3.17), 1.56, .22); handWheel.rotation.y = Math.PI / 2;
    add(root, 'regulator', group(handWheel, mesh(merge(cylX(FB1, FB1 + .09, 1.56, .22, .024), cylX(FB1, FB1 + .014, 1.56, .22, .05), ball(3.08, 1.56, .22, .04), cylX(3.1, 3.18, 1.56, .22, .01, 10)), MAT.brass),
      mesh(pipe([[3.08, 1.58, .22], [3.08, 1.72, .22], [3.04, 1.86, .225], [2.93, 1.9, .225], [2.8, 1.9, .225]], .02, 36), MAT.copper)));
  }
  // Governor: a belt from the crankshaft spins two balls; the faster they fly, the more they throttle the steam.
  const gov = new THREE.Group(), arms = [], GX = 2.06, GZ = .33, GP = { y: 1.76, r: .06 }, sleeve = new THREE.Group(), links = [], GL = .11;   // GL = from the arm's joint to the link, and the link's length
  const crank = new THREE.Group(), throttle = new THREE.Group(), BC = { x: GX + .15, y: 2.03, a: .15, b: .1 }; let govBelt;
  {
    const foot = BY + Math.sqrt(BR * BR - GZ * GZ);
    const st = merge(cylY(GX, foot - .02, foot + .035, GZ, .055, 20, .04), cylY(GX, foot, 1.98, GZ, .022, 16, .016), box(GX - .035, GX + .035, GP.y - .035, GP.y + .035, GZ - .03, GZ + .03));
    gov.position.set(X(GX), 2.2, GZ);
    gov.add(mesh(merge(new THREE.CylinderGeometry(.008, .008, .26, 12).translate(0, -.1, 0), new THREE.CylinderGeometry(.02, .02, .03, 12).translate(0, .02, 0), new THREE.SphereGeometry(.014, 10, 8).translate(0, .045, 0)), MAT.steel));
    for (const s of [1, -1]) {
      const a = new THREE.Group(); a.add(mesh(new THREE.CylinderGeometry(.006, .006, .15, 8).translate(0, -.075, 0), MAT.steel), mesh(new THREE.SphereGeometry(.029, 20, 14).translate(0, -.16, 0), MAT.brass), mesh(new THREE.CylinderGeometry(.009, .009, .02, 10).rotateX(Math.PI / 2).translate(0, -GL, 0), MAT.iron));
      a.position.set(s * .016, .02, 0); a.userData.s = s; gov.add(a); arms.push(a);
      const l = new THREE.Group(); l.add(mesh(new THREE.CylinderGeometry(.005, .005, GL, 8).translate(0, -GL / 2, 0), MAT.steel)); l.userData.s = s; gov.add(l); links.push(l);   // from the arm down to the sleeve
    }
    const sl = (r, y0, y1) => new THREE.CylinderGeometry(r, r, y1 - y0, 20).translate(0, (y0 + y1) / 2, 0);
    sleeve.add(mesh(merge(sl(.024, .002, .012), sl(.015, -.014, .002), sl(.024, -.022, -.014)), MAT.brass)); gov.add(sleeve);   // the groove holds the lever's fork
    // the bell crank: its fork follows the sleeve, its lower arm draws the throttle rod out of the steam chest
    crank.position.set(X(BC.x), BC.y, GZ); crank.add(mesh(merge(new THREE.BoxGeometry(BC.a - .02, .01, .01).translate(-(BC.a + .02) / 2, 0, 0), [1, -1].map(s => new THREE.BoxGeometry(.034, .007, .006).translate(-BC.a, 0, s * .018)), new THREE.BoxGeometry(.006, .009, .042).translate(-BC.a + .018, 0, 0),
      new THREE.CylinderGeometry(.013, .013, .05, 14).rotateX(Math.PI / 2).translate(0, 0, -.008), new THREE.BoxGeometry(.011, BC.b, .009).translate(0, -BC.b / 2, -.028), new THREE.CylinderGeometry(.009, .009, .016, 10).rotateX(Math.PI / 2).translate(0, -BC.b, -.028)), MAT.steel));
    throttle.add(mesh(new THREE.CylinderGeometry(.006, .006, .13, 10).rotateZ(Math.PI / 2).translate(.065, 0, 0), MAT.steel));
    govBelt = belt({ x: X(CRX), y: CY, r: .072 }, { x: X(GX), y: GP.y, r: GP.r + .002 }, .385, .03, false, .004);
    const bracket = merge(pipe([[GX, 1.93, GZ], [GX + .08, 1.95, GZ], [BC.x - .01, 1.985, GZ], [BC.x, BC.y, GZ]], .008, 20), cylX(BL.x0 - .03, BL.x0 + .005, BC.y - BC.b, GZ - .028, .013, 14));
    add(root, 'governor', group(mesh(st, MAT.paint), gov, mesh(merge(cylZ(GX, GP.y, .36, .41, GP.r, 28), cylZ(GX, GP.y, GZ, .36, .01, 10), bracket), MAT.iron), crank, throttle, govBelt.o));
  }
  // Safety valve: two spring columns on the cylinder top.
  {
    const g = merge(box(2.55, 2.75, BL.top - .01, BL.top + .02, -.035, .035), [2.6, 2.7].map(x => [cylY(x, BL.top, BL.top + .09, 0, .024, 18, .02), cylY(x, BL.top + .09, BL.top + .1, 0, .03)]));
    const lever = merge(box(2.55, 2.86, BL.top + .112, BL.top + .124, -.008, .008), cylY(2.65, BL.top + .02, BL.top + .16, 0, .008, 10), cylY(2.65, BL.top + .124, BL.top + .15, 0, .016, 12));
    const o = group(mesh(g, MAT.brass), mesh(lever, MAT.steel)); upper.push(o); add(root, 'safetyValve', o);   // stands on the half that the cutaway lifts off
  }
  // Pressure gauge on its bent pipe, and the water glass with its two cocks.
  const needle = new THREE.Group(); let gaugeTex;
  {
    gaugeTex = canvasTex(256, 256, drawGauge);
    const dial = mesh(new THREE.CircleGeometry(.062, 40).rotateY(Math.PI / 2).translate(X(3.131), 1.86, -.2), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: .5 }));
    needle.add(mesh(new THREE.BoxGeometry(.003, .05, .005).translate(0, .016, 0), MAT.black)); needle.position.set(X(3.134), 1.86, -.2);
    add(root, 'gauge', group(mesh(merge(cylX(3.09, 3.13, 1.86, -.2, .072, 40), pipe([[FB1, 1.58, -.2], [3.05, 1.58, -.2], [3.1, 1.64, -.2], [3.11, 1.8, -.2]], .01, 30)), MAT.brass), dial, needle));
    add(root, 'waterGlass', group(mesh(merge([1.4, 1.66].map(y => [cylX(FB1, 3.07, y, .0, .016), at(new THREE.BoxGeometry(.045, .045, .045), X(3.07), y, 0), cylZ(3.07, y, -.06, 0, .008, 10), ball(3.07, y, -.065, .013)])), MAT.brass),
      mesh(cylY(3.07, 1.42, 1.64, 0, .012, 14), MAT.glass), mesh(cylY(3.07, 1.42, WL, 0, .008, 12), new THREE.MeshStandardMaterial({ color: '#2f86bd', roughness: .2 }))));
  }
  function drawGauge(c, W) {
    c.fillStyle = '#f3efe2'; c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#1d1d1d';
    for (let i = 0; i <= 12; i++) { const a = (-135 + i * 22.5) * Math.PI / 180, s = Math.sin(a), k = -Math.cos(a), r0 = i % 2 ? .84 : .76; c.lineWidth = i % 2 ? 3 : 6; c.beginPath(); c.moveTo(W / 2 + s * W * .46, W / 2 + k * W * .46); c.lineTo(W / 2 + s * W * r0 / 2, W / 2 + k * W * r0 / 2); c.stroke();
      if (i % 2 === 0) { c.font = `600 26px ${displayFont()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i), W / 2 + s * W * .29, W / 2 + k * W * .29); } }
    c.font = `600 22px ${displayFont()}`; c.fillText('bar', W / 2, W * .8);
  }
  // Feed pump on the near side, worked by a small crank on the end of the shaft; it draws from the tub.
  const plunger = new THREE.Group(), pumpRod = new THREE.Group(), PZ = -.53;
  {
    const body = merge(cylY(CRX, 1.2, 1.42, PZ, .035), cylY(CRX, 1.42, 1.45, PZ, .048), box(CRX - .05, CRX + .05, 1.22, 1.4, PZ, -.4), ball(CRX, 1.17, PZ, .046), cylX(CRX, CRX + .1, 1.2, PZ, .018), ball(CRX + .1, 1.2, PZ, .03));
    plunger.add(mesh(new THREE.CylinderGeometry(.018, .018, .22, 16).translate(0, -.1, 0), MAT.steel));
    pumpRod.add(mesh(merge(new THREE.CylinderGeometry(.01, .01, .36, 10).translate(0, -.18, 0), new THREE.CylinderGeometry(.028, .028, .03, 18).rotateX(Math.PI / 2)), MAT.steel));
    const feed = pipe([[CRX + .1, 1.2, PZ], [CRX + .2, 1.2, PZ + .01], [CRX + .28, 1.2, -.47], [CRX + .3, 1.2, -.42]], .014, 24);
    add(root, 'pump', near(group(mesh(body, MAT.iron), plunger, pumpRod, mesh(feed, MAT.copper))));
    // the tub: staves and two iron hoops. It stands by the gap between the wheels; the hose runs back above the front wheel and comes down through the gap.
    const tx = 1.66, tz = -1.34, staves = []; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, g = new THREE.BoxGeometry(.094, .62, .026); g.rotateX(-.06); staves.push(at(g, X(tx) + .33 * Math.sin(a), .31, tz + .33 * Math.cos(a), 0, a, 0)); }
    const hoop = (y, r) => at(new THREE.CylinderGeometry(r, r, .035, 44, 1, true), X(tx), y, tz);
    const surf = at(new THREE.CircleGeometry(.31, 36).rotateX(-Math.PI / 2), X(tx), .5, tz);
    const hose = pipe([[CRX, 1.15, PZ], [CRX + .03, 1.105, PZ + .01], [1.05, 1.1, -.5], [1.36, 1.09, -.5], [1.57, 1.03, -.6], [1.65, .92, -.82], [1.66, .8, -1.08], [1.66, .64, -1.24], [1.66, .3, -1.29]], .02, 90, .5);
    atWork.push(add(root, 'tub', group(mesh(merge(staves), MAT.wood), mesh(merge(hoop(.13, .347), hoop(.48, .363)), MAT.iron), mesh(surf, new THREE.MeshStandardMaterial({ color: '#2c5a6c', roughness: .08, metalness: .1 })), near(mesh(hose, MAT.leather)))));
  }

  /* =====================================================================
     WHEELS AND TOWING
     ===================================================================== */
  {
    const wheels = (id, w, spokes, width) => {
      const geo = wheelGeo({ r: w.r, width, rim: .024, hub: .085, hubW: .22, spokes, sw: .055, st: .03 });
      const one = s => { const g = group(mesh(geo.clone(), MAT.wheel), mesh(merge(new THREE.CylinderGeometry(.045, .05, .05, 20).rotateX(Math.PI / 2).translate(0, 0, s * .13)), MAT.brass)); g.position.set(X(w.x), w.r, s * w.z); return s < 0 ? near(g) : g; };
      add(root, id, group(one(1), one(-1)));
    };
    wheels('rearWheels', REAR, 12, .15); wheels('frontWheels', FRONT, 10, .13);
    // wooden wedges before and behind the rear wheels: the belt pulls hard
    atWork.push(add(root, 'rearWheels', group([1, -1].map(s => { const c = mesh(merge([1, -1].map(d => chock(X(REAR.x), REAR.r, d, s * REAR.z - .08, s * REAR.z + .08))), MAT.wood); return s < 0 ? near(c) : c; }))));
    // rear axle brackets on the firebox sides; front axle under its turntable
    for (const s of [1, -1]) { const b = mesh(merge(cylZ(REAR.x, REAR.r, s > 0 ? FR : -REAR.z, s > 0 ? REAR.z : -FR, .035), box(REAR.x - .12, REAR.x + .12, REAR.r - .12, REAR.r + .14, s > 0 ? FR : -FR - .025, s > 0 ? FR + .025 : -FR), cylZ(REAR.x, REAR.r, s > 0 ? FR : -FR - .07, s > 0 ? FR + .07 : -FR, .07),
      bolts([[-.09, -.09], [.09, -.09], [-.09, .11], [.09, .11]].map(([a, c]) => [REAR.x + a, REAR.r + c, s * (FR + .03)]), .014, 'z')), MAT.paint); add(root, 'forecarriage', s < 0 ? near(b) : b); }
    const f = FRONT, y = f.r;
    add(root, 'forecarriage', group(mesh(merge(box(f.x - .17, f.x + .17, .78, .875, -.2, .2), at(new THREE.CylinderGeometry(.2, .2, .03, 36), X(f.x), .765, 0), at(new THREE.CylinderGeometry(.2, .2, .03, 36), X(f.x), .73, 0),
      box(f.x - .09, f.x + .09, y + .03, .715, -.24, .24), box(f.x - .045, f.x + .045, y - .045, y + .045, -.52, .52), cylY(f.x, y - .1, .8, 0, .025)), MAT.black), mesh(cylZ(f.x, y, -f.z - .1, f.z + .1, .03), MAT.steel)));
    // drawbar: two bars meeting at the towing eye
    const eye = at(new THREE.TorusGeometry(.05, .014, 10, 28), X(-.78), y - .02, 0, Math.PI / 2, 0, 0);
    add(root, 'drawbar', mesh(merge([1, -1].map(s => along(P(f.x, y, s * .3), P(-.68, y - .02, s * .02), .02, 12)), box(-.74, -.6, y - .045, y + .005, -.03, .03), box(.3, .34, y - .02, y + .01, -.2, .2), eye), MAT.iron));
  }

  /* =====================================================================
     SMOKE, STEAM AND FLAMES (effects, not parts)
     ===================================================================== */
  const puffTex = canvasTex(128, 128, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); });
  const fx = new THREE.Group(); root.add(fx);
  const puffs = [...Array(90)].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.renderOrder = 4; fx.add(s); return { s, life: 0, max: 1, v: new V3(), base: .2, grow: 1, op: 1 }; });
  let puffI = 0;
  function emit(p, v, life, size, grow, color, op) {
    const q = puffs[puffI = (puffI + 1) % puffs.length];
    q.s.position.copy(p); q.v.copy(v); q.life = 0; q.max = life; q.base = size; q.grow = grow; q.op = op; q.s.material.color.set(color); q.s.visible = true; q.s.scale.setScalar(size);
  }
  // Two lamps for the cutaway: always in its scene, so that opening it builds no new shaders. A lamp costs every
  // material something even when it is dark, so the other chapters have none.
  const lamp = (c, reach, decay, ...at) => { if (machine) return null; const l = new THREE.PointLight(c, 0, reach, decay); l.position.set(...at); root.add(l); return l; };
  const fireLight = lamp('#ff8a3a', 2.2, 1.6, X(2.67), .8, -.1), cutLight = lamp('#fff1dc', 6, 1.4, X(1.5), 1.9, -2.2);

  /* =====================================================================
     MOTION AND CONTROLS
     ===================================================================== */
  let theta = .7, omega = 0, rpm = 0, cutaway = false, exploded = false, fold = 0, foldTo = 0, beat = 0, smokeAcc = 0, flameAcc = 0, ui = null, stage = null, quick = false;
  const LIVE = new THREE.Color('#e8540c'), SPENT = new THREE.Color('#2f78b8'), SHUT = new THREE.Color('#e8a820');   // steam let in, let out, and shut in to expand
  const govA = { v: .4 };
  // theta 0 = crank towards the cylinder. The wheel turns so that its top runs towards the chimney.
  const slide = th => -ECC * Math.sin(th + ADV);                                 // valve travel from its middle place
  function pose() {
    const px = R * Math.cos(theta), py = R * Math.sin(theta), q = Math.sqrt(L * L - py * py), xc = px + q;   // crosshead, from the shaft
    shaft.rotation.z = fly.rotation.z = ecc.rotation.z = theta;
    rod.position.set(X(CRX) + px, CY + py, 0); rod.rotation.z = Math.atan2(-py, q);
    cross.position.set(X(CRX + xc), CY, 0); piston.position.set(X(CRX + xc + PIST), CY, 0);
    const v = slide(theta), ea = theta + Math.PI / 2 + ADV, ex = ECC * Math.cos(ea), ey = ECC * Math.sin(ea);
    eccRod.position.set(X(CRX) + ex, CY + ey, VZ); eccRod.rotation.z = Math.asin(-ey / EL);
    valveOut.position.x = valveIn.position.x = X(VX) + v;
    // steam spaces in front of (chimney side) and behind the piston
    const pc = CRX + xc + PIST, a = pc - .041, b = pc + .041;
    if (steam) {
      const { F, B, C, E } = steam; F.scale.x = Math.max(a - BORE.x0, .001); B.position.x = X(b); B.scale.x = Math.max(BORE.x1 - b, .001);
      const phase = s => s * v > LAP ? LIVE : s * v < 0 ? SPENT : SHUT;            // s = +1: front end, opened by the valve moving back
      F.material.color.copy(phase(1)); B.material.color.copy(phase(-1)); C.material.color.copy(LIVE); E.material.color.copy(SPENT);
    }
    const pa = theta, cy = CY + .045 * Math.sin(pa), cx = X(CRX) + .045 * Math.cos(pa);   // pump
    pumpRod.position.set(cx, cy, PZ); const top = cy - Math.sqrt(.36 * .36 - .045 * .045 * Math.cos(pa) ** 2); pumpRod.rotation.z = Math.asin((X(CRX) - cx) / .36); plunger.position.set(X(CRX), top, PZ);
    for (const g of arms) g.rotation.z = g.userData.s * govA.v;
    for (const l of links) { const s = l.userData.s; l.position.set(s * (.016 + GL * Math.sin(govA.v)), .02 - GL * Math.cos(govA.v), 0); l.rotation.z = -s * govA.v; }
    sleeve.position.y = .02 - 2 * GL * Math.cos(govA.v); gov.rotation.y = theta * 1.17;
    const up = Math.asin(clamp((2.2 + sleeve.position.y - .006 - BC.y) / BC.a, -1, 1)); crank.rotation.z = -up;
    throttle.position.set(X(BC.x) - BC.b * Math.sin(up), BC.y - BC.b * Math.cos(up), GZ - .028);
  }
  function showInside() {
    for (const o of insideObjs) o.visible = cutaway || exploded;
    for (const o of nearSide) o.visible = !cutaway;
    for (const o of upper) o.visible = !cutaway;
    for (const m of cutFaces) m.visible = cutaway;
    for (const o of [waterObj, steamObj]) if (o) o.visible = cutaway;   // the steam's colours belong to the closed cylinder
  }
  const driven = machine?.({ add: registry.add, MAT, std, emit, root });
  function setCutaway(on) {
    cutaway = on; showInside();
    if (cutLight) { fireLight.intensity = on ? .6 : 0; cutLight.intensity = on ? .55 : 0; }
    if (on && ui && !quick && stage.camera.position.z > -1.5) ui.focusOn('cutaway');   // the cut is on the side away from the flywheel: walk round to it
  }
  const fmt = (k, v) => t(M, k, v);
  // The setting: a glade (field) or a quay under construction (sea); each is made when it is first shown.
  const places = {}, startPlace = driven?.place || 'field'; let place = null;
  function setPlaceTo(id) {
    setPlace(driven || {}); places[id] ||= (id === 'sea' ? createQuay : createField)(stage);
    for (const k in places) places[k].scene.visible = k === id;
    place = places[id]; stage.applyEnvI();
  }
  const controls = [
    ...(driven?.place === 'field' ? [] : [{ id: 'place', type: 'choice', label: 'controls.place', value: startPlace, options: [['field', 'controls.field'], ['sea', 'controls.sea']], set: setPlaceTo }]),
    { id: 'speed', type: 'range', bar: true, min: 0, max: MAXRPM, step: 5, value: driven?.speed ?? 45, label: 'controls.speed', format: v => v ? fmt('controls.speedFmt', { n: v }) : fmt('controls.stopped'),
      set: v => { rpm = v; if (v && foldTo) ui?.controls.road?.set(false); } },
    { id: 'cutaway', type: 'toggle', bar: true, label: 'controls.cutaway', title: 'controls.cutawayTitle', value: false, set: setCutaway },
    { id: 'road', type: 'toggle', label: 'controls.road', title: 'controls.roadTitle', value: false, set: on => { foldTo = on ? 1 : 0; for (const o of atWork) o.visible = !on; if (on) ui?.controls.speed.set(0); } },
  ].filter(c => !machine || c.id === 'speed' || c.id === 'place');

  const _v = new V3(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let emberMat = null;
  function update(time, dt, state) {
    const ex = (state?.explode ?? 0) > .02; if (ex !== exploded) { exploded = ex; showInside(); }
    const goal = rpm / 60 * Math.PI * 2;
    omega += (goal - omega) * Math.min(1, dt * .9); if (!goal && omega < .05) omega = 0;   // the heavy wheel takes its time
    theta += omega * dt; if (calm) theta = .7;
    const k = omega / (MAXRPM / 60 * Math.PI * 2);
    govA.v += (.4 + .57 * k - govA.v) * Math.min(1, dt * 4 || 1);
    fold = calm ? foldTo : fold + clamp(foldTo - fold, -dt * .5, dt * .5);
    if (!fold || omega < .6) stack.rotation.z = -Math.PI / 2 * (fold * fold * (3 - 2 * fold));
    needle.rotation.x = (-135 + 22.5 * 6.2) * Math.PI / 180;
    handWheel.rotation.x = 0; handWheel.children[0].rotation.z = rpm * .03;
    pose(); if (!calm) govBelt.move(omega * dt * .072);
    emberMat ||= fireMeshes[0]?.material;
    if (emberMat && state?.selected !== 'fire' && state?.hover !== 'fire') emberMat.emissiveIntensity = .5 + k * .3 + Math.sin(time * 11) * .06 + Math.sin(time * 6.3) * .06;
    if (cutaway) fireLight.intensity = .6 + Math.sin(time * 9) * .07 + Math.sin(time * 5.1) * .07;
    place?.tick(stage.camera, stage.controls.target, time); driven?.update(dt, { k, turn: calm ? 0 : omega * dt, exploded });
    if (!dt) return;
    // one puff of used steam for every stroke, mixed with the smoke of the fire
    const b = Math.floor((theta + ADV) / Math.PI);
    _v.set(.21 - HINGE.x, 2.02, 0); stack.localToWorld(_v); root.worldToLocal(_v);
    if (b !== beat) { beat = b; if (omega && !ex) emit(_v, new V3(.35 + rnd() * .2, 1.5 + k * 1.6, (rnd() - .5) * .25), 1.8 + rnd() * .8, .3, 3.2, '#dcdcd8', .4 + .15 * k); }
    smokeAcc += dt * (foldTo ? 0 : 1.6 + 3 * k);
    while (smokeAcc > 1) { smokeAcc -= 1; if (!ex) emit(_v, new V3(.3 + rnd() * .25, .75 + rnd() * .3 + k, (rnd() - .5) * .25), 2.6 + rnd(), .22, 3.6, '#57524d', .22); }
    if (cutaway && !ex) { flameAcc += dt * 16; while (flameAcc > 1) { flameAcc -= 1; emit(_v.set(X(2.48 + rnd() * .38), .66, .05 + rnd() * .25), new V3(-.12, .55 + rnd() * .35, 0), .5 + rnd() * .35, .17, .35, rnd() > .5 ? '#ff8a2a' : '#ffc24a', .6); } }
    for (const q of puffs) {
      if (!q.s.visible) continue;
      q.life += dt; const f = q.life / q.max; if (f >= 1) { q.s.visible = false; continue; }
      q.s.position.addScaledVector(q.v, dt); q.v.y *= 1 - dt * .5;
      q.s.scale.setScalar(q.base * (1 + q.grow * f)); q.s.material.opacity = q.op * (f < .12 ? f / .12 : 1 - f);
    }
  }
  setCutaway(false); pose();

  /* =====================================================================
     VIEWS AND LABELS
     ===================================================================== */
  const HOME = { pos: new V3(-8.3, 4.6, 14.7), target: new V3(0, 1.95, 0) }, CUTDIR = new V3(.1, .42, -1).normalize();
  const wide = () => clamp(1.25 / (stage?.camera.aspect || 1.6), 1, 2.1);
  function viewOf(id) {
    if (id === 'cutaway') return { pos: new V3(.1, 1.45, 0).addScaledVector(CUTDIR, 12.5 * wide()), target: new V3(.1, 1.45, 0) };
    if (!cutaway || !PART[id] || PART[id].near) return null;
    const b = new THREE.Box3(); for (const o of registry.partObjs[id]) b.expandByObject(o);
    const c = b.getCenter(new V3()), r = clamp(b.getSize(new V3()).length() / 2, .22, 1.5);
    return { pos: c.clone().addScaledVector(id === 'valve' || id === 'piston' || id === 'cylinder' ? new V3(.05, 1, -.8).normalize() : CUTDIR, r * 5.7 * Math.sqrt(wide())), target: c };
  }
  const anchors = {
    barrel: () => P(1.3, BY + .1, cutaway ? 0 : BR), water: () => P(1.9, .9, 0), tubes: () => P(1.1, 1.15, 0), firebox: () => P(2.67, 1.2, 0), fire: () => P(2.67, .62, 0), exhaust: () => P(1.3, 1.63, 0), smokebox: () => P(.1, 1.4, cutaway ? 0 : .45),
    chimney: () => stack.localToWorld(new V3(.21 - HINGE.x, 1.1, 0)).applyMatrix4(root.matrixWorld.clone().invert()), flywheel: () => P(CRX - .5, CY + .5, .68), crankshaft: () => P(CRX, CY, 0), conrod: () => P(1.35, CY, 0), eccentric: () => P(1.1, CY, VZ), crosshead: () => P(1.95, CY + .1, 0),
    cylinder: () => P(2.5, cutaway ? CY - .1 : 2.1, .1), piston: () => P(2.5, CY + .05, 0), valve: () => P(2.54, CY, VZ), governor: () => P(GX, 2.2, GZ), rearWheels: () => P(REAR.x, REAR.r, REAR.z + .1), frontWheels: () => P(FRONT.x, FRONT.r, FRONT.z + .1), drawbar: () => P(-.6, .5, 0), tub: () => P(1.66, .6, -1.34),
  };
  const fixed = new Set(['chimney']);
  if (driven) { for (const id in anchors) delete anchors[id]; anchors.engine = () => P(1.6, 1.75, .3); for (const id in driven.anchors) anchors[id] = () => new V3(...driven.anchors[id]); }
  function anchor(id, out) {
    const f = anchors[id]; if (!f) return false;
    out.copy(f()); if (!fixed.has(id)) out.add(registry.offsetOf(id)); out.applyMatrix4(root.matrixWorld); return true;
  }

  return {
    root, waterline: { x0: 0, x1: 0, hb: [0, 0] }, floorY: 0,
    home: driven?.home || { ...HOME, tallDrop: .6 }, walkRound: true,
    stage: { scale: 1.2, ground: { y: -4 }, view: { fov: 22, minDistance: 1.7, maxDistance: machine ? 70 : 42 }, shadowMap: 4096, scenery: false, paper: true, palettes: LOOKS },
    shadowSize: driven?.shadowSize || 8.5,
    motion: { heave: 0, roll: 0, pitch: 0 },
    controls, update, anchor, viewOf,
    labelHidden: (id, s) => (id === 'tub' && foldTo) || (PART[id]?.inside && !cutaway && !(s.explode > .02 && id !== 'water')) || (PART[id]?.near && cutaway),
    onSelect: id => {   // a part inside opens the cutaway, a part on the side it takes away closes it
      if (!id || !ui) return; quick = true;
      if (id === 'tub' && foldTo) ui.controls.road.set(false);
      if (PART[id]?.inside && !cutaway && !(exploded && id !== 'water')) ui.controls.cutaway.set(true); else if (PART[id]?.near && cutaway) ui.controls.cutaway.set(false);
      quick = false;
    },
    attach: s => { stage = s; setPlaceTo(startPlace); },
    bindUI: api => { ui = api; },
    redraw: () => { drawPlate(plateTex.image.getContext('2d'), 512, 280); plateTex.needsUpdate = true; drawGauge(gaugeTex.image.getContext('2d'), 256); gaugeTex.needsUpdate = true; },
  };
}
