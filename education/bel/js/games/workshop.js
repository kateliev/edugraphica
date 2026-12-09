/*! edugraphica.org — BEL game · Работилница за думи: change a word into another form · PolyForm Noncommercial 1.0.0 */
import { VOWELS, stressedIndex } from '../core/bg.js';
import { choice, forGrade, pickFree, uniq, cap } from './util.js';

const PRON = ['аз', 'ти', 'той', 'ние', 'вие', 'те'];

/** Words that prove a letter: the check word, plus forms that do not prove it. */
function proofChoice(ctx, kinds, onlyRelated = false) {
  let pool = ctx.lex.checks.filter((c) => kinds.includes(c.kind) && c.check && (c.entry.grade_min || 1) <= ctx.skill.grade);
  if (onlyRelated) pool = pool.filter((c) => (c.entry.family || []).includes(c.check.w));
  const c = pickFree(ctx, pool, (x) => x.entry.word);
  if (!c) return null;
  const shows = (w) => {
    const e = ctx.lex.byWord.get(ctx.lex.formOf.get(w));
    if (!e) return true;
    const f = [{ w: e.word, s: e.stress }, ...Object.values(e.noun || {}), ...Object.values(e.adjective || {}), ...(e.verb?.present || [])].find((x) => x?.w === w);
    if (!f) return true;
    if (VOWELS.has(c.letter)) { const i = stressedIndex(f.w, f.s); return f.w[i] === c.letter; }
    return [...w].some((ch, i) => ch === c.letter && VOWELS.has(w[i + 1] || ''));
  };
  const cand = uniq([...(c.entry.family || []), c.entry.noun?.diminutive?.w, c.entry.noun?.plural?.w].filter((w) => w && w !== c.check.w && w !== c.form && !shows(w)));
  const fill = ctx.rng.sample(ctx.lex.nouns.filter((e) => !e.word.includes(c.letter)).map((e) => e.word), 3);
  const wrong = uniq([...cand, ...fill]).slice(0, 2);
  return choice(ctx.rng, c.check.w, wrong, {
    question: `С коя дума проверяваме „${c.letter}“ в думата?`, display: c.form.slice(0, c.at) + c.letter.toUpperCase() + c.form.slice(c.at + 1),
    key: `shop:proof:${c.form}:${c.at}`, words: [c.entry.word], terms: ['дума'],
    explain: ctx.skill.grade === 1 ? `В „${c.check.w}“ буквата се чува ясно.`
      : VOWELS.has(c.letter) ? `В „${c.check.w}“ гласната е под ударение и се чува ясно.` : `В „${c.check.w}“ след съгласната има гласна и тя се чува ясно.`,
  });
}

export const game = {
  id: 'shop',
  title: 'Работилница за думи',
  icon: 'construction',
  modes: {
    'g2.noun.diminutive': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((x) => x.noun.diminutive));
      if (!e) return null;
      const right = e.noun.diminutive.w;
      const wrong = uniq([e.word + 'че', e.word + 'чка', e.word + 'ичка', e.word + 'ле'].filter((w) => w !== right && !ctx.lex.formOf.has(w))).slice(0, 2);
      return choice(ctx.rng, right, wrong, { question: 'Направи го малко и мило:', display: `${e.emoji || ''} ${e.word} → ?`.trim(),
        key: `shop:dim:${e.word}`, words: [e.word], terms: ['умалително съществително име'], explain: `${e.word} → ${right}.` });
    },
    'g2.noun.number': (ctx) => {
      const e = pickFree(ctx, forGrade(ctx.lex.nouns, ctx.skill).filter((x) => x.noun.plural));
      if (!e) return null;
      const right = e.noun.plural.w;
      const base = e.word.replace(/[аяоеъ]$/, '');
      const wrong = uniq([base + 'и', base + 'ове', base + 'а', e.word + 'та'].filter((w) => w !== right)).slice(0, 2);
      return choice(ctx.rng, right, wrong, { question: 'Направи го много:', display: `един/една/едно ${e.word} → много ?`,
        key: `shop:pl:${e.word}`, words: [e.word], terms: ['съществително име', 'число'], explain: `${e.word} → ${right}.` });
    },
    'g2.noun.plural_vowel_drop': (ctx) => {
      const e = pickFree(ctx, ctx.lex.nouns.filter((x) => x.noun.plural && /ъ[^ъаоуеиюя]$/.test(x.word)));
      if (!e) return null;
      return choice(ctx.rng, e.word, [e.word.replace(/ъ([^ъ]*)$/, '$1')], { question: `Много ${e.noun.plural.w}. А един?`,
        key: `shop:drop:${e.word}`, words: [e.word], terms: ['съществително име', 'число'], explain: `Един ${e.word}, много ${e.noun.plural.w}.` });
    },
    'g3.adj.degrees': (ctx) => {
      const a = pickFree(ctx, ctx.lex.adjectives.filter((x) => x.adjective.degrees));
      if (!a) return null;
      const sup = ctx.rng.chance(0.5);
      return choice(ctx.rng, sup ? a.adjective.superlative : a.adjective.comparative, [sup ? a.adjective.comparative : a.adjective.superlative, a.word], {
        question: sup ? 'Повече от всички:' : 'Повече от другия:', display: `${a.word} → ?`, key: `shop:deg:${a.word}:${sup}`, words: [a.word],
        terms: ['степенувано прилагателно име'], explain: '„по-“ сравнява две неща, „най-“ — с всички.' });
    },
    'g3.adj.degree_spelling': (ctx) => {
      const a = pickFree(ctx, ctx.lex.adjectives.filter((x) => x.adjective.degrees));
      if (!a) return null;
      const p = ctx.rng.pick(['по', 'най']);
      return choice(ctx.rng, `${p}-${a.word}`, [`${p} ${a.word}`, `${p}${a.word}`], { question: 'Как се пише?', display: `${p} + ${a.word}`,
        key: `shop:degsp:${a.word}:${p}`, words: [a.word], terms: ['степенувано прилагателно име'], explain: '„по-“ и „най-“ пишем с малко тире: по-висок, най-висок.' });
    },
    'g3.morph.prefix_root': (ctx) => {
      const e = pickFree(ctx, ctx.lex.prefixed.filter((x) => x.pos === 'verb'));
      if (!e) return null;
      const others = uniq(ctx.lex.prefixed.map((x) => x.prefix)).filter((p) => p !== e.prefix);
      return choice(ctx.rng, `${e.prefix}-`, ctx.rng.sample(others, 2).map((p) => `${p}-`), {
        question: 'Каква представка има думата?', display: e.word, key: `shop:pre:${e.word}`, words: [e.word], terms: ['представка', 'корен'],
        explain: `${e.prefix}-${e.word.slice(e.prefix.length)}: представката „${e.prefix}“ е пред корена „${e.root}“.` });
    },
    'g3.spell.prefix': (ctx) => {
      const e = pickFree(ctx, ctx.lex.prefixed);
      if (!e) return null;
      const p = e.prefix, rest = e.word.slice(p.length), last = p.slice(-1);
      const wrong = uniq([last === rest[0] ? p + rest.slice(1) : null, p.slice(0, -1) + ({ з: 'с', д: 'т', с: 'з', т: 'д' }[last] || last) + rest].filter((w) => w && w !== e.word));
      if (!wrong.length) return null;
      return choice(ctx.rng, e.word, wrong, { question: 'Събери представката и думата:', display: `${p} + ${rest}`, key: `shop:prespell:${e.word}`,
        words: [e.word], terms: ['представка'], explain: `Представката се пише винаги еднакво: ${p}-${rest} → ${e.word}.` });
    },
    'g2.verb.forms': (ctx) => verbForm(ctx, ctx.rng.pick([0, 3, 5])),
    'g3.verb.person': (ctx) => verbForm(ctx, ctx.rng.int(6)),
    'g2.verb.number': (ctx) => {
      const v = pickFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((x) => !x.prefix));
      if (!v) return null;
      const p = v.verb.present;
      return choice(ctx.rng, p[5].w, [p[2].w, p[3].w], { question: 'Направи го за много:', display: `той ${p[2].w} → те ?`, key: `shop:vnum:${v.word}`,
        words: [v.word], terms: ['глагол', 'число'], explain: `той ${p[2].w} — те ${p[5].w}.` });
    },
    'g2.adj.vowel_drop': (ctx) => {
      const a = pickFree(ctx, ctx.lex.adjectives.filter((e) => /ъ[^ъаоуеиюя]$/.test(e.word)));
      if (!a) return null;
      return choice(ctx.rng, a.adjective.f.w, [a.word + 'а', a.adjective.n.w], { question: 'Направи го в женски род:', display: `${a.word} → тя е ?`,
        key: `shop:adrop:${a.word}`, words: [a.word], terms: ['прилагателно име', 'род'], explain: `${a.word} → ${a.adjective.f.w}: ъ изпада.` });
    },
    'g2.adj.gender_number': (ctx) => {
      const a = pickFree(ctx, forGrade(ctx.lex.adjectives, ctx.skill));
      if (!a) return null;
      const k = ctx.rng.pick(['f', 'n', 'pl']);
      const pron = { f: 'тя е', n: 'то е', pl: 'те са' }[k];
      return choice(ctx.rng, a.adjective[k].w, ['f', 'n', 'pl'].filter((x) => x !== k).map((x) => a.adjective[x].w), {
        question: 'Промени прилагателното име:', display: `той е ${a.word} → ${pron} ?`, key: `shop:agn:${a.word}:${k}`, words: [a.word],
        terms: ['прилагателно име', 'род', 'число'], explain: `той е ${a.word}, тя е ${a.adjective.f.w}, то е ${a.adjective.n.w}, те са ${a.adjective.pl.w}.` });
    },
    'g2.sent.question_forms': (ctx) => {
      const s = ctx.rng.pick(ctx.lex.sentences.filter((x) => x.type === 'decl' && x.text.split(' ').length <= 5));
      const body = s.text.slice(0, -1);
      return choice(ctx.rng, `${body}, нали?`, [`Нали ${body.charAt(0).toLowerCase() + body.slice(1)}.`, `${body}, нали.`], {
        question: 'Направи въпрос с „нали“:', display: s.text, key: `shop:nali:${s.id}`, terms: ['въпросително изречение'], optionStyle: 'sentence',
        explain: 'Въпросът с „нали“ завършва с въпросителен знак.' });
    },
    'g3.morph.related_words': (ctx) => {
      const f = ctx.rng.pick(ctx.lex.families.filter((x) => x.root && x.words.length >= 3));
      const [base, right] = ctx.rng.sample(f.words, 2);
      const roots = f.root.split('|');
      const look = ctx.lex.words.map((e) => e.word).filter((w) => !f.words.includes(w) && w.slice(0, 2) === base.slice(0, 2) && !roots.some((r) => w.includes(r)));
      const fill = ctx.rng.sample(ctx.lex.nouns.map((e) => e.word).filter((w) => !f.words.includes(w)), 2);
      const wrong = uniq([...ctx.rng.sample(look, 1), ...fill]).slice(0, 2);
      return choice(ctx.rng, right, wrong, { question: 'Коя дума е сродна?', display: base, key: `shop:rel:${base}:${right}`, words: [base], terms: ['сродни думи'],
        explain: `${f.words.join(', ')} са сродни: имат общ корен „${roots[0]}“.` });
    },
    'g3.lex.synonyms': (ctx) => {
      const g = ctx.rng.pick(ctx.lex.synonyms);
      const [a, b] = ctx.rng.sample(g.words, 2);
      const ea = ctx.lex.byWord.get(a);
      const wrong = ctx.rng.sample(ctx.lex.words.filter((e) => e.pos === ea.pos && !g.words.includes(e.word) && !(ea.family || []).includes(e.word)).map((e) => e.word), 2);
      return choice(ctx.rng, b, wrong, { question: 'Смени думата с друга, която значи почти същото:', display: a, key: `shop:syn:${a}:${b}`, words: [a], terms: ['синоними'],
        explain: `${a} и ${b} са синоними — думи с близко значение.` });
    },
    'g1.spell.check_by_other_words': (ctx) => proofChoice(ctx, ['vowel', 'final']),
    'g2.spell.unstressed_vowels': (ctx) => proofChoice(ctx, ['vowel']),
    'g3.spell.unstressed_vowels': (ctx) => proofChoice(ctx, ['vowel']),
    'g2.spell.voiced_word_end': (ctx) => proofChoice(ctx, ['final']),
    'g2.spell.voiced_before_voiceless': (ctx) => proofChoice(ctx, ['before_voiceless']),
    'g3.spell.consonants_middle': (ctx) => proofChoice(ctx, ['before_voiceless', 'middle']),
    'g3.spell.consonant_cluster': (ctx) => proofChoice(ctx, ['cluster']),
    'g3.spell.check_by_related': (ctx) => proofChoice(ctx, ['vowel', 'final', 'before_voiceless', 'cluster'], true),
  },
};

function verbForm(ctx, p) {
  const v = pickFree(ctx, forGrade(ctx.lex.verbs, ctx.skill).filter((x) => !x.prefix));
  if (!v) return null;
  const forms = v.verb.present.map((f) => f.w);
  const right = forms[p];
  let wrong = uniq(forms.filter((f) => f !== right));
  if (p === 0 && /[ая]$/.test(right)) wrong = [right.slice(0, -1) + 'ъ', ...wrong];
  if (p === 3 && /м$/.test(right) && !/ме$/.test(right)) wrong = [right + 'е', ...wrong];
  if (p === 5 && /[ая]т$/.test(right)) wrong = [right.slice(0, -2) + 'ът', ...wrong];
  return choice(ctx.rng, right, uniq(wrong).slice(0, 2), {
    question: `Коя форма подхожда? (${v.word})`, display: `${cap(PRON[p])} _`, key: `shop:verb:${v.word}:${p}`, words: [v.word],
    terms: p === 0 || p === 3 || p === 5 ? ['глагол'] : ['глагол', 'лице'],
    explain: `${PRON.map((x, i) => `${x} ${forms[i]}`).join(', ')}.`,
  });
}
