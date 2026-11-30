"""Step 8: what the Python Odoo loader (XlsxOdooSource) makes of the Odoo export.

Runs the real loader on data/odoo/Product_product.template_2026-11-11.xlsx (read-only) and writes
  large/odoo-parse.jsonl           {sku, row_index, product, python_types}   one row per product, sorted by SKU;
                                   python_types = Python type (int/float/str/bool/None) of every field, as the loader
                                   (openpyxl cell storage) returned it; convention in scripts/python/README.md
  large/odoo-parse-warnings.json   the loader warnings, verbatim
  odoo-parse-summary.json          committed: counts, column map, value-type census per field, comparison with the
                                   odoo_products table of the DB copy (same file was loaded into it on 2026-11-12)
Row order inside the file is kept implicitly by `row_index` (first appearance), duplicate SKUs keep the first row.
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict

from _common import GOLDEN, LARGE, ODOO_XLSX as XLSX, open_copy, python_types, type_name, write_json, write_jsonl


def warning_kind(w: str) -> str:
    return ("product_without_sku" if w.startswith("Product without SKU") else
            "duplicate_sku" if w.startswith("Duplicate SKU") else "other")


def main() -> None:
    import openpyxl
    from audit.fetch.odoo import XlsxOdooSource
    from audit.odoo_fields import SKIP_CONFIGURATIONS, is_active_online, is_licensed

    snap = XlsxOdooSource(path=XLSX).load()
    products = snap.products

    # raw sheet facts (read-only open, nothing is written)
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    try:
        ws = wb[wb.sheetnames[0]]
        sheet_rows = sum(1 for _ in ws.iter_rows(values_only=True))
        sheet_name = ws.title
    finally:
        wb.close()

    rows = [{"sku": sku, "row_index": i, "product": p, "python_types": python_types(p)}
            for i, (sku, p) in enumerate(products.items())]
    rows.sort(key=lambda r: r["sku"])
    write_jsonl(LARGE / "odoo-parse.jsonl", rows)
    write_json(LARGE / "odoo-parse-warnings.json", snap.warnings)

    census: dict[str, Counter] = defaultdict(Counter)
    for p in products.values():
        for k, v in p.items():
            if k != "components":
                census[k][type_name(v)] += 1
        for c in p["components"]:
            census["components[].sku"][type_name(c["sku"])] += 1
            census["components[].qty"][type_name(c["qty"])] += 1

    conn = open_copy()
    db_rows = {r["sku"]: json.loads(r["data"]) for r in conn.execute("SELECT sku, data FROM odoo_products")}
    # the DB stores json.dumps(default=str): a round trip through JSON is the fair comparison
    fresh = {sku: json.loads(json.dumps(p, ensure_ascii=False, default=str)) for sku, p in products.items()}
    differing = sorted(sku for sku in fresh if db_rows.get(sku) != fresh[sku])
    summary = {
        "source_file": XLSX.name,
        "sheet": sheet_name,
        "sheet_rows_including_header": sheet_rows,
        "columns_mapped": XlsxOdooSource(path=XLSX).columns,
        "products": len(products),
        "products_with_components": sum(1 for p in products.values() if p["components"]),
        "component_lines": sum(len(p["components"]) for p in products.values()),
        "warnings": len(snap.warnings),
        "warning_kinds": dict(sorted(Counter(warning_kind(w) for w in snap.warnings).items())),
        "active_online": sum(1 for p in products.values() if is_active_online(p)),
        "licensed": sum(1 for p in products.values() if is_licensed(p)),
        "active_online_audited": sum(1 for p in products.values()
                                     if is_active_online(p) and p.get("product_configuration") not in SKIP_CONFIGURATIONS),
        "by_configuration_active_online": dict(sorted(Counter(
            p.get("product_configuration") for p in products.values() if is_active_online(p)).items(), key=lambda x: (-x[1], str(x[0])))),
        "value_types_per_field": {k: dict(sorted(v.items())) for k, v in sorted(census.items())},
        "db_copy": {"odoo_products": len(db_rows), "skus_only_in_db": len(set(db_rows) - set(fresh)),
                    "skus_only_in_fresh_parse": len(set(fresh) - set(db_rows)), "skus_with_different_data": len(differing),
                    "examples": differing[:10]},
    }
    write_json(GOLDEN / "odoo-parse-summary.json", summary)
    print(f"odoo-parse.jsonl: {len(rows)} products, {summary['warnings']} warnings, active+online {summary['active_online']}, "
          f"licensed {summary['licensed']}; vs DB copy: {summary['db_copy']}")


if __name__ == "__main__":
    main()
