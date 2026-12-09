/*! edugraphica.org — BEL game · tiny DOM helpers · PolyForm Noncommercial 1.0.0 */

/** h('button', {class: 'x', onclick}, 'text', child) — text children are always text nodes. */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}

function add(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

export const icon = (name, filled = false) => h('span', { class: `md-icon${filled ? ' filled' : ''}`, 'aria-hidden': 'true' }, name);

/** Text with "_" shown as a gap box and one substring underlined. */
export function rich(text, { highlight, fill } = {}) {
  const out = [];
  const parts = String(text).split('_');
  parts.forEach((p, i) => {
    if (i) out.push(h('span', { class: `gap${fill ? ' filled' : ''}` }, fill || ' '));
    if (highlight && p.includes(highlight)) {
      const j = p.indexOf(highlight);
      out.push(p.slice(0, j), h('span', { class: 'hl' }, highlight), p.slice(j + highlight.length));
    } else out.push(p);
  });
  return out;
}

/** append() that skips null/false (the native one writes "null"). */
export function put(el, ...kids) { add(el, kids); return el; }

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

export function snackbar(text, ms = 2600) {
  const s = h('div', { class: 'md-snackbar', role: 'status' }, text);
  document.body.append(s);
  setTimeout(() => s.remove(), ms);
}
