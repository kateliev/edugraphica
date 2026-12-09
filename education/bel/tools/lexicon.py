"""Load and check the word bank (lexicon/*.yaml).

    python tools/lexicon.py        # print problems, exit 1 if any
"""
from __future__ import annotations

import pathlib
import sys

import yaml

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bg  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEX = ROOT / "lexicon"
POS = {"noun", "verb", "adjective", "adverb", "interjection"}
SENT_TYPES = {"decl", "interrog", "excl", "imper", "meaning"}


def load() -> dict:
    def y(name, default):
        p = LEX / name
        return yaml.safe_load(p.read_text(encoding="utf-8")) if p.exists() else default

    return {"words": y("words.yaml", []), "sentences": y("sentences.yaml", []),
            "closed": y("closed.yaml", {}), "situations": y("situations.yaml", [])}


def surface_forms(words: list[dict]) -> dict[str, str]:
    out: dict[str, str] = {}
    for e in words:
        out[e["word"]] = e["word"]
        for part in ("noun", "adjective"):
            for v in (e.get(part) or {}).values():
                if isinstance(v, dict) and "w" in v:
                    out.setdefault(v["w"], e["word"])
        for v in (e.get("verb") or {}).get("present", []):
            out.setdefault(v["w"], e["word"])
    return out


def _form_ok(f, where, errs):
    if not isinstance(f, dict) or "w" not in f or "s" not in f:
        errs.append(f"{where}: form must be {{w, s}}")
        return
    n = bg.vowel_count(f["w"])
    if not (1 <= f["s"] <= max(n, 1)):
        errs.append(f"{where}: stress {f['s']} outside 1..{n}")


def check(data: dict | None = None) -> list[str]:
    data = data or load()
    words = data["words"]
    errs: list[str] = []
    forms = surface_forms(words)
    seen, emojis = set(), {}
    for e in words:
        w = e.get("word", "?")
        if w in seen:
            errs.append(f"{w}: duplicate entry")
        seen.add(w)
        for k in ("word", "stress", "syllables", "hyphenation", "pos", "grade_min", "source", "verified"):
            if k not in e:
                errs.append(f"{w}: missing {k}")
        if e.get("pos") not in POS:
            errs.append(f"{w}: unknown pos {e.get('pos')}")
        syl = e.get("syllables", [])
        if "".join(syl) != w:
            errs.append(f"{w}: syllables {syl} do not join to the word")
        if len(syl) != max(bg.vowel_count(w), 1):
            errs.append(f"{w}: {len(syl)} syllables but {bg.vowel_count(w)} vowels")
        if not (1 <= (e.get("stress") or 0) <= len(syl)):
            errs.append(f"{w}: stress {e.get('stress')} outside the syllables")
        for h in e.get("hyphenation", []):
            if h.replace("-", "") != w or h.count("-") != 1:
                errs.append(f"{w}: bad hyphenation {h}")
            elif h.index("-") not in bg.break_points(w):
                errs.append(f"{w}: hyphenation {h} breaks a rule in tools/bg.py")
        if e.get("emoji"):
            if e["emoji"] in emojis:
                errs.append(f"{w}: emoji {e['emoji']} also used by {emojis[e['emoji']]}")
            emojis[e["emoji"]] = w
        pos = e.get("pos")
        if pos == "noun":
            n = e.get("noun") or {}
            if n.get("gender") not in ("m", "f", "n"):
                errs.append(f"{w}: noun needs gender m/f/n")
            if n.get("kind") not in ("common", "proper"):
                errs.append(f"{w}: noun kind must be common/proper")
            for k in ("plural", "diminutive", "article_short"):
                if k in n:
                    _form_ok(n[k], f"{w}.{k}", errs)
        elif pos == "verb":
            pres = (e.get("verb") or {}).get("present", [])
            if len(pres) != 6:
                errs.append(f"{w}: verb needs 6 present forms")
            for i, f in enumerate(pres):
                _form_ok(f, f"{w}.present[{i}]", errs)
        elif pos == "adjective":
            a = e.get("adjective") or {}
            for k in ("f", "n", "pl"):
                if k not in a:
                    errs.append(f"{w}: adjective needs form {k}")
                else:
                    _form_ok(a[k], f"{w}.{k}", errs)
            if a.get("degrees") and a.get("comparative") != "по-" + w:
                errs.append(f"{w}: comparative must be по-{w}")
        for k in ("family", "synonyms"):
            for m in e.get(k, []):
                if m not in forms:
                    errs.append(f"{w}: {k} member '{m}' is not in the bank")
        if e.get("root") and not any(r in w for r in e["root"].split("|")):
            errs.append(f"{w}: root '{e['root']}' is not in the word")
        if e.get("prefix") and not w.startswith(e["prefix"]):
            errs.append(f"{w}: does not start with prefix '{e['prefix']}'")
        for c in e.get("check_forms", []):
            f = c.get("form", "")
            if forms.get(f) != w:
                errs.append(f"{w}: check form '{f}' is not this word or its form")
                continue
            if not (0 <= c["at"] < len(f)) or f[c["at"]] != c["letter"]:
                errs.append(f"{w}: check target {c['at']} is not '{c['letter']}' in {f}")
                continue
            chk = c.get("check")
            if not chk and not c.get("rule"):
                errs.append(f"{w}: check needs a check word or a rule")
            if chk:
                _form_ok(chk, f"{w}.check", errs)
                cw = chk["w"]
                if c["letter"] in bg.VOWELS:
                    vs = [ch for ch in cw if ch in bg.VOWELS]
                    if not vs or vs[chk["s"] - 1] != c["letter"]:
                        errs.append(f"{w}: check word {cw} does not stress '{c['letter']}'")
                elif c.get("kind") != "cluster":
                    ok = any(cw[i] == c["letter"] and (i + 1 < len(cw) and (cw[i + 1] in bg.VOWELS or cw[i + 1] in "рлмнй"))
                             for i in range(len(cw)))
                    if not ok:
                        errs.append(f"{w}: check word {cw} has no clear '{c['letter']}' before a vowel")
    ids = set()
    for s in data["sentences"]:
        sid = s.get("id")
        if sid in ids:
            errs.append(f"sentence {sid}: duplicate id")
        ids.add(sid)
        t, text = s.get("type"), s.get("text", "")
        if t not in SENT_TYPES:
            errs.append(f"sentence {sid}: unknown type {t}")
        end = text[-1:] if text else ""
        need = {"decl": ".", "interrog": "?", "excl": "!", "imper": ".!", "meaning": ".!?"}.get(t, ".")
        if end not in need:
            errs.append(f"sentence {sid}: type {t} must end with one of {need}")
        if not text[:1].isupper():
            errs.append(f"sentence {sid}: must start with a capital letter")
        for sw in s.get("pronoun_swaps", []):
            if sw["phrase"] not in text:
                errs.append(f"sentence {sid}: phrase '{sw['phrase']}' not in the text")
            if sw["pronoun"] not in [p["word"] for p in data["closed"].get("pronouns", [])]:
                errs.append(f"sentence {sid}: '{sw['pronoun']}' is not a personal pronoun")
        if t == "meaning":
            if s.get("highlight") not in text:
                errs.append(f"sentence {sid}: highlight not in text")
            if s.get("lemma") not in forms:
                errs.append(f"sentence {sid}: lemma {s.get('lemma')} not in the bank")
    return errs


if __name__ == "__main__":
    d = load()
    problems = check(d)
    for p in problems:
        print(p)
    v = sum(1 for e in d["words"] if e.get("verified"))
    print(f"{len(d['words'])} words ({v} verified), {len(d['sentences'])} sentences, {len(problems)} problems")
    sys.exit(1 if problems else 0)
