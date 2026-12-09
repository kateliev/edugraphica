/*! edugraphica.org — BEL game · Липсваща буква: fill the gap, then pick the word that proves it · PolyForm Noncommercial 1.0.0 */
import { VOWELS, VOICED_TO_VOICELESS, VOICELESS_TO_VOICED, ALPHABET, stressedIndex } from '../core/bg.js';
import { articled } from '../core/data.js';
import { choice, forGrade, pickFree, uniq } from './util.js';
import { gapWords, joinedClitic } from './shared.js';
import { alphaCompare } from '../core/bg.js';

const NOTHING = '(нищо)';
const RULES = {
  s_prefix: 'В началото на думата пишем с, макар че пред звучна съгласна чуваме з: сграда.',
  t_before_voiced: 'Пишем т, макар че пред звучна съгласна чуваме д: сватба.',
  ot_prefix: '„от“ в началото на думата се пише с т, макар че пред звучна съгласна чуваме д: отбор, отговор.',
};

/** Every form of an entry, with its stress. */
function stressedForms(lex, e) {
  const out = [{ w: e.word, s: e.stress }];
  for (const part of ['noun', 'adjective']) for (const v of Object.values(e[part] || {})) if (v?.w) out.push(v);
  for (const v of e.verb?.present || []) out.push(v);
  return out;
}

/** Does word f show the letter clearly (stressed vowel / consonant before a vowel)? */
function shows(f, letter) {
  if (VOWELS.has(letter)) { const i = stressedIndex(f.w, f.s); return i >= 0 && f.w[i] === letter; }
  return [...f.w].some((c, i) => c === letter && i + 1 < f.w.length && (VOWELS.has(f.w[i + 1]) || 'рлмнй'.includes(f.w[i + 1])));
}

function confusion(c) {
  if (c.heard !== undefined) return c.heard === '' ? NOTHING : c.heard;
  return VOICED_TO_VOICELESS[c.letter] || VOICELESS_TO_VOICED[c.letter] || null;
}

const explainOf = (c, grade) => {
  if (c.rule) return RULES[c.rule];
  const chk = c.check?.w;
  if (grade === 1) return `Смени думата, за да чуеш буквата ясно: ${c.form} → ${chk}.`;
  if (c.kind === 'vowel') return `Смени думата така, че гласната да е под ударение: ${c.form} → ${chk}.`;
  if (c.kind === 'cluster') return `Намери дума, в която буквата се чува: ${c.form} → ${chk}.`;
  return `Смени думата така, че след съгласната да има гласна: ${c.form} → ${chk}.`;
};

function checkItem(ctx, kinds, { withProof = true, onlyRelated = false } = {}) {
  let pool = ctx.lex.checks.filter((c) => kinds.includes(c.kind) && (c.entry.grade_min || 1) <= ctx.skill.grade && confusion(c));
  if (onlyRelated) pool = pool.filter((c) => c.check && (c.entry.family || []).includes(c.check.w));
  const c = pickFree(ctx, pool, (x) => x.entry.word);
  if (!c) return null;
  const gapped = c.form.slice(0, c.at) + '_' + c.form.slice(c.at + 1);
  const conf = confusion(c);
  const s1 = choice(ctx.rng, c.letter, [conf], { question: 'Коя буква липсва?', display: gapped });
  if (!s1) return null;
  const steps = [s1];
  if (withProof && c.check) {
    const related = [...stressedForms(ctx.lex, c.entry), ...(c.entry.family || []).map((w) => {
      const e = ctx.lex.byWord.get(ctx.lex.formOf.get(w));
      return e ? stressedForms(ctx.lex, e).find((f) => f.w === w) : null;
    }).filter(Boolean)];
    let wrong = uniq(related.filter((f) => f.w !== c.form && f.w !== c.check.w && !shows(f, c.letter)).map((f) => f.w));
    if (wrong.length < 2) {
      const others = ctx.lex.nouns.filter((e) => !e.word.includes(c.letter) && e.word !== c.check.w).map((e) => e.word);
      wrong = uniq([...wrong, ...ctx.rng.sample(others, 3)]);
    }
    const s2 = choice(ctx.rng, c.check.w, ctx.rng.sample(wrong, 2), { question: `Коя дума доказва, че пишем „${c.letter}“?`, display: c.form });
    if (s2) steps.push(s2);
  }
  return {
    kind: 'steps', steps, key: `gap:${ctx.skill.id}:${c.form}:${c.at}`, words: [c.entry.word],
    terms: ['буква'], explain: explainOf(c, ctx.skill.grade),
  };
}

function partChoice(ctx, parts, wrongOf, explain, terms = ['буква']) {
  const g = gapWords(ctx, parts, parts.length);
  if (!g) return null;
  const x = ctx.rng.pick(g);
  const wrong = wrongOf(x.part).filter((w) => w !== x.part);
  return choice(ctx.rng, x.part, wrong, {
    question: 'Какво липсва?', display: x.gapped, key: `gap:${ctx.skill.id}:${x.form}`, words: [x.lemma], terms, explain,
  });
}

const SPECIAL_WRONG = { я: ['йа', 'а'], ю: ['йу', 'у'], щ: ['шт', 'ш'], йо: ['ьо', 'о'], ьо: ['йо', 'о'], дж: ['ж', 'ч'], ж: ['дж', 'ш'], й: ['и'], и: ['й'] };

export const game = {
  id: 'gap',
  title: 'Липсваща буква',
  icon: 'edit',
  modes: {
    'g1.spell.check_by_other_words': (ctx) => checkItem(ctx, ['vowel', 'final']),
    'g2.spell.unstressed_vowels': (ctx) => checkItem(ctx, ['vowel']),
    'g3.spell.unstressed_vowels': (ctx) => checkItem(ctx, ['vowel']),
    'g2.spell.voiced_word_end': (ctx) => checkItem(ctx, ['final']),
    'g2.spell.voiced_before_voiceless': (ctx) => checkItem(ctx, ['before_voiceless']),
    'g3.spell.consonants_middle': (ctx) => checkItem(ctx, ['before_voiceless', 'before_voiced', 'middle']),
    'g3.spell.s_t_before_voiced': (ctx) => checkItem(ctx, ['before_voiced']),
    'g3.spell.consonant_cluster': (ctx) => checkItem(ctx, ['cluster']),
    'g3.spell.check_by_related': (ctx) => checkItem(ctx, ['vowel', 'final', 'before_voiceless', 'cluster'], { onlyRelated: true }),
    'g2.dict.speech_vs_spelling': (ctx) => checkItem(ctx, ['vowel', 'final', 'before_voiceless'], { withProof: false }),

    'g1.phon.y_vs_i': (ctx) => partChoice(ctx, ['й', 'и'], (p) => SPECIAL_WRONG[p], 'й е съгласен звук и стои до гласна: майка, чайник. и е гласен звук.', ['гласен и съгласен звук']),
    'g1.spell.y_short': (ctx) => partChoice(ctx, ['й', 'и'], (p) => SPECIAL_WRONG[p], 'й пишем след гласна, когато след него няма гласна: чайник, майка.'),
    'g1.spell.yo_yo': (ctx) => partChoice(ctx, ['йо', 'ьо'], (p) => SPECIAL_WRONG[p], 'След съгласна пишем ьо: шофьор. В началото на думата и след гласна пишем йо: йогурт, майонеза.'),
    'g1.spell.ya_yu_sht': (ctx) => partChoice(ctx, ['я', 'ю', 'щ'], (p) => SPECIAL_WRONG[p], 'Звуковете й+а пишем с я, й+у с ю, ш+т с щ.'),
    'g1.spell.dzh_dz': (ctx) => partChoice(ctx, ['дж', 'ж'], (p) => SPECIAL_WRONG[p], 'дж е един звук, който пишем с две букви: джудже, джоб.'),
    'g2.spell.special_letters': (ctx) => partChoice(ctx, ctx.rng.pick([['я', 'ю', 'щ'], ['йо', 'ьо'], ['дж', 'ж']]), (p) => SPECIAL_WRONG[p], 'я = й+а, ю = й+у, щ = ш+т; ьо след съгласна, йо в началото и след гласна; дж е един звук.'),

    'g1.phon.sound_letter': (ctx) => {
      const g = gapWords(ctx, ['я', 'ю', 'щ'], 3);
      if (!g) return null;
      const x = ctx.rng.pick(g);
      const heard = { я: 'й и а', ю: 'й и у', щ: 'ш и т' }[x.part];
      return choice(ctx.rng, x.part, SPECIAL_WRONG[x.part], {
        question: `Тук чуваме звуковете ${heard}. Каква буква пишем?`, display: x.gapped, key: `gap:sl:${x.form}`, words: [x.lemma],
        terms: ['звук', 'буква'], explain: 'Понякога пишем една буква за два звука: я (й+а), ю (й+у), щ (ш+т).',
      });
    },

    'g1.spell.capital_names': (ctx) => {
      const proper = ctx.rng.chance(0.6);
      const e = pickFree(ctx, proper ? ctx.lex.proper : forGrade(ctx.lex.nouns, ctx.skill));
      if (!e) return null;
      const first = e.word[0];
      return choice(ctx.rng, first, [proper ? first.toLowerCase() : first.toUpperCase()], {
        question: 'Главна или малка буква?', display: '_' + e.word.slice(1), key: `gap:cap:${e.word}`, words: [e.word],
        terms: ['главна и малка буква'], explain: 'С главна буква пишем имената на хора, животни, градове, реки, планини.',
      });
    },

    'g1.spell.v_vav_s_sas': (ctx) => {
      const [a, b, starts] = ctx.rng.pick([['в', 'във', 'вф'], ['с', 'със', 'сз']]);
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => articled(e));
      const yes = ctx.rng.chance(0.5);
      const e = pickFree(ctx, pool.filter((x) => starts.includes(x.word[0]) === yes));
      if (!e) return null;
      return choice(ctx.rng, yes ? b : a, [yes ? a : b], {
        question: `Кое пишем: ${a} или ${b}?`, display: `_ ${articled(e)}`, key: `gap:vav:${a}:${e.word}`, words: [e.word], terms: ['звук', 'дума'],
        explain: a === 'в' ? 'Пред дума, която започва с в или ф, пишем „във“.' : 'Пред дума, която започва със с или з, пишем „със“.',
      });
    },

    'g1.letter.alphabet_order': (ctx) => {
      const letters = ALPHABET.filter((c) => c !== 'ь');
      const i = ctx.rng.int(letters.length - 4);
      const seq = letters.slice(i, i + 5);
      const k = 1 + ctx.rng.int(3);
      const right = seq[k];
      const wrong = ctx.rng.sample(letters.filter((c) => c !== right && !seq.includes(c)), 2);
      return choice(ctx.rng, right, wrong, {
        question: 'Коя буква липсва?', display: seq.map((c, j) => (j === k ? '_' : c)).join(', '),
        key: `gap:abc:${seq.join('')}:${k}`, terms: ['азбука'], explain: `В азбуката: ${seq.join(', ')}.`,
      });
    },

    'g1.syll.split': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.words, ctx.skill).filter((x) => x.syllables.length >= 3));
      if (!e) return null;
      const k = ctx.rng.int(e.syllables.length);
      const right = e.syllables[k];
      const wrong = uniq(ctx.lex.words.flatMap((x) => x.syllables)).filter((s) => s !== right && s[0] === right[0]);
      const ws = wrong.length >= 2 ? ctx.rng.sample(wrong, 2) : ctx.rng.sample(uniq(ctx.lex.words.flatMap((x) => x.syllables)).filter((s) => s !== right), 2);
      return choice(ctx.rng, right, ws, {
        question: 'Коя сричка липсва?', display: e.syllables.map((s, j) => (j === k ? '_' : s)).join('-'),
        key: `gap:syl:${e.word}:${k}`, words: [e.word], terms: ['сричка'], explain: `${e.word} = ${e.syllables.join('-')}.`,
      });
    },

    'g2.verb.forms': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((v) => !v.prefix));
      if (!e) return null;
      const p = ctx.rng.pick([0, 5]);
      const f = e.verb.present[p].w;
      const pron = p === 0 ? 'аз' : 'те';
      const i = p === 0 ? f.length - 1 : f.length - 2;
      const right = f[i];
      if (!'ая'.includes(right)) return null;
      return choice(ctx.rng, right, ['ъ'], {
        question: 'Коя буква липсва?', display: `${pron} ${f.slice(0, i)}_${f.slice(i + 1)}`, key: `gap:verb:${f}`, words: [e.word],
        terms: ['глагол'], explain: `Казваме и пишем „${pron} ${f}“ — с ${right}, не с ъ.`,
      });
    },

    'g2.adj.agreement': (ctx) => {
      const n = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill));
      const a = ctx.rng.pick(ctx.lex.adjectives.filter((x) => x.adjective.f.w === x.word + 'а' && x.adjective.n.w === x.word + 'о'));
      if (!n || !a) return null;
      const end = { m: '', f: 'а', n: 'о' }[n.noun.gender];
      return choice(ctx.rng, end || NOTHING, ['а', 'о', 'и', NOTHING].filter((x) => x !== (end || NOTHING)).slice(0, 3), {
        question: 'Какво липсва в края на прилагателното име?', display: `${a.word}_ ${n.word}`, key: `gap:agr:${a.word}:${n.word}`,
        words: [n.word], terms: ['прилагателно име', 'съществително име', 'род'],
        explain: 'Прилагателното име е в същия род като съществителното: червен стол, червена маса, червено дърво.',
      });
    },

    'g2.noun.plural_vowel_drop': (ctx) => {
      const pool = ctx.lex.nouns.filter((e) => e.noun.plural && /ъ[^ъаоуеиюя]$/.test(e.word) && e.noun.plural.w === e.word.replace(/ъ([^ъ]*)$/, '$1') + 'и');
      const e = pickFree(ctx, pool);
      if (!e) return null;
      const i = e.word.lastIndexOf('ъ');
      return choice(ctx.rng, 'ъ', [NOTHING], {
        question: `Много са ${e.noun.plural.w}. А един е …`, display: e.word.slice(0, i) + '_' + e.word.slice(i + 1), key: `gap:drop:${e.word}`,
        words: [e.word], terms: ['съществително име', 'число'], explain: `Един ${e.word}, много ${e.noun.plural.w}: в множествено число ъ изпада.`,
      });
    },

    'g3.adj.double_n': (ctx) => {
      const pool = ctx.lex.adjectives.filter((e) => /н$/.test(e.word) && e.word.length > 4);
      const e = pickFree(ctx, pool);
      if (!e) return null;
      const f = e.adjective[ctx.rng.pick(['f', 'n', 'pl'])].w;
      const double = f.includes('нн');
      const i = double ? f.indexOf('нн') : f.lastIndexOf('н');
      return choice(ctx.rng, double ? 'нн' : 'н', [double ? 'н' : 'нн'], {
        question: 'н или нн?', display: f.slice(0, i) + '_' + f.slice(i + (double ? 2 : 1)), key: `gap:nn:${f}`, words: [e.word],
        terms: ['прилагателно име'], explain: double ? `${e.word} → ${f}: едно н от думата и още едно от наставката.` : `${e.word} → ${f}: тук има само едно н.`,
      });
    },

    'g3.spell.prefix': (ctx) => {
      const e = pickFree(ctx, ctx.lex.prefixed.filter((x) => {
        const last = x.prefix.slice(-1), next = x.word[x.prefix.length];
        return last === next || (VOICED_TO_VOICELESS[last] && 'пфктшсхцчщ'.includes(next));
      }));
      if (!e) return null;
      const p = e.prefix, rest = e.word.slice(p.length), last = p.slice(-1);
      const dbl = last === rest[0];
      const display = dbl ? `${p}_${rest.slice(1)}` : `${p.slice(0, -1)}_${rest}`;
      const right = dbl ? rest[0] : last;
      const wrong = dbl ? NOTHING : VOICED_TO_VOICELESS[last];
      return choice(ctx.rng, right, [wrong], {
        question: 'Коя буква липсва?', display, key: `gap:pre:${e.word}`, words: [e.word], terms: ['представка'],
        explain: `Представката „${p}“ се пише винаги еднакво: ${p}-${rest}.`,
      });
    },

    'g2.spell.separate_words': (ctx) => {
      const j = joinedClitic(ctx);
      if (!j) return null;
      return choice(ctx.rng, j.right, [j.wrong], {
        question: 'Как се пише?', key: `gap:sep:${j.right}`, terms: ['дума'],
        explain: 'Малките думички (в, на, не, се, ли …) пишем отделно.',
      });
    },

    'g2.phon.narrow_wide': (ctx) => {
      const pairs = { а: 'ъ', о: 'у', е: 'и' };
      const wide = ctx.rng.chance(0.5);
      const w = ctx.rng.pick(Object.keys(pairs));
      const [ask, right] = wide ? [w, pairs[w]] : [pairs[w], w];
      return choice(ctx.rng, right, ctx.rng.sample(['а', 'ъ', 'о', 'у', 'е', 'и'].filter((x) => x !== right && x !== ask), 2), {
        question: wide ? `Коя е тясната двойка на „${ask}“?` : `Коя е широката двойка на „${ask}“?`, key: `gap:nw:${ask}`,
        terms: ['тесни и широки гласни'], explain: 'Двойките са а–ъ, о–у, е–и.',
      });
    },

    'g2.phon.voiced_voiceless': (ctx) => {
      const pairs = { ...VOICED_TO_VOICELESS, дж: 'ч', дз: 'ц' };
      const voiced = ctx.rng.chance(0.5);
      const v = ctx.rng.pick(Object.keys(pairs));
      const [ask, right] = voiced ? [v, pairs[v]] : [pairs[v], v];
      const all = [...Object.keys(pairs), ...Object.values(pairs)];
      return choice(ctx.rng, right, ctx.rng.sample(all.filter((x) => x !== right && x !== ask), 2), {
        question: voiced ? `Коя е беззвучната двойка на „${ask}“?` : `Коя е звучната двойка на „${ask}“?`, key: `gap:vv:${ask}`,
        terms: ['звучни и беззвучни съгласни'], explain: 'б–п, в–ф, г–к, д–т, ж–ш, з–с, дж–ч, дз–ц.',
      });
    },

    'g2.dict.alphabetical': (ctx) => {
      const ws = ctx.rng.sample(forGrade(ctx.lex.nouns, ctx.skill).map((e) => e.word), 6).sort(alphaCompare);
      const [a, b, c] = [ws[1], ws[2], ws[3]];
      const wrong = [ws[0], ws[4], ws[5]].filter((w) => alphaCompare(w, a) < 0 || alphaCompare(w, c) > 0);
      if (wrong.length < 2) return null;
      return choice(ctx.rng, b, ctx.rng.sample(wrong, 2), {
        question: 'Коя дума е между тях в речника?', display: `${a} … _ … ${c}`, key: `gap:between:${a}:${b}:${c}`, words: [a, b, c],
        terms: ['азбучен ред', 'правописен речник'], explain: `По азбучен ред: ${a}, ${b}, ${c}.`,
      });
    },

    'g3.pron.spelling': (ctx) => {
      const [disp, right, wrong] = ctx.rng.pick([['а_', 'з', 'с'], ['то_', 'й', 'и'], ['А_ съм тук.', 'з', 'с'], ['То_ спи.', 'й', 'и']]);
      return choice(ctx.rng, right, [wrong], {
        question: 'Коя буква липсва?', display: disp, key: `gap:pron:${disp}`, terms: ['лично местоимение'],
        explain: 'Пишем „аз“ със з и „той“ с й.',
      });
    },

    'g3.pron.polite': (ctx) => {
      const t = ctx.rng.pick(POLITE);
      return choice(ctx.rng, 'В', ['в'], {
        question: 'Пишем писмо на възрастен. Главна или малка буква?', display: t.replace('{}', '_'),
        key: `gap:polite:${t}`, terms: ['лично местоимение'], explain: 'Когато пишем учтиво на един човек, пишем Вие, Ви, Вас, Ваш с главна буква.',
      });
    },
  },
};

export const POLITE = [
  'Госпожо, благодаря {}и за помощта.',
  'Скъпа госпожо, {}ие сте най-добрата учителка.',
  'Уважаеми господин Петров, изпращам {}и моята рисунка.',
  'Как сте {}ие, госпожо Иванова?',
  'Благодаря за {}ашето писмо.',
];
