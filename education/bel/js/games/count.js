/*! edugraphica.org — BEL game · Броилка: count sounds, letters, syllables, words, sentences · PolyForm Noncommercial 1.0.0 */
import { soundCount, vowelCount } from '../core/bg.js';
import { choice, forGrade, pickFree, tokens, isWord } from './util.js';

function numbers(ctx, n, extra) {
  const wrong = ctx.rng.shuffle([n - 1, n + 1, n + 2].filter((x) => x >= 1)).slice(0, 2);
  return choice(ctx.rng, String(n), wrong.map(String), extra);
}

const UNSTRESSED_SAM = new Set(['съм', 'си', 'е', 'сме', 'сте', 'са']);

export const game = {
  id: 'count',
  title: 'Броилка',
  icon: 'calculate',
  modes: {
    'g1.phon.sound_letter': (ctx) => {
      const special = (w) => /^[яю]|[аъоуеиюя][яю]|щ|дж|дз/.test(w);
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => soundCount(e.word) !== null && e.word.length <= 7);
      const e = pickFree(ctx, ctx.rng.chance(0.6) ? pool.filter((x) => special(x.word)) : pool);
      if (!e) return null;
      const askSounds = ctx.rng.chance(0.7);
      const n = askSounds ? soundCount(e.word) : e.word.length;
      return numbers(ctx, n, {
        question: askSounds ? 'Колко звука чуваш в думата?' : 'Колко букви има думата?',
        display: e.emoji ? `${e.emoji} ${e.word}` : e.word,
        key: `count:${ctx.skill.id}:${e.word}:${askSounds}`, words: [e.word], terms: ['звук', 'буква'],
        explain: 'Звуковете чуваме, буквите виждаме. я и ю в началото на думата са два звука (й+а, й+у), щ е два звука (ш+т), дж е две букви за един звук.',
      });
    },
    'g1.phon.vowel_consonant': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((x) => x.word.length <= 8));
      if (!e) return null;
      return numbers(ctx, vowelCount(e.word), {
        question: 'Колко гласни звука има в думата?', display: e.word, key: `count:vc:${e.word}`, words: [e.word],
        terms: ['гласен и съгласен звук'], explain: 'Гласните звукове са а, ъ, о, у, е, и. Буквите я и ю също носят гласен звук.',
      });
    },
    'g1.syll.split': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.words, ctx.skill).filter((x) => x.syllables.length <= 5));
      if (!e) return null;
      return numbers(ctx, e.syllables.length, {
        question: 'Колко срички има думата?', display: e.word, key: `count:syl:${e.word}`, words: [e.word], terms: ['сричка'],
        explain: `Сричките са толкова, колкото са гласните: ${e.syllables.join('-')}.`,
      });
    },
    'g1.word.word_vs_sentence': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.sentences);
      const n = tokens(s.text).filter(isWord).length;
      return numbers(ctx, n, {
        question: 'Колко думи има в изречението?', display: s.text, key: `count:words:${s.id}`, terms: ['дума', 'изречение'],
        explain: 'Всяка дума в изречението е отделена с интервал, дори малките като „в“ и „на“.',
      });
    },
    'g1.text.units': (ctx) => {
      const n = 2 + ctx.rng.int(3);
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl'), n);
      return numbers(ctx, n, {
        question: 'Колко изречения има в текста?', display: ss.map((s) => s.text).join(' '),
        key: `count:sent:${ss.map((s) => s.id).join(',')}`, terms: ['изречение', 'текст'],
        explain: 'Всяко изречение започва с главна буква и завършва със знак: . ? !',
      });
    },
    'g2.phon.stressed_words': (ctx) => {
      const c = ctx.lex.closed.clitics || {};
      const set = new Set([...(c.prepositions || []), ...(c.conjunctions || []), ...(c.particles || []), ...(c.short_pronouns || []), ...UNSTRESSED_SAM]);
      const ok = ctx.lex.sentences.filter((s) => !/(^|[^а-я])(те|я|и|ти|си)([^а-я]|$)/i.test(s.text));
      const s = ctx.rng.pick(ok);
      const n = tokens(s.text).filter((t) => isWord(t) && set.has(t.toLowerCase())).length;
      if (!n) return null;
      return numbers(ctx, n, {
        question: 'Колко думи без ударение има в изречението?', display: s.text, key: `count:clitic:${s.id}`, terms: ['ударение'],
        explain: 'Без ударение са малките думички: предлози (в, на, с, за …), и, а, но, не, се, ли, е, са.',
      });
    },
  },
};
