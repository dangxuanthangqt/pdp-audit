"""Input batteries for pycompat-cases.json: awkward strings / numbers on which Python and JavaScript behave differently."""
from __future__ import annotations

import ast
import re
from pathlib import Path

# Strings thrown at every regex the Python tool uses and at the str methods it calls.
TEXT_BATTERY = [
    "", " ", "Hello World", "hello-world", "Hello_World", "Pop-Up Card", "pop-up", "Purr-fect", "It's", "It’s", "rock 'n' roll",
    "12-Pack", "12 Pack", "12Pack", "5-Pack Sentiment", "Cover: Hello", "Inside:   World", "  Front : x", "Cover :", "COVER: y",
    "Straße", "STRASSE", "ﬁsh ﬁnder", "Σίσυφος ΣΑΣ", "İstanbul ıstanbul", "ǅungla ǆ", "ŉ ǰ ᾳ ῼ", "Ⅷ ª º",
    "café", "café", "Ñandú", "naïve", "Zoë", "日本語 テスト", "🎄 Merry 🎄", "é è", "Kelvin K sign", "long ſ s", "dotless ı i",
    "١٢٣ ٤٥", "１２３ fullwidth", "x²y³", "½ ¼", "a b", "a b", "a　b", "a\x1cb\x1dc\x1ed\x1fe", "a\x85b", "a b c",
    "a​b", "a﻿b", "tab\tsep\nnew\rline\fform\vvert", "under_score 1_000", "Mickey™ & Friends®", "Mickey ™", "Mickey ™™", "A™®",
    "\"quoted\" and “curly” and ‘single’ and 'plain'", "Monsters, Inc.", "Monsters Inc.", "Up", "Pop-Up", "Sh*t", "a--b", "a - b",
    "Dr. Seuss", "Mr. & Mrs.", "x,y.z;w:v!u?", "a , b", "a..b", "a,,b", "end.", "(paren)", "[bracket]", "<b>tag</b>", "a<b>c",
    "https://lovepop.com/collections/x?y=1#z", "www.lovepop.com/path", "href=\"/collections/Abc-1/\"", "aaa SOOOOO bbb", "AAAAAA",
    "SKU CP5577 LP123 PA8472 VB8472", "cp 12", "No. 5", "5\"x7\"", "Size: 5\" x 7\"", "Sentiment Set for Mom", "Sentiment Set for Any Man",
    "Light & Music Card", "Light-Up Bouquet", "Music and Lights", "Flower Buds Bouquet", "Metal Ornament", "12 Days of Christmas", "24-Day",
    "Wreath 2024", "new-year lunar-new-year", "mother-s-day", "4th-of-july", "st-patrick",
]

# Tokens for float(): the spell checker skips anything float() accepts.
FLOAT_TOKENS = ["0", "1", "-1", "+1", "1.5", ".5", "5.", "1e5", "1E-5", "1e", "e5", "1_000", "1__0", "_1", "1_", "1_0.0_1", "inf", "Inf", "INF",
                "-inf", "+inf", "infinity", "Infinity", "-Infinity", "infinit", "nan", "NaN", "-nan", "nan(1)", "١٢", "١٢٣", "１２", "½", "²", "0x10",
                "0b1", "1,000", "1 000", " 12 ", "12\n", " 12", "1 ", "", " ", "-", ".", "+.", "1.2.3", "٫٥", "१२", "9" * 400, "1e999", "-1e999",
                "0.1", "1e-7", "123456789012345678901234567890", "1e16", "1e21", "1.7976931348623157e308", "5e-324", "4.9e-325", "0e0", "-0", "-0.0"]

# Numbers for repr / round / format.
FLOAT_VALUES = [0.0, -0.0, 1.0, 19.0, 19.5, 19.99, 24.99, 29.95, 0.1, 0.2, 0.1 + 0.2, 1 / 3, 2 / 3, 2.675, 1.005, 0.125, 0.375, 2.5, 3.5, -2.5,
                19.995, 19.985, 49.9949999, 1e-7, 1e-5, 1e-4, 1.5e-6, 1e15, 1e16, 1.5e16, 123456789.123456789, 1e21, 1e22, 1.7976931348623157e308,
                5e-324, 100.0, 1234567.891, 0.5, 1.5, 4.35, 0.285, 1.115, 8.345, 10.075, 12.345, 100.005, 1e23, 9007199254740993.0, 2.0 ** 53, 2.0 ** 63]
INT_VALUES = [0, 1, -1, 19, 2 ** 31, 2 ** 53, 2 ** 53 + 1, 2 ** 63, 10 ** 20, -(10 ** 25)]

PRICE_PAIRS = [(19, 19.0), (19.0, 19.00), (19.99, 19.994), (19.99, 19.995), (19.99, 19.9949), (2.675, 2.68), (2.675, 2.67), (0.125, 0.13), (0.125, 0.12),
               (1.005, 1.01), (24.99, "24.99"), ("19.00", 19), (None, 19), (19, None), (None, None), (0, 0.0), (100, 100.004), (100, 100.005)]

SORT_LISTS = [["b", "B", "a", "A", "é", "e", "E", "z", "Z", "ß", "ss", "SS", "ǅ", "_", "-", "1", "10", "2", " "],
              ["Élan", "elan", "Eagle", "eagle", "ÉLAN", "Zoë", "zoe", "ﬁsh", "fish", "FISH", "straße", "STRASSE", "strasse", "İ", "i", "ı", "I"],
              ["Pop-Up", "pop up", "Pop_Up", "popup", "Pop-up", "POP-UP", "pop-up"],
              ["日本", "にほん", "ニホン", "z", "Z", "🎄", "～", "é", "\U0001f600", "ﬁ"],
              ["Mickey", "mickey", "MICKEY", "Mickey ", " mickey", "Mickéy"]]

COUNTER_LISTS = [["b", "a", "b", "a", "c"], ["a", "b", "c"], ["c", "b", "a", "a", "b", "c"], [19, 24, 19, 24, 29], [24.0, 19.0, 19.0, 24.0],
                 ["Disney", "Marvel", "Marvel", "Disney", "HBO"], [], ["x"], ["Warner Bros", "Disney", "Disney", "Warner Bros", "Warner Bros", "Disney"]]

HTML_UNESCAPE = ["&amp;", "&amp", "&AMP;", "&lt;b&gt;", "&copy", "&copy;", "&copyx", "&notit;", "&not", "&nbsp;", "&nbsp", "&#39;", "&#x27;", "&#X27;",
                 "&#0;", "&#128;", "&#133;", "&#150;", "&#159;", "&#160;", "&#xD800;", "&#x110000;", "&#1114111;", "&#65;&#66;", "&#xZ;", "&#;", "&;",
                 "&eacute;", "&Eacute;", "&euro;", "&hellip;", "&trade;", "&reg;", "&ldquo;x&rdquo;", "&apos;", "&quot;", "&bogus;", "a&b", "&amp;amp;",
                 "&lt", "&lt;", "&frac12;", "&frac12", "&mdash;&ndash;", "&#8482;", "&#x2122;", "&zwj;", "&#13;", "&#x80;", "&NotEqualTilde;",
                 "&ThickSpace;", "&fjlig;", "&acE;", "tom &amp jerry &ampx", "&#xa0;", "&#65536;", "&#x1F384;"]

RE_ESCAPE = ["a.b", "a-b", "a b", "a#b", "a&b", "a~b", "a_b", "a'b", "a\"b", "a/b", "a:b", "a,b", "a;b", "a<b>", "a=b", "a!b", "a%b", "a@b", "a`b", "a\\b",
             "(x)", "[x]", "{x}", "x*y+z?", "x|y", "x^y$", "é", "™", "\U0001f384", "\t", "\n", "\x00", "monsters, inc."]

DIFF_PAIRS = [("Lovepop Card", "Lovepop  Card"), ("Mickey™ Card", "Mickey Card"), ("abc", "abd"), ("", "x"), ("x", ""), ("same", "same"),
              ("12 Pack", "12-Pack"), ("Café", "Café"), ("ab" * 120, "ab" * 119 + "ba"), ("🎄a", "🎅a"), ("Pop-Up Card for Mom", "Pop Up Card for Mum")]

JSON_OBJECTS = [
    {"a": 1.0}, {"a": 1}, {"price": 19.0, "x": None, "y": True, "z": False}, {"b": 1, "a": 2, "B": 3, "é": 4, "Z": 5, "_": 6, "1": 7},
    {"\U0001f600": 1, "～": 2, "é": 3, "z": 4}, {"k": 1e-7}, {"k": 1e16}, {"k": 1e21}, {"k": 1.5e-6}, {"k": -0.0}, {"k": 2 ** 60},
    {"k": 0.1 + 0.2}, {"k": 100.0}, {"k": 1e22}, {"k": 123456789.123456789}, {"s": "tab\tnl\ncr\rbs\\q\"ctl\x1fdel\x7f"}, {"s": "  "},
    {"s": "é 日本 🎄 ™ ®"}, {"s": "</script>"}, [], {}, [1, [2, [3, []]], {"a": {}}], {"k": []}, {1: "int key", 2: "x"}, {True: "bool key"},
    {None: "none key"}, {"nested": {"z": 1, "a": {"y": 1.5, "b": [1.0, 2.0]}}}, ["x", None, 1.5, 3, False],
]

_RE_FUNCS = {"search", "match", "fullmatch", "findall", "finditer", "sub", "subn", "split", "compile"}


def extract_regexes(root: Path) -> list[dict]:
    """Every re.<fn>("literal", ...) call in the audit package (excluding the web app) with its flags expression."""
    out = []
    for path in sorted(root.rglob("*.py")):
        if "web" in path.relative_to(root).parts or "__pycache__" in path.parts:
            continue
        src = path.read_text(encoding="utf-8")
        tree = ast.parse(src)
        parents = {}
        for node in ast.walk(tree):
            for child in ast.iter_child_nodes(node):
                parents[child] = node
        for node in ast.walk(tree):
            if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name)
                    and node.func.value.id == "re" and node.func.attr in _RE_FUNCS and node.args):
                continue
            pat = node.args[0]
            fn = parents.get(node)
            while fn is not None and not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)):
                fn = parents.get(fn)
            flag_node = next((k.value for k in node.keywords if k.arg == "flags"), None)
            if flag_node is None:
                pos = {"compile": 1, "search": 2, "match": 2, "fullmatch": 2, "findall": 2, "finditer": 2}.get(node.func.attr)
                if node.func.attr in ("sub", "subn"):
                    flag_node = node.args[4] if len(node.args) > 4 else next((k.value for k in node.keywords if k.arg == "flags"), None)
                elif node.func.attr == "split":
                    flag_node = node.args[3] if len(node.args) > 3 else None
                elif pos is not None and len(node.args) > pos:
                    flag_node = node.args[pos]
            out.append({
                "file": str(path.relative_to(root.parent)).replace("\\", "/"), "line": node.lineno, "function": fn.name if fn else None,
                "call": node.func.attr, "literal": pat.value if isinstance(pat, ast.Constant) and isinstance(pat.value, str) else None,
                "source": ast.get_source_segment(src, pat), "flags": ast.unparse(flag_node) if flag_node is not None else None,
                "dynamic": not (isinstance(pat, ast.Constant) and isinstance(pat.value, str)),
            })
    return out


def eval_flags(expr: str | None) -> int | None:
    """re flag expression -> int; None when it cannot be known statically (a variable)."""
    if expr is None:
        return 0
    try:
        return int(eval(expr, {"__builtins__": {}}, {"re": re}))   # noqa: S307 - expressions come from our own source tree
    except Exception:
        return None
