/*! edugraphica.org — BEL game · Пряко или преносно: meanings, pictures, glosses, synonyms · PolyForm Noncommercial 1.0.0 */
import { choice, forGrade, pickFree } from './util.js';

export const game = {
  id: 'meaning',
  title: 'Пряко или преносно',
  icon: 'lightbulb',
  modes: {
    'g3.lex.literal_figurative': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.meanings);
      const right = s.meaning === 'figurative' ? 'преносно' : 'пряко';
      return choice(ctx.rng, right, [right === 'пряко' ? 'преносно' : 'пряко'], {
        question: 'В какво значение е подчертаната дума?', display: s.text, highlight: s.highlight, key: `mean:lf:${s.id}`,
        terms: ['пряко значение', 'преносно значение'],
        explain: s.meaning === 'figurative' ? `Тук „${s.highlight}“ не е в основното си значение — то е пренесено.` : `Тук „${s.highlight}“ е в основното си значение.`,
      });
    },
    'g3.lex.synonyms': (ctx) => {
      const g = ctx.rng.pick(ctx.lex.synonyms);
      const [a, b] = ctx.rng.sample(g.words, 2);
      const ea = ctx.lex.byWord.get(a);
      const wrong = ctx.rng.sample(ctx.lex.words.filter((e) => e.pos === ea.pos && !g.words.includes(e.word)).map((e) => e.word), 2);
      return choice(ctx.rng, b, wrong, { question: 'Коя дума е синоним?', display: a, key: `mean:syn:${a}:${b}`, terms: ['синоними'], explain: `${a} — ${b}: близко значение.` });
    },
    'g3.lex.synonyms_vs_related': (ctx) => {
      const syn = ctx.rng.chance(0.5);
      const g = ctx.rng.pick(syn ? ctx.lex.synonyms : ctx.lex.families);
      const [a, b] = ctx.rng.sample(g.words, 2);
      return choice(ctx.rng, syn ? 'синоними' : 'сродни думи', [syn ? 'сродни думи' : 'синоними'], {
        question: 'Какви са тези думи?', display: `${a} – ${b}`, key: `mean:svr:${a}:${b}`, terms: ['синоними', 'сродни думи'],
        explain: syn ? 'Различни думи с близко значение — синоними.' : 'Общ корен — сродни думи.',
      });
    },
    'g1.word.meaning': (ctx) => {
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.emoji);
      const e = pickFree(ctx, pool);
      if (!e) return null;
      const wrong = ctx.rng.sample(pool.filter((x) => x !== e), 2);
      if (ctx.rng.chance(0.5)) {
        return choice(ctx.rng, e.word, wrong.map((x) => x.word), { question: 'Коя дума е за картинката?', display: e.emoji, displayStyle: 'emoji',
          key: `mean:pic:${e.word}`, words: [e.word], terms: ['дума'], explain: `${e.emoji} — ${e.word}.` });
      }
      return choice(ctx.rng, e.emoji, wrong.map((x) => x.emoji), { question: 'Коя картинка е за думата?', display: e.word, optionStyle: 'emoji',
        key: `mean:word:${e.word}`, words: [e.word], terms: ['дума'], explain: `${e.word} — ${e.emoji}.` });
    },
    'g2.dict.meaning': (ctx) => {
      const pool = ctx.lex.words.filter((e) => e.gloss);
      const e = pickFree(ctx, pool);
      if (!e) return null;
      const wrong = ctx.rng.sample(pool.filter((x) => x !== e), 2);
      if (ctx.rng.chance(0.5)) {
        return choice(ctx.rng, e.word, wrong.map((x) => x.word), { question: 'Коя дума има това значение?', display: e.gloss, key: `mean:gl:${e.word}`,
          words: [e.word], terms: ['дума'], explain: `${e.word}: ${e.gloss}` });
      }
      return choice(ctx.rng, e.gloss, wrong.map((x) => x.gloss), { question: 'Какво значи думата?', display: e.word, optionStyle: 'sentence', key: `mean:wg:${e.word}`,
        words: [e.word], terms: ['дума'], explain: `${e.word}: ${e.gloss}` });
    },
  },
};
