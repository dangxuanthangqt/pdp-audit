"""Run the three Python checkers (price / name / description) over product dicts, offline, without touching the DB.

The runner's own run_*_checks save results into the DB; the exporters call checker.check() directly instead, so the
DB copy stays exactly as it was copied.
"""
from __future__ import annotations

from typing import Iterator


class RecordingSpell:
    """Wraps pyspellchecker's SpellChecker and logs every unknown() call the checkers make."""

    def __init__(self):
        from spellchecker import SpellChecker
        self.inner = SpellChecker(language="en")
        self.calls: list[tuple[str, bool]] = []

    def unknown(self, words):
        res = self.inner.unknown(words)
        for w in words:
            self.calls.append((w, w.lower() in res or w in res))
        return res


def build_checkers(conn, record: bool = False):
    """(price_checker, name_checker, desc_checker, name_spell, desc_spell); the spells are None unless record=True."""
    from audit.checks import runner

    spells: list[RecordingSpell] = []
    original = runner.make_spell_checker
    if record:
        def factory():
            sp = RecordingSpell()
            spells.append(sp)
            return sp
        runner.make_spell_checker = factory
    try:
        price = runner.build_price_checker(conn)
        name = runner.build_name_checker(conn)          # makes its spell checker first
        desc = runner.build_description_checker(conn)   # then the description checker's
    finally:
        runner.make_spell_checker = original
    return (price, name, desc, *(spells if record else (None, None)))


def run_checks(conn, products: list[dict], record: bool = False) -> Iterator[tuple[dict, list, dict[str, list]]]:
    """Yield (product, results, spell_calls) with results in the Python order price -> name -> desc.
    spell_calls = {"name": [(word, unknown)], "desc": [...]} when record=True, else {}."""
    price, name, desc, name_spell, desc_spell = build_checkers(conn, record)
    for p in products:
        if record:
            name_spell.calls.clear()
            desc_spell.calls.clear()
        results = [*price.check(p), *name.check(p), *desc.check(p)]
        calls = {"name": list(name_spell.calls), "desc": list(desc_spell.calls)} if record else {}
        yield p, results, calls
