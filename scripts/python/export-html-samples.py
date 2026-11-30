"""Step 7: HTML / JSON samples from the Python tool's offline HTTP cache + what the Python parsers return for them.

The cache (data/cache/http/<sha1[:2]>/<sha1(path)>.gz) is read directly; nothing is fetched. Paths are rebuilt from
handles known in the DB copy: "/", "/collections/<h>", "/products/<h>", "/products/<h>.js", "/products.json?limit=250&page=N".

Writes (large/html-samples/, gitignored):
  <kind>/<name>.html|.json   the cached body (kind = home | collection | pdp | js | products-json)
  parsed.json                {"<kind>/<name>": output of the Python parsers}
  description-parse-check.json   parse_description re-run over every description_html in the DB vs the stored columns
and a small committed subset in tests/fixtures/golden/html-samples-small/ (same layout, see SMALL_*).
The committed subset has its public client tokens replaced by placeholders (_scrub_public_tokens.py) and its parsed.json
is computed from the scrubbed bodies; large/ keeps the originals.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import shutil
from pathlib import Path

from _common import AUDIT_ROOT, GOLDEN, LARGE, open_copy, python_types, write_json, write_text
from _scrub_public_tokens import leftovers, scrub
from _synthetic_html import DESCRIPTION_CASES, SYNTHETIC_HTML

CACHE = AUDIT_ROOT / "data" / "cache" / "http"
OUT = LARGE / "html-samples"
SMALL = GOLDEN / "html-samples-small"
N_PDP_PER_COMBO = 20        # per (flash_sale, personalize, metafields_found) combination
N_JS = 12
N_PRODUCTS_JSON = 80        # products taken from the cached /products.json pages for normalize_product


def cached(path: str) -> str | None:
    key = hashlib.sha1(path.encode("utf-8")).hexdigest()
    p = CACHE / key[:2] / f"{key}.gz"
    return gzip.decompress(p.read_bytes()).decode("utf-8") if p.exists() else None


def order_key(name: str) -> str:
    return hashlib.sha1(name.encode("utf-8")).hexdigest()


def write_sample(base: Path, kind: str, name: str, body: str, ext: str) -> None:
    write_text(base / kind / f"{name}.{ext}", body)


def main() -> None:
    from audit import data
    from audit.fetch.parse import (constructor_handle, normalize_product, normalize_product_js, parse_collection_bubbles,
                                   parse_collection_grid_config, parse_description, parse_pdp_html)

    conn = open_copy()
    if OUT.exists():
        shutil.rmtree(OUT)
    if SMALL.exists():
        shutil.rmtree(SMALL)
    parsed: dict[str, dict] = {}
    bodies: dict[str, tuple[str, str, str]] = {}   # key -> (kind, name, ext) ; body kept in files
    chosen: dict[str, list[tuple[str, str, str]]] = {}

    def keep(kind: str, name: str, body: str, ext: str, out: dict) -> None:
        write_sample(OUT, kind, name, body, ext)
        parsed[f"{kind}/{name}"] = out
        chosen.setdefault(kind, []).append((name, ext, len(body.encode("utf-8"))))

    # ---- home
    home = cached("/")
    if home is not None:
        keep("home", "home", home, "html", {"site_link_handles": sorted(data.site_link_handles(home))})

    # ---- collection pages
    for r in conn.execute("SELECT handle FROM collections ORDER BY handle"):
        h = r["handle"]
        body = cached(f"/collections/{h}")
        if body is not None:
            keep("collection", h, body, "html", {
                "grid_config": parse_collection_grid_config(body),
                "bubbles": [list(b) for b in parse_collection_bubbles(body, h)],
                "bubbles_without_own_handle_filter": [list(b) for b in parse_collection_bubbles(body)],
                "site_link_handles": sorted(data.site_link_handles(body)),
            })

    # ---- PDPs, balanced over (flash_sale, personalize)
    pdp: dict[tuple, list[tuple[str, str, dict]]] = {}
    for r in conn.execute("SELECT handle FROM products ORDER BY handle"):
        body = cached(f"/products/{r['handle']}")
        if body is None:
            continue
        out = parse_pdp_html(body)
        pdp.setdefault((out["flash_sale"], out["personalize"], out["metafields_found"]), []).append((r["handle"], body, out))
    for combo in sorted(pdp, key=str):
        for h, body, out in sorted(pdp[combo], key=lambda t: order_key(t[0]))[:N_PDP_PER_COMBO]:
            keep("pdp", h, body, "html", out)

    # ---- /products/<h>.js
    js_rows = []
    for r in conn.execute("SELECT handle FROM products ORDER BY handle"):
        body = cached(f"/products/{r['handle']}.js")
        if body is not None:
            js_rows.append((r["handle"], body))
    for h, body in sorted(js_rows, key=lambda t: order_key(t[0]))[:N_JS]:
        rec = normalize_product_js(json.loads(body))
        keep("js", h, body, "json", {"normalized": rec, "python_types": python_types(rec)})

    # ---- /products.json pages: normalize_product over a hash-ordered sample
    pool = []
    for page in range(1, 60):
        body = cached(f"/products.json?limit=250&page={page}")
        if body is None:
            continue
        pool.extend(json.loads(body)["products"])
    pool.sort(key=lambda p: order_key(p["handle"]))
    picked = sorted(pool[:N_PRODUCTS_JSON], key=lambda p: p["handle"])
    for p in picked:
        rec = normalize_product(p)
        write_text(OUT / "products-json" / f"{p['handle']}.json", json.dumps(p, sort_keys=True, ensure_ascii=False))
        parsed[f"products-json/{p['handle']}"] = {"normalized": rec, "python_types": python_types(rec)}
        chosen.setdefault("products-json", []).append((p["handle"], "json", 0))

    # ---- hand-written pages for what the cache does not hold (Flash Sale badge, bubbles, no grid, bad JSON ...)
    for name, (kind, body) in SYNTHETIC_HTML.items():
        if kind == "pdp":
            out = parse_pdp_html(body)
        else:
            out = {"grid_config": parse_collection_grid_config(body), "bubbles": [list(b) for b in parse_collection_bubbles(body, "own-handle")],
                   "bubbles_without_own_handle_filter": [list(b) for b in parse_collection_bubbles(body)],
                   "site_link_handles": sorted(data.site_link_handles(body))}
        write_text(OUT / "synthetic" / f"{name}.html", body)
        parsed[f"synthetic/{name}"] = {"kind": kind, **out}
    parsed["_description_cases"] = [{"html": h, "parsed": parse_description(h)} for h in DESCRIPTION_CASES]

    # ---- small pure cases
    parsed["_constructor_handle_cases"] = [
        {"item": it, "handle": constructor_handle(it)} for it in (
            {"data": {"url": "/products/foo-bar"}}, {"data": {"url": "https://www.lovepop.com/products/foo-bar?variant=1"}},
            {"data": {"url": "/products/foo#x"}}, {"data": {"url": "/collections/x"}}, {"data": {}}, {}, {"data": None},
            {"data": {"url": "/products/"}})]
    write_json(OUT / "parsed.json", parsed)

    # ---- parse_description over the whole DB vs the stored columns
    mismatches, total = [], 0
    for r in conn.execute("SELECT handle, description_html, description_text, cover_text, inside_text FROM products ORDER BY handle"):
        total += 1
        got = parse_description(r["description_html"])
        want = {"description_text": r["description_text"], "cover_text": r["cover_text"], "inside_text": r["inside_text"]}
        if got != want:
            mismatches.append({"handle": r["handle"], "got": got, "stored": want})
    pdp_bad, pdp_checked = [], 0
    for r in conn.execute("SELECT handle, flash_sale, personalize, metafields FROM products WHERE html_fetched_at IS NOT NULL AND html_error IS NULL ORDER BY handle"):
        body = cached(f"/products/{r['handle']}")
        if body is None:
            continue
        pdp_checked += 1
        out = parse_pdp_html(body)
        stored = {"flash_sale": r["flash_sale"], "personalize": r["personalize"]}
        got = {"flash_sale": int(out["flash_sale"]), "personalize": None if out["personalize"] is None else int(out["personalize"])}
        meta_equal = json.loads(r["metafields"] or "{}") == out["metafields"]
        if stored != got or not meta_equal:
            pdp_bad.append({"handle": r["handle"], "stored": stored, "got": got, "metafields_equal": meta_equal})
    write_json(OUT / "description-parse-check.json", {
        "products": total, "mismatches": len(mismatches), "examples": mismatches[:10],
        "pdp_html_vs_stored_columns": {"checked_cached_pdps": pdp_checked, "mismatches": len(pdp_bad), "examples": pdp_bad[:10]}})
    print(f"parse_pdp_html vs stored flash_sale/personalize/metafields: {len(pdp_bad)} mismatching of {pdp_checked} cached PDPs")

    # ---- committed subset: smallest sample of each interesting class
    small_parsed: dict[str, dict] = {}

    def reparse(kind: str, name: str, body: str) -> dict:
        """What the Python parsers return for the committed (scrubbed) body."""
        if kind == "pdp":
            return parse_pdp_html(body)
        if kind == "collection" or (kind == "synthetic" and parsed[f"synthetic/{name}"]["kind"] == "collection"):
            own = name if kind == "collection" else "own-handle"
            out = {"grid_config": parse_collection_grid_config(body), "bubbles": [list(b) for b in parse_collection_bubbles(body, own)],
                   "bubbles_without_own_handle_filter": [list(b) for b in parse_collection_bubbles(body)],
                   "site_link_handles": sorted(data.site_link_handles(body))}
            return {"kind": "collection", **out} if kind == "synthetic" else out
        if kind == "synthetic":
            return {"kind": "pdp", **parse_pdp_html(body)}
        rec = normalize_product_js(json.loads(body)) if kind == "js" else normalize_product(json.loads(body))
        return {"normalized": rec, "python_types": python_types(rec)}

    def commit(kind: str, name: str, ext: str) -> None:
        body = scrub((OUT / kind / f"{name}.{ext}").read_text(encoding="utf-8"))
        if leftovers(body):
            raise SystemExit(f"public token left in committed {kind}/{name}: {leftovers(body)[:3]}")
        write_text(SMALL / kind / f"{name}.{ext}", body)
        small_parsed[f"{kind}/{name}"] = reparse(kind, name, body)

    def smallest(kind: str, pred, n: int = 1):
        rows = [(size, name, ext) for name, ext, size in chosen.get(kind, []) if pred(parsed[f"{kind}/{name}"])]
        return sorted(rows)[:n]

    for kind, pred, n in (
        ("pdp", lambda o: o["flash_sale"] and o["personalize"], 1), ("pdp", lambda o: o["flash_sale"] and not o["personalize"], 1),
        ("pdp", lambda o: not o["flash_sale"] and o["personalize"], 1), ("pdp", lambda o: not o["flash_sale"] and not o["personalize"], 1),
        ("collection", lambda o: bool(o["bubbles"]), 1),
        ("collection", lambda o: not o["bubbles"] and o["grid_config"]["constructor_id"] is not None, 1),
        ("collection", lambda o: o["grid_config"]["constructor_id"] is None, 1),
        ("js", lambda o: True, 2)):
        for _size, name, ext in smallest(kind, pred, n):
            if f"{kind}/{name}" not in small_parsed:
                commit(kind, name, ext)
    for name, ext, _ in chosen.get("products-json", [])[:20]:
        commit("products-json", name, ext)
    for name in SYNTHETIC_HTML:
        commit("synthetic", name, "html")
    small_parsed["_constructor_handle_cases"] = parsed["_constructor_handle_cases"]
    small_parsed["_description_cases"] = parsed["_description_cases"]
    write_json(SMALL / "parsed.json", small_parsed)

    counts = {k: len(v) for k, v in chosen.items()}
    pdp_combos = {str(k): len(v) for k, v in pdp.items()}
    print("samples:", counts, "| PDP combos (flash, personalize, metafields_found):", pdp_combos)
    print(f"parse_description vs stored columns: {total - len(mismatches)}/{total} match")
    print(f"committed subset: {len(small_parsed)} entries in html-samples-small/parsed.json")


if __name__ == "__main__":
    main()
