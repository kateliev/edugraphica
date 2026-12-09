/*! edugraphica.org — BEL game · Семейство: find the groups, or the odd one out · PolyForm Noncommercial 1.0.0 */
import { choice, forGrade, sampleFree, uniq } from './util.js';

function groups(ctx, gs, extra) {
  if (!gs || gs.length < 2 || gs.some((g) => g.words.length < 2)) return null;
  const all = gs.flatMap((g) => g.words);
  if (uniq(all).length !== all.length) return null;
  return { kind: 'groups', groups: gs, words: [], cards: ctx.rng.shuffle(all), key: `fam:${ctx.skill.id}:${all.slice().sort().join('|')}`, ...extra };
}

function odd(ctx, inside, outside, extra) {
  if (!inside || inside.length < 3 || !outside) return null;
  return choice(ctx.rng, outside, inside, { key: `fam:odd:${ctx.skill.id}:${[...inside, outside].sort().join('|')}`, ...extra });
}

const TOP = { food: 'храна', animals: 'животни', nature: 'природа', home: 'у дома', things: 'вещи', town: 'в града' };
const POS_BG = { verb: 'глагол', noun: 'съществително име', adjective: 'прилагателно име' };

function topicOdd(ctx, emoji) {
  const [t, u] = ctx.rng.sample(Object.keys(TOP), 2);
  const pool = (x) => forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.topic === x && (!emoji || e.emoji));
  const ins = sampleFree(ctx, pool(t), 3), out = sampleFree(ctx, pool(u), 1);
  if (!ins || !out) return null;
  const show = (e) => (emoji ? `${e.emoji} ${e.word}` : e.word);
  return odd(ctx, ins.map(show), show(out[0]), { question: 'Коя дума не е от групата?', terms: ['дума'], words: [...ins, ...out].map((e) => e.word),
    explain: `${ins.map((e) => e.word).join(', ')} са ${TOP[t]}; ${out[0].word} не е.` });
}

function posOdd(ctx, pos) {
  const pool = forGrade(ctx.lex.words.filter((e) => !e.prefix && (e.pos !== 'noun' || e.noun.kind === 'common')), ctx.skill);
  const ins = sampleFree(ctx, pool.filter((e) => e.pos === pos), 3), out = sampleFree(ctx, pool.filter((e) => e.pos !== pos), 1);
  if (!ins || !out) return null;
  return odd(ctx, ins.map((e) => e.word), out[0].word, { question: `Коя дума не е ${POS_BG[pos]}?`, terms: ['част на речта', POS_BG[pos]],
    words: [...ins, ...out].map((e) => e.word), explain: `${ins.map((e) => e.word).join(', ')} са ${{ verb: 'глаголи', noun: 'съществителни имена', adjective: 'прилагателни имена' }[pos]}; ${out[0].word} не е.` });
}

export const game = {
  id: 'family',
  title: 'Семейство',
  icon: 'workspaces',
  modes: {
    'g3.morph.related_words': (ctx) => {
      const fs = ctx.rng.sample(ctx.lex.families.filter((f) => f.root && f.words.length >= 3), 3);
      const roots = fs.map((f) => f.root.split('|'));
      if (roots.some((r, i) => roots.some((q, j) => i !== j && r.some((x) => q.some((y) => x.includes(y) || y.includes(x)))))) return null;
      return groups(ctx, fs.map((f) => ({ label: `корен ${f.root.split('|')[0]}`, words: ctx.rng.sample(f.words, 3) })),
        { question: 'Намери трите семейства от сродни думи.', terms: ['сродни думи', 'корен'], explain: 'Сродните думи имат общ корен и близко значение.' });
    },
    'g3.morph.root': (ctx) => {
      const f = ctx.rng.pick(ctx.lex.families.filter((x) => x.root && x.words.length >= 3));
      const roots = f.root.split('|');
      const out = ctx.rng.pick(ctx.lex.words.filter((e) => !f.words.includes(e.word) && e.word[0] === f.words[0][0] && !roots.some((r) => e.word.includes(r))));
      if (!out) return null;
      return odd(ctx, ctx.rng.sample(f.words, 3), out.word, { question: 'Коя дума няма същия корен?', terms: ['корен'],
        explain: `${f.words.slice(0, 3).join(', ')} имат корен „${roots[0]}“. „${out.word}“ — не.` });
    },
    'g3.lex.synonyms': (ctx) => groups(ctx, ctx.rng.sample(ctx.lex.synonyms, 4).map((g) => ({ label: 'синоними', words: ctx.rng.sample(g.words, 2) })),
      { question: 'Свържи думите с близко значение по двойки.', terms: ['синоними'], explain: 'Синонимите са думи с близко значение: смел – храбър.' }),
    'g3.lex.synonyms_vs_related': (ctx) => {
      const syn = ctx.rng.sample(ctx.lex.synonyms, 2).map((g) => ({ label: 'синоними', words: ctx.rng.sample(g.words, 2) }));
      const fam = ctx.rng.sample(ctx.lex.families, 2).map((g) => ({ label: 'сродни думи', words: ctx.rng.sample(g.words, 2) }));
      return groups(ctx, [...syn, ...fam], { question: 'Свържи по двойки: синоними или сродни думи.', terms: ['синоними', 'сродни думи'],
        explain: 'Синонимите са различни думи с близко значение. Сродните имат общ корен.' });
    },
    'g2.phon.narrow_wide': (ctx) => groups(ctx, [['а', 'ъ'], ['о', 'у'], ['е', 'и']].map((w) => ({ label: `${w[0]} – ${w[1]}`, words: w })),
      { question: 'Свържи всяка широка гласна с нейната тясна двойка.', terms: ['тесни и широки гласни'], explain: 'Двойките са а–ъ, о–у, е–и.' }),
    'g2.phon.voiced_voiceless': (ctx) => groups(ctx, ctx.rng.sample([['б', 'п'], ['в', 'ф'], ['г', 'к'], ['д', 'т'], ['ж', 'ш'], ['з', 'с'], ['дж', 'ч'], ['дз', 'ц']], 4)
      .map((w) => ({ label: `${w[0]} – ${w[1]}`, words: w })), { question: 'Свържи звучната съгласна с беззвучната ѝ двойка.', terms: ['звучни и беззвучни съгласни'],
      explain: 'б–п, в–ф, г–к, д–т, ж–ш, з–с, дж–ч, дз–ц.' }),
    'g2.noun.number': (ctx) => {
      const ns = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.plural), 4);
      if (!ns) return null;
      return groups(ctx, ns.map((e) => ({ label: `${e.word} – ${e.noun.plural.w}`, words: [e.word, e.noun.plural.w] })),
        { question: 'Свържи единствено с множествено число.', terms: ['число'], words: ns.map((e) => e.word), explain: 'Едно нещо — много неща: котка – котки.' });
    },
    'g2.noun.diminutive': (ctx) => {
      const ns = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.diminutive), 4);
      if (!ns) return null;
      return groups(ctx, ns.map((e) => ({ label: `${e.word} – ${e.noun.diminutive.w}`, words: [e.word, e.noun.diminutive.w] })),
        { question: 'Свържи думата с умалителното ѝ име.', terms: ['умалително съществително име'], words: ns.map((e) => e.word), explain: 'стол – столче, котка – котенце.' });
    },
    'g2.pos.three_parts': (ctx) => {
      const ps = ['verb', 'noun', 'adjective'];
      const pool = forGrade(ctx.lex.words.filter((e) => !e.prefix && (e.pos !== 'noun' || e.noun.kind === 'common')), ctx.skill);
      const picks = ps.map((p) => sampleFree(ctx, pool.filter((e) => e.pos === p), 3));
      if (picks.some((x) => !x)) return null;
      return groups(ctx, ps.map((p, i) => ({ label: POS_BG[p], words: picks[i].map((e) => e.word) })),
        { question: 'Намери трите групи: глаголи, съществителни, прилагателни.', terms: ['част на речта', 'глагол', 'съществително име', 'прилагателно име'],
          words: picks.flat().map((e) => e.word), explain: 'Глагол — какво прави? Съществително — кой? какво? Прилагателно — какъв?' });
    },
    'g2.sent.phrase_vs_sentence': (ctx) => {
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl' && s.text.split(' ').length <= 4), 3).map((s) => s.text);
      const ns = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 3);
      if (!ns) return null;
      const ph = ns.map((n) => { const a = ctx.rng.pick(ctx.lex.adjectives); return `${n.noun.gender === 'm' ? a.word : a.adjective[n.noun.gender].w} ${n.word}`; });
      return groups(ctx, [{ label: 'изречения', words: ss }, { label: 'словосъчетания', words: ph }],
        { question: 'Раздели на изречения и словосъчетания.', terms: ['изречение', 'словосъчетание'], words: ns.map((e) => e.word),
          explain: 'Изречението казва нещо цяло и има знак в края.' });
    },
    'g3.sent.imperative': (ctx) => {
      const ks = ctx.rng.sample(['заповед', 'молба', 'съвет', 'забрана'], 2);
      return groups(ctx, ks.map((k) => ({ label: k, words: ctx.rng.sample(ctx.lex.sentences.filter((s) => s.imper_kind === k), 2).map((s) => s.text) })),
        { question: `Раздели подбудителните изречения: ${ks.join(' или ')}.`, terms: ['подбудително изречение'], explain: 'Молбата — „моля“. Забраната — „не“.' });
    },
    'g3.sent.four_types': (ctx) => {
      const ts = ctx.rng.sample(['decl', 'interrog', 'excl', 'imper'], 2);
      const BG = { decl: 'съобщителни', interrog: 'въпросителни', excl: 'възклицателни', imper: 'подбудителни' };
      return groups(ctx, ts.map((t) => ({ label: BG[t], words: ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === t), 2).map((s) => s.text) })),
        { question: `Раздели изреченията: ${ts.map((t) => BG[t]).join(' и ')}.`, terms: ['съобщително изречение', 'въпросително изречение', 'възклицателно изречение', 'подбудително изречение'],
          explain: 'Помисли каква е целта: да каже, да пита, да изрази чувство или да подбуди.' });
    },
    'g1.word.meaning': (ctx) => topicOdd(ctx, true),
    'g2.dict.meaning': (ctx) => topicOdd(ctx, false),
    'g1.text.communication': (ctx) => {
      const sit = ctx.lex.situations;
      const words = ctx.rng.chance(0.5);
      const ins = ctx.rng.sample(sit.filter((s) => (s.language === 'езиково') === words), 3).map((s) => s.what);
      const out = ctx.rng.pick(sit.filter((s) => (s.language === 'езиково') !== words)).what;
      return odd(ctx, ins, out, { question: words ? 'Кое е без думи?' : 'Кое е с думи?', terms: ['общуване'],
        explain: 'Общуваме с думи (говорим, пишем) и без думи (жест, усмивка, поглед).' });
    },
    'g2.noun.proper_common': (ctx) => {
      const ins = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 3), out = sampleFree(ctx, ctx.lex.proper, 1);
      if (!ins || !out) return null;
      return odd(ctx, ins.map((e) => e.word.toUpperCase()), out[0].word.toUpperCase(), { question: 'Коя дума е собствено име?',
        terms: ['съществително собствено име'], words: [...ins, ...out].map((e) => e.word), explain: `${out[0].word} е име на един определен човек, място или животно.` });
    },
    'g2.pos.verb': (ctx) => posOdd(ctx, 'verb'),
    'g2.pos.noun': (ctx) => posOdd(ctx, 'noun'),
    'g2.pos.adjective': (ctx) => posOdd(ctx, 'adjective'),
    'g2.noun.gender': (ctx) => {
      const [g, h] = ctx.rng.sample(['m', 'f', 'n'], 2);
      const ins = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.gender === g), 3);
      const out = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.gender === h), 1);
      if (!ins || !out) return null;
      const BG = { m: 'мъжки', f: 'женски', n: 'среден' };
      return odd(ctx, ins.map((e) => e.word), out[0].word, { question: 'Коя дума е в друг род?', terms: ['род', 'съществително име'],
        words: [...ins, ...out].map((e) => e.word), explain: `${ins.map((e) => e.word).join(', ')} са в ${BG[g]} род; ${out[0].word} е в ${BG[h]} род.` });
    },
    'g3.pron.person_number': (ctx) => {
      const pr = ctx.lex.closed.pronouns || [];
      const p = ctx.rng.pick([1, 2, 3]);
      const ins = pr.filter((x) => x.person === 3).map((x) => x.word);
      if (p !== 3) {
        const same = pr.filter((x) => x.person === p).map((x) => x.word);
        const out = ctx.rng.pick(pr.filter((x) => x.person !== p)).word;
        return choice(ctx.rng, out, same, { question: 'Кое местоимение е в друго лице?', key: `fam:pp:${p}:${out}`, terms: ['лично местоимение', 'лице'],
          explain: '1 лице — аз, ние. 2 лице — ти, вие. 3 лице — той, тя, то, те.' });
      }
      return odd(ctx, ctx.rng.sample(ins, 3), ctx.rng.pick(['аз', 'ти', 'ние', 'вие']), { question: 'Кое местоимение не е в 3 лице?', terms: ['лично местоимение', 'лице'],
        explain: '3 лице — той, тя, то, те.' });
    },
  },
};
