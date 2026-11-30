"""Step 3: the exact input dict the Python checkers see for every product, plus catalog-wide index statistics.

Writes (large/, gitignored):
  product-inputs.jsonl  {handle, sku, in_catalog, scanned, product, odoo, python_types}
                        python_types = Python type (int/float/str/bool/None) of every field of product and odoo
  index-stats.json      peer groups (price check), name index (duplicate titles), license brand map, counts
and, for the stratified sample chosen by export-check-golden.py (check-sample-selection.json, run first):
  product-inputs-sample.jsonl   same rows, product without description_html, odoo cut to the fields the checks read
  check-context-sample.json     everything else a checker needs besides the rule YAMLs, so phase 04 parity runs on the
                                committed set alone: peer groups, duplicate-title index, license/occasion name sets,
                                license brands, and the Odoo records of the sample's component SKUs
The slim files are proved sufficient here: checkers rebuilt from them must reproduce check-results-sample.jsonl exactly.
"""
from __future__ import annotations

import json
import re

from _common import GOLDEN, LARGE, catalog_product_dicts, dumps, open_copy, python_types, scanned_handles, write_json, write_jsonl

# Odoo fields the three checkers read on the product's own record (found by wrapping the dict and recording every key
# access over all 8,257 products), and on a component SKU's record (PriceChecker.lookup).
ODOO_FIELDS = ("compare_at_price", "components", "front_end_name", "license_brand", "license_name", "occasion",
               "original_msrp", "product_configuration", "product_type", "recipient", "retail_price", "sku", "unit_count")
LOOKUP_FIELDS = ("sku", "product_type", "product_configuration", "front_end_name")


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


def sample_handles() -> list[str]:
    path = GOLDEN / "check-sample-selection.json"
    if not path.exists():
        raise SystemExit(f"{path.name} missing: run export-check-golden.py first (it chooses the sample)")
    return json.loads(path.read_text(encoding="utf-8"))["handles"]


def slim(row: dict) -> dict:
    """Committed sample: no raw description_html on the product (no check reads it; description_text carries the same
    words) and only the Odoo fields the checks read. python_types is recomputed for the slim records."""
    product = {k: v for k, v in row["product"].items() if k != "description_html"}
    odoo = {k: v for k, v in row["odoo"].items() if k in ODOO_FIELDS} if row["odoo"] else row["odoo"]
    return {**row, "product": product, "odoo": odoo,
            "python_types": {"product": python_types(product), "odoo": python_types(odoo) if odoo else {}}}


def check_context(conn, stats: dict, sample_rows: list[dict]) -> dict:
    """Catalog-wide inputs of the checkers, reduced to what the sample needs (full versions: large/index-stats.json)."""
    from audit.checks import runner
    from audit.checks.naming import norm_quotes
    from audit.odoo_fields import license_name

    odoo_all = runner._odoo_all(conn)
    active = [p for p in odoo_all.values() if p.get("shopify_status") == "Active"]
    components = sorted({c["sku"] for r in sample_rows if r["odoo"] for c in r["odoo"].get("components") or []})
    dup_handles = sorted({h for hs in stats["name_index_duplicates"].values() for h in hs})
    info = {r["handle"]: {"sku": r["sku"], "price": r["price"]} for r in conn.execute(
        f"SELECT handle, sku, price FROM products WHERE handle IN ({','.join('?' * len(dup_handles))})", dup_handles)}
    return {
        "note": "inputs the three checkers take from the whole catalog; rule YAMLs come from the Python tool (phase 04)",
        "peer_groups": stats["peer_groups"],
        "name_index_duplicates": stats["name_index_duplicates"],
        "name_index_info": dict(sorted(info.items())),
        "license_brands": stats["license_brands"],
        "price_license_names": sorted({p["license_name"] for p in active if p.get("license_name")}),
        "price_occasion_names": sorted({p["occasion"] for p in active if p.get("occasion")}),
        "name_license_names": sorted({license_name(p) for p in active if license_name(p)}),
        "desc_license_words": sorted({w.casefold() for p in odoo_all.values() for n in [license_name(p)] if n
                                      for w in re.findall(r"[A-Za-z]+", norm_quotes(n))}),
        "odoo_lookup": {sku: {k: odoo_all[sku].get(k) for k in LOOKUP_FIELDS} for sku in components if sku in odoo_all},
    }


def verify_sufficient(rows: list[dict], context: dict) -> int:
    """Rebuild the three checkers from ONLY the slim inputs + context and require the same results as the golden sample."""
    from collections import Counter

    from audit import config
    from audit.checks import runner
    from audit.checks.content import DescriptionChecker
    from audit.checks.naming import NameChecker, NameIndex
    from audit.checks.price import PeerIndex, PriceChecker
    from audit.yamlio import load_yaml

    retail, bundles, settings = runner.load_price_rules()
    price = PriceChecker(retail, bundles, settings, context["odoo_lookup"].get,
                         license_names=set(context["price_license_names"]), occasion_names=set(context["price_occasion_names"]))
    peers = PeerIndex()
    for g in context["peer_groups"]:
        k = g["key"]
        peers.groups[(k["configuration"], k["subtype"], k["size"], k["licensed"])] = Counter({p: n for p, n in g["prices"]})
    price.peers = peers
    index = NameIndex()
    for title, handles in context["name_index_duplicates"].items():
        index.by_title[title] = list(handles)
    index.info = dict(context["name_index_info"])
    rules, aliases = runner.load_name_rules()
    name = NameChecker(rules, aliases, index=index, license_names=set(context["name_license_names"]),
                       spell=runner.make_spell_checker(), license_brands=context["license_brands"])
    cfg = dict(load_yaml(config.RULES_DIR / "description_rules.yaml") or {})
    cfg.setdefault("old_sku_max", load_yaml(config.CONFIG_DIR / "settings.yaml").get("old_sku_max"))
    desc = DescriptionChecker(cfg, runner.make_spell_checker(), set(rules.get("spellcheck_whitelist") or []),
                              set(context["desc_license_words"]))

    want = {}
    for line in (GOLDEN / "check-results-sample.jsonl").read_text(encoding="utf-8").splitlines():
        r = json.loads(line)
        want[(r["handle"], r["check_item"])] = r
    got = 0
    for row in rows:
        p = {**row["product"], "odoo": row["odoo"]}
        for res in sorted([*price.check(p), *name.check(p), *desc.check(p)], key=lambda r: r.check_item):
            w = want[(row["handle"], res.check_item)]
            have = (res.status, res.reason, res.site_value, res.rule_text, dumps(res.basis), dumps(res.detail))
            if have != (w["status"], w["reason"], w["site_value"], w["rule_text"], w["basis"], w["detail"]):
                raise SystemExit(f"slim inputs are NOT sufficient: {row['handle']} {res.check_item}: {have} != golden")
            got += 1
    if got != len(want):
        raise SystemExit(f"slim verification covered {got} rows, golden sample has {len(want)}")
    return got


def main() -> None:
    conn = open_copy()
    rows = build_rows(conn)
    n = write_jsonl(LARGE / "product-inputs.jsonl", rows)
    stats = index_stats(conn)
    write_json(LARGE / "index-stats.json", stats)
    keep = set(sample_handles())
    sample = [slim(r) for r in rows if r["handle"] in keep]
    write_jsonl(GOLDEN / "product-inputs-sample.jsonl", sample)
    context = check_context(conn, stats, sample)
    write_json(GOLDEN / "check-context-sample.json", context)
    verified = verify_sufficient(sample, context)
    print(f"product-inputs.jsonl: {n} products, catalog {sum(r['in_catalog'] for r in rows)}, "
          f"scanned {sum(r['scanned'] for r in rows)}")
    print(f"sample: {len(sample)} products; checkers rebuilt from slim inputs reproduce {verified} golden rows")


if __name__ == "__main__":
    main()
