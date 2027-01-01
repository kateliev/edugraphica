/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The scriptorium of the monastery at Karaach Teke, Varna (9th–10th c.) — procedural 3D model.
// Known: the plan (40 × 10 m, open rooms on both sides of a 5 m corridor, antechamber 8.70 × 5 m), the masonry, two
// storeys, vaults, the finds. Everything above the ruins (≤ 3 m) and the furniture is a reconstruction. Sources and
// the numbers used: documentation/varna-scriptorium-sources.md.
//
// Units: metres. Plan coordinates (x, z): x east from the outer face of the hall's west wall, z south from the outer
// face of its north wall. World: X = x − XC, Z = z − ZC; y = 0 is the floor of the writing hall.
// The look (materials, drawn palette, fading site, cut faces) is that of thermae/model/thermae.js.
import * as THREE from 'three';
import { mergeBufferGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, rnd, gridGeo, smooth } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise, addSurfacePattern, addCutCap } from '../../assets/js/explorer/surface.js';
import { DRAWING } from '../../assets/js/explorer/drawn.js';
import { toPlan, WALLS, PILASTERS, ROUNDS, BUILDINGS } from './monastery.js';
import { createBuildings, INSIDE, CHURCH_INSIDE, FOOT } from './buildings.js';

const XC = 5, ZC = 5.6;
const T = .7;                          // outer walls
const LEN = 25, DEP = 11.2;            // the hall, outside (inside 9.8 m: 2.4 + 5 + 2.4)
const Z1 = T + 2.4, Z2 = Z1 + 5;       // the corridor: z from…to
const PIER = .6, NB = 5, BAY = (LEN - 2 * T - (NB - 1) * PIER) / NB;   // five open rooms on each side
const bayX = i => T + i * (BAY + PIER), pierX = i => bayX(i + 1) - PIER / 2;   // west edge of room i; middle of pier i
const A = { x0: -15, z0: 1.2, z1: 7.6, div: -9.05 };   // the west wing: antechamber and the room behind it
const H = { found: -1.2, spring: 2.1, rise: 1.35, floor2: 4.1, eave: 7.4, annex: 5.8, slope: .45 };
const PAPER = '#e4dfd6';

// the ground: a terrace cut into the hill; the slope rises close behind the north wall
const groundAt = (x, z) => -.12 + 3.4 * smooth(-1.5, -12, z) + Math.max(0, -z - 12) * .3 - Math.max(0, z - 24) * .11 * smooth(24, 40, z);

const LINES = `
float egLine(float v, float step, float w) { float d = abs(fract(v / step + .5) - .5) * step, a = fwidth(v); return (1.0 - smoothstep(w * .5, w * .5 + a, d)) * (1.0 - smoothstep(.12, .4, a / step)); }`;
// Mixed masonry: 4 courses of squared limestone, then 3 courses of brick (sources: 4–5 and 3–4).
// inside: the rooms, up to height y, as plan boxes [y, x0, x1, z0, z1] or circles [y, x, z, radius]; finish: what their walls get (GLSL; default: plain plaster, a guess).
const F = v => v.toFixed(2);
const masonry = (inside = [], finish = 'return;') => `${LINES}
bool egIn(vec3 q, float x0, float x1, float z0, float z1) { return q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1; }
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  if (abs(n.y) > .5) return;
  vec3 q = p + n * .2 + vec3(${F(XC)}, 0., ${F(ZC)});
  if (q.y > -.05 && (${inside.map(([y, ...r]) => `q.y < ${F(y)} && ${r.length === 4 ? `egIn(q, ${r.map(F).join(', ')})` : `length(q.xz - vec2(${F(r[0])}, ${F(r[1])})) < ${F(r[2])}`}`).join(' || ') || 'false'})) { ${finish} }
  float v = p.y + 1.2, u = abs(n.x) > abs(n.z) ? p.z : p.x, f = mod(v, 1.32), a = fwidth(v);
  float brick = smoothstep(1.08 - a, 1.08 + a, f) * (1.0 - smoothstep(1.32 - a, 1.32, f)) * (1.0 - smoothstep(.5, 1.4, a / .24));
  float row = floor(v / .27);
  float joint = max(egLine(f, .27, .025), egLine(u + mod(row, 2.0) * .22 + egHash(vec3(row, 3., 1.)) * .25, .44, .025) * .8) * (1.0 - brick);
  joint = max(joint, egLine(f - 1.08, .08, .016) * brick);
  col = mix(col, vec3(.62, .30, .19), brick * .55);
  col *= 1.0 - .3 * joint;
}`;
// the church was painted inside: a red band at the foot, a pale field with frames, blue above (the scheme is a guess)
const PAINTED = `float h = q.y - .3, e = smoothstep(.03, .0, abs(h - 1.25)) + smoothstep(.03, .0, abs(h - 3.3));
    col = h < 1.25 ? vec3(.62, .27, .2) : h < 3.3 ? vec3(.86, .72, .45) : vec3(.36, .5, .62);
    col = mix(col, vec3(.93, .86, .7), min(e, 1.)); return;`;
const TILES = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  if (n.y < .5) return;
  vec2 d = length(n.xz) > .05 ? normalize(n.xz) : vec2(0., 1.); float u = dot(p.xz, vec2(d.y, -d.x)), v = dot(p.xz, d), rib = egLine(u, .42, .12);   // the rows run down the slope
  col *= 1.0 + .14 * rib - .34 * max(egLine(u - .08, .42, .03), egLine(u + .08, .42, .03)) - .22 * egLine(v, .5, .03) * (1.0 - rib);
}`;
const TILES_ROUND = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) { if (n.y < .15) return; col *= 1.0 - .3 * egLine(atan(n.z, n.x) / 6.28318 * 30., 1., .1) - .2 * egLine(p.y, .3, .03); }`;
const FLOOR_TILES = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) {   // small tiles of several colours; the pattern is a guess
  if (n.y < .5) return;
  vec2 c = floor(vec2(p.x + p.z, p.x - p.z) / .5); float k = mod(c.x + c.y, 2.), m = mod(c.x, 3.);
  vec3 t = k < .5 ? vec3(.92, .87, .76) : m < .5 ? vec3(.66, .32, .22) : m < 1.5 ? vec3(.38, .5, .36) : vec3(.83, .62, .3);
  col = mix(col, t, 1. - smoothstep(.1, .5, fwidth(p.x) / .5)) * (1. - .25 * max(egLine(p.x + p.z, .5, .03), egLine(p.x - p.z, .5, .03)));
}`;
const PLANKS = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) { if (n.y > .5) col *= 1.0 - .22 * egLine(p.z, .28, .02); }`;

export function createScriptorium({ registry, M, t }) {
  THREE.ColorManagement.legacyMode = false;   // colours below are sRGB values (see thermae.js)
  const root = new THREE.Group(), CUT = '#b39478';   // CUT: the colour of cut faces

  /* ============================== MATERIALS ============================== */
  const noisy = m => addSurfaceNoise(m, { mottle: .6, color: .05, rough: .06, wave: 0, peel: 0 });
  // two sets: the scriptorium is cut by the floors and the section ('sec'), the other buildings only by the floors ('low')
  const makeMats = cut => {
  const std = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .9, clipShadows: true, ...o }); m.userData = { cut }; return m; };
  const MAT = {
    wall: noisy(std('#e6d8bd')),                                         // soft white limestone; plaster inside
    vaultIn: std('#f2ebe0', { roughness: .95, side: THREE.DoubleSide }),
    vaultOut: noisy(std('#c98f70', { side: THREE.DoubleSide })),         // the back of the brick vaults
    floor: noisy(std('#d9cdb8')),
    stone: noisy(std('#d8cdb9')),
    tile: noisy(std('#b65f43', { roughness: .85 })),
    plank: noisy(std('#b08a5e')),
    wood: std('#8f6a45'), dark: std('#4a3626'),
    page: std('#f4ead0', { roughness: .8 }), text: std('#4b3a2d'), red: std('#b23a26'), blue: std('#3c6c94'), green: std('#5f8050'), ochre: std('#d09a3c'),
    leather: std('#7a3f2a'), clay: std('#bd7a55'), skin: std('#e9dcbc', { side: THREE.DoubleSide }), wax: std('#3c332c', { roughness: .5 }),
    iron: std('#5b5e63', { roughness: .45, metalness: .5 }), bronze: std('#a98243', { roughness: .4, metalness: .6 }),
  };
  MAT.tileRound = noisy(std('#b65f43', { roughness: .85, side: THREE.DoubleSide })); MAT.floorTiles = noisy(std('#d9cdb8', { roughness: .6 }));
  MAT.marble = noisy(std('#eeebe4', { roughness: .55 })); MAT.wallPainted = noisy(std('#e6d8bd')); MAT.water = std('#6f9db3', { roughness: .15 }); MAT.straw = std('#d8bb74');
  addSurfacePattern(MAT.tileRound, { key: 'scr-tile-round', glsl: TILES_ROUND }); addSurfacePattern(MAT.floorTiles, { key: 'scr-floor-tiles', glsl: FLOOR_TILES });
  if (cut === 'low') addSurfacePattern(MAT.wallPainted, { key: 'scr-painted', glsl: masonry(CHURCH_INSIDE, PAINTED) });
  addSurfacePattern(MAT.wall, { key: `scr-wall-${cut}`, glsl: masonry(cut === 'low' ? INSIDE : [[99, .6, LEN - .6, .6, DEP - .6], [99, A.x0 + .6, .1, A.z0 + .6, A.z1 - .6]]) }); addSurfacePattern(MAT.tile, { key: 'scr-tile', glsl: TILES }); addSurfacePattern(MAT.plank, { key: 'scr-plank', glsl: PLANKS });
  addCutCap(MAT.vaultIn, CUT); addCutCap(MAT.vaultOut, CUT);
  return MAT;
  };
  const MATS = { sec: makeMats('sec'), low: makeMats('low') };

  /* ============================== BUCKETS ==============================
     Every piece goes into (part, material, role); one merged mesh each. Roles are taken off from the top down:
     roof → upper (upper floor, its furniture) → vault → base. */
  const buckets = new Map();
  const prep = g => {
    const h = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
    if (!h.attributes.normal) h.computeVertexNormals();
    return h;
  };
  let frame = null;   // a turned building: everything made inside inFrame() is moved by this matrix
  const inFrame = (x, y, z, yaw, fn) => { frame = new THREE.Matrix4().makeTranslation(x - XC, y, z - ZC).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeTranslation(XC, 0, ZC)); fn(); frame = null; };
  const put = (part, mat, role, g) => { if (frame) g.applyMatrix4(frame); const k = `${part}|${mat}|${role}`; (buckets.get(k) || buckets.set(k, []).get(k)).push(prep(g)); };
  // box between two plan corners
  const box = (part, mat, role, x0, y0, z0, x1, y1, z1) => put(part, mat, role, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2 - XC, (y0 + y1) / 2, (z0 + z1) / 2 - ZC));
  // things made round their own origin, turned by yaw and put at plan (x, y, z)
  const at = (part, role, x, y, z, yaw = 0) => (mat, g) => put(part, mat, role, g.rotateY(yaw).translate(x - XC, y, z - ZC));
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);   // standing on y
  const C = (r0, r1, h, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y + h / 2, z);
  // prism: outline [u, y] in the plane across x (axis 'x': u = z) or across z (axis 'z': u = x), from a to b along the axis
  function prism(part, mat, role, axis, pts, a, b) {
    const s = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y))), g = new THREE.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false });
    if (axis === 'x') g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, a - XC, 0, 1, 0, 0, -1, 0, 0, -ZC, 0, 0, 0, 1)); else g.translate(-XC, 0, a - ZC);
    put(part, mat, role, g);
  }
  // in prism(axis 'x') u runs to −z (a right-handed turn), so z outlines go in negated
  const zs = pts => pts.map(([z, y]) => [-z, y]);

  function opening(u, w, y, h, arch, ry) {
    const p = new THREE.Path(), a = u - w / 2, b = u + w / 2;
    p.moveTo(a, y); p.lineTo(b, y); p.lineTo(b, y + h);
    if (arch) p.absellipse(u, y + h, w / 2, ry ?? w / 2, 0, Math.PI, false); else p.lineTo(a, y + h);
    p.lineTo(a, y); return p;
  }
  // straight wall on its centre line a→b; holes: [{ at, w, y, h, arch, ry }], at = plan x or z
  function W(ax, az, bx, bz, th, y1, holes = [], { y0 = H.found, part = 'walls', mat = 'wall', role = 'base' } = {}) {
    const L = Math.hypot(bx - ax, bz - az), alongX = Math.abs(bx - ax) > Math.abs(bz - az), s = new THREE.Shape();
    s.moveTo(0, y0); s.lineTo(L, y0); s.lineTo(L, y1); s.lineTo(0, y1); s.lineTo(0, y0);
    // each opening a few millimetres off the last one: edges exactly in line leave cracks between the wall's triangles,
    // which the drawn look shows as dark specks
    holes.forEach((o, i) => s.holes.push(opening(alongX ? (o.at - ax) * Math.sign(bx - ax) : (o.at - az) * Math.sign(bz - az), o.w, (o.y ?? 0) + (o.y ? i * .004 : 0), o.h + i * .003, o.arch, o.ry)));
    const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 20 });
    g.translate(0, 0, -th / 2).rotateY(Math.atan2(-(bz - az), bx - ax)).translate(ax - XC, 0, az - ZC);
    put(part, mat, role, toCreasedNormals(g, Math.PI / 6));
  }

  /* ============================== THE HALL ============================== */
  const bays = [...Array(NB)].map((_, i) => bayX(i) + BAY / 2), up = H.floor2;
  const win2 = bays.map(x => ({ at: x, w: .9, y: up + .9, h: 1.1, arch: true }));
  W(0, T / 2, LEN, T / 2, T, H.eave, win2);                                                                                  // north: the hill is behind it, no windows below
  W(0, DEP - T / 2, LEN, DEP - T / 2, T, H.eave, [...bays.map(x => ({ at: x, w: 1, y: 1, h: 1, arch: true })), ...win2]);      // south
  W(T / 2, T, T / 2, DEP - T, T, H.eave, [{ at: 5, w: 1.8, h: 2.1, arch: true }, { at: 2.6, w: 1, y: up, h: 1.5, arch: true }]);   // west: from the antechamber; above, from the stairs
  W(LEN - T / 2, T, LEN - T / 2, DEP - T, T, H.eave, [{ at: ZC, w: 1.8, h: 2.1, arch: true }, { at: 3.6, w: .9, y: up + .9, h: 1.1, arch: true }, { at: 7.6, w: .9, y: up + .9, h: 1.1, arch: true }]);
  box('hall', 'floor', 'base', T, H.found, Z1, LEN - T, 0, Z2);
  for (const [z0, z1] of [[T, Z1], [Z2, DEP - T]]) box('bays', 'floor', 'base', T, H.found, z0, LEN - T, 0, z1);
  for (const x of [0, LEN - T]) box('hall', 'floor', 'base', x, 0, x ? ZC - .9 : 4.1, x + T, .02, x ? ZC + .9 : 5.9);          // door sills
  box('hall', 'stone', 'base', LEN, -.6, ZC - 1.4, LEN + .6, -.02, ZC + 1.4);

  // piers, the arches in front of the rooms and the vault over each room
  for (let i = 0; i < NB - 1; i++) for (const [z0, z1] of [[T, Z1], [Z2, DEP - T]]) box('walls', 'wall', 'base', pierX(i) - PIER / 2, 0, z0, pierX(i) + PIER / 2, up - .3, z1);
  const arches = bays.map(x => ({ at: x, w: BAY - .02, h: H.spring, arch: true, ry: H.rise }));
  for (const z of [Z1 - .2, Z2 + .2]) W(T, z, LEN - T, z, .4, up - .3, arches, { y0: 0, part: 'vaults', role: 'vault' });
  for (const x of bays) for (const [z0, z1] of [[T, Z1 - .4], [Z2 + .4, DEP - T]]) for (const [k, mat, hint] of [[0, 'vaultIn', [0, -1, 0]], [.25, 'vaultOut', [0, 1, 0]]])
    put('vaults', mat, 'vault', gridGeo(1, 24, (u, v) => [x + (BAY / 2) * Math.cos(Math.PI * v) - XC, H.spring + (H.rise + k) * Math.sin(Math.PI * v), z0 + (z1 - z0) * u - ZC], hint));
  for (const [z0, z1] of [[T, Z1 - .4], [Z2 + .4, DEP - T]]) for (let i = 0; i <= NB; i++) {   // the filling between two vaults
    const l = i ? bayX(i) - PIER : T, r = i < NB ? bayX(i) : LEN - T;
    if (i && i < NB) box('vaults', 'vaultOut', 'vault', l, H.spring, z0, r, up - .3, z1);
  }

  // upper floor: beams over the corridor, planks, posts that carry the roof
  for (let x = T + .5; x < LEN - T; x += 1.18) box('upper', 'wood', 'upper', x, up - .3, Z1 - .3, x + .22, up - .06, Z2 + .3);
  box('upper', 'plank', 'upper', T, up - .06, T, LEN - T, up, DEP - T);
  for (let i = 0; i < NB - 1; i++) for (const z of [Z1 - .1, Z2 + .1]) box('upper', 'wood', 'upper', pierX(i) - .12, up, z - .12, pierX(i) + .12, H.eave, z + .12);

  // roof: tiles on trusses over the piers
  const gableRoof = (x0, x1, zc, half, yw, over) => {   // zc: the ridge, half: from the ridge to the wall face, yw: top of the wall
    const e = half + over, yE = yw + .12 - over * H.slope, yR = yw + .12 + half * H.slope, th = .18;
    for (const s of [-1, 1]) prism('roof', 'tile', 'roof', 'x', zs([[zc, yR], [zc + s * e, yE], [zc + s * e, yE + th], [zc, yR + th]]), x0, x1);
    prism('roof', 'tile', 'roof', 'x', zs([[zc - .2, yR + .06], [zc + .2, yR + .06], [zc + .1, yR + .3], [zc - .1, yR + .3]]), x0, x1);   // ridge tiles
    return yR;
  };
  const ridge = gableRoof(-.35, LEN + .35, ZC, DEP / 2, H.eave, .6);
  for (const x of [0, LEN - T]) prism('walls', 'wall', 'roof', 'x', zs([[0, H.eave], [DEP, H.eave], [ZC, ridge]]), x, x + T);
  for (let i = 0; i < NB - 1; i++) {
    const x = pierX(i) - .1, w = .2;
    box('roof', 'wood', 'roof', x, H.eave - .25, .2, x + w, H.eave, DEP - .2);
    box('roof', 'wood', 'roof', x, H.eave, ZC - .1, x + w, ridge - .1, ZC + .1);
    for (const s of [-1, 1]) prism('roof', 'wood', 'roof', 'x', zs([[ZC, ridge - .22], [ZC + s * 5.2, H.eave - .02], [ZC + s * 5.2, H.eave + .16], [ZC, ridge - .03]]), x, x + w);
  }

  /* ============================== THE WEST WING ============================== */
  const az0 = A.z0 + T / 2, az1 = A.z1 - T / 2, azc = (A.z0 + A.z1) / 2;
  W(A.x0, az0, 0, az0, T, H.annex, [{ at: -6.5, w: .8, y: 3.6, h: .8, arch: true }, { at: -12, w: .8, y: 3.6, h: .8, arch: true }]);
  W(A.x0, az1, 0, az1, T, H.annex, [...[-12, -4.6, -2.3].map(x => ({ at: x, w: .9, y: 1.1, h: 1.1, arch: true })), { at: -6.9, w: 1.3, y: 0, h: 2, arch: true }]);   // a door on the south (reported: a south-western entrance by the stairs)
  W(A.x0 + T / 2, A.z0 + T, A.x0 + T / 2, A.z1 - T, T, H.annex);
  W(A.div, A.z0 + T, A.div, A.z1 - T, T, H.annex, [{ at: 4.9, w: 1.4, h: 2, arch: true }]);   // the western entrance, 1.40 m
  box('antechamber', 'floor', 'base', A.div, H.found, A.z0 + T, 0, 0, A.z1 - T);
  box('westRoom', 'floor', 'base', A.x0 + T, H.found, A.z0 + T, A.div, 0, A.z1 - T);
  const r2 = gableRoof(A.x0 - .35, 0, azc, (A.z1 - A.z0) / 2, H.annex, .5);
  prism('walls', 'wall', 'roof', 'x', zs([[A.z0, H.annex], [A.z1, H.annex], [azc, r2]]), A.x0, A.x0 + T);
  // wooden stairs to the upper floor (a guess)
  {
    const n = 21, x0 = -6.3, x1 = -1.1, z0 = 2.05, z1 = 3.05, dx = (x1 - x0) / n, dy = up / n;
    for (let i = 1; i <= n; i++) box('antechamber', 'wood', 'base', x0 + (i - 1) * dx, i * dy - .05, z0 + .05, x0 + i * dx + .04, i * dy, z1 - .05);
    for (const z of [z0, z1 - .07]) prism('antechamber', 'wood', 'base', 'z', [[x0 - .1, 0], [x0 + .25, 0], [x1, up - .32], [x1, up + .02], [x1 - .1, up + .02]], z, z + .07);
    box('antechamber', 'wood', 'base', x1, up - .1, z0, 0, up, z1);
    for (const z of [z0, z1 - .12]) box('antechamber', 'wood', 'base', x1, 0, z, x1 + .12, up - .1, z + .12);
    for (const x of [x1, -.1]) box('antechamber', 'wood', 'base', x, up, z1 - .08, x + .08, up + .9, z1);
    box('antechamber', 'wood', 'base', x1, up + .84, z1 - .08, -.02, up + .92, z1);
  }

  /* ============================== FURNITURE AND TOOLS (a reconstruction) ============================== */
  const lines = (on, w, h, x, y, z, tilt, n = 8, red = 0) => {   // lines of writing on a sheet lying at (x, y, z), tilted towards the reader
    for (let i = 0; i < n; i++) on(i < red ? 'red' : 'text', new THREE.BoxGeometry(w * (i === n - 1 ? .55 : 1), .002, h / n * .38).translate(i === n - 1 ? -w * .22 : 0, 0, (i + .5) / n * h - h / 2).rotateX(tilt).translate(x, y, z));
  };
  function openBook(on, x, y, z, k = 1, tilt = 0) {
    const p = (m, g) => on(m, g.rotateX(tilt).translate(x, y, z));
    p('leather', B(.5 * k, .015, .34 * k));
    for (const s of [-1, 1]) { p('page', B(.235 * k, .035 * k, .31 * k, s * .12 * k, .015)); lines((m, g) => p(m, g.translate(s * .12 * k, .017 + .035 * k, 0)), .17 * k, .25 * k, 0, 0, 0, 0, 9, s < 0 ? 1 : 0); }
  }
  function closedBook(on, x, y, z, w, d, h, mat = 'leather') {
    on(mat, B(w, .012, d, x, y, z)); on('page', B(w - .02, h - .024, d - .02, x, y + .012, z)); on(mat, B(w, .012, d, x, y + h - .012, z)); on(mat, B(.012, h, d, x - w / 2, y, z));
    for (const k of [-.25, .25]) { on('bronze', B(.012, h + .006, .022, x + w / 2, y - .003, z + d * k)); on('bronze', B(.05, .004, .022, x + w / 2 - .02, y + h, z + d * k)); }   // clasps
  }
  const inkpot = (on, x, y, z, mat = 'clay', ink = 'wax') => { on(mat, C(.035, .045, .06, x, y, z)); on(ink, C(.026, .026, .004, x, y + .059, z)); };
  const pen = (on, x, y, z, yaw) => on('ochre', new THREE.CylinderGeometry(.005, .003, .2, 6).rotateZ(Math.PI / 2).rotateY(yaw).translate(x, y, z));
  function table(part, x, z, yaw, w, d = .75) {
    const on = at(part, 'base', x, 0, z, yaw);
    on('wood', B(w, .05, d, 0, .7)); for (const a of [-1, 1]) { for (const b of [-1, 1]) on('wood', B(.08, .7, .08, a * (w / 2 - .1), 0, b * (d / 2 - .1))); on('wood', B(.05, .06, d - .2, a * (w / 2 - .1), .15)); }
    return on;
  }
  const stool = (on, x, z) => { on('wood', B(.42, .04, .34, x, .42, z)); for (const a of [-1, 1]) for (const b of [-1, 1]) on('wood', B(.045, .42, .045, x + a * .16, 0, z + b * .12)); };

  // writing tables against the piers, two scribes at each: +z of the table's own frame is the scribe's side
  const DESKS = []; for (let i = 0; i < NB - 1; i++) for (const s of [-1, 1]) DESKS.push([pierX(i), s < 0 ? Z1 + .42 : Z2 - .42, s < 0 ? 0 : Math.PI]);
  const seats = [];
  DESKS.forEach(([x, z, yaw], n) => {
    const on = table('tables', x, z, yaw, 2.5), c = Math.cos(yaw);
    for (const s of [-1, 1]) {
      const X = s * .62, tilt = .32;
      on('wood', new THREE.BoxGeometry(.62, .02, .46).rotateX(tilt).translate(X, .85, .05));                       // sloping board
      on('wood', B(.58, .17, .03, X, .75, -.14)); on('wood', B(.58, .03, .03, X, .75, .24));
      on('page', new THREE.BoxGeometry(.3, .004, .36).rotateX(tilt).translate(X, .866, .05)); lines(on, .22, .27, X, .87, .05, tilt, 9, n % 3 === 0 ? 1 : 0);
      inkpot(on, X + .4, .75, .1); inkpot(on, X + .4, .75, -.02, 'clay', 'red'); pen(on, X + .36, .76, .22, .4 * s);
      stool(on, X, .78); seats.push([x + X * c, z + .8 * c, yaw, n * 2 + (s > 0)]);
    }
    openBook(on, 0, .75, -.1, .8);   // the book they copy from, between them
  });

  // rooms: [side, number] → the plan spot of the room's middle; the back wall is towards −z of the room's own frame
  const room = (s, i) => [bays[i], s < 0 ? T + 1.2 : DEP - T - 1.2, s < 0 ? 0 : Math.PI];
  const inRoom = (part, s, i, role = 'base') => { const [x, z, yaw] = room(s, i); return at(part, role, x, 0, z, yaw); };
  // book cupboards
  function shelves(on, w, y0 = 0) {
    for (const x of [-w / 2, 0, w / 2]) on('wood', B(.05, 1.9, .4, x, y0, -.98)); on('wood', B(w, 1.9, .03, 0, y0, -1.17));
    for (let k = 0; k < 5; k++) {
      on('wood', B(w, .04, .4, 0, y0 + .05 + k * .46, -.98));
      if (k === 4) break;
      for (const s of [-1, 1]) for (let x = .2; x < w / 2 - .3; x += .42 + rnd() * .1) {   // books lay flat on the shelf
        let y = y0 + .09 + k * .46; for (let b = 0, n = Math.floor(rnd() * 4); b < n; b++) { const h = .06 + rnd() * .04; closedBook(on, s * x + s * .06, y, -.98, .26 + rnd() * .05, .33, h, ['leather', 'dark', 'red', 'green'][Math.floor(rnd() * 3.4)]); y += h + .008; }
      }
    }
  }
  for (const i of [0, 4]) shelves(inRoom('books', -1, i), 3.4);
  for (const i of [1, 3]) { const [x] = room(-1, i); shelves(at('upper', 'upper', x + .05 + BAY / 2, 0, T + 1.2), 2.4, up); }
  for (const i of [1, 3]) { const on = at('upper', 'upper', bays[i], up, ZC); on('wood', B(2.6, .05, .9, 0, .7)); for (const a of [-1, 1]) for (const b of [-1, 1]) { on('wood', B(.08, .7, .08, a * 1.2, 0, b * .35)); } openBook(on, -.6, .75, 0); openBook(on, .6, .75, 0); for (const b of [-1, 1]) { on('wood', B(2.4, .05, .3, 0, .42, b * .8)); for (const a of [-1, 1]) on('wood', B(.06, .42, .25, a * 1.05, 0, b * .8)); } }

  // parchment: skins stretched on frames, rolled and cut sheets
  for (const [s, i] of [[-1, 1], [1, 2]]) {
    const on = inRoom('parchment', s, i);
    for (const x of [-.95, .95]) {
      const lean = (m, g) => on(m, g.rotateX(-.14).translate(x, 0, -.72));
      for (const a of [-1, 1]) { lean('wood', B(.06, 1.75, .06, a * .68, 0)); lean('wood', B(1.42, .06, .06, 0, a < 0 ? .25 : 1.6)); }
      const P = [], R = 26; for (let k = 0; k < R; k++) { const a = k / R * Math.PI * 2, r = .5 + .07 * Math.cos(4 * a) + .03 * Math.sin(3 * a); P.push(new THREE.Vector2(r * Math.cos(a) * .95, .95 + r * Math.sin(a) * 1.08)); }
      lean('skin', new THREE.ExtrudeGeometry(new THREE.Shape(P), { depth: .006, bevelEnabled: false }));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r = .55, q = Math.max(Math.abs(Math.cos(a)) / .66, Math.abs(Math.sin(a)) / .66), A1 = new V3(r * Math.cos(a) * .95, .95 + r * Math.sin(a) * 1.05, 0), B1 = new V3(Math.cos(a) / q, .95 + Math.sin(a) / q, 0), d = B1.clone().sub(A1);
        lean('dark', new THREE.CylinderGeometry(.006, .006, d.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())).translate((A1.x + B1.x) / 2, (A1.y + B1.y) / 2, 0)); }
    }
    on('wood', B(1.1, .05, .5, 0, .55, .55)); for (const a of [-1, 1]) on('wood', B(.05, .55, .4, a * .48, 0, .55));
    for (let k = 0; k < 7; k++) on('page', B(.36, .008, .3, -.25 + (k % 3) * .008, .6 + k * .009, .55));
    for (let k = 0; k < 3; k++) on('skin', new THREE.CylinderGeometry(.045, .045, .42, 12).rotateX(Math.PI / 2).translate(.15 + k * .1, .645, .55));
    on('iron', new THREE.TorusGeometry(.1, .012, 6, 16, Math.PI).rotateX(-Math.PI / 2).translate(.43, .62, .5)); on('wood', B(.03, .03, .12, .43, .605, .45));   // crescent knife
  }

  // wax tablets and styluses: a school table in the south-west room of the hall (long bench, tablets)
  {
    const [x, z] = room(1, 1), on = table('styli', x, z + .1, Math.PI, 2.6, .7);
    for (let k = 0; k < 4; k++) {
      const X = -.95 + k * .62;
      for (const s of [-1, 1]) { on('wood', B(.16, .018, .26, X + s * .085, .75, .02)); on('wax', B(.13, .003, .22, X + s * .085, .768, .02)); }
      for (let r = 0; r < 4; r++) on('ochre', B(.09 - (r === 3) * .04, .001, .008, X - .085 - (r === 3) * .02, .771, -.05 + r * .045));
      on('iron', new THREE.CylinderGeometry(.006, .002, .16, 6).rotateZ(Math.PI / 2).rotateY(.5).translate(X + .1, .778, .2)); on('iron', B(.024, .004, .02, X + .1 - .075, .776, .24));   // point at one end, a flat end to rub out
    }
    on('wood', B(2.4, .05, .3, 0, .42, .68)); for (const a of [-1, 1]) on('wood', B(.06, .42, .26, a * 1.05, 0, .68));
  }

  // inks and colours: a table with pots, a grinding slab, mussel shells of paint
  {
    const [x, z] = room(1, 3), on = table('inks', x, z + .1, Math.PI, 2.4, .7), K = ['wax', 'red', 'blue', 'green', 'ochre'];
    K.forEach((m, i) => { on('clay', C(.075, .055, .09, -1 + i * .2, .75, -.18)); on(m, C(.062, .062, .004, -1 + i * .2, .838, -.18)); });
    on('stone', B(.42, .04, .32, .25, .75, .02)); on('red', C(.1, .11, .006, .22, .79, .03)); on('stone', C(.035, .055, .1, .3, .795, .04));
    K.slice(1).forEach((m, i) => { on('page', C(.045, .02, .018, .62 + (i % 2) * .14, .75, -.12 + Math.floor(i / 2) * .16)); on(m, C(.036, .03, .004, .62 + (i % 2) * .14, .768, -.12 + Math.floor(i / 2) * .16)); });
    openBook(on, -.55, .75, .12, .8); stool(on, -.4, .72);
    for (const [X, r] of [[-1.5, .2], [1.55, .24]]) on('clay', new THREE.LatheGeometry([[0, 0], [.6, 0], [.95, .5], [1, .9], [.7, 1.5], [.45, 1.75], [.52, 1.9]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 18).translate(X, 0, -.7));
  }

  // binding: a sewing frame, boards, finished books with bronze clasps
  {
    const [x, z] = room(-1, 3), on = table('binding', x, z, 0, 2.6, .8);
    on('wood', B(.6, .03, .4, -.75, .75, 0)); for (const s of [-1, 1]) on('wood', B(.03, .5, .03, -.75 + s * .27, .78, -.15)); on('wood', B(.6, .03, .03, -.75, 1.24, -.15));
    for (const k of [-.1, 0, .1]) on('page', C(.004, .004, .46, -.75 + k, .78, -.15, 6)); for (let k = 0; k < 6; k++) on('page', B(.3, .014, .24, -.75, .78 + k * .016, -.02));
    closedBook(on, 0, .75, .02, .34, .44, .11); closedBook(on, .5, .75, .05, .27, .35, .09, 'dark');
    for (let k = 0; k < 4; k++) on('wood', B(.3, .012, .4, 1, .75 + k * .014, -.1));
    for (let k = 0; k < 6; k++) { on('bronze', B(.05, .006, .02, .9 + (k % 3) * .09, .75, .2 + (k > 2) * .06)); on('bronze', C(.012, .012, .007, .925 + (k % 3) * .09, .75, .2 + (k > 2) * .06, 10)); }
    on('leather', new THREE.CylinderGeometry(.07, .07, .6, 14).rotateZ(Math.PI / 2).translate(0, .07, -.75)); stool(on, 0, .75);
  }

  // low stone benches along the back walls (some were found; which rooms had them is a guess), and in the west room
  for (const [s, i] of [[-1, 2], [1, 0], [1, 4]]) { const on = inRoom('benches', s, i); on('stone', B(BAY, .45, .42, 0, 0, -.99)); for (const a of [-1, 1]) on('stone', B(.4, .45, 1.1, a * (BAY / 2 - .2), 0, -.25)); }
  box('benches', 'stone', 'base', A.x0 + T, 0, A.z0 + T, A.div - T / 2, .45, A.z0 + T + .42); box('benches', 'stone', 'base', A.x0 + T, 0, A.z0 + T, A.x0 + T + .42, .45, A.z1 - T);
  {   // storage: jars and chests in the west room
    const on = at('westRoom', 'base', -11.5, 0, 5.9);
    for (const X of [-1.9, .9]) { on('wood', B(1.1, .5, .55, X, 0, .55)); on('dark', B(1.14, .06, .59, X, .5, .55)); for (const a of [-.35, .35]) on('iron', B(.05, .575, .6, X + a, 0, .55)); }
    closedBook(on, .9, .56, .55, .3, .38, .1);
    for (const [X, Z, r] of [[-.6, .55, .25], [-.05, .6, .2]]) on('clay', new THREE.LatheGeometry([[0, 0], [.6, 0], [.95, .5], [1, .9], [.7, 1.5], [.45, 1.75], [.52, 1.9]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 18).translate(X, 0, Z));
  }

  /* ============================== MESHES, PARTS ============================== */
  const layers = { roof: [], upper: [], vault: [], base: [] }, groups = new Map(), solids = {};
  const OPEN = ['vaultIn', 'vaultOut', 'clay', 'text'];   // not closed solids (or too small): no cut faces
  const otherOutlines = createBuildings({ XC, ZC, put, box, at, B, C, prism, zs, W, inFrame, closedBook, openBook, stool, groundAt });
  const solidsOut = {};   // the closed solids of the other buildings: cut by the floors only
  for (const [k, geos] of buckets) {
    const [part, mat, role] = k.split('|'), gk = `${part}|${role}`, out = BUILDINGS.includes(part);
    if (!groups.has(gk)) groups.set(gk, new THREE.Group());
    groups.get(gk).add(new THREE.Mesh(mergeBufferGeometries(geos), MATS[out ? 'low' : 'sec'][mat]));
    if (!OPEN.includes(mat)) ((out ? solidsOut : solids)[role] ||= []).push(...geos);
  }
  for (const [gk, g] of groups) { const [part, role] = gk.split('|'); registry.add(root, part, g, { shadow: true }); layers[role].push(g); }

  // the other buildings: low walls on the plan lines, for "What is left"
  const ruinParts = [], lowWalls = h => id => {
    const geos = [], low = (g, x, z) => geos.push(prep(g.translate(x - XC, groundAt(x, z) + h / 2 - .1, z - ZC)));
    for (const [th, pts] of WALLS[id]) for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = toPlan(pts[i]), [bx, bz] = toPlan(pts[i + 1]), L = Math.hypot(bx - ax, bz - az);
      low(new THREE.BoxGeometry(L + th * .98, h + .2, th).rotateY(Math.atan2(az - bz, bx - ax)), (ax + bx) / 2, (az + bz) / 2);
    }
    for (const p of PILASTERS[id] || []) { const [x, z] = toPlan(p); low(new THREE.BoxGeometry(.6, h + .18, .7), x, z); }
    const K = 1.055 / 18.8, turn = Math.atan2(.160, .987);
    for (const [c, r, a0, a1] of ROUNDS[id] || []) {
      const [cx, cz] = toPlan(c), R = r * K, s = new THREE.Shape(), A0 = a0 * Math.PI / 180 - turn, A1 = a1 * Math.PI / 180 - turn;
      if (a1 - a0 === 360) { s.absarc(0, 0, R + .45, 0, Math.PI * 2); s.holes.push(new THREE.Path().absarc(0, 0, R - .45, 0, Math.PI * 2, true)); }
      else { s.absarc(0, 0, R + .45, A0, A1, false); s.absarc(0, 0, R - .45, A1, A0, true); }
      const g = new THREE.ExtrudeGeometry(s, { depth: h + .16, bevelEnabled: false, curveSegments: 32 }).rotateX(Math.PI / 2).translate(0, (h + .16) / 2, 0);   // shape y → world +z
      low(toCreasedNormals(g, Math.PI / 6), cx, cz);
    }
    return geos;
  };
  {
    const m = noisy(new THREE.MeshStandardMaterial({ color: '#ddd0b4', roughness: .92 })), earth = noisy(new THREE.MeshStandardMaterial({ color: '#b9b184', roughness: 1 }));
    for (const id of BUILDINGS) { const g = new THREE.Group(); g.add(new THREE.Mesh(mergeBufferGeometries(lowWalls(.55)(id)), m)); 
      const f = FOOT[id]; if (f) g.add(new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0 - .04, 1.5, f.z1 - f.z0 - .04).translate((f.x0 + f.x1) / 2 - XC, -.68, (f.z0 + f.z1) / 2 - ZC), earth));
      registry.add(root, id, g, { shadow: true }); ruinParts.push(g);
    }
  }

  /* ============================== WHAT IS LEFT: the ruins, and the building over them as an outline ==============================
     Heights are estimates: the reports say "up to about 3 m"; photos of the site (Wikimedia Commons, 2019) show low walls
     at the front, higher ones against the hill and cross walls that step down between them. */
  const outline = new THREE.Group();
  {
    const keep = (part, ...meshes) => { const g = new THREE.Group(); g.add(...meshes); registry.add(root, part, g, { shadow: true }); ruinParts.push(g); };
    const wall = addSurfacePattern(noisy(new THREE.MeshStandardMaterial({ color: '#e0d2b6', roughness: .95 })), { key: 'scr-ruin', glsl: masonry() });
    const earth = noisy(new THREE.MeshStandardMaterial({ color: '#b9b184', roughness: 1 })), geos = [], ROW = .27, mix = (a, b, k) => a + (b - a) * k;
    // a wall from a to b, h0 → h1 high; the top is broken, in whole rows of stone
    const R = (ax, az, bx, bz, h0, h1, th = T) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / .75)), pts = [[0, H.found], [L, H.found]];
      for (let i = n; i > 0; i--) { const y = Math.max(1, Math.round(mix(h0, h1, (i - .5) / n) / ROW + (rnd() - .5) * 1.5)) * ROW; pts.push([L * i / n, y], [L * (i - 1) / n, y]); }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y))), { depth: th, bevelEnabled: false });
      geos.push(prep(g.translate(0, 0, -th / 2).rotateY(Math.atan2(az - bz, bx - ax)).translate(ax - XC, 0, az - ZC)));
    };
    const h = T / 2, n0 = 2.7, n1 = 1.6, back = x => mix(n0, n1, x / LEN);
    R(0, h, LEN, h, n0, n1); R(0, DEP - h, LEN, DEP - h, .9, .7);                                                   // hall: north, south
    R(h, T, h, 4.1, n0 - .4, 1.2); R(h, 5.9, h, DEP - T, 1, .8); R(LEN - h, T, LEN - h, 4.7, n1, .9); R(LEN - h, 6.5, LEN - h, DEP - T, .8, .6);   // its ends, with the doors
    for (let i = 0; i < NB - 1; i++) { const x = pierX(i); R(x, T, x, Z1, back(x) - .3, .8, PIER); R(x, Z2, x, DEP - T, .7, .8, PIER); }
    R(A.x0, az0, 0, az0, 1.1, 1.7); R(A.x0, az1, 0, az1, .6, .9); R(A.x0 + h, A.z0 + T, A.x0 + h, A.z1 - T, 1, .7);          // the west wing
    R(A.div, A.z0 + T, A.div, 4.2, 1.1, .8); R(A.div, 5.6, A.div, A.z1 - T, .7, .7);
    for (let i = 0; i < 46; i++) {   // fallen blocks
      const x = rnd() * (LEN - 2) + 1, z = i % 3 ? Z1 * rnd() * .8 + T + .3 : DEP + .3 + rnd() * 1.6, k = .22 + rnd() * .2;
      geos.push(prep(new THREE.BoxGeometry(k * 1.5, k, k).rotateZ(rnd() * .5 - .25).rotateY(rnd() * 3).translate(x - XC, (z > DEP ? groundAt(x, z) : .05) + k * .3, z - ZC)));
    }
    keep('walls', new THREE.Mesh(mergeBufferGeometries(geos), wall));
    const ground = (x0, z0, x1, z1) => new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .05 - H.found, z1 - z0).translate((x0 + x1) / 2 - XC, (.05 + H.found) / 2, (z0 + z1) / 2 - ZC), earth);
    keep('hall', ground(.1, Z1, LEN - .1, Z2)); keep('bays', ground(.1, .1, LEN - .1, Z1), ground(.1, Z2, LEN - .1, DEP - .1));
    keep('antechamber', ground(A.div, A.z0 + .1, .1, A.z1 - .1)); keep('westRoom', ground(A.x0 + .1, A.z0 + .1, A.div, A.z1 - .1));
    // the outline: the edges of the reconstructed building
    const seg = [], line = (...P) => { for (let i = 0; i < P.length - 1; i++) for (const [x, y, z] of [P[i], P[i + 1]]) seg.push(x - XC, y, z - ZC); };
    const shell = (x0, x1, z0, z1, eave, top) => {
      const zc = (z0 + z1) / 2;
      for (const x of [x0, x1]) line([x, 0, z0], [x, eave, z0], [x, top, zc], [x, eave, z1], [x, 0, z1]);
      for (const [y, z] of [[eave, z0], [eave, z1], [top, zc]]) line([x0, y, z], [x1, y, z]);
    };
    shell(0, LEN, 0, DEP, H.eave, ridge); shell(A.x0, 0, A.z0, A.z1, H.annex, r2);
    line([0, up, 0], [LEN, up, 0], [LEN, up, DEP], [0, up, DEP], [0, up, 0]);   // the upper floor
    const arc = (x, y, w, h) => line([x - w / 2, y + h, DEP], [x - w / 2, y, DEP], [x + w / 2, y, DEP], ...[...Array(9)].map((_, i) => [x + w / 2 * Math.cos(Math.PI * i / 8), y + h + w / 2 * Math.sin(Math.PI * i / 8), DEP]));
    for (const x of bays) { arc(x, 1, 1, 1); arc(x, up + .9, .9, 1.1); }
    for (const P of otherOutlines) line(...P);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    outline.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#8a4a30', transparent: true, opacity: .85, depthWrite: false })));
    root.add(outline);
  }

  /* ============================== CUT FACES (stencil caps, explained in thermae.js) ============================== */
  // cuts: [section along the corridor (keeps the half away from the camera), floor cut (keeps y ≤ constant)]; 1e5 = keep everything
  const cutPlanes = [new THREE.Plane(new V3(0, 0, -1), 1e5), new THREE.Plane(new V3(0, -1, 0), 1e5)];
  const merged = o => Object.fromEntries(Object.entries(o).map(([r, l]) => [r, mergeBufferGeometries(l)])), roleGeo = merged(solids), outGeo = merged(solidsOut);
  const caps = cutPlanes.map((plane, i) => {
    const g = new THREE.Group(); g.visible = false; root.add(g);
    const pass = (side, op) => new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op, clippingPlanes: [plane] });
    const back = pass(THREE.BackSide, THREE.IncrementWrapStencilOp), front = pass(THREE.FrontSide, THREE.DecrementWrapStencilOp), sets = {};
    for (const role in roleGeo) {
      const set = sets[role] = new THREE.Group();
      for (const geo of [roleGeo[role], i && outGeo[role]]) if (geo) for (const m of [back, front]) { const o = new THREE.Mesh(geo, m); o.renderOrder = 1 + i; set.add(o); }
      g.add(set);
    }
    const capMat = addSurfaceNoise(new THREE.MeshStandardMaterial({ color: CUT, roughness: .95, side: THREE.DoubleSide, clippingPlanes: [cutPlanes[1 - i]],
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }), { mottle: .6, color: .07, rough: .05, wave: 0, peel: 0 });
    const face = new THREE.Mesh(i ? new THREE.PlaneGeometry(130, 90).rotateX(-Math.PI / 2).translate(25, 0, 10) : new THREE.PlaneGeometry(90, 40), capMat);
    face.renderOrder = 1.1 + i; face.receiveShadow = true; face.onAfterRender = r => r.clearStencil();
    g.add(face);
    return { g, sets, face, plane };
  });
  const LEVELS = ['whole', 'upper', 'vaults', 'writing'];   // from the top down
  const CUT_Y = [1e5, 1e5, up - .32, 1.72];
  const SHOWS = { roof: 0, upper: 1, vault: 2, base: 3 };    // the last level that still has this layer
  let level = 0, ruins = false;
  function updateLayers() {
    for (const r in layers) for (const g of layers[r]) g.visible = !ruins && level <= SHOWS[r];
    for (const g of [...ruinParts, outline]) g.visible = ruins;
    caps.forEach(({ g, sets, face, plane }, i) => {
      g.visible = !ruins && plane.constant < 1e4;
      for (const r in sets) sets[r].visible = level <= SHOWS[r];
      if (i) face.position.y = plane.constant;
    });
  }

  /* ============================== PEOPLE: monks and pupils (1.70 m) ============================== */
  const people = new THREE.Group(), upstairs = new THREE.Group(), outdoors = new THREE.Group(), visitors = new THREE.Group(); root.add(people, visitors); people.add(upstairs, outdoors);
  {
    const COLS = ['#4b4039', '#6b5846', '#8a7a62', '#54718a', '#a5573c', '#3f4652'], lists = [0, 1, 2, 3].map(() => ({ skin: [], hair: [], cloth: COLS.map(() => []) }));
    const figure = (k, x, y, z, yaw, c, seated) => {
      const L = lists[k], add = (list, g) => list.push(prep(g.rotateY(yaw).translate(x - XC, y, z - ZC))), robe = L.cloth[c % COLS.length], d = seated ? -.42 : 0;   // faces −z
      if (seated) { add(robe, B(.34, .17, .42, 0, .44, -.24)); add(robe, B(.36, .46, .16, 0, .02, -.37)); }
      else if (k === 3) for (const s of [-1, 1]) add(L.cloth[5], C(.095, .075, .86, s * .1, .02, 0)); else add(robe, C(.19, .28, .85, 0, .03, 0));   // visitors of today wear trousers
      const lean = g => seated ? g.translate(0, -.5, 0).rotateX(-.18).translate(0, .5, 0) : g;
      add(robe, lean(C(.17, .2, .55, 0, .86 + d * .9, 0))); add(robe, lean(C(.07, .17, .1, 0, 1.38 + d * .9, 0)));
      add(L.skin, lean(new THREE.SphereGeometry(.105, 14, 10).translate(0, 1.6 + d * .9, 0))); add(L.hair, lean(new THREE.SphereGeometry(.113, 14, 8, 0, 6.3, 0, 1.5).rotateX(.35).translate(0, 1.61 + d * .9, .008)));
      for (const s of [-1, 1]) {
        // shoulder, elbow, hand: on the board, or folded in front
        const [a, e, h] = (seated ? [[.17, .93, -.05], [.25, .76, -.26], [.13, .87, -.52]] : [[.16, 1.35, 0], [.23, 1.06, -.05], [.05, 1.02, -.25]]).map(([u, v, w]) => new V3(s * u, v, w));
        for (const q of [a, e]) add(robe, new THREE.SphereGeometry(q === a ? .06 : .052, 8, 6).translate(q.x, q.y, q.z));
        for (const [p, q, r, l] of [[a, e, .055, robe], [e, h, .045, robe]]) { const v = q.clone().sub(p); add(l, new THREE.CylinderGeometry(r, r, v.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), v.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)); }
        add(L.skin, new THREE.SphereGeometry(.045, 8, 6).translate(h.x, h.y, h.z));
      }
    };
    for (const [x, z, yaw, n] of seats) if (n % 16 !== 3 && n % 16 !== 9 && n !== 14) figure(0, x, 0, z, yaw, n, true);
    for (const [x, z, yaw, c] of [[21.5, 5.2, 1.3, 0], [8.5, 5.9, -1.4, 1], [-4, 5.4, 2, 2], [bays[1] - 1.75, 2.3, -Math.PI / 2, 1], [bays[3] - 1.72, 2.1, -Math.PI / 2, 0], [bays[2] + .9, 8.9, Math.PI, 2]]) figure(0, x, 0, z, yaw, c);
    for (const X of [-.8, 0, .8]) figure(0, bays[1] + X, 0, DEP - T - 1.2 + .1 - .68, Math.PI, 2, true);   // pupils at the wax tablets
    figure(1, 7.4, up, 4.1, -2.6, 0); figure(1, 17, up, 7.3, .4, 1);
    for (const [x, z, yaw, c] of [[28.4, 12.4, 1.2, 0], [29.5, 12.9, 1.8, 1], [52, 9.4, 2.6, 2], [50.9, 9.8, -2, 0], [11.4, 31.6, .6, 2], [2, 21, .5, 0], [-2, 14.5, -1, 1]]) figure(2, x, groundAt(x, z), z, yaw, c);
    for (const [x, z, yaw, c] of [[10.5, 5.4, -.5, 3], [11.4, 5.9, .3, 4], [-4.6, 4.8, -2.2, 4]]) figure(3, x, .05, z, yaw, c);
    const planes = [cutPlanes[0], new THREE.Plane(new V3(0, -1, 0), 1e5)];   // people are never cut through the waist
    lists.forEach((L, k) => { const to = [people, upstairs, outdoors, visitors][k]; for (const [l, c] of [[L.skin, '#c4946f'], [L.hair, '#4a3a2c'], ...L.cloth.map((l, i) => [l, COLS[i]])]) { if (!l.length) continue;
      const m = new THREE.Mesh(mergeBufferGeometries(l), new THREE.MeshStandardMaterial({ color: c, roughness: .9, clippingPlanes: planes, clipShadows: true })); m.castShadow = m.receiveShadow = true; to.add(m); } });
  }

  /* ============================== CONTROLS, LABELS, API ============================== */
  registry.setCut({ sec: cutPlanes, low: [cutPlanes[1]] });
  const capPale = new THREE.Color(CUT).lerp(new THREE.Color('#efe9de'), .6);
  registry.setGhost('#efe9de', on => { for (const { face } of caps) if (on) face.material.color.copy(capPale); else face.material.color.set(CUT); });
  const onSlider = v => LEVELS.length - 1 - v;   // slider up = whole building, each step down takes a layer away (as in the thermae)
  let ui = null, camera = null, own = null, auto = false;
  // parts inside open the building where they can be seen; the visitor's own level comes back afterwards
  const SEEN_AT = { hall: 3, bays: 3, antechamber: 3, westRoom: 3, tables: 3, parchment: 3, styli: 3, inks: 3, binding: 3, books: 3, benches: 3, upper: 1, vaults: 2, roof: 0 };
  const IN_RUINS = ['hall', 'bays', 'antechamber', 'westRoom', 'walls', ...BUILDINGS];   // the parts that are still there
  let chosen = null;
  function onSelect(id) {
    chosen = id;
    const base = own || { level, ruins }, left = base.ruins && (!id || IN_RUINS.includes(id)), need = left ? base.level : SEEN_AT[id] ?? base.level;
    own = need !== base.level || left !== base.ruins ? base : null;
    auto = true;
    if (left !== ruins) ui.controls.ruins.set(left);
    if (need !== level) ui.controls.floors.set(onSlider(need));
    auto = false;
  }
  const [b1, b3] = [bays[1], bays[3]];
  const VIEW = {   // [plan x, y, plan z] of the eye and of the target
    stores: [[58, 17, 33], [70, 2, 3]], enclosure: [[56, 22, 42], [74, 1, 10]], dwellings: [[44, 17, 31], [51.5, 3, 2]], walk: [[24, 9, 24], [32.5, 1.5, 8]], abbot: [[22, 17, 27], [33, 3, 2]], school: [[-36, 20, 54], [-11.4, 1.5, 25]], church: [[22, 15, 41], [42, 3.6, 17.5]], tower: [[-6, 15, 42], [9.5, 5.5, 20]], well: [[1, 5.5, 39], [8.3, 1.2, 28.6]],
    hall: [[38, 13, 15], [11, 0, 5.6]], bays: [[24, 15, 20], [12.5, 0, 5]], antechamber: [[-11, 12, 17], [-4.4, .8, 4.4]], westRoom: [[-18, 10, 15], [-11.8, .3, 4.4]], upper: [[30, 21, 30], [11, 4, 5.6]],
    parchment: [[b1 + 1.2, 3.3, 7], [b1, .8, 1.6]], styli: [[b1 + .7, 2.5, 7.2], [b1, .75, 9.3]], inks: [[b3 + .6, 2.5, 7.3], [b3, .75, 9.3]], tables: [[pierX(1) + 2.4, 2.9, 7.1], [pierX(1), .8, 3.6]],
    binding: [[b3 + .6, 2.6, 4.6], [b3, .8, 1.9]], books: [[bays[4] - 1.6, 2.8, 6.2], [bays[4], .8, 1.2]], vaults: [[27, 11, 27], [12, 2.4, 6]], benches: [[bays[2] + 2, 4, 7.4], [bays[2], .2, 1.6]],
  };
  const SMALL = new Set(['parchment', 'styli', 'inks', 'tables', 'binding', 'books', 'benches']);
  function viewOf(id) {
    const v = VIEW[id]; if (!v) return null;
    const [pos, target] = v.map(([x, y, z]) => new V3(x - XC, y, z - ZC));
    if (camera.aspect < 1) pos.sub(target).multiplyScalar(SMALL.has(id) ? 1.35 : 1.8).add(target);
    return { pos, target };
  }
  let peopleOn = true;
  const showPeople = () => { people.visible = peopleOn && !ruins; visitors.visible = peopleOn && ruins; upstairs.visible = level < 2; };
  const controls = [
    { id: 'floors', type: 'range', min: 0, max: LEVELS.length - 1, step: 1, value: onSlider(0), label: 'controls.floors', format: v => t(M, `levels.${LEVELS[onSlider(v)]}`), set: v => {
      level = onSlider(v); if (!auto) own = null;
      cutPlanes[1].constant = CUT_Y[level]; updateLayers(); showPeople();
    } },
    { id: 'ruins', type: 'toggle', bar: true, label: 'controls.ruins', title: 'controls.ruinsTitle', value: false, set: on => {
      ruins = on;
      if (!auto) { own = null; if (on && chosen && !IN_RUINS.includes(chosen)) ui.select(null); }
      for (const k of ['floors', 'section']) ui.controls[k].el.hidden = on;   // nothing to take off a ruin
      updateLayers(); showPeople(); ui.refreshOverview();
    } },
    { id: 'section', type: 'toggle', label: 'controls.section', title: 'controls.sectionTitle', value: false, set: on => {
      if (on && camera) cutPlanes[0].normal.z = camera.position.z < 0 ? 1 : -1;   // take away the half in front of the visitor
      cutPlanes[0].constant = on ? 0 : 1e5; updateLayers();
    } },
    { id: 'people', type: 'toggle', label: 'controls.people', title: 'controls.peopleTitle', value: true, set: on => { peopleOn = on; showPeople(); } },
  ];
  // label spots: [plan x, height, plan z]
  const SPOT = {
    church: [43.2, 11.2, 17.9], tower: [10.1, 12.6, 20], well: [8.5, 3.6, 28.9], abbot: [33, 8.6, 1.9], dwellings: [51, 8.4, .4], walk: [33, 3.2, 8.5], stores: [70, 6.9, 2], enclosure: [79.7, 3.6, 15], school: [-11.4, 6.4, 27],
    hall: [23, .4, ZC], bays: [bays[2], .8, 9.3], antechamber: [-4, 1, 5], westRoom: [-11.8, 1, 4.4], upper: [12.5, 5, ZC], parchment: [b1, 1.7, 1.6], styli: [b1, 1, 9.4], inks: [b3, 1, 9.4],
    tables: [pierX(1), 1.1, 3.5], binding: [b3, 1.1, 1.9], books: [bays[4], 1.8, 1.2], walls: [LEN, 3.4, DEP], vaults: [bays[2], 3.9, 9.2], benches: [bays[2], .7, 1.4], roof: [12.5, 10.3, ZC],
  };
  const LABELS = [['walls', 'roof'], ['walls', 'upper'], ['walls', 'vaults'], ['hall', 'bays', 'antechamber', 'westRoom', 'parchment', 'styli', 'inks', 'tables', 'binding', 'books', 'benches']];

  const far = () => !!camera && camera.position.length() > 75;
  return {
    root, waterline: { x0: 0, x1: 0, hb: [0, 0] }, floorY: H.found,
    home: { pos: new V3(-54, 65, 88), target: new V3(21, 0, 4), tallDrop: 5 },   // from the south-west: the scriptorium in front, the whole monastery round its yard
    stage: { scale: 6, ground: { y: -9.2 }, studioDisc: { color: '#a49e94', r: 6.2 }, paper: true, view: { minDistance: 1.2, maxDistance: 260 }, shadowMap: 4096, scenery: false,
      palette: { sunDir: [-5, 6.5, 5], sunI: 1.45, hemiI: .32, envI: .45, exposure: .92, horizon: '#d3d9d6', mid: '#a9c5d6', top: '#6b9cc6',
        hemiSky: '#e6e3da', hemiGround: '#6f6047', envGround: '#7d6d52', ground: '#d3d9d6' },
      palettes: [   // the same two looks as the thermae
        { key: 'drawn', farGround: false, stageColor: PAPER, sunI: 1.925, hemiI: .208, exposure: .82,
          drawn: { paper: PAPER, ink: '#3c3c40', inkA: .68, width: 1, crease: .45, creaseA: .85, colorEdge: .5, band: .25, bands: 4, wash: .46, pool: .31,
            grain: 1, hatch: 1.22, hatchFrom: 1, hatchGap: 5.5, offset: 0, tremor: 1.4, pressure: 1, sat: 1.5, wet: .3, fill: .51, bleed: 0, bleedPx: 6, far: [90, 350] },
          swatch: `linear-gradient(135deg, ${PAPER} 45%, #3b2d23 47% 53%, ${PAPER} 55%)` },
        { key: 'painted', swatch: 'linear-gradient(180deg, #6b9cc6, #d3d9d6 54%, #d4a183 56%, #b65f43)' },
      ] },
    motion: { heave: 0, roll: 0, pitch: 0 },
    explode: false,   // the Floors control takes the building apart instead
    controls, update() {}, onSelect, viewOf,
    overviewKey: () => ruins ? 'overviewRuins' : 'overview',
    // from far away one label stands for the whole scriptorium, so the names do not cover each other
    labelHidden: id => far() ? id !== 'hall' && !BUILDINGS.includes(id) : !(ruins ? IN_RUINS : [...LABELS[level], ...BUILDINGS]).includes(id),
    anchor(id, out) { const p = id === 'hall' && far() ? [17, 9.5, 2] : SPOT[id];   // clear of the tower
      if (!p) return false; out.set(p[0] - XC, ruins ? 1 : p[1], p[2] - ZC).applyMatrix4(root.matrixWorld); return true; },
    attach(stage) {
      camera = stage.camera;
      // the sun's shadow box, fitted round the whole monastery and its trees (it is not centred on the scriptorium)
      const sun = stage.sun, c = sun.shadow.camera, d = sun.position.clone().normalize(), ex = new V3(0, 1, 0).cross(d).normalize(), ey = d.clone().cross(ex), box = { left: 1e9, right: -1e9, bottom: 1e9, top: -1e9 };
      for (const x of [-38, 92]) for (const z of [-32, 42]) for (const y of [-2, 12]) { const p = new V3(x - XC, y, z - ZC), u = p.dot(ex), v = p.dot(ey); box.left = Math.min(box.left, u); box.right = Math.max(box.right, u); box.bottom = Math.min(box.bottom, v); box.top = Math.max(box.top, v); }
      Object.assign(c, box); c.updateProjectionMatrix();
      stage.scenery.add(createSite(stage)); },
    onMode: m => { outdoors.visible = m !== 'studio'; },
    bindUI: api => { ui = api; updateLayers(); showPeople(); },
  };
}

/* ============================== THE SITE: a terrace under the hill, fading into the paper ============================== */
const FADE_GLSL = `
uniform vec3 egFadeC, egFadeS; uniform vec4 egFadeR; uniform float egDrawing; varying vec3 vFadeW;
float egFh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float egFn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(egFh(i), egFh(i + vec2(1.0, 0.0)), f.x), mix(egFh(i + vec2(0.0, 1.0)), egFh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
function createSite(stage) {
  const FEET = Object.values(FOOT);
  // as fading() in thermae.js, with the centre moved east, where the rest of the monastery lies
  const fade = { egFadeC: { value: new THREE.Color(PAPER).convertLinearToSRGB() }, egFadeS: { value: new THREE.Color() }, egFadeR: { value: new THREE.Vector4(44, 84, 12, 1 / 22) } };
  stage.onPalette(p => fade.egFadeS.value.set(p.horizon).convertLinearToSRGB());
  const mat = (color, o) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, ...o });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, fade, { egDrawing: DRAWING });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFadeW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFadeW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FADE_GLSL}`).replace('#include <encodings_fragment>', `#include <encodings_fragment>
        vec2 egQ = vFadeW.xz * egFadeR.w;
        float egN = egFn(egQ) * .55 + egFn(egQ * 2.1 + 5.0) * .3 + egFn(egQ * 4.3 + 9.0) * .15;
        float egD = length((vFadeW.xz - vec2(18., 4.)) * vec2(.72, 1.0)) + (egN - .5) * 2.0 * egFadeR.z;
        vec3 egTo = mix(egFadeC, egFadeS, smoothstep(egFadeR.y * .8, egFadeR.y * 2.4, egD));
        float egF = smoothstep(egFadeR.x, egFadeR.y, egD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, egTo, egF); gl_FragColor.a = 1.0 - egF * egDrawing;`);
    };
    m.customProgramCacheKey = () => 'eg-fade-scr';
    return m;
  };
  const g = new THREE.Group(), mesh = (geo, m, cast) => { const o = new THREE.Mesh(geo, m); o.castShadow = !!cast; o.receiveShadow = true; g.add(o); };
  const noise = (x, z) => .5 + .25 * Math.sin(x * .31 + 1.7 * Math.sin(z * .23)) + .25 * Math.sin(z * .37 + 1.3 * Math.sin(x * .19 + 2));
  const axis = (a, b, f0, f1, edges) => { const s = new Set(edges); for (let v = a; v <= b; v += 10) s.add(v); for (let v = f0; v <= f1; v += 1.25) s.add(v); return [...s].sort((p, q) => p - q); };
  const xs = axis(-200, 240, -50, 100, [-15, 0, 25, ...FEET.flatMap(f => [f.x0, f.x0 + .3, f.x1 - .3, f.x1])]), zl = axis(-180, 220, -50, 70, [0, 1.2, 7.6, 11.2, ...FEET.flatMap(f => [f.z0, f.z0 + .3, f.z1 - .3, f.z1])]), nx = xs.length, pos = [], col = [], idx = [], GRASS = new THREE.Color('#9aa86b'), DRY = new THREE.Color('#c9b98a'), EARTH = new THREE.Color('#cdbd9b'), c = new THREE.Color();
  const under = (x, z) => (x > .1 && x < LEN - .1 && z > .1 && z < DEP - .1) || (x > A.x0 + .1 && x < .2 && z > A.z0 + .1 && z < A.z1 - .1) || FEET.some(f => x > f.x0 + .1 && x < f.x1 - .1 && z > f.z0 + .1 && z < f.z1 - .1);   // under the building the ground is lower, so a section does not show it
  for (const z of zl) for (const x of xs) {
    pos.push(x - XC, under(x, z) ? H.found - .3 : groundAt(x, z) + (noise(x * .6, z * .6) - .5) * 1.2 * smooth(-4, -20, z), z - ZC);
    c.copy(GRASS).lerp(DRY, .35 * noise(x * .5, z * .5)).lerp(EARTH, .75 * smooth(11, 12.5, z) * (1 - smooth(20, 27, z)) * smooth(-14, -8, x) * (1 - smooth(60, 70, x)));   // the trodden yard
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < zl.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx; idx.push(a, d, b, b, d, d + 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  mesh(tg, mat('#ffffff', { vertexColors: true }));
  // trees on the hill and below the yard (scenery)
  const crown = [], trunk = [], flat = q => { const h = q.index ? q.toNonIndexed() : q; h.deleteAttribute('uv'); return h; };
  for (const [x, z, k] of [[-22, -12, 1], [-12, -17, 1.15], [-3, -14, .85], [6, -19, 1.1], [14, -14, .95], [23, -18, 1.15], [33, -14, .9], [43, -19, 1.1], [54, -14, 1], [66, -12, 1.1], [-30, -4, 1], [-34, 9, .9], [-18, -24, 1.1], [0, -27, 1], [18, -28, 1.1], [38, -29, 1],
    [57, -27, 1.05], [-31, 27, .9], [91, 22, 1], [62, 36, 1.05], [44, 40, .9], [22, 42, 1], [90, 4, 1]]) {
    const y = groundAt(x, z), h = 5.6 * k;
    trunk.push(flat(new THREE.CylinderGeometry(.14 * k, .22 * k, h * .6, 7).translate(x - XC, y + h * .3, z - ZC)));
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26 + x, r = j ? 1.25 * k : 0, s = new THREE.IcosahedronGeometry((j ? 1.6 : 2) * k, 2), p = s.attributes.position;
      for (let q = 0; q < p.count; q++) { const m = .86 + .28 * noise(p.getX(q) * 5 + x + j, p.getZ(q) * 5 + p.getY(q) * 4); p.setXYZ(q, p.getX(q) * m, p.getY(q) * m * .85, p.getZ(q) * m); }
      crown.push(flat(toCreasedNormals(s.translate(x - XC + Math.cos(a) * r, y + h * .78 + (j ? Math.sin(a * 3) * .6 : .8) * k, z - ZC + Math.sin(a) * r), 1.2)));
    }
  }
  mesh(mergeBufferGeometries(crown), mat('#6f8752', { roughness: .95 }), true); mesh(mergeBufferGeometries(trunk), mat('#7a6650'), true);
  return g;
}
