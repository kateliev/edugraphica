/*! edugraphica.org — BEL game · daily word and daily groups · PolyForm Noncommercial 1.0.0 */
import { makeRng } from './rng.js';
import { generate } from '../games/index.js';
import { choice } from '../games/util.js';

/** The same seed for everyone on the same day (and profile), so the puzzle does not change on reload. */
export function daySeed(day, salt = '') {
  let x = 2166136261;
  for (const c of day + salt) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

/** Word of the day: a 4–6 letter common noun the child's grade can have; plus one follow-up question. */
export function wordOfDay(lex, grade, day, open) {
  const rng = makeRng(daySeed(day, 'word' + grade));
  const pool = lex.nouns.filter((e) => e.word.length >= 4 && e.word.length <= 6 && (e.grade_min || 1) <= grade && !/[ьй-]/.test(e.word));
  const e = rng.pick(pool);
  const qs = [];
  if (open.has('g2.noun.gender')) qs.push(choice(rng, { m: 'мъжки род', f: 'женски род', n: 'среден род' }[e.noun.gender],
    ['мъжки род', 'женски род', 'среден род'].filter((g) => g !== { m: 'мъжки род', f: 'женски род', n: 'среден род' }[e.noun.gender]),
    { question: `В какъв род е „${e.word}“?` }));
  if (open.has('g2.phon.stress_syllable') && !e.doubt && e.syllables.length > 1) qs.push(choice(rng, e.syllables[e.stress - 1],
    e.syllables.filter((s, i) => i !== e.stress - 1), { question: `Коя сричка е ударена в „${e.word}“?` }));
  if (open.has('g1.syll.split')) qs.push(choice(rng, String(e.syllables.length), ['1', '2', '3', '4'].filter((n) => n !== String(e.syllables.length)).slice(0, 2),
    { question: `Колко срички има „${e.word}“?` }));
  if (open.has('g2.noun.number') && e.noun.plural) qs.push(choice(rng, e.noun.plural.w, [e.word + 'и', e.word.replace(/[аоея]$/, '') + 'ове'].filter((w) => w !== e.noun.plural.w),
    { question: `Как е за много: „${e.word}“?` }));
  const words = new Set(lex.words.map((x) => x.word).filter((w) => w.length === e.word.length));
  return { word: e.word, emoji: e.emoji, question: qs.length ? rng.pick(qs) : null, valid: words, answer: e };
}

/** Score one guess: 'hit' (right place), 'near' (elsewhere), 'miss'. Handles repeated letters. */
export function scoreGuess(guess, word) {
  const res = Array(word.length).fill('miss');
  const left = {};
  [...word].forEach((c, i) => { if (guess[i] === c) res[i] = 'hit'; else left[c] = (left[c] || 0) + 1; });
  [...guess].forEach((c, i) => { if (res[i] !== 'hit' && left[c]) { res[i] = 'near'; left[c]--; } });
  return res;
}

/** Groups of the day: a connections-style item from the open skills. */
export function groupsOfDay(lex, skills, open, day, grade) {
  const rng = makeRng(daySeed(day, 'groups' + grade));
  const modes = [['family', 'g3.morph.related_words'], ['family', 'g2.pos.three_parts'], ['family', 'g3.lex.synonyms'],
    ['family', 'g2.noun.number'], ['family', 'g2.noun.diminutive'], ['family', 'g2.phon.voiced_voiceless'], ['family', 'g2.phon.narrow_wide']]
    .filter(([, s]) => open.has(s));
  for (const [g, s] of rng.shuffle(modes)) {
    const it = generate(g, s, { lex, skills, rng, recent: new Set(), used: new Set() });
    if (it) return it;
  }
  return null;
}
