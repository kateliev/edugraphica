"""Bulgarian sound and letter rules used by the data tools.

The same rules exist in js/bg.js for the game; tests/test_bg.py and tests/js/bg.test.mjs
check both against the same cases.

Stress is written in the draft files with an apostrophe after the stressed vowel: вода'.
"""
from __future__ import annotations

VOWELS = set("аъоуеиюя")
SONORANTS = set("рлмнй")
VOICED_TO_VOICELESS = {"б": "п", "в": "ф", "г": "к", "д": "т", "ж": "ш", "з": "с"}
VOICELESS_TO_VOICED = {v: k for k, v in VOICED_TO_VOICELESS.items()}
VOICELESS = set("пфктшсхцчщ")
# Pairs a child confuses in an unstressed syllable (written → heard / mistaken).
VOWEL_PAIRS = {"о": "у", "у": "о", "а": "ъ", "ъ": "а", "е": "и", "и": "е", "я": "ъ"}


def parse_stress(marked: str) -> tuple[str, int | None]:
    """'вода'' -> ('вода', 2). Returns the stressed syllable (1-based) or None if unmarked."""
    word = marked.replace("'", "")
    if "'" not in marked:
        return word, (1 if vowel_count(word) == 1 else None)
    pos = marked.index("'")  # the stressed vowel is the letter before the mark
    return word, vowel_count(word[:pos])


def vowel_count(word: str) -> int:
    return sum(1 for c in word.lower() if c in VOWELS)


def units(word: str) -> list[str]:
    """Letters, with дж/дз kept together and ь kept with the letter before it."""
    w = word
    out: list[str] = []
    i = 0
    while i < len(w):
        two = w[i:i + 2].lower()
        if two in ("дж", "дз"):
            out.append(w[i:i + 2])
            i += 2
        elif w[i].lower() == "ь" and out:
            out[-1] += w[i]
            i += 1
        else:
            out.append(w[i])
            i += 1
    return out


def syllables(word: str) -> list[str]:
    """The 'school' split: one consonant goes to the next syllable; in a group, a sonorant
    (р л м н й) stays with the syllable before it, any other group goes to the next one."""
    u = units(word)
    vidx = [i for i, x in enumerate(u) if x[-1].lower() in VOWELS]
    if len(vidx) <= 1:
        return [word]
    cuts = []
    for a, b in zip(vidx, vidx[1:]):
        cons = u[a + 1:b]
        if len(cons) >= 2 and cons[0].lower() in SONORANTS:
            cuts.append(a + 2)
        else:
            cuts.append(a + 1)
    out, prev = [], 0
    for c in cuts + [len(u)]:
        out.append("".join(u[prev:c]))
        prev = c
    return out


def break_points(word: str) -> list[int]:
    """Letter positions where a line break is allowed (break before word[k]).

    Rules (ОПР 2012 as drafted; see curriculum/REVIEW.md): there is a vowel on both sides; no
    single letter stays on a line or goes to the next one; дж, дз are not split; ь stays with
    the consonant before it; й before a consonant stays with the vowel before it.
    """
    u = units(word)
    lens = [len(x) for x in u]
    starts = [sum(lens[:i]) for i in range(len(u))]
    out = []
    for a, b in syllable_gaps(u):
        for i in range(a, b + 1):
            k = starts[i]
            if k < 2 or len(word) - k < 2:
                continue
            if u[i].lower() == "й" and i < b:
                continue
            out.append(k)
    return out


def syllable_gaps(u: list[str]) -> list[tuple[int, int]]:
    """For each pair of neighbouring vowels, the range of unit indices i where a syllable
    border 'before u[i]' is possible: anywhere in the consonant group, but the last consonant
    before a vowel always goes with that vowel."""
    vidx = [i for i, x in enumerate(u) if x[-1].lower() in VOWELS]
    gaps = []
    for a, b in zip(vidx, vidx[1:]):
        if b == a + 1:
            gaps.append((b, b))
        else:
            gaps.append((a + 1, b - 1))
    return gaps


def hyphenations(word: str) -> list[str]:
    return [word[:k] + "-" + word[k:] for k in break_points(word)]


def sound_count(word: str) -> int | None:
    """How many sounds a child hears. None for words where the count is not clear-cut (ь)."""
    w = word.lower()
    if "ь" in w:
        return None
    n = 0
    i = 0
    while i < len(w):
        c = w[i]
        if w[i:i + 2] in ("дж", "дз"):
            n += 1
            i += 2
            continue
        if c == "щ":
            n += 2
        elif c in "юя" and (i == 0 or w[i - 1] in VOWELS):
            n += 2
        else:
            n += 1
        i += 1
    return n


def heard(word: str, i: int) -> str | None:
    """What a child hears at letter i when it differs from the letter, else None.
    Covers the cases the spelling games train."""
    w = word.lower()
    c = w[i]
    nxt = w[i + 1] if i + 1 < len(w) else ""
    if c in VOICED_TO_VOICELESS:
        if nxt == "" or nxt in VOICELESS:
            return VOICED_TO_VOICELESS[c]
    if c in ("с", "т") and nxt in VOICED_TO_VOICELESS and nxt != "в":
        return VOICELESS_TO_VOICED[c]
    return None
