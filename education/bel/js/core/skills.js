/*! edugraphica.org — BEL game · skill graph, unlocking and the term check · PolyForm Noncommercial 1.0.0 */

// Words a first-grader uses from the first weeks of school, before any skill names them
// (the grade-I programme: new terms are used, not defined). See curriculum/REVIEW.md.
export const BASE_TERMS = ['дума', 'буква', 'звук', 'изречение', 'главна и малка буква'];

export function makeSkills(curriculum) {
  const list = curriculum.skills;
  const byId = new Map(list.map((s) => [s.id, s]));
  const closure = (id) => {
    const seen = new Set(), stack = [id];
    while (stack.length) {
      const s = stack.pop();
      if (seen.has(s)) continue;
      seen.add(s);
      stack.push(...byId.get(s).requires);
    }
    return seen;
  };
  /** The terms a child surely knows once this skill is open: its own, its prerequisites', and the base words. */
  const allowedTerms = (id) => new Set([...BASE_TERMS, ...[...closure(id)].flatMap((s) => byId.get(s).terms)]);
  return { list, byId, closure, allowedTerms, terms: curriculum.terms };
}

/**
 * Which skills are open for a profile.
 * - Skills of earlier grades, and skills up to profile.reachedOrder in the child's grade, are "assumed known".
 * - Another skill of the child's grade opens when all its prerequisites are mastered or assumed and every
 *   skill before it in that grade has been practised (level ≥ 2), so the year goes in programme order.
 * - Blocked skills (e.g. a missing font) never open.
 */
export function unlockedSkills(skills, profile, progress, MASTERED = 4) {
  const lvl = (id) => progress.skills[id]?.level || 0;
  const assumed = (s) => s.grade < profile.grade || (s.grade === profile.grade && s.order <= (profile.reachedOrder || 0));
  const open = new Set();
  const byGrade = skills.list.filter((s) => s.grade <= profile.grade).sort((a, b) => a.grade - b.grade || a.order - b.order);
  for (const s of byGrade) {
    if (s.blocked) continue;
    if (assumed(s)) { open.add(s.id); continue; }
    const reqOk = s.requires.every((r) => {
      const rs = skills.byId.get(r);
      return assumed(rs) || lvl(r) >= MASTERED;
    });
    const before = byGrade.filter((t) => t.grade === s.grade && t.order < s.order && !t.blocked && !assumed(t));
    const paceOk = before.every((t) => lvl(t.id) >= 2);
    if (reqOk && paceOk) open.add(s.id);
  }
  // the first not-yet-open skill of the grade is always open, so the child is never stuck
  if (![...open].some((id) => skills.byId.get(id).grade === profile.grade && !assumed(skills.byId.get(id)))) {
    const first = byGrade.find((s) => s.grade === profile.grade && !s.blocked && !assumed(s));
    if (first) open.add(first.id);
  }
  return open;
}

// Word forms in visible text that name a grammar term. Used by tests to make sure that an item
// says nothing the child has not learnt yet (like Eneri's "only known letters").
const L = '(?<![а-яѝ])', R = '(?![а-яѝ])';
export const TERM_PATTERNS = {
  'звук': ['звук(а|ът|ове|овете)?'],
  'буква': ['букв(а|ата|и|ите)'],
  'гласен и съгласен звук': ['(съ)?глас(ен|на|ни|ните|ния|ният|ната)'],
  'главна и малка буква': ['(главн|малк)(а|ата|и|ите) букв(а|ата|и|ите)'],
  'печатна и ръкописна буква': ['(печатн|ръкописн)[а-я]*'],
  'сричка': ['сричк(а|ата|и|ите)'],
  'азбука': ['азбук(а|ата)'],
  'дума': ['дум(а|ата|и|ите)'],
  'изречение': ['изречени(е|ето|я|ята)'],
  'текст': ['текст(а|ът|ове)?'],
  'общуване': ['общуван(е|ето)'],
  'ударение': ['ударени(е|ето)'],
  'ударена и неударена сричка': ['(не)?ударен(а|ата|и|ите)'],
  'тесни и широки гласни': ['(тесн|тясн|широк)(а|и|ите|ата)? гласн(а|и|ите|ата)'],
  'звучни и беззвучни съгласни': ['(без)?звучн(а|и|ата|ите)'],
  'част на речта': ['част(и)? на речта'],
  'глагол': ['глагол(а|ът|и|ите)?'],
  'съществително име': ['съществителн(о|ото|и|ите)'],
  'съществително собствено име': ['собствен(о|ото|и|ите)'],
  'съществително нарицателно име': ['нарицателн[а-я]*'],
  'умалително съществително име': ['умалителн[а-я]*'],
  'прилагателно име': ['прилагателн[а-я]*'],
  'азбучен ред': ['азбучн(ия|ият) ред', 'азбучен ред'],
  'правописен речник': ['правописн(ия|ият) речник', 'правописен речник'],
  'словосъчетание': ['словосъчетани[а-я]*'],
  'съобщително изречение': ['съобщителн[а-я]*'],
  'въпросително изречение': ['въпросителн(о|ото|и|ите)'],
  'въпросителен знак': ['въпросителн(ия|ият)? знак', 'въпросителен знак'],
  'точка': ['точк(а|ата|и)'],
  'род': ['род(а|ът)?', 'мъжки', 'женски', 'среден'],
  'число': ['числ(о|ото|а)', 'единствено', 'множествено'],
  'група съгласни': ['груп[а-я]* съгласни'],
  'корен': ['корен(а|ът)?'],
  'представка': ['представк[а-я]*'],
  'сродни думи': ['сродн[а-я]*'],
  'спомагателен глагол съм': ['спомагател[а-я]*'],
  'лице': ['лиц(е|ето)'],
  'лично местоимение': ['местоимени[а-я]*'],
  'степенувано прилагателно име': ['степен[а-я]*', 'степенуван[а-я]*'],
  'пряко значение': ['пряк(о|ото)'],
  'преносно значение': ['преносн[а-я]*'],
  'синоними': ['синоним[а-я]*'],
  'възклицателно изречение': ['възклицателн[а-я]*'],
  'подбудително изречение': ['подбудителн[а-я]*'],
  'удивителен знак': ['удивителн[а-я]*'],
};
// Longer patterns first: "главна буква" belongs to "главна и малка буква", not to "буква".
const COMPILED = Object.entries(TERM_PATTERNS)
  .flatMap(([t, ps]) => ps.map((p) => [t, new RegExp(L + p + R, 'giu'), p.includes(' ') ? 1 : 0]))
  .sort((a, b) => b[2] - a[2]);

/** Terms whose words appear in a piece of the item's own text (not the data it shows). */
export function termsIn(text) {
  const found = new Set();
  let rest = text;
  for (const [t, re] of COMPILED) {
    re.lastIndex = 0;
    if (re.test(rest)) {
      found.add(t);
      re.lastIndex = 0;
      rest = rest.replace(re, (m) => ' '.repeat(m.length));
    }
  }
  return found;
}
