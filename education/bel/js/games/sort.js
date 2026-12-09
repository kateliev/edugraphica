/*! edugraphica.org — BEL game · Сортировач: put cards into 2–4 baskets · PolyForm Noncommercial 1.0.0 */
import { ALPHABET, VOWELS, VOICED_TO_VOICELESS, cap } from '../core/bg.js';
import { articled } from '../core/data.js';
import { forGrade, sampleFree, uniq } from './util.js';
import { gapWords, badHyphen, joinedClitic, phrase, sentenceBody, sentType, TYPE_BG } from './shared.js';

function item(ctx, bins, cards, extra) {
  if (!cards || cards.length < 4) return null;
  if (bins.some((b, i) => !cards.some((c) => c.bin === i))) return null;
  if (uniq(cards.map((c) => c.text)).length !== cards.length) return null;
  const cs = ctx.rng.shuffle(cards);
  return {
    kind: 'sort', bins, cards: cs,
    key: `sort:${ctx.skill.id}:${cs.map((c) => c.text).sort().join('|')}`,
    words: extra.words || [],
    ...extra,
  };
}

/** n cards from each pool (pools: [[text...] per bin]). */
function fromPools(ctx, pools, per) {
  const cards = [];
  pools.forEach((pool, bin) => {
    for (const t of ctx.rng.sample(uniq(pool), per)) cards.push({ text: t, bin });
  });
  return cards;
}

const letters = (set) => ALPHABET.filter((c) => set(c));

function gapSort(ctx, parts, question, terms, explain) {
  const g = gapWords(ctx, parts);
  if (!g) return null;
  const cards = g.map((x) => ({ text: x.gapped, bin: parts.indexOf(x.part) }));
  return item(ctx, parts, cards, { question, terms, explain, words: g.map((x) => x.lemma) });
}

function sentenceSort(ctx, types, labels, opts = {}) {
  const pool = ctx.lex.sentences.filter((s) => types.includes(sentType(s)));
  const per = Math.max(2, Math.floor(6 / types.length));
  const cards = [];
  types.forEach((t, bin) => {
    for (const s of ctx.rng.sample(pool.filter((x) => sentType(x) === t), per)) {
      cards.push({ text: opts.keepMark ? s.text : sentenceBody(s.text), bin });
    }
  });
  return item(ctx, labels, cards, opts);
}

export const game = {
  id: 'sort',
  title: 'Сортировач',
  icon: 'inventory_2',
  modes: {
    'g1.phon.vowel_consonant': (ctx) => item(ctx, ['гласни', 'съгласни'],
      fromPools(ctx, [letters((c) => VOWELS.has(c)), letters((c) => !VOWELS.has(c) && c !== 'ь' && c !== 'ъ')], 4),
      { question: 'Сложи буквите при гласните или при съгласните звукове.', terms: ['гласен и съгласен звук'],
        explain: 'Гласните звукове са а, ъ, о, у, е, и (и буквите я, ю за тях). Другите са съгласни.' }),

    'g1.letter.upper_lower': (ctx) => {
      const ls = ctx.rng.sample(letters((c) => c !== 'ь' && c !== 'ъ'), 6);
      return item(ctx, ['главни', 'малки'], ls.map((c, i) => ({ text: i % 2 ? c : c.toUpperCase(), bin: i % 2 })),
        { question: 'Главна или малка буква е?', terms: ['главна и малка буква'], explain: 'Главната буква е голямата: М, малката е м.' });
    },

    'g1.phon.y_vs_i': (ctx) => gapSort(ctx, ['й', 'и'], 'Коя буква липсва: й или и?', ['гласен и съгласен звук'],
      'й е съгласен звук и стои до гласна: майка, чайник. и е гласен звук.'),
    'g1.spell.y_short': (ctx) => gapSort(ctx, ['й', 'и'], 'Коя буква липсва: й или и?', ['буква'],
      'й пишем след гласна, когато след него няма гласна: чайник, майка.'),
    'g1.spell.yo_yo': (ctx) => gapSort(ctx, ['йо', 'ьо'], 'Какво липсва: йо или ьо?', ['буква'],
      'ьо пишем след съгласна: шофьор. йо пишем в началото на думата или след гласна: йогурт, майонеза.'),
    'g1.spell.ya_yu_sht': (ctx) => gapSort(ctx, ['я', 'ю', 'щ'], 'Коя буква липсва?', ['буква'],
      'я, ю и щ са букви, които често пишем за два звука: я = й+а, ю = й+у, щ = ш+т.'),
    'g1.spell.dzh_dz': (ctx) => gapSort(ctx, ['дж', 'ж'], 'Какво липсва: дж или ж?', ['буква'],
      'дж са две букви за един звук: джудже, джоб.'),
    'g2.spell.special_letters': (ctx) => gapSort(ctx, ctx.rng.pick([['я', 'ю', 'щ'], ['йо', 'ьо'], ['дж', 'ж']]),
      'Кое липсва?', ['буква'], 'Запомни: я, ю, щ, йо, ьо, дж се пишат по особен начин.'),

    'g1.spell.v_vav_s_sas': (ctx) => {
      const [a, b, starts] = ctx.rng.pick([['в', 'във', 'вф'], ['с', 'със', 'сз']]);
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.gender !== 'm' && articled(e));
      const yes = pool.filter((e) => starts.includes(e.word[0])), no = pool.filter((e) => !starts.includes(e.word[0]));
      const ys = sampleFree(ctx, yes, 3), ns = sampleFree(ctx, no, 3);
      if (!ys || !ns) return null;
      const cards = [...ns.map((e) => ({ text: `… ${articled(e)}`, bin: 0 })), ...ys.map((e) => ({ text: `… ${articled(e)}`, bin: 1 }))];
      return item(ctx, [a, b], cards, { question: `Кое пишем пред думата: ${a} или ${b}?`, terms: ['звук', 'дума'],
        words: [...ys, ...ns].map((e) => e.word),
        explain: a === 'в' ? 'Пишем „във“, когато следващата дума започва с в или ф: във водата.' : 'Пишем „със“, когато следващата дума започва със с или з: със сестра си.' });
    },

    'g1.syll.split': (ctx) => {
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.syllables.length <= 3);
      const by = [1, 2, 3].map((n) => pool.filter((e) => e.syllables.length === n));
      const picks = by.map((p) => sampleFree(ctx, p, 2));
      if (picks.some((p) => !p)) return null;
      const cards = picks.flatMap((p, bin) => p.map((e) => ({ text: e.word, bin })));
      return item(ctx, ['1 сричка', '2 срички', '3 срички'], cards, { question: 'Колко срички има думата?', terms: ['сричка'],
        words: cards.map((c) => c.text), explain: 'Сричките са толкова, колкото са гласните звукове в думата.' });
    },

    'g1.word.word_vs_sentence': (ctx) => {
      const ws = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 3);
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.text.split(' ').length <= 5), 3);
      if (!ws) return null;
      return item(ctx, ['дума', 'изречение'], [...ws.map((e) => ({ text: e.word, bin: 0 })), ...ss.map((s) => ({ text: s.text, bin: 1 }))],
        { question: 'Дума или изречение?', terms: ['дума', 'изречение'], words: ws.map((e) => e.word),
          explain: 'Изречението е от няколко думи, казва нещо цяло, започва с главна буква и завършва със знак.' });
    },

    'g1.text.units': (ctx) => {
      const ws = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 2);
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl'), 6);
      if (!ws) return null;
      const texts = [ss[2].text + ' ' + ss[3].text, ss[4].text + ' ' + ss[5].text];
      return item(ctx, ['дума', 'изречение', 'текст'], [...ws.map((e) => ({ text: e.word, bin: 0 })),
        { text: ss[0].text, bin: 1 }, { text: ss[1].text, bin: 1 }, ...texts.map((t) => ({ text: t, bin: 2 }))],
      { question: 'Дума, изречение или текст?', terms: ['дума', 'изречение', 'текст'], words: ws.map((e) => e.word),
        explain: 'Думите правят изречение. Няколко изречения едно след друго правят текст.' });
    },

    'g1.text.communication': (ctx) => {
      const sit = ctx.lex.situations;
      if (ctx.rng.chance(0.5)) {
        return item(ctx, ['с думи', 'без думи'], fromPools(ctx, [sit.filter((s) => s.language === 'езиково').map((s) => s.what),
          sit.filter((s) => s.language === 'неезиково').map((s) => s.what)], 3),
        { question: 'Как общуваме: с думи или без думи?', terms: ['общуване'], explain: 'Без думи общуваме с жест, с усмивка, с поглед.' });
      }
      const lang = sit.filter((s) => s.medium);
      return item(ctx, ['устно', 'писмено'], fromPools(ctx, [lang.filter((s) => s.medium === 'устно').map((s) => s.what),
        lang.filter((s) => s.medium === 'писмено').map((s) => s.what)], 3),
      { question: 'Устно (говорим) или писмено (пишем)?', terms: ['общуване'], explain: 'Устно — говорим и слушаме. Писмено — пишем и четем.' });
    },

    'g1.word.meaning': (ctx) => topicSort(ctx, true),
    'g2.dict.meaning': (ctx) => topicSort(ctx, false),

    'g1.spell.capital_names': (ctx) => {
      const ps = sampleFree(ctx, ctx.lex.proper.filter((e) => e.noun.proper_kind !== 'place' || e.word !== 'България'), 3);
      const cs = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 3);
      if (!ps || !cs) return null;
      return item(ctx, ['с главна буква', 'с малка буква'], [...ps.map((e) => ({ text: e.word.toLowerCase(), bin: 0 })),
        ...cs.map((e) => ({ text: e.word, bin: 1 }))], { question: 'С каква буква пишем думата?', terms: ['главна и малка буква'],
        words: [...ps, ...cs].map((e) => e.word), explain: 'Имената на хора, животни, градове, реки и планини пишем с главна буква.' });
    },

    'g1.punct.end_marks': (ctx) => sentenceSort(ctx, ['decl', 'interrog', 'excl'], ['.', '?', '!'],
      { question: 'Какъв знак стои в края?', terms: ['изречение'], explain: 'Когато казваме — точка. Когато питаме — ?. Когато викаме от радост или учудване — !.' }),
    'g1.sent.purpose': (ctx) => sentenceSort(ctx, ['decl', 'interrog'], ['казва нещо', 'пита'],
      { question: 'Изречението казва ли нещо, или пита?', terms: ['изречение'], explain: 'Изречението, което пита, завършва с ?.' }),
    'g2.punct.decl_interrog': (ctx) => sentenceSort(ctx, ['decl', 'interrog'], ['.', '?'],
      { question: 'Точка или въпросителен знак?', terms: ['точка', 'въпросителен знак', 'съобщително изречение', 'въпросително изречение'],
        explain: 'Съобщителното изречение завършва с точка, въпросителното — с въпросителен знак.' }),
    'g2.sent.decl_interrog': (ctx) => sentenceSort(ctx, ['decl', 'interrog'], [TYPE_BG.decl, TYPE_BG.interrog],
      { question: 'Какво е изречението?', terms: ['съобщително изречение', 'въпросително изречение'],
        explain: 'Съобщителното изречение казва нещо. Въпросителното пита.' }),
    'g3.sent.exclamatory': (ctx) => sentenceSort(ctx, ['decl', 'excl'], [TYPE_BG.decl, TYPE_BG.excl],
      { question: 'Съобщително или възклицателно?', terms: ['съобщително изречение', 'възклицателно изречение'],
        explain: 'Възклицателното изречение изразява чувство: радост, учудване, болка.' }),
    'g3.sent.four_types': (ctx) => sentenceSort(ctx, ['decl', 'interrog', 'excl', 'imper'],
      [TYPE_BG.decl, TYPE_BG.interrog, TYPE_BG.excl, TYPE_BG.imper],
      { question: 'Какво е изречението по цел?', terms: ['съобщително изречение', 'въпросително изречение', 'възклицателно изречение', 'подбудително изречение'],
        explain: 'Съобщително — казва. Въпросително — пита. Възклицателно — чувство. Подбудително — кара някого да направи нещо.' }),
    'g3.punct.excl_imper': (ctx) => sentenceSort(ctx, ['decl', 'excl'], ['.', '!'],
      { question: 'Точка или удивителен знак?', terms: ['удивителен знак', 'възклицателно изречение'],
        explain: 'Възклицателното изречение завършва с удивителен знак.' }),
    'g3.sent.imperative': (ctx) => {
      const kinds = ctx.rng.sample(['заповед', 'молба', 'съвет', 'забрана'], 3);
      const pool = ctx.lex.sentences.filter((s) => s.type === 'imper');
      const cards = kinds.flatMap((k, bin) => ctx.rng.sample(pool.filter((s) => s.imper_kind === k), 2).map((s) => ({ text: s.text, bin })));
      return item(ctx, kinds, cards, { question: 'Какво е подбудителното изречение: заповед, молба, съвет или забрана?',
        terms: ['подбудително изречение'], explain: 'Молбата често има „моля“. Забраната има „не“. Съветът казва какво е добре да правим.' });
    },

    'g1.syll.hyphenation': (ctx) => hyphenSort(ctx, 2),
    'g2.syll.hyphenation_long': (ctx) => hyphenSort(ctx, 3),

    'g2.phon.stress_syllable': (ctx) => {
      const pool = forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.syllables.length === 2 && !e.doubt);
      const a = sampleFree(ctx, pool.filter((e) => e.stress === 1), 3), b = sampleFree(ctx, pool.filter((e) => e.stress === 2), 3);
      if (!a || !b) return null;
      return item(ctx, ['първата сричка', 'втората сричка'], [...a.map((e) => ({ text: e.word, bin: 0 })), ...b.map((e) => ({ text: e.word, bin: 1 }))],
        { question: 'Коя сричка е ударена?', terms: ['ударена и неударена сричка'], words: [...a, ...b].map((e) => e.word),
          explain: 'Кажи думата бавно и силно. Ударената сричка звучи най-силно.' });
    },

    'g2.phon.stressed_words': (ctx) => {
      const c = ctx.lex.closed.clitics || {};
      const unstressed = [...(c.prepositions || []), ...(c.conjunctions || []), ...(c.particles || [])];
      const ws = sampleFree(ctx, forGrade(ctx.lex.words.filter((e) => e.pos !== 'noun' || e.noun.kind === 'common'), ctx.skill), 3);
      if (!ws) return null;
      return item(ctx, ['с ударение', 'без ударение'], [...ws.map((e) => ({ text: e.word, bin: 0 })),
        ...ctx.rng.sample(unstressed, 3).map((t) => ({ text: t, bin: 1 }))],
      { question: 'Думата има ли ударение?', terms: ['ударение'], words: ws.map((e) => e.word),
        explain: 'Малките думички като в, на, и, не, се, ли нямат свое ударение. Те се изговарят заедно със съседната дума.' });
    },

    'g2.spell.separate_words': (ctx) => {
      const pairs = [];
      for (let i = 0; i < 3; i++) { const j = joinedClitic(ctx); if (j) pairs.push(j); }
      if (pairs.length < 3) return null;
      const cards = pairs.flatMap((p, i) => (i % 2 ? [{ text: p.right, bin: 0 }, { text: p.wrong, bin: 1 }] : [{ text: p.wrong, bin: 1 }, { text: p.right, bin: 0 }]));
      return item(ctx, ['правилно', 'грешно'], cards, { question: 'Правилно ли е написано?', terms: ['дума'],
        explain: 'Малките думички (в, на, не, се, ли …) пишем отделно от другите думи.' });
    },

    'g2.phon.narrow_wide': (ctx) => item(ctx, ['широки гласни', 'тесни гласни'],
      fromPools(ctx, [['а', 'о', 'е'], ['ъ', 'у', 'и']], 2).concat(fromPools(ctx, [['а', 'о', 'е'], ['ъ', 'у', 'и']], 1).map((c) => ({ ...c, text: c.text.toUpperCase() }))),
    { question: 'Широка или тясна гласна?', terms: ['тесни и широки гласни'], explain: 'Двойките са а–ъ, о–у, е–и. Първата е широка, втората е тясна.' }),

    'g2.phon.voiced_voiceless': (ctx) => item(ctx, ['звучни', 'беззвучни'],
      fromPools(ctx, [Object.keys(VOICED_TO_VOICELESS).concat(['дж', 'дз']), Object.values(VOICED_TO_VOICELESS).concat(['ч', 'ц'])], 4),
      { question: 'Звучна или беззвучна съгласна?', terms: ['звучни и беззвучни съгласни'], explain: 'Звучните казваме с глас: б, в, г, д, ж, з, дж, дз. Беззвучните са техните двойки: п, ф, к, т, ш, с, ч, ц.' }),

    'g2.pos.verb': (ctx) => posSort(ctx, ['verb'], ['глагол', 'друга дума'], ['глагол'], 'Глаголът назовава действие: какво прави?'),
    'g2.pos.noun': (ctx) => posSort(ctx, ['noun'], ['съществително име', 'друга дума'], ['съществително име'], 'Съществителното име назовава предмет, човек, животно: кой? какво?'),
    'g2.pos.adjective': (ctx) => posSort(ctx, ['adjective'], ['прилагателно име', 'друга дума'], ['прилагателно име'], 'Прилагателното име назовава признак: какъв? каква?'),
    'g2.pos.three_parts': (ctx) => {
      const [v, n, a] = [ctx.lex.verbs, ctx.lex.nouns, ctx.lex.adjectives].map((p) => sampleFree(ctx, forGrade(p, ctx.skill).filter((e) => !e.prefix), 2));
      if (!v || !n || !a) return null;
      return item(ctx, ['глагол', 'съществително име', 'прилагателно име'],
        [...v.map((e) => ({ text: e.word, bin: 0 })), ...n.map((e) => ({ text: e.word, bin: 1 })), ...a.map((e) => ({ text: e.word, bin: 2 }))],
        { question: 'Коя част на речта е думата?', terms: ['част на речта', 'глагол', 'съществително име', 'прилагателно име'],
          words: [...v, ...n, ...a].map((e) => e.word), explain: 'Глагол — какво прави? Съществително — кой? какво? Прилагателно — какъв?' });
    },

    'g2.verb.number': (ctx) => {
      const vs = sampleFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((e) => !e.prefix), 6);
      if (!vs) return null;
      const cards = vs.map((e, i) => { const bin = i % 2; const f = e.verb.present[bin ? 3 + ctx.rng.int(3) : ctx.rng.int(3)]; return { text: f.w, bin }; });
      return item(ctx, ['единствено число', 'множествено число'], cards, { question: 'В какво число е глаголът?', terms: ['глагол', 'число'],
        words: vs.map((e) => e.word), explain: 'Единствено число — върши един (аз, ти, той). Множествено — вършат много (ние, вие, те).' });
    },

    'g3.verb.person': (ctx) => {
      const vs = sampleFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((e) => !e.prefix), 6);
      if (!vs) return null;
      const cards = vs.map((e, i) => { const p = i % 3; const f = e.verb.present[p + (ctx.rng.chance(0.5) ? 3 : 0)]; return { text: f.w, bin: p }; });
      return item(ctx, ['1 лице', '2 лице', '3 лице'], cards, { question: 'В кое лице е глаголът?', terms: ['глагол', 'лице'],
        words: vs.map((e) => e.word), explain: '1 лице — аз, ние. 2 лице — ти, вие. 3 лице — той, тя, то, те. Сложи пред глагола аз, ти, той … и чуй.' });
    },

    'g2.noun.gender': (ctx) => {
      const by = ['m', 'f', 'n'].map((g) => sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.gender === g), 2));
      if (by.some((x) => !x)) return null;
      return item(ctx, ['мъжки род', 'женски род', 'среден род'], by.flatMap((p, bin) => p.map((e) => ({ text: e.word, bin }))),
        { question: 'В какъв род е съществителното име?', terms: ['съществително име', 'род'], words: by.flat().map((e) => e.word),
          explain: 'Кажи „един“, „една“ или „едно“ пред думата: един стол (м. р.), една маса (ж. р.), едно дърво (ср. р.).' });
    },

    'g2.noun.number': (ctx) => {
      const ns = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.plural), 6);
      if (!ns) return null;
      return item(ctx, ['единствено число', 'множествено число'], ns.map((e, i) => ({ text: i % 2 ? e.noun.plural.w : e.word, bin: i % 2 })),
        { question: 'В какво число е думата?', terms: ['съществително име', 'число'], words: ns.map((e) => e.word),
          explain: 'Единствено число — едно нещо. Множествено число — много неща.' });
    },

    'g2.noun.diminutive': (ctx) => {
      const ns = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.diminutive), 6);
      if (!ns) return null;
      return item(ctx, ['умалително', 'не е умалително'], ns.map((e, i) => ({ text: i % 2 ? e.word : e.noun.diminutive.w, bin: i % 2 })),
        { question: 'Умалително ли е съществителното име?', terms: ['умалително съществително име'], words: ns.map((e) => e.word),
          explain: 'Умалителното име назовава нещо малко или мило: стол → столче.' });
    },

    'g2.noun.proper_common': (ctx) => {
      const ps = sampleFree(ctx, ctx.lex.proper, 3), cs = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 3);
      if (!ps || !cs) return null;
      return item(ctx, ['собствено име', 'нарицателно име'], [...ps.map((e) => ({ text: e.word.toUpperCase(), bin: 0 })), ...cs.map((e) => ({ text: e.word.toUpperCase(), bin: 1 }))],
        { question: 'Собствено или нарицателно съществително име?', terms: ['съществително собствено име', 'съществително нарицателно име'],
          words: [...ps, ...cs].map((e) => e.word), explain: 'Собственото име е името на един определен човек, град, река. Нарицателното е общо име.' });
    },

    'g2.adj.gender_number': (ctx) => {
      const as = sampleFree(ctx, forGrade(ctx.lex.adjectives, ctx.skill), 4);
      if (!as) return null;
      const keys = ctx.rng.shuffle(['m', 'f', 'n', 'pl']);
      const cards = as.map((e, i) => { const k = keys[i]; return { text: k === 'm' ? e.word : e.adjective[k].w, bin: ['m', 'f', 'n', 'pl'].indexOf(k) }; });
      return item(ctx, ['мъжки род', 'женски род', 'среден род', 'множествено число'], cards,
        { question: 'Какъв е родът или числото на прилагателното име?', terms: ['прилагателно име', 'род', 'число'], words: as.map((e) => e.word),
          explain: 'Сложи пред него „той“, „тя“, „то“ или „те“: (той е) червен, (тя е) червена, (то е) червено, (те са) червени.' });
    },

    'g2.dict.alphabetical': (ctx) => {
      const ws = sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill), 6);
      if (!ws) return null;
      const half = (w) => (ALPHABET.indexOf(w[0]) <= ALPHABET.indexOf('м') ? 0 : 1);
      return item(ctx, ['от А до М', 'от Н до Я'], ws.map((e) => ({ text: e.word, bin: half(e.word) })),
        { question: 'В коя половина на речника е думата?', terms: ['азбучен ред'], words: ws.map((e) => e.word),
          explain: 'Гледай първата буква. Буквите от а до м са в първата половина на азбуката.' });
    },

    'g2.dict.speech_vs_spelling': (ctx) => {
      const diff = sampleFree(ctx, ctx.lex.checks.filter((c) => c.heard !== undefined && c.form === c.entry.word && (c.entry.grade_min || 1) <= ctx.skill.grade), 3, (c) => c.entry.word);
      const same = sampleFree(ctx, ctx.lex.nouns.filter((e) => e.syllables.length === 1 && !(e.word.slice(-1) in VOICED_TO_VOICELESS) && !e.check_forms?.some((c) => c.heard !== undefined)), 3);
      if (!diff || !same) return null;
      return item(ctx, ['пише се, както се чува', 'пише се различно'], [...same.map((e) => ({ text: e.word, bin: 0 })), ...diff.map((c) => ({ text: c.form, bin: 1 }))],
        { question: 'Пишем ли думата така, както я чуваме?', terms: ['правописен речник'], words: [...same.map((e) => e.word), ...diff.map((c) => c.entry.word)],
          explain: 'Неударените гласни и звучните съгласни в края на думата чуваме различно. Провери в правописния речник.' });
    },

    'g2.sent.phrase_vs_sentence': (ctx) => {
      const ph = [0, 1, 2].map(() => phrase(ctx)).filter(Boolean);
      const ss = ctx.rng.sample(ctx.lex.sentences.filter((s) => s.type === 'decl' && s.text.split(' ').length <= 5), 3);
      if (ph.length < 3) return null;
      return item(ctx, ['словосъчетание', 'изречение'], [...ph.map((p) => ({ text: p.text, bin: 0 })), ...ss.map((s) => ({ text: s.text, bin: 1 }))],
        { question: 'Словосъчетание или изречение?', terms: ['словосъчетание', 'изречение'], words: ph.map((p) => p.noun),
          explain: 'Изречението казва нещо цяло и има знак в края. Словосъчетанието е само част: „зелена трева“.' });
    },

    'g3.morph.root': (ctx) => familySort(ctx, (f) => `корен ${f.root.split('|')[0]}-`, 'По кой корен си приличат думите?', ['корен'], 'Думите с еднакъв корен имат обща част и близко значение: гора, горски, горичка.'),
    'g3.morph.related_words': (ctx) => familySort(ctx, (f) => `сродни на „${f.words[0]}“`, 'Сложи сродните думи заедно.', ['сродни думи'], 'Сродните думи имат общ корен и близко значение: гора, горски, горичка.'),

    'g3.morph.prefix_root': (ctx) => {
      const by = {};
      for (const e of ctx.lex.prefixed) (by[e.prefix] ||= []).push(e);
      const prefixes = ctx.rng.sample(Object.keys(by).filter((p) => by[p].length >= 2), 3);
      if (prefixes.length < 3) return null;
      const cards = prefixes.flatMap((p, bin) => ctx.rng.sample(by[p], 2).map((e) => ({ text: e.word, bin })));
      return item(ctx, prefixes.map((p) => `представка ${p}-`), cards, { question: 'Каква представка има думата?', terms: ['представка', 'корен'],
        words: cards.map((c) => c.text), explain: 'Представката стои пред корена: из-пратя, на-пиша.' });
    },

    'g3.pos.aux_sam': (ctx) => {
      const sam = uniq(Object.values(ctx.lex.closed.sam || {}));
      const vs = sampleFree(ctx, ctx.lex.verbs.filter((e) => !e.prefix), 3);
      if (!vs || sam.length < 3) return null;
      return item(ctx, ['форма на „съм“', 'друг глагол'], [...ctx.rng.sample(sam, 3).map((t) => ({ text: t, bin: 0 })),
        ...vs.map((e) => ({ text: e.verb.present[ctx.rng.int(6)].w, bin: 1 }))],
      { question: 'Форма на спомагателния глагол „съм“ ли е?', terms: ['спомагателен глагол съм'], words: vs.map((e) => e.word),
        explain: 'Формите на „съм“ са: съм, си, е, сме, сте, са.' });
    },

    'g3.pos.pronoun': (ctx) => {
      const pr = (ctx.lex.closed.pronouns || []).map((p) => p.word);
      const ws = sampleFree(ctx, ctx.lex.nouns, 3);
      if (!ws) return null;
      return item(ctx, ['лично местоимение', 'друга дума'], [...ctx.rng.sample(pr, 3).map((t) => ({ text: t, bin: 0 })), ...ws.map((e) => ({ text: e.word, bin: 1 }))],
        { question: 'Лично местоимение ли е?', terms: ['лично местоимение'], words: ws.map((e) => e.word),
          explain: 'Личните местоимения са: аз, ти, той, тя, то, ние, вие, те.' });
    },

    'g3.pron.person_number': (ctx) => {
      const pr = ctx.lex.closed.pronouns || [];
      if (ctx.rng.chance(0.5)) {
        return item(ctx, ['1 лице', '2 лице', '3 лице'], ctx.rng.sample(pr, 6).map((p) => ({ text: p.word, bin: p.person - 1 })),
          { question: 'В кое лице е местоимението?', terms: ['лично местоимение', 'лице'], explain: '1 лице — аз, ние. 2 лице — ти, вие. 3 лице — той, тя, то, те.' });
      }
      return item(ctx, ['единствено число', 'множествено число'], ctx.rng.sample(pr, 6).map((p) => ({ text: p.word, bin: p.number === 'sg' ? 0 : 1 })),
        { question: 'В какво число е местоимението?', terms: ['лично местоимение', 'число'], explain: 'Ние, вие, те са за много. Аз, ти, той, тя, то са за един.' });
    },

    'g3.pron.usage': (ctx) => {
      const by = ['m', 'f', 'n'].map((g) => sampleFree(ctx, ctx.lex.nouns.filter((e) => e.noun.gender === g), 1));
      const pl = sampleFree(ctx, ctx.lex.nouns.filter((e) => e.noun.plural), 2);
      if (by.some((x) => !x) || !pl) return null;
      const bins = ['той', 'тя', 'то', 'те'];
      const cards = [...by.map((x, i) => ({ text: x[0].word, bin: i })), ...pl.map((e) => ({ text: e.noun.plural.w, bin: 3 }))];
      return item(ctx, bins, cards, { question: 'С кое лично местоимение заменяме думата?', terms: ['лично местоимение'],
        words: [...by.flat(), ...pl].map((e) => e.word), explain: 'Мъжки род — той, женски — тя, среден — то, за много — те.' });
    },
    'g3.adj.degrees': (ctx) => {
      const as = sampleFree(ctx, forGrade(ctx.lex.adjectives, ctx.skill).filter((e) => e.adjective.degrees), 6);
      if (!as) return null;
      return item(ctx, ['по- (повече)', 'най- (най-много)', 'без по- и най-'], as.map((e, i) => {
        const b = i % 3; return { text: [e.adjective.comparative, e.adjective.superlative, e.word][b], bin: b };
      }), { question: 'Сравнява ли прилагателното име?', terms: ['степенувано прилагателно име'], words: as.map((e) => e.word),
        explain: '„по-“ сравнява две неща: по-висок. „най-“ казва, че е повече от всички: най-висок.' });
    },

    'g3.adj.degree_spelling': (ctx) => {
      const as = sampleFree(ctx, ctx.lex.adjectives.filter((e) => e.adjective.degrees), 3);
      if (!as) return null;
      const cards = as.flatMap((e, i) => {
        const p = i % 2 ? 'най' : 'по';
        return [{ text: `${p}-${e.word}`, bin: 0 }, { text: ctx.rng.chance(0.5) ? `${p} ${e.word}` : `${p}${e.word}`, bin: 1 }];
      });
      return item(ctx, ['правилно', 'грешно'], cards, { question: 'Правилно ли е написано?', terms: ['степенувано прилагателно име'],
        words: as.map((e) => e.word), explain: '„по-“ и „най-“ пишем с малко тире, слято: по-висок, най-висок.' });
    },

    'g3.pron.spelling': (ctx) => item(ctx, ['правилно', 'грешно'], ctx.rng.shuffle([
      { text: 'аз', bin: 0 }, { text: 'ас', bin: 1 }, { text: 'той', bin: 0 }, { text: 'тои', bin: 1 },
      { text: 'Аз', bin: 0 }, { text: 'Тоий', bin: 1 }]).slice(0, 6),
    { question: 'Правилно ли е написано личното местоимение?', terms: ['лично местоимение'], explain: 'Пишем „аз“ със з и „той“ с й.' }),

    'g3.lex.literal_figurative': (ctx) => {
      const lit = ctx.rng.sample(ctx.lex.meanings.filter((s) => s.meaning === 'literal'), 3);
      const fig = ctx.rng.sample(ctx.lex.meanings.filter((s) => s.meaning === 'figurative'), 3);
      return item(ctx, ['пряко значение', 'преносно значение'], [...lit.map((s) => ({ text: s.text, bin: 0, hl: s.highlight })),
        ...fig.map((s) => ({ text: s.text, bin: 1, hl: s.highlight }))],
      { question: 'В какво значение е подчертаната дума?', terms: ['пряко значение', 'преносно значение'],
        explain: 'Пряко значение — основното. Преносно — когато думата е пренесена към нещо, което прилича: златно сърце.' });
    },

    'g3.lex.synonyms_vs_related': (ctx) => {
      const syn = ctx.rng.sample(ctx.lex.synonyms, 3).map((g) => ctx.rng.sample(g.words, 2).join(' – '));
      const fam = ctx.rng.sample(ctx.lex.families, 3).map((g) => ctx.rng.sample(g.words, 2).join(' – '));
      return item(ctx, ['синоними', 'сродни думи'], [...syn.map((t) => ({ text: t, bin: 0 })), ...fam.map((t) => ({ text: t, bin: 1 }))],
        { question: 'Синоними или сродни думи?', terms: ['синоними', 'сродни думи'],
          explain: 'Синонимите са различни думи с близко значение: смел – храбър. Сродните думи имат общ корен: гора – горски.' });
    },
  },
};

function topicSort(ctx, emoji) {
  const TOP = { food: 'храна', animals: 'животни', nature: 'природа', home: 'у дома', things: 'вещи', town: 'в града' };
  const tops = ctx.rng.sample(Object.keys(TOP), 2);
  const picks = tops.map((t) => sampleFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((e) => e.noun.topic === t && (!emoji || e.emoji)), 3));
  if (picks.some((p) => !p)) return null;
  return item(ctx, tops.map((t) => TOP[t]), picks.flatMap((p, bin) => p.map((e) => ({ text: emoji ? `${e.emoji} ${e.word}` : e.word, bin }))),
    { question: 'Къде е мястото на думата?', terms: ['дума'], words: picks.flat().map((e) => e.word), explain: 'Помисли какво значи думата.' });
}

function posSort(ctx, pos, bins, terms, explain) {
  const pool = forGrade(ctx.lex.words.filter((e) => !e.prefix && (e.pos !== 'noun' || e.noun.kind === 'common')), ctx.skill);
  const yes = sampleFree(ctx, pool.filter((e) => pos.includes(e.pos)), 3), no = sampleFree(ctx, pool.filter((e) => !pos.includes(e.pos)), 3);
  if (!yes || !no) return null;
  return item(ctx, bins, [...yes.map((e) => ({ text: e.word, bin: 0 })), ...no.map((e) => ({ text: e.word, bin: 1 }))],
    { question: `${cap(bins[0])} ли е думата?`, terms, words: [...yes, ...no].map((e) => e.word), explain });
}

function hyphenSort(ctx, minSyl) {
  const pool = forGrade(ctx.lex.words, ctx.skill).filter((e) => e.syllables.length >= minSyl && e.hyphenation.length);
  const ws = sampleFree(ctx, pool, 4);
  if (!ws) return null;
  const cards = [];
  ws.forEach((e, i) => {
    if (i % 2) cards.push({ text: ctx.rng.pick(e.hyphenation), bin: 0 });
    else { const b = badHyphen(ctx, e.word); if (b) cards.push({ text: b, bin: 1 }); }
  });
  return item(ctx, ['правилно', 'грешно'], cards, { question: 'Правилно ли е пренесена думата?', terms: ['сричка'], words: ws.map((e) => e.word),
    explain: 'Пренасяме по срички. Не оставяме и не пренасяме една буква. Не делим дж, й от гласната преди нея, ьо от съгласната.' });
}

function familySort(ctx, label, question, terms, explain) {
  const fams = ctx.rng.sample(ctx.lex.families.filter((f) => f.root && f.words.length >= 3), 3);
  if (fams.length < 3) return null;
  const roots = fams.map((f) => f.root.split('|'));
  // no two families whose roots look alike (лет/лят)
  if (roots.some((r, i) => roots.some((q, j) => i !== j && r.some((x) => q.some((y) => x.includes(y) || y.includes(x)))))) return null;
  const cards = fams.flatMap((f, bin) => ctx.rng.sample(f.words, 2).map((w) => ({ text: w, bin })));
  return item(ctx, fams.map(label), cards, { question, terms, words: cards.map((c) => c.text), explain });
}

export { item as sortItem };
