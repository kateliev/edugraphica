/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Human anatomy — the single page: explore the body diagram, or take the quiz.
//   Explore: point at a dot → name and description in English and Bulgarian.
//   Quiz:    a Bulgarian word and its dot on the body → type the English word; score counted.
// Levels: 1 easy, 2 medium, 3 hard (bones, muscles, organs); each level has its own words.
// Interface words: i18n/<lang>/anatomy.json; part names and texts: i18n/{en,bg}/parts.json (both shown).
import { mountSiteNav } from '../assets/js/core/sitenav.js';
import { loadStrings, loadRaw, t } from '../assets/js/core/i18n.js';
import { PARTS, VIEWS, LAYERS, layerOf, levelLayer, drawView } from './body.js';

const SITE = 'anatomy';
const QUIZ_LEN = 10;
const BEST_KEY = 'eg.anatomy.best.';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = id => document.getElementById(id);

export async function startAnatomy() {
  const { S, W, lang } = await mountSiteNav({ site: SITE, current: 'body' });
  document.documentElement.lang = lang;
  const [A, EN, BG] = await Promise.all([loadStrings('anatomy', lang, SITE), loadRaw('parts', 'en', SITE), loadRaw('parts', 'bg', SITE)]);
  document.title = [A.pageTitle, W.name, t(S, 'site.name')].filter(Boolean).join(' · ');
  const en = id => EN.parts?.[id] || { name: id, text: '' };
  const bg = id => BG.parts?.[id] || en(id);
  const canSpeak = 'speechSynthesis' in window;

  // ?view=back&layer=muscles&level=3&part=femur opens the page there (links from lessons, testing)
  const q0 = new URLSearchParams(location.search);
  const st = { view: VIEWS.includes(q0.get('view')) ? q0.get('view') : 'front', level: [1, 2, 3].includes(+q0.get('level')) ? +q0.get('level') : 1,
    mode: 'explore', sel: PARTS.some(p => p.id === q0.get('part')) ? q0.get('part') : null, hover: null, quiz: null };
  st.layer = LAYERS.includes(q0.get('layer')) ? q0.get('layer') : levelLayer(st.level);
  const levelParts = () => PARTS.filter(p => p.level === st.level);
  const byId = id => PARTS.find(p => p.id === id);
  const seg = (key, items, cur, label) => `<div class="seg" role="group" aria-label="${esc(label)}" data-seg="${key}">${
    items.map(([v, txt]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${esc(txt)}</button>`).join('')}</div>`;

  $('app').innerHTML = `
    <header class="ana-head panel"><span class="chip">${esc(W.tagline)}</span><h1>${esc(A.title)}</h1><p class="lead">${esc(A.lead)}</p></header>
    <div class="ana-cols">
      <section class="ana-figure panel">
        <div class="ana-segs"><div id="viewSeg"></div><div id="layerSeg"></div></div>
        <svg id="body" viewBox="0 0 200 440" role="group" aria-label="${esc(A.diagramAria)}">
          <g id="fig"></g><g id="pts"></g><g id="tag" aria-hidden="true"></g>
        </svg>
      </section>
      <div class="ana-side">
        <section class="ana-ctl panel">
          <div id="modeSeg"></div>
          <div id="levelSeg"></div>
          <p class="note" id="levelNote"></p>
        </section>
        <section class="ana-card panel" id="card" aria-live="polite"></section>
        <section class="ana-list panel" id="list"></section>
      </div>
    </div>`;

  // ── drawing ──
  function drawSegs() {
    $('viewSeg').innerHTML = seg('view', VIEWS.map(v => [v, A.views[v]]), st.view, A.viewsAria);
    $('layerSeg').innerHTML = seg('layer', LAYERS.map(v => [v, A.layers[v]]), st.layer, A.layersAria);
    $('modeSeg').innerHTML = seg('mode', [['explore', A.modes.explore], ['quiz', A.modes.quiz]], st.mode, A.modeAria);
    $('levelSeg').innerHTML = seg('level', [1, 2, 3].map(l => [l, A.levels[l]]), st.level, A.levelAria);
    $('levelNote').textContent = A.levelNotes[st.level] + (st.mode === 'quiz' && st.quiz?.items ? ` · ${A.levelChange}` : '');
  }
  function drawFigure() {
    $('fig').innerHTML = drawView(st.view, st.layer);
    const target = st.mode === 'quiz' ? st.quiz?.items?.[st.quiz.i] : null;
    const shown = st.mode === 'quiz' ? (target ? [byId(target)] : []) : levelParts();
    $('pts').innerHTML = shown.filter(p => p.at[st.view]).map(p => {
      const [x, y] = p.at[st.view];
      const label = st.mode === 'quiz' ? '' : `${en(p.id).name} · ${bg(p.id).name}`;
      const cls = ['pt', p.id === st.sel ? 'sel' : '', p.id === target ? 'target' : ''].join(' ');
      return `<g class="${cls}" data-id="${p.id}" transform="translate(${x} ${y})" ${label ? `tabindex="0" role="button" aria-label="${esc(label)}"` : ''}>
        ${p.id === target ? '<circle class="ring" r="9"/>' : ''}<circle class="hit" r="9"/><circle class="mk" r="4.2"/></g>`;
    }).join('');
    drawTag();
  }
  // name label beside the active dot (explore only)
  function drawTag() {
    const id = st.mode === 'explore' ? (st.hover || st.sel) : null;
    const p = id && byId(id), at = p?.at[st.view];
    if (!at) { $('tag').innerHTML = ''; return; }
    const [x, y] = at, right = x < 150;
    const tx = right ? x + 9 : x - 9, anchor = right ? 'start' : 'end';
    $('tag').innerHTML = `<text x="${tx}" y="${y - 1}" text-anchor="${anchor}" class="tag-en">${esc(en(id).name)}</text>`
      + `<text x="${tx}" y="${y + 8}" text-anchor="${anchor}" class="tag-bg" lang="bg">${esc(bg(id).name)}</text>`;
  }
  function drawList() {
    const box = $('list');
    box.hidden = st.mode !== 'explore';
    if (box.hidden) return;
    box.innerHTML = `<h2 class="eyebrow-label">${esc(A.list)}</h2><div class="ana-chips">${levelParts().map(p =>
      `<button type="button" class="ana-chip" data-id="${p.id}" aria-pressed="${p.id === st.sel}"><b>${esc(en(p.id).name)}</b><span lang="bg">${esc(bg(p.id).name)}</span></button>`).join('')}</div>`;
  }
  const listenBtn = id => canSpeak ? `<button type="button" class="btn ana-say" data-say="${esc(en(id).name)}" title="${esc(A.listen)}">🔊 ${esc(A.listen)}</button>` : '';
  const partBlock = id => `
    <div class="ana-names"><h2 lang="en">${esc(en(id).name)}</h2>${listenBtn(id)}</div>
    <p class="ana-bgname" lang="bg">${esc(bg(id).name)}</p>
    <div class="ana-texts"><p lang="en"><span class="chip">EN</span> ${esc(en(id).text)}</p><p lang="bg"><span class="chip">BG</span> ${esc(bg(id).text)}</p></div>`;

  function drawCard() {
    const card = $('card');
    if (st.mode === 'explore') {
      const id = st.hover || st.sel;
      if (!id) { card.innerHTML = `<p class="ana-hint">${esc(A.pick)}</p>`; return; }
      const other = VIEWS.filter(v => v !== st.view && byId(id).at[v]).map(v => A.views[v].toLowerCase());
      card.innerHTML = partBlock(id) + (other.length && !byId(id).at[st.view] ? `<p class="note">${esc(t(A, 'pickMore', { views: other.join(', ') }))}</p>` : '');
      return;
    }
    const q = st.quiz, best = loadBest(st.level);
    if (!q?.items) {
      card.innerHTML = `<p>${esc(A.quizIntro)}</p><p class="note">${esc(t(A, 'quizSize', { n: Math.min(QUIZ_LEN, levelParts().length) }))}</p>
        ${best != null ? `<p class="note">${esc(t(A, 'best', { b: `${best} / ${QUIZ_LEN}` }))}</p>` : ''}
        <button type="button" class="btn primary" data-act="start">${esc(A.start)}</button>`;
      return;
    }
    if (q.i >= q.items.length) {
      card.innerHTML = `<div class="ana-final">${fmt(q.score)} / ${q.items.length}</div>
        <p>${esc(t(A, 'final', { s: fmt(q.score), total: q.items.length }))}</p>
        ${best != null ? `<p class="note">${esc(t(A, 'best', { b: `${fmt(best)} / ${QUIZ_LEN}` }))}</p>` : ''}
        <div class="row"><button type="button" class="btn primary" data-act="start">${esc(A.again)}</button><button type="button" class="btn" data-act="explore">${esc(A.back)}</button></div>`;
      card.querySelector('[data-act="start"]').focus();
      return;
    }
    const id = q.items[q.i], r = q.result;
    const fb = !r ? '' : r.kind === 'ok' ? `<p class="ana-fb ok">${esc(A.correct)}</p>`
      : r.kind === 'almost' ? `<p class="ana-fb warn">${esc(t(A, 'almost', { a: en(id).name }))}</p>`
      : `<p class="ana-fb bad">${esc(t(A, 'wrong', { a: en(id).name }))}</p>`;
    card.innerHTML = `
      <div class="ana-qhead"><span class="eyebrow-label">${esc(t(A, 'question', { n: q.i + 1, total: q.items.length }))}</span>
        <span class="ana-score">${esc(A.score)}: <b>${fmt(q.score)}</b></span></div>
      <div class="ana-progress"><i style="width:${(q.i / q.items.length) * 100}%"></i></div>
      <p class="ana-word" lang="bg">${esc(bg(id).name)}</p>
      <form class="ana-form" autocomplete="off">
        <label class="note" for="answer">${esc(A.prompt)}</label>
        <div class="row"><input id="answer" lang="en" spellcheck="false" autocapitalize="off" placeholder="${esc(A.placeholder)}" ${r ? 'readonly' : ''} value="${esc(r?.typed ?? '')}">
          ${r ? `<button class="btn primary" data-act="next">${esc(A.next)}</button>`
              : `<button class="btn primary" data-act="check">${esc(A.check)}</button><button type="button" class="btn" data-act="skip">${esc(A.skip)}</button>`}</div>
      </form>
      ${fb}${r ? `<div class="ana-reveal">${partBlock(id)}</div>` : ''}`;
    card.querySelector(r ? '[data-act="next"]' : '#answer').focus({ preventScroll: true });
  }
  const fmt = n => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  function drawAll() { drawSegs(); drawFigure(); drawCard(); drawList(); }

  // ── quiz ──
  function startQuiz() {
    const pool = levelParts().map(p => p.id);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    st.quiz = { items: pool.slice(0, QUIZ_LEN), i: 0, score: 0, result: null };
    showTarget();
  }
  // switch to the layer and a view where the asked part is shown
  function showTarget() {
    const id = st.quiz.items[st.quiz.i];
    if (id) reveal(byId(id));
    drawAll();
  }
  function reveal(p) {
    st.layer = layerOf(p);
    if (!p.at[st.view]) st.view = VIEWS.find(v => p.at[v]);
  }
  function answer(typed) {
    const q = st.quiz, id = q.items[q.i];
    const kind = typed == null ? 'bad' : grade(typed, [en(id).name, ...(byId(id).answers || [])]);
    q.score += kind === 'ok' ? 1 : kind === 'almost' ? 0.5 : 0;
    q.result = { kind, typed: typed ?? '' };
    drawCard();
  }
  function next() {
    const q = st.quiz;
    q.i++; q.result = null;
    if (q.i >= q.items.length) saveBest(st.level, q.score);
    showTarget();
  }

  // ── events ──
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-seg] button');
    if (b) {
      const key = b.closest('[data-seg]').dataset.seg, v = b.dataset.v;
      if (key === 'view') st.view = v;
      if (key === 'layer') st.layer = v;
      if (key === 'level') { st.level = Number(v); st.layer = levelLayer(st.level); st.sel = null; st.quiz = null; }
      if (key === 'mode') { st.mode = v; st.quiz = null; st.hover = null; }
      drawAll();
      return;
    }
    const say = e.target.closest('[data-say]');
    if (say) { speak(say.dataset.say); return; }
    const chip = e.target.closest('.ana-chip');
    if (chip) { select(chip.dataset.id, true); return; }
    const pt = e.target.closest('#pts .pt[tabindex]');
    if (pt) { select(pt.dataset.id); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') startQuiz();
    if (act === 'skip') answer(null);
    if (act === 'explore') { st.mode = 'explore'; st.quiz = null; drawAll(); }
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    const q = st.quiz;
    if (!q) return;
    if (q.result) next();
    else { const v = $('answer').value.trim(); if (v) answer(v); }
  });
  const pts = $('pts');
  pts.addEventListener('pointerover', e => { const g = e.target.closest('.pt[tabindex]'); if (g && st.hover !== g.dataset.id) { st.hover = g.dataset.id; drawTag(); drawCard(); } });
  pts.addEventListener('pointerout', e => { if (!e.relatedTarget?.closest?.('#pts .pt')) { st.hover = null; drawTag(); drawCard(); } });
  pts.addEventListener('keydown', e => {
    const g = e.target.closest('.pt[tabindex]');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.id); }
  });
  function select(id, fromList) {
    st.sel = id; st.hover = null;
    if (fromList) reveal(byId(id));
    drawAll();
    if (fromList) document.querySelector(`#pts .pt[data-id="${id}"]`)?.focus({ preventScroll: true });
    else document.querySelector(`#pts .pt[data-id="${id}"]`)?.focus();
  }
  function speak(text) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB'; u.rate = 0.9;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  drawAll();
  window.edugraphica = { st, drawAll };   // debug handle
}

// ── answer checking ──
// Lower case, no articles, apostrophes or punctuation; hyphens count as spaces.
export const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’'`]/g, '').replace(/[-_]/g, ' ').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim()
  .replace(/^(the|a|an) /, '');
// 'ok' exact, 'almost' one letter off (words of 4+ letters), else 'bad'.
export function grade(typed, answers) {
  const a = norm(typed), list = answers.map(norm);
  if (list.includes(a) || list.includes(a.replace(/ /g, ''))) return 'ok';
  return list.some(w => w.length >= 4 && dist(a, w) <= 1) ? 'almost' : 'bad';
}
function dist(a, b) {   // Levenshtein distance
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

function loadBest(level) { try { const v = localStorage.getItem(BEST_KEY + level); return v == null ? null : Number(v); } catch { return null; } }
function saveBest(level, score) {
  const b = loadBest(level);
  if (b == null || score > b) try { localStorage.setItem(BEST_KEY + level, String(score)); } catch { /* storage blocked */ }
}
