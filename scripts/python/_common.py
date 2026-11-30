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
import shutil
import sqlite3
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

sys.dont_write_bytecode = True  # never write __pycache__ into lovepop-pdp-audit

WEB_ROOT = Path(__file__).resolve().parents[2]
AUDIT_ROOT = Path(os.environ.get("AUDIT_PY_ROOT") or WEB_ROOT.parent / "lovepop-pdp-audit").resolve()
GOLDEN = WEB_ROOT / "tests" / "fixtures" / "golden"
LARGE = GOLDEN / "large"        # internal Odoo data: gitignored, rebuilt by run-all.py
SPELLING_DIR = WEB_ROOT / "assets" / "spelling"
SCRATCH = Path(os.environ.get("GOLDEN_SCRATCH") or Path(tempfile.gettempdir()) / "pdp-golden-scratch")
DB_PRISTINE = SCRATCH / "audit-golden-pristine.db"   # VACUUM INTO of the live DB, never opened by an exporter
DB_COPY = SCRATCH / "audit-golden.db"                  # what the exporters open (gets the app's own migrations)
DB_SNAPSHOT_INFO = SCRATCH / "audit-golden-source.json"
ODOO_XLSX = AUDIT_ROOT / "data" / "odoo" / "Product_product.template_2026-11-11.xlsx"

if str(AUDIT_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIT_ROOT))


def snapshot_source() -> dict:
    """Freeze the live data/audit.db once: VACUUM INTO a pristine file (source opened mode=ro) and record which snapshot
    it is. Returns {"file", "source_mtime_utc", "source_bytes", "snapshot_sha256"}. Called once per run-all run, so
    --twice compares two exports of the SAME snapshot even if the live DB changes in between."""
    src = AUDIT_ROOT / "data" / "audit.db"
    if not src.exists():
        raise FileNotFoundError(f"{src} not found (set AUDIT_PY_ROOT)")
    SCRATCH.mkdir(parents=True, exist_ok=True)
    for suffix in ("", "-wal", "-shm"):
        Path(str(DB_PRISTINE) + suffix).unlink(missing_ok=True)
    ro = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    try:
        ro.execute("VACUUM INTO ?", (str(DB_PRISTINE),))
    finally:
        ro.close()
    st = src.stat()
    info = {"file": "lovepop-pdp-audit/data/audit.db",
            "source_mtime_utc": datetime.fromtimestamp(st.st_mtime, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "source_bytes": st.st_size, "snapshot_sha256": sha256_file(DB_PRISTINE)}
    write_json(DB_SNAPSHOT_INFO, info)
    return info


def snapshot_info() -> dict:
    """Identity of the snapshot the exporters work from (snapshot_source() creates it when missing)."""
    if not DB_PRISTINE.exists() or not DB_SNAPSHOT_INFO.exists():
        return snapshot_source()
    return json.loads(DB_SNAPSHOT_INFO.read_text(encoding="utf-8"))


def source_identity() -> dict:
    """What a manifest records so a regenerated fixture set can be told from one built on another DB / Odoo export."""
    return {"audit_db": snapshot_info(), "odoo_export": {"file": ODOO_XLSX.name, "sha256": sha256_file(ODOO_XLSX),
                                                            "bytes": ODOO_XLSX.stat().st_size}}


def reset_db_copy() -> Path:
    """DB_COPY := a fresh copy of the pristine snapshot (so a repeated export starts from identical bytes)."""
    snapshot_info()
    for suffix in ("", "-wal", "-shm"):
        Path(str(DB_COPY) + suffix).unlink(missing_ok=True)
    shutil.copyfile(DB_PRISTINE, DB_COPY)
    return DB_COPY


def make_db_copy(force: bool = False) -> Path:
    """The DB copy the exporters open. Reused when it exists; force=True restarts it from the pristine snapshot."""
    if DB_COPY.exists() and not force:
        return DB_COPY
    return reset_db_copy()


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
def type_name(v) -> str:
    """int | float | str | bool | None (as the string "None"), anything else by its class name (datetime ...)."""
    return "None" if v is None else type(v).__name__


def python_types(obj, prefix: str = "") -> dict[str, str]:
    """Python type of every scalar leaf of obj, keyed by path. JSON loses int-vs-float (19.0 vs 19), so every fixture
    record that carries numeric fields ships this map next to the data (the TS loader mirrors it, see README).
    Path convention: dict key -> "a.b" ; list element -> "a[0]" (index) ; a non-empty list of only str -> "a[]".
    Values: "int" | "float" | "str" | "bool" | "None". bool is not int (type() is used, not isinstance)."""
    out: dict[str, str] = {}
    if isinstance(obj, dict):
        for k, v in obj.items():
            out.update(python_types(v, f"{prefix}.{k}" if prefix else str(k)))
    elif isinstance(obj, (list, tuple)):
        if obj and all(isinstance(v, str) for v in obj):
            out[f"{prefix}[]"] = "str"
        else:
            for i, v in enumerate(obj):
                out.update(python_types(v, f"{prefix}[{i}]"))
    else:
        out[prefix] = type_name(obj)
    return out


def catalog_product_dicts(conn) -> list[dict]:
    """Every product of the DB copy, in handle order, built with the app's own data._product_dict (joined with Odoo)."""
    from audit import data
    rows = conn.execute("SELECT * FROM products ORDER BY handle").fetchall()
    return [data._product_dict(conn, r) for r in rows]


def scanned_handles(conn) -> set[str]:
    """Products that already had check results in the real DB (the 1,581 scanned products)."""
    return {r[0] for r in conn.execute("SELECT DISTINCT handle FROM check_results")}
