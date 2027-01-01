/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The stone breaker (каменотрошачка) of the harbour: a jaw breaker of Blake's kind (patent of 1858), with a sorting drum.
// General arrangement as such machines had it; sizes are estimates, no single machine was copied. Only the outside is
// built: the chapter shows what the steam engine was used for.
import * as THREE from 'three';
import { V3 } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { FLY, mesh, group, at, merge, box, slab, rod, discZ, belt, flow, rocks, heap, pulley, bevel } from './machine.js';

// Part catalogue (structure only; names and texts are in portable-engine/i18n/<lang>/crusher.json); see parts.js
const P = (id, group, off, label = true) => ({ id, group, off, spread: 0, label });
export const GROUPS = ['power', 'machine', 'goods'];
export const PARTS = [
  P('engine', 'power', [0, 0, 0]), P('belt', 'power', [0, 0, 0]), P('wheels', 'power', [0, .3, 0]),
  P('jaws', 'machine', [0, 1.2, 0]), P('frame', 'machine', [0, 0, 0]), P('stand', 'machine', [0, -.02, 0], false), P('drum', 'machine', [-.9, .5, 0]),
  P('rawStone', 'goods', [0, .2, -1.2]), P('gravel', 'goods', [-.6, 0, .9]),
];

const SX = -5.05, SY = 2.0, WR = .46;              // the crankshaft with its two flywheels; one of them carries the belt
const CS = { x: -6.5, y: 1.278, z: .84, r: .24, small: .1, A: .15, B: .05 };   // the drum's drive: countershaft, its two pulleys, the bevel gears
const DR = { x0: -6.75, y0: 1.25, x1: -8.95, y1: 1.0, r: .3 };   // sorting drum, from … to

export function createCrusher({ add, MAT, std, root }) {
  const put = (id, ...o) => { const g = group(...o); add(root, id, g); return g; };
  const iron = std('#4a1d16', { roughness: .55, metalness: .2 }), wood = std('#4a321a', { roughness: .85, metalness: 0 }), rock = std('#5f594c', { roughness: .95, metalness: 0, flatShading: true }), worn = std('#8d9092', { roughness: .4, metalness: .7 });
  addSurfaceNoise(wood, { mottle: 1.6, color: .1, rough: .08, wave: 0, dent: .05, dentFreq: 9, streak: .16, streakFreq: 30, peel: .02, peelFreq: 90, peelRough: .03 });
  addSurfaceNoise(iron, { mottle: 1.6, color: .07, rough: .1, wave: 0, dent: .04, dentFreq: 14, peel: .02, peelFreq: 90, peelRough: .04 });
  addSurfaceNoise(rock, { mottle: 3, color: .14, rough: 0, wave: 0, dent: .2, dentFreq: 12, peel: .1, peelFreq: 60, peelRough: 0 });

  /* ---- frame: two heavy cast cheeks, the jaws between them at the left end ---- */
  const cheek = z => { const s = new THREE.Shape([[-4.62, 1.02], [-4.62, 1.62], [-4.86, 1.84], [-5.24, 1.84], [-5.42, 2.08], [-5.62, 2.14], [-6.3, 2.14], [-6.3, 1.02]].map(p => new THREE.Vector2(...p)));
    const h = new THREE.Path(); h.absellipse(-5.1, 1.37, .2, .15, 0, Math.PI * 2); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }).translate(0, 0, z); };
  put('frame', mesh(merge(cheek(-.38), cheek(.31), [-.4, .33].map(z => [box(-6.34, -4.56, 1.0, 1.08, z - .05, z + .12), box(-6.36, -6.24, 1.0, 2.17, z - .02, z + .09)]), box(-6.36, -6.2, 1.02, 2.12, -.36, .36), box(-4.66, -4.58, 1.08, 1.6, -.36, .36),
    [-.36, .36].map(z => [box(SX - .14, SX + .14, 1.84, 1.93, z - .07, z + .07), discZ(SX, SY, z - .07, z + .07, .11, 24)])), iron),
    mesh(merge([-6.3, -5.9, -5.0, -4.64].map(x => [-.44, .44].map(z => rod([x, 1.08, z], [x, 1.13, z], .022, 6))), [-5.6, -5.95].map(x => [-.42, .42].map(z => discZ(x, 1.98, z - .02, z + .02, .05, 6)))), MAT.iron));
  const ribs = (x, side) => [...Array(7)].map((_, i) => box(x, x + side * .03, 1.2, 2.12, -.26 + i * .085 - .022, -.26 + i * .085 + .022));
  const jaw = new THREE.Group(); jaw.position.set(-5.58, 2.05, 0);
  jaw.add(mesh(at(merge(box(-.06, .1, -.85, .06, -.3, .3), ribs(-.06, -1).map(g => g.translate(0, -2.05, 0))), 0, 0, 0, 0, 0, -.2), worn), mesh(discZ(0, .0, -.44, .44, .05, 20), MAT.iron));
  put('jaws', mesh(merge(box(-6.2, -6.14, 1.15, 2.12, -.3, .3), ribs(-6.14, 1)), worn)); put('jaws', jaw);

  /* ---- shaft, two flywheels ---- */
  const wheel = z => { const t = new THREE.LatheGeometry([[WR - .06, -.085], [WR, -.085], [WR, .085], [WR - .06, .085], [WR - .06, -.085]].map(p => new THREE.Vector2(...p)), 56).rotateX(Math.PI / 2);
    const arms = [...Array(5)].map((_, i) => at(new THREE.BoxGeometry(WR - .1, .07, .045).translate((WR + .02) / 2, 0, 0), 0, 0, 0, 0, 0, i / 5 * 2 * Math.PI)); return merge(t, arms, new THREE.CylinderGeometry(.09, .09, .2, 24).rotateX(Math.PI / 2)).translate(0, 0, z); };
  const shaft = new THREE.Group(); shaft.position.set(SX, SY, 0); shaft.add(mesh(merge(wheel(FLY.z), wheel(-FLY.z)), MAT.iron), mesh(rod([0, 0, -.74], [0, 0, .92], .05, 24), MAT.steel), mesh(pulley(CS.small, .1).translate(0, 0, CS.z), MAT.iron)); put('wheels', shaft);

  /* ---- timber stand, platform for the men who feed it, a ramp ---- */
  const leg = (x, z) => box(x - .08, x + .08, 0, .84, z - .08, z + .08), PL = { x0: -7.1, x1: -4.9, z0: -2.35, z1: -.85, y: 1.45 };
  put('stand', mesh(merge([-.4, .4].map(z => [box(-6.5, -4.4, .84, 1.0, z - .09, z + .09), leg(-6.3, z), leg(-4.62, z), slab(-6.25, .1, -5.5, .84, .09, z - .035, z + .035), slab(-4.67, .1, -5.4, .84, .09, z - .035, z + .035)]), [-6.3, -4.62].map(x => box(x - .07, x + .07, .3, .42, -.5, .5)),
    [...Array(7)].map((_, i) => box(PL.x0, PL.x1, PL.y - .05, PL.y, PL.z0 + i * .215 + .006, PL.z0 + (i + 1) * .215 - .006)), [PL.x0 + .1, -6, PL.x1 - .1].map(x => [box(x - .06, x + .06, PL.y - .17, PL.y - .05, PL.z0, PL.z1), ...[PL.z0 + .1, PL.z1 - .1].map(z => box(x - .06, x + .06, 0, PL.y - .17, z - .06, z + .06))]),
    [0, 1, 2].map(i => slab(PL.x1, PL.y - .03, PL.x1 + 2.9, .02, .05, PL.z0 + .25 + i * .27, PL.z0 + .25 + i * .27 + .26))), wood));

  /* ---- sorting drum: small holes first, large ones last; a chute leads the stones in ---- */
  const len = Math.hypot(DR.x1 - DR.x0, DR.y1 - DR.y0), tilt = new THREE.Group(); tilt.position.set(DR.x0, DR.y0, 0); tilt.rotation.z = Math.atan2(DR.y1 - DR.y0, DR.x1 - DR.x0);
  const spin = new THREE.Group(); tilt.add(spin);
  const ringX = (x, r = DR.r, t = .008) => at(new THREE.TorusGeometry(r, t, 6, 40), x, 0, 0, 0, Math.PI / 2), net = (x0, x1, n, step) => [[...Array(n)].map((_, i) => { const a = i / n * 2 * Math.PI, c = Math.cos(a) * DR.r, s = Math.sin(a) * DR.r; return rod([x0, c, s], [x1, c, s], .006, 5); }), [...Array(Math.round((x1 - x0) / step) + 1)].map((_, i) => ringX(x0 + i * step, DR.r, .006))];
  spin.add(mesh(merge(net(.03, .75, 40, .045), net(.78, 1.45, 24, .085), net(1.48, len - .03, 14, .14)), MAT.steel), mesh(merge([0, .765, 1.465, len].map(x => ringX(x, DR.r + .012, .022)), rod([-.25, 0, 0], [len + .2, 0, 0], .025, 16), [.02, 1.465, len - .02].map(x => [0, 1, 2].map(i => at(box(-.012, .012, -DR.r, DR.r, -.018, .018), x, 0, 0, i * Math.PI / 3)))), MAT.iron));
  // its drive: a small belt from the crankshaft to a countershaft, and a pair of bevel gears
  spin.add(mesh(at(bevel(CS.A, CS.B, 36), (CS.x - DR.x0) / Math.cos(tilt.rotation.z) + CS.B, 0, 0, 0, -Math.PI / 2), MAT.iron));
  const counter = new THREE.Group(); counter.position.set(CS.x, CS.y, 0);
  counter.add(mesh(merge(at(bevel(CS.B, CS.A, 12), 0, 0, CS.A, 0, Math.PI, Math.PI / 12), pulley(CS.r, .1, 5).translate(0, 0, CS.z)), MAT.iron), mesh(rod([0, 0, CS.A], [0, 0, CS.z + .08], .022, 16), MAT.steel));
  put('drum', tilt); put('drum', counter);
  put('drum', mesh(merge(box(CS.x - .05, CS.x + .05, 1.0, CS.y - .03, .35, .45), box(CS.x - .05, CS.x + .05, 0, CS.y - .03, .63, .73), box(CS.x - .16, CS.x + .16, -.02, .06, .6, .76)), wood), mesh(merge([.4, .68].map(z => [discZ(CS.x, CS.y, z - .05, z + .05, .045, 18), box(CS.x - .08, CS.x + .08, CS.y - .05, CS.y - .025, z - .05, z + .05)])), MAT.iron));
  put('drum', mesh(merge([[DR.x0 + .08, DR.y0], [DR.x1 - .12, DR.y1 - .02]].map(([x, y]) => [-.42, .42].map(z => rod([x, 0, z * 1.25], [x, y - .05, z * .16], .05, 8)).concat(box(x - .05, x + .05, y - .1, y - .02, -.16, .16)))), wood),
    mesh(merge(slab(-6.05, 1.1, -6.74, .98, .02, -.24, .24), slab(-6.15, 1.0, -6.2, .9, .02, -.3, .3)), iron));

  /* ---- stones: large ones on the platform and behind it, three sizes of broken stone under the drum ---- */
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  put('rawStone', mesh(merge(heap(-3.9, -3.55, 1.0, .75, 62, .17), rocks(26, () => { const d = rnd(); return [-6.75 + rnd() * 1.5, PL.y + .1 + (rnd() < .3 ? .16 : 0), -2.1 + d * .95, .11 + rnd() * .05]; })), rock));
  put('gravel', mesh(merge(heap(-7.12, .12, .5, .46, 420, .028), heap(-7.85, .12, .52, .5, 240, .048), heap(-8.75, .12, .62, .5, 130, .08)), rock));

  const main = belt(FLY, { x: SX, y: SY, r: WR }, FLY.z, .125, false, .05); add(root, 'belt', main.o);
  const side = belt({ x: SX, y: SY, r: CS.small }, { x: CS.x, y: CS.y, r: CS.r }, CS.z, .075, false, .02); add(root, 'drum', side.o);
  const fx = group(); root.add(fx); const sg = s => { const g = new THREE.IcosahedronGeometry(s, 0); g.scale(1, .8, 1.15); return g; };
  const big = flow({ n: 7, geo: sg(.1), mat: rock, speed: .5, across: .3, stray: .01, paths: [[[-6.0, 1.58, -1.15], [-5.95, 1.95, -.7], [-5.9, 2.3, -.25], [-5.88, 2.16, -.05], [-5.9, 1.85, 0], [-5.95, 1.55, 0]]] });
  const small = flow({ n: 130, geo: sg(.035), mat: rock, speed: .55, across: .3, stray: .02, paths: [[[-6, 1.2], [-6.1, 1.1], [-6.8, 1.0], [-7.1, .98], [-7.15, .4]], [[-6, 1.2], [-6.1, 1.1], [-6.8, 1.0], [-7.85, .88], [-7.9, .42]], [[-6, 1.2], [-6.1, 1.1], [-6.8, 1.0], [-8.9, .74], [-9.05, .7], [-9.0, .25]]] });
  fx.add(big.o, small.o); big.update(0); small.update(0);

  let a = 0;
  return {
    place: 'sea', speed: 80, shadowSize: 11, glade: { cx: -3.3, cz: -.8, a: 10.8, b: 7.6 },
    home: { pos: new V3(-19.7, 6.7, 25.2), target: new V3(-3, 1.75, -0.3), tallDrop: .4 },
    anchors: { belt: [-3.0, 2.5, .6], wheels: [SX, SY, .72], jaws: [-5.9, 2.15, 0], frame: [-5.6, 1.35, .4], drum: [-8.0, 1.3, .2], rawStone: [-6, 1.7, -1.6], gravel: [-8.75, .4, .4] },
    update(dt, { turn, exploded }) {
      a += turn * FLY.r / WR; shaft.rotation.z = a; counter.rotation.z = a * CS.small / CS.r; spin.rotation.x = -a * CS.small / CS.r * CS.B / CS.A;
      main.move(turn * FLY.r); side.move(turn * FLY.r / WR * CS.small);
      jaw.rotation.z = -.018 - .018 * Math.sin(a);
      fx.visible = side.o.visible = !exploded; if (turn) { const d = Math.min(turn * .14, .05); big.update(d); small.update(d); }
    },
  };
}
