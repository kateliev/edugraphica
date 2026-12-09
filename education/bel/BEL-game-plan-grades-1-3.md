# BEL language game — build plan for a coding agent (grades I–III)

Working title: TBD. Owner: Vassil (native Bulgarian speaker, final content reviewer).

## 0. Goal and scope

Build a browser game that trains the **language part** of the Bulgarian school subject "Български език и литература" (БЕЛ). Literature is out of scope.

- **This phase:** the language material of grades I, II and III, as defined by the official MON curricula.
- **Later phases:** grade IV, then V–VII, up to the level of the НВО (national exam) in grade VII. Adding a grade must be **a data change**, plus new game types only when a grade brings a new kind of skill.
- **Player:** a child in grade 2–4 who practises **weekly**, in short sessions.
- **Two hard requirements from the owner:**
  1. The child must not be able to pass by memorising answers. Items are **generated** from data, never a fixed question list.
  2. It must not be boring. There is little material, so there must be **many game types over the same small material**, mixed and spaced.

Architecture follows Behdad Esfahbod's Eneri (https://github.com/behdad/eneri) **as an idea only** (no code copied; that repo has no license):
- static site, no server, no account, plain ES modules, progress in `localStorage`, export/import JSON;
- a key rule checked by tests: **an exercise uses only terms the player has already unlocked** (Eneri: only known letters).

App code: plain JS (ES modules). Data pipeline and validation: **Python**. No docs or release notes beyond this file unless the owner asks.

---

## 1. Sources (official, in priority order)

| Source | What it gives | URL |
|---|---|---|
| Учебна програма БЕЛ, I клас (2023) | expected results, new terms, topic order | https://www.mon.bg/nfs/2023/11/up_i_bel.pdf |
| Учебна програма БЕЛ, II клас (2023) | same | https://www.mon.bg/nfs/2023/11/up_ii_bel.pdf |
| Учебна програма БЕЛ, III клас (2023) | same | https://www.mon.bg/nfs/2023/11/up_iii_bel.pdf |
| Учебна програма БЕЛ, IV клас (2023) | next phase | https://www.mon.bg/nfs/2023/11/up_iv_bel.pdf |
| Модел на НВО IV клас (yearly) | what the grade-IV exam tests | mon.bg, search "модел НВО IV клас БЕЛ" |
| Past НВО IV tests + answer keys | item style reference (not copied) | mon.bg |
| Официален правописен речник (БАН) | spelling and stress authority | owner checks by hand; do not scrape |

**Network note:** the agent's sandbox may not reach mon.bg. If a download fails, stop and ask the owner to drop the PDFs into `sources/`. Do not use mirrors.

Each program has three sections the agent needs:
1. **„Очаквани резултати от обучението в края на класа“** (expected results) — this is the skill list.
2. **„Нови понятия“** (new terms) — this is the term list.
3. **The content table** (теми, понятия, дейности) — this gives the **order** of topics within the year and concrete spelling/punctuation rules not listed in section 1.

### 1.1 Seed content already extracted (verify against the PDFs)

**Grade I — new language terms:** звук; гласен и съгласен звук; буква; главна и малка буква; печатна и ръкописна буква; сричка; азбука; дума; изречение; общуване; текст.
Expected results (language): sound vs letter; vowels vs consonants; syllables in a word; word vs sentence; sentence boundaries in a text; sentences with different purposes; correct hyphenation (пренасяне). From the content table: correct writing of й, йо, ьо, щ, я, ю, дж, дз; end-of-sentence marks (точка, въпросителен, удивителен).

**Grade II — new language terms:** ударена и неударена сричка; тесни и широки гласни; звучни и беззвучни съгласни; част на речта; глагол; съществително име; съществително собствено име; съществително нарицателно име; умалително съществително име; прилагателно име; азбучен ред; правописен речник; словосъчетание; съобщително изречение; въпросително изречение.
Expected results: vowels/consonants and their features; checking spelling of unstressed vowels, of voiced consonants before voiceless ones and at word end; stressed vs unstressed; recognising verb, noun, adjective; type, gender and number of nouns; adjective–noun agreement in gender and number; dictionary meaning; alphabetical order in a dictionary; словосъчетание vs изречение; declarative and interrogative sentences and their punctuation.

**Grade III — new language terms:** група съгласни; корен; представка; сродни думи; спомагателен глагол съм; лично местоимение; степенувано прилагателно име; пряко значение; преносно значение; синоними; възклицателно изречение; подбудително изречение; удивителен знак.
Expected results: spelling checks for unstressed vowels and consonants in the middle of a word; морфеми (представка, корен); сродни думи; parts of speech (съм, лични местоимения); person and number of personal pronouns, person of the verb; correct use of personal pronouns; пряко/преносно значение; синоними; exclamatory and imperative sentences.

---

## 2. Phases

Each phase ends with a check by the owner. Do not start the next phase before he approves.

### Phase 1 — Curriculum extraction → `curriculum/`

For each grade, write `curriculum/grade-N.yaml`:

```yaml
grade: 3
source: sources/up_iii_bel.pdf
skills:
  - id: g3.morph.prefix_root          # stable id: g<grade>.<area>.<name>
    title_bg: "Разграничава представка и корен"
    quote: "Разграничава видове морфеми (представка и корен)."   # exact text
    page: 4
    terms: [представка, корен]
    requires: [g2.word.meaning]         # prerequisite skill ids
    order: 7                            # position in the year, from the content table
    lexicon_needs: [morphemes]          # which word annotations the games need
terms:
  - term: представка
    grade: 3
    definition_bg: "..."                # short, child-level, written by agent, approved by owner
    example: "из-пратя"
```

Rules:
- Every skill carries an **exact quote and page**. No skill without a quote.
- `requires` builds a **skill graph** across grades. Grade-III skills may require grade-II skills.
- Spelling and punctuation rules from the content table become skills too (e.g. `g1.spell.yo_yo` for йо/ьо).
- Output also `curriculum/REVIEW.md`: every place where the agent was unsure.

**Owner check:** skill list, order, prerequisites, definitions.

### Phase 2 — Lexicon (word bank) → `lexicon/`

The games are generated from one annotated word bank. This is the most important data and the most work.

- Size target for grades I–III: **500–800 words**, child vocabulary (home, school, animals, food, nature, family, toys, seasons).
- Format `lexicon/words.yaml`, one entry per lemma:

```yaml
- word: вода
  stress: 2                 # index of the stressed syllable, 1-based
  syllables: [во, да]
  hyphenation: [во-да]      # allowed line breaks
  pos: noun                 # noun | verb | adjective | pronoun | aux | adverb | ...
  noun: {gender: f, number: sg, kind: common, plural: води, plural_stress: 1, diminutive: водичка}
  root: вод
  prefix: null
  family: [водичка, воден, водопад]   # сродни думи
  synonyms: []
  check_forms:              # проверовъчни думи for spelling games
    - {target: "о in во", check: "вóди"}
  figurative: []            # sentences with преносно значение, if any
  grade_min: 1              # earliest grade where the word is suitable
  emoji: "💧"
  verified: false           # set true only by the owner
```

- Adjectives: masc/fem/neut/plural forms, comparative "по-" and superlative "най-" forms (hyphen!).
- Verbs: 1st/2nd/3rd person singular and plural present forms (enough for "лице на глагола").
- Pronouns and "съм": the full small closed sets, entered by hand.
- **Stress is not written in Bulgarian text and must be stored explicitly.** It drives syllable-stress games and every unstressed-vowel check.
- Open sources the agent may use to draft forms: Wiktionary (bg), the bgoffice/hunspell-bg word forms. Record the source per entry. **Never** scrape the БАН dictionary.
- The agent **drafts**, the owner **verifies**. Build a small review page (`tools/review.html` or a Python TUI) that shows 20 entries at a time with approve/fix buttons and writes `verified: true`.
- `npm test` / `pytest` checks: required fields per POS, stress index within syllables, hyphenation consistent with syllables, family members exist in the bank, no duplicate emoji, every curriculum skill has at least **40 usable items** from verified words.

Sentences: `lexicon/sentences.yaml` — short sentences (3–8 words) written by the agent from verified words, tagged with type (съобщително / въпросително / възклицателно / подбудително), with `verified` flags. Use them for punctuation, sentence-type, pronoun-replacement and figurative-meaning games.

**Owner check:** reviews every entry. Only `verified: true` data ships.

### Phase 3 — Engine

- `js/data.js` loads the JSON built by `tools/build.py` from the YAML (Python validates, then emits `data/*.json`).
- **Unlock rule:** a skill unlocks when its `requires` are mastered and its grade/order is reached. An item may only use terms (in the question and explanation) of unlocked skills. Tests check this for every generator, like Eneri checks known letters.
- **Generators:** each game type is a function `generate(skill, lexicon, rng, history) → item`. Items are random combinations, never a stored list.
- **No repeats:** the same item (same word + same game) may not reappear for 7 days; the same word not twice in one session.
- **Mastery per skill** (not per item), level 0–5:
  - +1 for a session with ≥80% correct on that skill;
  - mastered (level ≥4) only after success in **at least 3 different game types** and **on at least 3 different days**;
  - levels decay over time (spaced repetition: due after 1, 3, 7, 14, 30 days).
- **Session composer** (the core of "weekly, not boring, not memorised"):
  - a session is 10–12 items, about 10 minutes;
  - mix: ~50% due reviews, ~35% current skill, ~15% "surprise" from older mastered skills;
  - at least 3 game types per session; never the same game type twice in a row;
  - one "boss" item at the end: a mixed item (e.g. a sentence where the child fixes punctuation **and** a spelling mistake).
- **Feedback on a wrong answer:** show the rule in one short sentence plus the check method (e.g. "Смени думата така, че звукът да е под ударение: вода → вóди"). The wrong item comes back once at the end of the session.

### Phase 4 — Game types (MVP)

Each game type serves several skills, and each skill is served by at least 3 game types. Agent: implement in this order.

| # | Game | What the child does | Skills (grade) |
|---|---|---|---|
| 1 | **Сортировач** | drag words/letters into 2–4 baskets | гласни/съгласни (I), тесни/широки, звучни/беззвучни (II), части на речта (II–III), род, число (II), собствено/нарицателно (II), лице на местоимение (III) |
| 2 | **Срички** | tap between letters to split syllables; tap the stressed syllable | срички, пренасяне (I), ударена сричка (II) |
| 3 | **Липсваща буква** | fill the gap, then pick the **check word** that proves it | неударени гласни, звучни/беззвучни в края и пред беззвучна (II), съгласни в средата, група съгласни (III), й/йо/ьо/щ/я/ю/дж/дз (I) |
| 4 | **Ловец на грешки** | a short sentence with 0–2 mistakes; tap them or press "няма грешка" | all spelling and capitalisation skills; punctuation (I–III) |
| 5 | **Знакът накрая** | choose . ? ! for a sentence, or the sentence type for a given mark | изречения по цел: 2 types (II), 4 types (III) |
| 6 | **Съгласуване** | pick the adjective form that fits the noun (червен/червена/червено/червени) | съгласуване по род и число (II) |
| 7 | **Работилница за думи** | build or transform a word: make it smaller (умалително), plural, по-/най-, add a prefix | умалителни (II), степенуване (III), представка (III) |
| 8 | **Разрежи думата** | tap the boundary between prefix and root | представка и корен (III) |
| 9 | **Семейство** (Connections-style) | 12–16 words, find the groups of related words or synonyms | сродни думи, синоними (III) |
| 10 | **Азбучен ред** | order 4–6 words; "dictionary race": find the page half | азбучен ред (II) |
| 11 | **Дума или изречение** | словосъчетание vs изречение; where does the sentence end in a text | граници на изречението (I), словосъчетание (II) |
| 12 | **Замени с местоимение** | replace the underlined noun with the right personal pronoun; complete "аз ___" with съм/си/е... | лични местоимения, съм (III) |
| 13 | **Пряко или преносно** | a sentence with a highlighted word; choose the meaning | пряко/преносно значение (III) |

**Daily and weekly extras** (they keep it fresh; they use only unlocked skills):
- **Думичка** (daily): Wordle-style on verified words of the child's level, 4–6 letters; after solving, one quick question on that word (род? сричката под ударение?).
- **Групи** (daily): Connections-style, groups by grammar ("всички са глаголи", "всички са в ср. р.", "сродни на гора").
- **Седмично предизвикателство** (weekly): 15 mixed items with a timer option off by default; result shown to the parent.

### Phase 5 — UI, profiles, progress

- Profiles per child (avatar, grade). The chosen grade sets the starting point; earlier skills count as "assumed known" but still appear in reviews.
- Map of skills per grade (unlocked / in progress / mastered).
- **Parent view:** which skills are weak, which game types fail most, last 4 weeks of activity.
- Streak with freeze days (as in Eneri), small badges, a mascot. No ads, no external tracking.
- Typography:
  - set `lang="bg"` on all Bulgarian text so fonts with Bulgarian Cyrillic forms (`locl` BGR) render them;
  - pick fonts with Bulgarian forms and good support for the combining acute U+0301 (stress marks);
  - grade I also needs a **handwritten (ръкописни) Bulgarian letter** style for recognition games. Owner chooses the fonts.
- Works with mouse and touch; fits a 360 px wide screen and a desktop.

---

## 3. Extending to the next grade

1. Add `sources/up_iv_bel.pdf`, run Phase 1 for grade IV → `curriculum/grade-4.yaml`.
2. Add lexicon fields the new skills need (e.g. `adverb`, sentence parts) and new words.
3. Map each new skill to ≥3 existing game types. Add a new game type only if no existing one fits.
4. Tests must pass: every skill has ≥40 verified items and ≥3 game types; no generator uses locked terms.
5. For grade IV, also read the current **Модел на НВО IV клас** and tag skills that the exam tests (`nvo: true`). Add an "НВО mode" session that only draws those skills in the exam's item formats.

---

## 4. Tests (minimum)

- Curriculum: every skill has id, quote, page, terms; the `requires` graph has no cycles; every term belongs to a skill.
- Lexicon: schema per POS; stress index valid; syllables join to the word; hyphenation valid; family/synonym links resolve; only verified data in the build.
- Generators: 1,000 random items per (game, skill) without errors; each item has exactly one correct answer; no locked terms; no item repeats within the window.
- Session composer: game-type variety and ratios hold over 100 simulated weeks.
- A Playwright click-through of one full session at 360×800 and 1280×800.

## 5. Out of scope for now

Literature; writing whole texts (преразказ, описание); speech/audio; accounts and servers; grades above III (structure must allow them).

## 6. Questions the agent must ask the owner, not decide alone

- any rule where the curriculum text and the agent's grammar knowledge disagree;
- stress or spelling of any word it is not sure about (list them in `lexicon/REVIEW.md`);
- definitions of terms shown to children;
- fonts and visual style.
