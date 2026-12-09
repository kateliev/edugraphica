// Tests for the item generators.   Run: node --test education/bel/tests/js/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLex } from '../../js/core/data.js';
import { makeSkills, termsIn } from '../../js/core/skills.js';
import { makeRng } from '../../js/core/rng.js';
import { GAMES, gamesFor, generate } from '../../js/games/index.js';
import { boss } from '../../js/games/hunt.js';

const root = new URL('../../', import.meta.url);
const curriculum = JSON.parse(readFileSync(new URL('data/curriculum.json', root), 'utf8'));
const lex = makeLex(JSON.parse(readFileSync(new URL('data/lexicon.json', root), 'utf8')));
const skills = makeSkills(curriculum);
const N = Number(process.env.BEL_N || 1000);

// Skills that cannot yet reach the targets, with the reason. Listed in lexicon/REVIEW.md.
export const FEW_GAMES = {
  'g1.letter.print_hand': 'blocked: needs a handwritten font',
  'g1.text.communication': 'only sorting and odd-one-out fit this skill',
  'g3.lex.literal_figurative': 'only sorting and the meaning game fit this skill',
  'g3.spell.s_t_before_voiced': 'only 4 words in the bank; add a game mode when there are more',
};
export const FEW_ITEMS = {
  'g1.spell.dzh_dz': 'few words with дж/дз in the bank',
  'g1.spell.yo_yo': 'few words with йо/ьо in the bank',
  'g3.spell.s_t_before_voiced': 'few words in the bank (сграда, сватба, отбор, отговор)',
  'g3.spell.consonant_cluster': 'few words in the bank',
  'g3.pron.polite': 'small closed set of situations',
  'g3.pron.spelling': 'small closed set (аз, той)',
  'g3.pos.aux_sam': 'small closed set (6 forms)',
  'g2.phon.narrow_wide': 'small closed set (6 vowels)',
  'g2.phon.voiced_voiceless': 'small closed set (16 consonants)',
};

function checkShape(it, where) {
  assert.ok(it.key, `${where}: no key`);
  assert.ok(Array.isArray(it.terms), `${where}: no terms`);
  const one = (c, w) => {
    assert.ok(c.options.length >= 2, `${w}: fewer than 2 options`);
    assert.equal(new Set(c.options).size, c.options.length, `${w}: options repeat: ${c.options}`);
    assert.ok(c.answer >= 0 && c.answer < c.options.length, `${w}: bad answer index`);
    assert.ok(c.options.every((o) => typeof o === 'string' && o.length), `${w}: empty option`);
  };
  switch (it.kind) {
    case 'choice': one(it, where); break;
    case 'steps': it.steps.forEach((s, i) => one(s, `${where} step ${i}`)); break;
    case 'sort':
      assert.ok(it.bins.length >= 2, `${where}: bins`);
      assert.equal(new Set(it.cards.map((c) => c.text)).size, it.cards.length, `${where}: cards repeat`);
      it.bins.forEach((b, i) => assert.ok(it.cards.some((c) => c.bin === i), `${where}: empty bin ${b}`));
      break;
    case 'tapword':
      assert.ok(it.tokens.length >= 2, `${where}: tokens`);
      assert.equal(new Set(it.wrong).size, it.wrong.length);
      assert.ok(it.wrong.every((i) => i >= 0 && i < it.tokens.length), `${where}: wrong index out of range`);
      if (!it.allowNone) assert.ok(it.wrong.length >= 1, `${where}: nothing to find`);
      break;
    case 'borders': assert.ok(it.ranges.length >= 1 && it.ranges.every((r) => r.length >= 1), `${where}: ranges`); break;
    case 'pickpart': assert.ok(it.answer >= 0 && it.answer < it.parts.length); break;
    case 'cut': assert.ok(it.answer.length && it.answer.every((k) => k > 0 && k < it.word.length), `${where}: cut`); break;
    case 'order':
      assert.equal(new Set(it.items).size, it.items.length, `${where}: order items repeat`);
      assert.deepEqual(it.items.slice().sort(), it.answer.slice().sort());
      break;
    case 'groups': {
      const all = it.groups.flatMap((g) => g.words);
      assert.equal(new Set(all).size, all.length, `${where}: group words repeat`);
      assert.deepEqual(all.slice().sort(), it.cards.slice().sort());
      break;
    }
    default: assert.fail(`${where}: unknown kind ${it.kind}`);
  }
}

/** The item's own text (not the data it shows). */
function frameText(it) {
  const parts = [it.question, it.explain, ...(it.bins || []), ...(it.steps || []).map((s) => s.question)];
  if (it.kind === 'groups') parts.push(...it.groups.map((g) => g.label));
  return parts.filter(Boolean).join(' \n ');
}

const pairs = [];
for (const g of Object.values(GAMES)) for (const sid of Object.keys(g.modes)) pairs.push([g.id, sid]);

test('every game mode belongs to a real skill', () => {
  for (const [g, s] of pairs) assert.ok(skills.byId.has(s), `${g}: unknown skill ${s}`);
});

test(`${N} items per (game, skill): valid shape, allowed terms, enough variety`, () => {
  const short = [], bad = new Set();
  for (const [g, sid] of pairs) {
    const rng = makeRng(12345);
    const allowed = skills.allowedTerms(sid);
    const keys = new Set();
    let made = 0;
    for (let i = 0; i < N; i++) {
      const it = generate(g, sid, { lex, skills, rng, recent: new Set(), used: new Set(), strict: true }, 1);
      if (!it) continue;
      made++;
      const where = `${g}/${sid} #${i}`;
      checkShape(it, where);
      for (const t of it.terms) if (!allowed.has(t)) bad.add(`${g}/${sid}: declares locked term '${t}'`);
      for (const t of termsIn(frameText(it))) if (!allowed.has(t)) bad.add(`${g}/${sid}: text uses locked term '${t}'`);
      keys.add(it.key);
    }
    if (made < N * 0.5) bad.add(`${g}/${sid}: only ${made} of ${N} tries made an item`);
    if (keys.size < 15) short.push(`${g}/${sid}: ${keys.size}`);
  }
  console.log('pairs with fewer than 15 distinct items:', short.length ? short.join(', ') : 'none');
  assert.deepEqual([...bad], []);
});

test('every open skill has ≥3 game types and ≥40 distinct items', () => {
  const problems = [];
  for (const s of skills.list) {
    if (s.blocked) continue;
    const gs = gamesFor(s.id);
    if (gs.length < 3 && !FEW_GAMES[s.id]) problems.push(`${s.id}: ${gs.length} game types (${gs.join(', ')})`);
    const keys = new Set();
    const rng = makeRng(7);
    for (const g of gs) for (let i = 0; i < 400; i++) {
      const it = generate(g, s.id, { lex, skills, rng, recent: new Set(), used: new Set() }, 1);
      if (it) keys.add(it.key);
    }
    if (keys.size < 40 && !FEW_ITEMS[s.id]) problems.push(`${s.id}: ${keys.size} distinct items`);
  }
  assert.deepEqual(problems, []);
});

test('a key seen in the last 7 days does not come back', () => {
  for (const [g, sid] of pairs.slice(0, 40)) {
    const rng = makeRng(99);
    const first = generate(g, sid, { lex, skills, rng, recent: new Set(), used: new Set() });
    if (!first) continue;
    const recent = new Set([first.key]);
    for (let i = 0; i < 20; i++) {
      const it = generate(g, sid, { lex, skills, rng, recent, used: new Set() });
      if (it) assert.notEqual(it.key, first.key, `${g}/${sid}`);
    }
  }
});

test('a word used in the session is not used again', () => {
  const rng = makeRng(5);
  const used = new Set();
  for (let i = 0; i < 30; i++) {
    const it = generate('sort', 'g2.noun.gender', { lex, skills, rng, recent: new Set(), used });
    if (!it) continue;
    for (const w of it.words) { assert.ok(!used.has(w), w); used.add(w); }
  }
});

test('boss item has two mistakes', () => {
  const rng = makeRng(3);
  const open = new Set(skills.list.map((s) => s.id));
  for (let i = 0; i < 50; i++) {
    const b = boss({ lex, skills, rng }, open);
    assert.ok(b);
    assert.equal(b.wrong.length, 2);
  }
});
