"""Phase 04 parity fixture: the regexes the Python checkers build at run time, and what they find on probe titles.

Every result comes from the real Python functions of lovepop-pdp-audit (imported read-only, no DB, no network):
  occasion   price.py:458  PriceChecker._occasion   rf"\\b{re.escape(o)}\\b" (re.I) per occasion name, longest first
  signals    price.py:665  PriceChecker._signals    rf"\\b{re.escape(n)}\\s*[™®]" per license name, longest first
  trademark  naming.py:309 NameChecker.trademark    (?<![\\w])<word>(?![A-Za-z]) per trademark word
  word_rx    naming.py:107 _word_rx(word, flags)     "#" = any number, per fixed word of every title pattern
Names come from tests/fixtures/golden/check-context-sample.json, titles from product-inputs-sample.jsonl plus probes
built around each name. When several names of the same length match one title, Python's pick depends on set order
(hash seed): the case records every candidate of that length so the test can tell a real mismatch from a tie.

Run (Python with lovepop-pdp-audit/requirements.txt):  PYTHONHASHSEED=0 python tests/parity/export-dynamic-regex-cases.py
Writes tests/parity/fixtures/dynamic-regex-cases.json.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WEB / "scripts" / "python"))
import _common  # noqa: E402,F401  (puts lovepop-pdp-audit on sys.path, no bytecode)
from audit.checks import runner  # noqa: E402
from audit.checks.naming import NameChecker, _literal_words, _word_rx  # noqa: E402
from audit.checks.price import PriceChecker, norm_quotes  # noqa: E402

GOLDEN = WEB / "tests" / "fixtures" / "golden"
OUT = WEB / "tests" / "parity" / "fixtures" / "dynamic-regex-cases.json"


def sample_titles() -> list[str]:
    rows = [json.loads(line) for line in (GOLDEN / "product-inputs-sample.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
    return sorted({r["product"]["title"] or "" for r in rows})


def longest_ties(names, pattern_of, flags, title) -> list[str]:
    hits = [n for n in names if re.search(pattern_of(n), title, flags)]
    if not hits:
        return []
    top = max(len(n) for n in hits)
    return sorted(n for n in hits if len(n) == top)


def occasion_cases(ctx, titles):
    retail, bundles, settings = runner.load_price_rules()
    checker = PriceChecker(retail, bundles, settings, {}.get, occasion_names=set(ctx["price_occasion_names"]))
    names = sorted(checker.occasion_names)
    probes = list(titles)
    for o in names:
        probes += [f"Happy {o} Pop-Up Card", f"{o.upper()} card", f"x{o}y Card", f"{o}s Card", f"Pre-{o} Card",
                   f"{o.replace(chr(39), chr(0x2019))} Card"]
    cases = []
    for t in sorted(set(probes)):
        got = checker._occasion({"title": t}, {"occasion": None})
        ties = longest_ties(names, lambda o: rf"\b{re.escape(o)}\b", re.I, norm_quotes(t))
        cases.append({"title": t, "result": got, "longest_matches": ties})
    return {"names": names, "patterns": {o: rf"\b{re.escape(o)}\b" for o in names}, "flags": int(re.I), "cases": cases}


def signal_cases(ctx, titles):
    retail, bundles, settings = runner.load_price_rules()
    checker = PriceChecker(retail, bundles, settings, {}.get, license_names=set(ctx["price_license_names"]))
    names = sorted(checker.license_names)
    probes = list(titles)
    for n in names:
        probes += [f"{n}™ Pop-Up Card", f"Card {n} ® Set", f"{n} Pop-Up Card", f"{n}-Up™ Card", f"x{n}™"]
    cases = []
    for t in sorted(set(probes)):
        res = checker._signals({"title": t, "metafields": {}, "description_text": ""}, {"license_name": None}, None)
        ties = longest_ties(names, lambda n: rf"\b{re.escape(n)}\s*[™®]", 0, t)
        cases.append({"title": t, "status": res.status, "reason": res.reason, "longest_matches": ties})
    return {"names": names, "patterns": {n: rf"\b{re.escape(n)}\s*[™®]" for n in names}, "cases": cases}


def trademark_cases(titles):
    rules, aliases = runner.load_name_rules()
    checker = NameChecker(rules, aliases)
    probes = list(titles)
    for word, required in (rules.get("trademarks") or {}).items():
        symbol = required[len(word):]
        probes += [f"{word} Card", f"{required} Card", f"{word} {symbol} Card", f"{required}{symbol} Card", f"{word}® Card",
                   f"{word}™ Card", f"x{word} Card", f"{word}s Card", f"{word.lower()} Card"]
    cases = []
    for t in sorted(set(probes)):
        r = checker.trademark(t)
        cases.append({"title": t, "status": r.status, "reason": r.reason, "rule_text": r.rule_text})
    return cases


def word_rx_cases(titles):
    rules, _ = runner.load_name_rules()
    words = sorted({w for r in rules["configurations"].values() if isinstance(r, dict) for p in r.get("patterns", [])
                    for w in _literal_words(p)})
    probes = sorted({w for t in titles for w in t.split()} | {w.replace("#", "12") for w in words}
                    | {w.replace("#", "3").lower() for w in words} | {w.replace("#", "x") for w in words})
    out = []
    for w in words:
        out.append({"word": w, "pattern": _word_rx(w).pattern,
                    "match": [p for p in probes if _word_rx(w).match(p)],
                    "match_ignorecase": [p for p in probes if _word_rx(w, re.IGNORECASE).match(p)]})
    return {"probes": probes, "words": out}


def main() -> None:
    ctx = json.loads((GOLDEN / "check-context-sample.json").read_text(encoding="utf-8"))
    titles = sample_titles()
    data = {"occasion": occasion_cases(ctx, titles), "signals": signal_cases(ctx, titles),
            "trademark": trademark_cases(titles), "word_rx": word_rx_cases(titles)}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes((json.dumps(data, ensure_ascii=False, sort_keys=True, indent=1) + "\n").encode("utf-8"))
    print(f"{OUT.relative_to(WEB)}: occasion {len(data['occasion']['cases'])}, signals {len(data['signals']['cases'])}, "
          f"trademark {len(data['trademark'])}, word_rx {len(data['word_rx']['words'])} words x {len(data['word_rx']['probes'])} probes")


if __name__ == "__main__":
    main()
