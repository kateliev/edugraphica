/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Retired 2026-12-31: Apple HIG became the look of the site (tokens.css, base.css). Nothing loads this file; to
// bring the tab back: import uiTab in explorer/devtools.js and add panel.addTab(uiTab()).
// Edugraphica — the UI tab of the developer panel (core/devpanel.js): a glimpse of other page styles, not
// a theme editor. It works on the design tokens of assets/css/tokens.css, so it fits any edugraphica page:
//   style  — Current (the site as it is) or one of core/devstyles.js: Metro, Neumorphism, Apple HIG,
//            Glassmorphism;
//   theme  — auto, light or dark (the site's data-theme);
//   fields — accent, panel colour and opacity, text colour, corner radius, display and body font.
// Fields are set on <html> as inline variables, so they act on top of any style; Reset clears them.
// Nothing is kept: a reload shows the site as it is (Save in the panel keeps a set).

import { STYLES, styleSheet } from './devstyles.js';

// the fields: CSS variable, label, kind
const FIELDS = [['--accent', 'accent', 'color'], ['--panel-solid', 'panel', 'color'], ['--ink', 'text', 'color']];
const FONTS = [['', '(style default)'], ['"Sofia Sans Condensed", sans-serif', 'Sofia Sans Condensed'], ['"Sofia Sans", sans-serif', 'Sofia Sans'],
  ['"Segoe UI", system-ui, sans-serif', 'Segoe UI'], ['Bahnschrift, "Segoe UI", sans-serif', 'Bahnschrift'], ['Georgia, serif', 'Georgia'],
  ['system-ui, sans-serif', 'System UI']];

export function uiTab() {
  const root = document.documentElement, css = getComputedStyle(root);
  if (!document.getElementById('eg-ui-styles')) document.head.append(Object.assign(document.createElement('style'), { id: 'eg-ui-styles', textContent: styleSheet() }));
  const own = {};   // the fields set here: variable → value
  const put = (k, v) => { if (v === '' || v == null) { delete own[k]; root.style.removeProperty(k); } else { own[k] = v; root.style.setProperty(k, v); } };
  const read = k => css.getPropertyValue(k).trim();

  // a CSS colour as #rrggbb and its alpha (the canvas reads any CSS colour)
  const ctx = document.createElement('canvas').getContext('2d');
  function rgba(c) {
    ctx.fillStyle = '#000'; ctx.fillStyle = c; const s = ctx.fillStyle;
    if (s[0] === '#') return { hex: s, a: 1 };
    const [r, g, b, a = 1] = s.match(/[\d.]+/g).map(Number);
    return { hex: '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), a };
  }
  // the panel: --panel-solid is the colour, --panel the same colour see-through
  const alpha = () => rgba(read('--panel')).a;
  function setPanel(hex, a) {
    put('--panel-solid', hex);
    const n = parseInt(hex.slice(1), 16);
    put('--panel', `rgba(${n >> 16}, ${n >> 8 & 255}, ${n & 255}, ${a})`);
  }
  const radius = () => parseFloat(read('--radius')) || 0;
  const style = () => root.dataset.ui || 'current';
  const setStyle = id => { if (STYLES.some(s => s.id === id)) root.dataset.ui = id; else delete root.dataset.ui; };
  const fontOf = k => own[k] ?? '';

  function apply(o) {   // a set from export()
    for (const k of Object.keys(own)) put(k, '');
    setStyle(o.style);
    if (o.theme === 'light' || o.theme === 'dark') root.dataset.theme = o.theme; else delete root.dataset.theme;
    for (const [k, v] of Object.entries(o.vars || {})) put(k, v);
  }

  return {
    id: 'ui', label: 'UI',
    controls: [
      { type: 'buttons', label: 'Style', items: [
        { id: 'current', label: 'Current', title: 'The site as it is' }, ...STYLES,
      ].map(({ id, label, title }) => ({ label, title, run: () => setStyle(id), active: () => style() === id })) },
      { type: 'select', label: 'theme', options: [['auto', 'auto (system)'], ['light'], ['dark']],
        get: () => root.dataset.theme || 'auto', set: v => { if (v === 'auto') delete root.dataset.theme; else root.dataset.theme = v; } },
      { type: 'heading', label: 'Fields' },
      ...FIELDS.map(([k, label]) => ({ type: 'color', label, get: () => rgba(read(k)).hex,
        set: v => (k === '--panel-solid' ? setPanel(v, alpha()) : put(k, v)) })),
      { type: 'slider', label: 'panel opacity', min: .3, max: 1, step: .01, get: alpha, set: a => setPanel(rgba(read('--panel-solid')).hex, a) },
      { type: 'slider', label: 'corners px', min: 0, max: 24, step: 1, get: radius,
        set: r => { put('--radius', `${r}px`); put('--radius-sm', `${Math.round(r * .64)}px`); } },
      { type: 'select', label: 'display font', options: FONTS, get: () => fontOf('--font-display'), set: v => put('--font-display', v) },
      { type: 'select', label: 'body font', options: FONTS, get: () => fontOf('--font-body'), set: v => put('--font-body', v) },
      { type: 'note', text: 'A glimpse, not a theme editor: fields act on top of the style. Reset clears them; a reload shows the site as it is.' },
    ],
    actions: [{ label: 'Reset', title: 'Clear the fields (keeps style and theme)', run: () => { for (const k of Object.keys(own)) put(k, ''); } }],
    export: () => ({ style: style(), theme: root.dataset.theme || 'auto', vars: { ...own } }),
    import: o => { if (!o || typeof o !== 'object' || !('style' in o)) throw new Error('not a UI set'); apply(o); },
  };
}
