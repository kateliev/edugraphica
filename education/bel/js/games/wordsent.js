/*! edugraphica.org — BEL game · Дума или изречение: words, phrases, sentences, where a sentence ends · PolyForm Noncommercial 1.0.0 */
import { choice, forGrade, pickFree, tokens, isWord } from './util.js';
import { phrase } from './shared.js';

/** Two sentences run together without marks or capitals; tap the last word of the first one. */
function boundary(ctx, terms) {
  const [a, b] = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl' && s.text.split(' ').length <= 5), 2);
  const ta = tokens(a.text).filter(isWord), tb = tokens(b.text).filter(isWord);
  const lower = (w) => (ctx.lex.proper.some((p) => p.word === w) ? w : w.toLowerCase());
  const toks = [...ta.map(lower), ...tb.map(lower)];
  toks[0] = ta[0];
  return { kind: 'tapword', layout: 'sentence', tokens: toks, wrong: [ta.length - 1], fixes: { [ta.length - 1]: ta[ta.length - 1] + '.', [ta.length]: tb[0] },
    allowNone: false, single: true, question: 'Тук има две изречения без знаци. Докосни думата, с която свършва първото.',
    key: `ws:bound:${a.id}:${b.id}`, terms, explain: `${a.text} ${b.text}` };
}

export const game = {
  id: 'wordsent',
  title: 'Дума или изречение',
  icon: 'short_text',
  modes: {
    'g1.word.word_vs_sentence': (ctx) => {
      if (ctx.rng.chance(0.5)) {
        const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill));
        if (!e) return null;
        return choice(ctx.rng, 'дума', ['изречение'], { question: 'Какво е това?', display: e.word, key: `ws:wv:${e.word}`, words: [e.word], terms: ['дума', 'изречение'], explain: 'Една дума не е изречение.' });
      }
      const s = ctx.rng.pick(ctx.lex.sentences);
      return choice(ctx.rng, 'изречение', ['дума'], { question: 'Какво е това?', display: s.text, key: `ws:wv:${s.id}`, terms: ['дума', 'изречение'], explain: 'Изречението е от думи, казва нещо цяло и има знак в края.' });
    },
    'g2.sent.phrase_vs_sentence': (ctx) => {
      if (ctx.rng.chance(0.5)) {
        const p = phrase(ctx);
        if (!p) return null;
        return choice(ctx.rng, 'словосъчетание', ['изречение'], { question: 'Какво е това?', display: p.text, key: `ws:ph:${p.text}`, words: [p.noun], terms: ['словосъчетание', 'изречение'],
          explain: '„зелена трева“ е словосъчетание: не казва нещо цяло. „Тревата е зелена.“ е изречение.' });
      }
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => x.text.split(' ').length <= 5));
      return choice(ctx.rng, 'изречение', ['словосъчетание'], { question: 'Какво е това?', display: s.text, key: `ws:ph:${s.id}`, terms: ['словосъчетание', 'изречение'],
        explain: 'Изречението казва нещо цяло и има знак в края.' });
    },
    'g1.text.units': (ctx) => {
      const r = ctx.rng.int(3);
      if (r === 0) { const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill)); if (!e) return null; return choice(ctx.rng, 'дума', ['изречение', 'текст'], { question: 'Какво е това?', display: e.word, key: `ws:u:${e.word}`, words: [e.word], terms: ['дума', 'изречение', 'текст'], explain: 'Това е една дума.' }); }
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl'), 3);
      if (r === 1) return choice(ctx.rng, 'изречение', ['дума', 'текст'], { question: 'Какво е това?', display: ss[0].text, key: `ws:u:${ss[0].id}`, terms: ['дума', 'изречение', 'текст'], explain: 'Едно изречение: казва нещо и има знак в края.' });
      return choice(ctx.rng, 'текст', ['дума', 'изречение'], { question: 'Какво е това?', display: ss.map((s) => s.text).join(' '), key: `ws:u:${ss.map((s) => s.id).join(',')}`, terms: ['дума', 'изречение', 'текст'], explain: 'Няколко изречения едно след друго са текст.' });
    },
    'g1.sent.boundaries': (ctx) => boundary(ctx, ['изречение', 'текст']),
    'g2.sent.boundaries': (ctx) => boundary(ctx, ['изречение', 'текст']),
  },
};
