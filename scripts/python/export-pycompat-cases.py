"""Step 11: Python-vs-JavaScript behaviour table (pycompat-cases.json, committed).

Each section holds inputs plus what CPython 3.12 returns, so phase 02's lib/py-compat can be tested against facts instead
of memory: str.casefold/lower/upper/is*, split(), NFC, \\b \\w \\d \\s of every regex the tool uses, re.escape, float(),
repr/round/format of floats, Counter.most_common ties, sorted(key=str.casefold), json.dumps, html.unescape, difflib,
license_regex / compile_pattern output. Floats in fixtures are written {"$float": "<python repr>"} so 19.0 stays a float.
"""
from __future__ import annotations

import difflib
import html
import json
import re
import unicodedata
from collections import Counter

import _pycompat_battery as B
from _common import AUDIT_ROOT, GOLDEN, open_copy, write_json

MAX_MATCHES = 20


def tag(v):
    """Make a Python value JSON-safe without losing int/float/tuple/non-str-key information."""
    if isinstance(v, bool) or v is None or isinstance(v, (int, str)):
        return v
    if isinstance(v, float):
        return {"$float": repr(v)}
    if isinstance(v, dict):
        if all(isinstance(k, str) for k in v):
            return {k: tag(x) for k, x in v.items()}
        return {"$dict": [[tag(k), tag(x)] for k, x in v.items()]}
    if isinstance(v, (list, tuple)):
        return [tag(x) for x in v]
    raise TypeError(type(v))


def attempt(fn, *a):
    try:
        return {"ok": tag(fn(*a))}
    except Exception as e:  # noqa: BLE001 - the exception type is part of the fact
        return {"error": type(e).__name__}


def string_methods() -> list[dict]:
    names = ["casefold", "lower", "upper", "isupper", "islower", "isalpha", "isascii", "isdigit", "isspace", "strip", "title", "swapcase"]
    out = []
    for s in B.TEXT_BATTERY:
        out.append({"input": s, **{n: getattr(s, n)() for n in names},
                    "split_ws": s.split(), "split_hyphen": s.split("-"), "len": len(s), "nfc": unicodedata.normalize("NFC", s),
                    "strip_quotes": s.lstrip("(\"'“‘[").rstrip(")\"'”’],.:;!?"), "html_unescape": html.unescape(s)})
    return out


def regex_cases(root) -> dict:
    found = B.extract_regexes(root)
    results = []
    for f in found:
        entry = dict(f)
        flags = B.eval_flags(f["flags"])
        if f["literal"] is None or flags is None:
            entry["matches"] = None   # f-string / variable flags: covered by license_regex / compile_pattern sections
            results.append(entry)
            continue
        try:
            rx = re.compile(f["literal"], flags)
        except re.error as e:
            entry["matches"] = {"compile_error": str(e)}
            results.append(entry)
            continue
        entry["flags_value"] = flags
        entry["groups"] = rx.groups
        matches = {}
        for i, s in enumerate(B.TEXT_BATTERY):
            ms = [[m.start(), m.end(), m.group(0), *m.groups()] for m in list(rx.finditer(s))[:MAX_MATCHES]]
            if ms:
                matches[str(i)] = ms
        entry["matches"] = matches
        results.append(entry)
    return {"inputs": B.TEXT_BATTERY, "note": "indices are Python str positions = Unicode code points (not UTF-16 units)", "patterns": results}


def number_cases() -> dict:
    from audit.checks.model import money, same_price
    floats = []
    for v in B.FLOAT_VALUES:
        floats.append({"value": tag(v), "repr": repr(v), "str": str(v), "round2": tag(round(v, 2)), "f2": f"{v:.2f}", "f0": f"{v:.0f}",
                       "comma0": f"{v:,.0f}", "comma2": f"{v:,.2f}", "is_integer": v.is_integer(), "money": money(v),
                       "json": json.dumps(v), "int": int(v) if v == v and abs(v) != float("inf") else None})
    ints = [{"value": v, "repr": repr(v), "float_repr": repr(float(v)), "json": json.dumps(v), "comma": f"{v:,}"} for v in B.INT_VALUES]
    pairs = [{"a": tag(a), "b": tag(b), "same_price": same_price(a, b)} for a, b in B.PRICE_PAIRS]
    money_none = money(None)
    return {"floats": floats, "ints": ints, "same_price_pairs": pairs, "money_none": money_none,
            "float_tokens": [{"token": t, **attempt(float, t)} for t in B.FLOAT_TOKENS],
            "int_tokens": [{"token": t, **attempt(int, t)} for t in ["1", " 1 ", "1_0", "١٢", "1.0", "", "+5", "0x1", "１２", "9" * 30]]}


def ordering_cases() -> dict:
    sorted_cases = [{"input": lst, "sorted": sorted(lst), "sorted_casefold": sorted(lst, key=str.casefold),
                     "sorted_len_reverse": sorted(lst, key=len, reverse=True), "sorted_len": sorted(lst, key=len),
                     "sorted_lower": sorted(lst, key=str.lower)} for lst in B.SORT_LISTS]
    counters = []
    for lst in B.COUNTER_LISTS:
        c = Counter(lst)
        counters.append({"input": tag(lst), "most_common": tag([list(x) for x in c.most_common()]),
                         "most_common_1": tag([list(x) for x in c.most_common(1)]),
                         "by_neg_count_then_value": tag([[k, n] for k, n in sorted(c.items(), key=lambda x: (-x[1], x[0]))])})
    return {"sorted": sorted_cases, "counter": counters}


def json_cases() -> list[dict]:
    objs = [*B.JSON_OBJECTS, {"k": float("nan")}, {"k": float("inf")}, {"k": -float("inf")}]
    return [{"input": tag(o), "sorted_ensure_ascii_false": json.dumps(o, sort_keys=True, ensure_ascii=False),
             "sorted_default_ascii": json.dumps(o, sort_keys=True), "insertion_order": json.dumps(o, ensure_ascii=False)}
            for o in objs]


def difflib_cases() -> list[dict]:
    out = []
    for a, b in B.DIFF_PAIRS:
        out.append({"a": a, "b": b, "ratio_autojunk": difflib.SequenceMatcher(None, a, b).ratio(),
                    "opcodes_no_autojunk": [list(op) for op in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes()]})
    return out


def rule_pattern_cases(conn) -> dict:
    from audit.checks import runner
    from audit.checks.naming import compile_pattern, license_regex, norm_quotes, norm_space, norm_title, pattern_display
    rules, aliases = runner.load_name_rules()
    patterns = sorted({p for r in rules.get("configurations", {}).values() if isinstance(r, dict) for p in r.get("patterns", [])})
    licenses = sorted({json.loads(r["data"]).get("license_name") for r in conn.execute("SELECT data FROM odoo_products")} - {None})
    titles = [t for t in B.TEXT_BATTERY if t]
    lic_cases = []
    for lic in licenses:
        for ci, hb in ((True, False), (False, True)):
            rx = license_regex(lic, ignore_case=ci, hyphen_boundary=hb)
            probes = [lic, lic.lower(), f"{lic}™ Card", f"x{lic}", f"{lic}-Up", f"Pop {lic} ®", norm_quotes(lic), lic.replace("'", "’")]
            lic_cases.append({"license": lic, "ignore_case": ci, "hyphen_boundary": hb, "pattern": rx.pattern, "flags": int(rx.flags),
                              "probes": {p: [[m.start(), m.end(), m.group(0), m.group(1), m.group(2)] for m in rx.finditer(p)] for p in probes}})
    return {
        "compile_pattern": [{"rule_pattern": p, "regex": compile_pattern(p).pattern, "flags": int(compile_pattern(p).flags),
                             "display": pattern_display(p)} for p in patterns],
        "license_regex": lic_cases,
        "norm": [{"input": t, "norm_quotes": norm_quotes(t), "norm_space": norm_space(t), "norm_title": norm_title(t)} for t in titles],
        "re_escape": [{"input": s, "escaped": re.escape(s)} for s in B.RE_ESCAPE],
        "rule_patterns_vs_titles": [{"rule_pattern": p, "matches": {str(i): bool(compile_pattern(p).match(t)) for i, t in enumerate(titles)
                                                                    if compile_pattern(p).match(t)}} for p in patterns],
    }


def main() -> None:
    conn = open_copy()
    cases = {
        "python_version": __import__("sys").version.split()[0],
        "unicode_data_version": unicodedata.unidata_version,
        "str_methods": string_methods(),
        "regex_battery": regex_cases(AUDIT_ROOT / "audit"),
        "numbers": number_cases(),
        "ordering": ordering_cases(),
        "json_dumps": json_cases(),
        "html_unescape": [{"input": s, "output": html.unescape(s)} for s in B.HTML_UNESCAPE],
        "difflib": difflib_cases(),
        "rules": rule_pattern_cases(conn),
    }
    write_json(GOLDEN / "pycompat-cases.json", cases)
    rx = cases["regex_battery"]["patterns"]
    print(f"regex calls {len(rx)} (dynamic {sum(1 for r in rx if r['matches'] is None)}), str cases {len(cases['str_methods'])}, "
          f"float tokens {len(cases['numbers']['float_tokens'])}, license regex {len(cases['rules']['license_regex'])}, "
          f"rule patterns {len(cases['rules']['compile_pattern'])}")


if __name__ == "__main__":
    main()
