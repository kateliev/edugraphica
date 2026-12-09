"""Text of the MON curriculum PDFs, page by page, and an exact-quote check.

The PDFs live in sources/ and are not committed (see .gitignore). The first run writes
sources/<name>.txt next to each PDF, a plain page-by-page text dump, and later runs read it.

A quote counts as found on a page when all its characters (spaces removed) appear on that page
in the same order inside a short window, and each of its words appears on the page. The window is
needed because the content tables have three columns and the PDF text puts their lines in between.
"""
from __future__ import annotations

import pathlib
import re

PAGE_MARK = "\f"


def page_texts(pdf: pathlib.Path) -> list[str] | None:
    """Return the text of every page, or None when neither the PDF nor its text dump exists."""
    dump = pdf.with_suffix(".txt")
    if dump.exists():
        return dump.read_text(encoding="utf-8").split(PAGE_MARK)
    if not pdf.exists():
        return None
    import pdfplumber  # only needed once per PDF

    with pdfplumber.open(pdf) as doc:
        pages = [p.extract_text() or "" for p in doc.pages]
    dump.write_text(PAGE_MARK.join(pages), encoding="utf-8")
    return pages


def _squash(s: str) -> str:
    return re.sub(r"[\s•✓➢]+", "", s)


def quote_on_page(quote: str, page: str) -> bool:
    q = _squash(quote)
    p = _squash(page)
    if not q:
        return False
    if q in p:
        return True
    # Every word whole, in order, within a short window (other columns may sit in between).
    words = [_squash(w) for w in quote.split() if _squash(w)]
    limit = int(len(q) * 1.8) + 60
    start = p.find(words[0])
    while start != -1:
        j = start + len(words[0])
        ok = True
        for w in words[1:]:
            k = p.find(w, j)
            if k == -1 or k + len(w) - start > limit:
                ok = False
                break
            j = k + len(w)
        if ok:
            return True
        start = p.find(words[0], start + 1)
    return False
