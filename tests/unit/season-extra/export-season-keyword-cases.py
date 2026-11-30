"""Parity fixture for the regex seasons.py builds at run time (seasons.py:28 `_has`):

    rf"(?:^|-){re.escape(_words(kw))}s?(?:-|$)"

For every keyword / exclude keyword of config/seasons.yaml (as Python parsed it: tests/unit/rules/python-parsed-rules.json)
it records the pattern text, and for probe texts the result of the REAL Python functions `_words`, `_has`, `slug` and
`matches_collection` (imported read-only from lovepop-pdp-audit; only pure functions run, so httpx and ruamel are
stubbed: no network, no YAML parse).

Run:  python3 tests/unit/season-extra/export-season-keyword-cases.py
Writes tests/unit/season-extra/fixtures/season-keyword-cases.json.
"""
from __future__ import annotations

import json
import os
import re
import sys
import types
from pathlib import Path

sys.dont_write_bytecode = True
WEB = Path(__file__).resolve().parents[3]
AUDIT = Path(os.environ.get("AUDIT_PY_ROOT") or WEB.parent / "lovepop-pdp-audit").resolve()
sys.path.insert(0, str(AUDIT))
sys.modules.setdefault("httpx", types.ModuleType("httpx"))
ruamel = types.ModuleType("ruamel")
ruamel_yaml = types.ModuleType("ruamel.yaml")
ruamel_yaml.YAML = object
ruamel.yaml = ruamel_yaml
sys.modules.setdefault("ruamel", ruamel)
sys.modules.setdefault("ruamel.yaml", ruamel_yaml)

from audit import seasons  # noqa: E402

CFG = json.loads((WEB / "tests/unit/rules/python-parsed-rules.json").read_text(encoding="utf-8"))["config/seasons.yaml"]
GOLDEN = json.loads((WEB / "tests/fixtures/golden/season-golden.json").read_text(encoding="utf-8"))
OUT = WEB / "tests/unit/season-extra/fixtures/season-keyword-cases.json"


def probes_for(kw: str) -> list[str]:
    w = seasons._words(kw)
    return [w, w + "s", "x" + w, w + "x", "pre-" + w, w + "-cards", "best-" + w + "s-ever", w.upper(), w.replace("-", " "),
            f"Best {kw} Cards", f"{kw}’s Picks", f"{kw}'s Picks", f"{kw}-{kw}", f"Ünï {kw} Day", f"{kw}2026"]


def main() -> None:
    keywords = sorted({k for c in CFG["occasions"].values() for k in (c.get("keywords") or []) + (c.get("exclude_keywords") or [])})
    handles = sorted({h for v in GOLDEN["part_a"].values() for h in v["keyword_matches_all_collections"]})
    extra_texts = ["Momentous Gifts", "Waterfall", "Valentine's Day Cards for Her", "Christmas in July", "Lunar New Year",
                   "New Year's Cards", "Holiday Ornament Card Packs", "", "  ", "Mother’s Day", "St. Patrick’s Day", "O'Brien"]
    texts = sorted(set(handles + extra_texts + [p for k in keywords for p in probes_for(k)]))
    words = {t: seasons._words(t) for t in texts}
    has = {k: sorted(t for t in texts if seasons._has(words[t], k)) for k in keywords}
    matches = {occ: sorted(h for h in handles if seasons.matches_collection(c, h, None)) for occ, c in CFG["occasions"].items()}
    titled = [(t, t.lower().replace(" ", "-")) for t in extra_texts if t.strip()]
    title_matches = {occ: sorted(t for t, h in titled if seasons.matches_collection(c, h, t)) for occ, c in CFG["occasions"].items()}
    out = {
        "patterns": {k: rf"(?:^|-){re.escape(seasons._words(k))}s?(?:-|$)" for k in keywords},
        "texts": texts, "words": words, "has": has, "handles": handles,
        "matches_handle_only": matches, "titled": titled, "matches_with_title": title_matches,
        "slugs": {t: seasons.slug(t) for t in texts},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{OUT.relative_to(WEB)}: {len(keywords)} keywords, {len(texts)} texts, {sum(len(v) for v in has.values())} hits")


if __name__ == "__main__":
    main()
