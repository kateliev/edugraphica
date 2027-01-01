/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — developer tabs for the 3D explorer, in the developer panel (core/devpanel.js).
// The explorer loads this only in developer mode (?dev in the address; ?dev=0 turns it off), so visitors
// never download it. Tabs:
//   Graphics — the look (stage palettes), presets of the drawn look, every drawn setting as a slider,
//              light and surface. Its settings (the current look as a palette entry for the model, with
//              every drawn setting) can be copied, saved, downloaded and loaded again (devpanel.js).
//   Info     — frame rate, draw calls, shaders, the camera (Copy camera gives a home view), and the
//              pictures shown while the page loads (posters.js).
// Changes are live; a reload starts again from the page's own looks (load a saved set to go back to it).
import { createDevPanel } from '../core/devpanel.js';
import { DRAWN, DRAWN_PRESETS } from './drawn.js';
import { SURFACE_NOISE } from './surface.js';
import { downloadPosters } from './posters.js';

// Light keys a preset sets along with the drawn settings.
const LIGHT = ['sunI', 'hemiI', 'exposure', 'envI', 'relief', 'farGround', 'stageColor'];
const lightOf = p => Object.fromEntries(LIGHT.map(k => [k, p[k] ?? null]));

export function mountDevTools(E) {
  const { stage } = E, { renderer, camera, controls } = stage;
  const panel = createDevPanel({ title: 'Edugraphica · dev', storageKey: 'eg.devpanel' });

  // The presets act on the drawn look of the page (or on the current look when it has none). The light
  // they use is taken from the looks as the page made them: "basic" from the plain look, the rest from the drawn one.
  const art = stage.palettes.find(p => p.drawn) || stage.palette, plain = stage.palettes.find(p => !p.drawn) || stage.palette;
  // (the far ground stays off: its seam at the horizon would be inked, and the sky looks the same without it)
  const L = { art: lightOf(art), plain: { ...lightOf(plain), farGround: false } };
  const PRESETS = [
    ['basic', 'Basic + black edges', 'The plain model with its edges drawn in black', L.plain],
    ['inkWash', 'Ink & wash', 'Ink and watercolour wash, after J.-C. Golvin (the drawn look as made)', L.art],
    ['watercolour', 'Watercolour', 'Wet, uneven washes; few, light lines', { ...L.art, hemiI: L.art.hemiI + .06 }],
    ['pencil', 'Pencil hatch', 'Graphite lines, shade drawn as hatching, little colour', { ...L.art, hemiI: L.art.hemiI * .8, sunI: L.art.sunI * 1.1 }],
  ];
  let preset = null;

  const lookButtons = () => [...document.querySelectorAll('#looks button')];
  function useLook(p) {   // through the toolbar swatch when there is one, so the toolbar shows it too
    const i = stage.palettes.indexOf(p), b = lookButtons()[i];
    if (b) b.click(); else stage.setPalette(p.key);
  }
  function applyPreset([key, , , light]) {
    if (stage.palette !== art) useLook(art);
    stage.tune({ ...light, drawn: { ...DRAWN_PRESETS[key] } });
    preset = key;
  }

  // drawn settings: live on the current look (a look without the drawn pass gets it)
  const getD = k => (stage.palette.drawn && stage.drawn ? stage.drawn.settings[k] : DRAWN[k]);
  function setD(k, v) {
    const p = stage.palette, d = typeof p.drawn === 'object' ? p.drawn : {};
    d[k] = v; preset = null;
    if (p.drawn !== d) stage.tune({ drawn: d }); else stage.drawn.set({ [k]: v });
  }
  const D = (k, label, min, max, step, title) => ({ type: 'slider', label, min, max, step, title, get: () => getD(k), set: v => setD(k, v), reset: DRAWN[k] });
  const DC = (k, label) => ({ type: 'color', label, get: () => getD(k), set: v => setD(k, v) });
  const P = (k, label, min, max, step) => ({ type: 'slider', label, min, max, step, get: () => stage.palette[k], set: v => stage.tune({ [k]: v }) });

  // the sun as compass bearing and height (degrees) over the palette's sunDir
  const sunAngles = () => { const [x, y, z] = stage.palette.sunDir; return { az: Math.atan2(z, x) * 180 / Math.PI, el: Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI }; };
  const setSun = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; stage.tune({ sunDir: [Math.cos(e) * Math.cos(a) * 10, Math.sin(e) * 10, Math.cos(e) * Math.sin(a) * 10] }); };

  panel.addTab({
    id: 'gfx', label: 'Graphics',
    controls: [
      { type: 'buttons', label: 'Look', items: stage.palettes.map(p => ({ label: p.key, run: () => { useLook(p); preset = null; }, active: () => stage.palette === p })) },
      { type: 'buttons', label: 'Drawn presets', items: [
        ...PRESETS.map(pr => ({ label: pr[1], title: pr[2], run: () => applyPreset(pr), active: () => preset === pr[0] })),
        { label: 'Off', title: 'No drawn pass in the current look', run: () => { stage.tune({ drawn: false }); preset = null; }, active: () => !stage.palette.drawn },
      ] },
      { type: 'note', text: 'Sliders change the current look live; double-click a slider for its default. Keep a look with Save, Copy or Download below.' },
      { type: 'group', label: 'Ink', controls: [
        DC('ink', 'colour'), D('inkA', 'opacity', 0, 1, .01),
        D('width', 'width px', .5, 4, .1, 'How far apart the depth is sampled: thicker lines'),
        D('crease', 'crease', .1, 3, .01, 'How sharp a bend must be to get a line (lower: more lines)'),
        D('creaseA', 'crease ink', 0, 1, .01, 'Creases against outlines (1: as dark)'),
        D('colorEdge', 'colour edges', 0, 1.5, .01, 'Lines where the colour (not the light) changes'),
        D('tremor', 'tremor px', 0, 5, .1), D('pressure', 'pressure', 0, 1, .01, 'Uneven pressure and skips of the pen'),
      ] },
      { type: 'group', label: 'Wash', controls: [
        DC('paper', 'paper'), D('fill', 'fill', 0, 1, .01, 'How much colour is laid on the paper'),
        D('sat', 'saturation', 0, 1.5, .01), D('band', 'value bands', 0, 1, .01), D('bands', 'band count', 2, 10, 1),
        D('wash', 'unevenness', 0, 1.5, .01), D('pool', 'edge pooling', 0, 1.5, .01), D('wet', 'wet', 0, 1, .01),
        D('offset', 'off the lines px', 0, 8, .1),
        D('bleed', 'colour bleed', 0, 1, .01, 'The wash runs out under the lines into its neighbours (the lines stay)'),
        D('bleedPx', 'bleed reach px', 1, 24, .5), D('grain', 'paper grain', 0, 2, .01),
      ] },
      { type: 'group', label: 'Hatching', controls: [
        D('hatch', 'strength', 0, 3, .01), D('hatchFrom', 'from tone', .2, 1, .01, 'Tones darker than this get hatched'),
        D('hatchGap', 'gap px', 2, 12, .5),
      ] },
      { type: 'group', label: 'Light', controls: [
        P('sunI', 'sun', 0, 4, .01), P('hemiI', 'fill light', 0, 1.5, .01), P('exposure', 'exposure', .3, 2, .01),
        P('envI', 'reflections', 0, 2, .01), P('relief', 'relief', 0, 2, .01),
        { type: 'slider', label: 'sun bearing °', min: -180, max: 180, step: 1, get: () => sunAngles().az, set: v => setSun(v, sunAngles().el) },
        { type: 'slider', label: 'sun height °', min: 2, max: 88, step: 1, get: () => sunAngles().el, set: v => setSun(sunAngles().az, v) },
        { type: 'toggle', label: 'far ground', get: () => stage.palette.farGround !== false, set: on => stage.tune({ farGround: on }) },
      ] },
      { type: 'group', label: 'Surface', open: false, controls: [
        { type: 'slider', label: 'surface noise', min: 0, max: 1, step: .01, get: () => SURFACE_NOISE.value, set: v => { SURFACE_NOISE.value = v; } },
      ] },
    ],
    // the current look as a palette entry, ready to paste into the model's stage.palettes (every drawn
    // setting, so a saved set means the same after the defaults change)
    export: () => {
      const p = stage.palette, out = { key: p.key, ...lightOf(p), sunDir: p.sunDir.map(v => +v.toFixed(3)) };
      if (p.drawn) out.drawn = { ...stage.drawn.settings };
      return out;
    },
    // a set from export(): onto the look with its key (or the current one); without drawn, no drawn pass
    import: o => {
      if (!o || typeof o !== 'object') throw new Error('not a settings object');
      const p = stage.palettes.find(x => x.key === o.key);
      if (p && p !== stage.palette) useLook(p);
      const light = Object.fromEntries([...LIGHT, 'sunDir'].filter(k => k in o).map(k => [k, o[k]]));
      stage.tune({ ...light, drawn: o.drawn ? { ...o.drawn } : false });
      preset = null;
    },
  });


  // ---- Info: frame rate and the renderer's counters, the camera
  let frames = 0, fps = 0, t0 = performance.now();
  (function count() { frames++; const t = performance.now(); if (t - t0 > 1000) { fps = frames * 1000 / (t - t0); frames = 0; t0 = t; } requestAnimationFrame(count); })();
  const v3 = v => v.toArray().map(x => +x.toFixed(2)).join(', ');
  const dprs = [['device', 'device'], ['0.5'], ['0.75'], ['1'], ['1.5'], ['2']];
  let dpr = 'device';
  panel.addTab({
    id: 'info', label: 'Info',
    controls: [
      { type: 'heading', label: 'Frame' },
      { type: 'readout', label: 'fps', get: () => fps.toFixed(0) },
      { type: 'readout', label: 'draw calls', get: () => renderer.info.render.calls },
      { type: 'readout', label: 'triangles', get: () => renderer.info.render.triangles.toLocaleString() },
      { type: 'readout', label: 'shaders', get: () => renderer.info.programs.length },
      { type: 'readout', label: 'geometries', get: () => renderer.info.memory.geometries },
      { type: 'readout', label: 'buffer px', get: () => `${renderer.domElement.width} × ${renderer.domElement.height} @ ${renderer.getPixelRatio()}` },
      { type: 'select', label: 'pixel ratio', options: dprs, get: () => dpr, set: v => {
        dpr = v; renderer.setPixelRatio(v === 'device' ? Math.min(devicePixelRatio, 2) : +v); dispatchEvent(new Event('resize'));
      } },
      { type: 'heading', label: 'Camera' },
      { type: 'readout', label: 'position', get: () => v3(camera.position) },
      { type: 'readout', label: 'target', get: () => v3(controls.target) },
      { type: 'readout', label: 'distance', get: () => camera.position.distanceTo(controls.target).toFixed(1) },
      { type: 'slider', label: 'fov °', min: 10, max: 90, step: 1, get: () => camera.fov, set: v => { camera.fov = v; camera.updateProjectionMatrix(); } },
      { type: 'heading', label: 'Loading pictures' },
      { type: 'note', text: 'Make them again when the model, its start look or its home view changes. Reload the page first, then put the 8 files in <microsite>/poster/.' },
      { type: 'buttons', items: [{ label: 'Download', title: 'wide and tall, sharp and in three blurred steps', run: () => downloadPosters(E) }] },
    ],
    // a home view for the model: home: { pos: new V3(…), target: new V3(…) }
    export: () => ({ home: { pos: camera.position.toArray().map(x => +x.toFixed(1)), target: controls.target.toArray().map(x => +x.toFixed(1)) }, fov: camera.fov }),
    import: o => {
      if (!o?.home?.pos || !o.home.target) throw new Error('no home view in it');
      controls.dispatchEvent({ type: 'start' });   // the explorer's own camera moves stop
      camera.position.fromArray(o.home.pos); controls.target.fromArray(o.home.target);
      if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); }
      controls.update();
    },
  });

  E.dev = panel;
  return panel;
}
