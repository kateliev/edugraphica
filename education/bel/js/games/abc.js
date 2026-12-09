/*! edugraphica.org — BEL game · Азбучен ред: order letters and words, find the dictionary half · PolyForm Noncommercial 1.0.0 */
import { ALPHABET, alphaCompare } from '../core/bg.js';
import { choice, forGrade, sampleFree } from './util.js';

const LETTERS = ALPHABET.filter((c) => c !== 'ь');

export const game = {
  id: 'abc',
  title: 'Азбучен ред',
  icon: 'sort_by_alpha',
  modes: {
    'g1.letter.alphabet_order': (ctx) => {
      if (ctx.rng.chance(0.5)) {
        const ls = ctx.rng.sample(LETTERS, 4);
        const answer = ls.slice().sort((a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b));
        return { kind: 'order', question: 'Подреди буквите както са в азбуката.', items: ctx.rng.shuffle(ls), answer,
          key: `abc:letters:${answer.join('')}`, terms: ['азбука'], explain: `В азбуката: ${answer.join(', ')}.` };
      }
      const i = 1 + ctx.rng.int(LETTERS.length - 2);
      const after = ctx.rng.chance(0.5);
      const right = LETTERS[after ? i + 1 : i - 1];
      const wrong = ctx.rng.sample(LETTERS.filter((c) => c !== right && c !== LETTERS[i]), 2);
      return choice(ctx.rng, right, wrong, { question: after ? `Коя буква е след „${LETTERS[i]}“?` : `Коя буква е преди „${LETTERS[i]}“?`,
        key: `abc:next:${LETTERS[i]}:${after}`, terms: ['азбука'], explain: `… ${LETTERS[i - 1]}, ${LETTERS[i]}, ${LETTERS[i + 1]} …` });
    },
    'g1.letter.upper_lower': (ctx) => {
      const c = ctx.rng.pick(LETTERS.filter((x) => x !== 'ъ'));
      const upper = ctx.rng.chance(0.5);
      const right = upper ? c.toUpperCase() : c;
      const wrong = ctx.rng.sample(LETTERS.filter((x) => x !== c && x !== 'ъ'), 2).map((x) => (upper ? x.toUpperCase() : x));
      return choice(ctx.rng, right, wrong, { question: upper ? `Коя е главната буква на „${c}“?` : `Коя е малката буква на „${c.toUpperCase()}“?`,
        key: `abc:case:${c}:${upper}`, terms: ['главна и малка буква'], explain: `${c.toUpperCase()} — ${c}.`, optionStyle: 'letter' });
    },
    'g2.dict.alphabetical': (ctx) => {
      const n = ctx.skill.grade >= 3 ? 5 : 4;
      const ws = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), n);
      if (!ws) return null;
      const words = ws.map((e) => e.word);
      if (ctx.rng.chance(0.3)) {
        const first = words.slice().sort(alphaCompare)[0];
        return choice(ctx.rng, first, words.filter((w) => w !== first).slice(0, 3), { question: 'Коя дума е първа в речника?', key: `abc:first:${words.slice().sort().join('|')}`,
          words, terms: ['азбучен ред', 'правописен речник'], explain: 'Гледай първата буква. Ако е еднаква — втората.' });
      }
      const answer = words.slice().sort(alphaCompare);
      return { kind: 'order', question: 'Подреди думите по азбучен ред.', items: ctx.rng.shuffle(words), answer, key: `abc:words:${answer.join('|')}`, words,
        terms: ['азбучен ред'], explain: `По азбучен ред: ${answer.join(', ')}.` };
    },
  },
};
