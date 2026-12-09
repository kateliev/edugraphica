/*! edugraphica.org — BEL game · content builders shared by several games · PolyForm Noncommercial 1.0.0 */
import { breakPoints } from '../core/bg.js';
import { allForms, forGrade, tokens, isWord, sampleFree } from './util.js';

export const TYPE_BG = { decl: 'съобщително', interrog: 'въпросително', excl: 'възклицателно', imper: 'подбудително' };
export const ADJ_FORM_BG = { m: 'мъжки род', f: 'женски род', n: 'среден род', pl: 'множествено число' };
export const sentType = (s) => s.type;
export const sentenceBody = (t) => t.replace(/[.!?]+$/, '');

// Where each letter group can be blanked, and how to find it in a word.
const PART_RE = {
  'й': /й(?!о)/, 'и': /и/, 'йо': /йо/, 'ьо': /ьо/, 'я': /я/, 'ю': /ю/, 'щ': /щ/,
  'дж': /дж/, 'ж': /(?<!д)ж/, 'в': /^в/, 'във': /^във/,
};

/** Words (forms) with one of `parts` blanked: [{gapped, part, form, lemma}]. */
export function gapWords(ctx, parts, n = 6) {
  const forms = [...allForms(ctx.lex), ...ctx.lex.proper.map((e) => ({ w: e.word, e }))]
    .filter((x) => (x.e.grade_min || 1) <= ctx.skill.grade);
  const per = Math.max(1, Math.floor(n / parts.length));
  const out = [];
  for (const part of parts) {
    const re = PART_RE[part];
    // a word must contain this part and none of the other parts, so that only one answer fits
    const pool = forms.filter((x) => re.test(x.w.toLowerCase()) && parts.every((p) => p === part || !PART_RE[p].test(x.w.toLowerCase())));
    const lemmas = new Set(pool.filter((x) => !ctx.used.has(x.e.word)).map((x) => x.e.word)).size;
    const picks = lemmas ? sampleFree(ctx, pool, Math.min(per, lemmas), (x) => x.e.word) : null;
    if (!picks || !picks.length) return null;
    for (const x of picks) {
      const m = x.w.toLowerCase().match(re);
      out.push({ gapped: x.w.slice(0, m.index) + '_' + x.w.slice(m.index + part.length), part, form: x.w, lemma: x.e.word });
    }
  }
  return out;
}

/** A line break that breaks a rule, or null. */
export function badHyphen(ctx, word) {
  const ok = new Set(breakPoints(word));
  const ks = [];
  for (let k = 1; k < word.length; k++) if (!ok.has(k)) ks.push(k);
  if (!ks.length) return null;
  const k = ctx.rng.pick(ks);
  return word.slice(0, k) + '-' + word.slice(k);
}

/** From a sentence: a small unstressed word with its neighbour, written apart (right) and together (wrong). */
export function joinedClitic(ctx) {
  const c = ctx.lex.closed.clitics || {};
  const before = new Set([...(c.prepositions || []), 'не', 'се']);
  for (let tries = 0; tries < 20; tries++) {
    const s = ctx.rng.pick(ctx.lex.sentences);
    const t = tokens(s.text);
    const spots = [];
    t.forEach((x, i) => {
      const lo = x.toLowerCase();
      if (before.has(lo) && isWord(t[i + 1] || '')) spots.push([i, i + 1]);
      if (lo === 'ли' && i > 0 && isWord(t[i - 1])) spots.push([i - 1, i]);
    });
    if (!spots.length) continue;
    const [a, b] = ctx.rng.pick(spots);
    return { right: `${t[a]} ${t[b]}`, wrong: `${t[a]}${t[b]}`, sentence: s, at: [a, b], tokens: t };
  }
  return null;
}

/** An adjective + noun phrase with agreement: {text, noun, adj, form}. */
export function phrase(ctx, opts = {}) {
  const n = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 1)?.[0];
  const a = ctx.rng.pick(forGrade(ctx.lex.adjectives, ctx.skill).filter((e) => !e.prefix));
  if (!n || !a) return null;
  const plural = opts.plural ?? (n.noun.plural && ctx.rng.chance(0.25));
  const key = plural ? 'pl' : n.noun.gender;
  const adj = key === 'm' ? a.word : a.adjective[key].w;
  const noun = plural ? n.noun.plural.w : n.word;
  return { text: `${adj} ${noun}`, noun: n.word, adj: a.word, key, adjEntry: a, nounEntry: n, nounForm: noun, adjForm: adj };
}
