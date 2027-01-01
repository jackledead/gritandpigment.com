#!/usr/bin/env python3
"""tools/bake_potato_assets.py
Bakes Potato PC / retro-quantized copies of every Radiopunk Tactics image:
  - Source: games/radiopunk-tactics/assets/
  - Output: games/radiopunk-tactics/assets_potato/
  - Nearest-neighbor downscale (max 64px longest edge, ZERO blur)
  - 32-color indexed PNG palette ("Jackle-32": index 0 transparent + 31 curated Grit & Pigment / Radiopunk colors)
  - Keeps car_1_masks.png unquantized (pure RGB channel mask) and preserves exact folder/file paths for MP parity.
"""
import argparse
import shutil
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    raise SystemExit("Pillow is required. Install with: pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "games" / "radiopunk-tactics" / "assets"
DST_DIR = ROOT / "games" / "radiopunk-tactics" / "assets_potato"
EXTS = {".png", ".webp", ".jpg", ".jpeg"}

# Index 0 is reserved for alpha transparency (cutouts).
# Indices 1..31 are 31 curated retro tones themed to Grit & Pigment / Radiopunk: Descent.
# Total palette size: exact 32 entries (5-bit indexed PNG).
JACKLE_31_HEX = [
    # Ink, concrete, ochre, paper (9)
    "#080807", "#1a1b17", "#262722", "#3b372e", "#5c584c",
    "#8a8675", "#c5b66e", "#dfd07d", "#f2ede2",
    # Clot, blood, rust, copper, sodium, acid (9)
    "#2b1210", "#591a16", "#94221b", "#d82d22", "#6e391f",
    "#a85525", "#d98431", "#e8b84a", "#d9ff3b",
    # Permafrost, steel, deep teal, cyan (7)
    "#0e1b24", "#1e3d52", "#366882", "#6d9bb0", "#a9cbd6",
    "#0f3d3b", "#21cbc2",
    # Marsh, moss, bio-green, tar violet (6)
    "#1b2919", "#334d29", "#577a38", "#52ff96", "#3b1c42",
    "#7c429e",
]

assert len(JACKLE_31_HEX) == 31


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def nearest_idx_map() -> list[tuple[int, int, int]]:
    return [hex_to_rgb(h) for h in JACKLE_31_HEX]


def quantize_to_jackle32(im: Image.Image, palette_rgb: list[tuple[int, int, int]], alpha_thresh: int = 112) -> Image.Image:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    src_px = rgba.load()

    out = Image.new("P", (w, h), 0)
    flat_pal = [0, 0, 0]
    for r, g, b in palette_rgb:
        flat_pal.extend([r, g, b])
    out.putpalette(flat_pal + [0, 0, 0] * (256 - 32))
    dst_px = out.load()

    has_trans = False
    memo: dict[tuple[int, int, int], int] = {}

    for y in range(h):
        for x in range(w):
            r, g, b, a = src_px[x, y]
            if a < alpha_thresh:
                dst_px[x, y] = 0
                has_trans = True
                continue
            key = (r >> 2, g >> 2, b >> 2)
            idx = memo.get(key)
            if idx is None:
                best_i = 1
                best_d = 10**9
                for pi, (pr, pg, pb) in enumerate(palette_rgb, start=1):
                    dr = r - pr
                    dg = g - pg
                    db = b - pb
                    d = (dr * dr * 3) + (dg * dg * 4) + (db * db * 2)
                    if d < best_d:
                        best_d = d
                        best_i = pi
                idx = best_i
                memo[key] = idx
            dst_px[x, y] = idx

    if has_trans:
        out.info["transparency"] = 0
    return out


def bake_file(src: Path, dst: Path, max_px: int, palette_rgb: list[tuple[int, int, int]]) -> tuple[int, int]:
    dst.parent.mkdir(parents=True, exist_ok=True)
    raw_bytes = src.stat().st_size

    if src.name.lower() == "car_1_masks.png":
        with Image.open(src) as im:
            im = im.convert("RGBA")
            if max(im.size) > max_px:
                scale = max_px / max(im.size)
                im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.Resampling.NEAREST)
            im.save(dst, "PNG", optimize=True)
        return raw_bytes, dst.stat().st_size

    is_texture = "textures" in [p.lower() for p in src.relative_to(SRC_DIR).parts]
    target_cap = min(max_px, 64) if is_texture else max_px

    with Image.open(src) as im:
        im = im.convert("RGBA")
        w, h = im.size
        if is_texture:
            im = im.resize((target_cap, target_cap), Image.Resampling.NEAREST)
        elif max(w, h) > target_cap:
            scale = target_cap / max(w, h)
            nw = max(8, round(w * scale))
            nh = max(8, round(h * scale))
            im = im.resize((nw, nh), Image.Resampling.NEAREST)

        q = quantize_to_jackle32(im, palette_rgb)
        save_kwargs = {"optimize": True, "compress_level": 9, "bits": 5}
        if "transparency" in q.info:
            save_kwargs["transparency"] = 0
        q.save(dst.with_suffix(".png"), "PNG", **save_kwargs)

    return raw_bytes, dst.with_suffix(".png").stat().st_size


def main() -> int:
    ap = argparse.ArgumentParser(description="Bake 64px max, 32-color Jackle-32 Potato assets.")
    ap.add_argument("--max-px", type=int, default=64, help="Longest dimension cap in pixels (default: 64)")
    ap.add_argument("--clean", action="store_true", help="Delete existing assets_potato/ before baking")
    args = ap.parse_args()

    if not SRC_DIR.exists():
        raise SystemExit(f"Missing source folder: {SRC_DIR}")

    if args.clean and DST_DIR.exists():
        shutil.rmtree(DST_DIR)

    palette_rgb = nearest_idx_map()
    total_raw = 0
    total_out = 0
    count = 0

    for fp in sorted(SRC_DIR.rglob("*")):
        if not fp.is_file() or fp.suffix.lower() not in EXTS:
            continue
        rel = fp.relative_to(SRC_DIR)
        out_fp = DST_DIR / rel
        rb, ob = bake_file(fp, out_fp, max(16, args.max_px), palette_rgb)
        total_raw += rb
        total_out += ob
        count += 1

    pct = (1.0 - (total_out / max(1, total_raw))) * 100.0
    print(f"[done] Baked {count} assets to {DST_DIR.relative_to(ROOT).as_posix()}")
    print(f"       Max edge: {args.max_px}px | Palette: 32 colors (1 transparent + 31 Jackle-31) | Filter: NEAREST")
    print(f"       Raw payload:    {total_raw / 1024:.1f} KB ({total_raw / (1024 * 1024):.2f} MB)")
    print(f"       Potato payload: {total_out / 1024:.1f} KB ({total_out / (1024 * 1024):.2f} MB) -> {pct:.1f}% smaller")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())