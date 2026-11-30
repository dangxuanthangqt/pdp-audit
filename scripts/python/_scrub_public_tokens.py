"""Public client tokens in the committed HTML fixtures -> stable placeholders (readiness review W7).

The lovepop.com pages embed storefront tokens that every browser receives (Constructor `key_...`, Shopify storefront
`accessToken`, analytics/ZIP-lookup keys). They are not secrets, but secret scanners (gitleaks, GitHub push protection)
flag them, so the COMMITTED copies carry placeholders. The gitignored large/ copies keep the originals.

Rules (applied by scrub(); the same function runs on every committed body, then the Python parsers are run again on
the scrubbed body so parsed.json always describes exactly the committed HTML):
  1. Constructor key  `key_<12+ alnum>`          -> `key_PLACEHOLDER<5 digits>`; the digits are a stable hash of the
     original, so one original is always the same placeholder (parsers accept `key_[A-Za-z0-9]+`).
     Hand-written synthetic pages use short fake keys (`key_AbC123xyz`) and are left alone.
  2. Any `<name>: "<value>"` / `"<name>":"<value>"` where name ends in Token / ApiKey / api_key and value is 12+ chars of
     [A-Za-z0-9_-+/=.]  ->  value `PLACEHOLDER_<NAME>` (name upper-cased, e.g. PLACEHOLDER_ACCESSTOKEN).
"""
from __future__ import annotations

import hashlib
import re

_KEY = re.compile(r"key_[A-Za-z0-9]{12,}")
_TOKEN = re.compile(
    r"""(?P<k>[A-Za-z_]*(?:[Tt]oken|[Aa]pi_?[Kk]ey))(?P<mid>\\?["']?\s*:\s*)(?P<q>\\?["'])"""
    r"""(?P<v>[A-Za-z0-9_\-+/=.]{12,})(?P=q)""")


def _key(m: re.Match) -> str:
    if m.group(0).startswith("key_PLACEHOLDER"):
        return m.group(0)
    return "key_PLACEHOLDER" + f"{int(hashlib.sha1(m.group(0).encode('utf-8')).hexdigest()[:8], 16) % 100000:05d}"


def _token(m: re.Match) -> str:
    if m.group("v").startswith("PLACEHOLDER_"):
        return m.group(0)
    return f"{m.group('k')}{m.group('mid')}{m.group('q')}PLACEHOLDER_{m.group('k').upper()}{m.group('q')}"


def scrub(text: str) -> str:
    return _TOKEN.sub(_token, _KEY.sub(_key, text))


def leftovers(text: str) -> list[str]:
    """Anything scrub() would still change: must be empty for every committed file."""
    return [m.group(0) for m in _KEY.finditer(text) if not m.group(0).startswith("key_PLACEHOLDER")] + [
        m.group(0) for m in _TOKEN.finditer(text) if not m.group("v").startswith("PLACEHOLDER_")]
