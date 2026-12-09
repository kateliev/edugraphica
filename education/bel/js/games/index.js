/*! edugraphica.org — BEL game · game registry and the item generator · PolyForm Noncommercial 1.0.0 */
import { game as sort } from './sort.js';
import { game as count } from './count.js';
import { game as syll } from './syllables.js';
import { game as gap } from './gap.js';
import { game as hunt } from './hunt.js';
import { game as mark } from './mark.js';
import { game as agree } from './agree.js';
import { game as shop } from './workshop.js';
import { game as cut } from './cut.js';
import { game as family } from './family.js';
import { game as abc } from './abc.js';
import { game as wordsent } from './wordsent.js';
import { game as pron } from './pronoun.js';
import { game as meaning } from './meaning.js';

export const GAMES = Object.fromEntries([sort, count, syll, gap, hunt, mark, agree, shop, cut, family, abc, wordsent, pron, meaning]
  .map((g) => [g.id, g]));

/** Game ids that can make items for a skill. */
export function gamesFor(skillId) {
  return Object.values(GAMES).filter((g) => g.modes[skillId]).map((g) => g.id);
}

/**
 * Make one item. ctx: {lex, skills, rng, recent: Set of keys seen in the last 7 days,
 * used: Set of words already used in this session}. Returns null when no fresh item can be made.
 */
export function generate(gameId, skillId, ctx, tries = 30) {
  const g = GAMES[gameId];
  const mode = g?.modes[skillId];
  if (!mode) return null;
  const skill = ctx.skills.byId.get(skillId);
  const c = { ...ctx, skill };
  let fallback = null;
  for (let t = 0; t < tries; t++) {
    let it;
    try { it = mode(c); } catch (e) { if (ctx.strict) throw e; it = null; }
    if (!it) continue;
    it.game = gameId; it.skill = skillId; it.gameTitle = g.title; it.icon = g.icon;
    it.words = it.words || [];
    if (it.words.some((w) => ctx.used?.has(w))) continue;
    if (ctx.recent?.has(it.key)) { fallback ||= it; continue; }
    return it;
  }
  return ctx.allowRepeat ? fallback : null;
}
