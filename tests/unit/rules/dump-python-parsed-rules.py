"""Dump every rule/config YAML as the Python tool loads it (ruamel safe, pure), tagging non-str-keyed dicts."""
import json, sys
from pathlib import Path
from ruamel.yaml import YAML

def tag(v):
    if isinstance(v, dict):
        if all(isinstance(k, str) for k in v):
            return {k: tag(x) for k, x in v.items()}
        return {"$dict": [[k, tag(x)] for k, x in v.items()]}
    if isinstance(v, list):
        return [tag(x) for x in v]
    if isinstance(v, float):
        return {"$float": repr(v)}
    return v

root = Path(sys.argv[1])
out = {}
for rel in sorted([*(f"rules/{p.name}" for p in (root / "data/rules").glob("*.yaml")), *(f"config/{p.name}" for p in (root / "config").glob("*.yaml"))]):
    src = root / ("data/" + rel if rel.startswith("rules/") else rel)
    with open(src, encoding="utf-8") as f:
        out[rel] = tag(YAML(typ="safe", pure=True).load(f))
print(json.dumps(out, ensure_ascii=False, indent=1))
