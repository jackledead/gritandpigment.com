#!/usr/bin/env python3
"""Exports web-sized copies from _project_root -> assets/ and rewrites hub/manifest.json."""
import json
from pathlib import Path
from PIL import Image, ImageOps

SRC_DIR = Path("JackledeadHub_Source")
OUT_ROOT = Path("assets")
OUT_MANIFEST = Path("hub/manifest.json")
MAX_ART_PX = 1200      # Cap paintings/renders for fast load + keep originals off GitHub
MAX_SPRITE_PX = 320    # Keep slot machine sprites crisp & tiny
JPG_QUALITY = 82

def export_image(src: Path, dst: Path, is_sprite: bool) -> str:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        limit = MAX_SPRITE_PX if is_sprite else MAX_ART_PX
        if max(im.size) > limit:
            im.thumbnail((limit, limit), Image.Resampling.NEAREST if is_sprite else Image.Resampling.LANCZOS)
        if is_sprite:
            out_path = dst.with_suffix(".png")
            im.save(out_path, optimize=True)
        else:
            out_path = dst.with_suffix(".webp")
            im.convert("RGBA" if "A" in im.getbands() else "RGB").save(out_path, "WEBP", quality=JPG_QUALITY, method=4)
    return "../" + out_path.as_posix()

def rewrite_list(items: list[dict], is_sprite: bool) -> list[dict]:
    out = []
    for entry in items:
        src = SRC_DIR / entry["path"]
        if not src.exists():
            print(f"[skip missing] {src}")
            continue
        rel = Path(entry["path"]).relative_to("_project_root")
        new_path = export_image(src, OUT_ROOT / rel, is_sprite=is_sprite)
        out.append({"path": new_path, "name": entry["name"]})
    return out

def main():
    OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((SRC_DIR / "manifest.json").read_text(encoding="utf-8"))
    new_manifest = {
        "art_pics": rewrite_list(manifest.get("art_pics", []), is_sprite=False),
        "ads": rewrite_list(manifest.get("ads", []), is_sprite=False),
        "poems": manifest.get("poems", []),
        "slot_machine": {},
    }
    for game, cats in manifest.get("slot_machine", {}).items():
        new_manifest["slot_machine"][game] = {
            cat: rewrite_list(entries, is_sprite=True) for cat, entries in cats.items()
        }
    OUT_MANIFEST.write_text(json.dumps(new_manifest, indent=2), encoding="utf-8")
    print(f"Done! Wrote {OUT_MANIFEST}")

if __name__ == "__main__":
    main()