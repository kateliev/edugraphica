/*! edugraphica.org — BEL game · item renderers (one per item kind) · PolyForm Noncommercial 1.0.0 */
import { h, icon, rich, clear } from './dom.js';

/**
 * Draw an item into `root`. When the child commits an answer, call done({correct, answer})
 * exactly once; `answer` is a short text with the right answer for the feedback sheet.
 */
export function renderItem(item, root, done, t) {
  clear(root);
  let finished = false;
  const finish = (r) => { if (!finished) { finished = true; done(r); } };
  root.append(h('div', { class: 'item-head' }, icon(item.icon || 'school'), item.gameTitle || ''));
  const R = RENDER[item.kind];
  if (!R) throw new Error(`no renderer for ${item.kind}`);
  R(item, root, finish, t);
}

function displayBox(text, opts = {}) {
  if (!text) return null;
  const cls = ['display'];
  if (opts.style === 'emoji') cls.push('emoji');
  else if (String(text).length > 34) cls.push('long');
  return h('div', { class: cls.join(' '), lang: 'bg' }, rich(text, opts));
}

function choiceBlock(c, root, onPick, { highlight } = {}) {
  root.append(h('p', { class: 'prompt' }, c.question));
  const d = displayBox(c.display, { highlight: highlight || c.highlight, style: c.displayStyle });
  if (d) root.append(d);
  const wide = c.optionStyle === 'sentence' || c.options.some((o) => o.length > 22);
  const box = h('div', { class: `options${wide ? ' wide' : ''}`, role: 'group' });
  const btns = c.options.map((o, i) => h('button', {
    class: `option md-state${c.optionStyle === 'emoji' ? ' emoji' : ''}${c.optionStyle === 'mark' ? ' mark' : ''}`, lang: 'bg',
    onclick: () => {
      btns.forEach((b) => { b.disabled = true; });
      btns[c.answer].classList.add('right');
      if (i !== c.answer) btns[i].classList.add('wrong');
      const gap = d?.querySelector('.gap');
      if (gap) { gap.textContent = c.options[c.answer] === '(нищо)' ? '·' : c.options[c.answer]; gap.classList.add('filled'); }
      onPick(i === c.answer, c.options[c.answer]);
    },
  }, o));
  box.append(...btns);
  root.append(box);
}

const RENDER = {
  choice(item, root, done) {
    choiceBlock(item, root, (ok, ans) => done({ correct: ok, answer: ans }));
  },

  steps(item, root, done) {
    const host = h('div', { class: 'stack' });
    root.append(host);
    const answers = [];
    const run = (i) => {
      const s = item.steps[i];
      const box = h('div', { class: 'item' });
      host.append(box);
      choiceBlock(s, box, (ok, ans) => {
        answers.push(ans);
        if (!ok) return done({ correct: false, answer: answers.join(' · ') + (item.steps[i + 1] ? ` · ${item.steps[i + 1].options[item.steps[i + 1].answer]}` : '') });
        if (i + 1 < item.steps.length) setTimeout(() => run(i + 1), 450);
        else done({ correct: true, answer: answers.join(' · ') });
      });
    };
    run(0);
  },

  sort(item, root, done, t) {
    root.append(h('p', { class: 'prompt' }, item.question));
    const place = new Map();
    let selected = null;
    const long = item.cards.some((c) => c.text.length > 18);
    const cardEls = item.cards.map((c, i) => {
      const el = h('button', { class: `card md-state${long ? ' sentence' : ''}`, lang: 'bg', 'data-i': i }, c.hl ? rich(c.text, { highlight: c.hl }) : c.text);
      el.addEventListener('click', () => { if (el.dataset.dragged) { delete el.dataset.dragged; return; } select(i); });
      dragable(el, (binIdx) => { place.set(i, binIdx); selected = null; draw(); });
      return el;
    });
    const pool = h('div', { class: 'pool', 'aria-label': t('sort.pool') });
    const binEls = item.bins.map((b, bi) => h('div', { class: 'bin', 'data-bin': bi, role: 'button', tabindex: 0,
      onclick: () => { if (selected != null) { place.set(selected, bi); selected = null; draw(); } },
      onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && selected != null) { e.preventDefault(); place.set(selected, bi); selected = null; draw(); } },
    }, h('h4', { lang: 'bg' }, b), h('div', { class: 'cards' })));
    const check = h('button', { class: 'md-btn filled large', disabled: true, onclick: evaluate }, t('check'));
    root.append(pool, h('div', { class: 'bins' }, binEls), h('div', { class: 'check-row' }, check));
    function select(i) {
      if (place.has(i) && selected !== i) { place.delete(i); }
      selected = selected === i ? null : i;
      draw();
    }
    function draw() {
      clear(pool);
      binEls.forEach((b) => clear(b.querySelector('.cards')));
      cardEls.forEach((el, i) => {
        el.classList.toggle('selected', selected === i);
        (place.has(i) ? binEls[place.get(i)].querySelector('.cards') : pool).append(el);
      });
      binEls.forEach((b) => b.classList.toggle('target', selected != null));
      check.disabled = place.size !== item.cards.length;
    }
    function evaluate() {
      let ok = true;
      cardEls.forEach((el, i) => {
        const good = place.get(i) === item.cards[i].bin;
        el.classList.add(good ? 'right' : 'wrong');
        if (!good) { ok = false; el.title = item.bins[item.cards[i].bin]; }
        el.disabled = true;
      });
      check.disabled = true;
      const wrong = item.cards.filter((c, i) => place.get(i) !== c.bin).map((c) => `${c.text} → ${item.bins[c.bin]}`);
      done({ correct: ok, answer: wrong.join('; ') });
    }
    draw();
  },

  tapword(item, root, done, t) {
    if (item.question) root.append(h('p', { class: 'prompt' }, item.question));
    const picked = new Set();
    const box = h('div', { class: `tokens ${item.layout || 'sentence'}`, lang: 'bg' });
    const els = item.tokens.map((tok, i) => h('button', { class: 'token md-state', onclick: () => {
      if (item.single) picked.clear();
      picked.has(i) ? picked.delete(i) : picked.add(i);
      els.forEach((e, j) => e.classList.toggle('picked', picked.has(j)));
      check.disabled = picked.size === 0;
    } }, tok));
    box.append(...els);
    const check = h('button', { class: 'md-btn filled large', disabled: true, onclick: () => evaluate() }, t('check'));
    const none = item.allowNone ? h('button', { class: 'md-btn outlined large', onclick: () => { picked.clear(); evaluate(); } }, t('hunt.none')) : null;
    root.append(box, h('div', { class: 'check-row' }, none, check));
    function evaluate() {
      const want = new Set(item.wrong);
      let ok = picked.size === want.size && [...picked].every((i) => want.has(i));
      els.forEach((e, i) => {
        e.disabled = true;
        e.classList.remove('picked');
        if (picked.has(i) && want.has(i)) e.classList.add('right');
        else if (picked.has(i)) e.classList.add('wrong');
        else if (want.has(i)) e.classList.add('missed');
        if (want.has(i) && item.fixes?.[i]) e.append(h('span', { class: 'fix' }, item.fixes[i]));
      });
      check.disabled = true; if (none) none.disabled = true;
      const fixes = item.wrong.map((i) => (item.fixes?.[i] ? `${item.tokens[i]} → ${item.fixes[i]}` : item.tokens[i]));
      done({ correct: ok, answer: want.size ? fixes.join('; ') : t('hunt.noneAnswer') });
    }
  },

  borders(item, root, done, t) {
    splitWord(item, root, done, t, (sel) => {
      const flat = item.ranges.flat();
      return [...sel].every((k) => flat.includes(k)) && item.ranges.every((r) => r.filter((k) => sel.has(k)).length === 1);
    }, item.shown.join('-'), (k) => item.ranges.flat().includes(k), item.ranges.map((r) => r[r.length - 1]));
  },

  cut(item, root, done, t) {
    const ans = new Set(item.answer);
    splitWord(item, root, done, t, (sel) => sel.size === ans.size && [...sel].every((k) => ans.has(k)),
      cutText(item.word, item.answer), (k) => ans.has(k), item.answer);
  },

  pickpart(item, root, done) {
    root.append(h('p', { class: 'prompt' }, item.question));
    const box = h('div', { class: 'parts', lang: 'bg' });
    const els = item.parts.map((p, i) => h('button', { class: 'option md-state', onclick: () => {
      els.forEach((e) => { e.disabled = true; });
      els[item.answer].classList.add('right');
      if (i !== item.answer) els[i].classList.add('wrong');
      done({ correct: i === item.answer, answer: item.parts.map((x, j) => (j === item.answer ? x.toUpperCase() : x)).join('-') });
    } }, p));
    box.append(...els);
    root.append(box);
  },

  order(item, root, done, t) {
    root.append(h('p', { class: 'prompt' }, item.question));
    const seq = [];
    const slots = h('div', { class: 'slots', lang: 'bg' });
    const pool = h('div', { class: 'pool', lang: 'bg' });
    const check = h('button', { class: 'md-btn filled large', disabled: true, onclick: evaluate }, t('check'));
    root.append(slots, pool, h('div', { class: 'check-row' }, check));
    const els = item.items.map((x, i) => h('button', { class: 'card md-state', onclick: () => {
      const at = seq.indexOf(i);
      at >= 0 ? seq.splice(at, 1) : seq.push(i);
      draw();
    } }, x));
    function draw() {
      clear(slots); clear(pool);
      seq.forEach((i) => slots.append(els[i]));
      els.forEach((e, i) => { if (!seq.includes(i)) pool.append(e); });
      check.disabled = seq.length !== item.items.length;
    }
    function evaluate() {
      const got = seq.map((i) => item.items[i]);
      const ok = got.every((x, i) => x === item.answer[i]);
      seq.forEach((i, j) => els[i].classList.add(item.items[i] === item.answer[j] ? 'right' : 'wrong'));
      els.forEach((e) => { e.disabled = true; });
      check.disabled = true;
      done({ correct: ok, answer: item.answer.join(', ') });
    }
    draw();
  },

  groups(item, root, done, t) {
    root.append(h('p', { class: 'prompt' }, item.question));
    const size = item.groups[0].words.length;
    const solved = h('div', { class: 'solved', lang: 'bg' });
    const grid = h('div', { class: 'group-grid', lang: 'bg' });
    const lives = h('div', { class: 'lives', 'aria-label': t('groups.lives') });
    const MAX = 3;
    let mistakes = 0;
    const left = new Set(item.cards);
    const sel = new Set();
    root.append(h('p', { class: 'md-body-medium muted' }, t('groups.hint', { n: size })), solved, grid, lives);
    const drawLives = () => { clear(lives); for (let i = 0; i < MAX; i++) lives.append(icon('favorite', i >= mistakes)); };
    const draw = () => {
      clear(grid);
      for (const w of item.cards) {
        if (!left.has(w)) continue;
        grid.append(h('button', { class: `card md-state${sel.has(w) ? ' selected' : ''}${w.length > 18 ? ' sentence' : ''}`, onclick: () => {
          sel.has(w) ? sel.delete(w) : sel.add(w);
          if (sel.size === size) tryGroup(); else draw();
        } }, w));
      }
    };
    const showGroup = (g) => solved.append(h('div', { class: 'group' }, h('b', {}, g.label), g.words.join(', ')));
    function tryGroup() {
      const g = item.groups.find((x) => !x.done && x.words.every((w) => sel.has(w)));
      if (g) { g.done = true; g.words.forEach((w) => left.delete(w)); showGroup(g); }
      else { mistakes++; drawLives(); }
      sel.clear();
      if (!left.size || mistakes >= MAX) {
        item.groups.filter((x) => !x.done).forEach((x) => { x.done = true; showGroup(x); });
        clear(grid);
        done({ correct: mistakes <= 1, answer: item.groups.map((x) => `${x.label}: ${x.words.join(', ')}`).join('; ') });
        return;
      }
      draw();
    }
    item.groups.forEach((g) => { delete g.done; });
    drawLives();
    draw();
  },
};

function cutText(word, ks) {
  let out = '', prev = 0;
  for (const k of [...ks].sort((a, b) => a - b)) { out += word.slice(prev, k) + ' | '; prev = k; }
  return out + word.slice(prev);
}

function splitWord(item, root, done, t, isRight, answerText, inAnswer, shownAnswer) {
  root.append(h('p', { class: 'prompt' }, item.question));
  const sel = new Set();
  const box = h('div', { class: 'word-split', lang: 'bg' });
  const btns = new Map();
  [...item.word].forEach((ch, i) => {
    if (i > 0) {
      const b = h('button', { class: 'cutbtn', 'aria-pressed': 'false', 'aria-label': t('split.between', { a: item.word[i - 1], b: ch }),
        onclick: () => { sel.has(i) ? sel.delete(i) : sel.add(i); b.setAttribute('aria-pressed', String(sel.has(i))); check.disabled = !sel.size; } });
      btns.set(i, b);
      box.append(b);
    }
    box.append(h('span', { class: 'ch' }, ch));
  });
  const check = h('button', { class: 'md-btn filled large', disabled: true, onclick: () => {
    const ok = isRight(sel);
    btns.forEach((b, k) => {
      b.disabled = true;
      if (sel.has(k)) b.classList.add(ok || inAnswer(k) ? 'right' : 'wrong');
    });
    if (!ok) shownAnswer.forEach((k) => { if (!sel.has(k)) btns.get(k)?.classList.add('missed'); });
    check.disabled = true;
    done({ correct: ok, answer: answerText });
  } }, t('check'));
  root.append(box, h('div', { class: 'check-row' }, check));
}

/** Pointer drag for sort cards; calls onDrop(binIndex) when released over a bin. */
function dragable(el, onDrop) {
  let start = null;
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled) return;
    start = { x: e.clientX, y: e.clientY, moved: false };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 8) return;
    start.moved = true;
    el.classList.add('dragging');
    el.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (e) => {
    if (!start) return;
    const moved = start.moved;
    start = null;
    el.classList.remove('dragging');
    el.style.transform = '';
    if (!moved) return;
    el.dataset.dragged = '1';
    el.style.visibility = 'hidden';
    const under = document.elementFromPoint(e.clientX, e.clientY);
    el.style.visibility = '';
    const bin = under?.closest('[data-bin]');
    if (bin) onDrop(Number(bin.dataset.bin));
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
