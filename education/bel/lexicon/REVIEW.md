# Word bank — points for the owner to check

## State (2026-12-10)

- `words.yaml`: **364 entries** (237 nouns incl. 25 names, 55 verbs, 72 adjectives). Target for I–III: 500–800.
- `sentences.yaml`: 91 sentences (35 съобщителни, 20 въпросителни, 14 възклицателни, 22 подбудителни)
  and 40 sentences for пряко/преносно значение. `closed.yaml`: pronouns, „съм“, unstressed words.
- **0 entries verified.** Everything is the agent's draft (`source: agent draft 2026-12`), written from the
  agent's own knowledge. Wiktionary and hunspell-bg were *not* used, so nothing there was copied, and
  nothing there checked these forms either. Treat every stress and every form as unchecked.
- The game runs on the draft build (`python tools/build.py --draft`) and shows a „Чернова“ badge.
  The release build (`python tools/build.py`) takes only `verified: true` entries, so today it is empty.

## How to review

```
python education/bel/tools/review.py
```
Open http://127.0.0.1:8140/tools/review.html. It shows 20 entries at a time, with stress marks.
**Одобри** sets `verified: true`. **Поправи** opens the entry's YAML. The fix is checked by
`tools/lexicon.py` before it is saved, so a bad edit is refused. Filter „само със съмнение“ shows
the 8 entries below first.

`tools/draft_lexicon.py` (the agent's drafting tool) never overwrites a verified entry.

## Forms the agent is not sure about (`doubt` in the entry)

| word | doubtful form |
|---|---|
| двор | short article „двора́“ |
| петел | diminutive „петле́“, short article „петела́“ |
| вълк | diminutive „вълче́“ |
| маймуна | stress „маймуна́“, plural „маймуни́“ |
| сова | stress „сова́“, plural „со́ви“ |
| лист | diminutive „листе́нце“ |
| око | diminutive „очи́це“ |
| нос | plural „носове́“ |

## Check words to confirm (проверовъчни думи)

The validator makes sure that each check word stresses the same vowel, or has the same consonant before
a vowel. It cannot tell if a child would accept the pair as "the same word". Please look at these:
с**е**дя → се́дна, кр**а**лица → крал, д**е**те → де́тски, р**ъ**ка → ръ́чен, г**о**воря → го́вор,
бр**о**я → брой, пл**е**та → пле́тка, д**ъ**рво → дъ́рвен, ко**т**ка → ко́те.
Four words are taught by a rule, not a check word: сграда, сватба, отбор, отговор.

## Skills that need more words

The tests require ≥ 40 different items per skill. These skills do not reach that yet, so the test
lists them as known gaps (`FEW_ITEMS` in `tests/js/generators.test.mjs`):

- **дж / дз** (I): only джудже, джоб, джунгла. **No word with дз.** Which дз words do the textbooks use?
- **йо / ьо** (I): йогурт, майонеза, Йордан, шофьор, фризьор, актьор, синьо, огньове.
- **с и т пред звучни** (III): сграда, сватба, отбор, отговор.
- **група съгласни** (III): радостен, вестник, честен, щастлив, звезден.
- Closed sets that cannot grow: аз/той spelling, the forms of „съм“, учтивото Вие, тесни/широки гласни,
  звучни/беззвучни двойки.

Two skills have only 2 game types, because no other game fits them (`FEW_GAMES`): видове общуване (I) and
пряко/преносно значение (III). `g1.letter.print_hand` waits for a handwritten font.

## Other choices to confirm

- **Topics** of the nouns (храна, животни, природа, у дома, вещи, в града) drive the picture and meaning games.
- **Emoji** per word: one emoji is used by one word only.
- **Names** in `draft/other.txt`: Мария, Иван, Петър, Елена, Георги, Йордан, Нина, Алекс, Юлия, Десислава,
  towns, rivers, mountains, pet names Шаро, Мърла, Пухач.
- **Sentences** are short and simple and use the bank's words. The parts that a pronoun can replace are
  marked: `{Мария|тя}`.
- **Glosses** (простото обяснение на думата) for 60 words, used in „Какво значи думата?“.
