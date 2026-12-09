/*! edugraphica.org — BEL game · owner review tool · PolyForm Noncommercial 1.0.0 */
import { h, icon, clear } from '../js/ui/dom.js';
import { withStress } from '../js/core/bg.js';

const S = { kind: 'words', only: 'unverified', doubt: false, offset: 0, n: 20 };
const $ = (id) => document.getElementById(id);

for (const id of ['kind', 'only']) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    [...$(id).children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    S[id] = b.dataset.v; S.offset = 0; load();
  });
}
$('doubt').onchange = (e) => { S.doubt = e.target.checked; S.offset = 0; load(); };
$('prev').onclick = () => { S.offset = Math.max(0, S.offset - S.n); load(); };
$('next').onclick = () => { S.offset += S.n; load(); };

function summary(e) {
  if (S.kind === 'sentences') return [e.text, `${e.type}${e.imper_kind ? ' · ' + e.imper_kind : ''}${e.meaning ? ' · ' + e.meaning : ''}`];
  const forms = [];
  if (e.noun) forms.push(e.noun.plural && `мн. ${withStress(e.noun.plural.w, e.noun.plural.s)}`, e.noun.diminutive && `ум. ${withStress(e.noun.diminutive.w, e.noun.diminutive.s)}`, e.noun.gender && `род ${e.noun.gender}`);
  if (e.adjective) forms.push(['f', 'n', 'pl'].map((k) => withStress(e.adjective[k].w, e.adjective[k].s)).join(', '));
  if (e.verb) forms.push(e.verb.present.map((f) => withStress(f.w, f.s)).join(', '));
  for (const c of e.check_forms || []) forms.push(`проверка: ${c.form} [${c.letter}] ← ${c.check ? withStress(c.check.w, c.check.s) : c.rule}`);
  return [`${withStress(e.word, e.stress)}  ${e.emoji || ''}`, `${e.pos} · ${e.syllables.join('-')} · ${forms.filter(Boolean).join(' · ')}`];
}

async function save(row, card, yamlText) {
  const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: S.kind, key: row.key, yaml: yamlText }) });
  const res = await r.json();
  const err = card.querySelector('.err');
  if (!r.ok) { err.textContent = res.error; return; }
  card.classList.add('done');
  err.textContent = '';
  stat();
}

async function stat() {
  const r = await (await fetch(`/api/list?kind=${S.kind}&only=all&n=0`)).json();
  $('stat').textContent = `проверени ${r.verified} от ${r.all}`;
}

async function load() {
  const q = new URLSearchParams({ kind: S.kind, only: S.only, offset: S.offset, n: S.n, ...(S.doubt ? { doubt: 1 } : {}) });
  const r = await (await fetch(`/api/list?${q}`)).json();
  const rows = $('rows');
  clear(rows);
  for (const row of r.rows) {
    const [title, meta] = summary(row.entry);
    const ta = h('textarea', { spellcheck: false, hidden: true }, row.yaml);
    const card = h('section', { class: `md-card outlined entry${row.entry.verified ? ' done' : ''}` },
      h('div', { class: 'head' }, h('span', { class: 'word', lang: 'bg' }, title),
        row.entry.doubt ? h('span', { class: 'md-chip assist doubt' }, icon('help'), `съмнение: ${row.entry.doubt.join(', ')}`) : null),
      h('div', { class: 'meta', lang: 'bg' }, meta), ta, h('div', { class: 'err', role: 'alert' }),
      h('div', { class: 'row' },
        h('button', { class: 'md-btn filled', onclick: () => save(row, card, ta.hidden ? null : ta.value) }, icon('check'), 'Одобри'),
        h('button', { class: 'md-btn outlined', onclick: () => { ta.hidden = !ta.hidden; } }, icon('edit'), 'Поправи')));
    rows.append(card);
  }
  $('page').textContent = r.total ? `${S.offset + 1}–${Math.min(S.offset + S.n, r.total)} от ${r.total}` : 'Няма записи';
  $('prev').disabled = S.offset === 0;
  $('next').disabled = S.offset + S.n >= r.total;
  stat();
}
load();
