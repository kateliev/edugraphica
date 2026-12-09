/*! edugraphica.org — BEL game · Разрежи думата: tap the borders of prefix and root · PolyForm Noncommercial 1.0.0 */
import { pickFree } from './util.js';

/** Positions of the root inside a word, or null. */
export function rootSpan(e, word = e.word) {
  for (const r of (e.root || '').split('|').filter(Boolean)) {
    const i = word.indexOf(r, e.prefix && word === e.word ? e.prefix.length : 0);
    if (i >= 0) return [i, i + r.length];
  }
  return null;
}

export const game = {
  id: 'cut',
  title: 'Разрежи думата',
  icon: 'carpenter',
  modes: {
    'g3.morph.prefix_root': (ctx) => {
      const e = pickFree(ctx, ctx.lex.prefixed);
      if (!e) return null;
      return {
        kind: 'cut', question: 'Отдели представката. Докосни между буквите.', word: e.word, answer: [e.prefix.length],
        key: `cut:pre:${e.word}`, words: [e.word], terms: ['представка'], explain: `${e.prefix} | ${e.word.slice(e.prefix.length)} — „${e.prefix}“ е представката.`,
      };
    },
    'g3.morph.root': (ctx) => {
      const e = pickFree(ctx, ctx.lex.words.filter((x) => x.root && rootSpan(x)));
      if (!e) return null;
      const [a, b] = rootSpan(e);
      const answer = [a, b].filter((k) => k > 0 && k < e.word.length);
      if (!answer.length) return null;
      return {
        kind: 'cut', question: 'Отдели корена. Докосни между буквите преди и след него.', word: e.word, answer, highlight: [a, b],
        key: `cut:root:${e.word}`, words: [e.word], terms: ['корен'],
        explain: `Коренът е „${e.word.slice(a, b)}“: ${(e.family || []).slice(0, 3).join(', ') || e.word} имат същия корен.`,
      };
    },
    'g3.spell.prefix': (ctx) => {
      const e = pickFree(ctx, ctx.lex.prefixed.filter((x) => x.prefix.slice(-1) === x.word[x.prefix.length] || 'зд'.includes(x.prefix.slice(-1))));
      if (!e) return null;
      return {
        kind: 'cut', question: 'Къде свършва представката? Докосни между буквите.', word: e.word, answer: [e.prefix.length],
        key: `cut:prespell:${e.word}`, words: [e.word], terms: ['представка'],
        explain: `${e.prefix} | ${e.word.slice(e.prefix.length)}. Затова пишем „${e.word}“.`,
      };
    },
  },
};
