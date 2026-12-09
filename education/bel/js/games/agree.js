/*! edugraphica.org — BEL game · Съгласуване: the adjective form that fits the noun · PolyForm Noncommercial 1.0.0 */
import { choice, forGrade, pickFree, cap } from './util.js';
import { ADJ_FORM_BG } from './shared.js';
import { fullArticle } from './hunt.js';

const formOf = (a, k) => (k === 'm' ? a.word : a.adjective[k].w);

export const game = {
  id: 'agree',
  title: 'Съгласуване',
  icon: 'join_inner',
  modes: {
    'g2.adj.agreement': (ctx) => {
      const n = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill));
      const a = ctx.rng.pick(forGrade(ctx.lex.adjectives, ctx.skill));
      if (!n || !a) return null;
      const pl = n.noun.plural && ctx.rng.chance(0.3);
      const k = pl ? 'pl' : n.noun.gender;
      return choice(ctx.rng, formOf(a, k), ['m', 'f', 'n', 'pl'].filter((x) => x !== k).map((x) => formOf(a, x)), {
        question: 'Кое прилагателно име подхожда?', display: `_ ${pl ? n.noun.plural.w : n.word}`, key: `agree:${a.word}:${n.word}:${pl}`,
        words: [n.word], terms: ['прилагателно име', 'съществително име', 'род', 'число'],
        explain: 'Прилагателното е в същия род и число като съществителното: червен стол, червена маса, червено дърво, червени ябълки.',
      });
    },
    'g2.adj.gender_number': (ctx) => {
      const a = pickFree(ctx, forGrade(ctx.lex.adjectives, ctx.skill));
      if (!a) return null;
      const k = ctx.rng.pick(['m', 'f', 'n', 'pl']);
      return choice(ctx.rng, formOf(a, k), ['m', 'f', 'n', 'pl'].filter((x) => x !== k).map((x) => formOf(a, x)), {
        question: `Коя форма е в ${ADJ_FORM_BG[k]}?`, key: `agree:gn:${a.word}:${k}`, words: [a.word], terms: ['прилагателно име', 'род', 'число'],
        explain: '(той) червен, (тя) червена, (то) червено, (те) червени.',
      });
    },
    'g2.adj.vowel_drop': (ctx) => {
      const a = pickFree(ctx, ctx.lex.adjectives.filter((e) => /ъ[^ъаоуеиюя]$/.test(e.word)));
      if (!a) return null;
      const k = ctx.rng.pick(['f', 'n', 'pl']);
      const right = formOf(a, k);
      const pron = { f: 'тя е', n: 'то е', pl: 'те са' }[k];
      return choice(ctx.rng, right, [a.word + right.slice(-1)], {
        question: `${a.word} — ${pron} …`, key: `agree:drop:${a.word}:${k}`, words: [a.word], terms: ['прилагателно име'],
        explain: `${a.word} — ${formOf(a, 'f')}, ${formOf(a, 'n')}, ${formOf(a, 'pl')}: ъ изпада.`,
      });
    },
    'g3.adj.double_n': (ctx) => {
      const a = pickFree(ctx, ctx.lex.adjectives.filter((e) => /ен$/.test(e.word) && e.word.length > 4));
      if (!a) return null;
      const f = formOf(a, ctx.rng.pick(['f', 'n', 'pl']));
      const wrong = f.includes('нн') ? f.replace('нн', 'н') : f.replace(/н(?=[аои]$)/, 'нн');
      return choice(ctx.rng, f, [wrong], {
        question: `Как се пише? (${a.word})`, key: `agree:nn:${f}`, words: [a.word], terms: ['прилагателно име'],
        explain: 'Ако думата идва от дума с н (есен, камък → камен-), имаме две н: есенна, каменна. Иначе е едно: зимна.',
      });
    },
    'g3.adj.degrees': (ctx) => {
      const [x, y] = ctx.rng.sample(ctx.lex.nouns.filter((e) => e.noun.topic === 'animals' && fullArticle(e)), 2);
      const a = ctx.rng.pick(ctx.lex.adjectives.filter((e) => e.adjective.degrees && e.grade_min <= 2));
      if (!x || !a) return null;
      const f = formOf(a, x.noun.gender);
      const sup = ctx.rng.chance(0.4);
      return choice(ctx.rng, `${sup ? 'най' : 'по'}-${f}`, [`${sup ? 'по' : 'най'}-${f}`, f], {
        question: 'Коя дума подхожда?', display: sup ? `${cap(fullArticle(x))} е _ от всички.` : `${cap(fullArticle(x))} е _ от ${fullArticle(y)}.`,
        key: `agree:deg:${x.word}:${a.word}:${sup}`, words: [x.word], terms: ['степенувано прилагателно име'],
        explain: 'Когато сравняваме две неща — „по-“. Когато е повече от всички — „най-“.',
      });
    },
  },
};
