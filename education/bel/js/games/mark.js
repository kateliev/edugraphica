/*! edugraphica.org — BEL game · Знакът накрая: end marks and sentence types · PolyForm Noncommercial 1.0.0 */
import { choice } from './util.js';
import { sentenceBody, TYPE_BG } from './shared.js';
import { subjectVerb } from './hunt.js';

const pickS = (ctx, types) => ctx.rng.pick(ctx.lex.sentences.filter((s) => types.includes(s.type)));
const MARK_OF = { decl: '.', interrog: '?', excl: '!' };

function endMark(ctx, types, terms, explain) {
  const s = pickS(ctx, types);
  return choice(ctx.rng, MARK_OF[s.type], ['.', '?', '!'].filter((m) => m !== MARK_OF[s.type]), {
    question: 'Кой знак слагаме в края?', display: sentenceBody(s.text) + ' _', key: `mark:${ctx.skill.id}:${s.id}`, terms, explain, optionStyle: 'mark',
  });
}

function typeOf(ctx, types, terms, explain, withMark = true) {
  const s = pickS(ctx, types);
  return choice(ctx.rng, TYPE_BG[s.type], types.filter((t) => t !== s.type).map((t) => TYPE_BG[t]), {
    question: 'Какво е изречението?', display: withMark ? s.text : sentenceBody(s.text), key: `mark:type:${ctx.skill.id}:${s.id}`, terms, explain,
  });
}

function whichOne(ctx, type, others, question, terms, explain) {
  const right = pickS(ctx, [type]);
  const wrong = ctx.rng.sample(ctx.lex.sentences.filter((s) => others.includes(s.type)), 2);
  return choice(ctx.rng, right.text, wrong.map((s) => s.text), { question, key: `mark:which:${ctx.skill.id}:${right.id}`, terms, explain, optionStyle: 'sentence' });
}

export const game = {
  id: 'mark',
  title: 'Знакът накрая',
  icon: 'priority_high',
  modes: {
    'g1.punct.end_marks': (ctx) => endMark(ctx, ['decl', 'interrog', 'excl'], ['изречение'], 'Казваме нещо — точка. Питаме — ?. Чувство, вик — !.'),
    'g1.sent.boundaries': (ctx) => endMark(ctx, ['decl', 'interrog'], ['изречение'], 'Всяко изречение завършва със знак.'),
    'g2.sent.boundaries': (ctx) => endMark(ctx, ['decl', 'interrog', 'excl'], ['изречение'], 'Всяко изречение завършва със знак: . ? !'),
    'g1.sent.purpose': (ctx) => {
      const right = pickS(ctx, ['interrog']);
      const wrong = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl'), 2);
      return choice(ctx.rng, sentenceBody(right.text), wrong.map((s) => sentenceBody(s.text)), {
        question: 'Кое изречение пита?', key: `mark:asks:${right.id}`, terms: ['изречение'], optionStyle: 'sentence',
        explain: 'Изречението, което пита, има въпросителна дума (къде, кой, защо …) или „ли“, и завършва с ?.',
      });
    },
    'g2.punct.decl_interrog': (ctx) => {
      const s = pickS(ctx, ['decl', 'interrog']);
      return choice(ctx.rng, MARK_OF[s.type], [s.type === 'decl' ? '?' : '.'], {
        question: 'Точка или въпросителен знак?', display: sentenceBody(s.text) + ' _', key: `mark:di:${s.id}`, optionStyle: 'mark',
        terms: ['точка', 'въпросителен знак'], explain: 'Съобщителното изречение завършва с точка, въпросителното — с въпросителен знак.',
      });
    },
    'g2.sent.decl_interrog': (ctx) => typeOf(ctx, ['decl', 'interrog'], ['съобщително изречение', 'въпросително изречение'], 'Съобщителното казва нещо. Въпросителното пита.'),
    'g2.sent.question_forms': (ctx) => {
      const sv = subjectVerb(ctx);
      const [n, v] = sv.text.slice(0, -1).split(' ');
      return choice(ctx.rng, `${n} ${v} ли?`, [`Ли ${n.toLowerCase()} ${v}?`, `${n} ли ${v}.`], {
        question: `Как питаме с „ли“? (${sv.text})`, key: `mark:li:${sv.text}`, words: [sv.noun.word], optionStyle: 'sentence',
        terms: ['въпросително изречение'], explain: '„ли“ стои след думата, за която питаме, и никога в началото. Въпросът завършва с ?.',
      });
    },
    'g3.sent.exclamatory': (ctx) => whichOne(ctx, 'excl', ['decl', 'interrog'], 'Кое изречение е възклицателно?', ['възклицателно изречение'], 'Възклицателното изречение изразява чувство и завършва с !.'),
    'g3.sent.imperative': (ctx) => {
      const s = pickS(ctx, ['imper']);
      const kinds = ['заповед', 'молба', 'съвет', 'забрана'];
      return choice(ctx.rng, s.imper_kind, kinds.filter((k) => k !== s.imper_kind), {
        question: 'Какво изразява подбудителното изречение?', display: s.text, key: `mark:imp:${s.id}`, terms: ['подбудително изречение'],
        explain: 'Молбата има „моля“. Забраната има „не“. Съветът казва какво е добре. Заповедта казва какво трябва да се направи веднага.',
      });
    },
    'g3.sent.four_types': (ctx) => typeOf(ctx, ['decl', 'interrog', 'excl', 'imper'], ['съобщително изречение', 'въпросително изречение', 'възклицателно изречение', 'подбудително изречение'],
      'Съобщително — казва. Въпросително — пита. Възклицателно — чувство. Подбудително — кара някого да направи нещо.'),
    'g3.punct.excl_imper': (ctx) => {
      if (ctx.rng.chance(0.5)) return endMark(ctx, ['excl', 'decl'], ['удивителен знак'], 'Възклицателното изречение завършва с удивителен знак.');
      const s = pickS(ctx, ['imper']);
      return choice(ctx.rng, '?', ['.', '!'], {
        question: 'Подбудително изречение. Кой знак НЕ може да стои в края?', display: sentenceBody(s.text) + ' _', key: `mark:impend:${s.id}`, optionStyle: 'mark',
        terms: ['подбудително изречение', 'удивителен знак'], explain: 'Подбудителното изречение завършва с точка или с удивителен знак, но не с въпросителен.',
      });
    },
  },
};
