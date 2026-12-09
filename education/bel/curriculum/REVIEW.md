# Curriculum — points for the owner to check

Sources: the 2023 MON programmes for I, II and III grade, downloaded from mon.bg on 2026-12-09
into `sources/` (PDFs are not committed; `sources/*.txt` are their text dumps).
`python tools/curriculum.py` checks that every quote is on the page it names.

Result: 80 skills (I: 22, II: 32, III: 26). Each one has an exact quote and page.
Lines that the game does not train are listed under `excluded:` in each grade file, with the reason.

## Decisions to confirm

1. **One programme line → several skills.** "Пише правилно в думи й, йо, ьо, щ, я, ю, дж, дз." (I, p. 6)
   is split into 4 skills: `y_short`, `yo_yo`, `ya_yu_sht`, `dzh_dz`. The same is done for
   "вида, рода и числото" (II → `noun.gender`, `noun.number`; "вида" is `noun.proper_common`),
   for the -нн- / по- line (III → `adj.degree_spelling`, `adj.double_n`) and for vowels/consonants
   in III (`spell.unstressed_vowels`, `spell.consonants_middle`).
2. **Terms that are not in "Нови понятия" but the games need them**, marked `official: false`:
   ударение, род, число, точка, въпросителен знак (II), лице (III). They come from the programme
   text ("знака за ударение", "рода и числото", "лице и число"). Are these acceptable in the
   question text from grade II / III on?
3. **удивителен знак** is a new term only in III, but grade I already has
   "Разпознава препинателните знаци за край на изречение – точка, въпросителен и удивителен."
   So grade-I items name „точка“ and „въпросителен знак“ (see 11) but show `!` without its name.
4. **Grade I sentence purpose.** The I-grade programme talks about "различни по цел на изказване
   изречения", and the intro names съобщително and въпросително, but these terms are new only in II.
   Grade-I items therefore ask "Кое изречение пита?" without the terms.
5. **Grade I definitions.** The programme says that new terms in I grade are not defined, only used.
   The grade-I `definition_bg` texts are short explanations with an example. Please read them all.
6. **Skills I added from the content table** (not in the expected results): в/във, с/със (I);
   главна буква за собствени имена (I); проверка чрез други думи (I); видове общуване (I);
   пишем отделно предлози, частици и кратки местоимения (II); правоговор на глаголи, съществителни и
   прилагателни с изпадащ гласен (II); с и т пред звучни (III); учтивото Вие (III).
7. **Order** inside a grade follows the content table top to bottom. Two exceptions:
   `g1.syll.hyphenation` (the table puts it under "Текст и общуване", I moved it right after syllables)
   and `g2.pos.three_parts` (a summary skill from the expected results, put after the three parts of speech).
8. **Blocked:** `g1.letter.print_hand` needs a handwritten (ръкописен) Bulgarian font. You choose it.
9. **Prerequisites** (`requires`) are my judgement. The most important chains:
   срички → ударена сричка → неударени гласни (II) → неударени гласни (III);
   звучни/беззвучни → в края на думата → пред беззвучна → съгласни в средата (III) → група съгласни;
   корен → представка и корен → представки; корен → сродни думи → проверка чрез сродни думи.

10. **Base words.** The rule "an item uses only terms of unlocked skills" is checked by the tests on the
    question, the feedback and the basket labels of every generated item. Five grade-I words are
    treated as known from the first weeks, before any skill names them: **дума, буква, звук, изречение,
    главна буква** (`BASE_TERMS` in `js/core/skills.js`). Everything else must be unlocked.
11. **точка** and **въпросителен знак** are attached to `g1.punct.end_marks` (grade I), because that
    programme line names them. **удивителен знак** stays a grade-III term (see 3).
12. `g3.pron.usage` also requires `g2.noun.gender`: to replace a noun with той/тя/то the child needs its gender.

## Grammar points where I am not sure

- **"изпада гласен -ъ, - а" (II, p. 6).** Examples for -ъ are clear (метър → метри, театър → театри,
  ъгъл → ъгли). I could not think of a good child-level noun with a dropped **-а**. Which words
  do the textbooks use?
- **Syllables vs. line breaks.** For "Срички" the game accepts every break that the hyphenation rules
  allow (a consonant group between vowels can be split anywhere). The shown "school" split puts a
  sonorant (р, л, м, н, й) at the end of the syllable (пар-че, май-ка) and other consonant groups at
  the start of the next one (се-стра). Does this match what the textbooks teach?
- **Hyphenation rules used** (ОПР 2012, as I know them): no single letter on a line; дж/дз as one sound
  are not split; й stays with the vowel before it (май-ка, not ма-йка); ьо stays with the consonant
  before it. Splitting at a prefix boundary (раз-каз) is allowed. Please confirm.

## Interface: fonts, style, name (your choice)

- **Fonts:** Sofia Sans (as on the rest of the site) with `lang="bg"`, so the Bulgarian letterforms are on
  everywhere: т looks like m, д like g. This includes the grade-I letter games. Do the grade-I textbooks use these
  forms for printed letters? If not, the grade-I letter items could drop `lang="bg"` so the font shows its default forms.
  The combining stress mark (U+0301) renders well in Sofia Sans.
- **Handwritten letters** (`g1.letter.print_hand`): needs a font with Bulgarian handwritten forms. Blocked until you pick one.
- **Style:** Material Design 3 (as you asked), seed colour teal #006A6A, light and dark themes, external CSS only:
  `css/m3.css` (tokens and components) and `css/game.css` (screens). To change the seed, edit only the colour roles in `m3.css`.
- **Name:** the working title is „Български език · I–III клас“ (`i18n/bg/ui.json`, `app.title`).
- **Site integration:** the game is a standalone app in `education/bel/`. It does not use the site's navigation and
  footer and is not listed in `MICROSITES`. Should it become a microsite with the shared footer?
