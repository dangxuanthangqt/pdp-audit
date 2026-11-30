"""Deterministic small sample for the committed fixtures: stable under re-runs, independent of row order.

Rule (documented in scripts/python/README.md):
  1. baseline: every product whose sha1(handle) % 100 == 0  (about 1 in 100, an unbiased cross-section);
  2. stratified top-up: for every (check_item, status) pair present in the FULL golden set, make sure at least
     MIN_PER_PAIR products of the sample have that pair (all of them when the full set has fewer). Pairs are visited
     rarest first (ties by check_item, status); candidates are ordered by sha1(handle) and the already-selected ones
     count first, so the sample grows only by what is missing.
No randomness, no row order, no timestamps: the same full set always gives the same handles.
"""
from __future__ import annotations

import hashlib
from collections import defaultdict

SAMPLE_EVERY = 100   # baseline: ~1 in 100 products
MIN_PER_PAIR = 2     # stratified: products per (check_item, status)


def _rank(handle: str) -> str:
    return hashlib.sha1(handle.encode("utf-8")).hexdigest()


def in_baseline(handle: str) -> bool:
    return int(_rank(handle)[:8], 16) % SAMPLE_EVERY == 0


def pick_stratified(result_rows) -> list[str]:
    """result_rows: golden check-result dicts (handle, check_item, status). Returns the sorted sample handles."""
    by_pair: dict[tuple[str, str], set[str]] = defaultdict(set)
    handles: set[str] = set()
    for r in result_rows:
        by_pair[(r["check_item"], r["status"])].add(r["handle"])
        handles.add(r["handle"])
    selected = {h for h in handles if in_baseline(h)}
    for pair in sorted(by_pair, key=lambda k: (len(by_pair[k]), k)):
        have = len(by_pair[pair] & selected)
        if have >= MIN_PER_PAIR:
            continue
        # a pair with fewer than MIN_PER_PAIR products takes all of them; otherwise unselected ones by sha1 order
        for h in sorted(by_pair[pair] - selected, key=_rank)[:MIN_PER_PAIR - have]:
            selected.add(h)
    return sorted(selected)


def pair_counts(result_rows, sample: set[str]) -> dict[str, dict[str, int]]:
    """{"check_item|status": {"full": products in the full set, "sample": products in the sample}}."""
    full: dict[str, set[str]] = defaultdict(set)
    for r in result_rows:
        full[f"{r['check_item']}|{r['status']}"].add(r["handle"])
    return {k: {"full": len(v), "sample": len(v & sample)} for k, v in sorted(full.items())}
