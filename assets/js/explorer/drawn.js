/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — the drawn look: the scene as an ink-and-watercolour drawing on paper, in the
// manner of reconstruction drawings of ancient sites (J.-C. Golvin). For speculative subjects: a drawing
// says "this is how it may have looked", a photo-like render claims more than we know.
// A post pass. The scene renders into an off-screen buffer that the renderer treats like the screen
// (same shaders, same tone mapping and sRGB output: switching the look compiles nothing new), then one
// full-screen shader draws it again:
//   ink   — outlines where the depth jumps (silhouettes) or bends (creases), and where the colour, not
//           the light, changes (a roof against a wall, but not a shadow edge); with hand tremor, uneven
//           pressure and thinner, lighter lines far away;
//   wash  — the colours as watercolour: values gathered into soft bands, small detail run together,
//           uneven density, pigment pooled at the edges of a wash, granulation; the wash sits a little
//           off the lines, as when colour is laid over an ink drawing;
//   hatch — light pencil hatching in the shade;
//   paper — fibre grain over everything. Where the scene has faded out (alpha below 1, written by a
//           model's own fade, e.g. the thermae site) the ink fades with it.
// Settings (all optional, stage palette key `drawn`): see DRAWN.
import * as THREE from 'three';

export const DRAWN = {
  paper: '#e4dfd6', ink: '#3b2d23',
  inkA: .82,       // ink opacity
  width: 1,        // line sample offset in CSS px (thicker lines with more)
  crease: .5,      // how sharp a bend must be to get a line (change of slope; lower = more lines)
  creaseA: .7,     // creases are drawn lighter than outlines
  colorEdge: .7,   // strength of the lines between colours
  band: .4,        // 0…1: how much the values gather into bands
  bands: 5,
  wash: .4,        // unevenness of the wash density
  pool: .45,       // darker pigment at the edges of a wash
  grain: .6,       // paper grain and granulation
  hatch: .3,       // pencil hatching in the shade
  offset: 1.5,     // how far the wash is off the lines (CSS px)
  tremor: 1.1,     // hand tremor of the lines (CSS px)
  sat: .86,        // saturation of the washes
  far: [180, 700], // metres: the lines thin out between these distances, and stop at twice the second
};

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform sampler2D tColor, tDepth;
uniform vec2 uRes;            // drawing buffer, device px
uniform float uNear, uFar, uDpr, uPa;   // uPa: view angle of one line offset (radians)
uniform vec3 uInk, uPaper;
uniform vec4 uA, uB, uC, uD;  // (inkA, width, crease, colorEdge), (band, bands, wash, pool), (grain, hatch, offset, tremor), (sat, farA, farB, creaseA)
varying vec2 vUv;
const vec3 LUM = vec3(.299, .587, .114);

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + vec2(13.1, 7.7); a *= .5; } return s / .9375; }

// 1 / distance along the view: linear across any plane on screen, so its second difference is 0 on a plane
float iz(vec2 uv) { float d = texture2D(tDepth, uv).x; return (uFar - d * (uFar - uNear)) / (uNear * uFar); }
vec3 chroma(vec3 c) { return c / (c.r + c.g + c.b + .12); }   // colour without its lightness: shadows drop out

void main() {
  vec2 px = vUv * uRes, cs = px / uDpr;   // cs: CSS px, so every pattern keeps its size on every screen
  vec2 trem = (vec2(vn(cs / 55.0), vn(cs / 55.0 + 31.7)) - .5) * 2.0 * uC.w * uDpr;
  vec2 lu = (px + trem) / uRes;                                                     // where the lines look
  vec2 wu = (px + (vec2(vn(cs / 90.0 + 5.0), vn(cs / 90.0 + 17.0)) - .5) * 2.0 * uC.z * uDpr) / uRes;   // where the wash looks

  // ---- ink
  vec2 o = vec2(uA.y * uDpr, 0.0) / uRes, q = vec2(0.0, uA.y * uDpr) / uRes;
  float zc = iz(lu), zl = iz(lu - o), zr = iz(lu + o), zd = iz(lu - q), zu = iz(lu + q);
  float bend = max(abs(zl + zr - 2.0 * zc), abs(zd + zu - 2.0 * zc)) / zc / uPa;   // ≈ change of slope; huge at a silhouette
  float ink = smoothstep(uA.z, uA.z * 2.4, bend) * uD.w + smoothstep(6.0, 20.0, bend) * (1.0 - uD.w);   // creases lighter, outlines full
  vec4 c0 = texture2D(tColor, lu), cl = texture2D(tColor, lu - o), cr = texture2D(tColor, lu + o), cd = texture2D(tColor, lu - q), cu = texture2D(tColor, lu + q);
  float ce = length(chroma(cr.rgb) - chroma(cl.rgb)) + length(chroma(cu.rgb) - chroma(cd.rgb));
  ink = max(ink, smoothstep(.05, .12, ce) * uA.w);
  float dist = 1.0 / zc;
  ink *= mix(1.0, .35, smoothstep(uD.y, uD.z, dist)) * (1.0 - smoothstep(uD.z, uD.z * 2.0, dist));   // thinner far away, none at the horizon
  ink *= .6 + .4 * vn(cs / 21.0 + 3.0);                       // pressure
  ink *= smoothstep(.1, .22, vn(cs / 7.0 + 11.0)) * .3 + .7;  // the pen skips now and then
  // a faded-out scene has no ink: a line takes the fade (alpha) of the nearest surface it touches
  float zn = zc, an = c0.a;
  if (zl > zn) { zn = zl; an = cl.a; } if (zr > zn) { zn = zr; an = cr.a; }
  if (zd > zn) { zn = zd; an = cd.a; } if (zu > zn) { an = cu.a; }
  ink *= an;

  // ---- wash
  vec2 b = 1.6 * uDpr / uRes;
  vec3 c = texture2D(tColor, wu).rgb;
  vec3 avg = (texture2D(tColor, wu + b).rgb + texture2D(tColor, wu - b).rgb
            + texture2D(tColor, wu + vec2(b.x, -b.y)).rgb + texture2D(tColor, wu - vec2(b.x, -b.y)).rgb) * .25;
  c = mix(c, avg, .55);                                       // wet: small detail runs together
  float L = dot(c, LUM), t = L * uB.y;
  float Lb = (floor(t) + smoothstep(.3, .7, fract(t))) / uB.y;
  c *= mix(1.0, Lb / max(L, 1e-3), uB.x);                     // values gather into soft bands
  c = mix(vec3(dot(c, LUM)), c, uD.x);
  // pigment over paper: transmittance raised to an uneven density
  vec2 e = 4.0 * uDpr / uRes;
  float pool = length(texture2D(tColor, wu + vec2(e.x, 0)).rgb - texture2D(tColor, wu - vec2(e.x, 0)).rgb)
             + length(texture2D(tColor, wu + vec2(0, e.y)).rgb - texture2D(tColor, wu - vec2(0, e.y)).rgb);
  float k = 1.0 + uB.z * (fbm(cs / 170.0 + 2.0) * .7 + fbm(cs / 45.0 + 8.0) * .3 - .5) * 2.0
                + uB.w * smoothstep(.04, .25, pool)
                + uC.x * .35 * (vn(cs / 2.2) - .5) * 2.0;     // granulation
  vec3 T = clamp(c / uPaper, 0.0, 1.25);
  c = uPaper * pow(T, vec3(max(k, .2)));

  // ---- pencil hatching in the shade (45°, crossed in the darkest)
  float Ld = dot(c, LUM) / dot(uPaper, LUM);
  vec2 hp = cs + trem / uDpr * 1.5;
  float h1 = 1.0 - smoothstep(.1, .32, abs(fract((hp.x + hp.y) / 5.0) - .5) * 2.0);
  float h2 = 1.0 - smoothstep(.1, .32, abs(fract((hp.x - hp.y) / 5.0) - .5) * 2.0);
  float hatch = (h1 * smoothstep(.62, .4, Ld) + h2 * smoothstep(.4, .22, Ld)) * uC.y * (.45 + .55 * vn(cs / 13.0)) * c0.a;

  // ---- paper grain over all
  float grain = 1.0 - uC.x * (.035 * fbm(cs / 1.6) + .03 * vn(cs * vec2(.08, .9)));
  c *= grain;
  c = mix(c, uInk, clamp(hatch * .32, 0.0, 1.0));
  c = mix(c, uInk, clamp(ink * uA.x, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

// renderer: the stage's WebGLRenderer. settings: DRAWN keys to change.
export function createDrawn(renderer, settings = {}) {
  const S = { ...DRAWN, ...settings };
  const srgb = c => new THREE.Color(c).convertLinearToSRGB();   // the pass works in screen colours
  const U = {
    tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: .1 }, uFar: { value: 1000 },
    uDpr: { value: 1 }, uPa: { value: .001 }, uInk: { value: new THREE.Color() }, uPaper: { value: new THREE.Color() },
    uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4() },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2();
  let rt = null;

  function set(o = {}) {
    Object.assign(S, o);
    U.uInk.value.copy(srgb(S.ink)); U.uPaper.value.copy(srgb(S.paper));
    U.uA.value.set(S.inkA, S.width, S.crease, S.colorEdge); U.uB.value.set(S.band, S.bands, S.wash, S.pool);
    U.uC.value.set(S.grain, S.hatch, S.offset, S.tremor); U.uD.value.set(S.sat, S.far[0], S.far[1], S.creaseA);
  }
  set();

  function target(w, h) {
    if (rt && rt.width === w && rt.height === h) return rt;
    rt?.depthTexture.dispose(); rt?.dispose();
    rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, stencilBuffer: true });
    // Treated as the screen: sRGB output and tone mapping like the canvas, so the scene's shaders are the
    // very ones already compiled for it. Stored as plain RGBA8, so the pass reads the screen values.
    rt.isXRRenderTarget = true; rt.texture.encoding = THREE.sRGBEncoding; rt.texture.internalFormat = 'RGBA8';
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type);
    rt.depthTexture.format = THREE.DepthStencilFormat;
    U.tColor.value = rt.texture; U.tDepth.value = rt.depthTexture;
    return rt;
  }

  function render(scene, camera) {
    renderer.getDrawingBufferSize(size);
    renderer.setRenderTarget(target(size.x, size.y));
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const dpr = renderer.getPixelRatio();
    U.uRes.value.copy(size); U.uDpr.value = dpr; U.uNear.value = camera.near; U.uFar.value = camera.far;
    U.uPa.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / size.y * S.width * dpr;
    renderer.render(post, postCam);
  }

  return { render, set, settings: S };
}
