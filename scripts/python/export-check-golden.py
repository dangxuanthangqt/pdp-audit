"""Step 4: golden check results = a fresh run of the Python checkers over the whole catalog (offline, DB copy).

Writes:
  large/check-results.jsonl             {handle, sku, scanned, in_catalog, check_item, status, reason, site_value,
                                          rule_text, basis, detail}   basis/detail = json.dumps(sort_keys, ensure_ascii=False)
  check-results-sample.jsonl            committed STRATIFIED sample (rule in _sample.py: >= 2 products per (check_item, status))
  check-sample-selection.json           committed: the sample rule, its handles (read by export-check-inputs.py) and, per
                                          (check_item, status), how many products the full set / the sample have
  check-results-vs-stored-summary.json  committed: how the re-run differs from the stored (older) rows, per check item
No timestamps: checked_at is not part of the golden data.
"""
from __future__ import annotations

from collections import Counter, defaultdict

from _checks import run_checks
from _common import GOLDEN, LARGE, catalog_product_dicts, dumps, open_copy, scanned_handles, write_json, write_jsonl
from _sample import MIN_PER_PAIR, SAMPLE_EVERY, pair_counts, pick_stratified


def rows_for(conn):
    from audit import db
    refreshed = db.get_meta(conn, "catalog_refreshed_at") or ""
    scanned = scanned_handles(conn)
    for p, results, _ in run_checks(conn, catalog_product_dicts(conn)):
        in_catalog = bool(p.get("last_seen_at") and p["last_seen_at"] >= refreshed)
        for r in sorted(results, key=lambda r: r.check_item):
            yield {
                "handle": p["handle"], "sku": p.get("sku"), "scanned": p["handle"] in scanned, "in_catalog": in_catalog,
                "check_item": r.check_item, "status": r.status, "reason": r.reason, "site_value": r.site_value,
                "rule_text": r.rule_text, "basis": dumps(r.basis), "detail": dumps(r.detail),
            }


def stored_vs_rerun(conn, rows: list[dict]) -> dict:
    stored = {(r["handle"], r["check_item"]): r for r in conn.execute("SELECT * FROM check_results")}
    matrix: dict[str, Counter] = defaultdict(Counter)
    same = differ = missing = 0
    for r in rows:
        if not r["scanned"]:
            continue
        old = stored.get((r["handle"], r["check_item"]))
        if old is None:
            missing += 1
            continue
        if old["status"] == r["status"]:
            same += 1
        else:
            differ += 1
        matrix[r["check_item"]][f"{old['status']}->{r['status']}"] += 1
    return {"scanned_rows_same_status": same, "scanned_rows_status_changed": differ, "stored_row_missing": missing,
            "transitions_by_check_item": {k: dict(sorted(v.items())) for k, v in sorted(matrix.items())}}


def main() -> None:
    conn = open_copy()
    rows = list(rows_for(conn))
    write_jsonl(LARGE / "check-results.jsonl", rows)
    sample = pick_stratified(rows)
    sample_set = set(sample)
    write_jsonl(GOLDEN / "check-results-sample.jsonl", [r for r in rows if r["handle"] in sample_set])
    write_json(GOLDEN / "check-sample-selection.json", {
        "rule": f"baseline sha1(handle) % {SAMPLE_EVERY} == 0, then per (check_item, status) of the full set top up to "
                f"{MIN_PER_PAIR} products (all when fewer), rarest pair first, candidates by sha1(handle); see scripts/python/_sample.py",
        "products": len(sample), "handles": sample, "pairs": pair_counts(rows, sample_set)})
    items = Counter(r["check_item"] for r in rows)
    per_product = Counter(r["handle"] for r in rows)
    summary = {
        "products": len(per_product),
        "products_in_catalog": len({r["handle"] for r in rows if r["in_catalog"]}),
        "products_scanned": len({r["handle"] for r in rows if r["scanned"]}),
        "rows": len(rows),
        "check_items": len(items),
        "rows_per_product": dict(sorted(Counter(per_product.values()).items())),
        "status_counts": dict(sorted(Counter(r["status"] for r in rows).items())),
        "rows_per_check_item": dict(sorted(items.items())),
        "vs_stored": stored_vs_rerun(conn, rows),
    }
    write_json(GOLDEN / "check-results-vs-stored-summary.json", summary)
    print(f"check-results.jsonl: {len(rows)} rows, {len(per_product)} products, {len(items)} items, "
          f"statuses {summary['status_counts']}")
    print("vs stored:", {k: v for k, v in summary["vs_stored"].items() if k != "transitions_by_check_item"})


if __name__ == "__main__":
    main()
