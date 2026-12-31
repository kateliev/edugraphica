/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica — the page styles to try in the UI tab of the developer panel (core/devui.js).
// A style is switched on by data-ui="<id>" on <html>. Each one has:
//   light, dark — design tokens of assets/css/tokens.css (dark: only what differs);
//   rules       — what tokens cannot say, on the shared classes of base.css and explorer.css;
//                 "&" stands for :root[data-ui="<id>"].
// Styles without an --accent keep the accent of the microsite. The rules read the tokens, so the
// fields of the UI tab (accent, panel, text, corners …) act on every style.
// To add a style: one more entry here; the button in the panel comes from it.

const SEGOE = '"Segoe UI", "Selawik", system-ui, sans-serif';
const SF_TEXT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif';
const SF_DISPLAY = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif';

// a thin scroll bar without a track, for the rounded styles
const SCROLL = '& #card, & .parts .list { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--ink) 35%, transparent) transparent; }';

export const STYLES = [
  {
    id: 'metro', label: 'Metro', title: 'After Microsoft Metro: flat, square, solid, Segoe UI',
    light: `--radius: 0px; --radius-sm: 0px; --shadow: none; --font-display: ${SEGOE}; --font-body: ${SEGOE};
      --panel: #ffffff; --panel-solid: #ffffff; --line: rgba(0, 0, 0, .08); --ink: #111111; --ink-2: #5d5d5d;
      --accent: #0078d7; --accent-ink: #ffffff; --chip: #f0f0f0; --chip-ink: #111111;`,
    dark: `--panel: #1f1f1f; --panel-solid: #2b2b2b; --line: rgba(255, 255, 255, .08);
      --ink: #ffffff; --ink-2: #a6a6a6; --accent: #2b88d8; --chip: #2b2b2b; --chip-ink: #ffffff;`,
    rules: `
/* flat and square everywhere on the page (not in the developer panel) */
& :where(body *):not(.dp, .dp *, .dp-handle) { border-radius: var(--radius) !important; box-shadow: none !important; }
& .panel { backdrop-filter: none; -webkit-backdrop-filter: none; border-color: transparent; }
/* light lowercase headings, plain small labels */
& .brand h1, & .card h2, & .parts header h2 { font-weight: 300; text-transform: lowercase; letter-spacing: 0; }
& .eyebrow-label, & .chip, & .brand-site, & .site-tab { letter-spacing: .02em; text-transform: lowercase; font-weight: 600; }
& .site-lang { white-space: nowrap; flex-shrink: 0; }
/* pressed = a solid accent tile */
& .tg[aria-pressed="true"], & .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }`,
  },

  {
    // One matt surface: controls are pushed out of it or pressed into it, only by a light shadow (top left)
    // and a dark one (bottom right). Both are mixed from the panel colour, so they follow the panel field.
    id: 'neumorphism', label: 'Neumorphism', title: 'Soft UI: one matt surface, controls raised from it or pressed into it',
    light: `--radius: 20px; --radius-sm: 12px;
      --panel: #e4e7ec; --panel-solid: #e4e7ec; --line: transparent; --ink: #2b3340; --ink-2: #545e6d;
      --chip: #e4e7ec; --chip-ink: #434d5b;
      --nm-hi: color-mix(in srgb, var(--panel-solid) 15%, #fff); --nm-lo: color-mix(in srgb, var(--panel-solid) 76%, #26364d);
      --nm-out: 3px 3px 7px var(--nm-lo), -3px -3px 7px var(--nm-hi);
      --nm-in: inset 2px 2px 5px var(--nm-lo), inset -2px -2px 5px var(--nm-hi);
      --nm-on: color-mix(in srgb, var(--accent) 82%, var(--ink));
      --shadow: 8px 10px 24px rgba(30, 40, 58, .32), inset 1px 1px 1px var(--nm-hi), inset -1px -1px 2px var(--nm-lo);`,
    dark: `--panel: #2a2e35; --panel-solid: #2a2e35; --ink: #e8ebf0; --ink-2: #a9b1bd; --chip: #2a2e35; --chip-ink: #c6ccd6;
      --nm-hi: color-mix(in srgb, var(--panel-solid) 88%, #fff); --nm-lo: color-mix(in srgb, var(--panel-solid) 45%, #000);
      --shadow: 8px 10px 24px rgba(0, 0, 0, .5), inset 1px 1px 1px var(--nm-hi), inset -1px -1px 2px var(--nm-lo);`,
    rules: `
& .panel { backdrop-filter: none; -webkit-backdrop-filter: none; border-color: transparent; }
/* raised */
& .tg, & .btn, & .site-lang, & .sheet-close { background: var(--panel-solid); border-color: transparent; box-shadow: var(--nm-out); transition: box-shadow .15s, color .15s; }
& .tg:hover, & .btn:hover, & .site-lang:hover { border-color: transparent; color: var(--nm-on); }
& .btn.primary { background: var(--accent); color: var(--accent-ink); }
/* pressed in: the state is told by the shadow and by the accent colour of the text */
& .tg:active, & .btn:active, & .tg[aria-pressed="true"], & .sheet-toggles .tg[aria-expanded="true"] { background: var(--panel-solid); border-color: transparent; color: var(--nm-on); box-shadow: var(--nm-in); }
& .btn.primary:active { background: var(--accent); color: var(--accent-ink); }
/* a sunken track with a raised current item */
& .seg, & .site-tabs { background: var(--panel-solid); box-shadow: var(--nm-in); border-radius: var(--radius-sm); padding: 4px; }
& .site-tab, & .seg button { border-radius: max(0px, calc(var(--radius-sm) - 4px)); }
& .site-tab:hover { background: none; box-shadow: none; }
& .site-tab[aria-current="page"], & .seg button[aria-pressed="true"] { background: var(--panel-solid); color: var(--nm-on); transform: none;
  box-shadow: 2px 2px 4px var(--nm-lo), -1px -1px 3px var(--nm-hi); }
& .site-tab[aria-current="page"]::after { display: none; }
/* list, notes, small parts */
& .parts .list { padding-inline: 10px; }
& .pbtn { border-radius: var(--radius-sm); padding-inline: 10px; }
& .pbtn.sub { padding-left: 22px; }
& .pbtn:hover { background: none; color: var(--nm-on); }
& .pbtn[aria-pressed="true"] { background: none; color: var(--nm-on); font-weight: 700; box-shadow: var(--nm-in); }
& .chip, & .spec, & .callout { box-shadow: var(--nm-in); }
& .callout { border-left: 0; border-radius: var(--radius-sm); }
& .spec { border-radius: var(--radius-sm); }
& .parts header { box-shadow: 0 1px 0 var(--nm-lo), 0 2px 0 var(--nm-hi); }
& .sep { width: 2px; background: linear-gradient(90deg, var(--nm-lo) 50%, var(--nm-hi) 50%); }
${SCROLL}`,
  },

  {
    // After Apple's Human Interface Guidelines: the content first, controls on a translucent material, the system
    // font in sentence case, system blue for what is active, segmented controls, capsules, 44 pt touch targets.
    id: 'hig', label: 'Apple HIG', title: 'After the Apple Human Interface Guidelines: materials, system font, system blue, segmented controls',
    light: `--radius: 18px; --radius-sm: 10px; --shadow: 0 8px 28px rgba(0, 0, 0, .14), 0 0 1px rgba(0, 0, 0, .2);
      --font-display: ${SF_DISPLAY}; --font-body: ${SF_TEXT};
      --panel: rgba(250, 250, 252, .8); --panel-solid: #ffffff; --line: rgba(60, 60, 67, .18); --ink: #1d1d1f; --ink-2: #56565b;
      --accent: #0071e3; --accent-ink: #ffffff; --chip: rgba(118, 118, 128, .14); --chip-ink: #1d1d1f; --sea: #0066cc;
      --hig-fill: var(--accent); --hig-thumb: var(--panel-solid);`,
    dark: `--shadow: 0 8px 28px rgba(0, 0, 0, .45), 0 0 1px rgba(255, 255, 255, .3);
      --panel: rgba(30, 30, 32, .8); --panel-solid: #2c2c2e; --line: rgba(235, 235, 245, .18); --ink: #f5f5f7; --ink-2: #aeaeb2;
      --accent: #409cff; --chip: rgba(118, 118, 128, .28); --chip-ink: #f5f5f7; --sea: #409cff;
      --hig-fill: color-mix(in srgb, var(--accent) 72%, #000); --hig-thumb: #636366;`,
    rules: `
& .panel { border-color: transparent; backdrop-filter: blur(24px) saturate(180%); -webkit-backdrop-filter: blur(24px) saturate(180%); }
/* sentence case, tight semibold titles, quiet small labels */
& .brand h1, & .card h2, & .parts header h2, & .brand-site, & .site-tab, & .chip, & .eyebrow-label, & .spec dt, & .lbl { text-transform: none; letter-spacing: 0; }
& .brand h1 { font-size: 24px; font-weight: 700; letter-spacing: -.015em; }
& .card h2 { font-size: 24px; font-weight: 700; letter-spacing: -.015em; line-height: 1.15; }
& .parts header h2 { font-size: 17px; font-weight: 600; letter-spacing: -.01em; }
& .brand-site { font-size: 16px; font-weight: 600; letter-spacing: -.01em; }
& .eyebrow-label, & .chip, & .spec dt { font-size: 12px; font-weight: 600; }
& .card .gloss { font-style: normal; }
& .lbl { font-size: 13px; }
/* segmented control: grey track, the current segment is a white thumb */
& .seg, & .site-tabs { background: var(--chip); box-shadow: none; border-radius: 999px; padding: 2px; gap: 0; }
& .site-tab, & .seg button { font-size: 13px; font-weight: 500; line-height: 18px; color: var(--ink); padding: 5px 14px; border-radius: 999px; }
& .site-tab:hover { background: none; box-shadow: none; }
& .site-tab[aria-current="page"], & .seg button[aria-pressed="true"] { background: var(--hig-thumb); color: var(--ink); font-weight: 600; transform: none;
  box-shadow: 0 2px 6px rgba(0, 0, 0, .14), 0 0 1px rgba(0, 0, 0, .3); }
& .site-tab[aria-current="page"]::after { display: none; }
/* buttons: borderless grey capsules, filled with the accent when on */
& .tg, & .btn, & .site-lang { background: var(--chip); border-color: transparent; border-radius: 999px; font-weight: 500; padding-inline: 13px; white-space: nowrap; flex-shrink: 0; }
& .tg:hover, & .btn:hover, & .site-lang:hover { border-color: transparent; background-color: color-mix(in srgb, var(--ink) 16%, transparent); }
& .tg[aria-pressed="true"], & .sheet-toggles .tg[aria-expanded="true"], & .btn.primary { background: var(--hig-fill); color: var(--accent-ink); border-color: transparent; }
& .site-lang-code { font-weight: 500; letter-spacing: 0; }
& .sheet-close { background: var(--chip); border-color: transparent; color: var(--ink-2); }
/* list and grouped blocks */
& .pbtn { border-radius: var(--radius-sm); padding-block: 6px; }
& .pbtn[aria-pressed="true"] { background: var(--hig-fill); color: var(--accent-ink); }
& .spec, & .callout { border-radius: 12px; }
& .callout { border-left: 0; }
& .spec dd { font-weight: 500; }
@media (max-width: 820px) {
  & .toolbar .tg, & .toolbar .btn, & .toolbar .seg button, & .sheet-toggles .tg, & .pbtn { min-height: 44px; }
  & .sheet-close { width: 44px; height: 44px; }
  & .card .eyebrow { padding-right: 50px; }
}
${SCROLL}`,
  },

  {
    // Frosted glass: the model shows through strongly blurred panels with a bright edge. The text stays dark on
    // light glass (or light on dark glass), and the small labels get a denser pane, as they have no blur.
    id: 'glass', label: 'Glassmorphism', title: 'Frosted glass: see-through blurred panels with a bright edge',
    light: `--radius: 22px; --radius-sm: 12px; --shadow: 0 12px 36px rgba(24, 32, 48, .22), inset 0 1px 0 rgba(255, 255, 255, .75);
      --panel: rgba(255, 255, 255, .42); --panel-solid: #f7f9fc; --line: rgba(255, 255, 255, .6); --ink: #17202b; --ink-2: #364250;
      --chip: rgba(255, 255, 255, .34); --chip-ink: #1f2b38; --gl-pane: rgba(255, 255, 255, .36); --gl-on: rgba(255, 255, 255, .8);
      --gl-sheen: linear-gradient(135deg, rgba(255, 255, 255, .4), rgba(255, 255, 255, 0) 45%);`,
    dark: `--shadow: 0 12px 36px rgba(0, 0, 0, .45), inset 0 1px 0 rgba(255, 255, 255, .22);
      --panel: rgba(18, 23, 32, .68); --panel-solid: #1b222d; --line: rgba(255, 255, 255, .2); --ink: #f5f8fc; --ink-2: #ccd4df;
      --chip: rgba(255, 255, 255, .1); --chip-ink: #e6ecf4; --gl-pane: rgba(255, 255, 255, .1); --gl-on: rgba(255, 255, 255, .28);
      --gl-sheen: linear-gradient(135deg, rgba(255, 255, 255, .14), rgba(255, 255, 255, 0) 45%);`,
    rules: `
& .panel { background: var(--gl-sheen), var(--panel); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%); }
/* controls: thinner panes on the glass; on = a brighter pane */
& .tg, & .btn, & .site-lang, & .sheet-close { background: var(--gl-pane); }
& .tg:hover, & .btn:hover, & .site-lang:hover { background: var(--gl-on); border-color: var(--line); }
& .tg[aria-pressed="true"], & .sheet-toggles .tg[aria-expanded="true"], & .seg button[aria-pressed="true"], & .site-tab[aria-current="page"] {
  background: var(--gl-on); color: var(--ink); border-color: var(--line); box-shadow: 0 2px 10px rgba(24, 32, 48, .2), inset 0 1px 0 rgba(255, 255, 255, .5); }
& .tg[aria-pressed="true"], & .seg button[aria-pressed="true"] { box-shadow: 0 2px 10px rgba(24, 32, 48, .2), inset 0 -2px 0 var(--accent); }
& .btn.primary { background: var(--accent); border-color: var(--line); }
& .seg, & .site-tabs { border-radius: var(--radius-sm); box-shadow: inset 0 0 0 1px var(--line); }
& .site-tab:hover { background: var(--gl-pane); }
& .pbtn { border-radius: var(--radius-sm); }
& .spec, & .callout { box-shadow: inset 0 0 0 1px var(--line); }
/* no blur behind these: a denser pane keeps them readable over the model */
& .lbl span { background: color-mix(in srgb, var(--panel-solid) 82%, transparent); }
& #siteFoot, & .scene-credit { background: color-mix(in srgb, var(--panel-solid) 60%, transparent); }
${SCROLL}`,
  },
];

// the style sheet of all styles; dark tokens follow the site's rule: the system's choice unless data-theme says otherwise
export const styleSheet = () => STYLES.map(({ id, light, dark, rules }) => {
  const at = `:root[data-ui="${id}"]`;
  return `${at} { ${light} }
@media (prefers-color-scheme: dark) { ${at}:not([data-theme="light"]) { ${dark} } }
${at}[data-theme="dark"] { ${dark} }
${rules.replaceAll('&', at)}`;
}).join('\n');
