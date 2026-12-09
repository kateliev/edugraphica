/*! edugraphica.org — BEL game · the session composer · PolyForm Noncommercial 1.0.0 */
// A session: 10–12 items, ~50% due reviews, ~35% the current skills, ~15% surprise from mastered ones,
// at least 3 game types, never the same game twice in a row, and a boss item at the end.
import { gamesFor, generate } from '../games/index.js';
import { boss } from '../games/hunt.js';
import { isDue, recentKeys, MASTERED } from './progress.js';
import { unlockedSkills } from './skills.js';

export function skillPools(skills, profile, progress, now) {
  const open = unlockedSkills(skills, profile, progress);
  const st = (id) => progress.skills[id];
  const ids = [...open].filter((id) => gamesFor(id).length);
  const ordered = (a) => a.sort((x, y) => skills.byId.get(x).grade - skills.byId.get(y).grade || skills.byId.get(x).order - skills.byId.get(y).order);
  const assumed = (id) => { const s = skills.byId.get(id); return s.grade < profile.grade || (s.grade === profile.grade && s.order <= (profile.reachedOrder || 0)); };
  // the skills being learnt now: the first three open, not yet mastered skills of the year
  const current = ordered(ids.filter((id) => !assumed(id) && (st(id)?.level || 0) < MASTERED)).slice(0, 3);
  const due = ids.filter((id) => isDue(st(id), now) && !current.includes(id));
  const mastered = ids.filter((id) => (st(id)?.level || 0) >= MASTERED && !due.includes(id));
  // skills assumed known but not practised yet still come back as reviews
  const assumedNew = ids.filter((id) => assumed(id) && !(st(id)?.level) && !due.includes(id) && !current.includes(id));
  return { open, due, current, mastered, assumedNew, ids };
}

/** Pick a game for a skill: not the previous one, the least used in this session, then the least seen. */
function pickGame(skillId, prevGame, used, progress, rng) {
  const gs = gamesFor(skillId);
  const byGame = progress.skills[skillId]?.byGame || {};
  const score = (g) => (g === prevGame ? 100 : 0) + (used[g] || 0) * 3 + ((byGame[g]?.right || 0) + (byGame[g]?.wrong || 0)) * 0.1 + rng.next();
  return gs.slice().sort((a, b) => score(a) - score(b));
}

export function composeSession({ skills, lex, progress, profile, rng, now, n = 11, kind = 'normal', withBoss = true }) {
  const P = skillPools(skills, profile, progress, now);
  const recent = recentKeys(progress, now);
  const usedWords = new Set();
  let plan;
  if (kind === 'weekly') {
    plan = rng.shuffle([...P.due, ...P.mastered, ...P.current, ...P.assumedNew]).slice(0, 15);
    while (plan.length && plan.length < 15) plan.push(rng.pick(plan));
  } else {
    const nDue = Math.round(n * 0.5), nCur = Math.round(n * 0.35), nSur = n - nDue - nCur;
    const take = (pool, k) => { const out = []; for (let i = 0; i < k && pool.length; i++) out.push(pool[i % pool.length]); return out; };
    const reviews = rng.shuffle([...P.due, ...rng.shuffle(P.assumedNew).slice(0, 4)]);
    plan = [...take(reviews, nDue), ...take(P.current, nCur), ...take(rng.shuffle(P.mastered), nSur)];
    const filler = [...P.current, ...reviews, ...P.mastered, ...P.ids];
    let f = 0;
    while (plan.length < n && filler.length) plan.push(filler[f++ % filler.length]);
    plan = plan.slice(0, n);
  }
  const items = [];
  const used = {};
  let prev = null;
  for (const sid of plan) {
    let item = null;
    for (const g of pickGame(sid, prev, used, progress, rng)) {
      item = generate(g, sid, { lex, skills, rng, recent, used: usedWords });
      if (item) break;
    }
    if (!item) {
      for (const g of pickGame(sid, prev, used, progress, rng)) {
        item = generate(g, sid, { lex, skills, rng, recent, used: usedWords, allowRepeat: true });
        if (item) break;
      }
    }
    if (!item) continue;
    item.words.forEach((w) => usedWords.add(w));
    used[item.game] = (used[item.game] || 0) + 1;
    prev = item.game;
    items.push(item);
  }
  // back-fill when a generator could not make a fresh item
  const want = kind === 'weekly' ? 15 : n;
  for (let t = 0; items.length < want && t < 40 && P.ids.length; t++) {
    const sid = rng.pick(P.ids);
    const g = pickGame(sid, prev, used, progress, rng)[0];
    const item = generate(g, sid, { lex, skills, rng, recent, used: usedWords });
    if (!item) continue;
    item.words.forEach((w) => usedWords.add(w));
    used[item.game] = (used[item.game] || 0) + 1;
    prev = item.game;
    items.push(item);
  }
  ensureVariety(items, { lex, skills, rng, recent, usedWords });
  const ordered = noRepeatsInRow(items, rng);
  if (withBoss && kind === 'normal') {
    const b = boss({ lex, skills, rng }, P.open);
    if (b) ordered.push(b);
  }
  return { items: ordered, pools: P, kind };
}

/** At least three game types: swap items to other games of their skill if needed. */
function ensureVariety(items, c) {
  const kinds = () => new Set(items.map((i) => i.game));
  for (let i = 0; i < items.length && kinds().size < 3; i++) {
    const counts = {};
    items.forEach((x) => { counts[x.game] = (counts[x.game] || 0) + 1; });
    if (counts[items[i].game] < 2) continue;
    for (const g of gamesFor(items[i].skill)) {
      if (kinds().has(g)) continue;
      const it = generate(g, items[i].skill, { lex: c.lex, skills: c.skills, rng: c.rng, recent: c.recent, used: c.usedWords, allowRepeat: true });
      if (it) { items[i] = it; break; }
    }
  }
}

/** Reorder so that no game type comes twice in a row (when possible). */
export function noRepeatsInRow(items, rng) {
  const rest = rng.shuffle(items);
  const out = [];
  while (rest.length) {
    const prev = out[out.length - 1]?.game;
    const counts = {};
    rest.forEach((x) => { counts[x.game] = (counts[x.game] || 0) + 1; });
    const cand = rest.filter((x) => x.game !== prev).sort((a, b) => counts[b.game] - counts[a.game]);
    const pick = cand[0] || rest[0];
    out.push(pick);
    rest.splice(rest.indexOf(pick), 1);
  }
  return out;
}
