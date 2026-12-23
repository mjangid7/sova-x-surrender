#!/usr/bin/env python3
"""Validate the relationships feed content database in src/content/feed: JSON
parses, schema conformance (subset implemented without external deps; uses
jsonschema if installed), unique ids, related_ids resolve, safety-flag
helpline rule, manifest and coach-cache in step with the items, counts.

Run before committing any content change: pnpm --filter @sova/shared check:feed
The zod schemas in src/content/feed.ts mirror schema.json and are enforced by
test/feed.test.ts; this script is the editorial-side check."""
import json, sys, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "src" / "content" / "feed"

def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

def main():
    errors = []
    schema = load(CONTENT / "schema.json")
    items = []
    for p in sorted((CONTENT / "items").glob("*.json")):
        try:
            data = load(p)
        except Exception as e:
            errors.append(f"{p.name}: JSON parse failed: {e}")
            continue
        if not isinstance(data, list):
            errors.append(f"{p.name}: top level is not an array")
            continue
        for it in data:
            it["_file"] = p.name
        items.extend(data)

    try:
        import jsonschema
        v = jsonschema.Draft202012Validator(schema)
        for it in items:
            clean = {k: val for k, val in it.items() if not k.startswith("_")}
            for err in v.iter_errors(clean):
                errors.append(f"{it.get('id','?')} ({it['_file']}): {err.message} at {list(err.path)}")
        schema_mode = "jsonschema Draft2020-12"
    except ImportError:
        schema_mode = "builtin subset checks (jsonschema not installed)"
        required = schema["required"]
        types = set(schema["properties"]["type"]["enum"])
        themes = set(schema["properties"]["themes"]["items"]["enum"])
        for it in items:
            for k in required:
                if k not in it:
                    errors.append(f"{it.get('id','?')}: missing {k}")
            if it.get("type") not in types:
                errors.append(f"{it.get('id','?')}: bad type {it.get('type')}")
            for t in it.get("themes", []):
                if t not in themes:
                    errors.append(f"{it.get('id','?')}: bad theme {t}")

    ids = [it["id"] for it in items]
    dupes = [i for i, c in collections.Counter(ids).items() if c > 1]
    if dupes:
        errors.append(f"duplicate ids: {dupes}")
    idset = set(ids)
    for it in items:
        for r in it.get("related_ids", []):
            if r not in idset:
                errors.append(f"{it['id']}: related_id {r} does not resolve")
            if r == it["id"]:
                errors.append(f"{it['id']}: related_id self-reference")
        flags = set(it.get("safety_flags", []))
        if flags & {"crisis", "self_harm", "abuse", "violence"}:
            if "14416" not in it["body"]:
                errors.append(f"{it['id']}: safety-flagged but body lacks helpline 14416")
        if it.get("slug") != it.get("id"):
            errors.append(f"{it['id']}: slug != id")

    derived = {}
    for name in ["index.json", "coach-cache.json"]:
        try:
            derived[name] = load(CONTENT / name)
        except Exception as e:
            errors.append(f"{name}: {e}")

    # index.json and coach-cache.json are derived from the items; they must not drift.
    manifest = derived.get("index.json")
    if isinstance(manifest, dict):
        if manifest.get("total_items") != len(items):
            errors.append(
                f"index.json: total_items {manifest.get('total_items')} != {len(items)} items"
            )
        manifest_ids = {entry.get("id") for entry in manifest.get("items", [])}
        if manifest_ids != idset:
            errors.append("index.json: item directory ids do not match the items")
    cache = derived.get("coach-cache.json")
    if isinstance(cache, dict):
        if set(cache) != idset:
            errors.append("coach-cache.json: entry ids do not match the items")
        by_id = {it["id"]: it for it in items}
        for item_id, entry in cache.items():
            item = by_id.get(item_id)
            if item is None:
                continue
            for field, value in item.get("coach_cache", {}).items():
                if entry.get(field) != value:
                    errors.append(f"coach-cache.json: {item_id} {field} differs from the item")

    by_type = collections.Counter(it["type"] for it in items)
    by_theme = collections.Counter(it["themes"][0] for it in items)
    print(f"items: {len(items)}  schema mode: {schema_mode}")
    print("by type:", dict(sorted(by_type.items())))
    print("by primary theme:", dict(sorted(by_theme.items())))
    if errors:
        print(f"\n{len(errors)} ERROR(S):")
        for e in errors[:50]:
            print(" -", e)
        sys.exit(1)
    print("VALIDATION PASSED")

if __name__ == "__main__":
    main()
