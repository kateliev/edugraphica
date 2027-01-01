/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The other buildings of the monastery at Karaach Teke, at full height. Called by scriptorium.js, which lends its tools.
// Known: where the walls stand (the sketch in monastery.js) and what the excavators write about them (Popkonstantinov and
// Kostova 2008). Every height, roof, window and piece of furniture is a reconstruction, mostly after other monasteries.
// Plan metres as in scriptorium.js. The plan lines run almost along the axes, so the buildings are set exactly along them.
// Roles (what the Floors control takes off): roof → upper → vault → base.
import * as THREE from 'three';
import { V3 } from '../../assets/js/explorer/geometry.js';

// rooms with plastered walls, up to height y: boxes [y, x0, x1, z0, z1] or circles [y, x, z, radius]; a little larger than the room
const TW = { x: 10.1, z: 20, r: 2.25 }, WELL = { x: 8.5, z: 28.9, yaw: .46 };   // tower; holy well
const SCHOOL = { x0: -15.5, x1: -7.4, z0: 10.1, z1: 38.7, div: 14 };
const ABBOT = { x0: 26.5, x1: 39.6, z0: -1.4, z1: 5.2, y2: 3.4 };
const CELLS = { x0: 41.2, x1: 61.05, z0: -3.35, z1: 4.05, y2: 3.3, front: 6.7 }, SX1 = 46;   // monks' dwellings; where their stairs end
const STORES = { x0: 60.15, x1: 80.1, z0: -3.3, z1: 7.2 }, A_W = -15;   // storehouses; west end of the north wall
export const FOOT = { abbot: ABBOT, dwellings: CELLS, stores: STORES };   // where the hill would show through the floors: the ground is taken away there
export const INSIDE = [[9, STORES.x0 + .95, STORES.x1 - .7, STORES.z0 + .7, STORES.z1 - .7], [9, CELLS.x0 + .7, CELLS.x1 - .7, CELLS.z0 + .7, CELLS.z1 - .7], [9, ABBOT.x0 + .7, ABBOT.x1 - .7, ABBOT.z0 + .7, ABBOT.z1 - .7], [12, TW.x, TW.z, 1.95], [9, SCHOOL.x0 + .6, SCHOOL.x1 - .6, SCHOOL.z0 + .6, SCHOOL.z1 - .6]];
const CH = { x: 43.2, z: 17.9, r: 2.1, f: .3 };   // church: middle of the dome, half the square under it, floor
export const CHURCH_INSIDE = [[4.9, 34.9, 41.3, 14.6, 21.2], [7.3, CH.x - 2.2, CH.x + 2.2, CH.z - 2.2, CH.z + 2.2], [10, CH.x, CH.z, 1.95], [5.3, CH.x, CH.z - 3, 1.95], [5.3, CH.x, CH.z + 3, 1.95], [5.3, CH.x + 3, CH.z, 1.95]];

export function createBuildings({ XC, ZC, put, box, at, B, C, prism, zs, W, inFrame, closedBook, openBook, stool, groundAt }) {
  const RAD = Math.PI / 180;
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // own numbers: the scriptorium's shelves keep theirs

  /* ============================== TOOLS ============================== */
  // faces with given normals; each quad is turned so that it looks along its normal
  function faces(list) {
    const pos = [], nor = [], a = new V3(), b = new V3();
    for (const [P, N] of list) {
      const flat = Array.isArray(N[0]) ? N : P.map(() => N);
      a.set(...P[1]).sub(b.set(...P[0])); const c = new V3(...P[2]).sub(b), ok = a.cross(c).dot(new V3(...flat[0]).add(new V3(...flat[2]))) > 0;
      for (const t of P.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const i of ok ? t : [t[0], t[2], t[1]]) { pos.push(...P[i]); nor.push(...flat[i]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }
  // slab under a sloping roof face: 4 (or 3) top corners [x, y, z] in the plan, thickness straight down
  function slab(part, mat, role, pts, th = .18) {
    const T = pts.map(([x, y, z]) => [x - XC, y, z - ZC]), L = T.map(([x, y, z]) => [x, y - th, z]), n = new V3(...T[1]).sub(new V3(...T[0])).cross(new V3(...T[2]).sub(new V3(...T[0]))).normalize(), c = new V3();
    if (n.y < 0) n.negate(); for (const p of T) c.add(new V3(...p).divideScalar(T.length));
    const N = n.toArray(), list = [[T, N], [L, N.map(v => -v)]];
    for (let i = 0; i < T.length; i++) { const j = (i + 1) % T.length, d = new V3(...T[j]).sub(new V3(...T[i])), m = new V3(d.z, 0, -d.x).normalize(), mid = new V3(...T[i]).add(new V3(...T[j])).multiplyScalar(.5).sub(c); if (m.dot(mid) < 0) m.negate(); list.push([[T[i], T[j], L[j], L[i]], m.toArray()]); }
    put(part, mat, role, faces(list));
  }
  // piece of a round wall; angles in degrees, clockwise from east; y0 may be [at a0, at a1] for one straight slice under an arch
  function sector(part, mat, role, cx, cz, r0, r1, a0, a1, y0, y1) {
    const [ya, yb] = y0.length ? y0 : [y0, y0], n = Math.max(1, Math.ceil((a1 - a0) / 7.5)), list = [], P = (r, a, y) => [cx - XC + r * Math.cos(a * RAD), y, cz - ZC + r * Math.sin(a * RAD)], R = (a, s) => [s * Math.cos(a * RAD), 0, s * Math.sin(a * RAD)];
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
      for (const [r, s] of [[r1, 1], [r0, -1]]) list.push([[P(r, a, ya), P(r, b, yb), P(r, b, y1), P(r, a, y1)], [R(a, s), R(b, s), R(b, s), R(a, s)]]);
      for (const [y, z, s] of [[y1, y1, 1], [ya, yb, -1]]) list.push([[P(r0, a, y), P(r0, b, z), P(r1, b, z), P(r1, a, y)], [0, s, 0]]);
    }
    if (a1 - a0 < 360) for (const [a, s, y] of [[a0, 1, ya], [a1, -1, yb]]) list.push([[P(r0, a, y), P(r1, a, y), P(r1, a, y1), P(r0, a, y1)], [s * Math.sin(a * RAD), 0, -s * Math.cos(a * RAD)]]);
    put(part, mat, role, faces(list));
  }
  // round wall on its middle radius with arched windows: [{ a: middle (degrees), w, y, h }]
  function roundWall(part, mat, role, cx, cz, r, th, a0, a1, y0, y1, holes = []) {
    const S = (a, b, lo, hi) => b - a > .01 && sector(part, mat, role, cx, cz, r - th / 2, r + th / 2, a, b, lo, hi);
    let from = a0;
    for (const { a, w, y, h } of holes) {
      const half = w / 2 / r / RAD, n = 10, top = i => y + h + w / 2 * Math.sqrt(Math.max(0, 1 - (i / n * 2 - 1) ** 2));
      S(from, a - half, y0, y1); if (y > y0) S(a - half, a + half, y0, y);
      for (let i = 0; i < n; i++) S(a - half + 2 * half * i / n, a - half + 2 * half * (i + 1) / n, [top(i), top(i + 1)], y1);
      from = a + half;
    }
    S(from, a1, y0, y1);
  }
  // roof with two slopes: ridge along 'x' or 'z', from a to b; c: the ridge line, half: to the wall face, yw: top of the wall. Returns the ridge height
  function gable(part, axis, a, b, c, half, yw, over = .5, slope = .45) {
    const e = half + over, yE = yw + .12 - over * slope, yR = yw + .12 + half * slope, th = .18, o = axis === 'x' ? zs : q => q;
    for (const s of [-1, 1]) prism(part, 'tile', 'roof', axis, o([[c, yR], [c + s * e, yE], [c + s * e, yE + th], [c, yR + th]]), a, b);
    prism(part, 'tile', 'roof', axis, o([[c - .2, yR + .06], [c + .2, yR + .06], [c + .1, yR + .3], [c - .1, yR + .3]]), a, b);
    return yR;
  }
  // the wall under the gable end, from a to b along the axis
  const gableEnd = (part, mat, axis, a, b, c, half, yw, yR) => prism(part, mat, 'roof', axis, (axis === 'x' ? zs : q => q)([[c - half, yw], [c + half, yw], [c, yR]]), a, b);
  const lathe = (part, mat, role, x, y, z, pts, n = 32) => put(part, mat, role, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), n).translate(x - XC, y, z - ZC));
  // plastered half-dome (open shell) over a round room: looking out along (dx, dz), or a whole dome
  const halfDome = (part, role, cx, cz, y, rad, rise, dx, dz) => put(part, 'vaultIn', role, new THREE.LatheGeometry([...Array(9)].map((_, i) => new THREE.Vector2(rad * Math.cos(i * Math.PI / 16), rise * Math.sin(i * Math.PI / 16))), dx == null ? 32 : 18,
    dx == null ? 0 : Math.atan2(dx, dz) - Math.PI / 2, dx == null ? Math.PI * 2 : Math.PI).translate(cx - XC, y, cz - ZC));
  // the outline of the lost building, for "What is left": lists of plan points [x, y, z]
  const outline = [], line = (...P) => outline.push(P);
  const ring = (cx, cz, r, y, a0 = 0, a1 = 360) => line(...[...Array(25)].map((_, i) => { const a = (a0 + (a1 - a0) * i / 24) * RAD; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; }));
  function shell(axis, a, b, c, half, yw, top, y0 = 0) {   // as gable()
    const q = (u, y, v) => axis === 'x' ? [u, y, v] : [v, y, u];
    for (const u of [a, b]) line(q(u, y0, c - half), q(u, yw, c - half), q(u, top, c), q(u, yw, c + half), q(u, y0, c + half));
    for (const [y, v] of [[yw, c - half], [yw, c + half], [top, c]]) line(q(a, y, v), q(b, y, v));
  }
  // column with base and capital, standing at (x, y, z), h high
  function column(part, mat, x, y, z, h, r = .15, role = 'base') {
    const on = at(part, role, x, y, z);
    on(mat, B(r * 3, .14, r * 3)); on(mat, C(r * 1.25, r * 1.4, .1, 0, .14)); on(mat, C(r * .88, r, h - .5, 0, .24, 0, 16)); on(mat, C(r * 1.5, r * .9, .16, 0, h - .26, 0, 16)); on(mat, B(r * 3.1, .1, r * 3.1, 0, h - .1));
  }

  /* ============================== THE CHURCH ==============================
     Three round arms and a dome on a square, a western arm and a narthex (the sketch); a stone platform, a gallery on three
     sides, marble, coloured floor tiles and wall paintings (Popkonstantinov and Kostova 2008). */
  {
    const P = 'church', M = 'wallPainted', { x: X, z: Z, r, f } = CH, t = .8, y0 = -.3, hs = 6.9, ha = 5.2, hw = 4.9, zN = Z - 3.5, zS = Z + 3.5, xw = 34.65;
    const o = { part: P, mat: M, y0 };
    box(P, 'stone', 'base', 31.2, -.9, 11.3, 49.6, f - .02, 24.5);                                         // the platform, with steps on the west
    for (let i = 1; i < 3; i++) box(P, 'stone', 'base', 31.2 - i * .36, -.9, Z - 2, 31.2, f - .02 - i * .15, Z + 2);
    // west part: narthex and the western arm
    W(xw, zN - t / 2, xw, zS + t / 2, t, hw, [{ at: Z, w: 1.6, y: f, h: 2, arch: true }, { at: Z, w: .7, y: f + 3.3, h: .5, arch: true }], o);
    for (const z of [zN, zS]) W(xw + t / 2, z, X - r - t / 2, z, t, hw, [36.5, 39.5].map(x => ({ at: x, w: .7, y: f + 1.6, h: 1.1, arch: true })), o);
    W(38.1, zN + t / 2, 38.1, zS - t / 2, .7, hw, [{ at: Z, w: 1.8, y: f, h: 2.3, arch: true }], o);
    const yR = gable(P, 'x', xw - t / 2 - .35, X - r - t / 2, Z, 3.5 + t / 2, hw, .45);
    gableEnd(P, M, 'x', xw - t / 2, xw + t / 2, Z, 3.5 + t / 2, hw, yR);
    // the square under the dome: four wide arches; the corners between them are the piers
    for (const s of [-1, 1]) {
      W(X - r - t / 2, Z + s * r, X + r + t / 2, Z + s * r, t, hs, [{ at: X, w: 3, y: f, h: 3.6, arch: true }], o);
      W(X + s * r, Z - r + t / 2, X + s * r, Z + r - t / 2, t, hs, [{ at: Z, w: 3, y: f, h: 3.6, arch: true }], o);
      for (const q of [-1, 1]) column(P, 'marble', X + s * 1.44, f, Z + q * 1.44, 3.5, .13);
    }
    // three round arms
    for (const [dx, dz, a] of [[0, -1, 180], [1, 0, -90], [0, 1, 0]]) {
      const cx = X + dx * 3, cz = Z + dz * 3;
      for (const s of [-1, 1]) dz ? box(P, M, 'base', X + s * r - t / 2, y0, Math.min(cz, Z + dz * (r + t / 2)), X + s * r + t / 2, ha, Math.max(cz, Z + dz * (r + t / 2)))
        : box(P, M, 'base', Math.min(cx, X + r + t / 2), y0, Z + s * r - t / 2, Math.max(cx, X + r + t / 2), ha, Z + s * r + t / 2);
      roundWall(P, M, 'base', cx, cz, r, t, a, a + 180, y0, ha, [45, 90, 135].map(k => ({ a: a + k, w: .6, y: f + 1.7, h: 1.2 })));
      roundWall(P, 'stone', 'roof', cx, cz, r + .48, .16, a - 8, a + 188, ha - .1, ha + .06);              // cornice
      lathe(P, 'tileRound', 'roof', cx, ha, cz, [[r + .72, 0], [r + .72, .16], [1.3, 1.08], [0, 1.5]]);
      halfDome(P, 'vault', cx, cz, ha, r - t / 2 + .04, 1.3, dx, dz);
      ring(cx, cz, r + t / 2, 0, a, a + 180); ring(cx, cz, r + t / 2, ha, a, a + 180);
    }
    shell('x', xw - t / 2, X - r - t / 2, Z, 3.5 + t / 2, hw, yR);
    { const k = r + t / 2, c = y => [[X - k, y, Z - k], [X + k, y, Z - k], [X + k, y, Z + k], [X - k, y, Z + k], [X - k, y, Z - k]]; line(...c(ha)); line(...c(hs)); for (const p of c(ha).slice(1)) line(p, [p[0], hs, p[2]]); ring(X, Z, 2.25, hs + .4); ring(X, Z, 2.25, 9.9);
      for (const a of [0, 90]) line(...[...Array(13)].map((_, i) => { const q = Math.PI * i / 12, u = 2.5 * Math.cos(q); return [X + (a ? 0 : u), 9.9 + 1.9 * Math.sin(q), Z + (a ? u : 0)]; })); }
    halfDome(P, 'roof', X, Z, 9.8, 1.76, 1.6);
    // dome on a drum with eight windows
    { const s = new THREE.Shape(), k = r + t / 2 - .01; s.moveTo(-k, -k); s.lineTo(k, -k); s.lineTo(k, k); s.lineTo(-k, k); s.lineTo(-k, -k); s.holes.push(new THREE.Path().absarc(0, 0, 1.72, 0, Math.PI * 2, true));
      put(P, M, 'vault', new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(X - XC, hs, Z - ZC)); }
    put(P, 'tile', 'roof', new THREE.CylinderGeometry(2.3 * Math.SQRT2, 2.85 * Math.SQRT2, .5, 4, 1).rotateY(Math.PI / 4).toNonIndexed().translate(X - XC, hs + .62, Z - ZC));
    roundWall(P, M, 'roof', X, Z, 2, .5, -22.5, 337.5, hs + .4, 9.9, [...Array(8)].map((_, i) => ({ a: i * 45, w: .5, y: 8, h: 1.1 })));
    sector(P, 'stone', 'roof', X, Z, 2.1, 2.42, 0, 360, 9.82, 9.98);
    lathe(P, 'tileRound', 'roof', X, 9.9, Z, [[2.55, 0], ...[...Array(15)].map((_, i) => [2.55 * Math.cos(i * Math.PI / 28), .1 + 1.85 * Math.sin(i * Math.PI / 28)])], 48);
    { const on = at(P, 'roof', X, 11.75, Z); on('iron', C(.05, .07, .3)); on('iron', B(.07, .9, .07, 0, .25)); on('iron', B(.07, .07, .56, 0, .8)); }
    // gallery: marble columns and a tiled roof round the west part
    {
      const gx = 32, gz = 12.1, n = [5, 6], zz = 2 * Z - gz, end = X - r - t / 2 - .55, spots = [];
      for (let i = 0; i <= n[1]; i++) spots.push([gx, gz + (zz - gz) * i / n[1]]);
      for (let i = 1; i < n[0]; i++) for (const z of [gz, zz]) spots.push([gx + (end - gx) * i / (n[0] - 1), z]);
      for (const [x, z] of spots) column(P, 'marble', x, f, z, 2.5, .14);
      for (const z of [gz, zz]) box(P, 'wood', 'roof', gx - .14, f + 2.5, z - .14, end + .2, f + 2.74, z + .14);
      box(P, 'wood', 'roof', gx - .14, f + 2.5, gz, gx + .14, f + 2.74, zz);
      const yi = 4.15, yo = 2.98, ix = xw - t / 2, iz = zN - t / 2, ox = gx - .5, oz = gz - .5, e = end + .35, m = z => 2 * Z - z;
      slab(P, 'tile', 'roof', [[e, yi, iz], [ix, yi, iz], [ox, yo, oz], [e, yo, oz]]); slab(P, 'tile', 'roof', [[e, yi, m(iz)], [ix, yi, m(iz)], [ox, yo, m(oz)], [e, yo, m(oz)]]);
      slab(P, 'tile', 'roof', [[ix, yi, iz], [ix, yi, m(iz)], [ox, yo, m(oz)], [ox, yo, oz]]);
      const on = at(P, 'base', gx, f, Z - 3.9);                                                               // semantron: the board that calls to prayer
      on('wood', B(.06, .22, 1.5, 0, 1.5)); for (const s of [-.6, .6]) on('dark', C(.012, .012, .8, 0, 1.7, s, 6));
    }
    // inside: coloured tiles, a low marble screen, the altar table, lamps
    box(P, 'floorTiles', 'base', xw + .3, f - .1, zN + .3, X - r, f, zS - .3); box(P, 'floorTiles', 'base', X - r, f - .1, Z - 3, X + r, f, Z + 3); box(P, 'floorTiles', 'base', X + r, f - .1, Z - r, X + 3, f, Z + r);
    for (const [dx, dz] of [[0, -1], [0, 1], [1, 0]]) put(P, 'floorTiles', 'base', new THREE.CylinderGeometry(r, r, .1, 32).translate(X + dx * 3 - XC, f - .052, Z + dz * 3 - ZC));
    { const sx = X + r + .1;
      for (const s of [-1, 1]) { box(P, 'marble', 'base', sx - .06, f, Z + s * .95 - .5, sx + .06, f + .95, Z + s * .95 + .5); for (const d of [.42, 1.42]) column(P, 'marble', sx, f, Z + s * d, 2.1, .07); }
      box(P, 'marble', 'base', sx - .1, f + 2.1, Z - 1.5, sx + .1, f + 2.28, Z + 1.5);
      const on = at(P, 'base', X + 3.3, f, Z); on('marble', C(.2, .28, .85)); on('marble', B(.8, .1, 1.3, 0, .85)); on('red', B(.84, .015, .7, 0, .95)); closedBook(on, 0, .97, 0, .28, .36, .09);
      for (const s of [-1, 1]) { on('bronze', C(.03, .05, .3, 0, .96, s * .5)); on('page', C(.02, .02, .2, 0, 1.26, s * .5)); }
      const l = at(P, 'vault', X, hs - 2.6, Z); l('bronze', new THREE.TorusGeometry(.7, .025, 6, 32).rotateX(Math.PI / 2)); for (let i = 0; i < 8; i++) l('bronze', C(.05, .02, .09, .7 * Math.cos(i * Math.PI / 4), .02, .7 * Math.sin(i * Math.PI / 4), 8)); l('iron', C(.012, .012, 2.6, 0, 0, 0, 6)); for (const a of [0, 1]) l('iron', B(a ? .03 : 1.4, .03, a ? 1.4 : .03, 0, -.01)); }
  }

  /* ============================== THE TOWER ==============================
     A ring on the sketch, "a huge tower with a chapel" in the reports; the wall beside it runs to the scriptorium. */
  {
    const P = 'tower', { x: X, z: Z, r } = TW, t = .9, top = 12.2, o = { part: P, y0: -.9 }, floors = [3.9, 7.1, 10.1];
    const slits = [...[-30, 100].map(a => ({ a, w: .45, y: 1.3, h: .9 }))];
    roundWall(P, 'wall', 'base', X, Z, r, t, -90, 270, -.9, 3.4, [...slits, { a: 180, w: .95, y: .02, h: 1.75 }]);
    roundWall(P, 'wall', 'base', X, Z, r, t, -90, 270, 3.4, 9.6, [20, 110, 200].map((a, i) => ({ a, w: .4, y: 5 + i * .9, h: 1 })));
    roundWall(P, 'wall', 'base', X, Z, r, t, -90, 270, 9.6, top, [-45, 0, 45, 90, 135, 180, 225].map(a => ({ a, w: .75, y: 10.5, h: .75 })));
    for (const y of [9.5, top - .1]) sector(P, 'stone', 'roof', X, Z, r + .4, r + .62, 0, 360, y, y + .16);
    lathe(P, 'tileRound', 'roof', X, top, Z, [[r + .85, 0], [r + .85, .16], [1.2, 1.9], [0, 2.9]], 40);
    { const on = at(P, 'roof', X, top + 2.8, Z); on('iron', C(.05, .07, .3)); on('iron', B(.06, .7, .06, 0, .2)); on('iron', B(.06, .06, .44, 0, .6)); }
    put(P, 'floor', 'base', new THREE.CylinderGeometry(r - .2, r - .2, .8, 32).translate(X - XC, -.39, Z - ZC));
    for (const y of floors) { put(P, 'plank', 'upper', new THREE.CylinderGeometry(r - t / 2 - .02, r - t / 2 - .02, .08, 32).translate(X - XC, y - .04, Z - ZC)); for (const k of [-.9, 0, .9]) { const h = Math.sqrt(1.75 ** 2 - k * k); box(P, 'wood', 'upper', X - h, y - .26, Z + k - .09, X + h, y - .08, Z + k + .09); } }
    // the chapel, here on the ground floor: a small altar, an icon, candles (on which floor it was we do not know)
    { const on = at(P, 'base', X + .95, .01, Z); on('marble', C(.16, .22, .85)); on('marble', B(.5, .08, .9, 0, .85)); on('red', B(.52, .012, .5, 0, .93)); closedBook(on, 0, .945, 0, .2, .26, .07);
      on('wood', B(.05, .62, .46, .62, 1.25)); on('ochre', B(.02, .52, .36, .59, 1.3)); on('blue', B(.01, .24, .2, .578, 1.32)); on('skin', new THREE.SphereGeometry(.05, 10, 8).scale(.3, 1, 1).translate(.575, 1.63, 0));
      for (const s of [-1, 1]) { on('bronze', C(.02, .09, 1, -.15, 0, s * .78)); on('page', C(.02, .02, .22, -.15, 1, s * .78)); } }
    // the yard wall and the small stair room between it and the tower
    const wx = 6.25, h = 2.7;
    W(wx, 11.25, wx, 21.75, .7, h, [{ at: 14.2, w: 1.5, y: -.1, h: 1.5, arch: true }], o);
    for (const [a, b] of [[11.25, 21.75]]) { slab(P, 'tile', 'roof', [[wx, h + .32, a], [wx, h + .32, b], [wx - .55, h + .08, b], [wx - .55, h + .08, a]], .1); slab(P, 'tile', 'roof', [[wx, h + .32, a], [wx, h + .32, b], [wx + .55, h + .08, b], [wx + .55, h + .08, a]], .1); }
    W(wx + .35, 18.5, X - 1.9, 18.5, .6, 4.6, [], o); W(wx + .35, 21.4, X - 1.9, 21.4, .6, 4.6, [{ at: 7.35, w: .8, y: .02, h: 1.7, arch: true }], o);
    W(wx, 18.2, wx, 21.7, .7, 4.6, [], { ...o, y0: h });
    slab(P, 'tile', 'roof', [[wx - .6, 4.55, 17.95], [wx - .6, 4.55, 21.95], [X - 1.9, 5.65, 21.95], [X - 1.9, 5.65, 17.95]]);
    { const on = at(P, 'base', X - .6, 0, Z + 1.05), a = (m, g) => on(m, g.rotateX(-.2).translate(0, 0, .2)); for (const s of [-.22, .22]) a('wood', B(.06, 4.5, .06, s)); for (let i = 1; i < 15; i++) a('wood', B(.44, .04, .04, 0, i * .3)); }   // a ladder
    ring(X, Z, r + t / 2, 0); ring(X, Z, r + t / 2, top); for (const a of [0, 90, 180, 270]) { const u = (r + t / 2) * Math.cos(a * RAD), v = (r + t / 2) * Math.sin(a * RAD); line([X + u, 0, Z + v], [X + u, top, Z + v], [X, top + 2.9, Z]); }
    line([wx, 0, 11.3], [wx, h, 11.3], [wx, h, 21.7], [wx, 0, 21.7]);
  }

  /* ============================== THE HOLY WELL ============================== a small square building, turned against the others */
  {
    const P = 'well', { x: X, z: Z, yaw } = WELL, y = groundAt(X, Z) + .12, k = 1.35, t = .6;
    inFrame(X, y, Z, yaw, () => {
      const o = { part: P, y0: -.9 }, arch = [{ at: 0, w: 1.15, h: 1.35, arch: true }];
      box(P, 'stone', 'base', -k - .6, -.9, -k - .6, k + .6, 0, k + .6);
      for (const s of [-1, 1]) { W(-k - t / 2, s * k, k + t / 2, s * k, t, 2.7, arch, o); W(s * k, -k + t / 2, s * k, k - t / 2, t, 2.7, arch, o); }
      // the basin: a low marble edge, water, a spout in the shape of a shell
      for (const s of [-1, 1]) { box(P, 'marble', 'base', -.72, 0, s * .62 - .1, .72, .5, s * .62 + .1); box(P, 'marble', 'base', s * .62 - .1, 0, -.52, s * .62 + .1, .5, .52); }
      box(P, 'water', 'base', -.52, 0, -.52, .52, .36, .52);
      const on = at(P, 'base', .78, .5, -.78); on('clay', C(.1, .07, .22)); on('wood', C(.14, .12, .22, -.4, -.5, 1.55));
      put(P, 'tile', 'roof', new THREE.CylinderGeometry(.06, (k + t / 2 + .35) * Math.SQRT2, 1.5, 4, 1).rotateY(Math.PI / 4).toNonIndexed().translate(-XC, 2.7 + .75, -ZC));
      const c = at(P, 'roof', 0, 4.1, 0); c('iron', B(.05, .5, .05)); c('iron', B(.05, .05, .3, 0, .28));
    });
    // the channel that brings the water from the hill
    box(P, 'stone', 'base', 6.1, -.9, 24.6, 6.3, .28, 28.1); box(P, 'stone', 'base', 6.6, -.9, 24.6, 6.8, .28, 28.1); box(P, 'water', 'base', 6.3, -.9, 24.65, 6.6, .16, 28.1); box(P, 'stone', 'base', 6.1, -.9, 24.4, 6.8, .28, 24.65);
    { const q = k + t / 2, p = [[-q, -q], [q, -q], [q, q], [-q, q], [-q, -q]].map(([u, v]) => [X + u * Math.cos(yaw) + v * Math.sin(yaw), Z - u * Math.sin(yaw) + v * Math.cos(yaw)]);
      line(...p.map(([a, b]) => [a, y, b])); line(...p.map(([a, b]) => [a, y + 2.7, b])); for (const [a, b] of p.slice(1)) line([a, y, b], [a, y + 2.7, b], [X, y + 4.2, Z]); }
  }

  /* ============================== THE SCHOOL ==============================
     A long building south of the antechamber (the sketch calls it the school); six pairs of pilasters and a door 1.20 m wide
     are reported, the sketch draws four pairs. */
  {
    const P = 'school', { x0, x1, z0, z1, div } = SCHOOL, t = .8, top = 4.4, o = { part: P, y0: -3.2 }, xc = (x0 + x1) / 2, n = 6, sp = (z1 - div - .7) / (n + 1), pz = i => div + .35 + sp * (i + 1), mid = i => pz(i) - sp / 2;
    const win = [...Array(n + 1)].map((_, i) => ({ at: mid(i), w: .8, y: 1.3, h: 1.1, arch: true }));
    W(x0 + t / 2, z0 + t, x0 + t / 2, z1 - t, t, top, win, o);
    W(x1 - t / 2, z0 + t, x1 - t / 2, z1 - t, t, top, [{ at: mid(1), w: 1.2, y: .02, h: 1.9, arch: true }, ...win.filter((_, i) => i !== 1)], o);
    W(x0, z0 + t / 2, x1, z0 + t / 2, t, top, [{ at: xc, w: 1.2, y: .02, h: 1.9, arch: true }], o);
    W(x0, z1 - t / 2, x1, z1 - t / 2, t, top, [-1.7, 1.7].map(k => ({ at: xc + k, w: .9, y: 1.3, h: 1.2, arch: true })), o);
    W(x0 + t, div, x1 - t, div, .7, top, [{ at: xc + 1.5, w: 1.2, y: .02, h: 1.9, arch: true }], o);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = s < 0 ? x0 + t : x1 - t; box(P, 'wall', 'base', Math.min(x, x - s * .55), -.5, pz(i) - .3, Math.max(x, x - s * .55), top - .35, pz(i) + .3); }
    const yR = gable(P, 'z', z0 - .35, z1 + .35, xc, (x1 - x0) / 2, top);
    for (const z of [z0, z1 - t]) gableEnd(P, 'wall', 'z', z, z + t, xc, (x1 - x0) / 2, top, yR);
    for (let i = 0; i < n; i++) {   // trusses on the pilasters
      const z = pz(i);
      box(P, 'wood', 'roof', x0 + .3, top - .3, z - .11, x1 - .3, top - .04, z + .11); box(P, 'wood', 'roof', xc - .09, top - .04, z - .09, xc + .09, yR - .1, z + .09);
      for (const s of [-1, 1]) prism(P, 'wood', 'roof', 'z', [[xc, yR - .2], [xc + s * 3.6, top - .02], [xc + s * 3.6, top + .14], [xc, yR - .03]], z - .09, z + .09);
    }
    box(P, 'floor', 'base', x0 + .3, -3.1, z0 + .3, x1 - .3, 0, z1 - .3);
    for (let i = 1; i < 2; i++) box(P, 'stone', 'base', x1, -.5, mid(1) - .9, x1 + .5, -.02, mid(1) + .9);
    // long benches and low tables in two rows, wax tablets on them; the teacher's chair and a stand with a book in front
    for (const s of [-1, 1]) for (let i = 1; i < n; i++) {
      const on = at(P, 'base', xc + s * 1.25, 0, mid(i) + .5, 0);
      on('wood', B(1.9, .05, .5, 0, .62)); for (const a of [-1, 1]) on('wood', B(.07, .62, .4, a * .8)); on('wood', B(1.9, .05, .3, 0, .4, .6)); for (const a of [-1, 1]) on('wood', B(.06, .4, .24, a * .8, 0, .6));
      for (let k = 0; k < 3; k++) { const X = -.62 + k * .62; if (rand() < .2) continue; on('wood', B(.3, .018, .22, X, .67, .04)); for (const q of [-1, 1]) on('wax', B(.12, .003, .18, X + q * .075, .688, .04)); on('iron', new THREE.CylinderGeometry(.005, .002, .15, 6).rotateZ(Math.PI / 2).rotateY(.4).translate(X + .06, .695, .19)); }
    }
    { const on = at(P, 'base', xc, 0, div + 1.7); on('wood', B(.07, 1.1, .07)); on('wood', B(.5, .04, .5)); openBook(on, 0, 1.12, 0, 1, .5);
      on('wood', B(.6, .45, .5, -1.1, 0, -.7)); on('wood', B(.6, .7, .07, -1.1, .45, -.92)); }
    for (const s of [-1, 1]) { const on = at(P, 'base', xc + s * 1.6, 0, z0 + 1.25); on('wood', B(1.3, .5, .55)); on('dark', B(1.34, .06, .59, 0, .5)); for (const a of [-.4, .4]) on('iron', B(.05, .575, .6, a)); }   // chests in the small north room
    shell('z', z0, z1, xc, (x1 - x0) / 2, top, yR, -.2);
  }

  /* ============================== THE ABBOT'S HOUSE ============================== two floors (a guess), short pilasters inside (the sketch) */
  {
    const P = 'abbot', { x0, x1, z0, z1, y2 } = ABBOT, t = .9, top = 6.7, o = { part: P }, zc = (z0 + z1) / 2, half = (z1 - z0) / 2;
    const small = xs => xs.map(x => ({ at: x, w: .7, y: 1.5, h: .8, arch: true }));
    W(x0, z0 + t / 2, x1, z0 + t / 2, t, top, [28.3, 31.5, 34.6, 37.8].map(x => ({ at: x, w: .7, y: y2 + 1, h: 1, arch: true })), o);
    W(x0, z1 - t / 2, x1, z1 - t / 2, t, top, [{ at: 33, w: 1.3, y: .02, h: 1.9, arch: true }, ...small([28.5, 30.7, 35.4, 37.6]), ...[28.5, 37.6].map(x => ({ at: x, w: .8, y: y2 + 1.1, h: .95, arch: true })), { at: 33, w: 3.5, y: y2 + 1.1, h: .75, arch: true, ry: .9 }], o);
    for (const x of [x0 + t / 2, x1 - t / 2]) W(x, z0 + t, x, z1 - t, t, top, [{ at: zc - .2, w: .8, y: y2 + 1, h: 1, arch: true }], o);
    for (const x of [32.1, 33.9]) column(P, 'marble', x, y2 + 1.1, z1 - .45, 1.35, .09, 'upper');                // the wide window of the upper room, on two small columns
    box(P, 'marble', 'upper', 31.3, y2 + 2.42, z1 - .6, 34.7, y2 + 2.56, z1 - .3);
    for (const [x, z] of [[29.2, 0], [31.3, 0], [32.1 - .3, 1], [34.7, 1]]) box(P, 'wall', 'base', x - .3, 0, z ? z1 - t - .35 : z0 + t, x + .3, y2 - .3, z ? z1 - t : z0 + t + .35);
    for (const x of [30.5, 35.8]) W(x, z0 + t, x, z1 - t, .3, y2 - .2, [{ at: zc + .6, w: 1, y: .02, h: 1.9 }], { ...o, mat: 'wood', y0: 0 });
    W(35.8, z0 + t, 35.8, z1 - t, .2, top - .1, [{ at: zc + .6, w: 1, y: y2 + .02, h: 1.9 }], { part: P, mat: 'wood', role: 'upper', y0: y2 });
    box(P, 'floor', 'base', x0 + .3, -1, z0 + .3, x1 - .3, 0, z1 - .3);
    for (let x = x0 + t + .4; x < x1 - t; x += 1.1) box(P, 'wood', 'upper', x, y2 - .3, z0 + .5, x + .2, y2 - .07, z1 - .5);
    box(P, 'plank', 'upper', x0 + .5, y2 - .07, z0 + .5, x1 - .5, y2, z1 - .5);
    const yR = gable(P, 'x', x0 - .4, x1 + .4, zc, half, top);
    for (const x of [x0, x1 - t]) gableEnd(P, 'wall', 'x', x, x + t, zc, half, top, yR);
    // stairs, hearth, table; upstairs a bed, a desk and the abbot's chair
    { const q = [[38.7, 0], [36.3, 0]]; for (let i = 0; i < 12; i++) q.push([36.3 + i * .2, .283 * (i + 1)], [36.5 + i * .2, .283 * (i + 1)]); prism(P, 'wood', 'base', 'z', q, z0 + t + .05, z0 + t + 1); }
    { const on = at(P, 'base', x0 + t + .1, 0, zc); on('stone', B(1, .25, 1.6, .4)); on('stone', B(.5, 1.5, .3, .15, .25, -.8)); on('stone', B(.5, 1.5, .3, .15, .25, .8)); on('clay', B(.6, .3, 1.9, .2, 1.45)); for (const k of [-.2, 0, .2]) on('dark', new THREE.CylinderGeometry(.06, .06, .7, 8).rotateZ(Math.PI / 2).translate(.45, .32, k)); }
    { const on = at(P, 'base', 33.2, 0, zc - .3); on('wood', B(2.4, .06, .9, 0, .72)); for (const a of [-1, 1]) { on('wood', B(.09, .72, .7, a * 1)); on('wood', B(2.2, .05, .32, 0, .42, a * .8)); for (const b of [-1, 1]) on('wood', B(.06, .42, .28, b * .95, 0, a * .8)); } for (const X of [-.7, 0, .7]) { on('clay', C(.13, .07, .07, X, .78, .1)); on('clay', C(.04, .05, .1, X + .2, .78, -.15)); } on('clay', C(.07, .11, .26, .35, .78, -.05)); }
    { const on = at(P, 'upper', 38, y2, zc - 1); on('wood', B(1, .4, 2)); on('page', B(.94, .1, 1.9, 0, .4)); on('blue', B(.97, .05, 1.2, 0, .48, .35)); on('wood', B(1, .9, .07, 0, 0, -1)); }
    { const on = at(P, 'upper', 32.6, y2, zc + .3); on('wood', B(1.5, .05, .75, 0, .75)); for (const a of [-1, 1]) on('wood', B(.08, .75, .6, a * .65)); openBook(on, 0, .8, 0, 1); on('bronze', C(.03, .07, .24, .6, .8)); on('page', C(.02, .02, .16, .6, 1.04)); on('wood', B(.65, .45, .55, 0, 0, -.8)); on('wood', B(.65, .8, .07, 0, .45, -1.05)); on('red', B(.55, .05, .48, 0, .45, -.78)); }
    shell('x', x0, x1, zc, half, top, yR, groundAt(33, zc));
  }

  /* ============================== THE MONKS' DWELLINGS ==============================
     The excavators describe a long building with a double arcade on its south side and compare it with houses that have
     galleries one above the other. Cells on both floors, a gallery in front of each. */
  {
    const P = 'dwellings', { x0, x1, z0, z1, y2, front } = CELLS, t = .9, top = 6.4, o = { part: P }, zc = (z0 + z1) / 2, half = (z1 - z0) / 2, cuts = [45.1, 50, 54.6, 58.5];
    const edge = [x0 + t, ...cuts, x1 - t], mid = [...Array(5)].map((_, i) => (edge[i] + edge[i + 1]) / 2), up = a => a.map(h => ({ ...h, y: h.y + y2 }));
    const fr = mid.flatMap((x, i) => [i ? { at: x - .8, w: .95, y: .02, h: 1.75, arch: true } : null, { at: i ? x + .9 : x, w: .6, y: 1.3, h: .6, arch: true }]).filter(Boolean), bk = mid.map(x => ({ at: x, w: .6, y: 1.5, h: .6, arch: true }));
    W(x0, z1 - t / 2, x1, z1 - t / 2, t, top, [...fr, ...up(fr)], o);
    W(x0, z0 + t / 2, x1, z0 + t / 2, t, top, up(bk), o);
    W(x0 + t / 2, z0 + t, x0 + t / 2, z1 - t, t, top, [], o); W(x1 - t / 2, z0 + t, x1 - t / 2, z1 - t, t, top, [], o);
    for (const x of cuts) { for (const s of [-1, 1]) box(P, 'wall', 'base', x - .3, 0, s < 0 ? z0 + t : z1 - t - .4, x + .3, y2 - .3, s < 0 ? z0 + t + .4 : z1 - t); }
    const inner = x => x === cuts[0] ? [{ at: zc + .8, w: .9, y: .02, h: 1.8 }] : [];   // the stairs stand before the first cell: its door is in the side wall
    for (const x of cuts) { W(x, z0 + t, x, z1 - t, .2, y2 - .2, inner(x), { part: P, mat: 'wood', y0: 0 }); W(x, z0 + t, x, z1 - t, .2, top - .1, inner(x).map(h => ({ ...h, y: y2 + .02 })), { part: P, mat: 'wood', role: 'upper', y0: y2 }); }
    box(P, 'floor', 'base', x0 + .3, -1, z0 + .3, x1 - .3, 0, z1 - .3); box(P, 'stone', 'base', x0, -.8, z1, x1, 0, front + .8);
    for (let x = x0 + t + .3; x < x1 - t; x += 1.05) box(P, 'wood', 'upper', x, y2 - .3, z0 + .5, x + .2, y2 - .07, z1 - .5);
    box(P, 'plank', 'upper', x0 + .5, y2 - .07, z0 + .5, x1 - .5, y2, z1 - .5);
    const yR = gable(P, 'x', x0 - .35, x1 + .35, zc, half, top);
    for (const x of [x0, x1 - t]) gableEnd(P, 'wall', 'x', x, x + t, zc, half, top, yR);
    // the double arcade: wide stone arches below, a row of small ones above
    const n = 6, bay = (x1 - x0) / n, m = 12, b2 = (x1 - x0) / m;
    W(x0, front, x1, front, .7, y2 - .28, [...Array(n)].map((_, i) => ({ at: x0 + bay * (i + .5), w: bay - .75, y: 0, h: 1.5, arch: true, ry: 1.15 })), { ...o, y0: -.6 });
    W(x0, front, x1, front, .4, 5.72, [...Array(m)].map((_, i) => ({ at: x0 + b2 * (i + .5), w: b2 - .34, y: y2 + .95, h: .62, arch: true, ry: .62 })), { ...o, role: 'upper', y0: y2 - .28 });
    for (let x = x0 + .5; x < x1 - .3; x += 1.05) if (x > SX1) box(P, 'wood', 'upper', x, y2 - .25, z1 - .1, x + .18, y2 - .06, front - .2); else box(P, 'wood', 'upper', x, y2 - .25, z1 + 1, x + .18, y2 - .06, front - .2);
    box(P, 'plank', 'upper', x0 + .02, y2 - .06, z1 + 1, x1 - .02, y2, front - .2); box(P, 'plank', 'upper', SX1, y2 - .06, z1 + .01, x1 - .02, y2, z1 + 1);
    slab(P, 'tile', 'roof', [[x0 - .35, 6.3, z1 - .1], [x1 + .35, 6.3, z1 - .1], [x1 + .35, 5.62, front + .75], [x0 - .35, 5.62, front + .75]]);
    for (let x = x0 + .2; x < x1; x += 1.6) prism(P, 'wood', 'roof', 'x', zs([[z1, 5.98], [front + .6, 5.42], [front + .6, 5.56], [z1, 6.12]]), x, x + .14);
    // stairs along the house wall, and the rail round their opening
    { const k = 15, a = x0 + .25, dx = (SX1 - a) / k; for (let i = 1; i <= k; i++) box(P, 'wood', 'base', a + (i - 1) * dx, i * y2 / k - .06, z1 + .06, a + i * dx + .04, i * y2 / k, z1 + .96);
      for (const z of [z1 + .02, z1 + .92]) prism(P, 'wood', 'base', 'z', [[a - .1, 0], [a + .3, 0], [SX1, y2 - .4], [SX1, y2 - .02], [SX1 - .15, y2 - .02]], z, z + .07);
      for (let x = a; x < SX1; x += .85) box(P, 'wood', 'upper', x, y2, z1 + 1, x + .07, y2 + .9, z1 + 1.07); box(P, 'wood', 'upper', a, y2 + .84, z1 + .99, SX1 - .7, y2 + .92, z1 + 1.08); }
    // a cell: bed, chest, stool, a shelf with an icon and a book
    for (const role of ['base', 'upper']) mid.forEach((x, i) => {
      const y = role === 'base' ? 0 : y2, on = at(P, role, x, y, z0 + t), w = (edge[i + 1] - edge[i]) / 2;
      const two = w > 2 ? [-1, 1] : [1];
      for (const s of two) { const X = s * (w - .62); on('wood', B(.85, .36, 1.9, X, 0, 1.1)); on('straw', B(.8, .1, 1.82, X, .36, 1.1)); on(['leather', 'blue', 'green', 'ochre'][(i + (s > 0)) % 4], B(.83, .05, 1.2, X, .44, 1.4)); on('page', B(.5, .09, .3, X, .46, .36)); }
      on('wood', B(.8, .42, .45, 0, 0, .3)); on('dark', B(.84, .05, .49, 0, .42, .3)); on('wood', B(.6, .04, .2, -.8, 1.45, .12)); on('ochre', B(.2, .28, .03, -.9, 1.49, .06)); on('red', B(.13, .2, .01, -.9, 1.53, .08)); closedBook(on, -.62, 1.49, .12, .14, .18, .05);
      stool(on, 0, 1.5); on('clay', C(.07, .1, .22, .1, .47, .3));
    });
    shell('x', x0, x1, zc, half, top, yR); line([x0, 0, front], [x0, 5.5, front], [x1, 5.5, front], [x1, 0, front]); line([x0, y2, front], [x1, y2, front]); for (const x of [x0, x1]) line([x, 5.5, front], [x, top, z1]);
  }

  /* ============================== THE COVERED WALKS ============================== roofs on arches along the yard; the small cells are on the sketch, their use is unknown */
  {
    const P = 'walk', o = { part: P, y0: -.6 }, ax0 = 25.05, ax1 = 39.45, ax2 = CELLS.x0 - .02, z = CELLS.front, zf = 9.9;
    const row = (a, b, n, w) => [...Array(n)].map((_, i) => ({ at: a + (b - a) * (i + .5) / n, w, y: 0, h: 1.3, arch: true, ry: .95 }));
    // in front of the abbot's house: two rows of supports, small cells on the south side
    box(P, 'stone', 'base', ax0, -.8, ABBOT.z1 - .02, ax2, 0, z + .6); box(P, 'stone', 'base', ax0, -.8, z + .6, ax1, -.01, zf + .5); box(P, 'stone', 'base', ax0, -.8, zf + .5, 29.4, -.1 + .03, zf + .9);
    W(ax0, z, ax2, z, .5, 2.95, row(ax0, ax2, 6, 2), o);
    for (const x of [25.4, 27.5]) column(P, 'stone', x, 0, zf, 2.42, .15); box(P, 'wood', 'roof', ax0, 2.42, zf - .13, 29.6, 2.64, zf + .13);
    W(29.5, zf, ax1, zf, .4, 2.5, [30.8, 33.15, 35.5, 37.9].map(x => ({ at: x, w: .5, y: 1.2, h: .45, arch: true })), o);
    W(29.5, 8.35, ax1, 8.35, .4, 2.7, [30.8, 33.15, 35.5, 37.9].map(x => ({ at: x, w: .8, y: 0, h: 1.65, arch: true })), o);
    for (const x of [29.7, 32, 34.3, 36.7, 39.25]) W(x, 8.55, x, zf - .2, .35, 2.5, [], o);
    for (const x of [30.8, 33.15, 35.5, 37.9]) { const on = at(P, 'base', x, 0, zf - .6); on('wood', B(.5, .4, .4, -.55)); on('clay', new THREE.LatheGeometry([[0, 0], [.13, 0], [.21, .11], [.22, .2], [.15, .33], [.1, .38], [.12, .42]].map(([a, b]) => new THREE.Vector2(a, b)), 16).translate(.55, 0, .05)); }
    slab(P, 'tile', 'roof', [[ax0, 3.72, ABBOT.z1], [ax1 + .1, 3.72, ABBOT.z1], [ax1 + .1, 2.62, zf + .6], [ax0, 2.62, zf + .6]]);
    slab(P, 'tile', 'roof', [[ax1, 3.56, ABBOT.z1], [ax2, 3.56, ABBOT.z1], [ax2, 3.02, z + .6], [ax1, 3.02, z + .6]]);
    // in front of the antechamber
    box(P, 'stone', 'base', -7.4, -.8, 7.58, .02, -.01, 11.95);
    W(-7.4, 11.5, .02, 11.5, .6, 2.85, row(-7.4, .02, 3, 1.75), o);
    slab(P, 'tile', 'roof', [[-7.5, 3.75, 7.6], [0, 3.75, 7.6], [0, 2.9, 12.1], [-7.5, 2.9, 12.1]]);
    for (const [a, b, c, d, e] of [[ax0, ax1, zf, ABBOT.z1, 3.7], [-7.4, 0, 11.5, 7.6, 3.7]]) { line([a, 0, c], [a, 2.7, c], [b, 2.7, c], [b, 0, c]); for (const x of [a, b]) line([x, 2.7, c], [x, e, d]); line([a, e, d], [b, e, d]); }
  }

  /* ============================== THE STOREHOUSES ============================== one wide room with a small square one by the north wall (the sketch) */
  {
    const P = 'stores', { x0, x1, z0, z1 } = STORES, t = .9, top = 4.3, o = { part: P }, zc = (z0 + z1) / 2, half = (z1 - z0) / 2;
    W(x0 + t, z0 + t / 2, x1, z0 + t / 2, t, top, [64, 74, 77].map(x => ({ at: x, w: .6, y: 2.5, h: .6, arch: true })), o);
    W(x0, z1 - t / 2, x1, z1 - t / 2, t, top, [{ at: 72.5, w: 2.4, y: .02, h: 1.7, arch: true, ry: 1 }, ...[63.3, 66.3, 69.3, 76, 78].map(x => ({ at: x, w: .6, y: 1.9, h: .6, arch: true }))], o);
    W(x0 + t / 2, CELLS.z1, x0 + t / 2, z1 - t, t, top, [{ at: 5.35, w: 1, y: .02, h: 1.8, arch: true }], o);   // from the gallery of the dwellings
    W(x1 - t / 2, z0 + t, x1 - t / 2, z1 - t, t, top, [{ at: zc, w: .6, y: 2.5, h: .6, arch: true }], o);
    for (const x of [67.2, 70.3]) W(x, z0 + t, x, .85, .7, 3.4, [], o); W(67.55, .5, 69.95, .5, .7, 3.4, [{ at: 68.75, w: .9, y: .02, h: 1.75, arch: true }], o);
    W(67.5, 3.6, 67.5, z1 - t, .6, 3, [], o);                                                                    // the short cross wall
    box(P, 'floor', 'base', x0 + .3, -1, z0 + .3, x1 - .3, 0, z1 - .3); box(P, 'stone', 'base', 71, -.6, z1, 74, -.02, z1 + .9);
    for (const x of [64.2, 70.6, 73.6, 76.6]) { box(P, 'stone', 'base', x - .25, 0, zc - .05, x + .25, .3, zc + .45); box(P, 'wood', 'base', x - .13, .3, zc + .07, x + .13, top + .1, zc + .33); }
    const yR = gable(P, 'x', x0 + .36, x1 + .35, zc, half, top);
    gableEnd(P, 'wall', 'x', x0 + .1, x0 + t - .1, zc, half, top, yR); gableEnd(P, 'wall', 'x', x1 - t, x1, zc, half, top, yR);
    for (const x of [64.2, 70.6, 73.6, 76.6]) { box(P, 'wood', 'roof', x - .11, top - .25, z0 + .3, x + .11, top, z1 - .3); box(P, 'wood', 'roof', x - .1, top, zc - .1, x + .1, yR - .1, zc + .1); for (const s of [-1, 1]) prism(P, 'wood', 'roof', 'x', zs([[zc, yR - .2], [zc + s * (half - .4), top - .02], [zc + s * (half - .4), top + .16], [zc, yR - .03]]), x - .1, x + .1); }
    // big jars, barrels, sacks, firewood, a hand mill, an anvil by a small forge (a forge was found somewhere in the monastery)
    const jar = (x, z, k) => { const on = at(P, 'base', x, 0, z); on('clay', new THREE.LatheGeometry([[0, 0], [.55, 0], [.95, .55], [1, 1], [.72, 1.7], [.42, 2], [.5, 2.15], [0, 2.16]].map(([a, b]) => new THREE.Vector2(a * k, b * k)), 20)); on('wood', C(.46 * k, .46 * k, .04, 0, 2.17 * k, 0, 18)); };
    for (let i = 0; i < 6; i++) jar(75.2 + (i % 3) * 1.25, -1.6 + Math.floor(i / 3) * 1.25, .5 + rand() * .1);
    for (let i = 0; i < 4; i++) { const on = at(P, 'base', 62.9 + i * 1.02, 0, -1.7); on('wood', new THREE.LatheGeometry([[0, 0], [.36, 0], [.44, .5], [.36, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 18)); for (const y of [.16, .78]) on('iron', C(.405, .405, .07, 0, y, 0, 18)); }
    for (let i = 0; i < 7; i++) put(P, 'skin', 'base', new THREE.SphereGeometry(.34, 14, 10).scale(1, 1.25, .8).translate(77.9 - (i % 4) * .72 - XC, .36 + (i > 3) * .55, 5.2 - (i > 3) * .1 - ZC));
    for (let i = 0; i < 24; i++) { const r = Math.floor(i / 8); put(P, 'dark', 'base', new THREE.CylinderGeometry(.11, .11, 1.1, 8).rotateX(Math.PI / 2).translate(68.3 + (i % 8) * .23 + (r % 2) * .11 - XC, .11 + r * .2, 5.3 - ZC)); }
    { const on = at(P, 'base', 65.6, 0, 1.9); on('stone', C(.5, .55, .55, 0, 0, 0, 24)); on('marble', C(.42, .42, .16, 0, .55, 0, 24)); on('wood', C(.02, .02, .25, .3, .71)); }
    { const on = at(P, 'base', 63, 0, 5.2); on('stone', B(1.1, .8, .9)); on('dark', B(.6, .06, .5, 0, .8)); on('red', B(.3, .04, .25, 0, .85)); on('wood', C(.2, .24, .55, 1.3)); on('iron', B(.5, .18, .2, 1.3, .55)); on('iron', B(.24, .06, .24, 1.3, .73)); }
    shell('x', x0, x1, zc, half, top, yR);
  }

  /* ============================== THE WALL ROUND THE MONASTERY ==============================
     Traced by the excavators on the north and the east; whether it went all the way round is not known. The east wall is on
     the sketch; on the north the sketch has a dashed line. */
  {
    const P = 'enclosure', o = { part: P, y0: -1.6 }, h = 3, ex = 79.7, ez = 19.8, nz = -2.95;
    const cap = (pts, w = .62) => { for (const s of [-1, 1]) slab(P, 'tile', 'roof', pts(0, .34).concat(pts(s * w, .1).reverse()), .1); };
    W(ex, STORES.z1, ex, ez, .9, h, [{ at: 12.9, w: 2.2, y: -.08, h: 1.5, arch: true }], o); cap((d, y) => [[ex + d, h + y, STORES.z1], [ex + d, h + y, ez + .1]]);
    for (let z = 8.3; z < ez; z += 2.8) if (Math.abs(z - 12.9) > 1.3) box(P, 'wall', 'base', ex + .45, -1, z - .35, ex + .95, h - .4, z + .35);
    const top = 3.3;
    for (const [a, b] of [[A_W, 41.2]]) { W(a, nz, b, nz, .8, top, [], o); cap((d, y) => [[a, top + y, nz + d], [b, top + y, nz + d]]); }
    line([ex, 0, STORES.z1], [ex, h, STORES.z1], [ex, h, ez], [ex, 0, ez]); line([A_W, .2, nz], [A_W, top, nz], [41.2, top, nz]);
  }
  return outline;
}
