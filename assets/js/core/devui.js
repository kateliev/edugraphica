/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica — the UI tab of the developer panel (core/devpanel.js): a glimpse of other page styles, not
// a theme editor. It works on the design tokens of assets/css/tokens.css, so it fits any edugraphica page:
//   style  — Current (the site as it is) or Metro (after Microsoft's Metro: flat, square, solid panels,
//            no blur or shadows, Segoe UI, light lowercase headings, a blue accent);
//   theme  — auto, light or dark (the site's data-theme);
//   fields — accent, panel colour and opacity, text colour, corner radius, display and body font.
// Fields are set on <html> as inline variables, so they act on top of either style; Reset clears them.
// Nothing is kept: a reload shows the site as it is (Save in the panel keeps a set).

const METRO = `
:root[data-ui="metro"] {
  --radius: 0px; --radius-sm: 0px; --shadow: none;
  --font-display: "Segoe UI", "Selawik", system-ui, sans-serif; --font-body: "Segoe UI", "Selawik", system-ui, sans-serif;
  --panel: #ffffff; --panel-solid: #ffffff; --line: rgba(0, 0, 0, .08); --ink: #111111; --ink-2: #5d5d5d;
  --accent: #0078d7; --accent-ink: #ffffff; --chip: #f0f0f0; --chip-ink: #111111;
}
@media (prefers-color-scheme: dark) {
  :root[data-ui="metro"]:not([data-theme="light"]) { --panel: #1f1f1f; --panel-solid: #2b2b2b; --line: rgba(255, 255, 255, .08);
    --ink: #ffffff; --ink-2: #a6a6a6; --accent: #2b88d8; --chip: #2b2b2b; --chip-ink: #ffffff; }
}
:root[data-ui="metro"][data-theme="dark"] { --panel: #1f1f1f; --panel-solid: #2b2b2b; --line: rgba(255, 255, 255, .08);
  --ink: #ffffff; --ink-2: #a6a6a6; --accent: #2b88d8; --chip: #2b2b2b; --chip-ink: #ffffff; }
/* flat and square everywhere on the page (not in the developer panel) */
:root[data-ui="metro"] :where(body *):not(.dp, .dp *, .dp-handle) { border-radius: var(--radius) !important; box-shadow: none !important; }
:root[data-ui="metro"] .panel { backdrop-filter: none; -webkit-backdrop-filter: none; border-color: transparent; }
/* light lowercase headings, plain small labels */
:root[data-ui="metro"] .brand h1, :root[data-ui="metro"] .card h2, :root[data-ui="metro"] .parts header h2 {
  font-weight: 300; text-transform: lowercase; letter-spacing: 0; }
:root[data-ui="metro"] .eyebrow-label, :root[data-ui="metro"] .chip, :root[data-ui="metro"] .brand-site, :root[data-ui="metro"] .site-tab {
  letter-spacing: .02em; text-transform: lowercase; font-weight: 600; }
:root[data-ui="metro"] .site-lang { white-space: nowrap; flex-shrink: 0; }
/* pressed = a solid accent tile */
:root[data-ui="metro"] .tg[aria-pressed="true"], :root[data-ui="metro"] .seg button[aria-pressed="true"] {
  background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
`;

// the fields: CSS variable, label, kind
const FIELDS = [['--accent', 'accent', 'color'], ['--panel-solid', 'panel', 'color'], ['--ink', 'text', 'color']];
const FONTS = [['', '(style default)'], ['"Sofia Sans Condensed", sans-serif', 'Sofia Sans Condensed'], ['"Sofia Sans", sans-serif', 'Sofia Sans'],
  ['"Segoe UI", system-ui, sans-serif', 'Segoe UI'], ['Bahnschrift, "Segoe UI", sans-serif', 'Bahnschrift'], ['Georgia, serif', 'Georgia'],
  ['system-ui, sans-serif', 'System UI']];

export function uiTab() {
  const root = document.documentElement, css = getComputedStyle(root);
  if (!document.getElementById('eg-ui-metro')) document.head.append(Object.assign(document.createElement('style'), { id: 'eg-ui-metro', textContent: METRO }));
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
  const fontOf = k => own[k] ?? '';

  function apply(o) {   // a set from export()
    for (const k of Object.keys(own)) put(k, '');
    if (o.style === 'metro') root.dataset.ui = 'metro'; else delete root.dataset.ui;
    if (o.theme === 'light' || o.theme === 'dark') root.dataset.theme = o.theme; else delete root.dataset.theme;
    for (const [k, v] of Object.entries(o.vars || {})) put(k, v);
  }

  return {
    id: 'ui', label: 'UI',
    controls: [
      { type: 'buttons', label: 'Style', items: [
        { label: 'Current', title: 'The site as it is', run: () => { delete root.dataset.ui; }, active: () => style() === 'current' },
        { label: 'Metro', title: 'After Microsoft Metro: flat, square, solid, Segoe UI', run: () => { root.dataset.ui = 'metro'; }, active: () => style() === 'metro' },
      ] },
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
