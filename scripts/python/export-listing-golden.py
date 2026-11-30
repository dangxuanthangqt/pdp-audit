"""Group D fix round (W2): what the Python collection listing shows for two collections of the golden snapshot, so the
batched TypeScript read model (lib/views/collection-view.ts) can be proven against it: the product order, the status of
every row, and the listing (counts, page, products of the page, scoped rows) under several filters.

Standalone (not a run-all.py step): it reads the same pristine snapshot as the other exporters and records that
snapshot's sha256, which tests/unit/views-extra/listing-golden-parity.test.ts compares with PARITY_PYTHON_DB.

    GOLDEN_SCRATCH=<folder holding audit-golden-pristine.db + audit-golden-source.json> python scripts/python/export-listing-golden.py

Writes tests/unit/views-extra/fixtures/listing-golden.json (committed next to its test: public product handles, statuses
and counts only; tests/fixtures/golden/ belongs to the phase 00 exporters and their MANIFEST).
"""
from __future__ import annotations

import hashlib
import json
from collections import Counter

from _common import WEB_ROOT, open_copy, snapshot_info, write_json

OUT = WEB_ROOT / "tests" / "unit" / "views-extra" / "fixtures" / "listing-golden.json"

COLLECTIONS = ["holiday-card-packs", "holiday-cards"]
VARIANTS = {
    "default": {},
    "issues": {"issues": True},
    "price_fail": {"area": "price", "status": "FAIL"},
    "review_blank": {"review": "blank"},
    "name_spelling_manual": {"item": "name_spelling", "status": "MANUAL"},
    "show_done_page_2": {"show_done": True, "page": 2},
}
LISTING_KEYS = ("total", "done", "with_issues", "shown_count", "page", "pages", "configs", "grid_only", "shopify_only")
FULL_UP_TO = 100   # larger collections: digests (plus counts and the first products) instead of every handle and row


def digest(value) -> str:
    """sha256 of the compact JSON of `value` (JSON.stringify gives the same text for these lists of strings)."""
    return hashlib.sha256(json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def main() -> None:
    from audit import views

    conn = open_copy()
    out = {"source_snapshot_sha256": snapshot_info()["snapshot_sha256"], "collections": {}}
    for handle in COLLECTIONS:
        products = views.collection_products(conn, handle)
        variants = {}
        for name, kw in VARIANTS.items():
            v = views.collection_view(conn, handle, views.Filters(**kw))
            variants[name] = {
                **{k: v[k] for k in LISTING_KEYS},
                "page_handles": [p["handle"] for p in v["products"]],
                "page_shown_items": [[r["item"] for r in p["shown_rows"]] for p in v["products"][:5]],
            }
        rows = [[p["handle"], [[r["item"], r["status"], r["review_status"]] for r in p["rows"]]] for p in products]
        item_counts = Counter((r["item"], r["status"]) for p in products for r in p["rows"])
        order = [p["handle"] for p in products]
        small = len(products) <= FULL_UP_TO
        all_pass = views.collection_view(conn, handle, views.Filters())["all_pass_keys"]
        out["collections"][handle] = {
            "order_sha256": digest(order), "order": order if small else order[:20],
            "row_status_counts": dict(sorted(Counter(r["status"] for p in products for r in p["rows"]).items())),
            "item_status_counts": [[item, status, n] for (item, status), n in sorted(item_counts.items())],
            "rows_sha256": digest(rows), "rows": rows if small else None,
            "all_pass_keys_sha256": digest(all_pass), "all_pass_count": len(all_pass),
            "variants": variants,
        }
        print(handle, len(products), "products", out["collections"][handle]["row_status_counts"])
    write_json(OUT, out)


if __name__ == "__main__":
    main()
