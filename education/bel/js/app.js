/*! edugraphica.org — BEL game · app shell: profiles, home, player, skills, parent view · PolyForm Noncommercial 1.0.0 */
import { loadData } from './core/data.js';
import { makeSkills, unlockedSkills } from './core/skills.js';
import { makeRng } from './core/rng.js';
import { composeSession } from './core/session.js';
import { newProgress, recordSession, decay, loadAll, saveAll, exportJson, importJson, streakWeeks, dayKey, MASTERED } from './core/progress.js';
import { wordOfDay, scoreGuess, groupsOfDay } from './core/daily.js';
import { gamesFor, GAMES } from './games/index.js';
import { renderItem } from './ui/items.js';
import { h, icon, clear, put, snackbar } from './ui/dom.js';

const AVATARS = ['🦊', '🐻', '🐰', '🦉', '🐢', '🐬', '🦄', '🐝', '🦁', '🐧', '🐸', '🐼'];
const root = document.getElementById('app');
let DATA, SK, UI, ALL;

const t = (key, vars = {}) => {
  let s = UI[key] ?? key;
  if (Array.isArray(s)) s = s[Math.floor(Math.random() * s.length)];
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
};
const now = () => Date.now();
const today = () => dayKey(now());
const save = () => saveAll(ALL);
const current = () => ALL.profiles.find((p) => p.id === ALL.current);

function applyTheme() {
  const th = localStorage.getItem('eg.bel.theme') || 'auto';
  if (th === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = th;
}

// --- routing ------------------------------------------------------------------------------------
const ROUTES = { profiles: viewProfiles, home: viewHome, skills: viewSkills, parent: viewParent, play: viewPlay, word: viewWord, groups: viewGroups };
function go(route, arg) { location.hash = arg ? `#/${route}/${arg}` : `#/${route}`; }
function route() {
  const [, name = '', arg] = location.hash.split('/');
  if (!current() && name !== 'profiles') return go('profiles');
  (ROUTES[name] || viewHome)(arg);
  window.scrollTo(0, 0);
}

function shell(active, ...content) {
  clear(root);
  root.className = 'app has-nav';
  const nav = h('nav', { class: 'md-nav-bar', 'aria-label': 'Главно меню' },
    [['home', 'home', t('nav.home')], ['skills', 'route', t('nav.skills')], ['parent', 'family_restroom', t('nav.parent')]].map(([r, ic, label]) =>
      h('button', { class: 'md-nav-item', 'aria-current': active === r ? 'page' : null, onclick: () => go(r) },
        h('span', { class: 'pill' }, icon(ic)), label)));
  root.append(...content, nav);
}

function topBar(title, { back, actions = [] } = {}) {
  const bar = h('header', { class: 'md-top-bar' },
    back ? h('button', { class: 'md-icon-btn md-state', 'aria-label': t('back'), onclick: back }, icon('arrow_back')) : null,
    h('h1', { class: 'title' }, title), ...actions);
  window.onscroll = () => bar.classList.toggle('scrolled', window.scrollY > 4);
  return bar;
}

const draftChip = () => (DATA.lex.draft ? h('span', { class: 'md-chip assist draft-chip', title: t('draft.tip') }, icon('construction'), h('span', { class: 'chip-label' }, t('draft'))) : null);

// --- profiles ----------------------------------------------------------------------------------
function viewProfiles() {
  clear(root);
  root.className = 'app';
  const list = h('div', { class: 'stack' });
  for (const p of ALL.profiles) {
    list.append(h('button', { class: 'md-card outlined md-state profile-card', onclick: () => { ALL.current = p.id; save(); go('home'); } },
      h('span', { class: 'avatar large' }, p.avatar), h('span', {}, h('span', { class: 'md-title-large' }, p.name), h('br'),
        h('span', { class: 'md-body-medium muted' }, t('profiles.grade', { g: p.grade })))));
  }
  if (!ALL.profiles.length) list.append(h('p', { class: 'muted' }, t('profiles.empty')));
  root.append(topBar(t('app.title'), { actions: [draftChip()] }),
    h('main', { class: 'screen' }, h('h1', {}, t('profiles.title')), list,
      h('div', { class: 'row', style: { marginTop: '24px' } }, h('button', { class: 'md-btn filled large', onclick: () => editProfile() }, icon('person_add'), t('profiles.add')))));
}

function editProfile(p) {
  const isNew = !p;
  p = p || { id: `p${Date.now().toString(36)}`, name: '', grade: 2, avatar: AVATARS[0], reachedOrder: 0, progress: newProgress(), daily: {}, weekly: [] };
  const dlg = h('dialog', { class: 'md-dialog' });
  const name = h('input', { value: p.name, maxlength: 20, required: true, autocomplete: 'off', id: 'pname' });
  let grade = p.grade, avatar = p.avatar;
  const gradeSeg = h('div', { class: 'md-segmented', role: 'group' });
  const reached = h('select', { id: 'preached' });
  const fillReached = () => {
    clear(reached);
    reached.append(h('option', { value: 0 }, t('profile.reached.start')));
    for (const s of SK.list.filter((x) => x.grade === grade && !x.blocked)) reached.append(h('option', { value: s.order, selected: s.order === p.reachedOrder && grade === p.grade }, s.title_bg));
  };
  [1, 2, 3].forEach((g) => gradeSeg.append(h('button', { type: 'button', 'aria-pressed': String(g === grade), onclick: (e) => {
    grade = g; [...gradeSeg.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fillReached();
  } }, `${g}`)));
  const av = h('div', { class: 'avatar-pick' }, AVATARS.map((a) => h('button', { type: 'button', 'aria-pressed': String(a === avatar), onclick: (e) => {
    avatar = a; [...av.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, a)));
  fillReached();
  dlg.append(h('h2', {}, isNew ? t('profile.new') : t('profile.edit')),
    h('div', { class: 'stack' },
      h('div', { class: 'md-field' }, h('label', { for: 'pname' }, t('profile.name')), name),
      h('div', { class: 'md-field' }, h('label', {}, t('profile.grade')), gradeSeg),
      h('div', { class: 'md-field' }, h('label', { for: 'preached' }, t('profile.reached')), reached),
      h('div', { class: 'md-field' }, h('label', {}, t('profile.avatar')), av)),
    h('div', { class: 'actions' },
      !isNew ? h('button', { class: 'md-btn text', onclick: () => {
        if (!confirm(t('profile.delete.confirm', { name: p.name }))) return;
        ALL.profiles = ALL.profiles.filter((x) => x.id !== p.id);
        if (ALL.current === p.id) ALL.current = ALL.profiles[0]?.id || null;
        save(); dlg.close(); go('profiles');
      } }, t('profile.delete')) : null,
      h('span', { class: 'spacer' }),
      h('button', { class: 'md-btn text', onclick: () => dlg.close() }, t('cancel')),
      h('button', { class: 'md-btn filled', onclick: () => {
        if (!name.value.trim()) { name.focus(); return; }
        Object.assign(p, { name: name.value.trim(), grade, avatar, reachedOrder: Number(reached.value) });
        if (isNew) ALL.profiles.push(p);
        ALL.current = p.id; save(); dlg.close(); go('home'); route();
      } }, t('save'))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// --- home ---------------------------------------------------------------------------------------
function viewHome() {
  const p = current();
  const dToday = p.daily[today()] || {};
  const weeks = streakWeeks(p.progress, now());
  const open = unlockedSkills(SK, p, p.progress);
  const playedToday = p.progress.sessions.some((s) => dayKey(s.at) === today() && s.kind === 'normal');
  const weeklyDone = (p.weekly || []).some((w) => now() - w.at < 6 * 86400000);
  const groupsOk = !!groupsOfDay(DATA.lex, SK, open, today(), p.grade);
  const tile = (ic, title, text, onclick, done) => h('button', { class: `md-card filled md-state tile${done ? ' done' : ''}`, onclick },
    icon(ic, true), h('h3', {}, title), h('p', {}, done ? t('home.done') : text));
  shell('home',
    topBar(t('home.hello', { name: p.name }), { actions: [
      draftChip(),
      h('span', { class: 'md-chip assist streak', title: t('home.streak', { n: weeks }) }, icon('local_fire_department', true), weeks ? String(weeks) : '0'),
      h('button', { class: 'md-icon-btn md-state', 'aria-label': t('profile.switch'), onclick: () => go('profiles') }, h('span', { class: 'avatar' }, p.avatar)),
    ] }),
    h('main', { class: 'screen' },
      h('section', { class: 'hero' },
        h('h2', {}, t('home.lesson')),
        h('p', {}, playedToday ? t('home.lesson.done') : t('home.lesson.text', { n: 11 })),
        h('button', { class: 'md-btn filled large', onclick: () => go('play', 'normal') }, icon('play_arrow', true), playedToday ? t('home.again') : t('home.start'))),
      h('h2', { class: 'section-title' }, t('home.extras')),
      h('div', { class: 'grid-2' },
        tile('grid_view', t('home.word'), t('home.word.text'), () => go('word'), !!dToday.word),
        groupsOk ? tile('workspaces', t('home.groups'), t('home.groups.text'), () => go('groups'), !!dToday.groups) : null,
        tile('emoji_events', t('home.weekly'), t('home.weekly.text'), () => go('play', 'weekly'), weeklyDone))));
}

// --- player -------------------------------------------------------------------------------------
function viewPlay(kind = 'normal', preset = null) {
  const p = current();
  const rng = makeRng(now() & 0xffffffff);
  decay(p.progress, now());
  const session = preset || composeSession({ skills: SK, lex: DATA.lex, progress: p.progress, profile: p, rng, now: now(), kind });
  const queue = session.items.slice();
  const total = queue.length;
  const results = [];
  const retried = new Set();
  let shown = 0;

  clear(root);
  root.className = 'app';
  const bar = h('span', { style: { width: '0%' } });
  const main = h('main', { class: 'player' });
  const card = h('div', { class: 'item' });
  main.append(h('header', { class: 'md-top-bar' },
    h('button', { class: 'md-icon-btn md-state', 'aria-label': t('player.quit'), onclick: () => { if (!results.length || confirm(t('player.quit.confirm'))) go('home'); } }, icon('close')),
    h('div', { class: 'md-linear-progress', role: 'progressbar' }, bar)), card);
  const sheet = h('section', { class: 'md-sheet', role: 'status', 'aria-live': 'polite' });
  root.append(main, sheet);

  const next = () => {
    sheet.classList.remove('open');
    if (!queue.length) return finish();
    const item = queue.shift();
    shown++;
    bar.style.width = `${Math.min(100, (shown / (total + retried.size)) * 100)}%`;
    renderItem(item, card, (r) => {
      if (!item.retry && !item.boss) results.push({ skill: item.skill, game: item.game, key: item.key, correct: r.correct });
      if (!r.correct && !item.retry && !item.boss && kind !== 'groups') {
        const again = { ...item, retry: true, gameTitle: `${item.gameTitle} · ${t('player.again')}` };
        if (again.options) { /* same item again; the renderer redraws the same options */ }
        const bossAt = queue.findIndex((q) => q.boss);
        bossAt >= 0 ? queue.splice(bossAt, 0, again) : queue.push(again);
        retried.add(item.key);
      }
      feedback(sheet, r, item, next);
    }, t);
  };

  function finish() {
    let changes = {};
    if (kind === 'normal' || kind === 'weekly') changes = recordSession(p.progress, results, now(), kind);
    if (kind === 'weekly') (p.weekly ||= []).push({ at: now(), n: results.length, right: results.filter((r) => r.correct).length });
    if (kind === 'groups') (p.daily[today()] ||= {}).groups = true;
    save();
    const right = results.filter((r) => r.correct).length;
    const stars = results.length ? Math.max(1, Math.round((right / results.length) * 3)) : 3;
    const ups = Object.entries(changes).filter(([, c]) => c.after > c.before);
    clear(card);
    put(card, h('h2', { class: 'md-headline-medium center' }, t('summary.title')),
      h('div', { class: 'stars', 'aria-label': `${stars}/3` }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      results.length ? h('p', { class: 'md-title-medium center' }, t('summary.right', { r: right, n: results.length })) : null,
      ups.length ? h('div', { class: 'md-card outlined' }, h('p', { class: 'md-title-small' }, t('summary.up')),
        h('ul', { class: 'md-list' }, ups.map(([id, c]) => h('li', { class: 'md-list-item' }, h('span', { class: 'text' }, SK.byId.get(id).title_bg), dots(c.after))))) : null,
      h('div', { class: 'check-row', style: { justifyContent: 'center' } }, h('button', { class: 'md-btn filled large', onclick: () => go('home') }, icon('home'), t('summary.home'))));
    bar.style.width = '100%';
  }
  if (!queue.length) return finish();
  next();
}

function feedback(sheet, r, item, onNext) {
  clear(sheet);
  sheet.className = `md-sheet ${r.correct ? 'ok' : 'bad'}`;
  const btn = h('button', { class: 'md-btn filled large', onclick: onNext }, t('next'));
  put(sheet, h('h3', {}, icon(r.correct ? 'check_circle' : 'cancel', true), r.correct ? t('fb.right') : t('fb.wrong')),
    !r.correct && r.answer ? h('p', { class: 'answer', lang: 'bg' }, `${t('fb.answer')} ${r.answer}`) : null,
    item.explain && (!r.correct || item.kind === 'steps') ? h('p', { lang: 'bg' }, item.explain) : null, btn);
  requestAnimationFrame(() => { sheet.classList.add('open'); btn.focus({ preventScroll: true }); });
}

const dots = (lvl) => h('span', { class: 'level-dots', 'aria-label': `${lvl}/5` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= lvl ? 'on' : '' })));

// --- daily word ---------------------------------------------------------------------------------
function viewWord() {
  const p = current();
  const open = unlockedSkills(SK, p, p.progress);
  const W = wordOfDay(DATA.lex, p.grade, today(), open);
  const n = W.word.length;
  const state = (p.daily[today()] ||= {});
  const guesses = state.guesses || [];
  let typing = '';
  const grid = h('div', { class: 'wordle', lang: 'bg' });
  const msg = h('p', { class: 'center md-body-large', role: 'status' });
  const kb = h('div', { class: 'keyboard', lang: 'bg' });
  const extra = h('div', { class: 'item' });
  const keyState = {};
  const draw = () => {
    clear(grid);
    for (let r = 0; r < 6; r++) {
      const g = guesses[r] || (r === guesses.length ? typing : '');
      const sc = guesses[r] ? scoreGuess(guesses[r], W.word) : [];
      grid.append(h('div', { class: 'wrow' }, [...Array(n)].map((_, i) => h('span', { class: `tile-l${g[i] ? ' full' : ''} ${sc[i] || ''}` }, g[i] || ''))));
    }
    for (const g of guesses) scoreGuess(g, W.word).forEach((s, i) => {
      const c = g[i], rank = { hit: 3, near: 2, miss: 1 };
      if (!keyState[c] || rank[s] > rank[keyState[c]]) keyState[c] = s;
    });
    kb.querySelectorAll('button[data-k]').forEach((b) => { b.className = keyState[b.dataset.k] || ''; });
  };
  const over = () => guesses.includes(W.word) || guesses.length >= 6;
  const end = () => {
    state.word = guesses.includes(W.word) ? 'won' : 'lost';
    save();
    msg.textContent = state.word === 'won' ? t('word.won') : t('word.lost', { w: W.word });
    if (W.emoji) msg.textContent += ` ${W.emoji}`;
    if (W.question) renderItem({ ...W.question, kind: 'choice', gameTitle: t('word.title'), icon: 'grid_view' }, extra, () => {}, t);
  };
  const press = (k) => {
    if (over()) return;
    if (k === 'enter') {
      if (typing.length !== n) return;
      if (!W.valid.has(typing)) { snackbar(t('word.notword')); return; }
      guesses.push(typing); state.guesses = guesses; typing = ''; save(); draw();
      if (over()) end();
      return;
    }
    if (k === 'del') typing = typing.slice(0, -1);
    else if (typing.length < n) typing += k;
    draw();
  };
  const rows = ['абвгдежзий', 'клмнопрсту', 'фхцчшщъьюя'];
  rows.forEach((r, i) => kb.append(h('div', { class: 'krow' },
    i === 2 ? h('button', { class: 'wide', onclick: () => press('enter'), 'aria-label': t('word.enter') }, icon('keyboard_return')) : null,
    [...r].map((c) => h('button', { 'data-k': c, onclick: () => press(c) }, c)),
    i === 2 ? h('button', { class: 'wide', onclick: () => press('del'), 'aria-label': t('word.del') }, icon('backspace')) : null)));
  document.onkeydown = (e) => {
    if (!location.hash.startsWith('#/word')) { document.onkeydown = null; return; }
    if (e.key === 'Enter') press('enter');
    else if (e.key === 'Backspace') press('del');
    else if (/^[а-яѝ]$/i.test(e.key)) press(e.key.toLowerCase());
  };
  shell('home', topBar(t('word.title'), { back: () => go('home') }),
    h('main', { class: 'screen' }, h('p', { class: 'center muted' }, t('word.hint', { n })), grid, msg, kb, extra));
  draw();
  if (over()) end();
}

function viewGroups() {
  const p = current();
  const open = unlockedSkills(SK, p, p.progress);
  const it = groupsOfDay(DATA.lex, SK, open, today(), p.grade);
  if (!it) return go('home');
  it.gameTitle = t('groups.title');
  viewPlay('groups', { items: [it] });
}

// --- skill map ----------------------------------------------------------------------------------
function viewSkills() {
  const p = current();
  const open = unlockedSkills(SK, p, p.progress);
  const assumed = (s) => s.grade < p.grade || (s.grade === p.grade && s.order <= (p.reachedOrder || 0));
  const sections = [1, 2, 3].filter((g) => g <= Math.max(p.grade, 1)).map((g) => {
    const items = SK.list.filter((s) => s.grade === g).map((s) => {
      const lvl = p.progress.skills[s.id]?.level || 0;
      const state = s.blocked ? 'blocked' : lvl >= MASTERED ? 'mastered' : open.has(s.id) ? (assumed(s) && !lvl ? 'assumed' : 'learning') : 'locked';
      const ic = { blocked: 'hourglass_empty', mastered: 'verified', learning: 'school', assumed: 'task_alt', locked: 'lock' }[state];
      return h('div', { class: `skill-item ${state === 'locked' || state === 'blocked' ? 'locked' : 'open'} ${state}` }, icon(ic, state === 'mastered'),
        h('div', { class: 'text' }, h('div', { class: 'md-title-small', lang: 'bg' }, s.title_bg),
          h('div', { class: 'supporting' }, t(`skills.${state}`), ' · ', gamesFor(s.id).map((g) => GAMES[g].title).join(', '))),
        state !== 'locked' && state !== 'blocked' ? dots(lvl) : null);
    });
    return [h('h2', { class: 'section-title' }, t('skills.grade', { g })), ...items];
  });
  shell('skills', topBar(t('skills.title')), h('main', { class: 'screen' }, sections));
}

// --- parent view --------------------------------------------------------------------------------
function viewParent() {
  const p = current();
  const pr = p.progress;
  const weak = Object.entries(pr.skills).filter(([, s]) => s.seen >= 3 && s.wrong / s.seen > 0.3)
    .sort((a, b) => b[1].wrong / b[1].seen - a[1].wrong / a[1].seen).slice(0, 8);
  const byGame = {};
  for (const s of Object.values(pr.skills)) for (const [g, c] of Object.entries(s.byGame || {})) {
    const x = (byGame[g] ||= { right: 0, wrong: 0 }); x.right += c.right; x.wrong += c.wrong;
  }
  const games = Object.entries(byGame).filter(([, c]) => c.right + c.wrong >= 3).sort((a, b) => b[1].wrong / (b[1].right + b[1].wrong) - a[1].wrong / (a[1].right + a[1].wrong)).slice(0, 5);
  const W = 7 * 86400000;
  const weeks = [3, 2, 1, 0].map((k) => pr.sessions.filter((s) => now() - s.at >= k * W && now() - s.at < (k + 1) * W));
  const maxN = Math.max(1, ...weeks.map((w) => w.reduce((a, s) => a + s.n, 0)));
  const pct = (c) => Math.round((c.wrong / (c.right + c.wrong)) * 100);
  const themeSeg = h('div', { class: 'md-segmented', role: 'group' }, ['auto', 'light', 'dark'].map((th) => h('button', {
    'aria-pressed': String((localStorage.getItem('eg.bel.theme') || 'auto') === th),
    onclick: (e) => { localStorage.setItem('eg.bel.theme', th); applyTheme(); [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
  }, t(`parent.theme.${th}`))));
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async () => {
    try { ALL = importJson(await file.files[0].text()); save(); snackbar(t('parent.imported')); route(); }
    catch { snackbar(t('parent.import.bad')); }
  } });
  shell('parent', topBar(t('parent.title'), { actions: [h('button', { class: 'md-icon-btn md-state', 'aria-label': t('profile.edit'), onclick: () => editProfile(p) }, icon('edit'))] }),
    h('main', { class: 'screen' },
      h('div', { class: 'md-card outlined profile-card' }, h('span', { class: 'avatar large' }, p.avatar),
        h('div', {}, h('div', { class: 'md-title-large' }, p.name), h('div', { class: 'muted' }, t('profiles.grade', { g: p.grade })))),
      h('h2', { class: 'section-title' }, t('parent.activity')),
      h('div', { class: 'md-card filled' }, h('div', { class: 'bars' }, weeks.map((w, i) => {
        const n = w.reduce((a, s) => a + s.n, 0);
        return h('div', { class: 'bar' }, h('div', { class: 'col' }, h('span', { style: { height: `${(n / maxN) * 100}%` } })), `${n}`, h('br'), ['−3', '−2', '−1', t('parent.thisweek')][i]);
      }))),
      h('h2', { class: 'section-title' }, t('parent.weak')),
      weak.length ? h('div', { class: 'md-card outlined' }, h('ul', { class: 'md-list' }, weak.map(([id, s]) => h('li', { class: 'md-list-item' },
        h('span', { class: 'text' }, SK.byId.get(id)?.title_bg || id, h('div', { class: 'supporting' }, `${s.right}/${s.seen}`)),
        h('div', { class: 'meter' }, h('span', { style: { width: `${pct(s)}%` } }))))))
        : h('p', { class: 'muted' }, t('parent.weak.none')),
      games.length ? [h('h2', { class: 'section-title' }, t('parent.games')), h('div', { class: 'md-card outlined' }, h('ul', { class: 'md-list' },
        games.map(([g, c]) => h('li', { class: 'md-list-item' }, icon(GAMES[g]?.icon || 'school'), h('span', { class: 'text' }, GAMES[g]?.title || g),
          h('div', { class: 'meter' }, h('span', { style: { width: `${pct(c)}%` } })), `${pct(c)}%`))))] : null,
      h('h2', { class: 'section-title' }, t('parent.weekly')),
      (p.weekly || []).length ? h('div', { class: 'md-card outlined' }, h('ul', { class: 'md-list' }, p.weekly.slice(-4).reverse().map((w) =>
        h('li', { class: 'md-list-item' }, h('span', { class: 'text' }, new Date(w.at).toLocaleDateString('bg-BG')), `${w.right} / ${w.n}`))))
        : h('p', { class: 'muted' }, t('parent.weekly.none')),
      h('h2', { class: 'section-title' }, t('parent.theme')), themeSeg,
      h('h2', { class: 'section-title' }, t('parent.data')),
      h('div', { class: 'row' },
        h('button', { class: 'md-btn tonal', onclick: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([exportJson(ALL)], { type: 'application/json' })), download: `bel-progress-${today()}.json` });
          a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } }, icon('download'), t('parent.export')),
        h('button', { class: 'md-btn outlined', onclick: () => file.click() }, icon('upload'), t('parent.import')), file),
      h('p', { class: 'md-body-medium muted', style: { marginTop: '24px' } }, t('parent.about'), ' ',
        DATA.curriculum.grades.map((g, i) => [i ? ', ' : '', h('a', { href: g.source, target: '_blank', rel: 'noopener' }, `${g.grade} клас`)]))));
}

// --- start --------------------------------------------------------------------------------------
async function start() {
  applyTheme();
  try {
    const [data, ui] = await Promise.all([loadData('./data/'), fetch('./i18n/bg/ui.json').then((r) => r.json())]);
    DATA = data; UI = ui; SK = makeSkills(DATA.curriculum);
  } catch (e) {
    root.textContent = `Грешка при зареждане: ${e.message}`;
    return;
  }
  ALL = loadAll();
  document.title = t('app.title');
  window.addEventListener('hashchange', route);
  route();
}
start();

// for the test page and debugging
window.__bel = { get data() { return DATA; }, get skills() { return SK; }, get all() { return ALL; } };
