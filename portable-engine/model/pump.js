/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The centrifugal pump (центробежна помпа) of the third chapter: it empties a pit on a building site, driven by the
// engine's belt. Shape after plain single-inlet pumps of the 1800s; sizes are estimates (pipes about 20 cm across).
// Only the outside is built: the chapter shows what the steam engine was used for.
import * as THREE from 'three';
import { V3, canvasTex, smooth } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { FLY, mesh, group, at, merge, box, slab, rod, discZ, pipe, pulley, belt, flow } from './machine.js';

// Part catalogue (structure only; names and texts are in portable-engine/i18n/<lang>/pump.json); see parts.js
const P = (id, group, off, label = true) => ({ id, group, off, spread: 0, label });
export const GROUPS = ['power', 'machine', 'goods'];
export const PARTS = [
  P('engine', 'power', [0, 0, 0]), P('belt', 'power', [0, 0, 0]), P('pulley', 'power', [0, 0, .7]),
  P('pump', 'machine', [0, .5, 0]), P('suction', 'machine', [0, .9, -.5]), P('channel', 'machine', [-.8, .3, 0]), P('pit', 'goods', [0, 0, 0]),
];

const PX = -5.3, PY = .86, PR = .2;                  // the pump's shaft; its belt pulley
export const PIT = { x0: -6.55, x1: -3.95, z0: -3.5, z1: -1.3, y: -1.7 }, WATER = -.75;
const DY = PY + .37, FX0 = PX - 1.05, FX1 = PX - 4.2;   // discharge pipe height; the wooden channel, from … to

export function createPump({ add, MAT, std, root }) {
  const put = (id, ...o) => { const g = group(...o); add(root, id, g); return g; };
  const iron = std('#3b4a4c', { roughness: .5, metalness: .25 }), wood = std('#4a321a', { roughness: .85, metalness: 0 }), dark = std('#402b16', { roughness: .85, metalness: 0 });
  for (const m of [wood, dark]) addSurfaceNoise(m, { mottle: 1.6, color: .1, rough: .08, wave: 0, dent: .05, dentFreq: 9, streak: .16, streakFreq: 30, peel: .02, peelFreq: 90, peelRough: .03 });
  addSurfaceNoise(iron, { mottle: 1.6, color: .05, rough: .1, wave: 0, dent: .04, dentFreq: 14, peel: .02, peelFreq: 90, peelRough: .04 });

  /* ---- the pump: a snail-shaped case on a timber bed, its shaft in two bearings, the pulley at the end ---- */
  const A0 = Math.PI * .55, A1 = Math.PI * 2.5, rad = a => .31 + .16 * (a - A0) / (A1 - A0);
  const snail = new THREE.Shape(); for (let i = 0; i <= 72; i++) { const a = A0 + (A1 - A0) * i / 72, r = rad(a); snail[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
  snail.lineTo(-.34, .47); snail.lineTo(-.34, .27); snail.closePath();
  const flange = (x, y, z, axis, r = .165) => { const g = [new THREE.CylinderGeometry(r, r, .03, 32), ...[...Array(8)].map((_, i) => new THREE.CylinderGeometry(.014, .014, .055, 6).translate(.135 * Math.cos(i * .785), 0, .135 * Math.sin(i * .785)))]; return merge(g.map(q => at(q, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0))); };
  const rim = [...Array(18)].map((_, i) => { const a = A0 + .15 + (A1 - A0 - .5) * i / 17, r = rad(a) + .012; return discZ(PX + r * Math.cos(a), PY + r * Math.sin(a), -.16, .16, .016, 6); });
  put('pump', mesh(merge(new THREE.ExtrudeGeometry(snail, { depth: .14, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 5, curveSegments: 8 }).translate(PX, PY, -.07), rim,
    discZ(PX, PY, -.2, -.1, .17), discZ(PX, PY, .1, .2, .09), rod([PX + .08, PY + .42, 0], [PX + .08, PY + .62, 0], .018), at(new THREE.CylinderGeometry(.065, .02, .09, 20), PX + .08, PY + .66, 0),
    box(PX - .3, PX + .3, .3, .36, -.18, .5), box(PX - .2, PX - .12, .3, PY - .2, -.07, .07), box(PX + .12, PX + .2, .3, PY - .2, -.07, .07),
    [.3, .44].map(z => [slab(PX - .12, .36, PX - .04, PY - .05, .05, z - .03, z + .03), slab(PX + .12, .36, PX + .04, PY - .05, .05, z - .03, z + .03), discZ(PX, PY, z - .04, z + .04, .07, 24)])), iron),
    mesh(merge([-.3, .3].map(x => box(PX + x - .09, PX + x + .09, .06, .3, -.45, .95)), [-.3, .8].map(z => box(PX - .75, PX + .75, -.02, .08, z - .09, z + .09))), dark));
  const wheel = new THREE.Group(); wheel.position.set(PX, PY, FLY.z); wheel.add(mesh(pulley(PR, .17), MAT.iron), mesh(rod([0, 0, -.45], [0, 0, .13], .026, 20), MAT.steel)); put('pulley', wheel);

  /* ---- suction pipe down into the pit, with its strainer ---- */
  const SZ = -2.25, r = .1;
  put('suction', mesh(merge(pipe([[PX, PY, -.2], [PX, PY, -.5], [PX, PY, SZ + .32], [PX, PY - .03, SZ + .1], [PX, PY - .14, SZ], [PX, PY - .4, SZ], [PX, -1.1, SZ]], r, 90), flange(PX, PY, -.23, 'z'), flange(PX, PY, -1.0, 'z'), flange(PX, PY - .45, SZ, 'y')), iron),
    mesh(merge(rod([PX, -1.42, SZ], [PX, -1.08, SZ], .15, 24), [...Array(14)].map((_, i) => rod([PX + .155 * Math.cos(i * .449), -1.42, SZ + .155 * Math.sin(i * .449)], [PX + .155 * Math.cos(i * .449), -1.1, SZ + .155 * Math.sin(i * .449)], .01, 6))), MAT.iron));

  /* ---- the pit, lined with boards, water at the bottom ---- */
  const lining = [], K = PIT, n = 15;
  for (let i = 0; i < n; i++) { const a = K.x0 + (K.x1 - K.x0) * i / n, c = K.x0 + (K.x1 - K.x0) * (i + 1) / n; for (const z of [K.z0, K.z1]) lining.push(box(a + .005, c - .005, K.y, .1 + .05 * ((i * 7) % 3), z - .03, z + .03)); }
  for (let i = 0; i < 13; i++) { const a = K.z0 + (K.z1 - K.z0) * i / 13, c = K.z0 + (K.z1 - K.z0) * (i + 1) / 13; for (const x of [K.x0, K.x1]) lining.push(box(x - .03, x + .03, K.y, .1 + .05 * ((i * 5) % 3), a + .005, c - .005)); }
  const ripple = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#4f7c86'; c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${i % 2 ? '190,225,225' : '30,70,85'},.22)`; c.lineWidth = 1 + i % 3; const y = (i * 47) % H; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + 3 * Math.sin(x / W * 6.283 * (1 + i % 3) + i)); c.stroke(); } });
  ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
  const waterMat = new THREE.MeshStandardMaterial({ map: ripple, roughness: .12, metalness: 0, envMapIntensity: 1.1 });
  const plane = (x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); return g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); };
  const still = waterMat.clone(); still.map = ripple.clone(); still.map.needsUpdate = true; still.color.set('#8d9f8c');
  put('pit', mesh(merge(lining), wood), mesh(merge([-.35, -1.25].map(y => [box(K.x0, K.x1, y - .07, y + .07, K.z0 + .03, K.z0 + .13), box(K.x0, K.x1, y - .07, y + .07, K.z1 - .13, K.z1 - .03), box(K.x0 + .03, K.x0 + .13, y - .07, y + .07, K.z0, K.z1), box(K.x1 - .13, K.x1 - .03, y - .07, y + .07, K.z0, K.z1)]),
    box(K.x0 - .3, K.x1 + .3, -.02, .06, K.z1 + .03, K.z1 + .3), box(K.x0 - .3, K.x1 + .3, -.02, .06, K.z0 - .3, K.z0 - .03), box(K.x0 - .3, K.x0 - .03, -.02, .06, K.z0 - .03, K.z1 + .03), box(K.x1 + .03, K.x1 + .3, -.02, .06, K.z0 - .03, K.z1 + .03)), dark), mesh(plane(K.x0, K.x1, K.z0, K.z1, WATER), still));

  /* ---- delivery pipe and the wooden channel that leads the water away ---- */
  put('channel', mesh(merge(pipe([[PX - .3, DY, 0], [PX - .6, DY, 0], [PX - .95, DY, 0], [PX - 1.15, DY - .03, 0], [PX - 1.25, DY - .14, 0], [PX - 1.27, DY - .3, 0]], r, 60), flange(PX - .36, DY, 0, 'x')), iron));
  const fy = x => .5 - .2 * (FX0 - x) / (FX0 - FX1), board = (y, th, z0, z1) => slab(FX0, fy(FX0) + y, FX1, fy(FX1) + y, th, z0, z1);
  const legs = [FX0 - .25, (FX0 + FX1) / 2, FX1 + .4].map(x => [box(x - .05, x + .05, fy(x) - .1, fy(x) - .02, -.42, .42), ...[-1, 1].map(s => rod([x, fy(x) - .05, s * .3], [x, -.05, s * .42], .035, 8))]);
  put('channel', mesh(merge(board(0, .03, -.3, .3), board(.15, .3, -.33, -.3), board(.15, .3, .3, .33), box(FX0 - .015, FX0 + .015, fy(FX0), fy(FX0) + .3, -.3, .3)), wood), mesh(merge(legs), dark));
  // moving water: in the channel, the two falls, and the pool where it runs out
  const run = new THREE.Group(); root.add(run);
  const sheet = (pts, w) => { const pos = [], uv = [], idx = []; let L = 0; pts.forEach(([x, y], i) => { if (i) L += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); for (const s of [-1, 1]) { pos.push(x, y, s * w(i / (pts.length - 1))); uv.push(L, (s + 1) / 2); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  waterMat.side = THREE.DoubleSide; waterMat.color.set('#b9d9dd');
  const fall = [...Array(9)].map((_, i) => { const f = i / 8; return [FX1 - .38 * f, fy(FX1) + .13 - (fy(FX1) + .1) * f * f]; });
  run.add(mesh(sheet([[FX0 - .02, fy(FX0) + .13], [FX1, fy(FX1) + .13], ...fall.slice(1)], f => f < .15 ? .295 : .28 + .05 * f), waterMat));
  const jet = mesh(new THREE.CylinderGeometry(.085, .1, DY - .3 - fy(FX0) - .1, 20, 1, true).translate(PX - 1.27, (DY - .3 + fy(FX0) + .1) / 2, 0), waterMat); run.add(jet);
  const pool = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#31494a', roughness: .55, envMapIntensity: .3, transparent: true, opacity: .8, depthWrite: false, alphaMap: canvasTex(128, 128, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#ccc'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, W); }) }));
  pool.scale.set(1.5, 1, .85); pool.position.set(FX1 - .75, .07, 0); root.add(pool);
  const drops = flow({ n: 90, geo: new THREE.SphereGeometry(.018, 6, 5), mat: new THREE.MeshStandardMaterial({ color: '#e4f3f4', roughness: .2 }), speed: 1, across: .5, stray: .05, paths: [fall.map(p => [...p]), [[FX1 - .36, .05], [FX1 - .5, .2], [FX1 - .7, .04]], [[PX - 1.3, fy(FX0) + .14], [PX - 1.45, fy(FX0) + .26], [PX - 1.65, fy(FX0) + .13]]] });
  run.add(drops.o); drops.update(0);

  const main = belt(FLY, { x: PX, y: PY, r: PR }, FLY.z, .125, false, .06);
  add(root, 'belt', main.o);

  let angle = 0, wet = 0;
  return {
    place: 'sea', speed: 80, shadowSize: 11, pit: PIT, glade: { cx: -3.6, cz: -1.2, a: 10.8, b: 7.8 },
    home: { pos: new V3(-19.6, 9, 24.1), target: new V3(-3.2, 1.5, -0.3), tallDrop: .4 },
    anchors: { belt: [-3.1, 1.5, .6], pulley: [PX, PY, FLY.z + .1], pump: [PX, PY + .5, 0], suction: [PX, PY, -1.2], pit: [PIT.x1 - .5, 0, -2.6], channel: [PX - 2.9, .6, .3] },
    update(dt, { k, turn, exploded }) {
      angle += Math.min(turn * FLY.r / PR, 8 * dt); wheel.rotation.z = angle; main.move(turn * FLY.r);
      const goal = smooth(.28, .5, k); wet += (goal - wet) * Math.min(1, dt * 1.5);   // too slow, and the water does not rise
      run.visible = wet > .05 && !exploded; run.scale.set(1, 1, .35 + .65 * wet);
      ripple.offset.x -= dt * (.3 + .9 * wet); still.map.offset.y += dt * .01; if (turn) drops.update(dt * 1.3);
    },
  };
}
