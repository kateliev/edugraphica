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
//           off the lines, as when colour is laid over an ink drawing; colour bleed lets it run out under
//           the lines into the next wash (the lines stay where they are);
//   hatch — light pencil hatching in the shade;
//   paper — fibre grain over everything. Where the scene has faded out (alpha below 1, written by a
//           model's own fade, e.g. the thermae site) the ink fades with it. A model writes that alpha
//           only while DRAWING.value is 1: on screen alpha must stay 1, as the canvas is see-through.
// Settings (all optional, stage palette key `drawn`): see DRAWN. Ready-made sets: DRAWN_PRESETS.
import * as THREE from 'three';

// Shared uniform: 1 while a drawn palette is on (set by the stage).
export const DRAWING = { value: 0 };

export const DRAWN = {
  paper: '#e4dfd6', ink: '#3b2d23',
  inkA: .82,       // ink opacity
  width: 1,        // line sample offset in CSS px (thicker lines with more)
  crease: .5,      // how sharp a bend must be to get a line (change of slope; lower = more lines)
  creaseA: .7,     // creases are drawn lighter than outlines
  colorEdge: .7,   // strength of the lines between colours
  band: .4,        // 0…1: how much the values gather into bands
  bands: 5,
  wash: .3,        // unevenness of the wash density
  pool: .3,        // darker pigment at the edges of a wash
  grain: .6,       // paper grain and granulation
  hatch: .3,       // pencil hatching in the shade (over 1: darker strokes)
  hatchFrom: .66,  // how dark (0…1 of the paper) a tone must be to get hatching; crossed from 2/3 of that
  hatchGap: 5,     // CSS px between hatch strokes
  offset: 1.5,     // how far the wash is off the lines (CSS px)
  tremor: 1.1,     // hand tremor of the lines (CSS px)
  pressure: 1,     // 0…1: how much the pen pressure varies and the pen skips (0 = even lines)
  sat: .86,        // saturation of the washes
  wet: .55,        // 0…1: small detail runs together in the wash
  fill: 1,         // 0…1: how much of the colour is laid on the paper (lower: a sketch, the hatching does the shading)
  bleed: 0,        // 0…1: the wash runs out under the lines into its neighbours (darker colour into lighter), unevenly
  bleedPx: 6,      // CSS px: how far it runs
  far: [180, 700], // metres: the lines thin out between these distances, and stop at twice the second
};

// Ready-made looks (each is complete: DRAWN keys not named keep their defaults).
export const DRAWN_PRESETS = {
  // the scene as rendered, only the edges drawn in black
  basic: { ink: '#000000', inkA: 1, crease: .5, creaseA: .9, colorEdge: .6, band: 0, wash: 0, pool: 0, grain: 0, hatch: 0,
    offset: 0, tremor: 0, pressure: 0, sat: 1, wet: 0, fill: 1 },
  // ink and watercolour wash, after J.-C. Golvin
  inkWash: {},
  // watercolour: few, light lines; wet, uneven, bleeding washes with pooled edges
  watercolour: { ink: '#4a3a2e', inkA: .32, crease: .9, creaseA: .45, colorEdge: .25, band: .55, bands: 4, wash: .75, pool: .8,
    grain: .9, hatch: 0, offset: 3.5, tremor: 2, sat: 1.05, wet: .9, bleed: .7, bleedPx: 8 },
  // graphite: grey lines, the colour almost gone, shade drawn as hatching
  pencil: { ink: '#3c3c40', inkA: .72, crease: .45, creaseA: .85, colorEdge: .5, band: .5, bands: 4, wash: 0, pool: .1, grain: 1,
    hatch: 2.2, hatchFrom: .93, hatchGap: 4, offset: 0, tremor: 1.4, sat: .12, wet: .3, fill: .3 },
};

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform sampler2D tColor;
uniform highp sampler2D tDepth;   // highp is needed: samplers default to lowp, and phones then read depth in steps of metres (false lines)
uniform vec2 uRes;            // drawing buffer, device px
uniform float uNear, uFar, uDpr, uPa;   // uPa: view angle of one device px (radians)
uniform vec3 uInk, uPaper;
uniform vec4 uA, uB, uC, uD;  // (inkA, width, crease, colorEdge), (band, bands, wash, pool), (grain, hatch, offset, tremor), (sat, farA, farB, creaseA)
uniform vec4 uE;              // (wet, pressure, hatchFrom, hatchGap)
uniform vec4 uF;              // (fill, bleed, bleedPx, line offset in whole device px)
varying vec2 vUv;
const vec3 LUM = vec3(.299, .587, .114);

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + vec2(13.1, 7.7); a *= .5; } return s / .9375; }

// 1 / distance along the view: linear across any plane on screen, so its second difference is 0 on a plane
float iz(vec2 uv) { float d = texture2D(tDepth, uv).x; return (uFar - d * (uFar - uNear)) / (uNear * uFar); }
vec3 chroma(vec3 c) { return c / (c.r + c.g + c.b + .12); }   // colour without its lightness: shadows drop out
// change of slope across the pixel, sampled d device px each way (pa: the view angle of d px); huge at a silhouette
float bendAt(vec2 uv, float d, float pa, float zc) {
  vec2 o = vec2(d, 0.0) / uRes, q = vec2(0.0, d) / uRes;
  return max(abs(iz(uv - o) + iz(uv + o) - 2.0 * zc), abs(iz(uv - q) + iz(uv + q) - 2.0 * zc)) / zc / pa;
}

void main() {
  vec2 px = vUv * uRes, cs = px / uDpr;   // cs: CSS px, so every pattern keeps its size on every screen
  vec2 trem = (vec2(vn(cs / 55.0), vn(cs / 55.0 + 31.7)) - .5) * 2.0 * uC.w * uDpr;
  vec2 lu = (px + trem) / uRes;                                                     // where the lines look
  vec2 wu = (px + (vec2(vn(cs / 90.0 + 5.0), vn(cs / 90.0 + 17.0)) - .5) * 2.0 * uC.z * uDpr) / uRes;   // where the wash looks

  // ---- ink
  // Depth is not interpolated: read it at pixel centres, whole pixels apart. With a fractional offset (Windows at
  // 125 %, browser zoom) the two sides round unevenly and flat ground gets lines along the contours of the tremor.
  float d1 = uF.w, d2 = max(1.0, floor(d1 * .5));
  vec2 o = vec2(d1, 0.0) / uRes, q = vec2(0.0, d1) / uRes, du = (floor(px + trem) + .5) / uRes;
  float zc = iz(du), zl = iz(du - o), zr = iz(du + o), zd = iz(du - q), zu = iz(du + q);
  float bend = max(abs(zl + zr - 2.0 * zc), abs(zd + zu - 2.0 * zc)) / zc / (uPa * d1);   // ≈ change of slope; huge at a silhouette
  if (d2 < d1) bend = max(bend, bendAt(du, d2, uPa * d2, zc));   // and half as far, so a line wider than 1 px has no gap in the middle
  float ink = smoothstep(uA.z, uA.z * 2.4, bend) * uD.w + smoothstep(6.0, 20.0, bend) * (1.0 - uD.w);   // creases lighter, outlines full
  vec4 c0 = texture2D(tColor, lu), cl = texture2D(tColor, lu - o), cr = texture2D(tColor, lu + o), cd = texture2D(tColor, lu - q), cu = texture2D(tColor, lu + q);
  float ce = length(chroma(cr.rgb) - chroma(cl.rgb)) + length(chroma(cu.rgb) - chroma(cd.rgb));
  ink = max(ink, smoothstep(.05, .12, ce) * uA.w);
  float dist = 1.0 / zc;
  ink *= mix(1.0, .35, smoothstep(uD.y, uD.z, dist)) * (1.0 - smoothstep(uD.z, uD.z * 2.0, dist));   // thinner far away, none at the horizon
  ink *= mix(1.0, (.6 + .4 * vn(cs / 21.0 + 3.0))                       // pressure
                 * (smoothstep(.1, .22, vn(cs / 7.0 + 11.0)) * .3 + .7), uE.y);   // the pen skips now and then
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
  c = mix(c, avg, uE.x);                                      // wet: small detail runs together
  if (uF.y > 0.0) {   // colour bleed: the wash runs out under the lines, darker colour into lighter, with an uneven edge
    float br = uF.z * uDpr * (.55 + .9 * vn(cs / 28.0 + 41.0));   // how far it runs changes along the edge
    float a0 = vn(cs / 9.0) * 6.2832, Lc = dot(c, LUM), ws = 0.0;  // the taps turn from pixel to pixel: no rings
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = a0 + float(i) * .7854;
      vec3 s = texture2D(tColor, wu + vec2(cos(a), sin(a)) * br * (mod(float(i), 2.0) < .5 ? 1.0 : .5) / uRes).rgb;
      float w = .3 + .7 * step(dot(s, LUM), Lc);
      sum += s * w; ws += w;
    }
    c = mix(c, sum / ws, uF.y * smoothstep(.2, .7, fbm(cs / 60.0 + 7.0) * .6 + .4));   // blooms: more here, less there
  }
  float L = dot(c, LUM), t = L * uB.y;
  float Lb = (floor(t) + smoothstep(.3, .7, fract(t))) / uB.y;
  c *= mix(1.0, Lb / max(L, 1e-3), uB.x);                     // values gather into soft bands
  c = mix(vec3(dot(c, LUM)), c, uD.x);
  // pigment over paper: transmittance raised to an uneven density
  vec2 e = 4.0 * uDpr / uRes;
  float pool = length(texture2D(tColor, wu + vec2(e.x, 0)).rgb - texture2D(tColor, wu - vec2(e.x, 0)).rgb)
             + length(texture2D(tColor, wu + vec2(0, e.y)).rgb - texture2D(tColor, wu - vec2(0, e.y)).rgb);
  vec3 T = clamp(c / uPaper, 0.0, 1.25);
  float tone = dot(T, LUM), mid = smoothstep(.12, .45, tone);   // unevenness and grain show in light and mid tones, not in the darks
  float k = 1.0 + uB.z * (fbm(cs / 170.0 + 2.0) * .7 + fbm(cs / 45.0 + 8.0) * .3 - .5) * 2.0 * mix(.3, 1.0, mid)
                + uB.w * smoothstep(.04, .25, pool) * mix(.4, 1.0, mid)
                + uC.x * .12 * (vn(cs / 2.2) - .5) * 2.0 * mid;   // granulation
  c = uPaper * pow(T, vec3(max(k, .2)));

  // ---- pencil hatching in the shade (45°, crossed in the darkest)
  float Ld = dot(c, LUM) / dot(uPaper, LUM), hf = uE.z, hx = hf * .65;
  c = mix(uPaper, c, uF.x);                                  // less colour laid on: the hatching does the shading
  vec2 hp = cs + trem / uDpr * 1.5;
  float h1 = 1.0 - smoothstep(.1, .32, abs(fract((hp.x + hp.y) / uE.w) - .5) * 2.0);
  float h2 = 1.0 - smoothstep(.1, .32, abs(fract((hp.x - hp.y) / uE.w) - .5) * 2.0);
  float hatch = (h1 * smoothstep(hf, hf - .32, Ld) + h2 * smoothstep(hx, hx - .26, Ld)) * uC.y * (.45 + .55 * vn(cs / 13.0)) * c0.a;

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
    uE: { value: new THREE.Vector4() }, uF: { value: new THREE.Vector4() },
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
    U.uE.value.set(S.wet, S.pressure, S.hatchFrom, S.hatchGap); U.uF.value.set(S.fill, S.bleed, S.bleedPx, 1);   // the last one: see render()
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
    const info = renderer.info, autoReset = info.autoReset;   // count both draws as one frame (renderer.info)
    info.reset(); info.autoReset = false;
    renderer.setRenderTarget(target(size.x, size.y));
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const dpr = renderer.getPixelRatio();
    U.uRes.value.copy(size); U.uDpr.value = dpr; U.uNear.value = camera.near; U.uFar.value = camera.far;
    U.uPa.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / size.y;
    U.uF.value.w = Math.max(1, Math.round(S.width * dpr));
    renderer.render(post, postCam);
    info.autoReset = autoReset;
  }

  return { render, set, settings: S };
}
