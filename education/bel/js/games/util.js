/*! edugraphica.org — BEL game · helpers shared by the item generators · PolyForm Noncommercial 1.0.0 */
import { withStress, cap, VOWELS } from '../core/bg.js';

export const uniq = (a) => [...new Set(a)];
export const st = (f) => withStress(f.w, f.s);
export { cap };

/** A choice item: the correct option plus distractors, shuffled. Returns null if options repeat. */
export function choice(rng, correct, wrongs, extra = {}) {
  const opts = uniq([correct, ...wrongs]);
  if (opts.length < 2 || opts.length !== 1 + wrongs.length) return null;
  const options = rng.shuffle(opts);
  return { kind: 'choice', options, answer: options.indexOf(correct), ...extra };
}

/** Pick an entry not used in this session. */
export function pickFree(ctx, pool, wordOf = (e) => e.word) {
  const free = pool.filter((e) => !ctx.used.has(wordOf(e)));
  return free.length ? ctx.rng.pick(free) : null;
}

export function sampleFree(ctx, pool, n, wordOf = (e) => e.word) {
  const free = ctx.rng.shuffle(pool.filter((e) => !ctx.used.has(wordOf(e))));
  const out = [], seen = new Set();
  for (const e of free) {
    const w = wordOf(e);
    if (seen.has(w)) continue;
    seen.add(w); out.push(e);
    if (out.length === n) break;
  }
  return out.length === n ? out : null;
}

/** Words fit for the child's grade (grade_min ≤ grade of the skill). */
export const forGrade = (pool, skill) => pool.filter((e) => (e.grade_min || 1) <= skill.grade);

export const gendersBg = { m: 'мъжки род', f: 'женски род', n: 'среден род' };
export const pronounOfGender = { m: 'той', f: 'тя', n: 'то' };

export const hasVowel = (s) => [...s].some((c) => VOWELS.has(c));

/** All surface forms of the bank with their lemma entry (for spelling patterns). */
export function allForms(lex) {
  if (lex._allForms) return lex._allForms;
  const out = [];
  for (const e of lex.words) {
    if (e.noun?.kind === 'proper') continue;
    out.push({ w: e.word, e });
    for (const part of ['noun', 'adjective']) for (const v of Object.values(e[part] || {})) if (v?.w) out.push({ w: v.w, e });
    for (const v of e.verb?.present || []) out.push({ w: v.w, e });
  }
  lex._allForms = out.filter((x, i, a) => a.findIndex((y) => y.w === x.w) === i);
  return lex._allForms;
}

/** Split a sentence into word tokens and the punctuation around them. */
export function tokens(text) {
  return text.match(/[А-Яа-яЀ-ӿѝ-]+|[^\sА-Яа-яЀ-ӿѝ-]+/g) || [];
}

/** Join tokens back with spaces, no space before punctuation. */
export function joinTokens(toks) {
  let s = '';
  for (const t of toks) s += (s && !/^[.,!?:;]/.test(t) ? ' ' : '') + t;
  return s;
}

export const isWord = (t) => /^[А-Яа-яЀ-ӿѝ-]+$/.test(t);
