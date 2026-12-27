#!/usr/bin/env python3
"""tools/apply_ai_manifest.py — Merges data/ai_media_manifest.json into sorted_media.json & hub/manifest.json."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AI_PATH = ROOT / "data" / "ai_media_manifest.json"
SORTED_PATH = ROOT / "data" / "sorted_media.json"
HUB_PATH = ROOT / "hub" / "manifest.json"

def main():
    if not AI_PATH.exists():
        raise SystemExit("Missing data/ai_media_manifest.json")
    ai_map = json.loads(AI_PATH.read_text(encoding="utf-8"))

    if SORTED_PATH.exists():
        sorted_items = json.loads(SORTED_PATH.read_text(encoding="utf-8"))
        hits = 0
        for it in sorted_items:
            rec = ai_map.get(it.get("image", ""))
            if not rec:
                continue
            ai = rec.get("ai", {})
            if ai.get("title"): it["title"] = ai["title"]
            if ai.get("caption"): it["body"] = ai["caption"]
            if ai.get("kind"): it["kind"] = ai["kind"]
            if ai.get("bucket"): it["bucket"] = ai["bucket"]
            if ai.get("tags"): it["tags"] = ai["tags"]
            if ai.get("lore_year") is not None: it["lore_year"] = ai["lore_year"]
            if ai.get("lore_era"): it["lore_era"] = ai["lore_era"]
            if ai.get("nsfw_guess"): it["nsfw"] = True
            hits += 1
        SORTED_PATH.write_text(json.dumps(sorted_items, indent=2), encoding="utf-8")
        print(f"[merged] {hits} entries updated in data/sorted_media.json")

    if HUB_PATH.exists():
        hub = json.loads(HUB_PATH.read_text(encoding="utf-8"))
        pics = hub.get("art_pics", [])
        hits = 0
        for p in pics:
            rec = ai_map.get(p.get("path", ""))
            if not rec:
                continue
            ai = rec.get("ai", {})
            if ai.get("title"): p["name"] = ai["title"]
            if ai.get("caption"): p["note"] = ai["caption"]
            if ai.get("tags"): p["tags"] = ai["tags"]
            if ai.get("lore_year") is not None: p["lore_year"] = ai["lore_year"]
            if ai.get("lore_era"): p["lore_era"] = ai["lore_era"]
            if ai.get("nsfw_guess"): p["nsfw"] = True
            hits += 1
        HUB_PATH.write_text(json.dumps(hub, indent=2), encoding="utf-8")
        print(f"[merged] {hits} entries updated in hub/manifest.json")

if __name__ == "__main__":
    main()