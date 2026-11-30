"""Step 3: the exact input dict the Python checkers see for every product, plus catalog-wide index statistics.

Writes (large/, gitignored):
  product-inputs.jsonl  {handle, sku, in_catalog, scanned, product, odoo, python_types}
  index-stats.json      peer groups (price check), name index (duplicate titles), license brand map, counts
and a small committed sample: product-inputs-sample.jsonl (see _sample.py).
"""
from __future__ import annotations

from _common import LARGE, GOLDEN, catalog_product_dicts, open_copy, python_types, scanned_handles, write_json, write_jsonl
from _sample import pick_sample


def build_rows(conn) -> list[dict]:
    from audit import db
    refreshed = db.get_meta(conn, "catalog_refreshed_at") or ""
    scanned = scanned_handles(conn)
    rows = []
    for p in catalog_product_dicts(conn):
        odoo = p.pop("odoo")
        rows.append({
            "handle": p["handle"], "sku": p.get("sku"),
            "in_catalog": bool(p.get("last_seen_at") and p["last_seen_at"] >= refreshed),
            "scanned": p["handle"] in scanned,
            "product": p, "odoo": odoo,
            "python_types": {"product": python_types(p), "odoo": python_types(odoo) if odoo else {}},
        })
    return rows


def index_stats(conn) -> dict:
    from audit import data, db
    from audit.checks import runner
    from audit.checks.naming import license_brand_map

    price = runner.build_price_checker(conn)
    odoo_all = runner._odoo_all(conn)
    name_idx = runner.build_name_index(conn, odoo_all)
    peers = [{"key": {"configuration": k[0], "subtype": k[1], "size": k[2], "licensed": k[3]},
              "prices": sorted([[p, n] for p, n in c.items()])}
             for k, c in price.peers.groups.items()]
    peers.sort(key=lambda g: (g["key"]["configuration"], g["key"]["subtype"] or "", g["key"]["size"] or 0,
                              g["key"]["licensed"]))
    duplicates = {t: sorted(hs) for t, hs in name_idx.by_title.items() if len(hs) > 1}
    return {
        "catalog_refreshed_at": db.get_meta(conn, "catalog_refreshed_at"),
        "catalog_count_meta": db.get_meta(conn, "catalog_count"),
        "counts": {
            "products": conn.execute("SELECT COUNT(*) FROM products").fetchone()[0],
            "odoo_products": len(odoo_all),
            "scanned_handles": len(scanned_handles(conn)),
            "name_index_titles": len(name_idx.by_title),
            "name_index_handles": len(name_idx.info),
        },
        "peer_index_ready": price.peers.ready,
        "peer_groups": peers,
        "name_index_ready": name_idx.ready,
        "name_index_duplicates": dict(sorted(duplicates.items())),
        "price_license_names": sorted(price.license_names) if hasattr(price, "license_names") else None,
        "license_brands": dict(sorted(license_brand_map(odoo_all.values()).items())),
        "odoo_summary": data.odoo_summary(conn) | {"by_configuration": [list(x) for x in data.odoo_summary(conn)["by_configuration"]]},
    }


def slim(row: dict) -> dict:
    """Committed sample: no raw description_html (no check reads it; description_text carries the same words)."""
    product = {k: v for k, v in row["product"].items() if k != "description_html"}
    types = {**row["python_types"], "product": {k: v for k, v in row["python_types"]["product"].items()
                                                 if k != "description_html"}}
    return {**row, "product": product, "python_types": types}


def main() -> None:
    conn = open_copy()
    rows = build_rows(conn)
    n = write_jsonl(LARGE / "product-inputs.jsonl", rows)
    write_jsonl(GOLDEN / "product-inputs-sample.jsonl", [slim(r) for r in pick_sample(rows, key=lambda r: r["handle"])])
    write_json(LARGE / "index-stats.json", index_stats(conn))
    print(f"product-inputs.jsonl: {n} products, catalog {sum(r['in_catalog'] for r in rows)}, "
          f"scanned {sum(r['scanned'] for r in rows)}")


if __name__ == "__main__":
    main()
