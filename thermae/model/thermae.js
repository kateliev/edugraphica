/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Roman Thermae of Odessos (Varna) — procedural 3D model.
// Built to K. Vacheva's measured plans and her south-facade reconstruction (sources and the numbers used:
// documentation/varna-thermae-sources.md). The vault forms follow the museum's own reconstruction drawing.
// Everything above the walls is a reconstruction.
//
// Units: metres. Plan coordinates (x, z): x east of the axis of symmetry, z south of the outer face of the
// north wall (as measured on the plan). World: +x east, +y up (0 = the bath floor), +z south; Z = z − ZC,
// so the model's origin sits about in the middle of the building.
// The building is symmetrical: everything west of the axis is written once in half(s) and mirrored (s = ±1).
//
// Kept in mind for a later "drawing" look: plain solids with crisp edges (no bevels, no textures), and one
// material per kind of surface (walls, vault outside, vault inside, floors, stone, water, tiles), so an ink-line
// or flat-tone renderer can tell them apart.
import * as THREE from 'three';
import { mergeBufferGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, UP, rnd, gridGeo } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise, addSurfacePattern, addCutCap } from '../../assets/js/explorer/surface.js';
import { DRAWING } from '../../assets/js/explorer/drawn.js';
import { createToday, createTodaySite, grassAt, addBroadTrees } from './today.js';

const ZC = 34;   // plan z of the world origin
// Heights (bath floor = 0). South ground and the terrace from Vacheva 1985, plate I.2; spring = where a vault starts.
const H = {
  found: -4.5,   // foundations: walls start here, below the lowest ground
  street: .6,    // the north street (three steps down to the vestibules)
  south: -3.7,   // the ground in front of the south terrace
  shop: 5.6,     // shop walls
  vest: 8,       // vestibule vault spring
  bas: 10,       // basilica hall
  apo: 11,       // apodyteria
  fr: 16.5,      // frigidarium (groin vault, crown 21.5)
  tep: 12.5,     // tepidarium
  cal: 10,       // caldarium (crown 17.5, about 21 m above the south ground)
  sr: 4.8,       // the south rooms and their apses (cornice ≈ 4.6)
};

// Masonry drawn on the surfaces (surface.js addSurfacePattern). Each pattern fades out where it would be finer than
// a few pixels, so from afar the walls stay plain and close up they show how they are built.
// egLine: 1 on a joint line of width w (metres) every `step`, softened to the pixel.
const LINES = `
float egLine(float v, float step, float w) { float d = abs(fract(v / step + .5) - .5) * step, a = fwidth(v); return (1.0 - smoothstep(w * .5, w * .5 + a, d)) * (1.0 - smoothstep(.12, .4, a / step)); }`;
// Walls: opus mixtum, bands of stone with bands of brick between them (the heights of the bands are a guess), outside
// only: inside the rooms the walls were faced with marble (BTS, museum). Inside = a point just off the face lies in a
// room: boxes of |x| from…to, z from…to (plan), up to y. The caldarium's and the corner rooms' apses count as inside too.
const masonry = (inside, wear = '') => `${LINES}
bool egIn(vec3 q, float x0, float x1, float z0, float z1, float y) { return q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1 && q.y < y; }
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  if (abs(n.y) > .5) return;
  vec3 q = p + n * .4; q.x = abs(q.x); q.z += ${ZC.toFixed(1)};
  ${inside ? `if (egIn(q, 0., 30., 6.4, 19.8, 15.5) || egIn(q, 30., 39.5, .8, 19.8, 11.8) || egIn(q, 16.4, 37.7, 21.2, 43.4, 20.) || egIn(q, 0., 16.6, 21.2, 31.6, 21.)
    || egIn(q, 0., 16.6, 33., 43.4, 17.) || egIn(q, 0., 10.7, 44.8, 60.3, 16.5) || egIn(q, 11.8, 40.2, 44.8, 60.3, 9.)
    || length(q.xz - vec2(0., 60.)) < 6.6 || length(q.xz - vec2(35.25, 60.)) < 4.9) return;` : ''}
  float v = p.y + .35, u = abs(n.x) > abs(n.z) ? p.z : p.x, f = mod(v, 1.8);
  float a = fwidth(v), brick = smoothstep(1.2 - a, 1.2 + a, f) * (1.0 - smoothstep(1.8 - a, 1.8, f)) * (1.0 - smoothstep(.5, 1.4, a / .6));
  float row = floor(v / .3);
  float joint = max(egLine(v, .3, .03), egLine(u + mod(row, 2.0) * .27 + egHash(vec3(row, 3., 1.)) * .3, .55, .03) * .7) * (1.0 - brick);   // rows of squared stones
  joint = max(joint, egLine(v, .1, .02) * brick);                                                                                            // thin bricks
  col = mix(col, vec3(.62, .30, .19), brick * .5);
  col *= 1.0 - .28 * joint;
  ${wear}
}`;
const MIXTUM = masonry(true);
// The ruins of today: the marble and the plaster are gone, so the masonry shows on every side, stained in patches.
const RUIN = masonry(false, 'float st = egNoiseD(vec3(p.x * .5, p.y * .22, p.z * .5)).x; col = mix(col, vec3(.52, .21, .12), brick * .4); col *= .8 + .36 * st;');
// The base of the south terrace: dressed blocks in courses of 0.5 m and 1 m (opus quadratum, Vacheva 1985).
const ASHLAR = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  if (abs(n.y) > .5 || p.y > -.1) return;
  float v = p.y + 3.7, f = mod(v, 1.5), course = floor(v / 1.5) * 2.0 + step(.5, f), u = abs(n.x) > abs(n.z) ? p.z : p.x;
  float joint = max(max(egLine(v, 1.5, .035), egLine(v - .5, 1.5, .035)), egLine(u + mod(course, 2.0) * .8 + egHash(vec3(course, 1., 7.)) * .5, 1.6, .035));
  col *= 1.0 - .32 * joint;
}`;
// Roofs: rows of cover tiles running down the slope, and the overlaps of the flat tiles across it.
const TILES = `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  if (n.y < .5) return;
  bool ew = abs(n.x) > abs(n.z);
  float u = ew ? p.z : p.x, s = ew ? p.x : p.z;
  float rib = egLine(u, .75, .2);
  col *= 1.0 + .14 * rib - .34 * max(egLine(u - .13, .75, .05), egLine(u + .13, .75, .05)) - .22 * egLine(s, .9, .05) * (1.0 - rib);
}`;
// The same tiles bedded in mortar straight on a barrel vault: the rows of cover tiles run over the curve from spring to
// spring, the overlaps follow its arc, and a row of ridge tiles closes the crown. barrels = [{ axis, c, a0, a1, ys, r }] in
// the mesh's own space (c = centre of the span, r = radius of the outside), so the pattern knows which vault a point is on.
const vaultTiles = barrels => {
  const f = v => v.toFixed(3);
  return `${LINES}
void egPattern(inout vec3 col, vec3 p, vec3 n) {
  float u = 0., s = 0., R = 0.;   // u: along the vault, s: along the arc from the crown, R: radius
  ${barrels.map(({ axis, c, a0, a1, ys, r }) => {
    const [al, ac] = axis === 'x' ? ['p.x', 'p.z'] : ['p.z', 'p.x'];
    return `if (${al} > ${f(Math.min(a0, a1) - .01)} && ${al} < ${f(Math.max(a0, a1) + .01)} && abs(length(vec2(${ac} - ${f(c)}, p.y - ${f(ys)})) - ${f(r)}) < .12) { u = ${al}; R = ${f(r)}; s = R * atan(${ac} - ${f(c)}, max(p.y - ${f(ys)}, 0.)); }`;
  }).join('\n  ')}
  float side = abs(s), rib = egLine(u, .75, .2), fade = 1.0 - smoothstep(.12, .4, max(fwidth(u) / .75, fwidth(side) / .9));
  if (R == 0.) return;
  float ridge = 1.0 - smoothstep(.2, .2 + fwidth(side), side);
  col *= 1.0 + fade * .1 * (egHash(vec3(floor(u / .75), floor(s / .9), R)) - .5);   // no two tiles are fired alike
  float tiles = 1.0 + .14 * rib - .34 * max(egLine(u - .13, .75, .05), egLine(u + .13, .75, .05)) - .22 * egLine(side, .9, .05) * (1.0 - rib);
  col *= mix(1.0, mix(tiles, 1.1 - .25 * egLine(u, .6, .05), ridge) * (1.0 - .3 * egLine(side - .23, 100., .06)), .45);   // .45: fainter than on the sloped roofs, as the covering is not known
}`;
};

// Plan ground height at z: the town slopes down to the south (to the sea).
export const groundAt = z => z <= 0 ? H.street : z <= 61.2 ? H.street + (H.south - H.street) * z / 61.2 : Math.max(H.south - Math.max(0, z - 80) * .025, -9);

export function createThermae({ registry, M, t }) {
  // The explorer builds the model before the stage, which switches three.js to sRGB colour management.
  // Switch it here already, so the colours below are read as the sRGB values they are (else they come out pale).
  THREE.ColorManagement.legacyMode = false;
  const root = new THREE.Group();

  /* =====================================================================
     MATERIALS
     ===================================================================== */
  const cut = { cut: 'sec' };   // the section view clips these (registry.setCut)
  const std = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .9, clipShadows: true, ...o }); m.userData = { ...cut }; return m; };
  const MAT = {
    wall: addSurfaceNoise(std('#e2cbb0'), { mottle: .45, color: .05, rough: .06, wave: 0, peel: 0 }),          // lime-plastered masonry (opus mixtum under it)
    vaultOut: addSurfaceNoise(std('#d4a183', { side: THREE.DoubleSide }), { mottle: .5, color: .06, rough: .06, wave: 0, peel: 0 }),   // the mortar skin over the vaults
    vaultTile: addSurfaceNoise(std('#b65f43', { roughness: .85, side: THREE.DoubleSide }), { mottle: .8, color: .07, rough: .04, wave: 0, peel: 0 }),   // tiles laid on the barrel vaults
    vaultIn: std('#f2ebe0', { roughness: .95, side: THREE.DoubleSide }),                                       // plastered ceilings
    floor: std('#ebe7df', { roughness: .75, envMapIntensity: .45 }),                                           // marble (little sky in it: most floors are indoors)
    stone: addSurfaceNoise(std('#d8cdb9'), { mottle: .5, color: .05, rough: .06, wave: 0, peel: 0 }),         // dressed stone: terrace, steps, columns
    basin: std('#cfd9dc', { roughness: .4 }),                                                                  // grey-white marble of the pools
    water: std('#2f8cae', { roughness: .06, metalness: .05, transparent: true, opacity: .8, side: THREE.FrontSide }),
    tile: addSurfaceNoise(std('#b65f43', { roughness: .85 }), { mottle: .8, color: .07, rough: .04, wave: 0, peel: 0 }),                                                                  // roof tiles
    paving: std('#cbbfa7', { roughness: 1 }),
    bronze: std('#8d6b3c', { roughness: .4, metalness: .6 }),                                                 // fountain spouts
    marble: std('#f1ece3', { roughness: .45 }),                                                                // statues
    brick: std('#ad6a4e', { roughness: .9 }),                                                                  // hypocaust floor and pillars, furnaces
    earth: std('#b49e80', { roughness: 1 }),                                                                   // the fill under the unheated rooms
    dark: std('#2c2622', { roughness: 1 }),                                                                    // openings
    fire: std('#3a1d10', { emissive: '#ff7426', emissiveIntensity: 1.4 }),
  };
  addSurfacePattern(MAT.wall, { key: 'mixtum', glsl: MIXTUM }); addSurfacePattern(MAT.stone, { key: 'ashlar', glsl: ASHLAR }); addSurfacePattern(MAT.tile, { key: 'tiles', glsl: TILES });
  // Cut faces. Walls, floors and every other closed solid get a true cut face drawn on the cutting plane
  // (CUT FACES below); the vault shells, which are not closed, show their inside in the same colour.
  MAT.water.userData.keepColor = true;   // stays blue when the parts round it turn pale or get the highlight
  const CUT = '#b39478';
  addCutCap(MAT.vaultOut, CUT); addCutCap(MAT.vaultTile, CUT); addCutCap(MAT.vaultIn, CUT);
  // The site today (today.js): not cut by the section or the floors.
  const now = (color, o = {}, noisy = true) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .92, ...o }); return noisy ? addSurfaceNoise(m, { mottle: .5, color: .05, rough: .05, wave: 0, peel: 0 }) : m; };
  const NOW = {
    ruin: now('#cdb18f'), stone: now('#d9d2c1'), plaster: now('#f1e4c0'), facing: now('#d8bd86'), trim: now('#e6d9b8'), tile: now('#b9553a'), metal: now('#9b9d99', { roughness: .6 }),
    white: now('#f5f1e6'), dark: now('#2f3133', {}, false), steel: now('#5d5f60', {}, false), glass: now('#59707b', { roughness: .25 }, false), cover: now('#c4ccca', { roughness: .5 }, false), redCover: now('#8f3b30', {}, false),
    skin: now('#c4946f', {}, false), trousers: now('#3f4a5c', {}, false), shirtA: now('#c9543c', {}, false), shirtB: now('#3f78a0', {}, false), shirtC: now('#ece7da', {}, false),
  };
  addSurfacePattern(NOW.ruin, { key: 'ruin', glsl: RUIN }); addSurfacePattern(NOW.tile, { key: 'tiles', glsl: TILES });

  /* =====================================================================
     BUCKETS: every piece goes into (part, material, role); one merged mesh each.
     role 'base' stays put; 'vault' and 'roof' lift in the exploded view and hide with Roofs off.
     ===================================================================== */
  const buckets = new Map();
  function prep(g) {
    const h = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
    if (!h.attributes.normal) h.computeVertexNormals();
    return h;
  }
  const put = (part, mat, role, g) => { const k = `${part}|${mat}|${role}`; (buckets.get(k) || buckets.set(k, []).get(k)).push(prep(g)); };

  // ---- geometry helpers (plan coordinates in, world out)
  const CREASE = Math.PI / 6;   // faces meeting at less than this share their normals
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const arc = (cx, cz, r, a0, a1, n = 32) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
  const v2 = ([x, z]) => new THREE.Vector2(x, ZC - z);

  // Horizontal slab: a plan outline (with holes) from y0 to y1.
  function slab(part, mat, role, pts, y0, y1, holes = []) {
    // outline one way round, holes the other: three.js turns them only together, and a hole the wrong way
    // round has its sides inside out, which the cut faces (stencil count) show as a stray frame
    const turned = (ps, cw) => { const v = ps.map(v2); return THREE.ShapeUtils.isClockWise(v) === cw ? v : v.reverse(); };
    const s = new THREE.Shape(turned(pts, false));
    for (const h of holes) s.holes.push(new THREE.Path(turned(h, true)));
    const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    put(part, mat, role, toCreasedNormals(g, CREASE));   // curved sides shade smoothly (no facets), corners stay sharp
  }
  // Flat sheet facing up (water surfaces).
  function sheet(part, mat, pts, y) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(v2)));
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    put(part, mat, 'base', g);
  }

  // An opening in a wall outline: u = centre along the wall, w = width, from y up h, then a round or
  // elliptical arch (ry) on top, or flat.
  function opening(u, w, y, h, arch, ry) {
    const p = new THREE.Path(), a = u - w / 2, b = u + w / 2;
    p.moveTo(a, y); p.lineTo(b, y); p.lineTo(b, y + h);
    if (arch) p.absellipse(u, y + h, w / 2, ry ?? w / 2, 0, Math.PI, false); else p.lineTo(a, y + h);
    p.lineTo(a, y);
    return p;
  }
  // Extrude an outline drawn in the wall's own plane (u along a→b, y up) and stand it on the line a→b.
  function placeWall(shape, ax, az, bx, bz, t) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 32 });
    g.translate(0, 0, -t / 2);
    g.rotateY(Math.atan2(-(bz - az), bx - ax)); g.translate(ax, 0, az - ZC);
    return toCreasedNormals(g, CREASE);   // smooth arches and lunettes
  }
  // Straight wall on its centre line a→b, thickness t, from y0 up to y1.
  // holes: [{ at, w, y = 0, h, arch, ry }] — at = plan x (wall along x) or z (wall along z) of the opening's centre.
  function W(ax, az, bx, bz, t, y1, holes = [], { y0 = H.found, part = 'walls', mat = 'wall' } = {}) {
    const L = Math.hypot(bx - ax, bz - az), alongX = Math.abs(bx - ax) > Math.abs(bz - az);
    const s = new THREE.Shape(); s.moveTo(0, y0); s.lineTo(L, y0); s.lineTo(L, y1); s.lineTo(0, y1); s.lineTo(0, y0);
    for (const o of holes) {
      const u = alongX ? (o.at - ax) * Math.sign(bx - ax) : (o.at - az) * Math.sign(bz - az);
      s.holes.push(opening(u, o.w, o.y ?? 0, o.h, o.arch, o.ry));
    }
    put(part, mat, 'base', placeWall(s, ax, az, bx, bz, t));
  }
  // Gable (lunette) wall closing the end of a vault: a half-ellipse a→b wide and `rise` high above the spring ys,
  // drawn to the outside of the vault shell; win = { w, y, h } an arched window in it.
  function gable(ax, az, bx, bz, t, ys, rise, win) {
    const L = Math.hypot(bx - ax, bz - az), s = new THREE.Shape(), m = .08;   // a little larger than the shell, so its edge does not flicker
    s.moveTo(-m, ys); s.lineTo(L + m, ys); s.absellipse(L / 2, ys, L / 2 + m, rise + m, 0, Math.PI, false);
    if (win) s.holes.push(opening(L / 2, win.w, win.y, win.h, true));
    put('walls', 'wall', 'roof', placeWall(s, ax, az, bx, bz, t));   // goes with the vaults (Roofs off, exploded view)
  }

  // Quads with explicit normals (curved walls, sloped roofs): non-indexed triangles.
  function quadsGeo(build) {
    const pos = [], nrm = [];
    const quad = (ps, ns) => {
      const nn = ns.isVector3 ? [ns, ns, ns, ns] : ns;
      const f = ps[1].clone().sub(ps[0]).cross(ps[2].clone().sub(ps[0])).dot(nn[0]) >= 0;
      for (const i of f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(ps[i].x, ps[i].y, ps[i].z); nrm.push(nn[i].x, nn[i].y, nn[i].z); }
    };
    build(quad);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  }
  const DOWN = new V3(0, -1, 0);
  // Curved wall: a ring sector round (cx, cz) between radii r0 < r1, plan angles a0…a1 (x = cx + r cos a,
  // z = cz + r sin a; 0…π = a half-circle bulging south), from y0 to y1.
  // wins: [{ a, w, y0, y1 }] window openings (a = centre angle, w = width on the inside face).
  function ringWall(part, mat, cx, cz, r0, r1, y0, y1, wins = [], a0 = 0, a1 = Math.PI, seg = 48) {
    put(part, mat, 'base', quadsGeo(quad => {
      const P = (r, a, y) => new V3(cx + r * Math.cos(a), y, cz + r * Math.sin(a) - ZC);
      const rad = a => new V3(Math.cos(a), 0, Math.sin(a)), tan = a => new V3(-Math.sin(a), 0, Math.cos(a));
      const edges = wins.flatMap(o => [o.a - o.w / 2 / r0, o.a + o.w / 2 / r0]);   // the wall is divided exactly at the window edges
      const div = [...Array(seg + 1)].map((_, i) => a0 + (a1 - a0) * i / seg).filter(a => !edges.some(e => Math.abs(e - a) < .012)).concat(edges).sort((a, b) => a - b);
      for (let i = 0; i < div.length - 1; i++) {
        const s0 = div[i], s1 = div[i + 1], am = (s0 + s1) / 2;
        const w = wins.find(o => Math.abs(am - o.a) * r0 < o.w / 2);
        for (const [ya, yb] of w ? [[y0, w.y0], [w.y1, y1]] : [[y0, y1]]) {
          quad([P(r0, s0, ya), P(r0, s1, ya), P(r0, s1, yb), P(r0, s0, yb)], [rad(s0).negate(), rad(s1).negate(), rad(s1).negate(), rad(s0).negate()]);
          quad([P(r1, s0, ya), P(r1, s1, ya), P(r1, s1, yb), P(r1, s0, yb)], [rad(s0), rad(s1), rad(s1), rad(s0)]);
          quad([P(r0, s0, yb), P(r1, s0, yb), P(r1, s1, yb), P(r0, s1, yb)], UP);
          quad([P(r0, s0, ya), P(r1, s0, ya), P(r1, s1, ya), P(r0, s1, ya)], DOWN);
          quad([P(r0, s0, ya), P(r1, s0, ya), P(r1, s0, yb), P(r0, s0, yb)], tan(s0).negate());
          quad([P(r0, s1, ya), P(r1, s1, ya), P(r1, s1, yb), P(r0, s1, yb)], tan(s1));
        }
      }
    }));
  }
  // Wall of a south apse (exedra) as in Vacheva 1985 (pp. 51-53, plate I.2): three flat-topped windows with squared
  // stone between them, each flanked by two piers with a half-column on the inside and on the outside (бифори, six
  // in each apse), on a moulded sill and under a plain entablature. Widths are a guess: no whole window was found.
  // w = the opening in the wall on the inside face; the piers stand on its edges and take .2 m of it on each side.
  function exedra(cx, cz, r0, r1, y1, w) {
    const Y0 = .7, Y1 = 3.9, OUT = .28, wins = [1, 3, 5].map(k => ({ a: Math.PI * k / 6, w, y0: Y0 - .02, y1: Y1 + .02 }));
    ringWall('walls', 'stone', cx, cz, r0, r1, H.found, y1, wins);
    ringWall('walls', 'stone', cx, cz, r0 - OUT, r1 + OUT, Y0 - .22, Y0);
    ringWall('walls', 'stone', cx, cz, r0 - OUT, r1 + OUT, Y1, Y1 + .3);
    for (const o of wins) for (const e of [-1, 1]) {
      const a = o.a + e * w / 2 / r0, c = Math.cos(a), d = Math.sin(a);
      const pier = (h, y0, yb) => slab('walls', 'stone', 'base',   // plan: a bar through the wall with round ends, h = half its width
        [...arc(r1, 0, h, -Math.PI / 2, Math.PI / 2, 12), ...arc(r0, 0, h, Math.PI / 2, Math.PI * 1.5, 12)].map(([u, v]) => [cx + u * c - v * d, cz + u * d + v * c]), y0, yb);
      pier(.25, Y0, Y0 + .18); pier(.2, Y0 + .18, Y1 - .34); pier(.25, Y1 - .34, Y1);   // base, shaft, capital
    }
  }
  // Six-sided solid from 8 corners (bottom 4, then top 4, same order): sloped roofs, steps.
  function hexa(part, mat, role, c) {
    const [a, b, cc, d, e, f, g, h] = c, mid = c.reduce((s, p) => s.add(p), new V3()).multiplyScalar(1 / 8);
    put(part, mat, role, quadsGeo(quad => {
      for (const fc of [[a, b, cc, d], [e, f, g, h], [a, b, f, e], [b, cc, g, f], [cc, d, h, g], [d, a, e, h]]) {
        const n = fc[1].clone().sub(fc[0]).cross(fc[2].clone().sub(fc[0])).normalize();
        const out = fc.reduce((s, p) => s.add(p), new V3()).multiplyScalar(.25).sub(mid);
        quad(fc, n.dot(out) < 0 ? n.negate() : n);
      }
    }));
  }
  const W3 = (x, y, z) => new V3(x, y, z - ZC);
  // Sloped roof over a plan rectangle: the top face goes from yA at the x0 (axis 'x') or z0 (axis 'z') edge to yB.
  function roof(part, x0, z0, x1, z1, yA, yB, axis, th = .3) {
    const y = (x, z) => axis === 'x' ? yA + (yB - yA) * (x - x0) / (x1 - x0) : yA + (yB - yA) * (z - z0) / (z1 - z0);
    const cs = rect(x0, z0, x1, z1);
    hexa(part, 'tile', 'roof', [...cs.map(([x, z]) => W3(x, y(x, z) - th, z)), ...cs.map(([x, z]) => W3(x, y(x, z), z))]);
  }
  // Steps between two levels over a plan rectangle; `up` = the side the steps climb towards ('+x', '-x', '+z', '-z').
  function steps(part, x0, z0, x1, z1, yLow, yHigh, up) {
    const n = Math.max(1, Math.round((yHigh - yLow) / .19));
    for (let i = 0; i < n; i++) {
      const f0 = i / n, top = yLow + (yHigh - yLow) * (i + 1) / n;
      const r = up === '+x' ? [x0 + (x1 - x0) * f0, z0, x1, z1] : up === '-x' ? [x0, z0, x1 - (x1 - x0) * f0, z1]
        : up === '+z' ? [x0, z0 + (z1 - z0) * f0, x1, z1] : [x0, z0, x1, z1 - (z1 - z0) * f0];
      slab(part, 'stone', 'base', rect(...r), yLow - .3, top);
    }
  }

  // ---- vaults (shells with a plastered inside; outside tiles on the barrels, mortar on the groins and half-domes)
  const barrels = [];   // for the tile pattern (vaultTiles)
  // Barrel vault: axis 'x' (runs east–west, span across z) or 'z'; c = plan centre of the span, half = half-span,
  // a0…a1 = extent along the axis, ys = spring, t = shell; rise = half for a round vault.
  function barrel(part, axis, c, half, a0, a1, ys, t, rise = half, ends = [true, true]) {
    const pt = (al, ang, h, r) => { const ac = c + h * Math.cos(ang), y = ys + r * Math.sin(ang); return axis === 'x' ? [al, y, ac - ZC] : [ac, y, al - ZC]; };
    put(part, 'vaultIn', 'vault', gridGeo(1, 32, (u, v) => pt(a0 + (a1 - a0) * u, Math.PI * v, half, rise), [0, -1, 0]));
    put(part, 'vaultTile', 'vault', gridGeo(1, 32, (u, v) => pt(a0 + (a1 - a0) * u, Math.PI * v, half + t, rise + t), [0, 1, 0]));
    barrels.push(axis === 'x' ? { axis, c: c - ZC, a0, a1, ys, r: half + t } : { axis, c, a0: a0 - ZC, a1: a1 - ZC, ys, r: half + t });
    [a0, a1].forEach((al, i) => {   // the shell's end faces (arch rings)
      if (!ends[i]) return;
      const sg = i ? 1 : -1, hint = axis === 'x' ? [sg * Math.sign(a1 - a0), 0, 0] : [0, 0, sg * Math.sign(a1 - a0)];
      put(part, 'wall', 'vault', gridGeo(32, 1, (u, v) => pt(al, Math.PI * u, half + v * t, rise + v * t), hint));
    });
  }
  // Groin vault over nb bays along x (x0…x1), span 2r across z centred on cz: two barrels crossing in each bay.
  // Each bay is four webs; a web belongs to the barrel whose arch it rests on, and webs meet on the diagonals.
  function groin(part, x0, x1, nb, cz, r, ys, t) {
    const w = (x1 - x0) / nb / 2;
    for (let b = 0; b < nb; b++) {
      const bx = x0 + w * (2 * b + 1);
      for (const [k, mat, hint] of [[0, 'vaultIn', [0, -1, 0]], [t, 'vaultOut', [0, 1, 0]]]) {
        const R = r + k, Wd = w + k;
        for (const sx of [1, -1]) put(part, mat, 'vault', gridGeo(32, 6, (u, v) => {   // webs of the long barrel (east and west)
          const th = Math.PI * u, c = Math.abs(Math.cos(th));
          return [bx + sx * (Wd * c + v * Wd * (1 - c)), ys + R * Math.sin(th), cz + R * Math.cos(th) - ZC];
        }, hint));
        for (const sz of [1, -1]) put(part, mat, 'vault', gridGeo(32, 6, (u, v) => {   // webs of the cross barrel (north and south)
          const ph = Math.PI * u, c = Math.abs(Math.cos(ph));
          return [bx + Wd * Math.cos(ph), ys + R * Math.sin(ph), cz + sz * (R * c + v * R * (1 - c)) - ZC];
        }, hint));
      }
    }
  }
  // Half-dome over a south apse (centre cx, cz on the chord): radius r, height rv above the spring ys.
  function semidome(part, cx, cz, r, rv, ys, t) {
    for (const [k, mat, hint] of [[0, 'vaultIn', [0, -1, 0]], [t, 'vaultOut', [0, 1, 0]]])
      put(part, mat, 'vault', gridGeo(32, 16, (u, v) => {   // 16: the same points as the barrel vault it meets, so no cracks
        const ph = Math.PI * u, a = Math.PI / 2 * v, R = r + k;
        return [cx + R * Math.cos(a) * Math.cos(ph), ys + (rv + k) * Math.sin(a), cz + R * Math.cos(a) * Math.sin(ph) - ZC];
      }, hint));
    put(part, 'wall', 'vault', gridGeo(32, 1, (u, v) => {   // the arch face towards the room
      const ph = Math.PI * u; const k = v * t * .9; return [cx + (r + k) * Math.cos(ph), ys + (rv + k) * Math.sin(ph), cz - ZC];   // just short of the outside: no seam on the roof
    }, [0, 0, -1]));
  }
  // Pool sunk in the floor (the floor slab leaves a hole for it): marble basin and water.
  function pool(pts, curved) {
    const d = .9;
    slab('pools', 'basin', 'base', pts, -d - .2, -d);
    if (curved) ringWall('pools', 'basin', curved.cx, curved.cz, curved.r - .14, curved.r, -d, 0, [], 0, Math.PI, 32);
    const n = pts.length;
    for (let i = 0; i < n; i++) {   // straight sides: thin walls just inside the edge
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az);
      if (curved && L < 1.5) continue;
      W(ax, az, bx, bz, .14, 0, [], { y0: -d, part: 'pools', mat: 'basin' });
    }
    sheet('pools', 'water', pts, -.25);
  }

  /* =====================================================================
     PLAN — central parts (on the axis)
     ===================================================================== */
  const PITCH = 4.8, SHOPS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(k => k * PITCH);   // dividers of the 12 north shops
  const shopMid = [...Array(12)].map((_, i) => -28.8 + PITCH * (i + .5));

  // north facade with the shop doors; the wall behind the shops, with windows into the basilica above their roofs
  W(-31.2, .4, 31.2, .4, .8, H.shop, shopMid.map(x => ({ at: x, w: 2.2, y: H.street, h: 2.4 })));
  W(-31.2, 6, 31.2, 6, 1.4, H.bas, shopMid.map(x => ({ at: x, w: 1.6, y: 7, h: 1.2, arch: true })));
  for (const x of SHOPS) W(x, .8, x, 5.3, .6, H.shop);
  slab('shops', 'floor', 'base', rect(-28.8, .8, 28.8, 5.3), H.street - .3, H.street);
  roof('shops', -31.2, -.6, 31.2, 5.3, 5.85, 6.9, 'z');

  // basilica hall (B) to the frigidarium (F): two arches near the ends; the middle is solid, with a fountain (Fig. 8a, no. 10)
  W(-16.5, 20.5, 16.5, 20.5, 1.8, H.fr, [{ at: -10.5, w: 3.6, h: 5, arch: true }, { at: 10.5, w: 3.6, h: 5, arch: true }]);
  slab('basilica', 'floor', 'base', rect(-28.8, 6.7, 28.8, 19.6), -.3, 0);
  barrel('basilica', 'x', 13.15, 6.45, -30, 30, H.bas, .9);

  // frigidarium (F) to the tepidarium (T): two arches
  W(-16.5, 32.3, 16.5, 32.3, 1.8, H.fr, [{ at: -8.25, w: 4, h: 4.5, arch: true }, { at: 8.25, w: 4, h: 4.5, arch: true }]);
  const fPool = s => rect(s * 13.9, 22.6, s * 16.2, 30.2), tPool = s => rect(s * 13.9, 35.4, s * 16.2, 42.4);
  slab('frigidarium', 'floor', 'base', rect(-16.5, 21.4, 16.5, 31.4), -.3, 0, [fPool(-1), fPool(1)]);
  slab('tepidarium', 'floor', 'base', rect(-16.5, 33.2, 16.5, 43.2), -.3, 0, [tPool(-1), tPool(1)]);
  for (const s of [-1, 1]) { pool(fPool(s)); pool(tPool(s)); }
  groin('frigidarium', -16.5, 16.5, 3, 26.4, 5, H.fr, .8);
  for (const [z, t] of [[20.5, 1.8], [32.3, 1.8]]) for (const bx of [-11, 0, 11])   // the frigidarium's lunettes, windows over the lower roofs
    gable(bx - 5.5, z, bx + 5.5, z, t, H.fr, 5.8, { w: 3.6, y: H.fr + .4, h: 1.6 });
  barrel('tepidarium', 'x', 38.2, 5, -17.1, 17.1, H.tep, .8);

  // tepidarium to the caldarium (C) and the south rooms
  W(-21.7, 44.1, 21.7, 44.1, 1.8, H.tep, [{ at: -5, w: 3.4, h: 4, arch: true }, { at: 5, w: 3.4, h: 4, arch: true },
    { at: -15.5, w: 2, h: 2.8, arch: true }, { at: 15.5, w: 2, h: 2.8, arch: true }]);
  // caldarium: main floor, apse with the semicircular pool, the arch into the apse
  slab('caldarium', 'floor', 'base', rect(-7.5, 44.1, 7.5, 60), -.3, 0);
  slab('caldarium', 'floor', 'base', [...arc(0, 60, 6.5, 0, Math.PI), ...arc(0, 60, 5.5, Math.PI, 0)], -.3, 0);
  pool(arc(0, 60, 5.5, 0, Math.PI), { cx: 0, cz: 60, r: 5.5 });
  W(-8.7, 60.6, 8.7, 60.6, 1.2, H.cal, [{ at: 0, w: 13, h: 4.6, arch: true, ry: 4.7 }]);
  exedra(0, 60, 6.5, 7.8, 4.6, 3.2);
  semidome('caldarium', 0, 60, 6.5, 4.7, 4.6, .7);
  barrel('caldarium', 'z', 0, 7.5, 44.1, 60.6, H.cal, .9);
  gable(-8.7, 44.1, 8.7, 44.1, 1.8, H.cal, 8.4);
  gable(-8.7, 60.6, 8.7, 60.6, 1.2, H.cal, 8.4, { w: 5, y: H.cal + 1, h: 2 });

  // praefurnium: the furnace corridor under the south terrace, round the three apses (Vacheva 1985: 101 m long)
  // Hollow: a floor at the south ground, an outer wall of dressed stone 1.4 m thick, the terrace slab on top;
  // the building's own south walls close it on the north. Six furnaces (Vacheva 1985) by the three apses.
  const ae = (R, o) => Math.asin((7.3 - o) / (R - o));
  const southFace = o => [[-50.5 + o, 67.3 - o],   // the outside of the terrace from west to east, o metres in
    ...arc(-35.25, 60, 10.4 - o, Math.PI - ae(10.4, o), ae(10.4, o), 24), ...arc(0, 60, 12.2 - o, Math.PI - ae(12.2, o), ae(12.2, o), 32),
    ...arc(35.25, 60, 10.4 - o, Math.PI - ae(10.4, o), ae(10.4, o), 24), [50.5 - o, 67.3 - o]];
  const terrace = [[-50.5, 60.6], [50.5, 60.6], ...southFace(0).reverse()];
  const outerWall = [[-50.5, 60.6], ...southFace(0), [50.5, 60.6], [49.1, 60.6], ...southFace(1.4).reverse(), [-49.1, 60.6]];
  slab('praefurnium', 'stone', 'base', terrace, H.found, H.south);
  slab('praefurnium', 'stone', 'base', outerWall, H.south, -.6);
  slab('praefurnium', 'stone', 'base', terrace, -.6, -.05);
  for (const [cx, r, da] of [[-35.25, 7.5, .42], [0, 9.3, .34], [35.25, 7.5, .42]]) for (const a of [Math.PI / 2 - da, Math.PI / 2 + da]) {
    const yaw = Math.atan2(-Math.cos(a), -Math.sin(a)), at = g => g.rotateY(yaw).translate(cx + r * Math.cos(a), H.south, 60 + r * Math.sin(a) - ZC);
    put('praefurnium', 'brick', 'base', at(new THREE.BoxGeometry(1.8, 1.8, 1.3).translate(0, .9, 0)));
    put('praefurnium', 'fire', 'base', at(new THREE.BoxGeometry(.8, .6, .1).translate(0, .55, .66)));   // the glowing mouth, towards the room
  }

  // hypocaust under the heated rooms: a tiled floor 1.75 m below the bath floor on which brick pillars
  // (pilae) carry it, so the hot air from the furnaces flowed under the whole room
  const HY = -1.75;
  function hypocaust(x0, z0, x1, z1, skip = []) {
    slab('hypocaust', 'brick', 'base', rect(x0, z0, x1, z1), HY - .15, HY);
    for (let x = x0 + .45; x < x1 - .2; x += .9) for (let z = z0 + .45; z < z1 - .2; z += .9) {
      if (skip.some(([a, b, c, d]) => x > a - .3 && x < c + .3 && z > b - .3 && z < d + .3)) continue;
      put('hypocaust', 'brick', 'base', new THREE.BoxGeometry(.38, -.3 - HY, .38).translate(x, (HY - .3) / 2, z - ZC));
    }
  }
  hypocaust(-7.5, 45, 7.5, 60);
  hypocaust(-16.5, 33.2, 16.5, 43.2, [[-16.2, 35.4, -13.9, 42.4], [13.9, 35.4, 16.2, 42.4]]);
  for (const s of [-1, 1]) for (const [a, b] of [[-40, -30.5], [-29, -20.5], [-19, -12]]) hypocaust(Math.min(s * a, s * b), 44.6, Math.max(s * a, s * b), 60);
  // (not under the latrines and the southern side shops: their floors lie lower, at the level of the side street)
  slab('walls', 'earth', 'base', [[-45.9, .9], [45.9, .9], [45.9, 34], [39.6, 34], [39.6, 60], [-39.6, 60], [-39.6, 34], [-45.9, 34]], H.found, -1.95);   // packed earth under the unheated rooms (inside the outer walls)
  for (const s of [-1, 1]) steps('praefurnium', s < 0 ? -56.5 : 50.5, 61.4, s < 0 ? -50.5 : 56.5, 64.6, H.south, -.05, s < 0 ? '+x' : '-x');

  /* =====================================================================
     PLAN — each half (s = −1 west, +1 east)
     ===================================================================== */
  const ground = groundAt;
  function half(s) {
    const X = x => s * x, R = (x0, z0, x1, z1) => rect(X(x0), z0, X(x1), z1);
    const at = (x, o) => ({ ...o, at: X(x) });

    // vestibule (V′): entrance from the north street, three steps down, then into the basilica and the apodyterium
    W(X(-40.7), .4, X(-31.2), .4, .8, H.vest, [at(-36, { w: 3, y: H.street, h: 3.2, arch: true })]);
    W(X(-40), .4, X(-40), 20.5, 1.4, H.vest, [{ at: 14, w: 2.4, h: 3, arch: true }]);
    W(X(-30), .4, X(-30), 20.5, 2.4, H.bas, [{ at: 13, w: 4, h: 4.5, arch: true }]);
    slab('vestibules', 'floor', 'base', R(-39.3, .8, -31.2, 9), H.street - .3, H.street);
    steps('vestibules', Math.min(X(-39.3), X(-31.2)), 9, Math.max(X(-39.3), X(-31.2)), 10.2, 0, H.street, '-z');
    slab('vestibules', 'floor', 'base', R(-39.3, 10.2, -31.2, 19.6), -.3, 0);
    barrel('vestibules', 'z', X(-35.25), 4.05, .4, 20.5, H.vest, .8);
    // gables are as wide as the outside of their vault, so they close its end
    gable(X(-40.1), .4, X(-30.4), .4, .8, H.vest, 4.85, { w: 2.2, y: H.vest + .5, h: 1 });
    gable(X(-40.1), 20.5, X(-30.4), 20.5, 1.8, H.vest, 4.85);
    gable(X(-30), 5.8, X(-30), 20.5, 2.4, H.bas, 7.35, { w: 3, y: 12.6, h: 1.2 });   // basilica end, window over the vestibule roof

    // basilica / vestibule to the apodyterium
    W(X(-40.7), 20.5, X(-16.5), 20.5, 1.8, H.apo, [at(-36, { w: 3, h: 3.5, arch: true })]);

    // apodyterium (A′): changing room; west wall with a door from the street passage and windows over the shop roofs
    W(X(-38.5), 20.5, X(-38.5), 44.1, 2, H.apo, [{ at: 28, w: 2.6, h: 3.2, arch: true }, { at: 24.5, w: 2, y: 7.2, h: 1.6, arch: true }, { at: 38.5, w: 2, y: 7.2, h: 1.6, arch: true }]);
    slab('apodyteria', 'floor', 'base', R(-37.5, 21.4, -21.7, 43.2), -.3, 0);
    slab('apodyteria', 'floor', 'base', R(-21.7, 29.75, -16.5, 36.75), -.3, 0);   // the passage through the piers to the cold and warm rooms
    barrel('apodyteria', 'x', 32.3, 10.9, X(-38.5), X(-21.1), H.apo, 1);
    gable(X(-38.5), 20.4, X(-38.5), 44.2, 2, H.apo, 11.9, { w: 6, y: H.apo + 1, h: 3 });   // the big west lunette (museum drawing)
    gable(X(-21.1), 20.4, X(-21.1), 44.2, 1.2, H.apo, 11.9);
    // labrum: the fountain basin in the middle of the apodyterium (Vacheva 2008: a marble tray under it)
    labrum(X(-29.6), 32.3);

    // the massive piers between the apodyterium and the frigidarium / tepidarium, with the passage
    W(X(-19.1), 20.5, X(-19.1), 44.1, 5.2, H.fr, [{ at: 33.25, w: 7, h: 5, arch: true }]);
    gable(X(-17.1), 20.6, X(-17.1), 32.2, 1.2, H.fr, 5.8);   // frigidarium end lunette
    gable(X(-17.1), 32.4, X(-17.1), 44, 1.2, H.tep, 5.8);    // tepidarium end

    // south rooms: north wall with doors from the apodyterium
    W(X(-42), 44.1, X(-21.7), 44.1, 1.8, H.apo, [at(-35.5, { w: 2.4, h: 3, arch: true }), at(-25, { w: 2.4, h: 3, arch: true })]);
    W(X(-41), 43.2, X(-41), 60.6, 2, H.sr);                                                  // west outer wall
    W(X(-29.75), 44.1, X(-29.75), 60.6, 1.5, H.sr, [{ at: 52, w: 1.6, h: 2.4 }]);
    W(X(-19.75), 44.1, X(-19.75), 60.6, 1.5, H.sr, [{ at: 52, w: 1.6, h: 2.4 }]);
    // south wall (the apse of I′ is open). Rooms II′ and III′: a group of three arched windows each, from plate I.2;
    // Vacheva drew them by analogy with other baths (nothing is known of their number and size)
    W(X(-30.5), 60.6, X(-8.7), 60.6, 1.2, H.sr, [-24.75, -15.5].flatMap(x => [-2.1, 0, 2.1].map(d => at(x + d, { w: 1.75, y: .5, h: 2, arch: true }))));
    // caldarium side walls: a wide opening into a niche with a rectangular pool
    W(X(-8.1), 44.1, X(-8.1), 60.6, 1.2, H.cal, [{ at: 53.75, w: 10, h: 6 }]);
    W(X(-11.25), 44.1, X(-11.25), 60.6, 1.5, H.cal);
    W(X(-10.5), 48.2, X(-8.7), 48.2, .9, H.cal); W(X(-10.5), 59.3, X(-8.7), 59.3, .9, H.cal);
    const nPool = R(-10.4, 48.9, -7.6, 58.6);
    slab('caldarium', 'floor', 'base', R(-10.5, 48.65, -7.5, 58.85), -.3, 0, [nPool]);
    pool(nPool);
    slab('caldarium', 'tile', 'roof', R(-12, 44.1, -7.5, 60.6), H.cal, H.cal + .4);
    // the heated rooms I′, II′, III′ (I′ with the big apse and its three windows)
    slab('heatedRooms', 'floor', 'base', R(-40, 44.6, -30.5, 60), -.3, 0);
    slab('heatedRooms', 'floor', 'base', arc(X(-35.25), 60, 4.75, 0, Math.PI), -.3, 0);
    slab('heatedRooms', 'floor', 'base', R(-29, 44.6, -20.5, 60), -.3, 0);
    slab('heatedRooms', 'floor', 'base', R(-19, 44.6, -12, 60), -.3, 0);
    exedra(X(-35.25), 60, 4.75, 6, H.sr, 2.4);
    semidome('heatedRooms', X(-35.25), 60, 4.75, 4.75, H.sr, .6);
    barrel('heatedRooms', 'z', X(-35.25), 4.75, 44.1, 60, H.sr, .6, 4.75, [true, false]);
    barrel('heatedRooms', 'z', X(-24.75), 4.25, 44.1, 60.6, H.sr, .6);
    barrel('heatedRooms', 'z', X(-15.5), 3.5, 44.1, 60.6, H.sr, .6);
    gable(X(-29.6), 60.6, X(-19.9), 60.6, 1.2, H.sr, 4.85);
    gable(X(-19.6), 60.6, X(-11.4), 60.6, 1.2, H.sr, 4.1);

    // shops along the side street, two passages into the building (with steps up to the bath floor)
    const DIV = [7.9, 12.6, 15.4, 21, 26.5, 29.5, 35.3, 40.8], ends = [2.2, ...DIV, 43.5];
    const inner = z => z < 20.5 ? -40.7 : -39.5, PASS = [[12.6, 15.4], [26.5, 29.5]];
    const doors = [];
    for (let i = 0; i < ends.length - 1; i++) {
      const z0 = ends[i], z1 = ends[i + 1], zc = (z0 + z1) / 2, fy = ground(zc), pass = PASS.some(([a]) => a === z0);
      doors.push(pass ? { at: zc, w: 2.4, y: fy, h: 2.8, arch: true } : { at: zc, w: 2, y: fy, h: 2.4 });
      if (pass) {
        slab('shops', 'paving', 'base', R(-45.7, z0, inner(zc), z1), fy - .3, fy);
        steps('shops', ...(s < 0 ? [-43.2, z0 + .3, inner(zc), z1 - .3] : [-inner(zc), z0 + .3, 43.2, z1 - .3]), fy, 0, s < 0 ? '+x' : '-x');
      } else slab('shops', 'floor', 'base', R(-45.7, z0, inner(zc), z1), fy - .3, fy);
    }
    W(X(-46.1), 2.2, X(-46.1), 43.5, .8, H.shop, doors);
    W(X(-46.5), 2.2, X(-40.7), 2.2, .8, H.shop);
    for (const z of DIV) W(X(-45.7), z, X(inner(z)), z, .6, H.shop);
    W(X(-46.5), 43.5, X(-39.5), 43.5, .8, H.shop);
    roof('shops', ...(s < 0 ? [-47.1, 1.6, -40, 20.5, 5.85, 6.9] : [40, 1.6, 47.1, 20.5, 6.9, 5.85]), 'x');
    roof('shops', ...(s < 0 ? [-47.1, 20.5, -39.5, 44.1, 5.85, 6.9] : [39.5, 20.5, 47.1, 44.1, 6.9, 5.85]), 'x');

    // latrine in the south-west (south-east) corner, at the level of the side street, with stone benches
    const ly = ground(52);
    W(X(-46.1), 43.5, X(-46.1), 60.5, .8, ly + 5, [{ at: 52, w: 2, y: ly, h: 2.4 }]);
    W(X(-46.5), 60.1, X(-42), 60.1, .8, ly + 5);
    slab('latrines', 'floor', 'base', R(-45.7, 43.9, -42, 59.7), ly - .3, ly);
    for (const r of [R(-45.7, 44.6, -45.1, 51), R(-45.7, 53, -45.1, 59.7), R(-45.1, 59.1, -42, 59.7), R(-45.1, 43.9, -42, 44.5)])
      slab('latrines', 'stone', 'base', r, ly, ly + .45);
    for (const [z0, z1] of [[44.9, 50.8], [53.3, 58.8]]) for (let z = z0 + .3; z < z1; z += .62)   // the openings in the benches
      put('latrines', 'dark', 'base', new THREE.CircleGeometry(.12, 14).rotateX(-Math.PI / 2).translate(X(-45.36), ly + .46, z - ZC));
    slab('latrines', 'tile', 'roof', R(-46.7, 43.1, -41.6, 60.5), ly + 5, ly + 5.35);
  }
  // fountain basin on a foot (used in the apodyteria)
  function labrum(x, z) {
    const foot = new THREE.CylinderGeometry(.32, .42, .85, 20); foot.translate(x, .42, z - ZC);
    const bowl = new THREE.CylinderGeometry(1.15, .55, .32, 32); bowl.translate(x, 1.0, z - ZC);
    put('pools', 'basin', 'base', foot); put('pools', 'basin', 'base', bowl);
    const w = new THREE.CircleGeometry(1.05, 32); w.rotateX(-Math.PI / 2); w.translate(x, 1.12, z - ZC);
    put('pools', 'water', 'base', w);
  }
  half(-1); half(1);

  /* =====================================================================
     FOUNTAINS AND BASINS: the water points numbered on Vacheva 2008, Fig. 8a ("with the fountains and the
     alvei marked"), each where it is drawn. The plan numbers only what was documented, so the list is not
     symmetrical. Nos. 1, 2, 4, 5 are the four pools of the cold and warm rooms, 33 and 34 the basins (labra)
     of the apodyteria. The other 28 stand at walls; what each looked like is not known yet, so each takes a
     form by analogy with other Roman baths, chosen by the room (documentation/varna-thermae-sources.md):
       lion   cold rooms: water from a lion's head into a marble trough (lion-head spouts of baths and fountain-houses)
       niche  the curved ends of the basilica: a fountain niche (nymphaeum) with a marble statue over a basin
       labrum the hot and warm rooms by the central pier: a round basin on a foot (Pompeii, Forum Baths; Vitruvius 5.10)
       spout  heated rooms: a basin under a bronze spout on a bronze plate, for pouring warm water
       basin  entrances, apodyteria, basilica: a plain basin under a pipe, for hands and feet
     ===================================================================== */
  // [no., plan x, plan z on the wall face, facing x, facing z (into the room), form]
  const FOUNTAINS = [[3, 16.5, 22, -1, 0, 'lion'], [6, -6.6, 21.4, 0, 1, 'lion'], [7, 8, 21.4, 0, 1, 'lion'], [8, -5.6, 31.4, 0, -1, 'lion'],
    [9, 5.2, 31.4, 0, -1, 'lion'], [10, 0, 21.4, 0, 1, 'lion'], [11, -4.9, 33.2, 0, 1, 'spout'], [12, 5.2, 33.2, 0, 1, 'spout'],
    [13, 0, 43.2, 0, -1, 'labrum'], [14, 0, 45, 0, 1, 'labrum'], [15, 21.7, 45, 0, 1, 'spout'], [16, 27.8, 45, 0, 1, 'spout'],
    [17, 29, 57, -1, 0, 'spout'], [18, 20.5, 57, 1, 0, 'spout'], [19, 37.5, 22.6, -1, 0, 'basin'], [20, -31.8, 43.2, 0, -1, 'basin'],
    [21, -37.5, 24.7, 1, 0, 'basin'], [22, -36.5, 19.6, 0, -1, 'basin'], [23, -31.2, 4.5, -1, 0, 'basin'], [24, 31.2, 4.2, 1, 0, 'basin'],
    [25, 11.5, 6.7, 0, 1, 'basin'], [26, 28.8, 17.1, -1, 0, 'niche'], [27, -28.8, 17.6, 1, 0, 'niche'], [28, 28.8, 8.3, -1, 0, 'niche'],
    [29, -17.6, 45, 0, 1, 'spout'], [30, -31.3, 45, 0, 1, 'spout'], [31, -29, 56.4, 1, 0, 'spout'], [32, -20.5, 56.3, -1, 0, 'spout']];
  // Built in its own frame: the wall face at z = 0, the room towards +z, the floor at y = 0.
  function fountain(x, z, fx, fz, form) {
    const y = z < 9.6 && Math.abs(x) > 30 ? H.street : 0;   // the upper floor of the entrance halls
    const at = (mat, g) => { g.rotateY(Math.atan2(fx, fz)); g.translate(x, y, z - ZC); put('pools', mat, 'base', g); };
    const half = (r, y0, y1) => {   // a half-disc against the wall
      const sh = new THREE.Shape(); sh.moveTo(r, 0); sh.absarc(0, 0, r, 0, -Math.PI, true); sh.lineTo(r, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 20 }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
    };
    const surface = (r, h) => { const w = new THREE.CircleGeometry(r, 20, Math.PI, Math.PI); w.rotateX(-Math.PI / 2); w.translate(0, h, 0); at('water', w); };
    const stream = (top, bottom, zz) => at('water', new THREE.CylinderGeometry(.02, .02, top - bottom, 6).translate(0, (top + bottom) / 2, zz));
    const box = (mat, w, h, d, cx, cy, cz) => at(mat, new THREE.BoxGeometry(w, h, d).translate(cx, cy, cz));
    const cyl = (mat, r0, r1, h, cy, cz = 0, seg = 16) => at(mat, new THREE.CylinderGeometry(r0, r1, h, seg).translate(0, cy, cz));
    if (form === 'lion') {   // marble panel, lion's head, a trough standing on the floor
      box('stone', 1.3, 2.0, .12, 0, 1.0, .06);
      at('basin', half(.75, 0, .62)); surface(.66, .63);
      at('marble', new THREE.CylinderGeometry(.33, .33, .09, 28).rotateX(Math.PI / 2).translate(0, 1.42, .165));   // mane
      at('marble', new THREE.SphereGeometry(.17, 18, 12).scale(1, 1.05, .8).translate(0, 1.42, .24));               // head
      box('marble', .15, .11, .14, 0, 1.34, .36);                                                                    // muzzle, the open mouth below
      stream(1.31, .63, .4);
    } else if (form === 'niche') {   // aedicula: two columns, an arched pediment, a statue on a plinth over a basin
      box('stone', 2.4, 3.6, .2, 0, 1.8, .1);                                                             // back panel
      for (const d of [-1, 1]) at('stone', new THREE.CylinderGeometry(.13, .15, 2.7, 16).translate(d * .95, 1.55, .55));
      box('stone', 2.5, .3, .75, 0, 3.05, .4);                                                            // entablature
      const arch = new THREE.Shape(); arch.moveTo(-1.25, 0); arch.lineTo(1.25, 0); arch.absellipse(0, 0, 1.25, .55, 0, Math.PI, false);
      at('stone', new THREE.ExtrudeGeometry(arch, { depth: .75, bevelEnabled: false, curveSegments: 16 }).translate(0, 3.2, .025));   // arched pediment, flush on the entablature
      at('basin', half(1.1, 0, .6)); surface(1.0, .56);
      box('marble', .7, .55, .5, 0, .875, .35);                                                           // plinth
      at('marble', new THREE.CylinderGeometry(.17, .27, 1.2, 14).translate(0, 1.75, .35));                // the statue: draped body
      at('marble', new THREE.CylinderGeometry(.15, .18, .2, 14).translate(0, 2.42, .35));                 // shoulders
      at('marble', new THREE.SphereGeometry(.12, 14, 10).translate(0, 2.62, .35));                         // head
      at('marble', new THREE.CylinderGeometry(.045, .05, .55, 8).rotateZ(.5).translate(.28, 2.2, .38));   // an arm holding out a bowl
      at('marble', new THREE.CylinderGeometry(.09, .05, .05, 12).translate(.42, 2.0, .4));
      at('bronze', new THREE.CylinderGeometry(.03, .03, .2, 8).rotateX(Math.PI / 2).translate(0, .75, .7)); stream(.75, .56, .8);
    } else if (form === 'labrum') {   // free-standing round basin on a foot, 1.6 m out from the wall, a low jet in the middle
      const c = 1.6;
      cyl('basin', .28, .38, .82, .41, c, 20);
      at('basin', new THREE.CylinderGeometry(1.0, .5, .3, 32).translate(0, .97, c));
      const w = new THREE.CircleGeometry(.9, 32); w.rotateX(-Math.PI / 2); w.translate(0, 1.125, c); at('water', w);   // just above the solid bowl
      at('water', new THREE.CylinderGeometry(.025, .04, .32, 8).translate(0, 1.26, c));
    } else {   // spout / basin: a half-round basin on a foot under a pipe; the warm rooms' spout sits on a bronze plate
      box('basin', .34, .62, .3, 0, .31, .17);
      at('basin', half(.62, .62, .86)); surface(.54, .87);
      if (form === 'spout') { box('bronze', .36, .36, .03, 0, 1.5, .015); at('bronze', new THREE.CylinderGeometry(.045, .03, .26, 10).rotateX(Math.PI / 2).translate(0, 1.5, .14)); }
      else at('bronze', new THREE.CylinderGeometry(.035, .035, .24, 8).rotateX(Math.PI / 2).translate(0, 1.5, .12));
      stream(1.48, .87, .24);
    }
  }
  for (const [, x, z, fx, fz, form] of FOUNTAINS) fountain(x, z, fx, fz, form);
  // shallow marble trays without a drain in front of the pools of the frigidarium and the tepidarium, and a square
  // one round the labrum of the west apodyterium (found in the 1990s soundings: Vacheva 2008)
  function tray(x0, z0, x1, z1) {
    slab('pools', 'basin', 'base', rect(x0, z0, x1, z1), -.05, .015);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) W(ax, az, bx, bz, .1, .1, [], { y0: -.05, part: 'pools', mat: 'basin' });
  }
  for (const s of [-1, 1]) for (const [z0, z1] of [[22.6, 30.2], [35.4, 42.4]]) tray(Math.min(s * 12.5, s * 13.9), z0, Math.max(s * 12.5, s * 13.9), z1);
  tray(-31.2, 30.7, -28, 33.9);

  // north portico on the street (Vacheva 2008: stylobate with column bases 0.60 m for shafts of 0.48 m, 3.20 m apart)
  slab('portico', 'stone', 'base', rect(-40.7, -4.8, 40.7, -3.3), H.found, H.street + .3);
  slab('portico', 'paving', 'base', rect(-40.7, -3.3, 40.7, 0), H.found, H.street + .05);   // a step above the street (and the terrain)
  for (let x = -38.4; x <= 38.4 + 1e-6; x += 3.2) {
    const base = new THREE.BoxGeometry(.6, .3, .6); base.translate(x, H.street + .45, -4.05 - ZC);
    const shaft = new THREE.CylinderGeometry(.21, .24, 3.7, 16); shaft.translate(x, H.street + .6 + 1.85, -4.05 - ZC);
    const cap = new THREE.BoxGeometry(.62, .28, .62); cap.translate(x, H.street + 4.44, -4.05 - ZC);
    for (const g of [base, shaft, cap]) put('portico', 'stone', 'base', g);
  }
  slab('portico', 'stone', 'base', rect(-40.7, -4.45, 40.7, -3.65), H.street + 4.58, H.street + 4.9);   // architrave
  roof('portico', -40.7, -4.9, 40.7, 0, 5.3, 5.75, 'z');

  /* =====================================================================
     MESHES, PARTS
     ===================================================================== */
  addSurfacePattern(MAT.vaultTile, { key: 'vault-tiles', glsl: vaultTiles(barrels) });
  const groups = new Map(), lifted = [], roman = [];   // roman: everything of AD 200 that is not lifted by the Floors
  for (const [k, geos] of buckets) {
    const [part, mat, role] = k.split('|');
    const gk = `${part}|${role}`;
    if (!groups.has(gk)) groups.set(gk, new THREE.Group());
    groups.get(gk).add(new THREE.Mesh(mergeBufferGeometries(geos), MAT[mat]));
  }
  for (const [gk, g] of groups) {
    const [part, role] = gk.split('|'), up = role !== 'base';
    registry.add(root, part, g, { shadow: true });
    (up ? lifted : roman).push(g);
  }

  /* =====================================================================
     CUT FACES
     Where a cutting plane goes through a solid, a face is drawn on the plane itself, lit and shaded like
     the rest: the cut wall shows its full thickness. The usual stencil method: the solids are drawn once
     more, invisibly, counting the faces behind the plane (back faces +1, front faces −1); where the count
     is not zero the plane lies inside a solid, and only there the cap is drawn. Needs closed solids, so the
     open vault shells are left out (they show their inside instead, addCutCap above).
     ===================================================================== */
  // cuts: [section along the axis (keeps the half away from the camera), floor cut (keeps y ≤ constant)]; 1e5 = keep everything.
  // The constants change, never the number of planes, so no shader is rebuilt.
  const cutPlanes = [new THREE.Plane(new V3(-1, 0, 0), 1e5), new THREE.Plane(new V3(0, -1, 0), 1e5)];
  const solids = { base: [], roof: [] };
  for (const [k, geos] of buckets) { const [, mat, role] = k.split('|'); if (mat !== 'water' && mat !== 'dark' && solids[role]) solids[role].push(...geos); }
  const caps = cutPlanes.map((plane, i) => {
    const g = new THREE.Group(); g.visible = false; root.add(g);
    const pass = (side, op) => new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op, clippingPlanes: [plane] });
    const back = pass(THREE.BackSide, THREE.IncrementWrapStencilOp), front = pass(THREE.FrontSide, THREE.DecrementWrapStencilOp);
    const sets = {};
    for (const role in solids) {
      const set = sets[role] = new THREE.Group(), geo = mergeBufferGeometries(solids[role]);
      for (const m of [back, front]) { const o = new THREE.Mesh(geo, m); o.renderOrder = 1 + i; set.add(o); }
      g.add(set);
    }
    const capMat = addSurfaceNoise(new THREE.MeshStandardMaterial({ color: CUT, roughness: .95, side: THREE.DoubleSide, clippingPlanes: [cutPlanes[1 - i]],
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }), { mottle: .6, color: .07, rough: .05, wave: 0, peel: 0 });
    const face = new THREE.Mesh(i ? new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(260, 90).rotateY(Math.PI / 2).translate(0, 20, 0), capMat);
    face.renderOrder = 1.1 + i; face.receiveShadow = true;
    face.onAfterRender = r => r.clearStencil();   // ready for the next plane
    g.add(face);
    return { g, sets, face, plane };
  });
  function updateCaps() {
    caps.forEach(({ g, sets, face, plane }, i) => {
      const on = plane.constant < 1e4 && era === 'then';
      g.visible = on; sets.roof.visible = lifted[0]?.visible ?? true;
      if (i) face.position.y = plane.constant; else face.position.x = -plane.normal.x * plane.constant;
    });
  }

  /* =====================================================================
     THEN AND NOW: the baths of AD 200 or the site today (today.js), on the same plan
     ===================================================================== */
  let era = 'then', outlineOn = false, outline = null;
  const today = createToday({ registry, root, materials: NOW }), scenery = {};
  // The baths as a see-through shape over the ruins: first their depth, then one see-through layer of colour, so walls
  // behind walls do not add up, and the drawn look inks their edges. Built when it is first asked for.
  function buildOutline() {
    const geos = [];
    for (const [k, list] of buckets) { const [, mat] = k.split('|'); if (['wall', 'vaultOut', 'vaultTile', 'tile', 'stone'].includes(mat)) geos.push(...list); }
    const geo = mergeBufferGeometries(geos), g = new THREE.Group(), offset = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    const depth = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide, ...offset }));
    const skin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#b5562f', roughness: 1, transparent: true, opacity: .36, depthWrite: false, side: THREE.DoubleSide }));
    depth.renderOrder = 10; skin.renderOrder = 11; g.add(depth, skin); root.add(g); return g;
  }
  function showEra() {
    const then = era === 'then';
    for (const g of roman) g.visible = then;
    for (const g of lifted) g.visible = then && level === 0;
    for (const k of ['ruins', 'church']) today[k].visible = !then;
    today.visitors.visible = !then && peopleOn; people.visible = then && peopleOn && level < 3;
    if (scenery.then) { scenery.then.visible = then; scenery.now.visible = !then; }
    if (!then && outlineOn) outline ||= buildOutline();
    if (outline) outline.visible = !then && outlineOn;
    updateCaps();
    const credit = document.querySelector('.scene-credit'); if (credit) credit.textContent = then ? 'edugraphica.org' : `edugraphica.org · ${t(M, 'today.credit')}`;
    if (ui) { for (const k of ['floors', 'section']) ui.controls[k].el.hidden = !then; ui.controls.outline.el.hidden = then; ui.refreshOverview(); }
  }

  /* =====================================================================
     PEOPLE FOR SCALE (1.70 m): simple figures in tunics
     ===================================================================== */
  const peoplePlanes = [cutPlanes[0], new THREE.Plane(new V3(0, -1, 0), 1e5)];   // people are never cut through the waist
  const people = new THREE.Group(), outdoors = new THREE.Group(); root.add(people); people.add(outdoors);   // outdoors: on the streets, not in the Studio
  {
    const COLS = ['#f1ece0', '#e6d6b2', '#b4573f', '#6e86a3', '#d3ad55'], lists = [0, 1].map(() => ({ skin: [], cloth: COLS.map(() => []) }));
    const FIG = [[-20, 10, 0], [-8, 15, 0], [5, 12, 0], [18, 9, 0], [-30, 26, 0], [-25, 38, 0], [-33, 34, 0], [30, 30, 0], [24, 40, 0],
      [-6, 25, 0], [4, 28, 0], [-3, 37, 0], [9, 40, 0], [-3, 50, 0], [2, 55, 0], [5, 47.5, 0], [-35, 52, 0], [-24, 50, 0], [36, 14, 0],
      [-25, 64.5, 0], [20, 65, 0], [36, 70.2, 0], [-20, -1.8, H.street], [6, -2.5, H.street], [25, -7, H.street], [-10, -9, H.street],
      [-12, 78, H.south], [14, 81, H.south], [-50.5, 10, ground(10)], [-51, 30, ground(30)], [51, 22, ground(22)]];
    const part = (g, x, y, z, list, yaw) => { g.rotateY(yaw); g.translate(x, y, z); list.push(prep(g)); };
    FIG.forEach(([x, z, y], i) => {
      const L = lists[y === 0 ? 0 : 1], skin = L.skin, Z = z - ZC, yaw = rnd() * 6.28, c = L.cloth[i % COLS.length];
      for (const d of [-1, 1]) part(new THREE.CylinderGeometry(.06, .055, .52, 6).translate(d * .09, .26, 0), x, y, Z, skin, yaw);
      part(new THREE.CylinderGeometry(.19, .27, .78, 12).translate(0, .52 + .39, 0), x, y, Z, c, yaw);        // tunic
      part(new THREE.CylinderGeometry(.15, .19, .2, 12).translate(0, 1.4, 0), x, y, Z, c, yaw);               // shoulders
      for (const d of [-1, 1]) part(new THREE.CylinderGeometry(.045, .05, .58, 6).translate(d * .23, 1.12, 0), x, y, Z, c, yaw);   // arms
      part(new THREE.CylinderGeometry(.05, .05, .1, 8).translate(0, 1.53, 0), x, y, Z, skin, yaw);
      part(new THREE.SphereGeometry(.105, 14, 10).translate(0, 1.6, 0), x, y, Z, skin, yaw);
    });
    const pm = color => new THREE.MeshStandardMaterial({ color, roughness: .8, clippingPlanes: peoplePlanes, clipShadows: true });
    const add = (to, list, color) => { if (!list.length) return; const m = new THREE.Mesh(mergeBufferGeometries(list), pm(color)); m.castShadow = m.receiveShadow = true; to.add(m); };
    lists.forEach((L, k) => { const to = k ? outdoors : people; add(to, L.skin, '#c4946f'); L.cloth.forEach((l, i) => add(to, l, COLS[i])); });
  }

  /* =====================================================================
     CONTROLS, LABELS, API
     ===================================================================== */
  registry.setCut({ sec: cutPlanes });
  const capPale = new THREE.Color(CUT).lerp(new THREE.Color('#efe9de'), .6);
  registry.setGhost('#efe9de', on => { for (const { face } of caps) if (on) face.material.color.copy(capPale); else face.material.color.set(CUT); });   // with a part selected the rest stays solid, uncoloured
  // Floors, from the top down: the whole building; without the vaults and roofs; the floor plan (walls cut
  // 1.4 m above the floor); the service floor (cut below the bath floor: hypocaust, furnace corridor,
  // foundations). The service floor is shown in the Studio (out on the site the ground would hide it).
  const LEVELS = ['whole', 'vaults', 'plan', 'service'];
  // The slider runs the other way, like the building: up = the whole building, each step down takes a floor away,
  // the bottom is the service floor. onSlider turns a level into a slider position and back.
  const onSlider = v => LEVELS.length - 1 - v;
  let level = 0, mode = 'water', peopleOn = true, ui = null, camera = null;
  // Parts that the whole building hides open the floor where they can be seen; the visitor's own floor comes
  // back with the next part that does not need it. Moving the Floors control by hand takes over.
  const SEEN_AT = { pools: 2, latrines: 2, praefurnium: 3, hypocaust: 3 };
  const TODAY = new Set(['ruins', 'church']);   // parts of the site today; choosing one goes there, choosing a Roman part goes back
  let own = null, auto = false;   // own: { level, mode, era } before a part changed them
  function show(s) {
    auto = true;
    if (s.era !== era) ui.controls.era.set(s.era);
    if (era === 'then') { if (s.mode !== mode) ui.setMode(s.mode); if (s.level !== level) ui.controls.floors.set(onSlider(s.level)); }
    auto = false;
  }
  function onSelect(id) {
    const base = own || { level, mode, era }, s = { ...base }, need = SEEN_AT[id];
    if (id) s.era = TODAY.has(id) ? 'now' : 'then';
    if (need !== undefined && (level !== need || base.level !== need)) { if (base.level < need || (base.level === 3 && need === 2)) { s.level = need; if (need === 3) s.mode = 'studio'; } }
    own = s.era !== base.era || s.level !== base.level || s.mode !== base.mode ? base : null;
    show(s);
  }
  // Views into the open building for parts that lie low between the walls: [plan x, y, plan z] of the eye and the target.
  const VIEW = { pools: [[-34, 62, 82], [0, 0, 36]], latrines: [[-36, 22, 63], [-43.9, -3, 52]], hypocaust: [[-38, 40, 96], [-6, -2, 48]], praefurnium: [[-22, 36, 100], [-3, -3, 60]],
    ruins: [[-76, 13, 2], [-34, 5.5, 25]], church: [[8, 17, 101], [42, 5, 69]] };
  function viewOf(id) {
    const v = VIEW[id]; if (!v) return null;
    const [pos, target] = v.map(([x, y, z]) => new V3(x, y, z - ZC));
    if (camera.aspect < 1) pos.sub(target).multiplyScalar(id === 'latrines' ? 1.2 : 1.7).add(target);   // phones: further back
    return { pos, target };
  }
  function setLevel(v) {
    level = v;
    if (!auto) own = null;
    for (const g of lifted) g.visible = v === 0 && era === 'then';
    cutPlanes[1].constant = v === 2 ? 1.4 : v === 3 ? -.7 : 1e5;
    updateCaps();
    people.visible = peopleOn && v < 3 && era === 'then';
    if (v === 3 && mode !== 'studio') ui?.setMode('studio');
    if (v < 3 && mode === 'studio') ui?.setMode('water');   // up from the service floor: back out on the site
  }
  const controls = [
    { id: 'era', type: 'choice', label: 'controls.era', options: [['then', 'controls.then'], ['now', 'controls.now']], value: 'then', set: v => {
      era = v; if (!auto) own = null;
      if (v === 'now' && mode === 'studio') { const a = auto; auto = true; ui.setMode('water'); auto = a; }
      showEra();
    } },
    { id: 'floors', type: 'range', min: 0, max: LEVELS.length - 1, step: 1, value: onSlider(0), label: 'controls.floors', format: v => t(M, `levels.${LEVELS[onSlider(v)]}`), set: v => setLevel(onSlider(v)) },
    { id: 'section', type: 'toggle', bar: true, label: 'controls.section', title: 'controls.sectionTitle', value: false, set: on => {
      if (on && camera) cutPlanes[0].normal.x = camera.position.x < 0 ? 1 : -1;   // take away the half in front of the visitor
      cutPlanes[0].constant = on ? 0 : 1e5; updateCaps();
    } },
    { id: 'people', type: 'toggle', label: 'controls.people', title: 'controls.peopleTitle', value: true, set: on => { peopleOn = on; showEra(); } },
    { id: 'outline', type: 'toggle', label: 'controls.outline', title: 'controls.outlineTitle', value: false, set: on => { outlineOn = on; showEra(); } },
  ];

  // label spots: [plan x, plan z, height with the roofs on, height with them off]
  const SPOT = {
    portico: [-26, -4.1, 6.4, 6.4], shops: [-43.4, 30, 7.2, 2.6], vestibules: [-35.25, 12, 13, 2.5], basilica: [-15, 13.15, 17.6, 2.5],
    apodyteria: [-29.6, 32.3, 23, 2.5], frigidarium: [0, 26.4, 22.6, 2.5], tepidarium: [-6, 38.2, 18.5, 2.5], caldarium: [0, 52, 18.6, 2.5],
    heatedRooms: [-24.75, 52.5, 10.2, 2.5], pools: [0, 63, 1, 1], praefurnium: [-21, 66.5, .4, -2], latrines: [-44.2, 52, ground(52) + 5.6, ground(52) + 2],
    hypocaust: [-24.75, 47, .5, -1.2], ruins: [-38.6, 21, 15, 15], church: [42, 69.9, 13, 13],
  };
  // no label for what this floor does not show
  const labelHidden = id => TODAY.has(id) !== (era === 'now') || era === 'now' ? !(TODAY.has(id) && era === 'now') : level < 3 ? id === 'hypocaust' || (id === 'pools' && level === 0) : id === 'pools' || id === 'portico';
  function anchor(id, out) {
    const p = SPOT[id]; if (!p) return false;
    out.set(p[0], level === 0 ? p[2] : p[3], p[1] - ZC).applyMatrix4(root.matrixWorld); return true;
  }

  // the site (ground, streets, trees) fading into the sky: added to the stage scenery (hidden in the Studio)
  function attach(stage) {
    camera = stage.camera;
    const mat = fadingMaterials(stage);
    stage.scenery.add(scenery.then = createSite(mat), scenery.now = createTodaySite(mat)); showEra();
  }

  return {
    root, waterline: { x0: 0, x1: 0, hb: [0, 0] }, floorY: H.found,
    home: { pos: new V3(-112, 74, 128), target: new V3(0, 4, 4), tallDrop: 12 },   // from the south-west: the south terrace and the west side
    // The site fades to warm paper near the building and to the sky's horizon colour further out (createSite),
    // and the far ground has the horizon colour: the sky comes down into the haze.
    // Underground (the Studio): dark (thermae/site.css --stage) with a pool of warm grey under the building.
    stage: { scale: 14, ground: { y: -9.2 }, studioDisc: { color: '#a49e94', r: 6.8 }, paper: true, view: { minDistance: 2, maxDistance: 700 }, shadowMap: 4096, scenery: false,
      palette: { sunDir: [-5, 6.5, 5], sunI: 1.45, hemiI: .32, envI: .45, exposure: .92, horizon: '#d3d9d6', mid: '#a9c5d6', top: '#6b9cc6',
        hemiSky: '#e6e3da', hemiGround: '#6f6047', envGround: '#7d6d52', ground: '#d3d9d6' },
      // Looks: an ink-and-wash drawing (the start: nothing here is certain, and a drawing says so) and the painted model.
      palettes: [
        { key: 'drawn', farGround: false, stageColor: PAPER, sunI: 1.925, hemiI: .208, exposure: .82,   // tuned by the owner in the dev panel (2026-12-31)
          drawn: { paper: PAPER, ink: '#3c3c40', inkA: .68, width: 1, crease: .45, creaseA: .85, colorEdge: .5, band: .25, bands: 4, wash: .46, pool: .31,
            grain: 1, hatch: 1.22, hatchFrom: 1, hatchGap: 5.5, offset: 0, tremor: 1.4, pressure: 1, sat: 1.5, wet: .3, fill: .51, bleed: 0, bleedPx: 6, far: [180, 700] },
          swatch: `linear-gradient(135deg, ${PAPER} 45%, #3b2d23 47% 53%, ${PAPER} 55%)` },
        { key: 'painted', swatch: 'linear-gradient(180deg, #6b9cc6, #d3d9d6 54%, #d4a183 56%, #b65f43)' },
      ] },
    shadowSize: 72,
    motion: { heave: 0, roll: 0, pitch: 0 },
    explode: false,   // the Floors control takes the building apart instead
    controls, update() {}, anchor, labelHidden, attach, onSelect, viewOf,
    onMode: m => {   // 'studio' is shown as Underground: going there opens the service floor, leaving it closes it
      mode = m; outdoors.visible = m !== 'studio';
      if (m === 'studio' && era === 'now') ui?.controls.era.set('then');   // underground is a view of the Roman building
      if (m === 'studio' && level < 3) ui?.controls.floors.set(onSlider(3));
      if (m !== 'studio' && level === 3) ui?.controls.floors.set(onSlider(0));
    },
    overviewKey: () => era === 'then' ? 'overview' : 'overviewToday',
    bindUI: api => { ui = api; showEra(); },
  };
}

/* =====================================================================
   THE SITE: terrain sloping to the south, streets, cypresses — fading out
   ===================================================================== */
// Painted fade: away from the baths the ground, streets and trees dissolve into the horizon colour, with
// an uneven, smeared edge (value noise), like the undrawn margin of a painting: the eye stays on the building.
const PAPER = '#e4dfd6';   // warm paper, the colour the site melts into near the building
const FADE_GLSL = `
uniform vec3 egFadeC, egFadeS; uniform vec4 egFadeR;   // paper, sky at the horizon; (start, end, edge wobble, wobble frequency)
uniform float egDrawing;   // 1 in the drawn look (drawn.js DRAWING)
varying vec3 vFadeW;
float egFh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float egFn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(egFh(i), egFh(i + vec2(1.0, 0.0)), f.x), mix(egFh(i + vec2(0.0, 1.0)), egFh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
function fading(mat, fade) {
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, fade, { egDrawing: DRAWING });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFadeW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFadeW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FADE_GLSL}`)
      .replace('#include <encodings_fragment>', `#include <encodings_fragment>
        vec2 egQ = vFadeW.xz * egFadeR.w;
        float egN = egFn(egQ) * .55 + egFn(egQ * 2.1 + 5.0) * .3 + egFn(egQ * 4.3 + 9.0) * .15;
        float egD = length(vFadeW.xz * vec2(.84, 1.0)) + (egN - .5) * 2.0 * egFadeR.z;
        vec3 egTo = mix(egFadeC, egFadeS, smoothstep(egFadeR.y * .8, egFadeR.y * 2.4, egD));   // paper near the building, the sky further out
        float egF = smoothstep(egFadeR.x, egFadeR.y, egD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, egTo, egF);   // in screen colours, after tone mapping
        gl_FragColor.a = 1.0 - egF * egDrawing;   // in the drawn look, how much is left: its ink fades with it`);
  };
  mat.customProgramCacheKey = () => 'eg-fade';
  return mat;
}

// Materials of the surroundings (then and today): they all fade in the same way.
function fadingMaterials(stage) {
  const fade = { egFadeC: { value: new THREE.Color(PAPER).convertLinearToSRGB() }, egFadeS: { value: new THREE.Color() }, egFadeR: { value: new THREE.Vector4(58, 130, 20, 1 / 38) } };
  stage.onPalette(p => fade.egFadeS.value.set(p.horizon).convertLinearToSRGB());   // screen colours (stage option paper)
  return (color, o) => fading(new THREE.MeshStandardMaterial({ color, roughness: 1, ...o }), fade);
}

function createSite(mat) {
  const g = new THREE.Group();

  // terrain: grid lines on the building's outline; under the building it lies below the hypocaust
  // (so a section shows the service floor, not ground)
  const lines = (a, b, fine, near) => {
    const s = new Set(near);
    for (let v = a; v <= b; v += 10) s.add(Math.round(v * 100) / 100);
    for (let v = fine[0]; v <= fine[1]; v += 1.5) s.add(Math.round(v * 100) / 100);
    return [...s].sort((p, q) => p - q);
  };
  const xs = lines(-400, 400, [-75, 75], [-50.5, -46.5, 46.5, 50.5]), zs = lines(-380, 460, [-60, 110], [0, 61.2, 67.3]);
  const pos = [], col = [], idx = [], nx = xs.length, c = new THREE.Color();
  const under = (x, z) => Math.abs(x) < 46.5 && z > 0 && z < 61.2;
  for (const z of zs) for (const x of xs) { pos.push(x, under(x, z) ? Math.min(groundAt(z) - .7, -2) : groundAt(z), z - ZC); grassAt(x, z, c); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, d = a + nx; idx.push(a, d, b, b, d, d + 1);
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, mat('#ffffff', { vertexColors: true })); terrain.receiveShadow = true; g.add(terrain);

  // streets: the decumanus along the north side, the side streets along the slope
  const pave = mat('#c9bea6');
  const north = new THREE.Mesh(new THREE.PlaneGeometry(600, 8.2).rotateX(-Math.PI / 2).translate(0, H.street + .03, -8.9 - ZC), pave); north.receiveShadow = true; g.add(north);
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(gridGeo(1, 40, (u, v) => { const z = -13 + 88 * v; return [s * (46.5 + 9.5 * u), groundAt(z) + .04, z - ZC]; }, [0, 1, 0]), pave);
    st.receiveShadow = true; g.add(st);
  }

  // Trees. The museum drawing has cypresses by the north-east corner; where the others stood is not known: they are
  // scenery, in loose groups off the streets, thinner to the south-west, where the first view looks in from.
  const trees = [];
  for (const [x, z, k = 1] of [[-44, -6], [44, -6], [-58, -2], [58, -2], [-62, 18], [62, 18], [-64, 40], [64, 40], [-30, 84], [30, 84], [0, 90], [-60, 74], [60, 74],
    [-61, -19, .9], [-66, -17, 1.1], [-24, -18, 1], [-19, -20, .8], [28, -18, 1.05], [33, -21, .85], [62, -18, 1.1], [67, -21, .9], [70, 10, .8], [73, 14, 1.1], [71, 52, 1], [75, 48, .85],
    [66, 86, 1.1], [70, 82, .9], [38, 96, .85], [-38, 98, .9], [-73, 30, 1.1], [-76, 34, .85], [-72, 60, .9], [92, 30, 1], [95, 34, 1.1], [-94, 12, 1]]) {
    const y = groundAt(z);
    trees.push(new THREE.ConeGeometry(k, 7.5 * k, 10).translate(x, y + .65 + 3.75 * k, z - ZC).toNonIndexed());
    trees.push(new THREE.CylinderGeometry(.15, .18, .8, 6).translate(x, y + .4, z - ZC).toNonIndexed());
  }
  const tr = new THREE.Mesh(mergeBufferGeometries(trees), mat('#3d5a35', { roughness: .9 })); tr.castShadow = true; g.add(tr);
  addBroadTrees([[-70, 6, 1.05], [-75, 11, .9], [-68, 48, .9], [-77, 52, 1.1], [-70, 84, .85], [-86, 40, 1], [-90, 66, .95], [-84, -20, 1.1], [-46, -20, 1], [-39, -24, .85], [-8, -20, .9], [2, -23, 1.1],
    [12, -19, .85], [46, -20, 1.05], [52, -25, .9], [80, -20, 1.1], [68, 28, 1], [74, 32, .85], [67, 64, 1.05], [76, 68, .9], [84, 58, 1.1], [86, 16, 1], [50, 90, 1.05], [57, 95, .9], [44, 104, 1],
    [18, 98, .85], [10, 106, 1.05], [-16, 100, .85], [-52, 100, .9], [-28, -40, 1.1], [-14, -46, .95], [22, -42, 1.1], [36, -46, .9], [64, -40, 1], [-62, -38, 1], [84, 88, 1]],
  (x, z) => groundAt(z), mat, (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); });
  return g;
}
