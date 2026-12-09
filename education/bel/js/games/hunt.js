/*! edugraphica.org — BEL game · Ловец на грешки: find 0–2 mistakes, or say there are none · PolyForm Noncommercial 1.0.0 */
import { VOWELS, ALPHABET, withStress, VOICED_TO_VOICELESS, VOICELESS_TO_VOICED } from '../core/bg.js';
import { articled } from '../core/data.js';
import { forGrade, sampleFree, tokens, isWord, uniq, cap, allForms } from './util.js';
import { badHyphen, joinedClitic } from './shared.js';
import { POLITE } from './gap.js';

const howMany = (rng, max = 2) => { const r = rng.next(); return r < 0.2 ? 0 : r < 0.75 || max < 2 ? 1 : 2; };

/** A tap item over a list of words: pairs [{right, wrong, word}]; 0–2 of them shown wrong. */
function wordList(ctx, pairs, extra, n = 4) {
  if (!pairs || pairs.length < n) return null;
  const ps = ctx.rng.sample(pairs, n);
  const k = Math.min(howMany(ctx.rng), ps.filter((p) => p.wrong).length);
  const bad = new Set(ctx.rng.sample(ps.map((p, i) => i).filter((i) => ps[i].wrong), k));
  const toks = ps.map((p, i) => (bad.has(i) ? p.wrong : p.right));
  const fixes = Object.fromEntries([...bad].map((i) => [i, ps[i].right]));
  return {
    kind: 'tapword', layout: 'list', tokens: toks, wrong: [...bad].sort(), fixes, allowNone: true,
    key: `hunt:${ctx.skill.id}:${ps.map((p) => p.right).sort().join('|')}:${[...bad].length}`,
    words: uniq(ps.map((p) => p.word).filter(Boolean)), ...extra,
  };
}

/** A tap item over a sentence with injected mistakes. */
function sentenceItem(ctx, text, injectors, extra) {
  let toks = tokens(text);
  const k = Math.min(howMany(ctx.rng, injectors.length), injectors.length);
  const fixes = {};
  let wrong = [];
  for (const inj of ctx.rng.sample(injectors, k)) {
    const r = inj(ctx, toks, wrong);
    if (!r) continue;
    toks = r.tokens; wrong = r.wrong; Object.assign(fixes, r.fixes);
  }
  return {
    kind: 'tapword', layout: 'sentence', tokens: toks, wrong: wrong.sort((a, b) => a - b), fixes, allowNone: true,
    key: `hunt:${ctx.skill.id}:${text}:${wrong.length}`, ...extra,
  };
}

// --- injectors: (ctx, tokens, alreadyWrong) -> {tokens, wrong, fixes} | null -----------------------
const lastWordIdx = (t) => t.length - 1;
export const INJECT = {
  endMark(ctx, t, wrong) {
    const i = lastWordIdx(t);
    if (wrong.includes(i) || !/^[.!?]$/.test(t[i])) return null;
    const right = t[i];
    const w = ctx.rng.pick(['.', '?', '!'].filter((m) => m !== right && !(right === '!' && m === '.') && !(right === '.' && m === '!')));
    const nt = t.slice(); nt[i] = w;
    return { tokens: nt, wrong: [...wrong, i], fixes: { [i]: right } };
  },
  capitalStart(ctx, t, wrong) {
    if (wrong.includes(0) || !isWord(t[0])) return null;
    const nt = t.slice(); nt[0] = t[0].toLowerCase();
    return nt[0] === t[0] ? null : { tokens: nt, wrong: [...wrong, 0], fixes: { 0: t[0] } };
  },
  capitalName(ctx, t, wrong) {
    const names = new Set(ctx.lex.proper.map((e) => e.word));
    const idx = t.map((x, i) => i).filter((i) => i > 0 && !wrong.includes(i) && names.has(t[i]));
    if (!idx.length) return null;
    const i = ctx.rng.pick(idx); const nt = t.slice(); nt[i] = t[i].toLowerCase();
    return { tokens: nt, wrong: [...wrong, i], fixes: { [i]: t[i] } };
  },
  clitic(ctx, t, wrong) {
    const c = ctx.lex.closed.clitics || {};
    const before = new Set([...(c.prepositions || []), 'не', 'се']);
    const spots = t.map((x, i) => i).filter((i) => before.has(t[i].toLowerCase()) && isWord(t[i + 1] || '') && !wrong.includes(i) && !wrong.includes(i + 1));
    if (!spots.length) return null;
    const i = ctx.rng.pick(spots);
    const nt = [...t.slice(0, i), t[i] + t[i + 1], ...t.slice(i + 2)];
    const shift = (j) => (j > i ? j - 1 : j);
    return { tokens: nt, wrong: [...wrong.map(shift), i], fixes: { [i]: `${t[i]} ${t[i + 1]}` } };
  },
  spelling(kinds) {
    return (ctx, t, wrong) => {
      const spots = [];
      t.forEach((x, i) => {
        if (wrong.includes(i) || !isWord(x)) return;
        const lo = x.toLowerCase();
        for (const c of ctx.lex.checks) {
          if (!kinds.includes(c.kind) || c.heard === undefined || c.heard === '') continue;
          if (lo === c.form || (lo.startsWith(c.form) && lo.length - c.form.length <= 3 && c.kind !== 'final')) spots.push([i, c]);
        }
      });
      if (!spots.length) return null;
      const [i, c] = ctx.rng.pick(spots);
      const x = t[i];
      const bad = x.slice(0, c.at) + (x[c.at] === x[c.at].toUpperCase() ? c.heard.toUpperCase() : c.heard) + x.slice(c.at + 1);
      const nt = t.slice(); nt[i] = bad;
      return { tokens: nt, wrong: [...wrong, i], fixes: { [i]: x } };
    };
  },
};

// --- simple generated sentences -----------------------------------------------------------------
const PEOPLE = new Set(['майка', 'баба', 'сестра', 'брат', 'дядо', 'татко', 'дете', 'бебе', 'момче', 'момиче', 'приятел', 'учител', 'ученик', 'лекар', 'готвач']);
const ANIMAL_VERBS = ['тичам', 'скачам', 'спя', 'ям', 'пия', 'гледам', 'слушам', 'играя'];

export function fullArticle(e) {
  if (e.noun.gender === 'f' || e.noun.gender === 'n') return articled(e);
  const s = e.noun.article_short?.w;
  if (!s) return null;
  return s.slice(0, -1) + (s.endsWith('я') ? 'ят' : 'ът');
}

/** "Котката спи." — subject + verb; returns {text, nounIdx, verbIdx, noun, verb}. */
export function subjectVerb(ctx) {
  const pool = ctx.lex.nouns.filter((e) => (PEOPLE.has(e.word) || e.noun.topic === 'animals') && fullArticle(e));
  const n = ctx.rng.pick(pool);
  const verbs = PEOPLE.has(n.word) ? ctx.lex.verbs.filter((v) => !v.prefix && !['лая', 'летя'].includes(v.word)) : ctx.lex.verbs.filter((v) => ANIMAL_VERBS.includes(v.word));
  const v = ctx.rng.pick(verbs);
  return { text: `${cap(fullArticle(n))} ${v.verb.present[2].w}.`, noun: n, verb: v };
}

/** "Водата е студена." — subject + е + adjective; returns {text, noun, adj}. */
export function subjectAdj(ctx, noun) {
  const n = noun || ctx.rng.pick(ctx.lex.nouns.filter((e) => fullArticle(e)));
  const a = ctx.rng.pick(ctx.lex.adjectives.filter((x) => x.grade_min <= 2));
  const f = n.noun.gender === 'm' ? a.word : a.adjective[n.noun.gender].w;
  return { text: `${cap(fullArticle(n))} е ${f}.`, noun: n, adj: a, form: f };
}

function posTap(ctx, pos, question, terms, explain) {
  const parts = [];
  if (pos === 'verb') parts.push(subjectVerb(ctx), subjectVerb(ctx));
  else if (pos === 'adjective') parts.push(subjectAdj(ctx), subjectVerb(ctx));
  else parts.push(ctx.rng.chance(0.5) ? subjectAdj(ctx) : subjectVerb(ctx), subjectVerb(ctx));
  const toks = tokens(parts.map((p) => p.text).join(' '));
  const want = [];
  toks.forEach((t, i) => {
    if (!isWord(t)) return;
    const lo = t.toLowerCase();
    if (pos === 'verb' && parts.some((p) => p.verb && p.verb.verb.present[2].w === lo)) want.push(i);
    if (pos === 'noun' && parts.some((p) => lo === fullArticle(p.noun))) want.push(i);
    if (pos === 'adjective' && parts.some((p) => p.adj && p.form === lo)) want.push(i);
  });
  const nouns = parts.map((p) => p.noun.word);
  if (!want.length || new Set(nouns).size < nouns.length || nouns.some((w) => ctx.used.has(w))) return null;
  return {
    kind: 'tapword', layout: 'sentence', tokens: toks, wrong: want, fixes: {}, allowNone: false, question, terms, explain,
    key: `hunt:pos:${pos}:${toks.join(' ')}`, words: nouns,
  };
}

function checkPairs(ctx, kinds) {
  return ctx.lex.checks.filter((c) => kinds.includes(c.kind) && c.heard !== undefined && c.heard !== '' && (c.entry.grade_min || 1) <= ctx.skill.grade)
    .map((c) => ({ right: c.form, wrong: c.form.slice(0, c.at) + c.heard + c.form.slice(c.at + 1), word: c.entry.word }));
}
const clusterPairs = (ctx) => ctx.lex.checks.filter((c) => c.kind === 'cluster')
  .map((c) => ({ right: c.form, wrong: c.form.slice(0, c.at) + c.form.slice(c.at + 1), word: c.entry.word }));

const SPECIAL_SUBS = [[/я/, 'йа'], [/ю/, 'йу'], [/щ/, 'шт'], [/ьо/, 'йо'], [/(?<=[аъоуеи])йо|^йо/, 'ьо'], [/дж/, 'ж'], [/й(?!о)/, 'и']];
function specialPairs(ctx, res) {
  const out = [];
  const forms = [...allForms(ctx.lex), ...ctx.lex.proper.map((e) => ({ w: e.word, e }))].filter((x) => (x.e.grade_min || 1) <= ctx.skill.grade);
  for (const { w, e } of forms) {
    for (const [re, sub] of res) if (re.test(w.toLowerCase())) out.push({ right: w, wrong: w.toLowerCase().replace(re, sub).replace(/^./, (c) => (w[0] === w[0].toUpperCase() ? c.toUpperCase() : c)), word: e.word });
  }
  return out;
}

const SPELL_EXPLAIN = 'Провери с друга дума: гласната — под ударение (вода → води), съгласната — пред гласна (хляб → хлябове).';

export const game = {
  id: 'hunt',
  title: 'Ловец на грешки',
  icon: 'bug_report',
  modes: {
    'g1.phon.sound_letter': (ctx) => wordList(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.word.length >= 4).map((e) => {
      const i = 1 + ctx.rng.int(e.word.length - 2);
      return { right: e.word, wrong: e.word.slice(0, i) + e.word.slice(i + 1), word: e.word };
    }), { question: 'Има ли дума, в която липсва буква? Докосни я.', terms: ['буква', 'звук'], explain: 'Казвай думата бавно, звук по звук, и пиши буква за всеки звук.' }),

    'g1.phon.vowel_consonant': (ctx) => {
      const e = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((x) => x.word.length >= 4 && x.word.length <= 8), 1)?.[0];
      if (!e) return null;
      const letters = [...e.word];
      return { kind: 'tapword', layout: 'letters', tokens: letters, wrong: letters.map((c, i) => i).filter((i) => VOWELS.has(letters[i])), fixes: {},
        allowNone: false, question: 'Докосни всички гласни.', key: `hunt:vowels:${e.word}`, words: [e.word], terms: ['гласен и съгласен звук'],
        explain: 'Гласните са а, ъ, о, у, е, и, я, ю.' };
    },

    'g1.letter.upper_lower': (ctx) => {
      const ls = ctx.rng.sample(ALPHABET.filter((c) => c !== 'ь' && c !== 'ъ'), 6).map((c) => (ctx.rng.chance(0.5) ? c.toUpperCase() : c));
      const want = ls.map((c, i) => i).filter((i) => ls[i] === ls[i].toUpperCase());
      if (!want.length) return null;
      return { kind: 'tapword', layout: 'letters', tokens: ls, wrong: want, fixes: {}, allowNone: false, question: 'Докосни главните букви.',
        key: `hunt:caps:${ls.join('')}`, terms: ['главна и малка буква'], explain: 'Главните букви са големите: А, Б, В.' };
    },

    'g1.letter.alphabet_order': (ctx) => {
      const letters = ALPHABET.filter((c) => c !== 'ь');
      const i = ctx.rng.int(letters.length - 5);
      const seq = letters.slice(i, i + 5);
      const k = 1 + ctx.rng.int(3);
      const bad = ctx.rng.pick(letters.filter((c) => !seq.includes(c)));
      const toks = seq.slice(); toks[k] = bad;
      return { kind: 'tapword', layout: 'letters', tokens: toks, wrong: [k], fixes: { [k]: seq[k] }, allowNone: false,
        question: 'Коя буква не е на мястото си?', key: `hunt:abc:${seq.join('')}:${k}`, terms: ['азбука'], explain: `В азбуката е: ${seq.join(', ')}.` };
    },

    'g1.phon.y_vs_i': (ctx) => wordList(ctx, specialPairs(ctx, [SPECIAL_SUBS[6]]), { question: 'Има ли грешно написана дума?', terms: ['гласен и съгласен звук'], explain: 'й е съгласен звук и стои до гласна: майка, чайник.' }),
    'g1.spell.y_short': (ctx) => wordList(ctx, specialPairs(ctx, [SPECIAL_SUBS[6]]), { question: 'Има ли грешно написана дума?', terms: ['буква'], explain: 'й пишем след гласна, когато след него няма гласна: майка.' }),
    'g1.spell.yo_yo': (ctx) => wordList(ctx, specialPairs(ctx, [SPECIAL_SUBS[3], SPECIAL_SUBS[4]]), { question: 'Има ли грешно написана дума?', terms: ['буква'], explain: 'ьо след съгласна (шофьор), йо в началото и след гласна (йогурт, майонеза).' }, 3),
    'g1.spell.ya_yu_sht': (ctx) => wordList(ctx, specialPairs(ctx, SPECIAL_SUBS.slice(0, 3)), { question: 'Има ли грешно написана дума?', terms: ['буква', 'звук'], explain: 'й+а пишем я, й+у пишем ю, ш+т пишем щ.' }),
    'g1.spell.dzh_dz': (ctx) => wordList(ctx, [...specialPairs(ctx, [SPECIAL_SUBS[5]]), ...forGrade(ctx.lex.nouns, ctx.skill).filter((e) => /ж/.test(e.word) && !/дж/.test(e.word)).map((e) => ({ right: e.word, wrong: null, word: e.word }))],
      { question: 'Има ли грешно написана дума?', terms: ['буква'], explain: 'дж е един звук с две букви: джоб, джудже.' }),
    'g2.spell.special_letters': (ctx) => wordList(ctx, specialPairs(ctx, SPECIAL_SUBS), { question: 'Има ли грешно написана дума?', terms: ['буква'], explain: 'Запомни: я, ю, щ, йо, ьо, дж.' }),

    'g1.spell.capital_names': (ctx) => {
      const pool = ctx.lex.sentences.filter((s) => ctx.lex.proper.some((p) => s.text.includes(p.word)));
      const s = ctx.rng.pick(pool);
      return sentenceItem(ctx, s.text, [INJECT.capitalName], { question: 'Има ли грешка? Докосни я.', terms: ['главна и малка буква'], explain: 'Имената пишем с главна буква: Мария, Варна, Дунав.' });
    },
    'g1.sent.boundaries': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences).text, [INJECT.capitalStart, INJECT.endMark],
      { question: 'Има ли грешка в началото или в края на изречението?', terms: ['изречение'], explain: 'Изречението започва с главна буква и завършва със знак: . ? !' }),
    'g2.sent.boundaries': (ctx) => {
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl'), 2);
      const text = ss.map((s) => s.text).join(' ');
      const it = sentenceItem(ctx, ss[0].text, [INJECT.capitalStart, INJECT.endMark], {});
      const rest = tokens(ss[1].text);
      const t2 = INJECT.capitalStart(ctx, rest, []);
      const toks = [...it.tokens, ...(t2 && ctx.rng.chance(0.5) ? t2.tokens : rest)];
      const wrong = [...it.wrong, ...(t2 && toks[it.tokens.length] !== rest[0] ? [it.tokens.length] : [])];
      return { ...it, tokens: toks, wrong, fixes: { ...it.fixes, ...(wrong.includes(it.tokens.length) ? { [it.tokens.length]: rest[0] } : {}) },
        key: `hunt:bound2:${text}:${wrong.length}`, question: 'Има ли грешка в началото или в края на изреченията?', terms: ['изречение', 'текст'],
        explain: 'Всяко изречение започва с главна буква и завършва със знак.' };
    },
    'g1.punct.end_marks': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type !== 'imper')).text, [INJECT.endMark],
      { question: 'Правилен ли е знакът в края?', terms: ['изречение'], explain: 'Казваме — точка. Питаме — ?. Чувство — !.' }),
    'g1.sent.purpose': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type === 'interrog' || s.type === 'decl')).text, [INJECT.endMark],
      { question: 'Изречението казва или пита? Правилен ли е знакът?', terms: ['изречение'], explain: 'Изречението, което пита, завършва с ?.' }),
    'g2.punct.decl_interrog': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type === 'interrog' || s.type === 'decl')).text, [INJECT.endMark],
      { question: 'Правилен ли е знакът в края?', terms: ['съобщително изречение', 'въпросително изречение'], explain: 'Съобщителното изречение завършва с точка, въпросителното — с въпросителен знак.' }),
    'g2.sent.decl_interrog': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type === 'interrog' || s.type === 'decl')).text, [INJECT.endMark],
      { question: 'Правилен ли е знакът в края?', terms: ['съобщително изречение', 'въпросително изречение'], explain: 'Въпросителното изречение пита и завършва с ?.' }),
    'g3.sent.exclamatory': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type === 'excl' || s.type === 'interrog')).text, [INJECT.endMark],
      { question: 'Правилен ли е знакът в края?', terms: ['възклицателно изречение'], explain: 'Възклицателното изречение изразява чувство и завършва с !.' }),
    'g3.punct.excl_imper': (ctx) => sentenceItem(ctx, ctx.rng.pick(ctx.lex.sentences.filter((s) => s.type === 'excl' || s.type === 'interrog')).text, [INJECT.endMark],
      { question: 'Правилен ли е знакът в края?', terms: ['удивителен знак', 'възклицателно изречение'], explain: 'Възклицателното изречение завършва с удивителен знак.' }),

    'g1.spell.v_vav_s_sas': (ctx) => wordList(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => articled(e)).map((e) => {
      const a = articled(e); const vav = 'вф'.includes(a[0]), sas = 'сз'.includes(a[0]);
      if (ctx.rng.chance(0.5)) return { right: `${vav ? 'във' : 'в'} ${a}`, wrong: `${vav ? 'в' : 'във'} ${a}`, word: e.word };
      return { right: `${sas ? 'със' : 'с'} ${a}`, wrong: `${sas ? 'с' : 'със'} ${a}`, word: e.word };
    }), { question: 'Има ли грешка?', terms: ['звук', 'дума'], explain: '„във“ пред в и ф, „със“ пред с и з.' }),

    'g1.syll.hyphenation': (ctx) => wordList(ctx, forGrade(ctx.lex.words, ctx.skill).filter((e) => e.hyphenation.length).map((e) => ({ right: ctx.rng.pick(e.hyphenation), wrong: badHyphen(ctx, e.word), word: e.word })),
      { question: 'Има ли грешно пренесена дума?', terms: ['сричка'], explain: 'Пренасяме по срички; не оставяме една буква сама.' }),
    'g2.syll.hyphenation_long': (ctx) => wordList(ctx, forGrade(ctx.lex.words, ctx.skill).filter((e) => e.syllables.length >= 3 && e.hyphenation.length).map((e) => ({ right: ctx.rng.pick(e.hyphenation), wrong: badHyphen(ctx, e.word), word: e.word })),
      { question: 'Има ли грешно пренесена дума?', terms: ['сричка'], explain: 'Пренасяме по срички; не оставяме една буква сама; не делим дж.' }),

    'g2.phon.stress_syllable': (ctx) => wordList(ctx, forGrade(ctx.lex.words, ctx.skill).filter((e) => e.syllables.length >= 2 && !e.doubt && e.noun?.kind !== 'proper').map((e) => {
      const other = ctx.rng.pick(e.syllables.map((s, i) => i + 1).filter((i) => i !== e.stress));
      return { right: withStress(e.word, e.stress), wrong: withStress(e.word, other), word: e.word };
    }), { question: 'Има ли дума с ударение на грешно място?', terms: ['ударена и неударена сричка'], explain: 'Кажи думата високо: ударената сричка звучи най-силно.' }),

    'g2.phon.stressed_words': (ctx) => {
      const c = ctx.lex.closed.clitics || {};
      const set = new Set([...(c.prepositions || []), ...(c.conjunctions || []), ...(c.particles || [])]);
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => tokens(x.text).some((t) => set.has(t.toLowerCase())) && !/(^|[^а-я])(те|я|и|ти|си|е|са)([^а-я]|$)/i.test(x.text)));
      if (!s) return null;
      const toks = tokens(s.text);
      return { kind: 'tapword', layout: 'sentence', tokens: toks, wrong: toks.map((t, i) => i).filter((i) => set.has(toks[i].toLowerCase())), fixes: {},
        allowNone: false, question: 'Докосни думите без ударение.', key: `hunt:clitic:${s.id}`, terms: ['ударение'],
        explain: 'Малките думички (в, на, с, за, и, а, не, се, ли …) нямат свое ударение.' };
    },
    'g2.spell.separate_words': (ctx) => {
      const j = joinedClitic(ctx);
      if (!j) return null;
      return sentenceItem(ctx, j.sentence.text, [INJECT.clitic], { question: 'Има ли думи, написани слято, които трябва да са отделно?', terms: ['дума'],
        explain: 'Предлозите, „не“, „се“ и „ли“ пишем отделно: на масата, не знам, смее се, ще дойдеш ли.' });
    },

    'g1.spell.check_by_other_words': (ctx) => wordList(ctx, checkPairs(ctx, ['vowel', 'final']), { question: 'Има ли грешно написана дума?', terms: ['дума'], explain: 'Смени думата, за да чуеш буквата ясно: вода → води, хляб → хлябове.' }),
    'g2.spell.unstressed_vowels': (ctx) => wordList(ctx, checkPairs(ctx, ['vowel']), { question: 'Има ли грешно написана дума?', terms: ['ударена и неударена сричка'], explain: 'Провери гласната с дума, в която тя е под ударение: вода → води.' }),
    'g3.spell.unstressed_vowels': (ctx) => wordList(ctx, checkPairs(ctx, ['vowel']), { question: 'Има ли грешно написана дума?', terms: ['ударена и неударена сричка'], explain: 'Провери гласната с дума, в която тя е под ударение.' }),
    'g2.spell.voiced_word_end': (ctx) => wordList(ctx, checkPairs(ctx, ['final']), { question: 'Има ли грешно написана дума?', terms: ['звучни и беззвучни съгласни'], explain: 'Провери последната съгласна: сложи след нея гласна (хляб → хлябове).' }),
    'g2.spell.voiced_before_voiceless': (ctx) => wordList(ctx, checkPairs(ctx, ['before_voiceless']), { question: 'Има ли грешно написана дума?', terms: ['звучни и беззвучни съгласни'], explain: 'Пред беззвучна съгласна звучната се чува беззвучна. Провери: жабка → жаба.' }),
    'g3.spell.consonants_middle': (ctx) => wordList(ctx, checkPairs(ctx, ['before_voiceless', 'before_voiced']), { question: 'Има ли грешно написана дума?', terms: ['звучни и беззвучни съгласни'], explain: 'Провери съгласната с дума, в която след нея има гласна.' }),
    'g3.spell.s_t_before_voiced': (ctx) => wordList(ctx, [...checkPairs(ctx, ['before_voiced']), ...ctx.lex.nouns.filter((e) => /^с[^бвгджз]/.test(e.word)).map((e) => ({ right: e.word, wrong: null, word: e.word }))],
      { question: 'Има ли грешно написана дума?', terms: ['звучни и беззвучни съгласни'], explain: 'Пишем с и т, макар че пред звучна съгласна ги чуваме като з и д: сграда, отбор.' }),
    'g3.spell.consonant_cluster': (ctx) => wordList(ctx, [...clusterPairs(ctx), ...ctx.lex.adjectives.filter((e) => /стн|здн/.test(e.word) === false && /н$/.test(e.word)).slice(0, 10).map((e) => ({ right: e.adjective.f.w, wrong: null, word: e.word }))],
      { question: 'Има ли дума с изпусната буква?', terms: ['група съгласни'], explain: 'В група съгласни понякога една не се чува, но се пише: радостна (радост), вестник (вест).' }),
    'g3.spell.check_by_related': (ctx) => wordList(ctx, checkPairs(ctx, ['vowel', 'final']).filter((p) => (ctx.lex.byWord.get(p.word)?.family || []).length), { question: 'Има ли грешно написана дума?', terms: ['сродни думи'], explain: 'Провери със сродна дума, в която звукът се чува ясно.' }),
    'g2.dict.speech_vs_spelling': (ctx) => wordList(ctx, checkPairs(ctx, ['vowel', 'final', 'before_voiceless']), { question: 'Има ли дума, написана както се чува, а не както е правилно?', terms: ['правописен речник'], explain: 'Когато не си сигурен, провери в правописния речник.' }),

    'g2.verb.forms': (ctx) => wordList(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((v) => !v.prefix).flatMap((v) => {
      const p = v.verb.present;
      const out = [];
      if (/[ая]$/.test(p[0].w)) out.push({ right: `аз ${p[0].w}`, wrong: `аз ${p[0].w.slice(0, -1)}ъ`, word: v.word });
      if (/[ая]т$/.test(p[5].w)) out.push({ right: `те ${p[5].w}`, wrong: `те ${p[5].w.slice(0, -2)}ът`, word: v.word });
      if (/ем$|им$/.test(p[3].w)) out.push({ right: `ние ${p[3].w}`, wrong: `ние ${p[3].w}е`, word: v.word });
      return out.length ? [ctx.rng.pick(out)] : [];
    }), { question: 'Има ли грешка?', terms: ['глагол'], explain: 'Казваме и пишем: аз чета, ние четем, те четат.' }),

    'g2.noun.plural_vowel_drop': (ctx) => wordList(ctx, ctx.lex.nouns.filter((e) => e.noun.plural && /ъ[^ъаоуеиюя]$/.test(e.word)).map((e) => ({ right: `един ${e.word}`, wrong: `един ${e.word.replace(/ъ([^ъ]*)$/, '$1')}`, word: e.word }))
      .concat(ctx.lex.nouns.filter((e) => e.noun.gender === 'm' && e.syllables.length === 2 && !/ъ/.test(e.word)).slice(0, 8).map((e) => ({ right: `един ${e.word}`, wrong: null, word: e.word }))),
    { question: 'Има ли грешка?', terms: ['съществително име', 'число'], explain: 'Един метър — много метри: в единствено число ъ се казва и пише.' }),

    'g2.adj.agreement': (ctx) => wordList(ctx, forGrade(ctx.lex.nouns, ctx.skill).map((n) => {
      const a = ctx.rng.pick(forGrade(ctx.lex.adjectives, ctx.skill));
      const g = n.noun.gender, f = (k) => (k === 'm' ? a.word : a.adjective[k].w);
      const other = ctx.rng.pick(['m', 'f', 'n'].filter((k) => k !== g));
      return { right: `${f(g)} ${n.word}`, wrong: `${f(other)} ${n.word}`, word: n.word };
    }), { question: 'Има ли грешка?', terms: ['прилагателно име', 'съществително име', 'род'], explain: 'Прилагателното е в рода на съществителното: червен стол, червена маса, червено дърво.' }),

    'g2.adj.vowel_drop': (ctx) => wordList(ctx, ctx.lex.adjectives.filter((e) => /ъ[^ъаоуеиюя]$/.test(e.word)).map((e) => {
      const k = ctx.rng.pick(['f', 'n', 'pl']);
      const f = e.adjective[k].w;
      return { right: f, wrong: e.word + f.slice(-1), word: e.word };
    }), { question: 'Има ли грешно написана дума?', terms: ['прилагателно име'], explain: 'добър — добра, добро, добри: ъ изпада.' }),

    'g3.spell.prefix': (ctx) => wordList(ctx, ctx.lex.prefixed.map((e) => {
      const p = e.prefix, rest = e.word.slice(p.length), last = p.slice(-1);
      let wrong = null;
      if (last === rest[0]) wrong = p + rest.slice(1);
      else if (VOICED_TO_VOICELESS[last] && 'пфктшсхцчщ'.includes(rest[0])) wrong = p.slice(0, -1) + VOICED_TO_VOICELESS[last] + rest;
      else if (VOICELESS_TO_VOICED[last] && 'бгджз'.includes(rest[0])) wrong = p.slice(0, -1) + VOICELESS_TO_VOICED[last] + rest;
      return { right: e.word, wrong, word: e.word };
    }), { question: 'Има ли грешно написана дума?', terms: ['представка'], explain: 'Представката се пише винаги еднакво: из-пратя, под-държам, без-зъб.' }),

    'g3.pos.aux_sam': (ctx) => {
      const sam = ctx.lex.closed.sam || {};
      const pr = ctx.rng.pick(ctx.lex.closed.pronouns || []);
      const a = ctx.rng.pick(ctx.lex.adjectives.filter((x) => x.grade_min <= 2));
      const k = pr.number === 'pl' ? 'pl' : (pr.gender || ctx.rng.pick(['m', 'f']));
      const adj = k === 'm' ? a.word : a.adjective[k].w;
      const text = `${cap(pr.word)} ${sam[pr.word]} ${adj}.`;
      const inj = (c, t, wrong) => {
        const w = c.rng.pick([...new Set(Object.values(sam))].filter((x) => x !== t[1]));
        const nt = t.slice(); nt[1] = w;
        return { tokens: nt, wrong: [...wrong, 1], fixes: { 1: t[1] } };
      };
      return sentenceItem(ctx, text, [inj], { question: 'Има ли грешка?', terms: ['спомагателен глагол съм'], words: [a.word],
        explain: 'аз съм, ти си, той/тя/то е, ние сме, вие сте, те са.' });
    },

    'g3.pos.pronoun': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => x.pronoun_swaps?.length));
      const sw = s.pronoun_swaps[0];
      const text = s.text.replace(sw.phrase, s.text.startsWith(sw.phrase) ? cap(sw.pronoun) : sw.pronoun);
      const toks = tokens(text);
      const prs = new Set((ctx.lex.closed.pronouns || []).map((p) => p.word));
      return { kind: 'tapword', layout: 'sentence', tokens: toks, wrong: toks.map((t, i) => i).filter((i) => prs.has(toks[i].toLowerCase())), fixes: {},
        allowNone: false, question: 'Докосни личното местоимение.', key: `hunt:pron:${s.id}`, terms: ['лично местоимение'],
        explain: 'Личните местоимения са аз, ти, той, тя, то, ние, вие, те.' };
    },

    'g3.pron.spelling': (ctx) => wordList(ctx, [{ right: 'аз', wrong: 'ас' }, { right: 'той', wrong: 'тои' }, { right: 'тя', wrong: null }, { right: 'ние', wrong: null },
      { right: 'Аз', wrong: 'Ас' }, { right: 'Той', wrong: 'Тои' }, { right: 'вие', wrong: null }], { question: 'Има ли грешно написано местоимение?', terms: ['лично местоимение'],
      explain: 'Пишем „аз“ със з (казваме „ас“) и „той“ с й.' }),

    'g3.pron.usage': (ctx) => wordList(ctx, ctx.lex.sentences.filter((s) => s.pronoun_swaps?.length).map((s) => {
      const sw = s.pronoun_swaps[0];
      const wrong = ctx.rng.pick(['той', 'тя', 'то', 'те'].filter((p) => p !== sw.pronoun));
      return { right: `${sw.phrase} → ${sw.pronoun}`, wrong: `${sw.phrase} → ${wrong}` };
    }), { question: 'Има ли грешно заменено име?', terms: ['лично местоимение'], explain: 'Мъжки род — той, женски — тя, среден — то, за много — те.' }),

    'g3.pron.polite': (ctx) => {
      const t = ctx.rng.pick(POLITE);
      const text = t.replace('{}', 'В');
      const toks = tokens(text);
      const i = toks.findIndex((x) => /^В(и|ие|аш[а-я]*|ас)$/.test(x));
      const bad = ctx.rng.chance(0.7);
      const nt = toks.slice(); if (bad) nt[i] = toks[i].toLowerCase();
      return { kind: 'tapword', layout: 'sentence', tokens: nt, wrong: bad ? [i] : [], fixes: bad ? { [i]: toks[i] } : {}, allowNone: true,
        question: 'Това е от писмо до възрастен. Има ли грешка?', key: `hunt:polite:${t}:${bad}`, terms: ['лично местоимение'],
        explain: 'В писмо до един възрастен пишем учтиво Вие, Ви, Вас, Ваш с главна буква.' };
    },

    'g3.adj.degree_spelling': (ctx) => wordList(ctx, ctx.lex.adjectives.filter((e) => e.adjective.degrees).map((e) => {
      const p = ctx.rng.pick(['по', 'най']);
      return { right: `${p}-${e.word}`, wrong: ctx.rng.chance(0.5) ? `${p} ${e.word}` : `${p}${e.word}`, word: e.word };
    }), { question: 'Има ли грешно написана дума?', terms: ['степенувано прилагателно име'], explain: '„по-“ и „най-“ пишем с тире: по-висок, най-висок.' }),

    'g3.adj.double_n': (ctx) => wordList(ctx, ctx.lex.adjectives.filter((e) => /н$/.test(e.word) && e.word.length > 4).map((e) => {
      const f = e.adjective[ctx.rng.pick(['f', 'n', 'pl'])].w;
      return { right: f, wrong: f.includes('нн') ? f.replace('нн', 'н') : f.replace(/н(?=[аои]$)/, 'нн'), word: e.word };
    }), { question: 'Има ли грешно написана дума?', terms: ['прилагателно име'], explain: 'есенен → есенна (нн), зимен → зимна (н).' }),

    'g2.pos.verb': (ctx) => posTap(ctx, 'verb', 'Докосни глаголите.', ['глагол'], 'Глаголът казва какво прави някой: тича, спи.'),
    'g2.pos.noun': (ctx) => posTap(ctx, 'noun', 'Докосни съществителните имена.', ['съществително име'], 'Съществителното име отговаря на въпроса кой? какво?'),
    'g2.pos.adjective': (ctx) => posTap(ctx, 'adjective', 'Докосни прилагателното име.', ['прилагателно име'], 'Прилагателното отговаря на въпроса какъв? каква? какво?'),
    'g2.pos.three_parts': (ctx) => {
      const pos = ctx.rng.pick(['verb', 'noun', 'adjective']);
      const q = { verb: 'Докосни глаголите.', noun: 'Докосни съществителните имена.', adjective: 'Докосни прилагателното име.' }[pos];
      return posTap(ctx, pos, q, ['част на речта', 'глагол', 'съществително име', 'прилагателно име'], 'Глагол — какво прави? Съществително — кой? какво? Прилагателно — какъв?');
    },
    'g2.noun.proper_common': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => ctx.lex.proper.some((p) => x.text.includes(p.word))));
      return sentenceItem(ctx, s.text, [INJECT.capitalName], { question: 'Има ли собствено име, написано с малка буква?', terms: ['съществително собствено име'], explain: 'Собствените имена пишем с главна буква.' });
    },
    'g2.sent.question_forms': (ctx) => {
      const sv = subjectVerb(ctx);
      const [n, v] = tokens(sv.text);
      return wordList(ctx, [
        { right: `${n} ${v} ли?`, wrong: `Ли ${n.toLowerCase()} ${v}?` },
        { right: `${n} ${v}, нали?`, wrong: `${n} ${v} нали.` },
        { right: `${n} ${v} ли?`, wrong: `${n} ${v} ли.` },
        { right: `${n} ${v}?`, wrong: `${n} ${v}.` },
      ], { question: 'Има ли грешно написан въпрос?', terms: ['въпросително изречение'], words: [sv.noun.word],
        explain: '„ли“ стои след думата, за която питаме. Въпросът завършва с въпросителен знак.' }, 3);
    },
  },
};

/** The last item of a session: a sentence with mistakes of two kinds, from skills the child has. */
export function boss(ctx, open) {
  const inj = [];
  if (open.has('g1.punct.end_marks')) inj.push(INJECT.endMark);
  if (open.has('g1.sent.boundaries')) inj.push(INJECT.capitalStart);
  if (open.has('g1.spell.capital_names')) inj.push(INJECT.capitalName);
  if (open.has('g2.spell.separate_words')) inj.push(INJECT.clitic);
  if (open.has('g2.spell.unstressed_vowels')) inj.push(INJECT.spelling(['vowel']));
  if (inj.length < 2) return null;
  for (let t = 0; t < 30; t++) {
    const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => x.type !== 'imper'));
    let toks = tokens(s.text), wrong = [], fixes = {};
    for (const f of ctx.rng.shuffle(inj)) {
      if (wrong.length >= 2) break;
      const r = f(ctx, toks, wrong);
      if (r) { toks = r.tokens; wrong = r.wrong; Object.assign(fixes, r.fixes); }
    }
    if (wrong.length < 2) continue;
    return { kind: 'tapword', layout: 'sentence', tokens: toks, wrong: wrong.sort((a, b) => a - b), fixes, allowNone: true, boss: true,
      question: 'Финал! В изречението има две грешки. Намери ги.', key: `boss:${s.id}`, game: 'hunt', skill: 'boss', gameTitle: 'Финал',
      icon: 'emoji_events', words: [], terms: [], explain: 'Провери началото, края, имената, малките думички и неударените гласни.' };
  }
  return null;
}
