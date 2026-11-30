"""Deterministic small sample for the committed fixtures: stable under re-runs, independent of row order."""
from __future__ import annotations

import hashlib

SAMPLE_EVERY = 100  # ~1 in 100 products


def in_sample(key: str) -> bool:
    return int(hashlib.sha1(key.encode("utf-8")).hexdigest()[:8], 16) % SAMPLE_EVERY == 0


def pick_sample(rows, key):
    return [r for r in rows if in_sample(key(r))]
