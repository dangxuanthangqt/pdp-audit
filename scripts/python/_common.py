"""Shared helpers for the golden-fixture exporters (phase 00).

Rules every exporter follows:
- The Python tool (lovepop-pdp-audit) is READ-ONLY: its audit.db is only ever opened with mode=ro to make a copy, and
  every exporter works on that copy. No network access: everything runs from the DB copy and data/cache.
- Output is deterministic: keys sorted, UTF-8, "\\n" line ends, gzip mtime 0, no timestamps.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import os
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True  # never write __pycache__ into lovepop-pdp-audit

WEB_ROOT = Path(__file__).resolve().parents[2]
AUDIT_ROOT = Path(os.environ.get("AUDIT_PY_ROOT") or WEB_ROOT.parent / "lovepop-pdp-audit").resolve()
GOLDEN = WEB_ROOT / "tests" / "fixtures" / "golden"
LARGE = GOLDEN / "large"        # internal Odoo data: gitignored, rebuilt by run-all.py
SPELLING_DIR = WEB_ROOT / "assets" / "spelling"
SCRATCH = Path(os.environ.get("GOLDEN_SCRATCH") or Path(tempfile.gettempdir()) / "pdp-golden-scratch")
DB_COPY = SCRATCH / "audit-golden.db"

if str(AUDIT_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIT_ROOT))


def make_db_copy(force: bool = False) -> Path:
    """Copy data/audit.db into the scratch dir with VACUUM INTO, opened read-only. Reused when it already exists."""
    if DB_COPY.exists() and not force:
        return DB_COPY
    SCRATCH.mkdir(parents=True, exist_ok=True)
    src = AUDIT_ROOT / "data" / "audit.db"
    if not src.exists():
        raise FileNotFoundError(f"{src} not found (set AUDIT_PY_ROOT)")
    for suffix in ("", "-wal", "-shm"):
        Path(str(DB_COPY) + suffix).unlink(missing_ok=True)
    ro = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    try:
        ro.execute("VACUUM INTO ?", (str(DB_COPY),))
    finally:
        ro.close()
    return DB_COPY


def open_copy() -> sqlite3.Connection:
    """Open the DB copy through the audit package (adds the app's own migrations to the COPY only)."""
    from audit import db
    return db.connect(make_db_copy())


# ---------------------------------------------------------------- deterministic writers
def dumps(obj, indent: int | None = None) -> str:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, indent=indent, default=_default)


def _default(o):
    raise TypeError(f"not JSON serialisable in a fixture: {type(o).__name__} {o!r}")


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


def write_json(path: Path, obj) -> None:
    write_text(path, dumps(obj, indent=2) + "\n")


def write_jsonl(path: Path, rows) -> int:
    n = 0
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as fh:
        for r in rows:
            fh.write((dumps(r) + "\n").encode("utf-8"))
            n += 1
    return n


def write_gzip_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = dumps(obj).encode("utf-8")
    with path.open("wb") as fh, gzip.GzipFile(fileobj=fh, mode="wb", mtime=0, filename="") as gz:
        gz.write(raw)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ---------------------------------------------------------------- Python-type tagging
def python_types(obj, prefix: str = "") -> dict[str, str]:
    """Paths of every int / float / bool leaf of obj -> Python type name. JSON loses int-vs-float (19.0 vs 19) and
    openpyxl/JSON keep them apart, so the fixtures record the Python type of each numeric field."""
    out: dict[str, str] = {}
    if isinstance(obj, bool):
        out[prefix] = "bool"
    elif isinstance(obj, int):
        out[prefix] = "int"
    elif isinstance(obj, float):
        out[prefix] = "float"
    elif isinstance(obj, dict):
        for k, v in obj.items():
            out.update(python_types(v, f"{prefix}.{k}" if prefix else str(k)))
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            out.update(python_types(v, f"{prefix}[{i}]"))
    return out


def catalog_product_dicts(conn) -> list[dict]:
    """Every product of the DB copy, in handle order, built with the app's own data._product_dict (joined with Odoo)."""
    from audit import data
    rows = conn.execute("SELECT * FROM products ORDER BY handle").fetchall()
    return [data._product_dict(conn, r) for r in rows]


def scanned_handles(conn) -> set[str]:
    """Products that already had check results in the real DB (the 1,581 scanned products)."""
    return {r[0] for r in conn.execute("SELECT DISTINCT handle FROM check_results")}
