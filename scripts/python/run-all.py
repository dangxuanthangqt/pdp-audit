"""Phase 00 entry point: rebuild every golden fixture from the Python tool, offline, and print a sha256 per file.

    python scripts/python/run-all.py            # export everything once
    python scripts/python/run-all.py --twice    # export twice and prove both runs are byte-identical
    python scripts/python/run-all.py --only export-spelling.py   # one step

Needs the Python 3.12 environment of lovepop-pdp-audit (requirements.txt installed) and the Python tool folder:
AUDIT_PY_ROOT (default ../lovepop-pdp-audit). GOLDEN_SCRATCH = where the DB copy goes (default: system temp dir).
The Python tool is only read: its audit.db is opened mode=ro to make the copy; nothing is written into its folder.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

from _common import AUDIT_ROOT, GOLDEN, SPELLING_DIR, WEB_ROOT, make_db_copy, sha256_file, write_json, write_text

HERE = Path(__file__).resolve().parent
STEPS = ["export-check-inputs.py", "export-check-golden.py", "export-fingerprints.py", "export-spelling.py",
         "export-html-samples.py", "export-odoo-parse.py", "export-season-golden.py", "export-excel-shape.py",
         "export-pycompat-cases.py"]
MANIFEST = GOLDEN / "MANIFEST.json"
PYTEST_IDS = GOLDEN / "pytest-ids.txt"
EXPECTED_PYTEST_IDS = 249


def child_env() -> dict[str, str]:
    env = dict(os.environ)
    env["PYTHONHASHSEED"] = "0"          # Python set/dict-of-str order must not depend on the run
    env["PYTHONDONTWRITEBYTECODE"] = "1"  # never write bytecode into lovepop-pdp-audit
    env["AUDIT_PY_ROOT"] = str(AUDIT_ROOT)
    return env


def collect_pytest_ids() -> int:
    """pytest --collect-only -q in lovepop-pdp-audit: one node id per line, in collection order."""
    proc = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider"], cwd=AUDIT_ROOT,
                          env=child_env(), capture_output=True, text=True, check=False)
    ids = [ln.strip() for ln in proc.stdout.splitlines() if "::" in ln]
    if proc.returncode != 0 or len(ids) != EXPECTED_PYTEST_IDS:
        raise SystemExit(f"pytest collection returned {len(ids)} ids (exit {proc.returncode}), expected {EXPECTED_PYTEST_IDS}\n"
                         f"{proc.stdout[-800:]}\n{proc.stderr[-800:]}")
    write_text(PYTEST_IDS, "\n".join(ids) + "\n")
    return len(ids)


def run_step(script: str) -> None:
    started = time.time()
    proc = subprocess.run([sys.executable, str(HERE / script)], env=child_env(), capture_output=True, text=True, check=False)
    sys.stdout.write("".join(f"  {ln}\n" for ln in proc.stdout.strip().splitlines()))
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr)
        raise SystemExit(f"{script} failed (exit {proc.returncode})")
    print(f"  [{script}] {time.time() - started:.1f}s")


def hash_outputs() -> dict[str, dict]:
    files = [p for root in (GOLDEN, SPELLING_DIR) for p in sorted(root.rglob("*")) if p.is_file()
             and p != MANIFEST and p.name != ".gitignore"]
    out = {}
    for p in files:
        rel = p.relative_to(WEB_ROOT).as_posix()
        out[rel] = {"sha256": sha256_file(p), "bytes": p.stat().st_size}
    return out


def export_all(only: str | None) -> dict[str, dict]:
    make_db_copy(force=True)
    if only is None:
        print(f"pytest ids: {collect_pytest_ids()}")
    for script in STEPS:
        if only in (None, script):
            print(script)
            run_step(script)
    hashes = hash_outputs()
    write_json(MANIFEST, {"note": "sha256 of every fixture file; regenerate with scripts/python/run-all.py", "files": hashes})
    return hashes


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--twice", action="store_true", help="export twice and require identical sha256 for every file")
    ap.add_argument("--only", choices=STEPS, help="run one exporter only")
    args = ap.parse_args()

    first = export_all(args.only)
    for rel, h in first.items():
        print(f"{h['sha256']}  {h['bytes']:>10}  {rel}")
    if not args.twice:
        return
    print("\n--- second run ---")
    second = export_all(args.only)
    differing = sorted(k for k in set(first) | set(second) if first.get(k) != second.get(k))
    if differing:
        raise SystemExit(f"NOT deterministic, {len(differing)} file(s) differ between runs:\n  " + "\n  ".join(differing))
    print(f"\ndeterministic: {len(second)} files, identical sha256 on both runs")


if __name__ == "__main__":
    main()
