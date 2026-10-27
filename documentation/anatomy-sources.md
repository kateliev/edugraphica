# The Human Body — facts and sources

The microsite `anatomy/` teaches body words at language-school level (first-year English, ages 13–20),
not at medical level. The texts are in `anatomy/i18n/{en,bg}/parts.json`; markers and accepted quiz
answers are in `anatomy/body.js`.

## Status

The descriptions were written from general anatomy knowledge on 2026-10-27 and are **not yet checked
line by line against a source**. Check them against the reference below before the microsite is announced.

Reference to check against (open licence, school level):
- OpenStax, *Anatomy and Physiology 2e* (2022), CC BY 4.0 — https://openstax.org/details/books/anatomy-and-physiology-2e

## Number facts used in the texts

| Text | Claim | Note |
|---|---|---|
| hair | head hair grows about 1 cm a month | common figure is ~1–1.25 cm |
| knee | largest joint in the body | |
| shoulder | moves in more directions than any other joint | the most mobile joint |
| ribs | most people have 12 pairs | extra/missing ribs exist, hence "most" |
| heart | about 100,000 beats a day | ~70 bpm × 1440 min |
| liver | largest organ inside the body | the skin is the largest organ overall |
| spine | 33 vertebrae | counts the fused sacral and coccygeal vertebrae; some sources say 26 bones |
| femur | longest and strongest bone | |
| collarbone | one of the most often broken bones | |
| Achilles tendon | strongest tendon in the body | |
| gluteus maximus | biggest muscle in the body | by mass; commonly stated |
| quadriceps | four muscles | |

## Pictures

`anatomy/img/body+skin.jpg`, `body+muscles.jpg`, `skeleton.jpg`: three pixel-aligned turnaround sheets
(front, back, side) made by the owner with Google Gemini on 2026-10-27. `tools/cut_sheet.py` cuts them
into the per-view layers (`skin-*.png`, `muscles-*.png`, `skeleton-*.png`). They are illustrations, not
anatomical references: proportions and bone shapes are simplified.

## Bulgarian terms to confirm with the owner

- **табан** (sole of the foot): everyday word; chosen so it does not clash with **стъпало** (foot).
- **длан с пръстите** (hand): Bulgarian *ръка* covers both arm and hand, so *ръка* = arm and the hand is described.
- **голям / малък пищял** (tibia / fibula); anatomical forms are *голямопищялна / малкопищялна кост*.
- **капачка на коляното** (kneecap, patella): everyday form.
- Muscles: **трапецовиден, делтовиден мускул**, **четириглав бедрен мускул**, **задни бедрени мускули**, **голям седалищен мускул**.
- **кръст** (lower back), **шия** (neck; *врат* is also common).
