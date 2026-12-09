"""Turn the agent's short draft lists (lexicon/draft/*.txt) into lexicon/words.yaml and
lexicon/sentences.yaml, the files the owner reviews.

    python tools/draft_lexicon.py

Entries that the owner already marked `verified: true` are kept exactly as they are; only
unverified entries are rewritten. A "?" after a form in the drafts means the agent is not sure
of its stress; it becomes a `doubt` note on the entry and a line in lexicon/REVIEW.md.
"""
from __future__ import annotations

import pathlib
import re
import sys

import yaml

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bg  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEX = ROOT / "lexicon"
DRAFT = LEX / "draft"
SOURCE = "agent draft 2026-12"
TOPICS = {"home and family": "home", "school, toys, things": "things", "food": "food",
          "animals": "animals", "nature and seasons": "nature", "town, transport, people": "town"}


def form(marked: str) -> dict | None:
    """"вода'" -> {w: вода, s: 2}; "-" -> None; a trailing "?" adds doubt: true."""
    if marked in ("-", ""):
        return None
    doubt = marked.endswith("?")
    marked = marked.rstrip("?")
    w, s = bg.parse_stress(marked)
    out = {"w": w, "s": s}
    if doubt:
        out["doubt"] = True
    return out


def lines(path: pathlib.Path, section: str | None = None):
    cur = None
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line.startswith("## "):
            cur = line[3:].strip()
            continue
        if not line or line.startswith("#"):
            continue
        if section is None or cur == section:
            yield line


def base(f: dict, pos: str, grade: int, emoji: str) -> dict:
    w = f["w"]
    e = {
        "word": w,
        "stress": f["s"],
        "syllables": bg.syllables(w),
        "hyphenation": bg.hyphenations(w),
        "pos": pos,
    }
    if f.get("doubt"):
        e.setdefault("doubt", []).append("stress")
    e["grade_min"] = grade
    if emoji != "-":
        e["emoji"] = emoji
    return e


def doubts_of(entry: dict, key: str, f: dict | None):
    if f and f.pop("doubt", False):
        entry.setdefault("doubt", []).append(key)


def build() -> tuple[list[dict], list[dict]]:
    words: dict[str, dict] = {}

    topic = None
    for raw in (DRAFT / "nouns.txt").read_text(encoding="utf-8").splitlines():
        if raw.startswith("# --- "):
            topic = TOPICS[raw[6:].strip()]
            continue
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        word, g, pl, dim, art, emoji, grade = line.split()
        f = form(word)
        e = base(f, "noun", int(grade), emoji)
        noun = {"gender": g, "kind": "common", "topic": topic}
        for key, val in (("plural", pl), ("diminutive", dim), ("article_short", art)):
            v = form(val)
            doubts_of(e, key, v)
            if v:
                noun[key] = v
        e["noun"] = noun
        words[e["word"]] = e

    for line in lines(DRAFT / "other.txt", "proper"):
        word, g, kind, emoji = line.split()
        f = form(word)
        e = base(f, "noun", 1, emoji)
        e["noun"] = {"gender": g, "kind": "proper", "proper_kind": kind}
        words[e["word"]] = e

    for line in lines(DRAFT / "verbs.txt"):
        lemma, forms, rest = [x.strip() for x in line.split("|")]
        emoji, grade = rest.split()
        f = form(lemma)
        e = base(f, "verb", int(grade), emoji)
        present = [form(x) for x in forms.split()]
        assert len(present) == 6, lemma
        e["verb"] = {"present": present}
        words[e["word"]] = e

    for line in lines(DRAFT / "adjectives.txt"):
        forms, flag, rest = [x.strip() for x in line.split("|")]
        emoji, grade = rest.split()
        m, fe, n, pl = [form(x) for x in forms.split()]
        e = base(m, "adjective", int(grade), emoji)
        adj = {"f": fe, "n": n, "pl": pl, "degrees": flag == "grade"}
        if adj["degrees"]:
            adj["comparative"] = "по-" + m["w"]
            adj["superlative"] = "най-" + m["w"]
        e["adjective"] = adj
        words[e["word"]] = e

    # every surface form -> lemma, for families and checks
    form_of: dict[str, str] = {}
    for w, e in words.items():
        form_of[w] = w
        for part in ("noun", "adjective"):
            for v in (e.get(part) or {}).values():
                if isinstance(v, dict) and "w" in v:
                    form_of.setdefault(v["w"], w)
        for v in (e.get("verb") or {}).get("present", []):
            form_of.setdefault(v["w"], w)

    for line in lines(DRAFT / "other.txt", "families"):
        root, members = line.split(":", 1)
        alts = root.strip().split("|")
        members = [m.strip() for m in members.split(",")]
        for m in members:
            lemma = form_of.get(m)
            if not lemma:
                print(f"family {alts[0]}: '{m}' is not in the bank", file=sys.stderr)
                continue
            e = words[lemma]
            e.setdefault("family", [])
            for other in members:
                if other != m and other not in e["family"]:
                    e["family"].append(other)
            if lemma == m and "root" not in e:
                e["root"] = next((a for a in alts if a in m), alts[0])

    for line in lines(DRAFT / "other.txt", "synonyms"):
        group = [x.strip() for x in line.split(",")]
        for m in group:
            if m not in words:
                print(f"synonyms: '{m}' is not in the bank", file=sys.stderr)
                continue
            words[m].setdefault("synonyms", [])
            words[m]["synonyms"] += [x for x in group if x != m and x not in words[m]["synonyms"]]

    for line in lines(DRAFT / "other.txt", "morph"):
        word, prefix, root = [x.strip() for x in line.split("|")]
        w, _ = bg.parse_stress(word)
        if w not in words:
            print(f"morph: '{w}' is not in the bank", file=sys.stderr)
            continue
        words[w]["prefix"] = prefix
        words[w]["root"] = root

    for line in lines(DRAFT / "other.txt", "checks"):
        target, check = [x.strip() for x in line.split("|")]
        at = target.index("[")
        letter = target[at + 1]
        plain_marked = target.replace("[", "").replace("]", "")
        w, s = bg.parse_stress(plain_marked)
        at = w.index(letter, len(target[:at].replace("'", "")))
        lemma = form_of.get(w)
        if not lemma:
            print(f"checks: '{w}' is not in the bank", file=sys.stderr)
            continue
        item = {"form": w, "stress": s, "at": at, "letter": letter, "kind": check_kind(w, at, s)}
        h = heard_at(w, at, s)
        if h is not None:
            item["heard"] = h
        if check.startswith("rule:"):
            item["rule"] = check[5:]
        else:
            item["check"] = form(check)
        words[lemma].setdefault("check_forms", []).append(item)

    for line in lines(DRAFT / "other.txt", "glosses"):
        w, gloss = line.split(":", 1)
        if w.strip() in words:
            words[w.strip()]["gloss"] = gloss.strip()
        else:
            print(f"glosses: '{w}' is not in the bank", file=sys.stderr)

    out = []
    for e in words.values():
        e["source"] = SOURCE
        e["verified"] = False
        out.append(e)
    return out, sentences()


def check_kind(w: str, at: int, s: int | None) -> str:
    c = w[at]
    if c in bg.VOWELS:
        return "vowel"
    if at == len(w) - 1:
        return "final"
    if c in "тд" and at > 0 and w[at - 1] in "сз" and w[at + 1] in "нл":
        return "cluster"
    nxt = w[at + 1]
    if nxt in bg.VOICELESS:
        return "before_voiceless"
    if nxt in bg.VOICED_TO_VOICELESS:
        return "before_voiced"
    return "middle"


def heard_at(w: str, at: int, s: int | None) -> str | None:
    """What the child hears at the target, if it differs from the letter."""
    c = w[at]
    if c in bg.VOWELS:
        syl = bg.vowel_count(w[:at + 1])
        return bg.VOWEL_PAIRS.get(c) if syl != s else None
    if check_kind(w, at, s) == "cluster":
        return ""
    return bg.heard(w, at)


def sentences() -> list[dict]:
    out = []
    for i, line in enumerate(lines(DRAFT / "sentences.txt"), 1):
        t, text = [x.strip() for x in line.split("|", 1)]
        kind, _, sub = t.partition(":")
        swaps = [{"phrase": a, "pronoun": b} for a, b in re.findall(r"\{([^|}]+)\|([^}]+)\}", text)]
        clean = re.sub(r"\{([^|}]+)\|[^}]+\}", r"\1", text)
        item = {"id": f"s{i:03d}", "text": clean,
                "type": {"s": "decl", "q": "interrog", "e": "excl", "i": "imper"}[kind]}
        if sub:
            item["imper_kind"] = sub
        if swaps:
            item["pronoun_swaps"] = swaps
        item["verified"] = False
        out.append(item)
    for i, line in enumerate(lines(DRAFT / "figurative.txt"), 1):
        t, text, lemma = [x.strip() for x in line.split("|")]
        m = re.search(r"\{([^}]+)\}", text)
        out.append({"id": f"f{i:03d}", "text": text.replace("{", "").replace("}", ""),
                    "type": "meaning", "meaning": "figurative" if t == "fig" else "literal",
                    "highlight": m.group(1), "lemma": lemma, "verified": False})
    return out


def situations() -> list[dict]:
    out = []
    for line in lines(DRAFT / "other.txt", "situations"):
        what, lang, medium, elec = [x.strip() for x in line.split("|")]
        out.append({"what": what, "language": lang,
                    "medium": None if medium == "-" else medium,
                    "electronic": None if elec == "-" else elec})
    return out


def merge(new: list[dict], path: pathlib.Path, key: str) -> list[dict]:
    """Keep entries the owner verified; replace the rest with the new draft."""
    if not path.exists():
        return new
    old = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    keep = {e[key]: e for e in old if e.get("verified")}
    out = [keep.get(e[key], e) for e in new]
    names = {e[key] for e in new}
    out += [e for k, e in keep.items() if k not in names]
    return out


def dump(data, path: pathlib.Path, header: str):
    text = yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=120, default_flow_style=None)
    path.write_text(header + text, encoding="utf-8")


def main():
    words, sents = build()
    words = merge(words, LEX / "words.yaml", "word")
    sents = merge(sents, LEX / "sentences.yaml", "id")
    dump(words, LEX / "words.yaml",
         "# Word bank. Drafted by tools/draft_lexicon.py from lexicon/draft/; the owner verifies.\n"
         "# stress = stressed syllable, 1-based. Forms are {w: word, s: stressed syllable}.\n")
    dump(sents, LEX / "sentences.yaml", "# Sentences for the sentence games. The owner verifies.\n")
    dump(situations(), LEX / "situations.yaml", "# Situations for „Видове общуване“ (I клас).\n")
    doubts = [(e["word"], e["doubt"]) for e in words if e.get("doubt")]
    print(f"{len(words)} words, {len(sents)} sentences, {len(doubts)} with doubts")


if __name__ == "__main__":
    main()
