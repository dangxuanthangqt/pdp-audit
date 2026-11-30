"""Step 5: content fingerprints.

image-fingerprints.jsonl (large/)  the 742 stored image-check fingerprints, re-computed with
                                   audit.checks.image_desc.content_fingerprint: {handle, sku, snap, snap_json,
                                   stored_fp16, computed_fp16, match}
image-fingerprint-expected.json    committed: {handle: stored fp16} for all 742 + match totals (no product text)
signoff-fingerprints.jsonl         committed: >= 50 Done snapshots (real products + synthetic edge cases covering
                                   float 19.0 / None / Unicode / lists / bool) with the exact json.dumps text and sha256
signoff-diff-cases.json            committed: signoff.diff(old, new) outputs for hand-made pairs
"""
from __future__ import annotations

import datetime as dt
import decimal
import json
import copy

from _common import GOLDEN, LARGE, open_copy, python_types, write_json, write_jsonl


def image_rows(conn) -> list[dict]:
    from audit import data
    from audit.checks.image_desc import content_fingerprint
    rows = []
    for r in conn.execute("SELECT handle, result FROM image_checks ORDER BY handle"):
        stored = json.loads(r["result"] or "{}").get("fingerprint")
        prod = data.product_row(conn, r["handle"])
        if prod is None:
            rows.append({"handle": r["handle"], "sku": None, "snap": None, "snap_json": None, "stored_fp16": stored,
                         "computed_fp16": None, "match": False, "note": "product not in products table"})
            continue
        odoo = prod.get("odoo") or {}
        snap = {k: prod.get(k) for k in ("title", "description_text", "cover_text", "inside_text")}
        snap["image_urls"] = list(prod.get("image_urls") or [])
        snap["configuration"] = odoo.get("product_configuration")
        computed = content_fingerprint(prod)
        rows.append({"handle": r["handle"], "sku": prod.get("sku"), "snap": snap,
                     "snap_json": json.dumps(snap, sort_keys=True, ensure_ascii=False),
                     "stored_fp16": stored, "computed_fp16": computed, "match": stored == computed})
    return rows


# ---------------------------------------------------------------- signoff
def _site(**kw) -> dict:
    base = {"title": "Sample Card", "price": 19.0, "compare_at_price": None, "flash_sale": None,
            "description_text": "A pop-up card.\nCover: Hello\nInside: World", "cover_text": "Hello",
            "inside_text": "World", "image_urls": ["https://cdn.example/a.jpg?v=1", "https://cdn.example/b.jpg?v=1"]}
    base.update(kw)
    return base


def _odoo(**kw) -> dict:
    from audit.signoff import ODOO_FIELDS
    base = {k: None for k in ODOO_FIELDS}
    base.update({"product_configuration": "Lovepop Card", "product_type": "Card", "retail_price": 19, "components": []})
    base.update(kw)
    return base


def synthetic_cases() -> list[tuple[str, str, dict]]:
    """(id, description, snapshot) — each snapshot has the exact shape signoff.snapshot() returns."""
    def snap(site=None, odoo=None):
        return {"site": site or _site(), "odoo": odoo or _odoo()}

    c = [
        ("float-whole", "price 19.0 is a float: Python writes 19.0, JS would write 19", snap(_site(price=19.0))),
        ("int-whole", "price 19 is an int", snap(_site(price=19))),
        ("float-fraction", "price 24.99", snap(_site(price=24.99, compare_at_price=29.99))),
        ("float-binary-error", "0.1 + 0.2 repr", snap(_site(price=0.1 + 0.2))),
        ("float-exp-small", "1e-07 (Python) vs 1e-7 (JS)", snap(_site(price=1e-7))),
        ("float-exp-large", "1e+21", snap(_site(price=1e21))),
        ("float-1e16", "1e+16 (Python) vs 10000000000000000 (JS)", snap(_site(price=1e16))),
        ("float-neg-zero", "-0.0", snap(_site(price=-0.0))),
        ("int-big", "int beyond 2**53", snap(_site(price=2 ** 60))),
        ("price-none", "price None", snap(_site(price=None, compare_at_price=None))),
        ("flash-true", "flash_sale True", snap(_site(flash_sale=True))),
        ("flash-false", "flash_sale False", snap(_site(flash_sale=False))),
        ("flash-none", "flash_sale None (PDP not fetched)", snap(_site(flash_sale=None))),
        ("unicode-accents", "accented + CJK + emoji text", snap(_site(
            title="Pâtisserie Ñandú 日本語 🎄", description_text="Café — “quotes” ‘single’ …", cover_text="Navidad ñ"))),
        ("unicode-tm-reg", "trademark and registered signs", snap(_site(title="Mickey™ & Friends® Card"))),
        ("unicode-astral-sort", "astral (U+1F384) vs BMP high (U+FF5E) text", snap(_site(
            title="\U0001F384 ～ é é"))),
        ("unicode-line-sep", "U+2028 / U+2029 / DEL / control chars in text", snap(_site(
            description_text="a b c\x7fd\x1fe\tf\ng\r\nh"))),
        ("text-empty-vs-none", "empty strings vs None", snap(_site(cover_text="", inside_text=None, description_text=""))),
        ("quotes-backslash", "quotes and backslash needing escapes", snap(_site(title='He said "hi" \\ it\'s </script>'))),
        ("images-empty", "no images", snap(_site(image_urls=[]))),
        ("images-none", "image_urls None", snap(_site(image_urls=None))),
        ("images-many", "10 images", snap(_site(image_urls=[f"https://cdn.example/{i}.jpg" for i in range(10)]))),
        ("odoo-components-int", "components with int qty", snap(odoo=_odoo(
            components=[{"sku": "CP1", "qty": 2}, {"sku": "CP2", "qty": 1}]))),
        ("odoo-components-float", "components with float qty", snap(odoo=_odoo(
            components=[{"sku": "CP1", "qty": 1.5}, {"sku": "CP2", "qty": None}]))),
        ("odoo-license", "licensed product (unicode license name)", snap(odoo=_odoo(
            license_name="Monsters, Inc.", license_brand="Disney", unit_count=2, recipient="Mom", occasion="Mother’s Day"))),
        ("odoo-all-none", "every Odoo field None", snap(odoo={k: None for k in _odoo()})),
        ("odoo-retail-float", "retail_price float whole + original_msrp int", snap(odoo=_odoo(
            retail_price=19.0, original_msrp=24, compare_at_price=29.5))),
        ("odoo-unit-count-float", "unit_count 3.0 (not normalised)", snap(odoo=_odoo(unit_count=3.0))),
        ("odoo-empty-product", "product not in Odoo: odoo={} gives all None fields", {"site": _site(), "odoo": {
            k: None for k in _odoo()}}),
        ("default-str-date", "default=str: datetime.date", snap(odoo=_odoo(front_end_name=dt.date(2026, 11, 30)))),
        ("default-str-datetime", "default=str: datetime.datetime", snap(odoo=_odoo(
            front_end_name=dt.datetime(2026, 11, 30, 18, 5, 7)))),
        ("default-str-decimal", "default=str: Decimal", snap(odoo=_odoo(retail_price=decimal.Decimal("19.50")))),
        ("tuple-as-list", "a tuple is dumped as a JSON list (default=str is not used)", snap(_site(image_urls=("a", "b")))),
    ]
    return c


def real_cases(conn, n: int = 20) -> list[tuple[str, str, dict]]:
    """Done snapshots of real products (signoff.snapshot), picked evenly over the licensed/unlicensed catalog."""
    from audit import data, signoff
    handles = [r["handle"] for r in conn.execute(
        "SELECT p.handle FROM products p JOIN odoo_products o ON o.sku = p.sku "
        "WHERE o.active_online = 1 ORDER BY p.handle")]
    step = max(1, len(handles) // n)
    out = []
    for h in handles[::step][:n]:
        out.append((f"real-{h}", "snapshot of a real product", signoff.snapshot(data.product_row(conn, h))))
    return out


def _tagged(obj):
    """Make a snapshot JSON-safe for the fixture file; exotic Python types become {"$py": type, "value": str(...)}."""
    if isinstance(obj, dict):
        return {k: _tagged(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return {"$py": "tuple", "value": [_tagged(v) for v in obj]} if isinstance(obj, tuple) else [_tagged(v) for v in obj]
    if isinstance(obj, (dt.datetime, dt.date, decimal.Decimal)):
        return {"$py": type(obj).__name__, "value": str(obj)}
    return obj


def signoff_rows(conn) -> list[dict]:
    from audit import signoff
    rows = []
    for cid, why, snap in [*synthetic_cases(), *real_cases(conn)]:
        text = json.dumps(snap, sort_keys=True, ensure_ascii=False, default=str)
        rows.append({
            "id": cid, "description": why, "snap": _tagged(snap),
            "python_types": python_types(_tagged(snap)),
            "snap_python_repr": repr(snap),
            "json_dumps_text": text,
            "stored_snapshot_text": json.dumps(snap, ensure_ascii=False, default=str),   # signoffs.snapshot column
            "sha256": signoff.fingerprint(snap),
        })
    return rows


def diff_cases() -> list[dict]:
    from audit import signoff
    base = {"site": _site(), "odoo": _odoo()}

    def variant(path_site=None, path_odoo=None):
        v = copy.deepcopy(base)
        v["site"].update(path_site or {})
        v["odoo"].update(path_odoo or {})
        return v

    pairs = [
        ("price-change", variant(), variant({"price": 24.0})),
        ("price-to-none", variant(), variant({"price": None})),
        ("flash-on", variant(), variant({"flash_sale": True})),
        ("flash-off", variant({"flash_sale": True}), variant({"flash_sale": False})),
        ("description-changed", variant(), variant({"description_text": "other"})),
        ("cover-changed", variant(), variant({"cover_text": "Bye"})),
        ("title-changed", variant(), variant({"title": "A much longer replacement title " * 4})),
        ("one-image-replaced", variant(), variant({"image_urls": ["https://cdn.example/a.jpg?v=1", "https://cdn.example/c.jpg"]})),
        ("image-added", variant(), variant({"image_urls": [*base["site"]["image_urls"], "https://cdn.example/z.jpg"]})),
        ("images-removed", variant(), variant({"image_urls": []})),
        ("image-order", variant(), variant({"image_urls": list(reversed(base["site"]["image_urls"]))})),
        ("odoo-field", variant(), variant(path_odoo={"retail_price": 21, "recipient": "Dad"})),
        ("no-visible-change", variant(), variant({"price": 19})),   # 19.0 == 19 in Python: no diff, yet hash differs
    ]
    return [{"id": i, "old": _tagged(o), "new": _tagged(n), "diff": signoff.diff(o, n),
             "fingerprint_old": signoff.fingerprint(o), "fingerprint_new": signoff.fingerprint(n)} for i, o, n in pairs]


def main() -> None:
    conn = open_copy()
    img = image_rows(conn)
    write_jsonl(LARGE / "image-fingerprints.jsonl", img)
    matched = sum(1 for r in img if r["match"])
    mismatches = [{"handle": r["handle"], "stored": r["stored_fp16"], "computed": r["computed_fp16"]}
                  for r in img if not r["match"]]
    write_json(GOLDEN / "image-fingerprint-expected.json", {
        "total": len(img), "match": matched, "mismatches": mismatches,
        "fingerprints": {r["handle"]: r["stored_fp16"] for r in img},
    })
    rows = signoff_rows(conn)
    write_jsonl(GOLDEN / "signoff-fingerprints.jsonl", rows)
    write_json(GOLDEN / "signoff-diff-cases.json", diff_cases())
    print(f"image fingerprints: {matched}/{len(img)} recomputed == stored; mismatches: {mismatches}")
    print(f"signoff fingerprints: {len(rows)} snapshots")


if __name__ == "__main__":
    main()
