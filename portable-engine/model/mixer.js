/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The concrete mixer (бетонобъркачка) of the harbour: a closed cylinder set askew on its shaft, so that the load is
// thrown from side to side and from end to end. After "Notes on Building Construction", part III, fig. 107, a mixer of
// H. Sykes, London, driven by the band of an engine; the book says that a modification of it was used at Dover harbour.
// Sizes: the 3/4 cubic yard class; the stand, the wagon and the moulds are usual practice. Only the outside is built.
import * as THREE from 'three';
import { V3 } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { FLY, mesh, group, at, merge, box, slab, rod, discZ, pulley, belt, heap, barrel, hoops, flow } from './machine.js';

// Part catalogue (structure only; names and texts are in portable-engine/i18n/<lang>/mixer.json); see parts.js
const P = (id, group, off, label = true) => ({ id, group, off, spread: 0, label });
export const GROUPS = ['power', 'machine', 'goods'];
export const PARTS = [
  P('engine', 'power', [0, 0, 0]), P('belt', 'power', [0, 0, 0]), P('pulley', 'power', [.2, .3, .8]), P('gears', 'power', [0, .3, .5]),
  P('drum', 'machine', [0, 1.1, 0]), P('stand', 'machine', [0, 0, 0], false), P('wagon', 'machine', [-.9, 0, .4]),
  P('cement', 'goods', [0, .6, 0]), P('gravel', 'goods', [.3, 0, -1.0]), P('mould', 'goods', [-.8, .5, 0]), P('blocks', 'goods', [-1.0, 0, -.3]),
];

const MX = -5.5, MY = 1.72, MZ = -.86, GR = .44, PG = .1, CX = MX + GR + PG + .005, PR = .38;   // drum shaft; gear and pinion; countershaft with the belt pulley
const gear = (r, n, w) => { const s = new THREE.Shape(), q = (k, a) => [(r + k) * Math.cos(a), (r + k) * Math.sin(a)]; for (let i = 0; i < n; i++) for (const [k, f] of [[-.016, 0], [-.016, .45], [.014, .55], [.014, .9]]) s[i || f ? 'lineTo' : 'moveTo'](...q(k, (i + f) / n * 2 * Math.PI));
  if (r > .2) for (let i = 0; i < 5; i++) { const h = new THREE.Path(), a = (i + .5) / 5 * 2 * Math.PI; h.absarc(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * .24, 0, Math.PI * 2); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -w / 2); };

export function createMixer({ add, MAT, std, root }) {
  const put = (id, ...o) => { const g = group(...o); add(root, id, g); return g; };
  const shell = std('#4d5b52', { roughness: .6, metalness: .25 }), wood = std('#4a321a', { roughness: .85, metalness: 0 }), pale = std('#634526', { roughness: .85, metalness: 0 }), rock = std('#5f594c', { roughness: .95, metalness: 0, flatShading: true }), wet = std('#45433b', { roughness: .6, metalness: 0 }), set = std('#6e685b', { roughness: .95, metalness: 0 });
  for (const m of [wood, pale]) addSurfaceNoise(m, { mottle: 1.6, color: .1, rough: .08, wave: 0, dent: .05, dentFreq: 9, streak: .16, streakFreq: 30, peel: .02, peelFreq: 90, peelRough: .03 });
  for (const m of [wet, set, shell]) addSurfaceNoise(m, { mottle: 2, color: .1, rough: .08, wave: 0, dent: .12, dentFreq: 8, peel: .08, peelFreq: 40, peelRough: .04 });

  /* ---- the cylinder askew on its shaft ---- */
  const turnG = new THREE.Group(); turnG.position.set(MX, MY, MZ);
  const body = new THREE.Group(); body.rotation.y = .5;
  const R = .47, L = .62, prof = [[0, -L], [R - .03, -L], [R, -L + .03], [R, L - .03], [R - .03, L], [0, L]].map(p => new THREE.Vector2(...p));
  const rivets = [-L + .06, 0, L - .06].map(z => [...Array(26)].map((_, i) => { const a = i / 26 * 2 * Math.PI; return at(new THREE.SphereGeometry(.013, 6, 4), R * Math.cos(a), R * Math.sin(a), z); }));
  const lid = group(), door = at(new THREE.BoxGeometry(.5, .025, .46), 0, R + .005, .22);   // it slides along the drum to open
  body.add(mesh(merge(new THREE.LatheGeometry(prof, 48).rotateX(Math.PI / 2), rivets, [-L + .06, 0, L - .06].map(z => new THREE.CylinderGeometry(R + .006, R + .006, .1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, z))), shell), lid, mesh(new THREE.CylinderGeometry(R + .004, R + .004, .36, 20, 1, true, -.42, .84).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 0, .23), std('#14130f', { roughness: 1, metalness: 0, side: THREE.DoubleSide })));
  lid.add(mesh(merge(door, [-.16, .16].map(x => box(x - .02, x + .02, R + .01, R + .04, -.04, .48)), box(-.05, .05, R + .015, R + .07, .42, .5)), MAT.iron));
  turnG.add(body, mesh(merge(rod([0, 0, -1.0], [0, 0, 1.14], .045, 24), discZ(0, 0, .5, .66, .12, 24), discZ(0, 0, -.66, -.5, .12, 24)), MAT.steel));
  put('drum', turnG);

  /* ---- gear wheels and the belt pulley ---- */
  const GZ = .22, big = new THREE.Group(); big.position.set(MX, MY, GZ); big.add(mesh(merge(gear(GR, 56, .07), discZ(0, 0, -.06, .06, .08, 24)), MAT.iron)); put('gears', big);
  const small = new THREE.Group(); small.position.set(CX, MY, GZ); small.add(mesh(gear(PG, 13, .08), MAT.steel)); put('gears', small);
  const wheel = new THREE.Group(); wheel.position.set(CX, MY, FLY.z); wheel.add(mesh(pulley(PR, .17, 5), MAT.iron), mesh(rod([0, 0, -.62], [0, 0, .28], .03, 20), MAT.steel)); put('pulley', wheel);

  /* ---- timber stand over the rails, and the platform behind it ---- */
  const post = (x, z, y = MY - .08) => box(x - .07, x + .07, 0, y, z - .07, z + .07), PY = 1.3;
  const bear = (x, z) => merge(box(x - .13, x + .13, MY - .08, MY - .02, z - .06, z + .06), discZ(x, MY, z - .06, z + .06, .085, 20));
  put('stand', mesh(merge([[.05, -6.25, -4.45], [.84, -5.4, -4.45], [-1.78, -6.25, -4.75]].map(([z, x0, x1]) => [box(x0, x1, MY - .22, MY - .08, z - .07, z + .07), post(x0 + .1, z, MY - .22), post(x1 - .1, z, MY - .22), slab(x0 + .12, .15, x0 + .5, MY - .24, .08, z - .03, z + .03), slab(x1 - .12, .15, x1 - .5, MY - .24, .08, z - .03, z + .03)]), [-6.15, -4.85].map(x => box(x - .06, x + .06, MY - .36, MY - .22, -1.86, .12)),
    [...Array(8)].map((_, i) => box(-6.6, -4.3, PY - .05, PY, -3.3 + i * .2 + .005, -3.3 + (i + 1) * .2 - .005)), [-6.45, -4.45].map(x => [box(x - .06, x + .06, PY - .17, PY - .05, -3.3, -1.7), ...[-3.2, -1.8].map(z => post(x, z, PY - .17))]), [0, 1, 2].map(i => slab(-4.3, PY - .03, -1.9, .02, .05, -3.1 + i * .27, -3.1 + i * .27 + .26))), wood),
    mesh(merge(bear(MX, .05), bear(MX, -1.78), bear(CX, .05), bear(CX, .84)), MAT.iron));

  /* ---- rails and the wagon that takes the concrete to the moulds ---- */
  const RZ = [MZ - .3, MZ + .3], WX = -7.35;
  put('wagon', mesh(merge(RZ.map(z => [box(-10.3, -4.7, .06, .075, z - .03, z + .03), box(-10.3, -4.7, .075, .12, z - .008, z + .008), box(-10.3, -4.7, .12, .135, z - .018, z + .018)])), MAT.iron), mesh(merge([...Array(10)].map((_, i) => box(-10.2 + i * .6, -10.05 + i * .6, -.02, .06, MZ - .5, MZ + .5))), wood));
  const sh = (pts, d, z) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: d, bevelEnabled: false }).translate(0, 0, z), car = group(), load = group();
  const tub = merge(sh([[-.42, .42], [-.62, .9], [-.59, .9], [-.4, .45], [.4, .45], [.59, .9], [.62, .9], [.42, .42]], .76, -.38), [-.38, .36].map(z => sh([[-.42, .42], [.42, .42], [.62, .9], [-.62, .9]], .02, z)));
  car.add(mesh(tub, shell), mesh(merge([.39, -.39].map(z => box(-.6, .6, .86, .91, z - .02, z + .02)), box(-.5, .5, .34, .42, -.26, .26), [-.3, .3].map(x => [rod([x, .27, -.36], [x, .27, .36], .02, 12), ...[-.3, .3].map(z => discZ(x, .27, z - .025, z + .025, .135, 28))])), MAT.iron), load);
  load.add(mesh(merge(box(-1, 1, -.02, 0, -.358, .358), new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(.96, .1, .34)), wet));
  car.position.set(WX, 0, MZ); put('wagon', car);

  /* ---- what goes in: cement in barrels, broken stone and sand, water ---- */
  const B = [[-6.2, PY, -2.9], [-5.72, PY, -3.0], [-5.25, PY, -2.92], [-3.5, 0, -4.1], [-3.0, 0, -4.35], [-2.95, 0, -3.8], [-3.25, .72, -4.1]], stand = (g, [x, y, z]) => g().translate(x, y, z);
  put('cement', mesh(merge(B.map(b => stand(() => barrel(.24, .72), b))), pale), mesh(merge(B.map(b => stand(() => hoops(.24, .72), b))), MAT.iron));
  put('gravel', mesh(heap(-7.6, -3.4, .8, .62, 260, .06), rock), mesh(at(new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(.72, .46, .66), -5.55, 0, -4.35), std('#85693a', { roughness: 1, metalness: 0 })));

  /* ---- a mould being filled, and blocks that have set ---- */
  const mx = -9.1, mz = .75, w = .78, d = .52, h = .88;
  put('mould', mesh(merge([0, 1, 2, 3].map(i => [box(mx - w - .08, mx + w + .08, .06 + i * h / 4, .05 + (i + 1) * h / 4, mz + d, mz + d + .05), box(mx - w - .08, mx + w + .08, .06 + i * h / 4, .05 + (i + 1) * h / 4, mz - d - .05, mz - d), box(mx + w, mx + w + .05, .06 + i * h / 4, .05 + (i + 1) * h / 4, mz - d, mz + d), box(mx - w - .05, mx - w, .06 + i * h / 4, .05 + (i + 1) * h / 4, mz - d, mz + d)]), [-.5, .5].map(x => [box(mx + x - .05, mx + x + .05, 0, h + .12, mz + d + .05, mz + d + .13), box(mx + x - .05, mx + x + .05, 0, h + .12, mz - d - .13, mz - d - .05)]), box(mx - w - .2, mx + w + .2, -.03, .05, mz - d - .2, mz + d + .2)), pale),
    mesh(box(mx - w, mx + w, .05, .68, mz - d, mz + d), wet), mesh(merge([-.5, .5].map(x => rod([mx + x, h + .06, mz - d - .2], [mx + x, h + .06, mz + d + .2], .014, 8))), MAT.iron));
  const block = (x, y, z, r) => at(box(-w, w, 0, h, -d, d), x, y, z, 0, r), ring = (x, y, z) => [-.45, .45].map(k => at(new THREE.TorusGeometry(.07, .014, 6, 16), x + k, y + h + .03, z));
  put('blocks', mesh(merge(block(-9.6, .06, -2.45, .02), block(-9.55, .06, -3.7, -.03), block(-9.55, .06 + h + .05, -3.05, .01)), set), mesh(merge(ring(-9.55, .06 + h + .05, -3.05)), MAT.iron), mesh(merge([-10.1, -9.05].map(x => [box(x - .05, x + .05, -.02, .06, -4.3, -1.8), box(x - .05, x + .05, .06 + h, .11 + h, -3.7, -2.4)])), wood));

  const main = belt(FLY, { x: CX, y: MY, r: PR }, FLY.z, .125, false, .05); add(root, 'belt', main.o);
  /* ---- the work: the drum mixes, stops with its door down and empties; the wagon takes the load away ---- */
  const fx = group(); root.add(fx); const blob = new THREE.IcosahedronGeometry(.034, 1); blob.scale(1, 1.2, .9);
  const Y0 = MY - R + .06, Y1 = .5, DX = MX - .1, fall = flow({ n: 360, geo: blob, mat: wet, speed: 1, across: .17, stray: .075, mid: MZ + .19, paths: [[[DX, Y0], [DX - .02, (Y0 + Y1) / 2], [DX, Y1]]] });
  fx.add(fall.o); fall.update(0, () => false);
  const MIX = 16 * Math.PI, smooth = (x0, x1, x) => { const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); return t * t * (3 - 2 * t); };
  let a = 0, m = 0, stop = 13 * Math.PI, q = 0;   // m = how far the drum has turned, stop = where it empties next (door down), q = how far it has emptied, 0…1
  const wagonAt = [WX, .8, MZ + .4];
  function pose() {
    const p = 1 - (stop - m) / MIX, out = smooth(0, .17, p) - smooth(.7, .92, p), full = q ? smooth(.2, .8, q) : 1 - smooth(.25, .6, p), y = .47 + .4 * full;
    turnG.rotation.z = big.rotation.z = -m; small.rotation.z = m * 56 / 13;
    car.position.x = MX + (WX - MX) * out - .08 * (1 - out); wagonAt[0] = car.position.x;
    load.visible = full > .01; load.position.y = y; load.scale.x = .39 + (y - .45) * .44;
    lid.position.z = -.4 * (smooth(0, .15, q) - smooth(.85, 1, q));
  }
  pose();
  return {
    place: 'sea', speed: 80, shadowSize: 11, glade: { cx: -3.6, cz: -.8, a: 10.8, b: 7.6 },
    home: { pos: new V3(-20.3, 7.2, 25.2), target: new V3(-3.4, 1.7, -0.3), tallDrop: .4 },
    anchors: { belt: [-2.9, 2.35, .6], pulley: [CX, MY, .7], gears: [MX, MY, GZ + .06], drum: [MX - .2, MY + .45, MZ], wagon: wagonAt, cement: [-5.72, PY + .6, -2.8], gravel: [-7.6, .5, -3.2], mould: [mx, .8, mz + .5], blocks: [-9.5, 1.6, -2.6] },
    update(dt, { turn, exploded }) {
      a += turn * FLY.r / PR; wheel.rotation.z = a; main.move(turn * FLY.r); fx.visible = !exploded; if (!turn) return;
      if (m < stop) m = Math.min(stop, m + turn * FLY.r / PR * 13 / 56 * Math.min(1, .15 + (stop - m) / 2));   // a clutch lets the drum rest while the belt runs on
      else if ((q += turn * .035) >= 1) { q = 0; stop += MIX; }
      const top = Y0 - Math.max(0, q - .6) * 3.2, low = Y0 - Math.max(0, q - .12) * 6;   // the stream starts at the door and ends there
      fall.update(Math.min(turn * .16, .05), v => q > .12 && v.y > low && v.y < top + .1 && v.y > load.position.y);
      pose();
    },
  };
}
