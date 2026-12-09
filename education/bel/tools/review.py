"""Review tool for the owner: approve or fix word-bank entries, 20 at a time.

    python education/bel/tools/review.py          # then open http://127.0.0.1:8140/tools/review.html

Approve sets `verified: true`; Fix saves the edited YAML of one entry (and verifies it).
The file is checked with tools/lexicon.py after every save; a bad edit is refused.
Local only: the server listens on 127.0.0.1.
"""
from __future__ import annotations

import functools
import http.server
import json
import pathlib
import sys
import urllib.parse

import yaml

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import lexicon  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = {"words": (ROOT / "lexicon" / "words.yaml", "word"), "sentences": (ROOT / "lexicon" / "sentences.yaml", "id")}


def load(kind):
    path, key = FILES[kind]
    text = path.read_text(encoding="utf-8")
    header = "".join(l + "\n" for l in text.splitlines() if l.startswith("#") and not l.startswith("# -"))
    return yaml.safe_load(text) or [], header, path, key


def dump(kind, data, header, path):
    path.write_text(header + yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=120, default_flow_style=None), encoding="utf-8")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path != "/api/list":
            return super().do_GET()
        q = dict(urllib.parse.parse_qsl(u.query))
        kind = q.get("kind", "words")
        data, _, _, key = load(kind)
        only = q.get("only", "unverified")
        rows = [e for e in data if only == "all" or not e.get("verified")]
        if q.get("doubt"):
            rows = [e for e in rows if e.get("doubt")]
        off, n = int(q.get("offset", 0)), int(q.get("n", 20))
        out = [{"key": e[key], "yaml": yaml.safe_dump(e, allow_unicode=True, sort_keys=False, width=100, default_flow_style=None), "entry": e}
               for e in rows[off:off + n]]
        self._json({"total": len(rows), "all": len(data), "verified": sum(1 for e in data if e.get("verified")), "rows": out})

    def do_POST(self):
        if self.path != "/api/save":
            return self._json({"error": "not found"}, 404)
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode("utf-8"))
        kind = req.get("kind", "words")
        data, header, path, key = load(kind)
        idx = next((i for i, e in enumerate(data) if e[key] == req["key"]), None)
        if idx is None:
            return self._json({"error": "no such entry"}, 404)
        try:
            entry = yaml.safe_load(req["yaml"]) if req.get("yaml") else dict(data[idx])
        except yaml.YAMLError as e:
            return self._json({"error": f"YAML: {e}"}, 400)
        entry["verified"] = True
        entry.pop("doubt", None)
        new = data[:idx] + [entry] + data[idx + 1:]
        if kind == "words":
            d = lexicon.load()
            d["words"] = new
            problems = [p for p in lexicon.check(d) if p.startswith(entry.get("word", "?"))]
            if problems:
                return self._json({"error": "; ".join(problems)}, 400)
        dump(kind, new, header, path)
        self._json({"ok": True})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8140
    handler = functools.partial(Handler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Review: http://127.0.0.1:{port}/tools/review.html  (Ctrl+C to stop)")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
