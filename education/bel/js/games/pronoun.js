/*! edugraphica.org — BEL game · Замени с местоимение: personal pronouns and the verb съм · PolyForm Noncommercial 1.0.0 */
import { choice, forGrade, pickFree, cap } from './util.js';

const PR = ['аз', 'ти', 'той', 'тя', 'то', 'ние', 'вие', 'те'];
const PERSON = ['аз', 'ти', 'той', 'ние', 'вие', 'те'];

export const game = {
  id: 'pron',
  title: 'Замени с местоимение',
  icon: 'person',
  modes: {
    'g3.pron.usage': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => x.pronoun_swaps?.length));
      const sw = s.pronoun_swaps[0];
      const wrong = ctx.rng.sample(['той', 'тя', 'то', 'те', 'ние'].filter((p) => p !== sw.pronoun), 2);
      return choice(ctx.rng, sw.pronoun, wrong, {
        question: 'С кое лично местоимение заменяме подчертаните думи?', display: s.text, highlight: sw.phrase, key: `pron:use:${s.id}`,
        terms: ['лично местоимение'], explain: `${sw.phrase} → ${sw.pronoun}. Мъжки род — той, женски — тя, среден — то, много — те.`,
      });
    },
    'g3.pos.aux_sam': (ctx) => {
      const sam = ctx.lex.closed.sam || {};
      const p = ctx.rng.pick(PERSON);
      const right = sam[p];
      return choice(ctx.rng, right, ctx.rng.sample([...new Set(Object.values(sam))].filter((x) => x !== right), 2), {
        question: 'Коя форма на „съм“ подхожда?', display: `${cap(p)} _ тук.`, key: `pron:sam:${p}`, terms: ['спомагателен глагол съм'],
        explain: 'аз съм, ти си, той е, ние сме, вие сте, те са.',
      });
    },
    'g3.pron.person_number': (ctx) => {
      const pr = ctx.lex.closed.pronouns || [];
      const p = ctx.rng.pick(pr);
      const NUM = { sg: 'единствено число', pl: 'множествено число' };
      const right = p.word;
      const wrong = ctx.rng.sample(pr.filter((x) => x.person !== p.person || x.number !== p.number).map((x) => x.word), 2);
      return choice(ctx.rng, right, wrong, {
        question: `Кое местоимение е в ${p.person} лице, ${NUM[p.number]}?`,
        key: `pron:pn:${p.word}`, terms: ['лично местоимение', 'лице', 'число'],
        explain: '1 лице — аз, ние. 2 лице — ти, вие. 3 лице — той, тя, то, те.',
      });
    },
    'g3.verb.person': (ctx) => {
      const v = pickFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((x) => !x.prefix));
      if (!v) return null;
      const i = ctx.rng.int(6);
      const form = v.verb.present[i].w;
      const right = PERSON[i];
      const wrong = ctx.rng.sample(PERSON.filter((p, j) => v.verb.present[j].w !== form), 2);
      return choice(ctx.rng, right, wrong, {
        question: 'Кой върши действието?', display: `_ ${form}`, key: `pron:verb:${form}`, words: [v.word], terms: ['глагол', 'лице'],
        explain: `${PERSON.map((p, j) => `${p} ${v.verb.present[j].w}`).join(', ')}.`,
      });
    },
    'g3.pron.polite': (ctx) => {
      const [who, polite] = ctx.rng.pick([['на учителката', true], ['на брат си', false], ['на директора', true], ['на приятелката си', false], ['на лекаря', true], ['на баба си', false]]);
      return choice(ctx.rng, polite ? 'Вие' : 'ти', polite ? ['ти', 'вие'] : ['Вие', 'вие'], {
        question: `Пишеш писмо ${who}. Как се обръщаш?`, key: `pron:pol:${who}`, terms: ['лично местоимение'],
        explain: 'На възрастен, когото уважаваме, пишем учтиво „Вие“ с главна буква. На близки и деца — „ти“.',
      });
    },
    'g3.pos.pronoun': (ctx) => {
      const ns = ctx.rng.sample(ctx.lex.nouns, 2).map((e) => e.word);
      const p = ctx.rng.pick(PR);
      return choice(ctx.rng, p, ns, { question: 'Коя дума е лично местоимение?', key: `pron:pick:${p}:${ns.join(',')}`, terms: ['лично местоимение'],
        explain: 'Личните местоимения стоят на мястото на имена: аз, ти, той, тя, то, ние, вие, те.' });
    },
    'g2.noun.gender': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill));
      if (!e) return null;
      const right = { m: 'той', f: 'тя', n: 'то' }[e.noun.gender];
      return choice(ctx.rng, right, ['той', 'тя', 'то'].filter((x) => x !== right), { question: 'Как казваме за него?', display: `${e.emoji || ''} ${e.word} — _`.trim(),
        key: `pron:g:${e.word}`, words: [e.word], terms: ['род'], explain: 'Той — мъжки род, тя — женски род, то — среден род.' });
    },
    'g2.verb.number': (ctx) => {
      const v = pickFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((x) => !x.prefix));
      if (!v) return null;
      const pl = ctx.rng.chance(0.5);
      const form = v.verb.present[pl ? 5 : 2].w;
      return choice(ctx.rng, pl ? 'те' : 'той', [pl ? 'той' : 'те'], { question: 'Един или много?', display: `_ ${form}`, key: `pron:num:${form}`,
        words: [v.word], terms: ['глагол', 'число'], explain: `той ${v.verb.present[2].w} (един), те ${v.verb.present[5].w} (много).` });
    },
  },
};
