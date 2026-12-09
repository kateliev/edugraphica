// Session composer, mastery and unlocking over simulated weeks.   Run: node --test education/bel/tests/js/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLex } from '../../js/core/data.js';
import { makeSkills, unlockedSkills } from '../../js/core/skills.js';
import { makeRng } from '../../js/core/rng.js';
import { composeSession } from '../../js/core/session.js';
import { newProgress, recordSession, decay, MASTERED, isDue, streakWeeks, exportJson, importJson } from '../../js/core/progress.js';

const root = new URL('../../', import.meta.url);
const curriculum = JSON.parse(readFileSync(new URL('data/curriculum.json', root), 'utf8'));
const lex = makeLex(JSON.parse(readFileSync(new URL('data/lexicon.json', root), 'utf8')));
const skills = makeSkills(curriculum);
const DAY = 86400000;

function simulate(grade, weeks, pRight, seed) {
  const rng = makeRng(seed);
  const progress = newProgress();
  const profile = { grade, reachedOrder: 0 };
  let now = Date.parse('2026-09-15T16:00:00Z');
  const log = [];
  for (let w = 0; w < weeks; w++) {
    decay(progress, now);
    const s = composeSession({ skills, lex, progress, profile, rng, now });
    const results = s.items.filter((i) => !i.boss).map((i) => ({ skill: i.skill, game: i.game, key: i.key, correct: rng.chance(pRight) }));
    recordSession(progress, results, now);
    log.push(s);
    now += 7 * DAY;
  }
  return { progress, log, profile };
}

test('100 simulated weeks: length, variety, no game twice in a row, boss last', () => {
  for (const grade of [1, 2, 3]) {
    const { log } = simulate(grade, 100, 0.9, grade);
    for (const [w, s] of log.entries()) {
      const main = s.items.filter((i) => !i.boss);
      assert.ok(main.length >= 10 && main.length <= 12, `grade ${grade} week ${w}: ${main.length} items`);
      assert.ok(new Set(main.map((i) => i.game)).size >= 3, `grade ${grade} week ${w}: game types`);
      for (let i = 1; i < s.items.length; i++) {
        if (!s.items[i].boss) assert.notEqual(s.items[i].game, s.items[i - 1].game, `grade ${grade} week ${w}: same game twice`);
      }
      const words = main.flatMap((i) => i.words);
      assert.equal(new Set(words).size, words.length, `grade ${grade} week ${w}: a word repeats in the session`);
      if (s.items.some((i) => i.boss)) assert.ok(s.items[s.items.length - 1].boss);
    }
  }
});

test('mix of due reviews, current skills and surprises over a year', () => {
  const { log, progress, profile } = simulate(3, 52, 0.9, 11);
  let due = 0, cur = 0, all = 0;
  for (const s of log.slice(10)) {
    for (const it of s.items.filter((i) => !i.boss)) {
      all++;
      if (s.pools.due.includes(it.skill) || s.pools.assumedNew.includes(it.skill)) due++;
      else if (s.pools.current.includes(it.skill)) cur++;
    }
  }
  assert.ok(due / all > 0.3, `reviews ${(due / all).toFixed(2)}`);
  assert.ok(cur / all > 0.15, `current ${(cur / all).toFixed(2)}`);
  const open = unlockedSkills(skills, profile, progress);
  const g3 = [...open].filter((id) => id.startsWith('g3.'));
  assert.ok(g3.length >= 5, `after a year of weekly sessions only ${g3.length} grade-3 skills are open`);
});

test('mastery needs 3 game types and 3 days', () => {
  const p = newProgress();
  const t0 = Date.parse('2026-10-01');
  for (let d = 0; d < 6; d++) recordSession(p, [{ skill: 'x', game: 'sort', key: `k${d}`, correct: true }], t0 + d * DAY);
  assert.ok(p.skills.x.level < MASTERED, 'one game type is not enough');
  recordSession(p, [{ skill: 'x', game: 'gap', key: 'a', correct: true }, { skill: 'x', game: 'hunt', key: 'b', correct: true }], t0 + 7 * DAY);
  assert.ok(p.skills.x.level >= MASTERED);
});

test('levels fall back when a skill is left alone', () => {
  const p = newProgress();
  const t0 = Date.parse('2026-10-01');
  recordSession(p, [{ skill: 'x', game: 'sort', key: 'k', correct: true }], t0);
  assert.equal(p.skills.x.level, 1);
  assert.ok(!isDue(p.skills.x, t0 + 0.5 * DAY));
  assert.ok(isDue(p.skills.x, t0 + 1.5 * DAY));
  decay(p, t0 + 10 * DAY);
  assert.equal(p.skills.x.level, 1, 'a weekly gap is not forgetting');
  decay(p, t0 + 30 * DAY);
  assert.equal(p.skills.x.level, 0);
});

test('a grade-3 profile starts with grade 1–2 assumed and the first grade-3 skill open', () => {
  const open = unlockedSkills(skills, { grade: 3 }, newProgress());
  assert.ok(open.has('g2.adj.agreement'));
  assert.ok(open.has('g3.spell.unstressed_vowels'));
  assert.ok(!open.has('g3.punct.excl_imper'));
  assert.ok(!open.has('g1.letter.print_hand'), 'blocked skills never open');
});

test('streak counts weeks and uses freeze days', () => {
  const p = newProgress();
  const mon = Date.parse('2026-11-02');
  p.streak.days = [0, 7, 21, 28].map((d) => new Date(mon + d * DAY).toISOString().slice(0, 10));
  assert.equal(streakWeeks(p, mon + 29 * DAY), 4);
});

test('export and import round trip', () => {
  const all = { profiles: [{ id: 'a', name: 'Ина', grade: 2, progress: newProgress() }], current: 'a' };
  assert.deepEqual(importJson(exportJson(all)), all);
  assert.throws(() => importJson('{"x":1}'));
});
