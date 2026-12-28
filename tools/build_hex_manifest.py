#!/usr/bin/env python3
"""tools/build_hex_manifest.py — Indexes Jacklecha flat-top hex PNGs into hextiles_db.json.

Optional:
  --webp      Convert PNGs into crisp WebP copies under assets/hextiles_webp/ (requires Pillow).
  --quality   WebP quality when using --webp (default 90; lossless=False keeps borders sharp & tiny).
  --lossless  Use lossless WebP instead (preserves exact pixel ink).
  --scale     Integer nearest-neighbor scale multiplier (default 1 = 96x83).
"""
import argparse, json, urllib.parse
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    Image = None

ROOT = Path(__file__).resolve().parent.parent
HEX_SRC = ROOT / "games" / "radiopunk-tactics" / "assets" / "hextiles"
HEX_WEBP = ROOT / "games" / "radiopunk-tactics" / "assets" / "hextiles_webp"
OUT_JSON = ROOT / "games" / "radiopunk-tactics" / "data" / "hextiles_db.json"
EXTS = {".png", ".webp"}


def classify_hex(rel_parts: list[str]) -> str:
    joined = "/".join(p.lower() for p in rel_parts[:-1])
    if "blank" in joined:
        return "blank"
    if "text boxes" in joined or "blurry terrain" in joined or "eagles" in joined:
        return "misc"
    if "boats" in joined:
        return "boat"
    if "fire" in joined:
        return "fire"
    if "wooden walls" in joined:
        return "wood_wall"
    if "dirt roads" in joined:
        return "dirt_road"
    if "roads" in joined:
        return "road"
    if "rivers" in joined:
        return "river"
    if "markers" in joined:
        return "marker"
    if "terrain overlays" in joined:
        return "overlay_terrain"
    if "texture overlays" in joined:
        return "overlay_texture"
    if "skulls" in joined:
        return "skull_pattern"
    if "cracked earth" in joined:
        return "cracked"
    if "craters" in joined:
        return "crater"
    if "fields and crops" in joined:
        return "crops_overlay" if "overlay" in joined else "crops"
    if "flowers" in joined:
        return "flowers_cold" if "cold" in joined else "flowers_warm"
    if "foresty" in joined:
        if "overlay" in joined:
            return "forest_overlay"
        if "snow" in joined:
            return "forest_snow"
        if "warm" in joined or "brown" in joined:
            return "forest_warm"
        return "forest_green"
    if "grassy" in joined:
        if "dark" in joined:
            return "grass_dark"
        if "dry" in joined:
            return "grass_dry"
        return "grass_green"
    if "abstract grids" in joined:
        return "abstract_dark" if "dark" in joined else "abstract_light"
    if "shattered texture" in joined:
        return "shattered"
    if "chevrons" in joined:
        return "chevrons"
    if "rocky" in joined:
        if "overlay" in joined:
            return "rock_overlay"
        if "graybrown" in joined:
            return "rock_graybrown"
        if "gray" in joined:
            return "rock_gray"
        if "blues" in joined:
            return "rock_blue"
        if "yellows" in joined:
            return "rock_yellow"
        if "orange" in joined:
            return "rock_orange"
        if "reds" in joined:
            return "rock_red"
        return "rock_gray"
    if "sandy" in joined:
        if "waves" in joined:
            return "sand_wave"
        if "red" in joined:
            return "sand_red"
        if "greenish" in joined:
            return "sand_olive"
        if "dark" in joined:
            return "sand_dark"
        return "sand_tan"
    if "snow and ice" in joined:
        if "glacier" in joined:
            return "glacier_blue" if "blue" in joined else "glacier_white"
        return "snow"
    if "swampy" in joined:
        if "cold" in joined:
            return "swamp_cold"
        if "colorful" in joined:
            return "swamp_color"
        return "swamp_warm"
    if "water" in joined:
        if "deep" in joined:
            if "green" in joined:
                return "water_deep_green"
            if "purple" in joined:
                return "water_deep_purple"
            return "water_deep"
        if "green" in joined:
            return "water_shallow_green"
        return "water_shallow"
    if "settlements" in joined:
        if "dense city" in joined:
            return "dense_city"
        if "city" in joined:
            return "city"
        if "dock" in joined:
            return "dock"
        if "cold rural" in joined:
            return "rural_cold"
        if "warm rural" in joined:
            return "rural_warm"
        if "rural overlay" in joined:
            return "rural_overlay"
        if "suburbs" in joined:
            if "overlay" in joined:
                return "suburb_overlay"
            return "suburb_gray" if "gray" in joined else "suburb_warm"
        if "abstract dwellings" in joined:
            return "dwell_overlay" if "overlay" in joined else "dwell"
        if "fantasy pixel" in joined:
            return "fantasy_city"
        if "modern" in joined:
            return "modern_city"
    return "misc"


def to_web_path(fp: Path) -> str:
    rel = fp.relative_to(ROOT).as_posix()
    return "/" + "/".join(urllib.parse.quote(seg) for seg in rel.split("/"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--webp", action="store_true", help="Write optimized WebP copies under assets/hextiles_webp/")
    ap.add_argument("--lossless", action="store_true", help="Lossless WebP (best for hard black ink borders)")
    ap.add_argument("--quality", type=int, default=90)
    ap.add_argument("--scale", type=int, default=1, help="Nearest-neighbor scale factor (1 = 96x83)")
    args = ap.parse_args()

    if not HEX_SRC.exists():
        raise SystemExit(f"Missing folder: {HEX_SRC}")

    if args.webp and Image is None:
        raise SystemExit("Pillow is required for --webp (pip install pillow)")

    cats: dict[str, list[str]] = {}
    total = 0
    bad_size = []

    for fp in sorted(HEX_SRC.rglob("*")):
        if not fp.is_file() or fp.suffix.lower() not in EXTS:
            continue
        rel_parts = list(fp.relative_to(HEX_SRC).parts)
        cat = classify_hex(rel_parts)
        out_fp = fp

        if args.webp:
            dest = (HEX_WEBP / fp.relative_to(HEX_SRC)).with_suffix(".webp")
            dest.parent.mkdir(parents=True, exist_ok=True)
            with Image.open(fp) as im:
                im = im.convert("RGBA")
                if im.size != (96, 83):
                    bad_size.append((fp.name, im.size))
                if args.scale > 1:
                    im = im.resize((im.width * args.scale, im.height * args.scale), Image.NEAREST)
                im.save(dest, "WEBP", lossless=args.lossless, quality=args.quality, method=4)
            out_fp = dest
        elif Image is not None:
            with Image.open(fp) as im:
                if im.size != (96, 83):
                    bad_size.append((fp.name, im.size))

        cats.setdefault(cat, []).append(to_web_path(out_fp))
        total += 1

    payload = {
        "tile_w": 96 * max(1, args.scale),
        "tile_h": 83 * max(1, args.scale),
        "orientation": "flat-top",
        "format": "webp" if args.webp else "png",
        "total": total,
        "categories": dict(sorted(cats.items())),
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"[wrote] {OUT_JSON.relative_to(ROOT)} ({total} hex tiles across {len(cats)} categories)")
    if bad_size:
        print(f"[note] {len(bad_size)} tile(s) differed from 96x83, e.g. {bad_size[:5]}")
    for k, v in sorted(cats.items()):
        print(f"  {k:22s} {len(v):3d}")


if __name__ == "__main__":
    main()