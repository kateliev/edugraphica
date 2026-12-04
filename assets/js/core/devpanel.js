/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Developer panel — a hideable side panel with tabs of live controls, for tuning a page while it runs.
// Project-agnostic: no imports, its own styles, nothing for the page to prepare. Not for visitors: a page
// loads it only in developer mode (see isDevMode), and its words are English only.
//
//   const panel = createDevPanel({ title: 'Dev', hotkey: '`', storageKey: 'my.dev' });
//   panel.addTab({ id: 'gfx', label: 'Graphics', controls: [ …controls ], export: () => ({ …settings }), import: o => { … } });
//
// A control is a plain object; get() reads the live value, set(v) applies it:
//   { type: 'heading', label }                          { type: 'note', text }
//   { type: 'slider', label, min, max, step, get, set }  (a range and a number box)
//   { type: 'color', label, get, set }                   { type: 'toggle', label, get, set }
//   { type: 'select', label, options: [[value, label]…], get, set }
//   { type: 'buttons', label?, items: [{ label, title?, run(), active?() }] }   (presets, actions)
//   { type: 'readout', label, get }                      (refreshed twice a second while shown)
//   { type: 'group', label, open = true, controls: [] }  (a folding section)
// panel.refresh() reads every get() again (after a preset changed many values at once).
// A tab with export() gets Copy (the settings as JSON, to the clipboard and the console) and Download (a .json
// file). With import(settings) too it gets Paste (JSON typed or pasted in), Open (a .json file) and Save: named
// sets kept in this browser (localStorage `<storageKey>.saved.<tab id>`), to Load or Delete later.
// The hotkey (default `) shows and hides the panel; its open state and tab are remembered.

// Developer mode: ?dev in the address turns it on and remembers it, ?dev=0 turns it off.
export function isDevMode(storageKey = 'dev') {
  const q = new URLSearchParams(location.search).get('dev');
  try {
    if (q === '0') localStorage.removeItem(storageKey);
    else if (q !== null) localStorage.setItem(storageKey, '1');
    return localStorage.getItem(storageKey) === '1';
  } catch { return q !== null && q !== '0'; }
}

const CSS = `
.dp-handle, .dp { --dp-bg: rgba(22, 24, 28, .94); --dp-ink: #e8e6e1; --dp-ink2: #9b9a96; --dp-line: rgba(255, 255, 255, .12);
  --dp-acc: #ff8a3d; --dp-field: rgba(255, 255, 255, .07); font: 12px/1.35 ui-monospace, "Cascadia Mono", Consolas, monospace; color: var(--dp-ink); }
.dp-handle { position: fixed; right: 10px; bottom: 10px; z-index: 2147483000; padding: 5px 9px; border-radius: 7px; border: 1px solid var(--dp-line);
  background: var(--dp-bg); cursor: pointer; letter-spacing: .08em; }
.dp-handle:hover { color: var(--dp-acc); }
.dp { position: fixed; top: 8px; right: 8px; bottom: 8px; width: min(330px, calc(100vw - 16px)); z-index: 2147483001; display: flex; flex-direction: column;
  background: var(--dp-bg); border: 1px solid var(--dp-line); border-radius: 10px; box-shadow: 0 12px 40px rgba(0, 0, 0, .45); backdrop-filter: blur(6px); }
.dp[hidden], .dp-handle[hidden], .dp [hidden] { display: none !important; }
.dp header { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--dp-line); }
.dp header b { flex: 1; letter-spacing: .08em; text-transform: uppercase; font-size: 11px; color: var(--dp-ink2); }
.dp button { font: inherit; color: inherit; background: var(--dp-field); border: 1px solid var(--dp-line); border-radius: 6px; padding: 3px 8px; cursor: pointer; }
.dp button:hover { border-color: var(--dp-acc); }
.dp button[aria-pressed="true"] { background: var(--dp-acc); color: #1b0c00; border-color: var(--dp-acc); }
.dp .dp-tabs { display: flex; gap: 2px; padding: 6px 8px 0; border-bottom: 1px solid var(--dp-line); overflow-x: auto; }
.dp .dp-tabs button { border-radius: 6px 6px 0 0; border-bottom: 0; background: none; color: var(--dp-ink2); }
.dp .dp-tabs button[aria-selected="true"] { background: var(--dp-field); color: var(--dp-ink); }
.dp .dp-body { flex: 1; overflow-y: auto; padding: 8px 10px 12px; overscroll-behavior: contain; }
.dp .dp-foot { display: flex; flex-direction: column; gap: 6px; padding: 7px 10px; border-top: 1px solid var(--dp-line); }
.dp .dp-foot:empty { display: none; }
.dp .dp-foot .dp-btns { margin: 0; }
.dp .dp-foot textarea, .dp .dp-foot input[type=text] { width: 100%; box-sizing: border-box; font: inherit; color: inherit; background: var(--dp-field);
  border: 1px solid var(--dp-line); border-radius: 5px; padding: 4px 6px; }
.dp .dp-foot textarea { height: 120px; resize: vertical; }
.dp .dp-saved { display: grid; grid-template-columns: 1fr auto auto; gap: 4px; }
.dp .dp-msg { color: var(--dp-acc); min-height: 1em; }
.dp .dp-msg:empty { display: none; }
.dp h4 { margin: 12px 0 4px; font-size: 11px; color: var(--dp-ink2); text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
.dp details { border-top: 1px solid var(--dp-line); padding: 2px 0 6px; }
.dp summary { cursor: pointer; padding: 5px 0; color: var(--dp-ink2); text-transform: uppercase; letter-spacing: .08em; font-size: 11px; }
.dp summary:hover { color: var(--dp-ink); }
.dp .dp-row { display: grid; grid-template-columns: 96px 1fr 58px; align-items: center; gap: 6px; margin: 3px 0; }
.dp .dp-row > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dp-ink2); }
.dp .dp-row.dp-wide { grid-template-columns: 96px 1fr; }
.dp input[type=range] { width: 100%; accent-color: var(--dp-acc); margin: 0; }
.dp input[type=number], .dp select { width: 100%; box-sizing: border-box; font: inherit; color: inherit; background: var(--dp-field);
  border: 1px solid var(--dp-line); border-radius: 5px; padding: 2px 4px; }
.dp select option { background: #222; }
.dp input[type=color] { width: 100%; height: 22px; padding: 0; border: 1px solid var(--dp-line); border-radius: 5px; background: none; }
.dp input[type=checkbox] { accent-color: var(--dp-acc); justify-self: start; margin: 0; }
.dp .dp-btns { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0 8px; }
.dp .dp-out { color: var(--dp-ink); white-space: pre-wrap; word-break: break-all; }
.dp .dp-note { color: var(--dp-ink2); margin: 4px 0; }
`;

// opts: { title = 'Developer', hotkey = '`', storageKey = 'devpanel', parent = document.body }
export function createDevPanel(opts = {}) {
  const { title = 'Developer', hotkey = '`', storageKey = 'devpanel', parent = document.body } = opts;
  if (!document.getElementById('dp-style')) document.head.append(Object.assign(document.createElement('style'), { id: 'dp-style', textContent: CSS }));
  const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
  const save = () => { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {} };
  const state = { open: saved.open ?? true, tab: saved.tab || null };

  const handle = h('button', { className: 'dp-handle', type: 'button', textContent: 'DEV', title: `Developer panel (${hotkey})` });
  const tabsEl = h('div', { className: 'dp-tabs', role: 'tablist' });
  const body = h('div', { className: 'dp-body' }), foot = h('div', { className: 'dp-foot' });
  const close = h('button', { type: 'button', textContent: '×', title: `Hide (${hotkey})` });
  const el = h('aside', { className: 'dp', ariaLabel: title }, h('header', {}, h('b', { textContent: title }), close), tabsEl, body, foot);
  parent.append(handle, el);
  // keys typed in the panel stay in the panel (the page's own shortcuts would act on them)
  el.addEventListener('keydown', e => { if (e.key !== hotkey) e.stopPropagation(); });

  const tabs = [];
  let syncs = [], live = [];

  function addTab(tab) {
    tabs.push(tab);
    const b = h('button', { type: 'button', role: 'tab', textContent: tab.label });
    b.onclick = () => showTab(tab.id);
    tab.button = b; tabsEl.append(b);
    if (tabs.length === 1 || tab.id === saved.tab) showTab(tab.id);   // the first tab, until the remembered one is added
    return api;
  }

  function showTab(id) {
    const tab = tabs.find(t => t.id === id) || tabs[0]; if (!tab) return;
    state.tab = tab.id; save();
    tabs.forEach(t => t.button.setAttribute('aria-selected', t === tab));
    syncs = []; live = [];
    body.replaceChildren(...build(typeof tab.controls === 'function' ? tab.controls() : tab.controls));
    foot.replaceChildren(...io(tab));
  }

  // ---- settings in and out: clipboard, files, sets saved in this browser
  function io(tab) {
    if (!tab.export && !tab.actions) return [];
    const btn = (label, tip, run) => { const b = h('button', { type: 'button', textContent: label, title: tip }); b.onclick = run; return b; };
    const row = h('div', { className: 'dp-btns' }), form = h('div', { hidden: true }), msg = h('div', { className: 'dp-msg' });
    let timer = 0;
    const say = t => { msg.textContent = t; clearTimeout(timer); timer = setTimeout(() => { msg.textContent = ''; }, 2500); };
    const json = () => JSON.stringify(tab.export(), null, 2);
    const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ');
    const key = `${storageKey}.saved.${tab.id}`;
    const saved = () => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; } };
    const store = o => { try { localStorage.setItem(key, JSON.stringify(o)); } catch { say('Could not save in this browser'); } };
    const load = (data, what) => {
      try { tab.import(typeof data === 'string' ? JSON.parse(data) : data); refresh(); say(`Loaded ${what}`); return true; }
      catch (e) { say(`Could not load: ${e.message}`); return false; }
    };
    // a small form under the buttons: a text field, OK, Cancel
    function ask(field, ok, label) {
      form.replaceChildren(field, h('div', { className: 'dp-btns' }, btn(label, '', () => { if (ok(field.value) !== false) form.hidden = true; }), btn('Cancel', '', () => { form.hidden = true; })));
      form.hidden = false; field.focus();
    }
    if (tab.export) {
      row.append(btn('Copy', 'Copy these settings as JSON (also printed to the console)', async () => {
        const t = json(); console.log(`[${title} · ${tab.label}]\n${t}`);
        try { await navigator.clipboard.writeText(t); say('Copied to the clipboard'); } catch { say('Printed to the console (no clipboard here)'); }
      }));
      row.append(btn('Download', 'Save these settings as a .json file', () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([json()], { type: 'application/json' })), download: `${tab.id} ${stamp().replace(':', '')}.json` });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }));
    }
    let list = null;
    if (tab.export && tab.import) {
      row.append(btn('Paste', 'Load settings from JSON you paste in', () =>
        ask(h('textarea', { placeholder: 'Paste the JSON here' }), v => load(v, 'from the text'), 'Load')));
      const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
      file.onchange = async () => { const f = file.files[0]; if (f) load(await f.text(), f.name); file.value = ''; };
      row.append(btn('Open', 'Load settings from a .json file', () => file.click()), file);
      row.append(btn('Save', 'Keep these settings in this browser under a name', () =>
        ask(h('input', { type: 'text', value: stamp() }), name => {
          name = name.trim(); if (!name) return false;
          store({ ...saved(), [name]: tab.export() }); fill(name); say(`Saved "${name}"`);
        }, 'Save')));
      // the sets saved so far: pick one, Load or Delete
      const pick = h('select');
      list = h('div', { className: 'dp-saved' }, pick,
        btn('Load', 'Load the picked set', () => { const o = saved()[pick.value]; if (o) load(o, `"${pick.value}"`); }),
        btn('Delete', 'Forget the picked set', () => { const o = saved(); delete o[pick.value]; store(o); say(`Deleted "${pick.value}"`); fill(); }));
      function fill(sel) {
        const names = Object.keys(saved());
        pick.replaceChildren(...names.map(n => h('option', { value: n, textContent: n })));
        if (sel) pick.value = sel;
        list.hidden = !names.length;
      }
      fill();
    }
    for (const a of tab.actions || []) row.append(btn(a.label, a.title || '', () => { a.run(); refresh(); }));
    return [row, form, ...(list ? [list] : []), msg];
  }

  const fmt = (v, step) => { const d = Math.max(0, -Math.floor(Math.log10(step || 1))); return (+v).toFixed(Math.min(d, 4)); };
  function build(controls) {
    const out = [];
    for (const c of controls || []) {
      if (c.type === 'heading') out.push(h('h4', { textContent: c.label }));
      else if (c.type === 'note') out.push(h('div', { className: 'dp-note', textContent: c.text }));
      else if (c.type === 'group') { const d = h('details', { open: c.open !== false }, h('summary', { textContent: c.label })); d.append(...build(c.controls)); out.push(d); }
      else if (c.type === 'slider') {
        const step = c.step ?? .01, r = h('input', { type: 'range', min: c.min, max: c.max, step }), n = h('input', { type: 'number', step });
        const sync = () => { const v = c.get(); r.value = v; n.value = fmt(v, step); };
        r.oninput = () => { c.set(+r.value); n.value = fmt(r.value, step); };
        n.onchange = () => { c.set(+n.value); r.value = n.value; };
        r.ondblclick = () => { if (c.reset !== undefined) { c.set(c.reset); sync(); } };
        sync(); syncs.push(sync);
        out.push(h('label', { className: 'dp-row', title: c.title || (c.reset !== undefined ? 'Double-click the slider to reset' : '') }, h('span', { textContent: c.label }), r, n));
      } else if (c.type === 'color') {
        const i = h('input', { type: 'color' }), sync = () => { i.value = c.get(); };
        i.oninput = () => c.set(i.value); sync(); syncs.push(sync);
        out.push(h('label', { className: 'dp-row dp-wide', title: c.title || '' }, h('span', { textContent: c.label }), i));
      } else if (c.type === 'toggle') {
        const i = h('input', { type: 'checkbox' }), sync = () => { i.checked = !!c.get(); };
        i.onchange = () => c.set(i.checked); sync(); syncs.push(sync);
        out.push(h('label', { className: 'dp-row dp-wide', title: c.title || '' }, h('span', { textContent: c.label }), i));
      } else if (c.type === 'select') {
        const s = h('select', {}, ...c.options.map(([v, l]) => h('option', { value: v, textContent: l ?? v })));
        const sync = () => { s.value = c.get(); };
        s.onchange = () => { c.set(s.value); refresh(); }; sync(); syncs.push(sync);
        out.push(h('label', { className: 'dp-row dp-wide' }, h('span', { textContent: c.label }), s));
      } else if (c.type === 'buttons') {
        if (c.label) out.push(h('h4', { textContent: c.label }));
        const row = h('div', { className: 'dp-btns' });
        for (const it of c.items) {
          const b = h('button', { type: 'button', textContent: it.label, title: it.title || '' });
          b.onclick = () => { it.run(); refresh(); };
          if (it.active) { const sync = () => b.setAttribute('aria-pressed', !!it.active()); sync(); syncs.push(sync); }
          row.append(b);
        }
        out.push(row);
      } else if (c.type === 'readout') {
        const o = h('span', { className: 'dp-out' }), up = () => { o.textContent = c.get(); };
        up(); live.push(up);
        out.push(h('div', { className: 'dp-row dp-wide' }, h('span', { textContent: c.label }), o));
      }
    }
    return out;
  }

  function refresh() { syncs.forEach(f => f()); live.forEach(f => f()); }
  setInterval(() => { if (state.open) live.forEach(f => f()); }, 500);

  function setOpen(on) { state.open = on; el.hidden = !on; handle.hidden = on; save(); if (on) refresh(); }
  handle.onclick = () => setOpen(true);
  close.onclick = () => setOpen(false);
  addEventListener('keydown', e => {
    if (e.key !== hotkey || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input[type=text], input[type=number], textarea, [contenteditable]')) return;
    e.preventDefault(); setOpen(el.hidden);
  });
  setOpen(state.open);

  const api = { el, addTab, showTab, refresh, show: () => setOpen(true), hide: () => setOpen(false), toggle: () => setOpen(el.hidden) };
  return api;
}
