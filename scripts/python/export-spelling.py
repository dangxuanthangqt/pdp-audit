"""Step 6: spelling parity data.

The tool only ever calls pyspellchecker's `SpellChecker(language="en").unknown([word])`. In 0.9.1 that is:
    keep w if not (len(w)==1 and w in string.punctuation)
            and not (len(w) > longest_word_length + 3)
            and (w.lower() in ("nan","inf","infinity") or float(w) raises ValueError)
    unknown = {w.lower() for kept w} minus dictionary keys
so exporting the dictionary keys + longest_word_length gives exact parity (the float() part is covered by
pycompat-cases.json).

Writes:
  assets/spelling/pyspellchecker-en-0.9.1.json.gz   {version, license, longest_word_length, words:[sorted]}
  assets/spelling/LICENSE-pyspellchecker.txt         MIT text of pyspellchecker
  assets/spelling/README.md                          how the file is used
  tests/fixtures/golden/spelling-edge-cases.json     committed: unknown() of hand-picked tricky words
  tests/fixtures/golden/large/spelling-hits.jsonl    {handle, sku, field, token, unknown:true}: every word that the name /
                                                     description checkers looked up and found unknown, per product+field
  tests/fixtures/golden/large/spelling-token-results.jsonl   distinct looked-up word -> unknown (whole catalog)
  tests/fixtures/golden/spelling-unknown-tokens.json committed: every distinct word that is unknown, and the totals
"""
from __future__ import annotations

import importlib.metadata as md
import string

from _checks import run_checks
from _common import GOLDEN, LARGE, SPELLING_DIR, catalog_product_dicts, open_copy, write_gzip_json, write_json, write_jsonl, write_text

EDGE_WORDS = [
    "", "a", "I", "-", "!", "'", "ab", "Hello", "HELLO", "hello", "heLLo", "xylophonez", "purrfect", "colour", "color",
    "nan", "NaN", "inf", "-inf", "+inf", "infinity", "Infinity", "-infinity", "1e5", "1_000", "1.5", "١٢", "٣", "½",
    "12abc", "abc123", "ß", "straße", "ﬁsh", "fish", "İstanbul", "ǅ", "Σίσυφος", "ΑΣ", "café", "café", "naïve",
    "don't", "dont", "ornament's", "x" * 48, "x" * 49, "a" * 45, "a" * 48, "a" * 49, "pneumonoultramicroscopicsilicovolcanoconiosis",
    " ", " ", "hello world", "e-mail", "mother-in-law", "🎄", "ok", "tv", "diy", "sci-fi", "dr", "mr", "mrs",
]


def rebuild_unknown(words, dictionary: set[str], longest: int) -> set[str]:
    """Pure re-implementation of SpellChecker.unknown from the exported data (what the TypeScript port will do)."""
    out = set()
    for w in words:
        if len(w) == 1 and w in string.punctuation:
            continue
        if len(w) > longest + 3:
            continue
        if w.lower() not in ("nan", "inf", "infinity"):
            try:
                float(w)
                continue
            except ValueError:
                pass
        out.add(w.lower())
    return {w for w in out if w not in dictionary}


def main() -> None:
    from spellchecker import SpellChecker

    version = md.version("pyspellchecker")
    if version != "0.9.1":
        raise SystemExit(f"pyspellchecker {version} installed, expected 0.9.1")
    sc = SpellChecker(language="en")
    wf = sc.word_frequency
    words = sorted(wf.dictionary)
    longest = wf.longest_word_length
    assert all(w == w.lower() for w in words), "dictionary keys are expected to be lower-case already"
    write_gzip_json(SPELLING_DIR / "pyspellchecker-en-0.9.1.json.gz",
                    {"version": version, "license": "MIT", "source": "pyspellchecker SpellChecker(language='en').word_frequency.dictionary keys",
                     "longest_word_length": longest, "words": words})
    lic = md.distribution("pyspellchecker").locate_file("pyspellchecker-0.9.1.dist-info/licenses/LICENSE").read_text(encoding="utf-8")
    write_text(SPELLING_DIR / "LICENSE-pyspellchecker.txt", lic)
    write_text(SPELLING_DIR / "README.md", (
        "# Spelling word list\n\n"
        "`pyspellchecker-en-0.9.1.json.gz` is the English word list of pyspellchecker 0.9.1 (MIT, see "
        "`LICENSE-pyspellchecker.txt`): `words` = every dictionary key (already lower-case, sorted by code point), "
        "`longest_word_length` = 45.\n\n"
        "The Python audit tool only calls `SpellChecker(language=\"en\").unknown([w])`. To reproduce it exactly: skip a "
        "1-character punctuation word, skip a word longer than `longest_word_length + 3`, skip a word that parses with "
        "Python `float()` (except `nan`/`inf`/`infinity`), lower-case with Python `str.lower()`, then it is unknown when it "
        "is not in `words`. Regenerate with `scripts/python/export-spelling.py` (run-all.py does it).\n"))

    dictionary = set(words)
    edge = [{"word": w, "unknown": sorted(sc.unknown([w])), "rebuilt": sorted(rebuild_unknown([w], dictionary, longest))}
            for w in EDGE_WORDS]
    bad_edge = [e for e in edge if e["unknown"] != e["rebuilt"]]

    conn = open_copy()
    hits: list[dict] = []
    n_lookups = 0
    token_result: dict[str, bool] = {}
    for p, _results, calls in run_checks(conn, catalog_product_dicts(conn), record=True):
        for field in ("name", "desc"):
            seen = set()
            for word, unknown in calls[field]:
                token_result[word] = unknown
                if word in seen:
                    continue
                seen.add(word)
                n_lookups += 1
                if unknown:   # the known words are in spelling-token-results.jsonl (same answer for every product)
                    hits.append({"handle": p["handle"], "sku": p.get("sku"), "field": field, "token": word, "unknown": True})
    tokens = sorted(token_result)
    mismatch = [w for w in tokens if bool(rebuild_unknown([w], dictionary, longest)) != token_result[w]]
    write_jsonl(LARGE / "spelling-hits.jsonl", hits)
    write_jsonl(LARGE / "spelling-token-results.jsonl", ({"token": w, "unknown": token_result[w]} for w in tokens))
    write_json(GOLDEN / "spelling-edge-cases.json", edge)
    unknown_tokens = [w for w in tokens if token_result[w]]
    write_json(GOLDEN / "spelling-unknown-tokens.json", {
        "distinct_tokens_looked_up": len(tokens), "distinct_unknown": len(unknown_tokens),
        "lookups_per_product_field_deduplicated": n_lookups,
        "unknown_hits_name": sum(1 for h in hits if h["field"] == "name"),
        "unknown_hits_desc": sum(1 for h in hits if h["field"] == "desc"),
        "unknown_tokens": unknown_tokens})
    print(f"word list: {len(words)} words, longest {longest}; edge cases {len(edge)} (rebuild mismatches {len(bad_edge)})")
    print(f"lookups {n_lookups}, unknown hits {len(hits)}, distinct tokens {len(tokens)}, unknown {len(unknown_tokens)}, rebuild mismatches {len(mismatch)}")
    if bad_edge or mismatch:
        raise SystemExit(f"word list does not reproduce unknown(): {bad_edge[:3]} {mismatch[:5]}")


if __name__ == "__main__":
    main()
