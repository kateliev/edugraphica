/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The threshing machine (вършачка) of the second chapter, after the lengthwise section of a Ruston, Proctor & Co
// machine in the Encyclopædia Britannica, 1911, "Thrashing", fig. 1. Places are read off that figure; its scale is not
// given, so it was set by a usual height of the deck (about 2.8 m). Across the machine: a 54 in (1.37 m) drum, usual
// practice. Only the outside is built: the chapter shows what the steam engine was used for. The same figure names
// every part inside, for a later version.
//
// u = metres back from the end where the sacks hang (the left side of the figure); world x = XT − u.
import * as THREE from 'three';
import { V3 } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { FLY, mesh, group, at, merge, box, slab, rod, discZ, pulley, belt, flow, chock } from './machine.js';

// Part catalogue (structure only; names and texts are in portable-engine/i18n/<lang>/thresher.json); see parts.js
const P = (id, group, off, label = true) => ({ id, group, off, spread: 0, label });
export const GROUPS = ['power', 'machine', 'goods'];
export const PARTS = [
  P('engine', 'power', [0, 0, 0]), P('belt', 'power', [0, 0, 0]), P('pulley', 'power', [0, 0, .9]),
  P('feeder', 'machine', [0, 1.1, 0]), P('body', 'machine', [0, 0, 0]), P('wheels', 'machine', [0, -.02, 0]),
  P('sheaves', 'goods', [0, 1.3, 0]), P('sacks', 'goods', [1.1, 0, 0]), P('strawHeap', 'goods', [-1.1, 0, 0]), P('chaffHeap', 'goods', [0, 0, 1.6]),
];

const XT = -3.55, ZT = -.26, HW = .74;              // the sack end, the middle line, half the width over the side boards
const U = u => XT - u;
const LEN = 5.46, DECK = 2.78, LOW = 1.09;
const DRUM = { u: 1.86, y: 2.34, r: .25 }, PR = .11;   // the drum; its belt pulley

export function createThresher({ add, MAT, std, root }) {
  const t = new THREE.Group(); t.position.z = ZT; root.add(t);
  const put = (id, ...o) => { const g = group(...o); add(t, id, g); return g; };
  const wood = std('#64401f', { roughness: .82, metalness: 0 }), frame = std('#40200f', { roughness: .75, metalness: 0 }), pale = std('#7d5a30', { roughness: .85, metalness: 0 }), sheet = std('#5d6062', { roughness: .6, metalness: .15 });
  const straw = std('#a8761f', { roughness: .95, metalness: 0 }), jute = std('#7b6440', { roughness: 1, metalness: 0 });
  for (const m of [wood, frame, pale]) addSurfaceNoise(m, { mottle: 1.6, color: .1, rough: .08, wave: 0, dent: .05, dentFreq: 9, streak: .16, streakFreq: 30, peel: .02, peelFreq: 90, peelRough: .03 });
  let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const b = (u0, u1, y0, y1, z0, z1) => box(U(u0), U(u1), y0, y1, z0, z1), s = (u0, y0, u1, y1, th, z0, z1) => slab(U(u0), y0, U(u1), y1, th, z0, z1);

  /* ---- body: a timber frame filled with boards ---- */
  const side = k => {
    const z0 = k * (HW - .035), z1 = k * (HW - .012), planks = [], n = 38;
    for (let i = 0; i < n; i++) { const u = LEN * i / n, low = u > 1.3 && u < 3.3 ? LOW - .1 : LOW; planks.push(b(u + .003, u + LEN / n - .003, low, DECK - .02, z0, z1 + k * .004 * (i % 3))); }
    const o0 = k * (HW - .012), o1 = k * (HW + .035), beams = [[0, .09], [1.28, 1.38], [2.5, 2.6], [3.85, 3.95], [LEN - .09, LEN]].map(([a, c]) => b(a, c, .98, DECK, o0, o1));
    beams.push(b(0, LEN, LOW - .1, LOW + .02, o0, o1), b(0, LEN, DECK - .12, DECK, o0, o1), s(2.62, LOW + .05, 3.84, DECK - .15, .07, Math.min(o0, o1) + .006, Math.max(o0, o1) - .006), s(5.35, LOW + .05, 3.97, DECK - .15, .07, Math.min(o0, o1) + .006, Math.max(o0, o1) - .006));
    const bolts = []; for (const u of [.045, 1.33, 2.55, 3.9, LEN - .045]) for (const y of [LOW - .04, DECK - .06]) bolts.push(discZ(U(u), y, Math.min(o1, o1 + k * .014), Math.max(o1, o1 + k * .014), .018, 8));
    const bear = [[DRUM.u, DRUM.y, .085], [.5, 2.5, .05], [.43, 1.64, .05], [2.42, 1.98, .055], [5.2, 2.5, .055]].map(([u, y, r]) => merge(discZ(U(u), y, Math.min(o1, o1 + k * .03), Math.max(o1, o1 + k * .03), r, 24), b(u - r * 1.5, u + r * 1.5, y - .03, y + .03, o1 - .01, o1 + k * .018)));   // bearings of the shafts that pass the side
    return group(mesh(merge(planks), wood), mesh(merge(beams), frame), mesh(merge(bolts, bear), MAT.iron));
  };
  put('body', side(1)); put('body', side(-1));
  const zi = HW - .04;
  put('body', mesh(merge(b(0, .03, 1.2, DECK, -zi, zi), b(LEN - .03, LEN, LOW, 1.85, -zi, zi), b(0, .06, LOW - .1, LOW, -zi, zi), b(.05, .08, LOW + .02, 1.34, -zi, zi)), wood),
    mesh(merge([.045, 1.33, 2.55, 3.9, LEN - .045].map(u => b(u - .045, u + .045, .98, LOW - .01, -HW, HW))), frame));
  // deck with its side boards, and the sloping cover over the shakers, ending in the straw hood
  put('body', mesh(merge([...Array(5)].map((_, i) => b(.04, 1.28, DECK, DECK + .025, -zi + i * zi * .4 + .004, -zi + (i + 1) * zi * .4 - .004)), [...Array(5)].map((_, i) => b(2.25, 3.95, DECK, DECK + .025, -zi + i * zi * .4 + .004, -zi + (i + 1) * zi * .4 - .004))), pale),
    mesh(merge([-1, 1].map(k => [0, 1, 2].map(i => b(0, 3.95, DECK + .03 + i * .15, DECK + .17 + i * .15, k * HW - .012, k * HW + .012))), [0, 1, 2].map(i => b(-.012, .012, DECK + .03 + i * .15, DECK + .17 + i * .15, -HW, HW))), wood),
    mesh(merge([-1, 1].map(k => [.06, 1.33, 2.55, 3.9].map(u => b(u - .03, u + .03, DECK - .02, DECK + .5, k * (HW + .03) - .018, k * (HW + .03) + .018)))), frame));
  const roof = s(3.95, DECK + .03, 5.6, 3.24, .025, -HW, HW), cheek = k => { const sh = new THREE.Shape([[3.95, DECK - .02], [5.46, DECK - .02], [5.46, 2.1], [5.72, 2.1], [6.2, 2.0], [6.24, 2.6], [6.0, 3.27], [5.6, 3.24], [3.95, DECK + .03]].map(([u, y]) => new THREE.Vector2(U(u), y))); return new THREE.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: false }).translate(0, 0, k * HW - .01); };
  put('body', mesh(merge(roof, s(5.6, 3.24, 6.0, 3.27, .025, -HW, HW), s(6.0, 3.27, 6.24, 2.6, .02, -HW, HW), cheek(-1), cheek(1)), wood));
  // the way out of the straw, and what hangs under the body: the lower sieves, the fan's round case, the foot of the grain elevator
  put('body', mesh(merge(s(3.9, 2.4, 5.75, 2.74, .05, -.66, .66), s(3.4, .84, 1.75, .6, .3, -.55, .55), rod([U(2.05), .94, -.6], [U(2.05), .94, .6], .28, 36)), pale), mesh(merge(rod([U(1.63), .55, .42], [U(1.63), .55, .66], .17, 28), slab(U(1.63), .55, U(1.42), 1.12, .34, .42, .66)), wood));

  /* ---- feed mouth and drum ---- */
  put('feeder', mesh(merge(s(1.28, 2.95, 1.55, 2.66, .02, -.64, .64), b(1.8, 2.24, DECK, DECK + .03, -zi, zi), s(1.83, 2.8, 1.98, 3.12, .02, -.66, .66), b(1.27, 1.31, DECK, 2.97, -.66, .66)), sheet));
  const drum = new THREE.Group(); drum.position.set(U(DRUM.u), DRUM.y, FLY.z - ZT); drum.add(mesh(pulley(PR, .15), MAT.iron), mesh(rod([0, 0, -.25], [0, 0, .1], .03, 20), MAT.steel)); put('pulley', drum);
  put('feeder', mesh(b(1.5, 1.86, 2.5, 2.52, -.64, .64), straw));   // straw seen in the mouth

  /* ---- spouts and sacks ---- */
  const sackGeo = (h, r) => { const p = [[0, 0], [r * .8, .01], [r, h * .12], [r * 1.04, h * .4], [r * .92, h * .72], [r * .55, h * .88], [r * .3, h * .93], [r * .42, h]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(26), 26), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), th = Math.atan2(z, x), k = 1 + .05 * Math.sin(th * 3 + y * 5) + .03 * Math.sin(th * 7 - y * 9); a.setXYZ(i, x * k, y, z * k * .85); } g.computeVertexNormals(); return g; };
  const hang = z => at(sackGeo(1.02, .2), U(-.13), .06, z);
  put('sacks', mesh(merge(hang(-.42), hang(0), hang(.42), at(sackGeo(.92, .25), U(-.75), 0, -.75, 0, 1), at(sackGeo(.92, .25), U(-.5), 0, -1.15, 0, 2), at(sackGeo(.9, .24), U(-1.02), 0, -1.2, 0, 3)), jute),
    mesh(merge([-.42, 0, .42].map(z => [slab(U(.07), 1.14, U(-.13), .98, .02, z - .12, z + .12), rod([U(-.13) - .1, 1.03, z - .14], [U(-.13) + .1, 1.03, z - .14], .008, 6), rod([U(-.13) - .1, 1.03, z + .14], [U(-.13) + .1, 1.03, z + .14], .008, 6)])), sheet));

  /* ---- sheaves, straw, chaff ---- */
  const stick = (len, r = .005) => new THREE.CylinderGeometry(r * .6, r, len, 4);
  const sheaf = (x, y, z, ry, rz = 0) => { const gs = []; for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()), g = stick(.95, .008); g.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, 0)); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const h = p.getY(k) / .95, w = .075 + .26 * h * h * (h > 0 ? 1.5 : 1); p.setX(k, p.getX(k) + Math.cos(a) * r * w); p.setZ(k, p.getZ(k) + Math.sin(a) * r * w); } gs.push(g); if (i % 2) gs.push(new THREE.CylinderGeometry(.004, .013, .09, 5).translate(Math.cos(a) * r * .17, .5, Math.sin(a) * r * .17)); }
    gs.push(new THREE.TorusGeometry(.085, .012, 6, 20).rotateX(Math.PI / 2)); gs.forEach(g => g.computeVertexNormals()); return at(merge(gs), x, y, z, 0, ry, Math.PI / 2 + rz); };
  const D = DECK + .15; put('sheaves', mesh(merge(sheaf(U(2.75), D, .35, 0), sheaf(U(2.8), D, 0, .08), sheaf(U(2.72), D, -.36, -.06), sheaf(U(2.95), D + .2, .18, .1), sheaf(U(2.9), D + .2, -.2, -.1), sheaf(U(.62), D, -.3, 3.1), sheaf(U(1.38), D + .14, .1, 3.14, .55)), straw));
  const heap = (u, z, rx, rz, h, n, len, mat, core) => { const g = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), zz = a.getZ(i), k = 1 + .1 * Math.sin(x * 5 + zz * 3) + .07 * Math.sin(zz * 9 - x * 4); a.setXYZ(i, x * rx * k, Math.pow(y, 1.25) * h * k, zz * rz * k); } g.computeVertexNormals();
    const gs = []; for (let i = 0; i < n; i++) { const t2 = rnd() * 6.28, r = Math.sqrt(rnd()) * 1.08, x = Math.cos(t2) * r, zz = Math.sin(t2) * r, y = Math.pow(Math.sqrt(Math.max(0, 1 - r * r)), 1.25) * h; gs.push(at(stick(len * (.6 + rnd() * .6), .006), U(u) + x * rx, y + .02, z + zz * rz, rnd() * 3, rnd() * 3, 1.2 + rnd() * .7)); } return [mesh(at(g.scale(.9, .88, .9), U(u), -.01, z), core), mesh(merge(gs), mat)]; };
  const thatch = std('#84591a', { roughness: 1, metalness: 0 }), husk = std('#9d8344', { roughness: 1, metalness: 0 }), dust = std('#7d6632', { roughness: 1, metalness: 0 });
  for (const m of [thatch, dust]) addSurfaceNoise(m, { mottle: 5, color: .3, rough: 0, wave: 0, dent: .3, dentFreq: 14, peel: .3, peelFreq: 40, peelRough: 0 });
  put('strawHeap', ...heap(6.55, .05, 1.15, 1.25, .95, 2600, .42, straw, thatch));
  put('chaffHeap', ...heap(3.5, 0, .42, .6, .24, 700, .05, husk, dust), ...heap(5.3, 0, .36, .6, .2, 320, .12, straw, dust));

  /* ---- wheels ---- */
  const wheel = (u, r, z) => { const gs = [new THREE.TorusGeometry(r - .02, .001, 3, 3)]; const ring = (a, w, h) => new THREE.LatheGeometry([[a - h, -w], [a, -w], [a, w], [a - h, w], [a - h, -w]].map(p => new THREE.Vector2(...p)), 56).rotateX(Math.PI / 2);
    const w = group(mesh(merge(ring(r - .012, .045, .06), new THREE.CylinderGeometry(.085, .085, .2, 20).rotateX(Math.PI / 2), [...Array(10)].map((_, i) => at(new THREE.CylinderGeometry(.018, .026, r - .12, 8).translate(0, (r + .02) / 2, 0), 0, 0, 0, 0, 0, i / 10 * 2 * Math.PI))), frame), mesh(merge(ring(r, .05, .014), new THREE.CylinderGeometry(.045, .045, .24, 16).rotateX(Math.PI / 2)), MAT.iron)); w.position.set(U(u), r, z); return w; };
  put('wheels', ...[-1, 1].flatMap(k => [wheel(1.19, .5, k * .56), wheel(4.88, .44, k * .56)]),
    mesh(merge(rod([U(1.19), .5, -.66], [U(1.19), .5, .66], .03), rod([U(4.88), .44, -.66], [U(4.88), .44, .66], .03), b(1.08, 1.3, .5, .62, -.42, .42), b(4.77, 4.99, .44, .6, -.42, .42), [1.19, 4.88].map(u => [-.34, .34].map(z => b(u - .06, u + .06, .58, 1.0, z - .05, z + .05)))), frame));

  put('wheels', ...[-1, 1].map(k => mesh(merge([[1.19, .5], [4.88, .44]].map(([u, r]) => [1, -1].map(d => chock(U(u), r, d, k * .56 - .07, k * .56 + .07)))), pale)));   // wedges: the belt must not pull it along

  const main = belt(FLY, { x: U(DRUM.u), y: DRUM.y, r: PR }, FLY.z, .125, true);   // crossed: the drum turns against the flywheel
  add(root, 'belt', main.o);

  /* ---- straw and chaff coming out ---- */
  const W = list => list.map(([u, y]) => [U(u), y]), fx = group(); t.add(fx);
  const stalks = flow({ n: 90, geo: stick(.32, .006), mat: std('#c08c30', { roughness: .9, metalness: 0 }), speed: 1, across: 1.15, stray: .06, lie: true, paths: [W([[5.3, 2.75], [5.8, 2.84], [6.05, 2.7], [6.3, 1.9], [6.45, .85]]), W([[5.3, 2.72], [5.75, 2.82], [6.0, 2.5], [6.15, 1.8], [6.25, .8]])] });
  const chaff = flow({ n: 60, geo: new THREE.TetrahedronGeometry(.016), mat: std('#d8bd78', { roughness: 1, metalness: 0 }), speed: 1, across: 1.0, stray: .07, paths: [W([[3.3, .98], [3.55, .8], [3.5, .15]]), W([[5.1, 1.1], [5.35, .8], [5.35, .15]])] });
  fx.add(stalks.o, chaff.o); stalks.update(0); chaff.update(0);

  let angle = 0;
  return {
    place: 'field', speed: 80, shadowSize: 11, glade: { cx: -3.6, cz: -.8, a: 11.2, b: 7.6 },
    home: { pos: new V3(-22.0, 7.9, 31.0), target: new V3(-4.1, 1.9, 0), tallDrop: .4 },
    anchors: { belt: [-3.1, 2.25, .6], sheaves: [U(2.8), 3.25, ZT], feeder: [U(1.55), 2.95, ZT], pulley: [U(DRUM.u), DRUM.y, FLY.z + .1], sacks: [U(-.13), .6, ZT + .4], strawHeap: [U(6.6), .8, 0], chaffHeap: [U(3.5), .2, ZT + .3], body: [U(4.3), 2.0, ZT + HW], wheels: [U(4.88), .44, ZT + .6] },
    update(dt, { turn, exploded }) {
      angle -= Math.min(turn * FLY.r / PR, 8 * dt); drum.rotation.z = angle;   // drawn slower than in life, where it makes some 900 turns a minute
      main.move(turn * FLY.r);
      fx.visible = !exploded; if (turn) { const d = Math.min(turn * .16, .05); stalks.update(d); chaff.update(d); }
    },
  };
}
