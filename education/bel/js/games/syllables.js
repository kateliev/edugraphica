/*! edugraphica.org — BEL game · Срички: split a word, find the stressed syllable, break a line · PolyForm Noncommercial 1.0.0 */
import { borderRanges } from '../core/bg.js';
import { choice, forGrade, pickFree } from './util.js';
import { badHyphen } from './shared.js';

function hyphenChoice(ctx, minSyl) {
  const pool = forGrade(ctx.lex.words, ctx.skill).filter((e) => e.syllables.length >= minSyl && e.hyphenation.length && e.word.length >= 5);
  const e = pickFree(ctx, pool);
  if (!e) return null;
  const right = ctx.rng.pick(e.hyphenation);
  const wrongs = [];
  for (let i = 0; i < 12 && wrongs.length < 2; i++) {
    const b = badHyphen(ctx, e.word);
    if (b && !wrongs.includes(b)) wrongs.push(b);
  }
  if (wrongs.length < 2) return null;
  return choice(ctx.rng, right, wrongs, {
    question: 'Как можем да пренесем думата на нов ред?', display: e.word, key: `syll:hy:${e.word}:${right}`, words: [e.word],
    terms: ['сричка'], optionStyle: 'word',
    explain: `Пренасяме по срички (${e.syllables.join('-')}). Не оставяме и не пренасяме една буква; не делим дж; й остава с гласната преди нея.`,
  });
}

export const game = {
  id: 'syll',
  title: 'Срички',
  icon: 'content_cut',
  modes: {
    'g1.syll.split': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.words, ctx.skill).filter((x) => x.syllables.length >= 2 && x.syllables.length <= 4 && x.word.length <= 10));
      if (!e) return null;
      return {
        kind: 'borders', question: 'Раздели думата на срички. Докосни между буквите.', word: e.word, ranges: borderRanges(e.word),
        shown: e.syllables, key: `syll:split:${e.word}`, words: [e.word], terms: ['сричка'],
        explain: `Във всяка сричка има по един гласен звук: ${e.syllables.join('-')}.`,
      };
    },
    'g2.phon.stress_syllable': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.words, ctx.skill).filter((x) => x.syllables.length >= 2 && !x.doubt && x.noun?.kind !== 'proper'));
      if (!e) return null;
      return {
        kind: 'pickpart', question: 'Коя сричка е ударена? Докосни я.', parts: e.syllables, answer: e.stress - 1,
        key: `syll:stress:${e.word}`, words: [e.word], terms: ['ударена и неударена сричка'],
        explain: `Кажи думата високо, сякаш викаш някого. Най-силно звучи „${e.syllables[e.stress - 1]}“.`,
      };
    },
    'g1.syll.hyphenation': (ctx) => hyphenChoice(ctx, 2),
    'g2.syll.hyphenation_long': (ctx) => hyphenChoice(ctx, 3),
  },
};
