/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Roman Thermae of Odessos — the site today: the ruins, the church of St. Atanas (outside only) and the houses round it.
// Same plan coordinates as thermae.js (x east of the axis, z south of the north face; world Z = z − ZC, y = 0 the bath
// floor). Sources, and which numbers are estimates: documentation/varna-thermae-sources.md, "The site today".
//   ruins   the walls of the model on their plan, broken off at a height read from photos and from the shadows in a
//           satellite picture (±1–2 m): a height field (heightAt), so walls that meet break off together
//   church  the outline is surveyed (OpenStreetMap), the heights are read from photos (±1–1.5 m)
//   houses  plain blocks: they give the scale of the town and stay quiet beside the ruins and the church
import * as THREE from 'three';
import { mergeBufferGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3 } from '../../assets/js/explorer/geometry.js';
import { HOUSES, STREETS } from './today-map.js';

const ZC = 34;

/* =====================================================================
   HELPERS
   ===================================================================== */
// repeatable random numbers and smooth noise from a place
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = t => t * t * (3 - 2 * t), step01 = (a, b, v) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
function inside(P, x, z) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; }
  return c;
}
function edgeDistance(P, x, z) {
  let m = 1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    m = Math.min(m, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return m;
}
const prep = g => {
  const h = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
  if (!h.attributes.normal) h.computeVertexNormals();
  return h;
};
// Collects flat quads and triangles, each facing the way of its hint.
function faces() {
  const pos = [], nrm = [], n = new V3(), e = new V3();
  const tri = (a, b, c, hint) => {
    n.copy(b).sub(a).cross(e.copy(c).sub(a)); if (n.lengthSq() < 1e-10) return;
    n.normalize(); const f = n.dot(hint) >= 0; if (!f) n.negate();
    for (const p of f ? [a, b, c] : [a, c, b]) { pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); }
  };
  return { tri, quad: (a, b, c, d, hint) => { tri(a, b, c, hint); tri(a, c, d, hint); }, geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g;
  } };
}
const UPV = new V3(0, 1, 0), DOWNV = new V3(0, -1, 0);

/* =====================================================================
   GROUND: the excavated site lies at the bath floor; the town round it stands higher: 1.4 m at the
   north-west corner, 3 m at the southern street (measured in the owner's photos, ±0.5–1 m; the east side is a guess)
   ===================================================================== */
const PIT = [[-53, -1.2], [46, -.6], [51, 8], [57.5, 57], [40, 58.8], [22, 58.2], [18.4, 80], [1.2, 78], [4, 55], [-2, 47.6], [-58, 49.6], [-60, 40]];
const town = z => z < 0 ? 1.4 : z < 50 ? 1.4 + z * .034 : z < 70 ? 3.1 + (z - 50) * .04 : z < 110 ? 3.9 : Math.max(3.9 - (z - 110) * .03, -2);
export function todayGround(x, z) {
  const d = edgeDistance(PIT, x, z), k = inside(PIT, x, z) ? 0 : step01(0, 2.8, d);
  return town(z) * k + (1 - k) * (noise(x * .35, z * .35) - .5) * .16;
}

/* =====================================================================
   RUINS
   ===================================================================== */
// Where the walls stand high: [x, z, height, radius], heights above the grass inside the ruins, measured in the owner's
// photos (±10–15 %): the mass at the hall's south wall, the west ends of the walls round the hall, the south-west stub;
// the rest is estimated. The "Roman Tower" is a solid of its own (TOWER).
const HIGH = [[-19.3, 21.4, 11.4, 3], [-24.5, 20.6, 5, 4], [-34.4, 20.6, 5, 3.4], [-30.2, 19, 5.3, 4.2], [-30.2, 7, 5.9, 3.4], [-40.8, 46, 6.9, 3.4], [-10, 20.6, 4.8, 6], [-39.6, 31, 4.2, 4], [-28, 6, 4.4, 5], [-2, 6, 4.8, 8], [30, 16, 4.2, 5], [17, 43, 3.9, 4]];
// The "Roman Tower", the pier at the north-west corner of the west apodyterium: [height, x from, to, z from, to]
const TOWER = [[-.4, -42.3, -36.9, 19.4, 30.4], [3, -42.1, -37, 19.6, 30], [7, -42, -37.3, 19.8, 29.6], [9.8, -42, -37.5, 19.9, 28.9], [10.8, -41.9, -37.7, 20.2, 28.2], [12.3, -41.6, -38, 20.6, 27.4], [14, -41.3, -38.4, 21, 26.4], [14.5, -41, -38.7, 21.5, 25.6]];
function heightAt(x, z) {
  let h = x < -38.4 && z < 19.3 ? (x < -42 && z < 12 ? 1.4 : 1) : z < 4.5 ? .75 : Math.abs(x) > 42 ? .8 : z > 45 ? 1.9 : z < 9 ? 3.7 : x > 21 ? 2.5 : 3.1;
  const n = noise(x * .3 + 9, z * .3), m = noise(x * .9, z * .9 + 5), k = noise(x * 2.1 + 3, z * 2.1);
  for (const [a, b, top, r] of HIGH) {   // stumps with steep, stepped sides, not peaks
    const d = Math.hypot(x - a, z - b) / r + (m - .5) * .45;
    h = Math.max(h, top * (1 - .3 * step01(.55, .8, d) - .3 * step01(.95, 1.15, d) - .4 * step01(1.35, 1.7, d)));
  }
  const y = h * (.88 + .2 * n) + (m - .5) * Math.min(.7, h * .22), c = .3;   // broken along the courses: mostly flat, with steps
  return Math.max(.25, (Math.floor(y / c) + step01(.55, 1, y / c - Math.floor(y / c))) * c + (k - .5) * .12);
}
function buildRuins(add) {
  const F = faces(), P = (x, y, z) => new V3(x, y, z - ZC);
  // A broken wall along a path of thickness t: thin columns, each with its own uneven top. holes: [{ s, w, h, arch }]
  // (s along the path): an opening stays where the wall still stands above it, else it is a gap.
  function wall(at, L, t, holes = []) {
    const cuts = [0, L], hs = holes.map(o => {
      const [x, z] = at(o.s), r = o.arch ? o.w / 2 : 0; cuts.push(o.s - o.w / 2, o.s + o.w / 2);
      return { ...o, r, kept: heightAt(x, z) > o.h + r + .45 };
    });
    for (let s = .45; s < L; s += .45) if (!cuts.some(c => Math.abs(c - s) < .16)) cuts.push(s);
    cuts.sort((a, b) => a - b);
    const col = s => {
      const [x, z, nx, nz] = at(s), p = [-1, 0, 1].map(k => [x + nx * k * t / 2, z + nz * k * t / 2]);
      return { n: new V3(nx, 0, nz), d: new V3(nz, 0, -nx), p, y: p.map(([a, b], k) => heightAt(a, b) + (k === 1 ? .12 : 0)), x, z };
    };
    let last = null, lastOpen = null;
    const end = (c, y0, hint) => { F.quad(P(...ins(c.p[0], y0)), P(...ins(c.p[2], y0)), P(...ins(c.p[2], c.y[2])), P(...ins(c.p[0], c.y[0])), hint); F.tri(P(...ins(c.p[0], c.y[0])), P(...ins(c.p[1], c.y[1])), P(...ins(c.p[2], c.y[2])), hint); };
    for (let i = 0; i < cuts.length - 1; i++) {
      const s0 = Math.max(0, cuts[i]), s1 = Math.min(L, cuts[i + 1]), sm = (s0 + s1) / 2; if (s1 - s0 < .01) continue;
      const a = col(s0), b = col(s1), hole = hs.find(o => Math.abs(sm - o.s) < o.w / 2), along = new V3(b.x - a.x, 0, b.z - a.z).normalize();
      const [mx, mz] = at(sm), gone = !inside(PIT, mx, mz) || (hole && !hole.kept);
      if (gone) { if (last) end(last, lastOpen ?? -.4, along); last = null; continue; }
      const sill = s => hole ? hole.h + Math.sqrt(Math.max(0, hole.r ** 2 - (s - hole.s) ** 2)) : -.4, ya = sill(s0), yb = sill(s1);
      if (!last) end(a, ya, along.clone().negate());
      else if (!!hole !== (lastOpen !== null)) F.quad(P(...ins(a.p[0], -.4)), P(...ins(a.p[2], -.4)), P(...ins(a.p[2], hole ? ya : lastOpen)), P(...ins(a.p[0], hole ? ya : lastOpen)), hole ? along : along.clone().negate());   // jamb
      for (const [k, sg] of [[0, -1], [2, 1]]) F.quad(P(...ins(a.p[k], ya)), P(...ins(b.p[k], yb)), P(...ins(b.p[k], b.y[k])), P(...ins(a.p[k], a.y[k])), a.n.clone().multiplyScalar(sg));
      for (const k of [0, 1]) F.quad(P(...ins(a.p[k], a.y[k])), P(...ins(b.p[k], b.y[k])), P(...ins(b.p[k + 1], b.y[k + 1])), P(...ins(a.p[k + 1], a.y[k + 1])), UPV);
      if (hole) F.quad(P(...ins(a.p[0], ya)), P(...ins(a.p[2], ya)), P(...ins(b.p[2], yb)), P(...ins(b.p[0], yb)), DOWNV);
      last = b; lastOpen = hole ? yb : null;
    }
    if (last) end(last, lastOpen ?? -.4, new V3(...dirAt(at, L)));
  }
  const ins = ([x, z], y) => [x, y, z];
  const dirAt = (at, L) => { const [a, b] = at(L - .1), [c, d] = at(L); return [c - a, 0, d - b]; };
  // straight wall a→b; doors: [[place along the wall's own axis, width, height, arch?]]
  const W = (ax, az, bx, bz, t, doors = []) => {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, alongX = Math.abs(dx) > Math.abs(dz);
    wall(s => [ax + dx * s, az + dz * s, -dz, dx], L, t, doors.map(([p, w, h, arch = true]) => ({ s: alongX ? (p - ax) / dx : (p - az) / dz, w, h, arch })));
  };
  const ring = (cx, cz, r, t, a0, a1, wins = []) => wall(s => { const a = a0 + s / r; return [cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }, (a1 - a0) * r, t, wins);

  W(-31.2, .4, 31.2, .4, .8); W(-31.2, 6, 31.2, 6, 1.6);
  for (let k = -5; k <= 5; k++) W(k * 4.8, .8, k * 4.8, 5.3, .6);
  W(-16.5, 20.5, 16.5, 20.5, 1.8, [[-10.5, 3.6, 3], [10.5, 3.6, 3]]);
  W(-16.5, 32.3, 16.5, 32.3, 1.8, [[-8.25, 4, 3], [8.25, 4, 3]]);
  W(-21.7, 44.1, 21.7, 44.1, 1.8, [[-15.5, 2, 2.6], [-5, 3.4, 3], [5, 3.4, 3], [15.5, 2, 2.6]]);
  for (const s of [-1, 1]) {
    const X = x => s * x;
    W(X(-40.7), .4, X(-31.2), .4, .8, [[X(-36), 3, 3]]);
    W(X(-40), .4, X(-40), 20.5, 1.4, [[14, 2.4, 2.4]]);
    W(X(-30), .4, X(-30), 20.5, 2.4, [[13, 4, 3.6]]);
    W(X(-40.7), 20.5, X(-16.5), 20.5, 2.1, [[X(-35), 2.8, 1.9], [X(-22.6), 3, 2.6]]);
    W(X(-38.5), 20.5, X(-38.5), 44.1, 2.4, [[28, 2.6, 2.2]]);
    W(X(-19.1), 20.5, X(-19.1), 44.1, 4.6, [[33.25, 7, 5]]);
    W(X(-42), 44.1, X(-21.7), 44.1, 1.8, [[X(-35.5), 2.4, 2.2], [X(-25), 2.4, 2.2]]);
    W(X(-41), 43.2, X(-41), 60.6, 1.8); W(X(-29.75), 45, X(-29.75), 60.6, 1.5, [[52, 1.6, 2]]); W(X(-19.75), 45, X(-19.75), 60.6, 1.5, [[52, 1.6, 2]]);
    W(X(-8.1), 45, X(-8.1), 60.6, 1.2, [[53.75, 8, 3]]); W(X(-11.25), 45, X(-11.25), 60.6, 1.5);
    W(X(-46.1), 2.2, X(-46.1), 43.5, .8, [10, 18, 24, 33, 38].map(z => [z, 2, 2, false]));
    for (const z of [2.2, 7.9, 12.6, 15.4, 21, 26.5, 29.5, 35.3, 40.8, 43.5]) W(X(-45.7), z, X(-40.2), z, .6);
  }
  ring(0, 60, 7.15, 1.3, .15, 1.75); ring(0, 60, 11.6, 1.2, .45, 1.45);   // what the excavation south of the caldarium shows of its apse and of the terrace round it
  { // the Roman Tower: rings of a rounded, weathered block, one every half metre
    const N = 36, rows = [], at = y => { let i = 0; while (i < TOWER.length - 2 && y > TOWER[i + 1][0]) i++; const a = TOWER[i], b = TOWER[i + 1], k = (y - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * k); };
    for (let y = -.4; y < 14.6; y += .5) {
      const [, x0, x1, z0, z1] = at(Math.min(y, 14.5)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      rows.push(Array.from({ length: N }, (_, i) => {
        const a = (i + .5) / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(q), 7), -1 / 7);
        const rough = (noise(i * .55 + 3, y * .8) - .5) * (y > 9.5 ? .7 : .34) + (noise(i * 1.7, y * 2.3 + 9) - .5) * .2, gap = i === 21 || i === 20 ? (y > 2.5 && y < 9 ? -.45 : 0) : 0;   // the dark cleft in the west face
        const k = e * (1 + (rough + gap) / 2.5); return [cx + c * k * (x1 - x0) / 2, cz + q * k * (z1 - z0) / 2, y > 13.5 ? y + (noise(i * .8, 4) - .5) * .7 : y];
      }));
    }
    const V = ([x, z, y]) => P(x, y, z), top = rows[rows.length - 1], mid = V([-39.8, 23.6, 14.6]);
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = (i + 1) / N * Math.PI * 2; F.quad(V(rows[r][i]), V(rows[r][j]), V(rows[r + 1][j]), V(rows[r + 1][i]), new V3(Math.cos(a), .15, Math.sin(a))); }
    for (let i = 0; i < N; i++) F.tri(V(top[i]), V(top[(i + 1) % N]), mid, UPV);
    add('trim', new THREE.BoxGeometry(.5, 4.6, .85).rotateX(-.05).translate(-42, 5.1, 21.4 - ZC));   // the modern concrete support
  }
  add('ruin', F.geo());

  // loose stones: the heaps in the two apodyteria and the rows of carved blocks along the east side
  const B = [], block = (x, z, a, b, c, yaw, y = 0) => B.push(prep(new THREE.BoxGeometry(a, b, c).rotateX((hash(x, z) - .5) * .3).rotateY(yaw).translate(x, y + b * .38 + todayGround(x, z), z - ZC)));
  const heap = (cx, cz, rx, rz, n) => { for (let i = 0; i < n; i++) { const a = hash(i, cx) * 6.283, r = Math.sqrt(hash(i, cz)), k = .35 + hash(i, 3) * .6; block(cx + Math.cos(a) * r * rx, cz + Math.sin(a) * r * rz, k * 1.3, k * .7, k, hash(i, 7) * 3, (1 - r) * .35); } };
  heap(-29, 33, 2.3, 2.6, 46); heap(29.4, 30.5, 5.4, 4.6, 120);
  for (let i = 0; i < 84; i++) { const v = hash(i, 21), x = 49.2 + v * 6 + (hash(i, 5) - .5) * 5.4, z = 6 + v * 49 + (hash(i, 8) - .5) * 5, k = .5 + hash(i, 9) * .8; block(x, z, k * 1.5, k * .7, k * .8, 1.45 + (hash(i, 2) - .5) * .9); }
  add('stone', mergeBufferGeometries(B));
}

/* =====================================================================
   PROTECTIVE ROOFS over parts of the ruins: the glazed one on the west, the red ribbed one by the church
   ===================================================================== */
function buildCovers(add) {
  const box = (mat, w, h, d, x, y, z) => add(mat, new THREE.BoxGeometry(w, h, d).translate(x, y, z - ZC));
  { // the glazed roof over the passage west of the shops: a row of low barrels side by side, a little askew (owner's photos)
    const x0 = -54.6, x1 = -46.7, z0 = 10.2, z1 = 42, n = 11, w = (z1 - z0) / n, y = 2.2, skew = x => (x - x1) * .3, rise = .5, seg = 8, F = faces();
    const p = (x, i, k, dy = 0) => new V3(x, y + dy + Math.sin(k / seg * Math.PI) * rise, z0 + (i + k / seg) * w + skew(x) - ZC);
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
      F.quad(p(x0, i, k), p(x1, i, k), p(x1, i, k + 1), p(x0, i, k + 1), UPV); F.quad(p(x0, i, k, -.05), p(x1, i, k, -.05), p(x1, i, k + 1, -.05), p(x0, i, k + 1, -.05), DOWNV);
    }
    add('cover', F.geo());
    const bar = Math.atan(.3), len = (x1 - x0) / Math.cos(bar);
    for (let i = 0; i <= n; i++) add('steel', new THREE.BoxGeometry(len, .12, .12).rotateY(-bar).translate((x0 + x1) / 2, y - .02, z0 + i * w + skew((x0 + x1) / 2) - ZC));
    for (const x of [x0, x1]) box('steel', .1, .12, z1 - z0, x, y - .04, (z0 + z1) / 2 + skew(x));
    for (const x of [x0 + .3, x1 - .3]) for (let i = 0; i <= n; i += 2) box('steel', .14, y + .3, .14, x, y / 2 - .15, z0 + Math.min(Math.max(i * w, .2), z1 - z0 - .2) + skew(x));
  }
  for (const [x0, x1, z0, z1, y, mat] of [[13.6, 25.6, 45.6, 58, 2.9, 'redCover']]) {
    const F = faces(), n = 16, p = (x, k) => new V3(x, y + (k ? .14 : 0), 0);   // a shallow sheet with ribs
    F.quad(new V3(x0, y, z0 - ZC), new V3(x1, y + .5, z0 - ZC), new V3(x1, y + .5, z1 - ZC), new V3(x0, y, z1 - ZC), UPV);
    F.quad(new V3(x0, y - .08, z0 - ZC), new V3(x1, y + .42, z0 - ZC), new V3(x1, y + .42, z1 - ZC), new V3(x0, y - .08, z1 - ZC), DOWNV);
    add(mat, F.geo());
    const tilt = Math.atan2(.5, x1 - x0), len = Math.hypot(x1 - x0, .5);
    for (let i = 0; i <= n; i++) add('steel', new THREE.BoxGeometry(len, .12, .14).rotateZ(tilt).translate((x0 + x1) / 2, y + .29, z0 + (z1 - z0) * i / n - ZC));
    for (const x of [x0 + .3, x1 - .3]) for (let i = 0; i <= 4; i++) { const h = y + (x > (x0 + x1) / 2 ? .45 : 0); box('steel', .12, h + .3, .12, x, h / 2 - .15, z0 + .2 + (z1 - z0 - .4) * i / 4); }
  }
}

/* =====================================================================
   CHURCH OF ST. ATANAS (1838) — the outside
   Local frame: x along the church to the east, z to the south, y = 0 its floor; then turned and set on its outline.
   ===================================================================== */
const CHURCH = { x: 42, z: 69.9, turn: -.0683, floor: 4.4 };   // middle of the outline (OpenStreetMap way 184546532), 3.9° off the baths
function buildChurch(addTo) {
  const m = new THREE.Matrix4().makeRotationY(CHURCH.turn).setPosition(CHURCH.x, CHURCH.floor, CHURCH.z - ZC);
  const add = (mat, g) => addTo(mat, prep(g).applyMatrix4(m));
  const box = (mat, x0, x1, y0, y1, z0, z1) => add(mat, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const WEST = -16.1, BX0 = -12.6, BX1 = 15.2, HW = 7, EAVE = 7, RIDGE = 9.9;   // narthex front, body from…to, half its width
  const NW = 9.1, NX = -3.6;                                                    // half the width of the narthex; how far its arms reach along the sides
  // stands an outline drawn in x (along the wall) and y on a wall: side 'w', 'e', 'n', 's'; at = the wall plane, out = depth outwards
  const stand = (g, side, at) => side === 'n' ? g.rotateY(Math.PI).translate(0, 0, at) : side === 's' ? g.translate(0, 0, at) : side === 'e' ? g.rotateY(Math.PI / 2).translate(at, 0, 0) : g.rotateY(-Math.PI / 2).translate(at, 0, 0);
  const U = (side, v) => side === 'n' || side === 'e' ? -v : v;   // the wall's own x for a place along the church (x or z)
  const shape = (u, w, y0, y1, arch) => { const s = new THREE.Shape(); s.moveTo(u - w / 2, y0); s.lineTo(u + w / 2, y0); s.lineTo(u + w / 2, y1); if (arch) s.absellipse(u, y1, w / 2, w / 2 * arch, 0, Math.PI, false); else s.lineTo(u - w / 2, y1); s.lineTo(u - w / 2, y0); return s; };
  const panel = (mat, side, at, v, w, y0, y1, arch, d) => add(mat, stand(new THREE.ExtrudeGeometry(shape(U(side, v), w, y0, y1, arch), { depth: d, bevelEnabled: false, curveSegments: 12 }), side, at));
  const win = (side, at, v, w, y0, y1, arch) => { panel('trim', side, at, v, w + .44, y0 - .2, y1 + (arch ? 0 : .22), arch, .07); panel('dark', side, at, v, w, y0, y1, arch, .1);
    for (let y = y0 + .3; y < y1; y += .32) panel('steel', side, at, v, w, y, y + .04, 0, .13); };

  // plinth of old stones, body, corner stones and cornice
  box('stone', WEST - .15, BX1 + .1, -2.6, 0, -HW - .1, HW + .1); box('stone', WEST - .15, NX + .1, -2.6, 0, -NW - .15, NW + .15);
  box('plaster', BX0, BX1 - .25, 0, EAVE, -HW, HW);
  box('facing', BX1 - .3, BX1, 0, EAVE, -HW - .06, HW + .06);   // the east front: dressed stone
  for (const s of [-1, 1]) box('trim', BX1 - .75, BX1 + .05, 0, EAVE, s * HW - .1, s * HW + .1);
  box('trim', BX0 - .12, BX1 + .14, EAVE - .32, EAVE - .14, -HW - .14, HW + .14); box('trim', BX0 - .26, BX1 + .28, EAVE - .14, EAVE + .04, -HW - .28, HW + .28);
  { // hipped tile roof
    const F = faces(), o = .55, y = EAVE + .04, x0 = BX0 - o, x1 = BX1 + o, z = HW + o, a = x0 + z * .98, b = x1 - z * .98;
    const c = [new V3(x0, y, -z), new V3(x1, y, -z), new V3(x1, y, z), new V3(x0, y, z)], r0 = new V3(a, RIDGE, 0), r1 = new V3(b, RIDGE, 0);
    F.quad(c[0], c[1], r1, r0, new V3(0, 1, -1)); F.quad(c[2], c[3], r0, r1, new V3(0, 1, 1)); F.tri(c[1], c[2], r1, new V3(1, 1, 0)); F.tri(c[3], c[0], r0, new V3(-1, 1, 0));
    F.quad(...c, DOWNV); add('tile', F.geo());
    for (const [p, q] of [[r0, r1], [c[0], r0], [c[3], r0], [c[1], r1], [c[2], r1]]) {   // ridge tiles
      const d = q.clone().sub(p), g = new THREE.CylinderGeometry(.13, .13, d.length(), 8);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, d.clone().normalize())); const c2 = p.clone().add(q).multiplyScalar(.5); add('tile', g.translate(c2.x, c2.y + .03, c2.z));
    }
    cross(r0.x, RIDGE + .1, 0, 1);
  }
  function cross(x, y, z, k) { box('dark', x - .035, x + .035, y, y + 1.05 * k, z - .035, z + .035); box('dark', x - .03, x + .03, y + .62 * k, y + .69 * k, z - .3 * k, z + .3 * k); }

  // windows: small square ones above, arched ones below (north and south), three above the narthex and the apses
  for (const side of ['n', 's']) {
    const at = side === 'n' ? -HW : HW;
    for (const x of [-9.6, -3.2, 4.4, 11]) if (side === 'n' || x !== -3.2) win(side, at, x, .85, 5.05, 6.05, 0);
    for (const x of [.6, 5, 9.6]) if (side === 'n' || x > 2) win(side, at, x, 1.05, 1.5, 3, .6);
  }
  for (const z of [-4.3, 0, 4.3]) { win('w', BX0, z, .85, 5.2, 6.25, 0); win('e', BX1, z, .8, 5.05, 6.2, 0); }

  // three low apses with blind arches, under grey roofs
  for (const [cz, hw, dp] of [[-4.45, 2.15, .85], [0, 2.3, 1.1], [4.45, 2.15, .85]]) {
    const F = faces(), R = faces(), n = 20, y1 = 3.7, p = (a, y, k = 1) => new V3(BX1 + dp * k * Math.sin(a), y, cz - hw * k * Math.cos(a));
    for (let i = 0; i < n; i++) {
      const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, h = new V3(Math.sin((a + b) / 2), 0, -Math.cos((a + b) / 2) * .4);
      F.quad(p(a, 0), p(b, 0), p(b, y1), p(a, y1), h);
      F.quad(p(a, y1, 1.12), p(b, y1, 1.12), p(b, y1 + .22, 1.12), p(a, y1 + .22, 1.12), h); F.quad(p(a, y1), p(b, y1), p(b, y1, 1.12), p(a, y1, 1.12), DOWNV);   // cornice
      R.tri(p(a, y1 + .22, 1.14), p(b, y1 + .22, 1.14), new V3(BX1, y1 + .75, cz), new V3(1, 2, 0));
    }
    add('facing', toCreasedNormals(F.geo(), .5)); add('metal', R.geo());
    for (let i = 0; i < 5; i++) {   // blind arches: a thin moulding on the curve
      const a0 = Math.PI * (.1 + .16 * i), a1 = a0 + Math.PI * .16, pts = [];
      for (const y of [1, 2.55]) pts.push(p(a0, y, 1.01)); for (let k = 1; k < 8; k++) pts.push(p(a0 + (a1 - a0) * k / 8, 2.55 + .55 * Math.sin(Math.PI * k / 8), 1.01)); for (const y of [2.55, 1]) pts.push(p(a1, y, 1.01));
      add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 30, .045, 5));
    }
    panel('dark', 'e', BX1 + dp - .02, cz, .3, .9, 1.9, 0, .08);
  }

  // glazed narthex: an arcade round the west end and the western part of both sides
  const NH = 3.75, bays = (side, at, v0, v1, n) => {
    const w = (v1 - v0) / n, s = new THREE.Shape(), u0 = Math.min(U(side, v0), U(side, v1)), u1 = Math.max(U(side, v0), U(side, v1));
    s.moveTo(u0, 0); s.lineTo(u1, 0); s.lineTo(u1, NH); s.lineTo(u0, NH); s.lineTo(u0, 0);
    for (let i = 0; i < n; i++) { const u = u0 + w * (i + .5), h = new THREE.Path(), g = w * .39; h.moveTo(u - g, .55); h.lineTo(u + g, .55); h.lineTo(u + g, 2.55); h.absellipse(u, 2.55, g, .72, 0, Math.PI, false); h.lineTo(u - g, .55); s.holes.push(h); }
    add('plaster', stand(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -.3), side, at));
    for (let i = 0; i < n; i++) {
      const u = v0 + w * (i + .5);
      panel('glass', side, at + (side === 'n' || side === 'w' ? .2 : -.2), u, w * .82, .5, 3.4, 0, .02);
      for (const [a, b, c, d] of [[u, .07, .55, 3.3], [u, w * .8, 2.3, 2.38], [u - w * .37, .07, .55, 2.6], [u + w * .37, .07, .55, 2.6]]) panel('white', side, at + (side === 'n' || side === 'w' ? .2 : -.2), a, b, c, d, 0, .08);
    }
    for (let i = 0; i <= n; i++) { const v = v0 + w * i; const [x, z] = side === 'w' ? [at, v] : [v, at]; add('white', new THREE.CylinderGeometry(.15, .17, 2.6, 12).translate(x, 1.3, z)); }
  };
  bays('w', WEST, -NW, NW, 9); bays('n', -NW, WEST, NX, 6); bays('s', NW, WEST, NX, 6);
  for (const s of [-1, 1]) box('plaster', NX - .3, NX, 0, NH, Math.min(s * HW, s * NW), Math.max(s * HW, s * NW));   // the ends of the arms
  { // its grey metal roof, leaning on the church
    const F = faces(), y0 = NH + .05, y1 = 4.75, o = .6, X = WEST - o, Z = NW + o, E = NX + .4, q = (x, y, z) => new V3(x, y, z);
    F.quad(q(X, y0, -Z), q(X, y0, Z), q(BX0, y1, HW), q(BX0, y1, -HW), new V3(-1, 1, 0));
    for (const s of [-1, 1]) { F.quad(q(X, y0, s * Z), q(E, y0, s * Z), q(E, y1, s * HW), q(BX0, y1, s * HW), new V3(0, 1, s)); F.tri(q(E, y0, s * Z), q(E, y1, s * HW), q(E, y0, s * HW), new V3(1, 0, 0)); F.quad(q(X, y0, s * Z), q(E, y0, s * Z), q(E, y0, s * HW), q(X, y0, s * HW), DOWNV); }
    F.quad(q(X, y0, -Z), q(X, y0, Z), q(BX0, y0, Z), q(BX0, y0, -Z), DOWNV);
    add('metal', F.geo());
    box('metal', X - .04, X + .06, y0 - .16, y0 + .04, -Z, Z); for (const s of [-1, 1]) box('metal', X, E, y0 - .16, y0 + .04, s * Z - .05, s * Z + .05);
  }

  // bell tower against the south wall, at the end of the narthex's arm
  { const cx = -2, cz = HW + 1.55, sq = (mat, h, y0, y1) => box(mat, cx - h, cx + h, y0, y1, cz - h, cz + h);
    sq('stone', 1.6, -2.6, .1); sq('plaster', 1.45, 0, 9); sq('trim', 1.6, 4.6, 4.85); sq('trim', 1.6, 8.8, 9); sq('trim', 1.78, 9, 9.25); sq('plaster', 1.15, 9.25, 12.3); sq('trim', 1.24, 9.25, 9.6); sq('trim', 1.28, 12.1, 12.3); sq('trim', 1.45, 12.3, 12.55); sq('trim', 1.62, 12.55, 12.7);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { box('white', cx + a * 1.32 - .16, cx + a * 1.32 + .16, 0, 8.8, cz + b * 1.32 - .16, cz + b * 1.32 + .16); box('white', cx + a * 1.04 - .14, cx + a * 1.04 + .14, 9.6, 12.1, cz + b * 1.04 - .14, cz + b * 1.04 + .14); }
    for (const [side, at] of [['n', cz], ['s', cz], ['e', cx], ['w', cx]]) { const v = side === 'n' || side === 's' ? cx : cz, k = side === 'n' || side === 'w' ? -1 : 1;
      panel('white', side, at + k * 1.13, v, .95, 9.9, 11.2, 1, .06); panel('dark', side, at + k * 1.13, v, .7, 10, 11.2, 1, .09); panel('dark', side, at + k * 1.43, v, .16, 6.2, 7.6, 0, .06); }
    const cap = new THREE.ConeGeometry(1.75 * Math.SQRT2, 1.25, 4, 1).rotateY(Math.PI / 4).toNonIndexed().translate(cx, 13.32, cz); cap.deleteAttribute('normal'); add('metal', cap); cross(cx, 13.9, cz, .8);
  }
}

/* =====================================================================
   VISITORS OF TODAY (1.70 m), for scale
   ===================================================================== */
function buildVisitors(add) {
  const COLS = ['shirtA', 'shirtB', 'shirtC'];
  [[-12, 12], [-10.8, 12.6], [8, 14], [-26, 27], [-32, 39], [-31, 39.8], [27, 24], [4, 26], [-6, 38], [35, 12], [10, 52], [-55, 24], [20, 84], [21, 84.6], [36, 84], [62, 44], [62.8, 41]].forEach(([x, z], i) => {
    const y = todayGround(x, z), yaw = hash(i, 4) * 6.28, at = (mat, g) => add(mat, g.rotateY(yaw).translate(x, y, z - ZC)), c = COLS[i % 3];
    for (const d of [-1, 1]) { at('trousers', new THREE.CylinderGeometry(.075, .06, .84, 8).translate(d * .09, .42, 0)); at(c, new THREE.CylinderGeometry(.045, .045, .56, 6).translate(d * .22, 1.12, 0)); }
    at(c, new THREE.CylinderGeometry(.18, .15, .6, 12).translate(0, 1.12, 0)); at('skin', new THREE.CylinderGeometry(.05, .05, .12, 8).translate(0, 1.47, 0)); at('skin', new THREE.SphereGeometry(.11, 14, 10).translate(0, 1.59, 0));
  });
}

/* =====================================================================
   BUILD: { church, ruins } registered as parts, `extras` (covers, visitors) beside them
   ===================================================================== */
export function createToday({ registry, root, materials }) {
  const collect = build => {
    const b = new Map(); build((mat, g) => (b.get(mat) || b.set(mat, []).get(mat)).push(prep(g)));
    const group = new THREE.Group(); for (const [mat, list] of b) group.add(new THREE.Mesh(mergeBufferGeometries(list), materials[mat])); return group;
  };
  const ruins = collect(add => { buildRuins(add); buildCovers(add); }), church = collect(buildChurch), visitors = collect(buildVisitors);
  registry.add(root, 'ruins', ruins); registry.add(root, 'church', church);
  visitors.traverse(o => { o.castShadow = o.receiveShadow = true; }); root.add(visitors);
  return { ruins, church, visitors };
}

/* =====================================================================
   SURROUNDINGS: ground, streets, houses, trees; mat(colour, options) makes the site's fading material (thermae.js)
   ===================================================================== */
// Shared with the baths of AD 200 (thermae.js createSite), so the two times lie in the same landscape.
// (read as linear and converted here, so the result does not depend on whether colour management is on yet)
const sRGB = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace).convertSRGBToLinear(), GRASS = sRGB(0x465422), DRY = sRGB(0x736133);
// colour of the grass at a place, for the vertices of the ground; worn: drier, as in the excavation
export const grassAt = (x, z, out, worn) => out.copy(GRASS).lerp(DRY, worn ? .45 + .55 * noise(x * .12, z * .12) : .3 * noise(x * .08, z * .08));
// broad-leaved trees: list of [x, z, size]; ground(x, z) gives the height
export function addBroadTrees(list, ground, mat, mesh) {
  const T = [], K = [];
  list.forEach(([x, z, k], i) => {
    const y = ground(x, z), h = 6.6 * k;
    K.push(prep(new THREE.CylinderGeometry(.16 * k, .26 * k, h * .6, 7).translate(x, y + h * .3, z - ZC)));
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26 + hash(i, 1) * 6, r = j ? 1.5 * k : 0, R = (j ? 1.9 : 2.4) * k * (.85 + .3 * hash(i, j)), s = new THREE.IcosahedronGeometry(R, 2), p = s.attributes.position;
      for (let q = 0; q < p.count; q++) { const m = .86 + .28 * noise(p.getX(q) * 1.1 + i * 7, p.getZ(q) * 1.1 + p.getY(q) * .9 + j * 3); p.setXYZ(q, p.getX(q) * m, p.getY(q) * m * .85, p.getZ(q) * m); }
      T.push(prep(toCreasedNormals(s.translate(x + Math.cos(a) * r, y + h * .78 + (j ? (hash(i, j + 9) - .5) * 1.4 : .9) * k, z + Math.sin(a) * r - ZC), 1.2)));
    }
  });
  mesh(mergeBufferGeometries(T), mat('#6f8752', { roughness: .95 }), true); mesh(mergeBufferGeometries(K), mat('#7a6650'), true);
}

export function createTodaySite(mat) {
  const g = new THREE.Group(), mesh = (geo, m, cast) => { const o = new THREE.Mesh(geo, m); o.castShadow = !!cast; o.receiveShadow = true; g.add(o); return o; };
  // ground: 1 m squares round the site, wider further out; grass, drier inside the excavation
  const axis = (a, b, f0, f1) => { const s = new Set(); for (let v = a; v <= b; v += 10) if (v < f0 || v > f1) s.add(v); for (let v = f0; v <= f1; v += 1) s.add(v); return [...s].sort((p, q) => p - q); };
  const xs = axis(-400, 400, -66, 66), zs = axis(-380, 460, -8, 92), nx = xs.length, pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (const z of zs) for (const x of xs) {
    pos.push(x, todayGround(x, z), z - ZC);
    grassAt(x, z, c, inside(PIT, x, z)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx; idx.push(a, d, b, b, d, d + 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  mesh(tg, mat('#ffffff', { vertexColors: true }));

  // streets: ribbons on the ground, outside the excavation
  const S = faces();
  for (const [w, P] of STREETS) for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 2)), dx = (bx - ax) / L, dz = (bz - az) / L, h = w / 2, e = h * .5;
    if (!(L > 0)) continue;
    const at = (s, k) => { const x = ax + dx * s - dz * k, z = az + dz * s + dx * k; return new V3(x, todayGround(x, z) + .1, z - ZC); };
    for (let j = 0; j < n; j++) {
      const s0 = -e + (L + 2 * e) * j / n, s1 = -e + (L + 2 * e) * (j + 1) / n, sm = (s0 + s1) / 2;
      if ([-h, h].some(k => inside(PIT, ax + dx * sm - dz * k, az + dz * sm + dx * k))) continue;
      for (const [k0, k1] of [[-h, 0], [0, h]]) S.quad(at(s0, k0), at(s0, k1), at(s1, k1), at(s1, k0), UPV);
    }
  }
  mesh(S.geo(), mat('#bdb6a8'));

  // houses: plain walls and hipped roofs
  const wl = faces(), rf = faces();
  for (const [h, P] of HOUSES) {
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, y0 = todayGround(cx, cz), y1 = y0 + h, n = P.length;
    const area = P.reduce((s, [x, z], i) => { const [a, b] = P[(i + 1) % n]; return s + x * b - a * z; }, 0), sg = Math.sign(area), k = n < 7 ? .55 : .3, top = P.map(([x, z]) => new V3(x + (cx - x) * k, y1 + 2.1 * k / .55, z + (cz - z) * k - ZC));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [ax, az] = P[i], [bx, bz] = P[j], out = new V3(sg * (bz - az), 0, -sg * (bx - ax)), v = (x, y, z) => new V3(x, y, z - ZC);
      wl.quad(v(ax, y0 - 2.5, az), v(bx, y0 - 2.5, bz), v(bx, y1, bz), v(ax, y1, az), out);
      rf.quad(v(ax, y1, az), v(bx, y1, bz), top[j], top[i], out.clone().normalize().add(UPV));
    }
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(top.map(p => new THREE.Vector2(p.x, p.z)), [])) rf.tri(top[a], top[b], top[d], UPV);
  }
  mesh(wl.geo(), mat('#e3dbcb', { side: THREE.DoubleSide }), true); mesh(rf.geo(), mat('#cfa792', { side: THREE.DoubleSide }), true);

  // broad-leaved trees where the satellite picture shows the larger groups
  addBroadTrees([[-60, 6, 1], [-57, 16, .9], [-63, 24, 1.1], [-64, 34, 1], [-22, 54, .75], [24, 95, .95], [35, 97, 1], [47, 95, .95], [56, 90, .85], [20.6, 62, .6], [61, 72, 1], [63, 62, .9], [66, 52, 1], [60, 6, .9], [57, -8, .8], [-48, -9, .8], [37, 52, .55], [9, 88, .9], [-4, 92, 1]], todayGround, mat, mesh);
  return g;
}
