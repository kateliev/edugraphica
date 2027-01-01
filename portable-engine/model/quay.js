/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The second setting of the portable engine: a quay under construction. Trodden gravel, the wall of big blocks with its
// unfinished end, blocks waiting in the yard, the sea and the line of a breakwater in the haze. Like the glade it is an
// illustration, not a picture of Varna; it thins out into the same plain backdrop.
import * as THREE from 'three';
import { smooth } from '../../assets/js/explorer/geometry.js';
import { addSurfaceNoise } from '../../assets/js/explorer/surface.js';
import { noise, inPit, edge, softGround } from './field.js';
import { at, merge, box, rod, rocks } from './machine.js';

const WALL = -5.35, END = 4.4, SEA = -1.25;       // front line of the coping stones (the sea is behind it), where the finished wall ends, sea level
const down = (x, z) => smooth(END - .7, END + .4, x) * smooth(WALL + 1.15, WALL + .1, z);   // behind the unfinished end the ground falls away

export function createQuay(stage) {
  const scene = new THREE.Group(); stage.scenery.add(scene);
  const C = h => new THREE.Color(h), g1 = C('#938c7e'), g2 = C('#7b7468'), mud = C('#655d50'), wash = C('#c2bba4');
  const way = z => Math.abs(Math.abs(z) - .69);   // wheel marks along the quay
  softGround(scene, { fine: 17, turn: 520,
    at(x, z) {
      z = Math.max(z, WALL - .2);
      if (inPit(x, z, .05)) return [x, -1.7, z];
      return [x, (noise(x / 2.1 + 9, z / 2.1) - .5) * .09 * smooth(2, 4, Math.hypot(x, z)) - .02 * (1 - smooth(.05, .2, way(z))) * smooth(2.9, 3.6, x) - 2 * down(x, z), z];
    },
    relief: { mottle: 2.2, color: .2, rough: 0, wave: 0, dent: .28, dentFreq: 5, peel: .2, peelFreq: 26, peelRough: 0 },
    paint(c, x, z, e) {
      c.copy(g1).lerp(g2, noise(x / 1.7 + 3, z / 1.7) * .75 + noise(x * 1.5, z * 1.5) * .25);
      const ruts = (1 - smooth(.04, .22, way(z))) * smooth(1.2, 2.6, x), bare = (1 - smooth(1.2, 3.1, Math.hypot(x * .74, z) + noise(x, z))) * .7;
      c.lerp(mud, Math.max(ruts * .5, bare * .8, down(x, z))).lerp(wash, smooth(.75, 1.6, e));
    },
  });

  // ---- the wall: a row of coping stones above, courses of blocks below, each course a block longer than the one on it
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = [], nrm = [], col = [], c = new THREE.Color();
  const stone = (g, hex, dark = 0) => { const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, q = n.attributes.normal, tone = (rnd() - .5) * .1 - dark;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = edge(x, z); c.set(hex).offsetHSL(0, 0, tone).lerp(wash, smooth(.8, 1.7, e)); pos.push(x, p.getY(i), z); nrm.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(c.r, c.g, c.b, 1 - smooth(1.05, 2.5, e)); } };
  const H = .5; for (let k = 0; k < 6; k++) {
    let x = END + k * 1.15 + (k ? .1 : 0); const d = k ? .06 : 0;
    while (x > -24) { const w = 1.15 + rnd() * .45; stone(box(x - w + .012, x, (k ? .02 - k * H : .0) + .008, k ? .02 - (k - 1) * H - .008 : .13, WALL - .95 + (k ? .07 : 0) + d, WALL - (k ? .1 : 0)), k ? '#989182' : '#aaa392', k * .025); x -= w; }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const wall = new THREE.Mesh(wg, addSurfaceNoise(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .95, metalness: 0, envMapIntensity: .4 }), { mottle: 2.5, color: .12, rough: 0, wave: 0, dent: .3, dentFreq: 7, peel: .12, peelFreq: 40, peelRough: 0 }));
  wall.castShadow = wall.receiveShadow = true; wall.renderOrder = -.8; scene.add(wall);

  // ---- the yard: blocks for the wall and the breakwater, loose stones at the unfinished end, a bollard
  const solid = (g, hex, o = {}) => { const m = new THREE.Mesh(g, addSurfaceNoise(new THREE.MeshStandardMaterial({ color: hex, roughness: .95, metalness: 0, envMapIntensity: .4, ...o }), { mottle: 2, color: .14, rough: 0, wave: 0, dent: .25, dentFreq: 7, peel: .12, peelFreq: 40, peelRough: 0 })); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const block = (x, y, z, ry, w = 1.5) => at(merge(box(-w / 2, w / 2, 0, .86, -.5, .5), [-.4, .4].map(k => at(new THREE.TorusGeometry(.07, .014, 6, 16), k * w * .7, .9, 0))), x, y, z, 0, ry);
  solid(merge(block(5.7, .1, -2.5, .05), block(5.85, .1, -3.7, -.03), block(7.5, .1, -2.7, .02), block(7.55, .1, -3.85, .06), block(6.5, 1.04, -3.1, .04)), '#a09a8b');
  solid(merge([-2.1, -3.1, -4.2].map(z => box(4.8, 8.5, 0, .1, z - .08, z + .08))), '#7d6547');
  solid(rocks(120, () => { const x = END + .5 + rnd() * 6.5, z = WALL + .9 - rnd() ** 1.5 * 3.6, out = smooth(WALL + .1, WALL - 2.2, z); return [x, -2 * down(x, z) + .1 - .35 * out + (z < WALL ? .55 : 0), z, .14 + rnd() * .24]; }), '#857e70', { flatShading: true });
  solid(rocks(26, i => { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 1.1; return [9.6 + Math.cos(a) * r, .1 + .5 * (1 - r / 1.1), -1.6 + Math.sin(a) * r, .12 + rnd() * .16]; }), '#857e70', { flatShading: true });
  solid(merge(rod([1.9, .12, WALL - .45], [1.9, .5, WALL - .45], .13, 20, .1), rod([1.9, .48, WALL - .45], [1.9, .58, WALL - .45], .17, 20), rod([1.9, .1, WALL - .45], [1.9, .16, WALL - .45], .22, 20)), '#3a3d3e', { roughness: .6, metalness: .3 });

  solid(rocks(620, () => { let x, z; do { x = -16 + rnd() * 26; z = WALL + .3 + rnd() * 12; } while (edge(x, z) > 1.15 || inPit(x, z, .5) || Math.hypot(x * .74, z) < 1.3); return [x, .005, z, .018 + rnd() ** 3 * .07]; }), '#8d8576', { flatShading: true });

  // ---- the sea: soft ripples near by, one tone with the sky far out
  const u = { uT: { value: 0 }, uNear: { value: C('#4f8f9c') }, uDeep: { value: C('#2f6f83') }, uSky: { value: C('#dfeaea') }, uFar: { value: C('#eef2e4') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlint: { value: C('#ffffff') } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(520, 260).rotateX(-Math.PI / 2).translate(0, SEA, WALL - .3 - 130), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, toneMapped: false,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT; uniform vec3 uNear, uDeep, uSky, uFar, uSun, uGlint; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float w(vec2 p){ return n(p * vec2(.55, 1.5) + vec2(uT * .25, uT * .5)) * .6 + n(p * vec2(1.3, 3.1) + vec2(-uT * .4, uT * .7)) * .3 + n(p * vec2(3.2, 7.0) + vec2(uT * .6, -uT * .8)) * .14; }
      void main(){
        vec3 v = cameraPosition - vP; float d = length(v); v /= d; float soft = .55 / (1.0 + d * d * .0016), e = .12;
        float a = w(vP.xz), dx = w(vP.xz + vec2(e, 0.0)) - a, dz = w(vP.xz + vec2(0.0, e)) - a;
        vec3 nn = normalize(vec3(-dx * .9 * soft, e, -dz * .9 * soft));
        float f = .06 + .94 * pow(1.0 - max(dot(nn, v), 0.0), 4.0);
        vec3 c = mix(mix(uDeep, uNear, a), uSky, clamp(f, 0.0, .85));
        c += uGlint * pow(max(dot(nn, normalize(v + uSun)), 0.0), 220.0) * .6 * soft;
        float back = -vP.z - 5.0;
        c = mix(c, uFar, smoothstep(4.0, 115.0, back));
        gl_FragColor = vec4(c, (1.0 - smoothstep(26.0, 120.0, abs(vP.x))) * (1.0 - smoothstep(90.0, 200.0, back)) );
        #include <encodings_fragment>
      }` }));
  sea.renderOrder = -1.6; scene.add(sea);

  // ---- far out, nearly lost in the haze: the breakwater with its crane
  const far = (g, k) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })); m.renderOrder = -1.5; m.userData.k = k; scene.add(m); return m; };
  const mole = []; for (let i = 0; i < 120; i++) { const x = 6 + i * .62, z = -48; mole.push(at(new THREE.BoxGeometry(1 + rnd() * .5, .9, 1 + rnd() * .5), x + rnd() * .5, SEA + .1 + rnd() * .5, z + (rnd() - .5) * 2.4, rnd() * .5, rnd() * 3, rnd() * .5)); }
  mole.push(box(13, 79, SEA + .7, SEA + 1.15, -49, -47.4));
  const X = 15.5, Z = -48, T = SEA + 1.1;   // a simple crane of timber: two legs, a jib, a block on its rope
  mole.push(rod([X - 1, T, Z - 1], [X + .2, T + 4.6, Z], .1, 6), rod([X + 1.4, T, Z + .6], [X + .2, T + 4.6, Z], .1, 6), rod([X + 3.6, T, Z], [X + .2, T + 4.6, Z], .07, 6), rod([X + .9, T + .3, Z], [X - 3.4, T + 4.9, Z], .1, 6), rod([X + .2, T + 4.6, Z], [X - 3.4, T + 4.9, Z], .05, 6), rod([X - 3.4, T + 4.9, Z], [X - 3.4, T + 1.6, Z], .035, 5), box(X - 4, X - 2.8, T + .8, T + 1.6, Z - .5, Z + .5), box(X + .6, X + 2, T, T + 1.1, Z - .7, Z + .7));
  const farList = [at2(far(merge(mole), .2), -6, 0, -34)];
  function at2(o, x, y, z) { o.position.set(x, y, z); return o; }

  stage.onPalette(p => {
    const dawn = p.key === 'dawn', F = C(p.horizon || '#eef2e4');
    u.uFar.value.copy(F); u.uSky.value.copy(C(p.mid || '#b4d9ea')).lerp(F, .45); u.uNear.value.set(dawn ? '#a9b0a0' : '#7fb3b4'); u.uDeep.value.set(dawn ? '#7d918c' : '#5896a2');
    u.uSun.value.set(...(p.sunDir || [5, 8, 4.5])).normalize(); u.uGlint.value.set(dawn ? '#ffd0a0' : '#ffffff');
    for (const m of farList) m.material.color.copy(F).lerp(C('#4d6770'), m.userData.k);
  });
  return { scene, tick(camera, target, time) { u.uT.value = time; } };
}
