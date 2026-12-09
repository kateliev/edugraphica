"""Tests for the curriculum, the word bank and the build.   Run: pytest education/bel/tests"""
import json
import pathlib
import sys

import pytest

TOOLS = pathlib.Path(__file__).resolve().parent.parent / "tools"
sys.path.insert(0, str(TOOLS))

import bg  # noqa: E402
import build  # noqa: E402
import curriculum  # noqa: E402
import lexicon  # noqa: E402
from pdftext import quote_on_page  # noqa: E402

GRADES = curriculum.load()
SKILLS = curriculum.skills(GRADES)
LEX = lexicon.load()


# --- curriculum ---------------------------------------------------------------------------

def test_curriculum_has_no_problems():
    assert curriculum.check(GRADES) == []


def test_every_skill_has_id_quote_page_terms():
    for s in SKILLS.values():
        assert s["id"] and s["quote"] and s["page"] >= 1 and s["terms"], s["id"]


def test_requires_graph_has_no_cycle():
    assert curriculum.find_cycle(SKILLS) is None


def test_cycle_is_found():
    sk = {"a": {"requires": ["b"]}, "b": {"requires": ["a"]}}
    assert curriculum.find_cycle(sk)


def test_every_term_belongs_to_a_skill():
    used = {t for s in SKILLS.values() for t in s["terms"]}
    assert set(curriculum.terms(GRADES)) <= used


def test_quote_check_rejects_a_changed_quote():
    page = "• Разпознава умалителни съществителни имена. • прилагателно име"
    assert quote_on_page("Разпознава умалителни съществителни имена.", page)
    assert not quote_on_page("Разпознава умалителни прилагателни имена.", page)


# --- Bulgarian rules -------------------------------------------------------------------------

@pytest.mark.parametrize("word,syl", [
    ("вода", ["во", "да"]), ("майка", ["май", "ка"]), ("ябълка", ["я", "бъл", "ка"]),
    ("сестра", ["се", "стра"]), ("джудже", ["джу", "дже"]), ("шофьор", ["шо", "фьор"]), ("сок", ["сок"]),
])
def test_syllables(word, syl):
    assert bg.syllables(word) == syl


@pytest.mark.parametrize("word,hy", [
    ("вода", ["во-да"]), ("майка", ["май-ка"]), ("сестра", ["се-стра", "сес-тра", "сест-ра"]),
    ("ябълка", ["ябъ-лка", "ябъл-ка"]), ("джудже", ["джу-дже"]), ("шофьор", ["шо-фьор"]),
    ("ъгъл", []), ("район", ["ра-йон"]),
])
def test_hyphenation(word, hy):
    assert bg.hyphenations(word) == hy


@pytest.mark.parametrize("word,n", [("сок", 3), ("ябълка", 7), ("щъркел", 7), ("джудже", 4), ("моя", 4), ("шофьор", None)])
def test_sound_count(word, n):
    assert bg.sound_count(word) == n


def test_heard():
    assert bg.heard("хляб", 3) == "п"
    assert bg.heard("жабка", 2) == "п"
    assert bg.heard("сграда", 0) == "з"
    assert bg.heard("отбор", 1) == "д"
    assert bg.heard("вода", 0) is None


def test_parse_stress():
    assert bg.parse_stress("вода'") == ("вода", 2)
    assert bg.parse_stress("я'бълка") == ("ябълка", 1)
    assert bg.parse_stress("сок") == ("сок", 1)


# --- word bank ----------------------------------------------------------------------------------

def test_lexicon_has_no_problems():
    assert lexicon.check(LEX) == []


def test_syllables_join_and_stress_in_range():
    for e in LEX["words"]:
        assert "".join(e["syllables"]) == e["word"]
        assert 1 <= e["stress"] <= len(e["syllables"])


def test_family_and_synonyms_resolve():
    forms = lexicon.surface_forms(LEX["words"])
    for e in LEX["words"]:
        for m in e.get("family", []) + e.get("synonyms", []):
            assert m in forms, (e["word"], m)


def test_no_duplicate_emoji():
    em = [e["emoji"] for e in LEX["words"] if e.get("emoji")]
    assert len(em) == len(set(em))


def test_validator_catches_a_bad_stress():
    bad = {**LEX, "words": [dict(LEX["words"][0], stress=9)]}
    assert any("stress" in p for p in lexicon.check(bad))


def test_validator_catches_a_wrong_check_word():
    w = next(e for e in LEX["words"] if e["word"] == "вода")
    cf = [dict(w["check_forms"][0], check={"w": "водичка", "s": 2})]
    bad = {**LEX, "words": [dict(w, check_forms=cf)]}
    assert any("does not stress" in p for p in lexicon.check(bad))


# --- build --------------------------------------------------------------------------------------

def test_release_build_has_only_verified(tmp_path):
    assert build.main([], out_dir=tmp_path) == 0
    lx = json.loads((tmp_path / "lexicon.json").read_text(encoding="utf-8"))
    assert lx["meta"]["draft"] is False
    assert all(e["verified"] is True for e in lx["words"])
    assert all(s["verified"] is True for s in lx["sentences"])


def test_draft_build_has_everything(tmp_path):
    assert build.main(["--draft"], out_dir=tmp_path) == 0
    lx = json.loads((tmp_path / "lexicon.json").read_text(encoding="utf-8"))
    assert lx["meta"]["draft"] is True
    assert len(lx["words"]) == len(LEX["words"])
