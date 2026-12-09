"""Check the curriculum and the word bank, then write the JSON the game loads (data/*.json).

    python tools/build.py           # release: only entries the owner verified
    python tools/build.py --draft   # also unverified entries; the game shows a "draft" badge

Stops with exit code 1 and writes nothing if a check fails.
"""
from __future__ import annotations

import argparse
import datetime
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import curriculum  # noqa: E402
import lexicon  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
LICENSE = "Edugraphica BEL game data. Content CC BY-NC-SA 4.0 (see LICENSE-CONTENT)."


def curriculum_json() -> dict:
    grades = curriculum.load()
    skills = curriculum.skills(grades)
    return {
        "_license": LICENSE,
        "grades": [{"grade": g["grade"], "source": g["url"]} for g in grades],
        "skills": [{k: v for k, v in s.items() if k not in ("also", "lexicon_needs")}
                   for s in sorted(skills.values(), key=lambda s: (s["grade"], s["order"]))],
        "terms": list(curriculum.terms(grades).values()),
    }


def lexicon_json(draft: bool) -> dict:
    d = lexicon.load()
    keep = (lambda e: True) if draft else (lambda e: e.get("verified") is True)
    words = [e for e in d["words"] if keep(e)]
    sents = [s for s in d["sentences"] if keep(s)]
    closed = d["closed"] if draft or d["closed"].get("verified") else {}
    return {
        "_license": LICENSE,
        "meta": {"draft": draft, "built": datetime.date.today().isoformat(),
                 "words": len(words), "sentences": len(sents)},
        "words": words, "sentences": sents, "closed": closed,
        "situations": d["situations"],
    }


def main(argv=None, out_dir: pathlib.Path | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--draft", action="store_true", help="include unverified entries")
    args = ap.parse_args(argv)
    problems = curriculum.check() + lexicon.check()
    if problems:
        print("\n".join(problems))
        print(f"{len(problems)} problems; nothing written")
        return 1
    out_dir = out_dir or ROOT / "data"
    out_dir.mkdir(exist_ok=True)
    for name, data in (("curriculum", curriculum_json()), ("lexicon", lexicon_json(args.draft))):
        (out_dir / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")),
                                              encoding="utf-8")
    lx = json.loads((out_dir / "lexicon.json").read_text(encoding="utf-8"))["meta"]
    print(f"wrote {out_dir}: {lx['words']} words, {lx['sentences']} sentences, draft={lx['draft']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
