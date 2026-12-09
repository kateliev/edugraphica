"""Load and check curriculum/grade-*.yaml.

    python tools/curriculum.py        # print problems, exit 1 if any
"""
from __future__ import annotations

import pathlib
import re
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
CURR = ROOT / "curriculum"
ID_RE = re.compile(r"^g\d+\.[a-z]+\.[a-z0-9_]+$")
SKILL_KEYS = {"id", "title_bg", "quote", "page", "also", "terms", "requires", "order",
              "lexicon_needs", "blocked", "nvo"}


def load() -> list[dict]:
    """All grade files, sorted by grade."""
    out = []
    for f in sorted(CURR.glob("grade-*.yaml")):
        doc = yaml.safe_load(f.read_text(encoding="utf-8"))
        doc["_file"] = f.name
        out.append(doc)
    return sorted(out, key=lambda d: d["grade"])


def skills(grades: list[dict]) -> dict[str, dict]:
    out = {}
    for g in grades:
        for s in g["skills"]:
            out[s["id"]] = {**s, "grade": g["grade"]}
    return out


def terms(grades: list[dict]) -> dict[str, dict]:
    out = {}
    for g in grades:
        for t in g.get("terms", []):
            out[t["term"]] = {**t, "grade": g["grade"], "official": t.get("official", True)}
    return out


def closure(sid: str, sk: dict[str, dict]) -> set[str]:
    """The skill and every skill it requires, directly or not."""
    seen, stack = set(), [sid]
    while stack:
        s = stack.pop()
        if s in seen:
            continue
        seen.add(s)
        stack.extend(sk[s]["requires"])
    return seen


def find_cycle(sk: dict[str, dict]) -> list[str] | None:
    WHITE, GREY, BLACK = 0, 1, 2
    colour = {s: WHITE for s in sk}
    path: list[str] = []

    def visit(s):
        colour[s] = GREY
        path.append(s)
        for r in sk[s]["requires"]:
            if r not in sk:
                continue
            if colour[r] == GREY:
                return path[path.index(r):] + [r]
            if colour[r] == WHITE:
                c = visit(r)
                if c:
                    return c
        path.pop()
        colour[s] = BLACK
        return None

    for s in sk:
        if colour[s] == WHITE:
            c = visit(s)
            if c:
                return c
    return None


def check(grades: list[dict] | None = None, check_quotes: bool = True) -> list[str]:
    from pdftext import page_texts, quote_on_page

    grades = grades or load()
    errs: list[str] = []
    sk = skills(grades)
    tm = terms(grades)
    seen_ids = set()
    for g in grades:
        pages = page_texts(ROOT / g["source"]) if check_quotes else None
        orders = set()
        for s in g["skills"]:
            sid = s.get("id", "?")
            if sid in seen_ids:
                errs.append(f"{sid}: duplicate id")
            seen_ids.add(sid)
            if not ID_RE.match(sid) or not sid.startswith(f"g{g['grade']}."):
                errs.append(f"{sid}: id must look like g{g['grade']}.<area>.<name>")
            for k in ("title_bg", "quote", "page", "terms", "requires", "order", "lexicon_needs"):
                if k not in s:
                    errs.append(f"{sid}: missing {k}")
            extra = set(s) - SKILL_KEYS
            if extra:
                errs.append(f"{sid}: unknown keys {sorted(extra)}")
            if s.get("order") in orders:
                errs.append(f"{sid}: order {s.get('order')} used twice in grade {g['grade']}")
            orders.add(s.get("order"))
            if not s.get("terms"):
                errs.append(f"{sid}: no terms")
            for t in s.get("terms", []):
                if t not in tm:
                    errs.append(f"{sid}: term '{t}' is not defined in any grade")
                elif tm[t]["grade"] > g["grade"]:
                    errs.append(f"{sid}: term '{t}' belongs to grade {tm[t]['grade']}")
            for r in s.get("requires", []):
                if r not in sk:
                    errs.append(f"{sid}: requires unknown skill {r}")
                elif sk[r]["grade"] > g["grade"]:
                    errs.append(f"{sid}: requires a later-grade skill {r}")
            if pages is not None:
                quotes = [(s.get("quote", ""), s.get("page", 0))] + [(a["quote"], a["page"]) for a in s.get("also", [])]
                for q, p in quotes:
                    if not (1 <= p <= len(pages)) or not quote_on_page(q, pages[p - 1]):
                        errs.append(f"{sid}: quote not found on page {p}: {q[:60]}")
        for e in g.get("excluded", []):
            if pages is not None and not quote_on_page(e["quote"], pages[e["page"] - 1]):
                errs.append(f"grade {g['grade']} excluded: quote not found on page {e['page']}: {e['quote'][:60]}")
        for t in g.get("terms", []):
            if not t.get("definition_bg") or not t.get("example"):
                errs.append(f"term '{t['term']}': needs definition_bg and example")
    used = {t for s in sk.values() for t in s["terms"]}
    for t in tm:
        if t not in used:
            errs.append(f"term '{t}' is not used by any skill")
    cyc = find_cycle(sk)
    if cyc:
        errs.append("requires graph has a cycle: " + " -> ".join(cyc))
    return errs


if __name__ == "__main__":
    sys.path.insert(0, str(pathlib.Path(__file__).parent))
    problems = check()
    for p in problems:
        print(p)
    sk = skills(load())
    print(f"{len(sk)} skills, {len(problems)} problems")
    sys.exit(1 if problems else 0)
