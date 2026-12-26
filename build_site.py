#!/usr/bin/env python3
"""
Grit & Pigment LLC — Y2K Collage Builder, 24-Bucket Auto-Sorter + Watermarker,
Pocket-Dimension Buttons, Omni Morpher / Pastel Triangles / Synth Lab,
Python Shenanigans AST Distributor, Direct Itch Links & _drafts/ Publish Gate.
"""
import ast
import json
import re
import shutil
from datetime import datetime
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent if SCRIPT_DIR.name.lower() == "tools" else SCRIPT_DIR
BACKUP_DIR = REPO_ROOT / "tools" / "_backups"
DRAFT_MARKER = ".gp_draft_managed"
LORE_MARKER = ".gp_lore_managed"

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

DROP_BUCKETS = [
    "unsorted", "gifs", "the_apathy", "radiopunk_descent", "sand_sword",
    "ouroboros_box_lite", "meat_pond", "meat_pixels", "pickxel_mecha",
    "champion_survivor", "synthartia", "mandalsand", "lipid_texturer",
    "stonewall_pdf", "wheelrot", "armor_and_artillery", "piston_lung",
    "odium", "void_hunter", "mage_piercer", "jacklespace", "mechadoma",
    "decibelle_diaries", "hex_tilesets", "timeline", "blog", "hub",
]

FOLDER_TO_BUCKET = {
    "the_apathy": "the-apathy", "the-apathy": "the-apathy", "apathy": "the-apathy",
    "radiopunk_descent": "radiopunk-descent", "radiopunk-descent": "radiopunk-descent", "radiopunk": "radiopunk-descent", "rpd": "radiopunk-descent",
    "sand_sword": "sand-sword", "sand-sword": "sand-sword", "sandswordmp": "sand-sword", "sandsword": "sand-sword",
    "ouroboros_box_lite": "ouroboros-lite", "ouroboros-lite": "ouroboros-lite", "microlite": "ouroboros-lite", "ouroborosboxlite": "ouroboros-lite",
    "meat_pond": "meat-pond", "meat-pond": "meat-pond", "meatpond": "meat-pond",
    "meat_pixels": "meat-pixels", "meat-pixels": "meat-pixels", "meatpixels": "meat-pixels",
    "pickxel_mecha": "pickxel-mecha", "pickxel-mecha": "pickxel-mecha", "pickxel": "pickxel-mecha",
    "champion_survivor": "champion-survivor", "champion-survivor": "champion-survivor",
    "synthartia": "synthartia", "mandalsand": "mandalsand",
    "lipid_texturer": "lipid-texturer", "lipid-texturer": "lipid-texturer",
    "stonewall_pdf": "stonewall-pdf", "stonewall-pdf": "stonewall-pdf",
    "wheelrot": "wheelrot", "armor_and_artillery": "armor-and-artillery", "armor-and-artillery": "armor-and-artillery",
    "piston_lung": "piston-lung", "piston-lung": "piston-lung",
    "odium": "odium", "void_hunter": "void-hunter", "void-hunter": "void-hunter",
    "mage_piercer": "mage-piercer", "mage-piercer": "mage-piercer",
    "jacklespace": "jacklespace", "mechadoma": "mechadoma",
    "decibelle_diaries": "decibelle-diaries", "decibelle-diaries": "decibelle-diaries",
    "hex_tilesets": "hex-tilesets", "hex-tilesets": "hex-tilesets",
    "timeline": "timeline", "blog": "blog", "hub": "hub", "art_sfw": "hub", "art": "hub",
}

BUCKET_TO_DROP = {
    "the-apathy": "the_apathy",
    "radiopunk-descent": "radiopunk_descent",
    "sand-sword": "sand_sword",
    "ouroboros-lite": "ouroboros_box_lite",
    "meat-pond": "meat_pond",
    "meat-pixels": "meat_pixels",
    "pickxel-mecha": "pickxel_mecha",
    "champion-survivor": "champion_survivor",
    "lipid-texturer": "lipid_texturer",
    "stonewall-pdf": "stonewall_pdf",
    "armor-and-artillery": "armor_and_artillery",
    "piston-lung": "piston_lung",
    "void-hunter": "void_hunter",
    "mage-piercer": "mage_piercer",
    "decibelle-diaries": "decibelle_diaries",
    "hex-tilesets": "hex_tilesets",
}

BUCKET_META = {
    "the-apathy":          {"kind": "game", "era": "Epoch III", "url": "/games/the-apathy/",                                      "tex": "moldy"},
    "radiopunk-descent":   {"kind": "game", "era": "Epoch IV",  "url": "/games/radiopunk-descent/",                               "tex": "trim"},
    "sand-sword":          {"kind": "game", "era": "Epoch I",   "url": "/games/sand-sword/",                                      "tex": "snake"},
    "ouroboros-lite":      {"kind": "game", "era": "",          "url": "/games/ouroboros-lite/",                                  "tex": "peel"},
    "meat-pond":           {"kind": "game", "era": "",          "url": "/games/play/meat-pond/",                                  "tex": "moldy"},
    "meat-pixels":         {"kind": "game", "era": "",          "url": "/games/play/meat-pixels/",                                "tex": "muscle"},
    "pickxel-mecha":       {"kind": "game", "era": "",          "url": "/games/play/pickxel-mecha/",                              "tex": "trim"},
    "champion-survivor":   {"kind": "game", "era": "",          "url": "https://jackledead.itch.io/champion-survivor-solo-rpg",   "tex": "gold"},
    "synthartia":          {"kind": "tool", "era": "",          "url": "https://jackledead.itch.io/synthartia",                   "tex": "muscle"},
    "mandalsand":          {"kind": "tool", "era": "",          "url": "https://jackledead.itch.io/mandalsand-sand-and-symmetry", "tex": "dragon"},
    "lipid-texturer":      {"kind": "tool", "era": "",          "url": "/games/",                                                 "tex": "peel"},
    "stonewall-pdf":       {"kind": "tool", "era": "",          "url": "/games/",                                                 "tex": "snow"},
    "wheelrot":            {"kind": "game", "era": "Epoch II",  "url": "/lore/",                                                  "tex": "fir"},
    "armor-and-artillery": {"kind": "game", "era": "Epoch II",  "url": "/games/the-apathy/",                                      "tex": "fir"},
    "piston-lung":         {"kind": "game", "era": "Epoch 0",   "url": "/lore/",                                                  "tex": "shadow"},
    "odium":               {"kind": "game", "era": "",          "url": "/games/odium/",                                           "tex": "snake"},
    "void-hunter":         {"kind": "game", "era": "",          "url": "/games/void-hunter/",                                     "tex": "shadow"},
    "mage-piercer":        {"kind": "game", "era": "",          "url": "/games/",                                                 "tex": "shag"},
    "jacklespace":         {"kind": "game", "era": "",          "url": "/games/",                                                 "tex": "trim"},
    "mechadoma":           {"kind": "game", "era": "",          "url": "/games/",                                                 "tex": "trim"},
    "decibelle-diaries":   {"kind": "game", "era": "",          "url": "/games/",                                                 "tex": "tribal"},
    "hex-tilesets":        {"kind": "tool", "era": "",          "url": "https://jackledead.itch.io/jackleearth-hex-tileset",      "tex": "timber"},
    "timeline":            {"kind": "lore", "era": "",          "url": "/lore/",                                                  "tex": "gold"},
    "blog":                {"kind": "blog", "era": "",          "url": "/feed/",                                                  "tex": "shag"},
    "hub":                 {"kind": "art",  "era": "",          "url": "/hub/",                                                   "tex": "dragon"},
}

GAME_SCREENSHOT_DIRS = [
    (REPO_ROOT / "games" / "pickxel-mecha" / "screenshots", "pickxel-mecha"),
    (REPO_ROOT / "games" / "meat-pond" / "screenshots", "meat-pond"),
    (REPO_ROOT / "games" / "meatpixels" / "screenshots", "meat-pixels"),
    (REPO_ROOT / "games" / "the-apathy" / "screenshots", "the-apathy"),
    (REPO_ROOT / "games" / "radiopunk-descent" / "screenshots", "radiopunk-descent"),
    (REPO_ROOT / "games" / "sand-sword" / "screenshots", "sand-sword"),
    (REPO_ROOT / "games" / "ouroboros-lite" / "screenshots", "ouroboros-lite"),
    (REPO_ROOT / "games" / "odium" / "screenshots", "odium"),
    (REPO_ROOT / "games" / "void-hunter" / "screenshots", "void-hunter"),
]


def write_text(rel_path: str, content: str, overwrite: bool = True, backup: bool = False) -> None:
    target = REPO_ROOT / rel_path
    if target.exists() and not overwrite:
        return
    if target.exists() and backup:
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(target, BACKUP_DIR / f"{target.name}.bak")
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write(content.lstrip("\n"))
    print(f"[wrote]   {rel_path}")


def ensure_gitignore_lines(lines: list[str]) -> None:
    gi = REPO_ROOT / ".gitignore"
    existing = gi.read_text(encoding="utf-8").splitlines() if gi.exists() else []
    added = [ln for ln in lines if ln not in existing]
    if added or not gi.exists():
        with open(gi, "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(existing + added).strip() + "\n")
        print(f"[updated] .gitignore (+{len(added)} rule(s))")


def prepare_trimsheet_url() -> str:
    tile_dir = REPO_ROOT / "assets" / "tileables"
    raw_png = tile_dir / "trimsheet render 1c.png"
    opt_webp = tile_dir / "trimsheet_1c.webp"
    if opt_webp.exists():
        return "/assets/tileables/trimsheet_1c.webp"
    if raw_png.exists():
        try:
            from PIL import Image  # type: ignore
            with Image.open(raw_png) as im:
                im = im.convert("RGBA")
                im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
                im.save(opt_webp, "WEBP", quality=88, method=6)
            return "/assets/tileables/trimsheet_1c.webp"
        except Exception:
            return "/assets/tileables/trimsheet%20render%201c.png"
    return "/assets/tileables/trimsheet%20render%201c.png"


def parse_filename_tags(stem: str, forced_folder: str = "unsorted") -> dict:
    clean = re.sub(r"[^a-z0-9]+", "_", stem.lower()).strip("_")
    squashed = clean.replace("_", "")
    tokens = [t for t in clean.split("_") if t]

    bucket = FOLDER_TO_BUCKET.get(forced_folder, "")
    if bucket == "odium" and ("voidhunter" in squashed or "vh" in tokens):
        bucket = "void-hunter"
    if not bucket:
        substr_checks = [
            (("apathy",), "the-apathy"),
            (("radiopunk", "rpd", "frozensilver"), "radiopunk-descent"),
            (("sandsword", "sundesert"), "sand-sword"),
            (("microlite", "ouroborosboxlite", "lite25d"), "ouroboros-lite"),
            (("meatpond", "duhfishies"), "meat-pond"),
            (("meatpixels",), "meat-pixels"),
            (("pickxel", "screenshotmps", "editmps"), "pickxel-mecha"),
            (("champion",), "champion-survivor"),
            (("synthartia",), "synthartia"),
            (("mandalsand",), "mandalsand"),
            (("lipid", "longorangepeel"), "lipid-texturer"),
            (("stonewall",), "stonewall-pdf"),
            (("wheelrot",), "wheelrot"),
            (("armorandartillery", "artillery"), "armor-and-artillery"),
            (("pistonlung",), "piston-lung"),
            (("voidhunter",), "void-hunter"),
            (("odium",), "odium"),
            (("magepiercer",), "mage-piercer"),
            (("jacklespace",), "jacklespace"),
            (("mechadoma",), "mechadoma"),
            (("decibelle",), "decibelle-diaries"),
            (("tileset", "jacklecha", "jackleearth", "jacklekit"), "hex-tilesets"),
            (("timeline",), "timeline"),
            (("hub", "painting", "sketch", "pastel", "selfie", "dragonofwind", "img"), "hub"),
        ]
        for keys, target_b in substr_checks:
            if any(k in squashed for k in keys):
                bucket = target_b
                break
        if not bucket and "vh" in tokens:
            bucket = "void-hunter"
        if not bucket:
            bucket = "blog"

    posted_at = datetime.now().strftime("%Y-%m-%d")
    clean_tokens = []
    lore_year = None
    for tok in tokens:
        if tok == "custom":
            continue
        m_mon = re.search(r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(\d{2})(\d{4})$", tok)
        if m_mon:
            mo = MONTHS[m_mon.group(1)]
            dy, yr = int(m_mon.group(2)), int(m_mon.group(3))
            if 1 <= dy <= 31 and 1990 <= yr <= 2099:
                posted_at = f"{yr:04d}-{mo:02d}-{dy:02d}"
                prefix = tok[:m_mon.start()]
                if prefix:
                    clean_tokens.append(prefix)
                continue
        if re.fullmatch(r"\d{8}", tok):
            y1, m1, d1 = int(tok[:4]), int(tok[4:6]), int(tok[6:8])
            m2, d2, y2 = int(tok[:2]), int(tok[2:4]), int(tok[4:8])
            if 1990 <= y1 <= 2099 and 1 <= m1 <= 12 and 1 <= d1 <= 31:
                posted_at = f"{y1:04d}-{m1:02d}-{d1:02d}"
                continue
            if 1 <= m2 <= 12 and 1 <= d2 <= 31 and 1990 <= y2 <= 2099:
                posted_at = f"{y2:04d}-{m2:02d}-{d2:02d}"
                continue
        m_lore = re.fullmatch(r"(?:lore|yr|y)(-?\d{3,4})", tok)
        if m_lore:
            lore_year = int(m_lore.group(1))
            continue
        clean_tokens.append(tok)

    meta = BUCKET_META.get(bucket, BUCKET_META["blog"])
    kind = meta["kind"]
    if any(k in clean_tokens for k in ("painting", "sketch", "pastel", "illustration", "art")):
        kind = "art"
    elif "lore" in clean_tokens or lore_year is not None:
        kind = "lore"

    stop = {"the", "a", "an"}
    extra_tags = ["odium"] if (bucket == "void-hunter" and "odium" in clean_tokens) else []
    tags = [bucket] + extra_tags + [t for t in clean_tokens if t not in stop and t != bucket]
    seen = set()
    tags = [t for t in tags if not (t in seen or seen.add(t))]

    title_words = [w.upper() if len(w) <= 2 else w.capitalize() for w in clean_tokens]
    return {
        "bucket": bucket, "kind": kind, "era": meta["era"], "url": meta["url"],
        "tex": meta["tex"], "nsfw": False,
        "posted_at": posted_at, "lore_year": lore_year, "tags": tags,
        "title": " ".join(title_words) if title_words else stem,
        "clean_stem": clean or "media",
    }


def stamp_watermark(im):
    if im.width < 120 or im.height < 60:
        return im
    from PIL import Image, ImageDraw, ImageFont  # type: ignore
    base = im.convert("RGBA")
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    font = ImageFont.load_default()
    text = "jackledead"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = max(4, base.width - tw - 7)
    y = max(4, base.height - th - 6)
    draw.text((x + 1, y + 1), text, font=font, fill=(0, 0, 0, 175))
    draw.text((x, y), text, font=font, fill=(255, 255, 255, 195))
    return Image.alpha_composite(base, overlay)


def convert_to_watermarked_webp(src: Path, dest_webp: Path, max_dim: int = 840, quality: int = 74) -> str:
    dest_webp.parent.mkdir(parents=True, exist_ok=True)
    if dest_webp.exists() and dest_webp.stat().st_mtime >= src.stat().st_mtime:
        return str(dest_webp)
    try:
        from PIL import Image  # type: ignore
        with Image.open(src) as im:
            has_alpha = "A" in im.getbands()
            im = im.convert("RGBA" if has_alpha else "RGB")
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            wm = stamp_watermark(im)
            if not has_alpha:
                wm = wm.convert("RGB")
            wm.save(dest_webp, "WEBP", quality=quality, method=6)
        return str(dest_webp)
    except Exception:
        fallback = dest_webp.with_suffix(src.suffix.lower())
        shutil.copy2(src, fallback)
        return str(fallback)


def watermark_gif(src: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image, ImageSequence  # type: ignore
        with Image.open(src) as im:
            if not getattr(im, "is_animated", False):
                stamp_watermark(im).convert("P", palette=Image.Palette.ADAPTIVE).save(dest, "GIF")
                return
            frames, durations = [], []
            for frame in ImageSequence.Iterator(im):
                durations.append(frame.info.get("duration", 80))
                frames.append(stamp_watermark(frame).convert("P", palette=Image.Palette.ADAPTIVE))
            frames[0].save(dest, save_all=True, append_images=frames[1:], duration=durations, loop=im.info.get("loop", 0), disposal=2)
    except Exception:
        shutil.copy2(src, dest)


def _safe_move_to_drop(src: Path, dest_dir: Path) -> None:
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_raw = dest_dir / src.name
    if dest_raw.exists():
        if src.read_bytes() == dest_raw.read_bytes():
            src.unlink()
            return
        idx = 2
        while True:
            alt = dest_dir / f"{src.stem}_v{idx}{src.suffix}"
            if not alt.exists():
                dest_raw = alt
                break
            idx += 1
    shutil.move(str(src), str(dest_raw))


def migrate_loose_assets_media() -> None:
    """Move any raw .png/.jpg dropped straight into assets/media/<bucket>/ into gitignored media_drop/ so originals stay safe and public gets watermarked .webp."""
    drop_root = REPO_ROOT / "media_drop"
    sorted_root = REPO_ROOT / "assets" / "media"
    moved = 0
    if sorted_root.exists():
        for bdir in sorted(sorted_root.iterdir()):
            if not bdir.is_dir() or bdir.name == "gifs":
                continue
            for src in sorted(bdir.iterdir()):
                if not src.is_file() or src.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
                    continue
                clean_tok = re.sub(r"[^a-z0-9]+", "_", src.stem.lower()).strip("_")
                if bdir.name == "odium" and ("voidhunter" in clean_tok.replace("_", "") or "vh" in clean_tok.split("_")):
                    drop_folder = "void_hunter"
                else:
                    drop_folder = BUCKET_TO_DROP.get(bdir.name, bdir.name.replace("-", "_"))
                _safe_move_to_drop(src, drop_root / drop_folder)
                moved += 1

    loose_sand = REPO_ROOT / "assets" / "games" / "sand_sword_1.png"
    if loose_sand.exists():
        _safe_move_to_drop(loose_sand, drop_root / "sand_sword")
        moved += 1

    if moved:
        print(f"[migrate] Moved {moved} raw PNG/JPG file(s) from assets/ into media_drop/ for watermarked WebP build")


def ingest_media_drops() -> list[dict]:
    drop_root = REPO_ROOT / "media_drop"
    sorted_root = REPO_ROOT / "assets" / "media"

    for b in DROP_BUCKETS:
        (drop_root / b).mkdir(parents=True, exist_ok=True)
        if b not in {"unsorted", "gifs"}:
            out_dir = sorted_root / FOLDER_TO_BUCKET.get(b, b.replace("_", "-"))
            out_dir.mkdir(parents=True, exist_ok=True)
            if not (out_dir / ".gitkeep").exists():
                (out_dir / ".gitkeep").write_text("", encoding="utf-8")

    migrate_loose_assets_media()

    gifs_raw = REPO_ROOT / "assets" / "gifs"
    gifs_raw.mkdir(parents=True, exist_ok=True)
    gifs_stamped = sorted_root / "gifs"
    gifs_stamped.mkdir(parents=True, exist_ok=True)

    entries, seen_ids, seen_urls = [], set(), set()

    def register_entry(info: dict, rel_url: str, item_id: str, source_desc: str) -> None:
        norm_url = rel_url.lower()
        if item_id in seen_ids or norm_url in seen_urls:
            return
        seen_ids.add(item_id)
        seen_urls.add(norm_url)
        entries.append({
            "id": item_id, "title": info["title"], "bucket": info["bucket"], "kind": info["kind"],
            "tags": info["tags"], "lore_year": info["lore_year"], "lore_era": info["era"],
            "posted_at": info["posted_at"], "image": rel_url, "url": info["url"],
            "body": f"{source_desc} ({', '.join(info['tags'][:5])}).",
            "nsfw": False, "pin_style": info["tex"],
        })

    def handle_drop_file(src: Path, folder_name: str) -> None:
        if not src.is_file() or src.name == ".gitkeep":
            return
        ext = src.suffix.lower()
        if folder_name == "gifs" or ext == ".gif":
            if ext in {".gif", ".webp", ".apng"}:
                shutil.copy2(src, gifs_raw / src.name)
            return
        if ext not in {".png", ".jpg", ".jpeg", ".webp"}:
            return
        info = parse_filename_tags(src.stem, forced_folder=folder_name)
        out_webp = sorted_root / info["bucket"] / f"{info['clean_stem']}.webp"
        written_path = Path(convert_to_watermarked_webp(src, out_webp))
        rel_url = "/" + written_path.relative_to(REPO_ROOT).as_posix()
        register_entry(info, rel_url, f"drop-{info['bucket']}-{info['clean_stem']}", f"Sorted from {folder_name}/")

    for child in sorted(drop_root.iterdir()):
        if child.is_file():
            handle_drop_file(child, "unsorted")
        elif child.is_dir():
            for src in sorted(child.rglob("*")):
                if src.is_file():
                    handle_drop_file(src, child.name.lower())

    gif_urls = []
    for gsrc in sorted(gifs_raw.iterdir()):
        if not gsrc.is_file() or gsrc.suffix.lower() not in {".gif", ".webp", ".apng"}:
            continue
        gdest = gifs_stamped / gsrc.name
        if not gdest.exists() or gsrc.stat().st_mtime > gdest.stat().st_mtime:
            if gsrc.suffix.lower() == ".gif":
                watermark_gif(gsrc, gdest)
            else:
                convert_to_watermarked_webp(gsrc, gdest)
        gif_urls.append("/assets/media/gifs/" + gsrc.name.replace(" ", "%20"))
    write_text("data/gifs.json", json.dumps(gif_urls, indent=2) + "\n", overwrite=True)

    # Convert & index screenshots from all games/<slug>/screenshots/ folders
    for sdir, forced_bucket in GAME_SCREENSHOT_DIRS:
        if not sdir.exists():
            continue
        for src in sorted(sdir.iterdir()):
            if not src.is_file() or src.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
                continue
            info = parse_filename_tags(src.stem, forced_folder=forced_bucket)
            meta = BUCKET_META.get(forced_bucket, BUCKET_META["blog"])
            info["bucket"] = forced_bucket
            info["url"] = meta["url"]
            info["kind"] = meta["kind"]
            info["tex"] = meta["tex"]
            out_webp = sorted_root / forced_bucket / f"{info['clean_stem']}.webp"
            written_path = Path(convert_to_watermarked_webp(src, out_webp))
            rel_url = "/" + written_path.relative_to(REPO_ROOT).as_posix()
            register_entry(info, rel_url, f"shot-{forced_bucket}-{info['clean_stem']}", f"Screenshot ({forced_bucket})")

    # Scan assets/games/ (apathy_1..4.webp etc.)
    games_media_dir = REPO_ROOT / "assets" / "games"
    if games_media_dir.exists():
        for src in sorted(games_media_dir.iterdir()):
            if not src.is_file() or src.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
                continue
            if src.suffix.lower() == ".png" and src.stem in {"eddy1a", "Eddy2a", "stylus_moblie_setup+_and_ne_pistol1a"}:
                continue
            info = parse_filename_tags(src.stem, forced_folder="unsorted")
            rel_url = "/assets/games/" + src.name.replace(" ", "%20")
            register_entry(info, rel_url, f"shot-{info['bucket']}-{info['clean_stem']}", "Captured frame")

    # Sweep any existing .webp already sitting inside assets/media/<bucket>/ that wasn't reached via media_drop/
    if sorted_root.exists():
        for bdir in sorted(sorted_root.iterdir()):
            if not bdir.is_dir() or bdir.name == "gifs":
                continue
            bucket = FOLDER_TO_BUCKET.get(bdir.name, bdir.name)
            for src in sorted(bdir.iterdir()):
                if not src.is_file() or src.name == ".gitkeep" or src.suffix.lower() not in {".webp", ".png", ".jpg", ".jpeg"}:
                    continue
                rel_url = "/" + src.relative_to(REPO_ROOT).as_posix()
                info = parse_filename_tags(src.stem, forced_folder=bucket)
                register_entry(info, rel_url, f"media-{info['bucket']}-{info['clean_stem']}", f"Media ({info['bucket']})")

    write_text("data/sorted_media.json", json.dumps(entries, indent=2) + "\n", overwrite=True)

    hub_manifest_path = REPO_ROOT / "hub" / "manifest.json"
    manual_pics = []
    if hub_manifest_path.exists():
        try:
            manual_pics = [p for p in json.loads(hub_manifest_path.read_text(encoding="utf-8")).get("art_pics", []) if not p.get("auto_sorted")]
        except Exception:
            manual_pics = []

    auto_hub = [{"name": e["title"], "path": e["image"], "nsfw": False, "tags": e["tags"], "date": e["posted_at"], "auto_sorted": True} for e in entries if e["bucket"] == "hub" or e["kind"] == "art"]
    write_text("hub/manifest.json", json.dumps({"art_pics": manual_pics + auto_hub}, indent=2) + "\n", overwrite=True)
    print(f"[media]   {len(entries)} sorted item(s) + {len(gif_urls)} watermarked GIF(s) ready")
    return entries


def pick_bucket_thumbs(entries: list[dict]) -> dict[str, str]:
    """Choose the best screenshot/thumbnail per bucket for cards across index & /games/."""
    grouped: dict[str, list[dict]] = {}
    for e in entries:
        if e.get("bucket") and e.get("image"):
            grouped.setdefault(e["bucket"], []).append(e)

    def thumb_rank(item: dict) -> tuple[int, str]:
        p = item["image"].lower()
        score = 0
        if any(w in p for w in ("screenshot", "mps01", "duh_fishies_1", "firstman", "mainmenu", "apathy_1", "odium4_screenshot", "vh_3a", "screnshots")):
            score += 40
        if any(w in p for w in ("splash", "promo", "dragon_of_wind", "long_orange_peel")):
            score += 15
        if any(w in p for w in ("_height", "_normal", "loadingscreen")):
            score -= 30
        return (-score, p)

    out = {}
    for bucket, items in grouped.items():
        items_sorted = sorted(items, key=thumb_rank)
        out[bucket] = items_sorted[0]["image"]
    return out


def ingest_python_shenanigans() -> list[dict]:
    py_drop = REPO_ROOT / "python_drop"
    py_drop.mkdir(parents=True, exist_ok=True)
    readme = py_drop / "README.txt"
    if not readme.exists():
        readme.write_text("Drop any .py scripts you want to publish into python_drop/ and run python build_site.py.\n", encoding="utf-8")

    out_dir = REPO_ROOT / "assets" / "python_shenanigans"
    out_dir.mkdir(parents=True, exist_ok=True)
    items = []

    for src in sorted(py_drop.glob("*.py")):
        code = src.read_text(encoding="utf-8", errors="replace")
        imports, classes, funcs, doc = [], [], [], ""
        try:
            tree = ast.parse(code)
            doc = (ast.get_docstring(tree) or "").strip().splitlines()[0] if ast.get_docstring(tree) else ""
            for node in tree.body:
                if isinstance(node, ast.Import):
                    imports.extend(al.name.split(".")[0] for al in node.names)
                elif isinstance(node, ast.ImportFrom) and node.module:
                    imports.append(node.module.split(".")[0])
                elif isinstance(node, ast.ClassDef):
                    classes.append(node.name)
                elif isinstance(node, ast.FunctionDef):
                    funcs.append(node.name)
        except Exception:
            pass

        shutil.copy2(src, out_dir / src.name)
        clean_imp = sorted(set(imports))
        items.append({
            "file": src.name,
            "download_url": "/assets/python_shenanigans/" + src.name.replace(" ", "%20"),
            "summary": doc or f"Standalone Python tool ({src.stem}).",
            "imports": clean_imp[:10],
            "classes": classes[:8],
            "functions": funcs[:10],
            "web_port": "/playground/#tab-triangles" if "triangle" in src.stem.lower() else ("/playground/#tab-omni" if "omni" in src.stem.lower() else ""),
        })

    write_text("data/python_shenanigans.json", json.dumps(items, indent=2) + "\n", overwrite=True)
    print(f"[python]  {len(items)} public script(s) cataloged from python_drop/")
    return items


def scan_tileables() -> list[str]:
    tile_dir = REPO_ROOT / "assets" / "tileables"
    tile_dir.mkdir(parents=True, exist_ok=True)
    tiles = sorted(
        "/assets/tileables/" + p.name.replace(" ", "%20")
        for p in tile_dir.iterdir()
        if p.is_file() and p.suffix.lower() in {".png", ".webp", ".jpg"} and p.name != "trimsheet render 1c.png"
    )
    if (tile_dir / "trimsheet render 1c.png").exists() and "/assets/tileables/trimsheet_1c.webp" not in tiles:
        tiles.append("/assets/tileables/trimsheet%20render%201c.png")
    write_text("data/tileables.json", json.dumps(tiles, indent=2) + "\n", overwrite=True)
    return tiles


def sync_private_drafts() -> None:
    drafts_dir = REPO_ROOT / "_drafts"
    flags_file = drafts_dir / "draft_flags.json"
    drafts_dir.mkdir(parents=True, exist_ok=True)
    if not (drafts_dir / "TEMPLATE_page.html").exists():
        write_text("_drafts/TEMPLATE_page.html", render_page("DRAFT PAGE", "<h1 class='gp-slam-head'>Unpublished Draft</h1>"), overwrite=False)
    if not flags_file.exists():
        starter = {"_note": "GITIGNORED. Flip public to true and run build_site.py to publish.", "drafts": [{"title": "Secret Draft Example", "slug": "secret-example", "source": "_drafts/games/secret-example", "dest": "games/secret-example", "url": "/games/secret-example/", "blurb": "Local only while public is false.", "tag": "PROTO", "public": False, "show_on_games": True, "show_in_nav": False}]}
        write_text("_drafts/draft_flags.json", json.dumps(starter, indent=2) + "\n", overwrite=False)

    cfg = json.loads(flags_file.read_text(encoding="utf-8"))
    live_entries = []
    for item in cfg.get("drafts", []):
        src = REPO_ROOT / item.get("source", "")
        dest_rel = item.get("dest", "").strip("/\\")
        if not dest_rel:
            continue
        dest = REPO_ROOT / dest_rel
        if item.get("public", False):
            if not src.exists():
                continue
            if dest.exists():
                shutil.rmtree(dest) if dest.is_dir() else dest.unlink()
            if src.is_dir():
                shutil.copytree(src, dest)
                (dest / DRAFT_MARKER).write_text("managed by build_site.py\n", encoding="utf-8")
            else:
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dest)
            live_entries.append({"title": item.get("title", dest_rel), "url": item.get("url", f"/{dest_rel}/"), "tag": item.get("tag", "NEW"), "blurb": item.get("blurb", ""), "show_on_games": bool(item.get("show_on_games", True)), "show_in_nav": bool(item.get("show_in_nav", False))})
        elif dest.is_dir() and (dest / DRAFT_MARKER).exists():
            shutil.rmtree(dest)
    write_text("data/live_drafts.json", json.dumps(live_entries, indent=2) + "\n", overwrite=True)


def esc(s: str) -> str:
    return str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;")


def render_page(title: str, body_html: str, body_class: str = "", extra_scripts: list[str] | None = None, sea_block: str = "", head_script: str = "") -> str:
    scripts = "\n".join(f'  <script src="{s}" defer></script>' for s in (extra_scripts or []))
    cls_attr = f' class="{esc(body_class)}"' if body_class else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(title)}</title>
  <link rel="icon" type="image/png" href="/assets/ui/gp_logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/site.css" />
</head>
<body data-layout="gp"{cls_attr}>
{head_script}  <div id="gp-nav"></div>
  <main id="view-gp">
{body_html}
  </main>
{sea_block}  <div id="gp-footer"></div>
  <script src="/assets/js/site-shell.js" defer></script>
  <script src="/assets/js/bg-sims.js" defer></script>
{scripts}
</body>
</html>
"""


SITE_CSS = r'''/* assets/css/site.css — Post-2026 Y2K Collage, Tileables, Pocket Buttons & BG Sims */
:root {
  --ochre: #c5b66e; --ochre-bright: #dfd07d; --charcoal: #222220; --ink: #080807;
  --paper: #f2ede2; --cyan: #21cbc2; --blood: #d82d22; --acid: #d9ff3b; --magenta: #ff2e93; --muted: #d4cebe;
  --olive-dark: #1d2019; --border-hard: #080807; --ink-light: #f2ede2;

  --tex-asphalt: url("/assets/tileables/MoodyAsphalt01a.png");
  --tex-gold: url("/assets/tileables/Muddy_gold_1a.png");
  --tex-moldy: url("/assets/tileables/moodyWallpaperMoldy1a.png");
  --tex-shadow: url("/assets/tileables/shadowstone00a.png");
  --tex-snow: url("/assets/tileables/Soot_Snow_01a.png");
  --tex-sand: url("/assets/tileables/sandstonerockywall01a.png");
  --tex-muscle: url("/assets/tileables/Inisde_Muscle_1b.png");
  --tex-shag: url("/assets/tileables/Shag_01a.png");
  --tex-fir: url("/assets/tileables/Fir_Wood_01a.png");
  --tex-timber: url("/assets/tileables/Green_Timber_01a.png");
  --tex-ranier: url("/assets/tileables/Mt_Ranier_Wood_1a.png");
  --tex-tribal: url("/assets/tileables/TribalDreamCarpet.png");
  --tex-dragon: url("/assets/tileables/dragon%20of%20wind.png");
  --tex-peel: url("/assets/tileables/long%20orange%20peel.png");
  --tex-snake: url("/assets/tileables/sundesertsnake_single_lit.png");
  --tex-trim: url("__TRIMSHEET_URL__");

  --poster: Impact, "Arial Black", "Helvetica Neue", sans-serif;
  --serif: "Times New Roman", Times, Georgia, serif;
  --mono: "Courier New", Courier, monospace;
  --pix: "Silkscreen", "Courier New", monospace;

  --sea-bg: #f1ece2; --sea-panel: #fbf8f2; --sea-deep: #18323a; --sea-tide: #4c7c7f; --sea-sand: #c9bfa9; --sea-ink: #1c2c31; --sea-muted: #58696e;
}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; overflow-x: hidden; }
img { max-width: 100%; display: block; }
a { color: inherit; }

#gp-nav, #view-gp, #view-sea, #gp-footer { position: relative; z-index: 2; }
#bg-sim-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 1; pointer-events: none; image-rendering: pixelated; opacity: 0.72; }
body[data-layout="sea"] #bg-sim-canvas { display: none !important; }

body[data-layout="gp"] { background-color: #1c1b18; background-image: linear-gradient(rgba(14, 14, 12, 0.24), rgba(14, 14, 12, 0.34)), var(--tex-asphalt); background-size: auto, 160px 160px; image-rendering: pixelated; color: var(--paper); font-family: var(--serif); }
body[data-layout="gp"].room-apathy { background-image: linear-gradient(rgba(12, 18, 16, 0.22), rgba(10, 12, 11, 0.34)), var(--tex-moldy); background-size: auto, 160px 160px; }
body[data-layout="gp"].room-rpd    { background-image: linear-gradient(rgba(8, 10, 12, 0.24), rgba(8, 10, 12, 0.38)), var(--tex-shadow); background-size: auto, 160px 160px; }
body[data-layout="gp"].room-sand   { background-image: linear-gradient(rgba(30, 18, 8, 0.2), rgba(20, 12, 6, 0.32)), var(--tex-snake); background-size: auto, 192px 192px; }
body[data-layout="gp"].room-lore   { background-image: linear-gradient(rgba(18, 14, 10, 0.24), rgba(12, 10, 8, 0.34)), var(--tex-dragon); background-size: auto, 192px 192px; }
body[data-layout="gp"].room-arcade { background-image: linear-gradient(rgba(12, 8, 10, 0.26), rgba(8, 8, 8, 0.4)), var(--tex-peel); background-size: auto, 192px 192px; }

body[data-layout="sea"] { background: var(--sea-bg); color: var(--sea-ink); font-family: Georgia, "Palatino Linotype", Palatino, serif; }

.gp-topbar { position: sticky; top: 0; z-index: 900; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 7px 14px; background-color: #0b0b0a; background-image: linear-gradient(rgba(8, 8, 7, 0.68), rgba(8, 8, 7, 0.72)), var(--tex-trim); background-size: 100%, 512px 512px; background-position: 0 0, 0 92%; border-bottom: 4px solid var(--acid); }
body[data-layout="sea"] .gp-topbar { background: rgba(241, 236, 226, 0.96); border-bottom: 1px solid var(--sea-sand); }

.gp-wordmark { font-family: var(--poster); font-size: 1.08rem; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; background-image: var(--tex-tribal); background-size: 96px 96px; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; filter: brightness(1.35) drop-shadow(2px 2px 0 #000); }
body[data-layout="sea"] .gp-wordmark { font-family: Georgia, serif; text-transform: none; font-style: italic; background: none; -webkit-background-clip: border-box; background-clip: border-box; -webkit-text-fill-color: var(--sea-deep); color: var(--sea-deep); filter: none; }

.gp-nav-right { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.gp-nav-links { display: flex; flex-wrap: wrap; gap: 3px 8px; }
.gp-nav-link { font-family: var(--mono); font-weight: 900; font-size: 0.76rem; text-transform: uppercase; text-decoration: none; padding: 3px 6px; color: var(--paper); background: rgba(8,8,7,0.75); border: 1px solid transparent; }
.gp-nav-link:hover, .gp-nav-link.is-active { color: var(--ink); background: var(--acid); border-color: var(--ink); }
body[data-layout="sea"] .gp-nav-link { color: var(--sea-muted); background: transparent; }
body[data-layout="sea"] .gp-nav-link:hover, body[data-layout="sea"] .gp-nav-link.is-active { color: var(--sea-deep); background: transparent; border-bottom: 2px solid var(--sea-tide); }

.gp-layout-switch, .gp-pond-switch { font-family: var(--mono); font-weight: 900; font-size: 0.7rem; padding: 4px 8px; cursor: pointer; background: var(--cyan); color: var(--ink); border: 2px solid var(--ink); box-shadow: 2px 2px 0 var(--magenta); }
.gp-pond-switch { background: #141812; color: var(--acid); box-shadow: 2px 2px 0 var(--cyan); }
.gp-layout-switch:hover, .gp-pond-switch:hover { background: var(--acid); color: var(--ink); }
body[data-layout="sea"] .gp-pond-switch { display: none; }
body[data-layout="sea"] .gp-layout-switch { background: var(--sea-deep); color: var(--sea-bg); border: 1px solid var(--sea-deep); box-shadow: none; border-radius: 999px; }

#view-gp { display: block; }
#view-sea { display: none; }
body[data-layout="sea"] #view-gp { display: none; }
body[data-layout="sea"] #view-sea { display: block; }

.gp-slam-head { font-family: var(--poster); font-size: clamp(2.1rem, 5.2vw, 3.9rem); line-height: 0.92; text-transform: uppercase; margin: 0 0 8px; background-image: linear-gradient(rgba(255,232,120,0.35), rgba(255,140,60,0.2)), var(--tex-gold); background-size: 100%, 128px 128px; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; -webkit-text-stroke: 1.5px var(--ink); filter: brightness(1.25) drop-shadow(4px 4px 0 #000); }
.gp-slam-sub { display: inline-block; background: rgba(8, 8, 7, 0.88); color: var(--acid); font-family: var(--mono); font-weight: 700; font-size: 0.82rem; padding: 4px 10px; border: 2px solid var(--ink); margin: 0 0 18px; }

/* ========== POCKET-DIMENSION MICRO-ECOSYSTEM BUTTONS ========== */
.pocket-btn { position: relative !important; overflow: hidden; }
.pocket-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; image-rendering: pixelated; opacity: 0.92; }
.pocket-label { position: relative; z-index: 2; background: rgba(8, 8, 7, 0.86); color: #fff; padding: 2px 7px; border: 1px solid #000; display: inline-block; }
.pocket-btn:hover .pocket-label { background: var(--acid); color: #080807; }

.gp-ochre-crown { background-image: var(--tex-gold); background-size: 128px 128px; border-bottom: 5px solid var(--ink); padding: 16px 16px 44px; text-align: center; position: relative; }
.gp-crown-emblem { width: 96px; height: 96px; margin: 0 auto; position: relative; display: grid; place-items: center; transform: rotate(-4deg); background: var(--blood); border: 4px solid var(--ink); box-shadow: 5px 5px 0 var(--ink); }
.gp-crown-emblem.has-real-logo { width: 112px; height: 112px; background: transparent; border: 0; box-shadow: none; }
.gp-crown-emblem.has-real-logo img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(4px 4px 0 #000); }
.gp-crown-glyph { font-family: var(--serif); font-weight: 900; font-size: 2.8rem; color: var(--ink); }

.gp-banner-zone { max-width: 1180px; margin: -34px auto 0; padding: 0 16px; position: relative; z-index: 10; }
.gp-marker-card { max-width: 780px; margin: 0 auto; background: #fff; color: var(--ink); border: 4px solid var(--ink); box-shadow: 10px 10px 0 var(--magenta); padding: 16px 22px; transform: rotate(-1.4deg); display: grid; grid-template-columns: 1fr auto; gap: 8px 18px; align-items: center; }
.gp-marker-card.has-marker-img { display: block; padding: 8px; }
.gp-marker-img { width: 100%; height: auto; }
.gp-marker-name { font-family: var(--poster); font-size: clamp(2.4rem, 6vw, 4.4rem); line-height: 0.88; text-transform: uppercase; margin: 0; }
.gp-marker-roles { font-family: var(--mono); font-weight: 700; font-size: 0.72rem; text-align: right; border-left: 3px solid var(--ink); padding-left: 10px; }
.gp-marker-bottom { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; border-top: 3px solid var(--ink); padding-top: 8px; }
.gp-bracket-link { font-family: var(--mono); font-weight: 900; background: var(--acid); padding: 2px 8px; border: 2px solid var(--ink); text-decoration: none; }

.y2k-marquee-wrap { margin: 26px -10px 0; background-image: var(--tex-peel); background-size: 144px 144px; border-top: 4px solid var(--ink); border-bottom: 4px solid var(--ink); padding: 7px 0; transform: rotate(0.9deg); overflow: hidden; }
.y2k-marquee-track { display: inline-flex; gap: 22px; white-space: nowrap; animation: y2k-scroll 26s linear infinite; font-family: var(--mono); font-weight: 900; font-size: 0.84rem; text-transform: uppercase; }
.y2k-marquee-track span { background: var(--ink); color: var(--acid); padding: 3px 10px; border: 2px solid var(--cyan); }
@keyframes y2k-scroll { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

.y2k-gif-bar { max-width: 1180px; margin: 18px auto 0; padding: 8px 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 14px; }
.y2k-sticker-gif { max-height: 76px; width: auto; border: 3px solid var(--ink); box-shadow: 4px 4px 0 var(--cyan); background: #000; transform: rotate(calc(var(--rot, -2deg))); transition: transform 0.12s ease; }
.y2k-sticker-gif:hover { transform: scale(1.16) rotate(3deg); z-index: 5; }
.y2k-stamp-pill { font-family: var(--mono); font-weight: 900; font-size: 0.74rem; text-transform: uppercase; padding: 6px 11px; border: 3px solid var(--ink); box-shadow: 4px 4px 0 #000; background: var(--paper); color: var(--ink); text-decoration: none; display: inline-block; cursor: pointer; }
.y2k-stamp-pill.is-acid { background: var(--acid); }
.y2k-stamp-pill.is-pink { background: var(--magenta); color: #fff; }
.y2k-stamp-pill.is-cyan { background: var(--cyan); }
.y2k-stamp-pill.is-red { background: var(--blood); color: #fff; }

.gp-spotlight-wrap { max-width: 1180px; margin: 24px auto 0; padding: 0 18px; }
.gp-spotlight-grid { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.spot-card { flex: 1 1 250px; text-decoration: none; border: 4px solid var(--ink); box-shadow: 7px 7px 0 #000; padding: 10px; background-image: var(--spot-tex, var(--tex-tribal)); background-size: 128px 128px; display: block; color: var(--ink); transition: transform 0.12s ease; }
.spot-card:nth-child(odd) { transform: rotate(-1.5deg); }
.spot-card:nth-child(even) { transform: rotate(1.6deg) translateY(10px); }
.spot-card:hover { transform: rotate(0deg) scale(1.03); z-index: 5; }
.spot-card-in { background: var(--paper); border: 2px solid var(--ink); padding: 12px; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%); }
.spot-thumb { width: 100%; max-height: 170px; object-fit: cover; border: 2px solid var(--ink); margin-bottom: 8px; }
.spot-kicker { display: inline-block; font-family: var(--mono); font-weight: 900; font-size: 0.66rem; text-transform: uppercase; background: var(--ink); color: var(--acid); padding: 2px 6px; margin-bottom: 6px; }
.spot-card h3 { font-family: var(--poster); font-size: 1.4rem; line-height: 1; text-transform: uppercase; margin: 0 0 6px; }
.spot-card p { font-family: var(--mono); font-size: 0.75rem; line-height: 1.4; margin: 0; }

.gp-tape { margin: 44px -20px 0; background-image: var(--tex-trim); background-size: 512px 512px; background-position: 0 92%; background-repeat: repeat-x; border-top: 4px solid var(--ink); border-bottom: 4px solid var(--ink); padding: 11px 14px; transform: rotate(-1.2deg); text-align: center; white-space: nowrap; overflow: hidden; }
.gp-tape-cut { display: inline-block; padding: 4px 16px; background: var(--ink); border: 2px solid var(--acid); font-family: var(--poster); font-size: 1.25rem; letter-spacing: 0.14em; color: var(--acid); }

.gp-ouroboros-wall { background-image: var(--tex-shadow); background-size: 192px 192px; border-top: 4px solid var(--ink); border-bottom: 5px solid var(--ink); padding: 44px 18px 54px; }
.gp-inner { max-width: 1180px; margin: 0 auto; }
.gp-box-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; align-items: start; }
.gp-box-item { display: flex; flex-direction: column; justify-content: space-between; text-decoration: none; color: var(--paper); border: 4px solid var(--ink); box-shadow: 7px 7px 0 #000; padding: 12px; min-height: 205px; position: relative; }
.gp-box-item > * { position: relative; z-index: 2; }
.gp-box-item::after { content: ""; position: absolute; inset: 10px; z-index: 1; background: rgba(10, 11, 10, 0.84); border: 2px solid var(--ink); clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px)); }
.gp-box-item > div:first-child { padding: 10px 10px 4px; }
.gp-box-thumb { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border: 2px solid var(--ink); margin-bottom: 8px; background: #000; }
.gp-box-action { padding: 0 10px 10px; margin-top: 10px; font-family: var(--mono); font-weight: 900; font-size: 0.78rem; text-transform: uppercase; color: var(--acid); }
.gp-box-item.is-apathy { background-image: var(--tex-moldy); background-size: 128px 128px; box-shadow: 8px 8px 0 var(--blood); transform: rotate(-1.8deg) translateY(-6px); }
.gp-box-item.is-rpd { background-image: var(--tex-trim); background-size: 320px 320px; box-shadow: 8px 8px 0 var(--cyan); transform: rotate(1.6deg) translateY(14px); }
.gp-box-item.is-sand { background-image: var(--tex-snake); background-size: 144px 144px; box-shadow: 8px 8px 0 #d89b3b; transform: rotate(-1.4deg) translateY(-2px); }
.gp-box-item.is-lite { background-image: var(--tex-peel); background-size: 144px 144px; box-shadow: 8px 8px 0 var(--magenta); transform: rotate(2.1deg) translateY(10px); }
.gp-box-item:hover { transform: rotate(0deg) scale(1.03); z-index: 6; }
.gp-box-num { font-family: var(--mono); font-weight: 900; font-size: 0.72rem; color: var(--cyan); text-transform: uppercase; margin-bottom: 5px; }
.gp-box-item h3 { font-family: var(--poster); font-size: 1.55rem; line-height: 1; margin: 0 0 8px; text-transform: uppercase; }
.gp-box-item p { font-family: var(--mono); font-size: 0.75rem; margin: 0; color: #f0ead8; }

.arcade-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 20px; margin-bottom: 42px; align-items: start; }
.arcade-cab { border: 4px solid var(--ink); box-shadow: 9px 9px 0 #000; padding: 12px; background-image: var(--cab-tex, var(--tex-muscle)); background-size: 144px 144px; transition: transform 0.14s ease; }
.arcade-cab:nth-child(odd) { transform: rotate(-1.1deg); }
.arcade-cab:nth-child(even) { transform: rotate(1.1deg) translateY(8px); }
.arcade-cab:hover { transform: rotate(0deg) scale(1.02); z-index: 5; }
.arcade-cab-in { background: var(--paper); color: var(--ink); border: 3px solid var(--ink); padding: 14px; clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); }
.arcade-screen-preview { width: 100%; aspect-ratio: 16 / 9; border: 3px solid var(--ink); margin-bottom: 10px; background: #0a0b09; overflow: hidden; display: grid; place-items: center; }
.arcade-screen-preview img { width: 100%; height: 100%; object-fit: cover; }
.arcade-sim-badge { font-family: var(--poster); font-size: 1.5rem; letter-spacing: 0.08em; text-transform: uppercase; padding: 14px; text-align: center; width: 100%; height: 100%; display: grid; place-items: center; }
.arcade-cab-in h3 { font-family: var(--poster); font-size: 1.65rem; text-transform: uppercase; margin: 0 0 6px; line-height: 1; }
.arcade-cab-in p { font-family: var(--mono); font-size: 0.78rem; line-height: 1.45; margin: 0 0 12px; }
.arcade-actions { display: flex; flex-wrap: wrap; gap: 8px; }

.play-cab { border: 5px solid var(--ink); box-shadow: 12px 12px 0 #000; padding: 12px; background-image: var(--tex-trim); background-size: 460px 460px; margin-bottom: 24px; }
.play-cab-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; background: #0b0b0a; color: var(--acid); border: 3px solid var(--ink); padding: 10px 14px; margin-bottom: 10px; font-family: var(--mono); font-weight: 900; font-size: 0.84rem; }
.play-frame { width: 100%; height: 76vh; min-height: 520px; border: 3px solid var(--ink); background: #000; display: block; }

.g-rack { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; margin-bottom: 36px; }
.g-card { display: block; text-decoration: none; border: 4px solid var(--ink); box-shadow: 6px 6px 0 #000; padding: 10px; background-image: var(--gc-tex, var(--tex-gold)); background-size: 144px 144px; }
.g-card:nth-child(odd) { transform: rotate(-0.8deg); }
.g-card:nth-child(even) { transform: rotate(0.9deg); }
.g-card:hover { transform: rotate(0deg) translate(-2px, -2px); }
.g-card-in { background: var(--paper); color: var(--ink); border: 2px solid var(--ink); padding: 14px; height: 100%; display: flex; flex-direction: column; justify-content: space-between; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%); }
.g-card-thumb { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border: 2px solid var(--ink); margin-bottom: 9px; background: #000; }
.g-card h3 { margin: 0 0 6px; font-family: var(--poster); font-size: 1.35rem; text-transform: uppercase; }
.g-card p { margin: 0 0 10px; font-family: var(--mono); font-size: 0.78rem; }
.g-card-tag { align-self: flex-start; font-family: var(--mono); font-weight: 900; font-size: 0.68rem; background: var(--ink); color: var(--acid); padding: 2px 7px; text-transform: uppercase; }

/* ========== PINTEREST MASONRY FEED + TRAIL ========== */
.gp-feed-band { max-width: 1220px; margin: 42px auto 0; padding: 0 18px; }
.feed-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background-image: var(--tex-trim); background-size: 460px 460px; background-position: 0 92%; border: 4px solid var(--ink); box-shadow: 6px 6px 0 #000; padding: 10px 14px; margin-bottom: 20px; }
.feed-btn-row { display: flex; flex-wrap: wrap; gap: 6px; }
.feed-pill { font-family: var(--mono); font-weight: 900; font-size: 0.74rem; text-transform: uppercase; padding: 5px 10px; border: 2px solid var(--ink); background: var(--paper); color: var(--ink); cursor: pointer; }
.feed-pill.is-active, .feed-pill:hover { background: var(--acid); }
.feed-pill.is-nsfw-btn { background: var(--blood); color: #fff; }

.pin-masonry { columns: 3 270px; column-gap: 18px; }
.pin-card { break-inside: avoid; display: inline-block; width: 100%; margin: 0 0 18px; border: 4px solid var(--ink); box-shadow: 7px 7px 0 #000; padding: 10px; background-image: var(--pin-tex, var(--tex-gold)); background-size: 144px 144px; position: relative; transition: transform 0.12s ease; }
.pin-card:nth-child(3n+1) { transform: rotate(-0.9deg); }
.pin-card:nth-child(3n+2) { transform: rotate(0.8deg); }
.pin-card:hover { transform: rotate(0deg) translate(-2px, -2px); z-index: 5; }
.pin-card-in { background: var(--paper); color: var(--ink); border: 2px solid var(--ink); padding: 12px; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%); }
.pin-media { position: relative; margin: -12px -12px 10px; border-bottom: 3px solid var(--ink); overflow: hidden; background: #111; cursor: pointer; }
.pin-media img { width: 100%; height: auto; display: block; }
.pin-badges { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 7px; }
.pin-badge { font-family: var(--mono); font-weight: 900; font-size: 0.66rem; text-transform: uppercase; padding: 2px 6px; border: 2px solid var(--ink); background: #fff; }
.pin-badge.is-lore { background: var(--cyan); }
.pin-badge.is-rec { background: var(--acid); }
.pin-card h3 { font-family: var(--poster); font-size: 1.35rem; line-height: 1.02; text-transform: uppercase; margin: 0 0 6px; cursor: pointer; }
.pin-card p { font-family: var(--mono); font-size: 0.76rem; line-height: 1.45; margin: 0 0 10px; }
.pin-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-top: 2px solid var(--ink); padding-top: 7px; font-family: var(--mono); font-size: 0.7rem; font-weight: 900; }
.pin-open-btn { background: var(--ink); color: var(--acid); border: 0; padding: 4px 8px; font-family: var(--mono); font-weight: 900; font-size: 0.72rem; cursor: pointer; text-decoration: none; text-transform: uppercase; }
.pin-open-btn:hover { background: var(--magenta); color: #fff; }

.gp-modal-back { position: fixed; inset: 0; z-index: 9500; background: rgba(8, 8, 7, 0.84); display: none; align-items: center; justify-content: center; padding: 18px; }
.gp-modal-back.is-open { display: flex; }
.gp-modal-box { max-width: 720px; width: 100%; max-height: 88vh; overflow-y: auto; background-image: var(--tex-dragon); background-size: 144px 144px; border: 4px solid var(--ink); box-shadow: 10px 10px 0 var(--cyan); padding: 12px; }
.gp-modal-in { background: var(--paper); color: var(--ink); border: 3px solid var(--ink); padding: 20px; }
.gp-modal-close { float: right; font-family: var(--mono); font-weight: 900; background: var(--blood); color: #fff; border: 2px solid var(--ink); padding: 4px 10px; cursor: pointer; }

/* ========== COLLISION FLOOR ========== */
.gp-floor { max-width: 1180px; margin: 44px auto 0; padding: 0 18px 20px; display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 28px; align-items: start; }
.gp-flyer { background-image: var(--tex-gold); background-size: 128px 128px; color: var(--ink); border: 4px solid var(--ink); box-shadow: 10px 10px 0 #000; padding: 20px; transform: rotate(-0.8deg); }
.gp-flyer h2 { font-family: var(--poster); font-size: clamp(1.85rem, 3.8vw, 2.75rem); text-transform: uppercase; line-height: 0.94; margin: 0 0 14px; background: var(--ink); color: var(--acid); display: inline-block; padding: 4px 10px; }
.gp-moneymaker-list { display: grid; gap: 8px; }
.gp-mm-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 9px 12px; background: var(--paper); border: 3px solid var(--ink); box-shadow: 3px 3px 0 var(--ink); text-decoration: none; font-family: var(--mono); font-weight: 700; font-size: 0.84rem; }
.gp-mm-row:hover { background: var(--cyan); transform: translateX(3px); }
.gp-mm-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.gp-mm-thumb { width: 42px; height: 42px; object-fit: cover; border: 2px solid var(--ink); flex-shrink: 0; background: #000; }
.gp-mm-tag { background: var(--ink); color: var(--ochre-bright); padding: 2px 6px; font-size: 0.68rem; white-space: nowrap; }

.gp-right-stack { display: grid; gap: 26px; }
.gp-crt { background-image: var(--tex-trim); background-size: 400px 400px; border: 4px solid var(--ink); box-shadow: 8px 8px 0 #000; padding: 12px; font-family: var(--mono); transform: rotate(1deg); }
.gp-crt-screen { background: #080b08; border: 3px solid var(--ink); padding: 16px; color: #bce0b4; background-image: repeating-linear-gradient(0deg, rgba(33, 203, 194, 0.08) 0 1px, transparent 1px 3px); }
.gp-crt-head { font-weight: 900; color: var(--cyan); font-size: 0.86rem; border-bottom: 2px solid #2b3a2e; padding-bottom: 6px; margin: 0 0 12px; }
.gp-log-line { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; margin-bottom: 10px; font-size: 0.78rem; }
.gp-bar-track { grid-column: 1 / -1; height: 9px; background: #172018; border: 1px solid #3c543e; }
.gp-bar-fill { height: 100%; background-image: var(--tex-gold); background-size: 64px 64px; }

.gp-support-slab { background-image: var(--tex-snow); background-size: 128px 128px; color: var(--ink); border: 4px solid var(--ink); box-shadow: 9px 9px 0 var(--blood); padding: 20px; position: relative; transform: rotate(-1.3deg); }
.gp-support-slab-in { background: rgba(245, 240, 230, 0.9); border: 2px solid var(--ink); padding: 14px; }
.gp-support-slab h2 { font-family: var(--serif); font-size: 1.9rem; font-weight: 900; margin: 0 0 8px; padding-right: 76px; line-height: 0.96; }
.gp-mascot-stamp { position: absolute; right: -10px; top: -32px; width: 90px; transform: rotate(7deg); pointer-events: none; filter: drop-shadow(4px 4px 0 rgba(0,0,0,0.65)); }
.gp-no-comm-stamp { display: inline-block; background: var(--ink); color: var(--acid); font-family: var(--mono); font-weight: 900; font-size: 0.74rem; text-transform: uppercase; padding: 3px 8px; margin-bottom: 8px; }
.gp-support-copy { font-family: var(--mono); font-size: 0.8rem; font-weight: 700; line-height: 1.5; margin: 0 0 12px; }
.gp-support-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; border-bottom: 2px solid var(--ink); padding: 7px 0; font-family: var(--mono); font-weight: 700; font-size: 0.82rem; }
.gp-support-row a { text-decoration: none; background: var(--acid); border: 2px solid var(--ink); padding: 2px 7px; }
.gp-support-more { display: inline-block; margin-top: 12px; font-family: var(--mono); font-weight: 900; font-size: 0.78rem; text-transform: uppercase; text-decoration: none; background: var(--blood); color: #fff; border: 3px solid var(--ink); box-shadow: 3px 3px 0 var(--ink); padding: 6px 11px; }

.gp-portal-strip { max-width: 1180px; margin: 34px auto 0; padding: 0 18px; display: flex; flex-wrap: wrap; gap: 14px; }
.gp-portal-btn { flex: 1 1 220px; display: block; text-decoration: none; padding: 15px 18px; border: 4px solid var(--ink); box-shadow: 6px 6px 0 #000; font-family: var(--poster); font-size: 1.35rem; text-transform: uppercase; clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); }
.gp-portal-btn.hub { background-image: var(--tex-muscle); background-size: 96px 96px; color: #fff; text-shadow: 2px 2px 0 #000; }
.gp-portal-btn.lore { background-image: var(--tex-dragon); background-size: 144px 144px; color: #fff; text-shadow: 2px 2px 0 #000; }
.gp-portal-btn.thread { background-image: var(--tex-peel); background-size: 144px 144px; color: #fff; text-shadow: 2px 2px 0 #000; }
.gp-portal-btn.play { background-image: var(--tex-snake); background-size: 144px 144px; color: #fff; text-shadow: 2px 2px 0 #000; }
.gp-portal-btn span { display: block; font-family: var(--mono); font-size: 0.72rem; font-weight: 700; margin-top: 4px; background: rgba(8,8,7,0.86); color: #fff; padding: 2px 6px; text-shadow: none; position: relative; z-index: 2; }
.gp-portal-btn .pocket-title { position: relative; z-index: 2; background: rgba(8,8,7,0.86); padding: 2px 8px; display: inline-block; }

.gp-footer { margin-top: 44px; padding: 18px; text-align: center; font-family: var(--mono); font-size: 0.78rem; color: var(--paper); border-top: 4px solid var(--ink); background-color: #0e0e0d; background-image: linear-gradient(rgba(8,8,7,0.72), rgba(8,8,7,0.8)), var(--tex-trim); background-size: 100%, 512px 512px; background-position: 0 0, 0 92%; }
body[data-layout="sea"] .gp-footer { color: var(--sea-muted); background: transparent; border-top: 1px solid var(--sea-sand); }

.page-wrap { max-width: 1180px; margin: 28px auto; padding: 0 18px 44px; }
.page-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 8px 16px; border-bottom: 4px solid var(--ink); padding-bottom: 10px; margin-bottom: 20px; }
.page-head h1 { font-family: var(--poster); font-size: clamp(2rem, 4.5vw, 3.2rem); text-transform: uppercase; margin: 0; color: var(--acid); text-shadow: 3px 3px 0 #000; }
.shelf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.muted-note { font-family: var(--mono); font-size: 0.8rem; color: var(--paper); background: rgba(8,8,7,0.75); padding: 2px 6px; }

.jv-epoch-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; background-image: var(--tex-trim); background-size: 512px 512px; background-position: 0 92%; border: 3px solid var(--ink); box-shadow: 5px 5px 0 #000; padding: 10px 14px; margin-bottom: 24px; font-family: var(--mono); font-size: 0.74rem; }
.jv-epoch-label { font-weight: 900; color: var(--acid); text-transform: uppercase; background: #000; padding: 3px 6px; }
.jv-epoch-pill { text-decoration: none; padding: 4px 9px; border: 2px solid var(--ink); background: #141512; color: var(--paper); font-weight: 900; }
.jv-epoch-pill:hover { background: var(--cyan); color: var(--ink); }
.jv-epoch-pill.is-here { background: var(--acid); color: var(--ink); }
.jv-epoch-pill.is-web { background: var(--blood); color: #fff; margin-left: auto; }

.zine-room-hero { border: 4px solid var(--ink); box-shadow: 10px 10px 0 #000; padding: 12px; margin-bottom: 28px; transform: rotate(-0.8deg); background-image: var(--hero-tex, var(--tex-muscle)); background-size: 144px 144px; }
.zine-room-hero-in { background: rgba(10, 11, 10, 0.9); border: 3px solid var(--ink); padding: 24px; clip-path: polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 0 100%); }
.zine-stamp { display: inline-block; background: var(--acid); color: var(--ink); font-family: var(--mono); font-weight: 900; font-size: 0.76rem; padding: 3px 9px; border: 2px solid var(--ink); text-transform: uppercase; margin-bottom: 10px; }
.zine-room-title { font-family: var(--poster); font-size: clamp(2.5rem, 6.8vw, 5rem); line-height: 0.88; text-transform: uppercase; margin: 0 0 10px; color: var(--paper); text-shadow: 4px 4px 0 var(--blood); }
.zine-collage-scatter { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; margin-bottom: 26px; }
.zine-scrap { flex: 1 1 250px; border: 4px solid var(--ink); box-shadow: 7px 7px 0 #000; padding: 10px; background-image: var(--scrap-tex, var(--tex-gold)); background-size: 128px 128px; }
.zine-scrap:nth-child(odd) { transform: rotate(-1.3deg); }
.zine-scrap:nth-child(even) { transform: rotate(1.4deg) translateY(10px); }
.zine-scrap-in { background: var(--paper); color: var(--ink); border: 2px solid var(--ink); padding: 14px; font-family: var(--mono); font-size: 0.8rem; line-height: 1.5; }
.zine-scrap-in h2, .zine-scrap-in h3 { font-family: var(--poster); font-size: 1.35rem; text-transform: uppercase; margin: 0 0 6px; }
.zine-shots { columns: 2 240px; column-gap: 16px; margin-bottom: 26px; }
.zine-shot-mat { break-inside: avoid; display: inline-block; width: 100%; margin: 0 0 16px; background-image: var(--tex-shag); background-size: 96px 96px; border: 4px solid var(--ink); box-shadow: 6px 6px 0 #000; padding: 8px; cursor: pointer; transition: transform 0.12s ease; }
.zine-shot-mat:nth-child(even) { transform: rotate(1.1deg); }
.zine-shot-mat:nth-child(odd) { transform: rotate(-1.1deg); }
.zine-shot-mat:hover { transform: rotate(0deg) scale(1.02); z-index: 4; }
.zine-shot-mat img { width: 100%; border: 2px solid var(--ink); }
.zine-shot-cap { background: #fff; color: var(--ink); font-family: var(--mono); font-weight: 900; font-size: 0.7rem; padding: 4px 6px; border: 2px solid var(--ink); border-top: 0; text-transform: uppercase; }

.wa-timeline { position: relative; max-width: 980px; margin: 26px auto; padding: 10px 0 30px; }
.wa-timeline::before { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 14px; transform: translateX(-50%); background-image: var(--tex-trim); background-size: 260px 260px; background-position: 56% 50%; border-left: 3px solid var(--ink); border-right: 3px solid var(--ink); }
.wa-event { position: relative; width: 46%; margin-bottom: 24px; border: 4px solid var(--ink); box-shadow: 7px 7px 0 #000; padding: 10px; background-image: var(--ev-tex, var(--tex-gold)); background-size: 128px 128px; }
.wa-event.is-left { margin-right: auto; transform: rotate(-0.8deg); }
.wa-event.is-right { margin-left: auto; transform: rotate(0.8deg); }
.wa-event-in { background: var(--paper); color: var(--ink); border: 2px solid var(--ink); padding: 14px; }
.wa-dates { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; margin-bottom: 8px; font-family: var(--mono); font-weight: 900; font-size: 0.7rem; }
.wa-lore-date { background: var(--ink); color: var(--acid); padding: 2px 7px; }
.wa-real-date { background: var(--cyan); color: var(--ink); padding: 2px 7px; border: 1px solid var(--ink); }
.wa-event-in h3 { font-family: var(--poster); font-size: 1.35rem; text-transform: uppercase; margin: 0 0 6px; }
.wa-event-in p { font-family: var(--mono); font-size: 0.77rem; line-height: 1.45; margin: 0 0 10px; }

.pg-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.pg-tab-btn { font-family: var(--poster); font-size: 1rem; letter-spacing: 0.04em; text-transform: uppercase; padding: 8px 12px; border: 3px solid var(--ink); box-shadow: 4px 4px 0 #000; background: var(--paper); color: var(--ink); cursor: pointer; }
.pg-tab-btn.is-active { background: var(--acid); transform: translate(-2px, -2px); }
.pg-panel { display: none; }
.pg-panel.is-active { display: block; }
.pg-stage { min-height: 460px; border: 5px solid var(--ink); box-shadow: 10px 10px 0 #000; background-image: var(--tex-tribal); background-size: 144px 144px; position: relative; overflow: hidden; padding: 18px; }
.pg-placed-gif { position: absolute; cursor: grab; border: 3px solid var(--ink); box-shadow: 5px 5px 0 #000; max-width: 170px; user-select: none; background: #000; }
.pg-placed-gif:active { cursor: grabbing; z-index: 99; }
.pg-canvas-box { width: 100%; height: 480px; border: 4px solid var(--ink); box-shadow: 8px 8px 0 #000; background: #0a0a14; display: block; }
.synth-keys { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
.synth-key { font-family: var(--mono); font-weight: 900; padding: 14px 16px; border: 3px solid var(--ink); box-shadow: 4px 4px 0 #000; background: var(--paper); color: var(--ink); cursor: pointer; }
.synth-key:active, .synth-key.is-lit { background: var(--cyan); transform: translateY(2px); }

.ct-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 26px; align-items: start; }
.ct-slab { border: 4px solid var(--ink); box-shadow: 9px 9px 0 #000; padding: 12px; position: relative; background-image: var(--tex-gold); background-size: 128px 128px; }
.ct-slab-in { background: var(--paper); color: var(--ink); border: 2px solid var(--ink); padding: 20px; }
.ct-steps { margin: 0; padding-left: 20px; font-family: var(--mono); font-weight: 700; font-size: 0.84rem; line-height: 1.6; }
.ct-steps li { margin-bottom: 8px; }

.art-card { position: relative; background: #191b16; border: 3px solid var(--ink); box-shadow: 5px 5px 0 #000; overflow: hidden; }
.art-card-media { position: relative; aspect-ratio: 4 / 3; background: #0d0e0b; overflow: hidden; }
.art-card-media img { width: 100%; height: 100%; object-fit: cover; transition: filter 0.2s ease; }
.art-card.is-nsfw-blurred .art-card-media img { filter: blur(26px) saturate(0.75); transform: scale(1.08); }
.nsfw-veil { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; flex-direction: column; gap: 6px; background: rgba(12,13,10,0.62); color: var(--paper); font-family: var(--mono); font-size: 0.78rem; padding: 12px; cursor: pointer; border: 0; width: 100%; }
.art-card.is-nsfw-blurred .nsfw-veil { display: flex; }
.art-card-foot { padding: 8px 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: var(--mono); font-size: 0.74rem; }
.nsfw-chip { background: var(--blood); color: #fff; padding: 1px 6px; font-size: 0.65rem; border: 1px solid #000; }

.sea-shell { max-width: 820px; margin: 0 auto; padding: 48px 20px 64px; }
.sea-header { text-align: center; border-bottom: 1px solid var(--sea-sand); padding-bottom: 26px; margin-bottom: 28px; }
.sea-kicker { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--sea-tide); margin: 0 0 8px; }
.sea-title { margin: 0 0 10px; font-size: clamp(2.1rem, 5vw, 3.4rem); font-weight: 400; font-style: italic; color: var(--sea-deep); }
.sea-subtitle { margin: 0 auto; max-width: 52ch; color: var(--sea-muted); }
.sea-filters { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 28px; }
.sea-pill { font-family: var(--mono); font-size: 0.75rem; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--sea-sand); background: transparent; color: var(--sea-muted); cursor: pointer; }
.sea-pill.is-active, .sea-pill:hover { background: var(--sea-deep); border-color: var(--sea-deep); color: var(--sea-bg); }
.sea-post { background: var(--sea-panel); border: 1px solid var(--sea-sand); padding: 26px 28px; margin-bottom: 24px; }
.sea-post-meta { font-family: var(--mono); font-size: 0.74rem; color: var(--sea-tide); text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 8px; }
.sea-post h2 { margin: 0 0 12px; font-size: 1.65rem; font-weight: 400; color: var(--sea-deep); }
.sea-post img { margin: 14px 0; border: 1px solid var(--sea-sand); }
.sea-post p { margin: 0 0 12px; line-height: 1.72; }

@media (max-width: 900px) { .gp-box-grid { grid-template-columns: repeat(2, 1fr); } .gp-floor, .ct-grid { grid-template-columns: 1fr; } }
@media (max-width: 680px) { .wa-timeline::before { left: 12px; transform: none; } .wa-event { width: auto; margin-left: 34px !important; margin-right: 0 !important; transform: none !important; } }
@media (max-width: 560px) {
  .gp-marker-card { grid-template-columns: 1fr; transform: none; }
  .gp-box-grid { grid-template-columns: 1fr; }
  .gp-box-item, .gp-flyer, .gp-crt, .gp-support-slab, .pin-card, .zine-scrap, .spot-card, .arcade-cab, .g-card, .zine-shot-mat { transform: none !important; }
  .jv-epoch-pill.is-web { margin-left: 0; }
}
'''

SITE_SHELL_JS = r'''// assets/js/site-shell.js
const BASE_NAV = [
  { label: "HOME",       href: "/" },
  { label: "FEED",       href: "/feed/" },
  { label: "TIMELINE",   href: "/lore/" },
  { label: "GAMES",      href: "/games/" },
  { label: "ART HUB",    href: "/hub/" },
  { label: "PLAYGROUND", href: "/playground/" },
  { label: "CONTACT",    href: "/contact/" },
  { label: "SHOP",       href: "https://gritandpigment.threadless.com/", external: true },
  { label: "ITCH",       href: "https://jackledead.itch.io/", external: true },
];

function ensureFavicon() {
  if (!document.querySelector('link[rel*="icon"]')) {
    const link = document.createElement("link");
    link.rel = "icon"; link.type = "image/png"; link.href = "/assets/ui/gp_logo.png";
    document.head.appendChild(link);
  }
}

function getActiveLayout() {
  const q = new URLSearchParams(window.location.search).get("view");
  if (q === "sea" || q === "gp") { try { localStorage.setItem("gp_layout", q); } catch (_) {} return q; }
  try { const saved = localStorage.getItem("gp_layout"); if (saved === "sea" || saved === "gp") return saved; } catch (_) {}
  return "gp";
}

function applyLayout(mode, updateUrl) {
  const layout = mode === "sea" ? "sea" : "gp";
  document.body.dataset.layout = layout;
  try { localStorage.setItem("gp_layout", layout); } catch (_) {}
  const btn = document.getElementById("layout-toggle-btn");
  if (btn) btn.textContent = layout === "sea" ? "A: Grit & Pigment" : "B: thebreathingsea";
  const wm = document.getElementById("gp-wordmark");
  if (wm) wm.textContent = layout === "sea" ? "thebreathingsea" : "GRIT & PIGMENT";
  if (updateUrl && window.history && window.history.replaceState) {
    const u = new URL(window.location.href);
    if (layout === "sea") u.searchParams.set("view", "sea"); else u.searchParams.delete("view");
    window.history.replaceState({}, "", u.pathname + u.search + u.hash);
  }
}

window.toggleSiteLayout = function () {
  const hasSea = Boolean(document.getElementById("view-sea"));
  const next = document.body.dataset.layout === "sea" ? "gp" : "sea";
  if (!hasSea && next === "sea") { window.location.href = "/?view=sea"; return; }
  applyLayout(next, true);
};

window.toggleBgSim = function () {
  const cur = localStorage.getItem("gp_pond_bg") !== "off";
  const next = !cur;
  try { localStorage.setItem("gp_pond_bg", next ? "on" : "off"); } catch (_) {}
  const btn = document.getElementById("pond-toggle-btn");
  if (btn) btn.textContent = "BG SIM: " + (next ? "ON" : "OFF");
  window.dispatchEvent(new CustomEvent("gp-pond-toggle", { detail: next }));
};

async function loadPublicNavExtras() {
  try {
    const r = await fetch("/data/live_drafts.json", { cache: "no-store" });
    return (await r.json()).filter((x) => x.show_in_nav).map((x) => ({ label: String(x.title || "NEW").toUpperCase(), href: x.url }));
  } catch (_) { return []; }
}

async function renderShell() {
  ensureFavicon();
  const path = window.location.pathname;
  const navItems = BASE_NAV.concat(await loadPublicNavExtras());
  const navHost = document.getElementById("gp-nav");
  const pondOn = (() => { try { return localStorage.getItem("gp_pond_bg") !== "off"; } catch (_) { return true; } })();
  if (navHost) {
    const links = navItems.map((it) => {
      const active = !it.external && (path === it.href || (it.href !== "/" && path.startsWith(it.href)));
      const ext = it.external ? ' target="_blank" rel="noopener"' : "";
      return `<a class="gp-nav-link${active ? " is-active" : ""}" href="${it.href}"${ext}>${it.label}</a>`;
    }).join("");
    navHost.innerHTML = `<header class="gp-topbar"><a class="gp-wordmark" id="gp-wordmark" href="/">GRIT &amp; PIGMENT</a><div class="gp-nav-right"><nav class="gp-nav-links" aria-label="Primary">${links}</nav><button id="pond-toggle-btn" class="gp-pond-switch" type="button" onclick="window.toggleBgSim()">BG SIM: ${pondOn ? "ON" : "OFF"}</button><button id="layout-toggle-btn" class="gp-layout-switch" type="button" onclick="window.toggleSiteLayout()">B: thebreathingsea</button></div></header>`;
  }
  const foot = document.getElementById("gp-footer");
  if (foot) {
    foot.innerHTML = `<footer class="gp-footer">&copy; ${new Date().getFullYear()} Grit &amp; Pigment LLC &middot; <a href="/contact/">No commissions &mdash; support via itch.io tips</a> &middot; <a href="mailto:contact@gritandpigment.com">contact@gritandpigment.com</a></footer>`;
  }
  applyLayout(document.getElementById("view-sea") ? getActiveLayout() : "gp", false);
}
document.addEventListener("DOMContentLoaded", renderShell);
'''

BG_SIMS_JS = r'''// assets/js/bg-sims.js — RPD d20 Scav Sim, Epoch Pond BGs & Pocket-Dimension Button Ecosystems
window.GP_SIMS = (function () {
  const FACTIONS = [
    { name: "FIRSTMAN", color: "#21cbc2", hostileTo: ["VASTER", "PHARMA"] },
    { name: "SCAVS",    color: "#d9ff3b", hostileTo: ["VASTER"] },
    { name: "VASTER",   color: "#ff3b30", hostileTo: ["FIRSTMAN", "SCAVS"] },
    { name: "PHARMA",   color: "#52ff96", hostileTo: ["FIRSTMAN"] },
  ];
  const MUTATIONS = ["Chitin", "IR-Eyes", "Spurs", "2-Heads", "Bile", "Static", "ColdSkin"];
  const GEAR = ["12G Pump", "Pipe", "Vredit", "Webley", "P-H5", "Serum"];
  function d(n) { return 1 + ((Math.random() * n) | 0); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  function createRpdScavSim(canvas, opts) {
    opts = opts || {};
    const W = 320, H = 180;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const grid = new Uint8Array(W * H);
    let scavs = [], logs = [], timer = null, nextScavId = 1, squadNum = 0;

    function buildCone() {
      grid.fill(0);
      for (let y = 14; y < H; y++) {
        const t = (y - 14) / (H - 14);
        const halfOpen = Math.max(24, Math.floor((W * 0.46) * (1 - t * 0.78)));
        const lw = (W / 2 - halfOpen) | 0, rw = (W / 2 + halfOpen) | 0;
        for (let x = 0; x < W; x++) if (x <= lw || x >= rw) grid[y * W + x] = 1;
        if (y <= 17) for (let x = lw + 1; x < rw; x++) if (Math.abs(x - W / 2) > 26) grid[y * W + x] = 3;
      }
      for (let fy = 36; fy < H - 14; fy += 20) {
        for (let x = 0; x < W; x++) if (grid[fy * W + x] === 0) grid[fy * W + x] = 2;
        const shafts = 3 + ((Math.random() * 3) | 0);
        for (let s = 0; s < shafts; s++) {
          const sx = (W * 0.2 + Math.random() * W * 0.6) | 0, sw = 8 + ((Math.random() * 9) | 0);
          for (let dx = -sw; dx <= sw; dx++) {
            const px = sx + dx;
            if (px > 0 && px < W && grid[fy * W + px] === 2) grid[fy * W + px] = 0;
          }
        }
      }
    }

    function spawnSquad1d8() {
      squadNum++;
      const count = d(8);
      for (let i = 0; i < count; i++) {
        const fac = pick(FACTIONS);
        scavs.push({
          id: nextScavId++, name: fac.name.slice(0, 3) + "-" + nextScavId, fac,
          x: (W / 2 + (Math.random() - 0.5) * 44) | 0, y: 6 + ((Math.random() * 6) | 0),
          dir: Math.random() < 0.5 ? -1 : 1, hp: 8 + d(10), maxHp: 18, ac: 10 + d(6),
          skill: 1 + ((Math.random() * 4) | 0), mut: pick(MUTATIONS), gear: pick(GEAR),
          cd: 0, fallDist: 0, strafeT: 15 + ((Math.random() * 40) | 0),
        });
      }
    }

    function pushLog(x, y, text, color) { logs.push({ x, y, text, color, life: 42 }); if (logs.length > 18) logs.shift(); }
    function isSolid(x, y) { if (x < 0 || x >= W || y >= H) return true; if (y < 0) return false; const c = grid[y * W + x]; return c === 1 || c === 2 || c === 3; }

    function step() {
      if (document.hidden && !opts.alwaysRun) return;
      if (scavs.length < 4) spawnSquad1d8();
      for (let i = scavs.length - 1; i >= 0; i--) {
        const s = scavs[i];
        if (s.cd > 0) s.cd--;
        if (!isSolid(s.x, s.y + 1)) {
          s.y += 1; s.fallDist++;
          if (Math.random() < 0.25 && !isSolid(s.x + s.dir, s.y)) s.x += s.dir;
        } else {
          if (s.fallDist >= 18) {
            const roll = d(20);
            if (roll + s.skill >= 11) pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC11 LAND`, "#21cbc2");
            else { s.hp -= 2; pushLog(s.x, s.y - 6, `${roll}+${s.skill} FALL -2`, "#ff3b30"); }
          }
          s.fallDist = 0;
          if (--s.strafeT <= 0) { s.dir = Math.random() < 0.5 ? -1 : 1; s.strafeT = 20 + ((Math.random() * 50) | 0); }
          if (!isSolid(s.x + s.dir, s.y)) s.x += s.dir; else s.dir *= -1;
        }
        if (s.y >= H - 4) { pushLog(s.x, H - 10, `${s.name} DEEP`, "#d9ff3b"); scavs.splice(i, 1); continue; }
        if (s.cd <= 0) {
          for (let j = scavs.length - 1; j >= 0; j--) {
            if (i === j) continue;
            const o = scavs[j];
            if (Math.abs(o.x - s.x) > 7 || Math.abs(o.y - s.y) > 4) continue;
            const hostile = s.fac.hostileTo.includes(o.fac.name) || o.fac.hostileTo.includes(s.fac.name);
            const roll = d(20), tot = roll + s.skill;
            if (hostile) {
              if (tot >= o.ac) { o.hp -= 2 + d(4); pushLog(o.x, o.y - 6, `${roll}+${s.skill} AC${o.ac} HIT!`, "#ff3b30"); }
              else pushLog(o.x, o.y - 6, `${roll}+${s.skill} AC${o.ac} MISS`, "#d4cebe");
            } else {
              if (tot >= 12) { o.hp = Math.min(o.maxHp, o.hp + 2); pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC12 +2HP`, "#21cbc2"); }
              else pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC12 NO`, "#888");
            }
            s.cd = 28; break;
          }
        }
        if (s.hp <= 0) { if (s.x > 0 && s.x < W && s.y > 0 && s.y < H) grid[s.y * W + s.x] = 4; pushLog(s.x, s.y - 4, `${s.name} RIP`, "#d82d22"); scavs.splice(i, 1); }
      }
      ctx.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = grid[y * W + x];
        if (!c) continue;
        ctx.fillStyle = c === 1 ? "rgba(8,10,12,0.72)" : c === 2 ? "#525e63" : c === 3 ? "#dce6ea" : "#8c1814";
        ctx.fillRect(x, y, 1, 1);
      }
      scavs.forEach((s) => {
        ctx.fillStyle = "#080807"; ctx.fillRect(s.x - 1, s.y - 3, 4, 4);
        ctx.fillStyle = s.fac.color; ctx.fillRect(s.x, s.y - 2, 2, 3);
        ctx.fillStyle = "#fff"; ctx.fillRect(s.dir > 0 ? s.x + 1 : s.x, s.y - 2, 1, 1);
      });
      ctx.font = "7px Silkscreen, monospace"; ctx.textAlign = "center";
      for (let k = logs.length - 1; k >= 0; k--) {
        const lg = logs[k]; lg.life--; lg.y -= 0.14;
        if (lg.life <= 0) { logs.splice(k, 1); continue; }
        ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillText(lg.text, (lg.x | 0) + 1, (lg.y | 0) + 1);
        ctx.fillStyle = lg.color; ctx.fillText(lg.text, lg.x | 0, lg.y | 0);
      }
      if (typeof opts.onTick === "function") opts.onTick({ scavs, logs, squadNum });
    }
    buildCone(); spawnSquad1d8();
    timer = setInterval(step, 50);
    return { spawnSquad: spawnSquad1d8, regen: () => { scavs = []; logs = []; buildCone(); spawnSquad1d8(); }, stop: () => { if (timer) { clearInterval(timer); timer = null; } } };
  }

  function createPondSim(canvas) {
    const W = 200, H = 112, WATER_Y = 16;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const cls = document.body.className || "", path = window.location.pathname || "/";
    let fishCol = "#ff6b52", crabCol = "#c8b896", plantCol = "#2ca84a", nutCol = "#ffe04a", birdCol = "#ffffff";
    if (cls.includes("room-sand") || path.includes("sand-sword")) { fishCol = "#38d9ff"; crabCol = "#d89b3b"; plantCol = "#34b856"; nutCol = "#ffd866"; }
    else if (cls.includes("room-apathy") || path.includes("the-apathy")) { fishCol = "#ff3b4e"; crabCol = "#96b898"; plantCol = "#34945e"; nutCol = "#e63c4b"; }
    else if (cls.includes("room-lore") || path.includes("/lore")) { fishCol = "#d9ff3b"; crabCol = "#21cbc2"; plantCol = "#a84ce6"; nutCol = "#21cbc2"; }

    const kelp = Array.from({ length: 18 }, () => ({ x: (Math.random() * W) | 0, h: 6 + ((Math.random() * 18) | 0) }));
    const nuts = Array.from({ length: 45 }, () => ({ x: Math.random() * W, y: WATER_Y + Math.random() * (H - WATER_Y - 4) }));
    const fish = Array.from({ length: 12 }, () => ({ x: Math.random() * W, y: WATER_Y + 8 + Math.random() * (H - WATER_Y - 16), vx: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.7), vy: 0, r: 2 + ((Math.random() * 3) | 0), wob: Math.random() * 6.28 }));
    const crabs = Array.from({ length: 6 }, () => ({ x: Math.random() * W, vx: (Math.random() < 0.5 ? -1 : 1) * 0.25 }));
    const birds = Array.from({ length: 2 }, () => ({ x: Math.random() * W, y: 4 + Math.random() * 8, vx: (Math.random() < 0.5 ? -1 : 1) * 0.75 }));
    let t = 0;

    const timer = setInterval(() => {
      if (document.hidden || document.body.dataset.layout === "sea") return;
      t += 0.1; ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(24,52,42,0.28)"; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
      ctx.fillStyle = "rgba(33,203,194,0.45)"; ctx.fillRect(0, WATER_Y, W, 1);
      ctx.fillStyle = plantCol;
      kelp.forEach((k) => { for (let i = 0; i < k.h; i++) ctx.fillRect((k.x + Math.sin(t * 0.6 + i * 0.35)) | 0, H - 1 - i, 1, 1); });
      ctx.fillStyle = nutCol;
      nuts.forEach((n) => { n.y += 0.12; if (n.y >= H - 2) { n.y = WATER_Y + 2; n.x = Math.random() * W; } ctx.fillRect(n.x | 0, n.y | 0, 2, 2); });
      ctx.fillStyle = fishCol;
      fish.forEach((f) => {
        f.wob += 0.16; f.vy = Math.sin(f.wob) * 0.28; f.x += f.vx; f.y += f.vy;
        if (f.x < 4 || f.x > W - 4) f.vx *= -1;
        f.y = Math.max(WATER_Y + 4, Math.min(H - 6, f.y));
        ctx.fillRect((f.x - f.r) | 0, (f.y - 1) | 0, f.r * 2 + 1, 3);
        ctx.fillRect((f.x + (f.vx > 0 ? -f.r - 1 : f.r + 1)) | 0, (f.y - 2) | 0, 1, 5);
      });
      ctx.fillStyle = crabCol;
      crabs.forEach((c) => { c.x += c.vx; if (c.x < 4 || c.x > W - 4) c.vx *= -1; ctx.fillRect((c.x - 2) | 0, H - 3, 5, 2); ctx.fillRect((c.x - 1) | 0, H - 4, 3, 1); });
      ctx.fillStyle = birdCol;
      birds.forEach((b) => { b.x += b.vx; if (b.x < 0) b.x = W; if (b.x > W) b.x = 0; const by = (b.y + Math.sin(t + b.x * 0.1) * 1.5) | 0; ctx.fillRect((b.x - 2) | 0, by, 5, 1); ctx.fillRect((b.x - 2) | 0, by - 1, 1, 1); ctx.fillRect((b.x + 2) | 0, by - 1, 1, 1); });
    }, 45);
    return { stop: () => clearInterval(timer) };
  }

  function initPocketButtons() {
    const els = Array.from(document.querySelectorAll("[data-pocket]"));
    if (!els.length) return;
    const pockets = els.map((el) => {
      el.classList.add("pocket-btn");
      const c = document.createElement("canvas");
      c.className = "pocket-canvas"; c.width = 72; c.height = 26;
      el.insertBefore(c, el.firstChild);
      const kind = el.dataset.pocket;
      const dots = Array.from({ length: 7 }, () => ({ x: Math.random() * 72, y: Math.random() * 26, vx: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.8), vy: (Math.random() - 0.5) * 0.5, hue: (Math.random() * 360) | 0 }));
      return { ctx: c.getContext("2d"), kind, dots, t: Math.random() * 10, hover: false, el };
    });
    pockets.forEach((p) => {
      p.el.addEventListener("mouseenter", () => { p.hover = true; });
      p.el.addEventListener("mouseleave", () => { p.hover = false; });
    });

    setInterval(() => {
      if (document.hidden || document.body.dataset.layout === "sea") return;
      pockets.forEach((p) => {
        const ctx = p.ctx, sp = p.hover ? 2.0 : 1.0;
        p.t += 0.14 * sp;
        ctx.fillStyle = "rgba(8, 10, 10, 0.35)";
        ctx.fillRect(0, 0, 72, 26);

        if (p.kind === "pond") {
          ctx.fillStyle = "#195f28";
          for (let kx = 6; kx < 68; kx += 12) ctx.fillRect((kx + Math.sin(p.t + kx)) | 0, 19, 1, 7);
          ctx.fillStyle = "#00ffaa";
          p.dots.forEach((d) => { d.x = (d.x + d.vx * sp + 72) % 72; d.y = 6 + ((d.y + Math.sin(p.t + d.x * 0.2) * 0.3 + 16) % 16); ctx.fillRect(d.x | 0, d.y | 0, 3, 2); });
        } else if (p.kind === "scav") {
          ctx.fillStyle = "#525e63"; ctx.fillRect(0, 12, 28, 1); ctx.fillRect(42, 12, 30, 1); ctx.fillRect(10, 22, 52, 1);
          p.dots.forEach((d, idx) => { d.x = (d.x + d.vx * sp + 72) % 72; d.y = (d.y + 0.35 * sp) % 25; ctx.fillStyle = idx % 2 ? "#21cbc2" : "#d9ff3b"; ctx.fillRect(d.x | 0, d.y | 0, 2, 3); });
        } else if (p.kind === "meat") {
          p.dots.forEach((d, idx) => { d.x = (d.x + d.vx * 0.7 * sp + 72) % 72; d.y = (d.y + d.vy * sp + 26) % 26; ctx.fillStyle = idx % 3 === 0 ? "#ff2a4b" : idx % 3 === 1 ? "#ffd07d" : "#70e040"; ctx.fillRect(d.x | 0, d.y | 0, 3, 3); });
        } else if (p.kind === "mecha") {
          ctx.fillStyle = "#8a6838"; ctx.fillRect(0, 22, 72, 4);
          p.dots.forEach((d, idx) => { d.x = (d.x + Math.abs(d.vx) * 1.8 * sp) % 72; ctx.fillStyle = idx === 0 ? "#21cbc2" : "#ffee33"; ctx.fillRect(d.x | 0, idx === 0 ? 18 : (12 + (idx % 3) * 3), idx === 0 ? 4 : 3, idx === 0 ? 4 : 1); });
        } else {
          p.dots.forEach((d) => {
            d.x += d.vx * sp; d.y += d.vy * sp; d.hue = (d.hue + 4) % 360;
            if (d.x < 3 || d.x > 69) d.vx *= -1;
            if (d.y < 3 || d.y > 23) d.vy *= -1;
            ctx.strokeStyle = `hsl(${d.hue},100%,65%)`;
            ctx.beginPath(); ctx.moveTo(d.x, d.y - 4); ctx.lineTo(d.x + 4, d.y + 3); ctx.lineTo(d.x - 4, d.y + 3); ctx.closePath(); ctx.stroke();
          });
        }
      });
    }, 68);
  }

  let activeBg = null;
  function startPageBg() {
    if (activeBg) return;
    const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
    if (isTouch || window.innerWidth < 900 || window.location.pathname.startsWith("/sims/")) return;
    const c = document.createElement("canvas");
    c.id = "bg-sim-canvas";
    document.body.insertBefore(c, document.body.firstChild);
    const isRpd = document.body.className.includes("room-rpd") || window.location.pathname.includes("radiopunk");
    activeBg = isRpd ? createRpdScavSim(c) : createPondSim(c);
  }
  function stopPageBg() { if (activeBg) { activeBg.stop(); activeBg = null; } const el = document.getElementById("bg-sim-canvas"); if (el) el.remove(); }

  document.addEventListener("DOMContentLoaded", () => {
    const on = (() => { try { return localStorage.getItem("gp_pond_bg") !== "off"; } catch (_) { return true; } })();
    if (on && document.body.dataset.layout !== "sea") startPageBg();
    initPocketButtons();
    window.addEventListener("gp-pond-toggle", (e) => { if (e.detail) startPageBg(); else stopPageBg(); });
  });

  return { createRpdScavSim, createPondSim };
})();
'''
FEED_WEB_JS = r'''// assets/js/feed-web.js
(function () {
  const TEX_MAP = {
    gold: "var(--tex-gold)", tribal: "var(--tex-tribal)", muscle: "var(--tex-muscle)",
    moldy: "var(--tex-moldy)", sand: "var(--tex-sand)", shadow: "var(--tex-shadow)",
    shag: "var(--tex-shag)", trim: "var(--tex-trim)", fir: "var(--tex-fir)", timber: "var(--tex-timber)",
    dragon: "var(--tex-dragon)", peel: "var(--tex-peel)", snake: "var(--tex-snake)", snow: "var(--tex-snow)",
  };
  const TEX_KEYS = Object.keys(TEX_MAP);
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function getTrail() { try { return JSON.parse(localStorage.getItem("gp_taste_trail") || "[]"); } catch (_) { return []; } }
  function recordClick(item) {
    const trail = getTrail();
    trail.unshift({ id: item.id, kind: item.kind, tags: item.tags || [], era: item.lore_era || "" });
    try { localStorage.setItem("gp_taste_trail", JSON.stringify(trail.slice(0, 12))); } catch (_) {}
  }
  function scoreItem(item, trail) {
    if (!trail.length) return 0;
    let score = 0;
    const itemTags = new Set((item.tags || []).map((t) => t.toLowerCase()));
    trail.forEach((tr, idx) => {
      const weight = Math.max(1, 6 - idx);
      if (tr.id === item.id) return;
      if (tr.kind === item.kind) score += weight * 1.5;
      if (tr.era && item.lore_era && tr.era === item.lore_era) score += weight * 2;
      (tr.tags || []).forEach((tg) => { if (itemTags.has(String(tg).toLowerCase())) score += weight * 3; });
    });
    return score;
  }

  async function loadAllFeedItems() {
    const [feedRes, sortedRes, hubRes] = await Promise.allSettled([
      fetch("/data/feed.json", { cache: "no-store" }),
      fetch("/data/sorted_media.json", { cache: "no-store" }),
      fetch("/hub/manifest.json", { cache: "no-store" }),
    ]);
    let items = [];
    const seenImg = new Set();
    if (feedRes.status === "fulfilled" && feedRes.value.ok) {
      (await feedRes.value.json()).forEach((it) => { items.push(it); if (it.image) seenImg.add(String(it.image).toLowerCase()); });
    }
    if (sortedRes.status === "fulfilled" && sortedRes.value.ok) {
      (await sortedRes.value.json()).forEach((it) => {
        if (!it.image || !seenImg.has(String(it.image).toLowerCase())) {
          items.push(it); if (it.image) seenImg.add(String(it.image).toLowerCase());
        }
      });
    }
    if (hubRes.status === "fulfilled" && hubRes.value.ok) {
      const man = await hubRes.value.json();
      (man.art_pics || []).forEach((art, idx) => {
        const p = String(art.path || "");
        if (!p || seenImg.has(p.toLowerCase())) return;
        items.push({ id: "hub-" + idx, title: art.name || "Untitled Art", kind: "art", tags: ["art-hub"].concat(art.tags || []), posted_at: art.date || "2026-12-25", lore_year: art.lore_year || null, lore_era: art.lore_era || "", image: p, url: "/hub/", body: art.note || "Archived in the Art Hub.", pin_style: "dragon" });
      });
    }
    return items.map((it, i) => Object.assign({ pin_style: TEX_KEYS[i % TEX_KEYS.length] }, it));
  }

  function ensureModal() {
    let back = document.getElementById("gp-reader-modal");
    if (back) return back;
    back = document.createElement("div");
    back.id = "gp-reader-modal"; back.className = "gp-modal-back";
    back.innerHTML = `<div class="gp-modal-box"><div class="gp-modal-in"><button class="gp-modal-close" type="button">CLOSE [X]</button><div id="gp-modal-body"></div></div></div>`;
    document.body.appendChild(back);
    back.querySelector(".gp-modal-close").addEventListener("click", () => back.classList.remove("is-open"));
    back.addEventListener("click", (e) => { if (e.target === back) back.classList.remove("is-open"); });
    return back;
  }

  function openItemReader(item, allItems) {
    recordClick(item);
    const modal = ensureModal();
    const related = allItems.filter((x) => x.id !== item.id).map((x) => ({ item: x, s: scoreItem(x, [{ id: item.id, kind: item.kind, tags: item.tags, era: item.lore_era }]) })).sort((a, b) => b.s - a.s).slice(0, 3).map((r) => r.item);
    const bodyEl = modal.querySelector("#gp-modal-body");
    const imgHtml = item.image ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" style="border:3px solid #000;margin:10px 0;max-height:360px;object-fit:contain;" />` : "";
    const ext = item.external || String(item.url || "").startsWith("http") ? ' target="_blank" rel="noopener"' : "";
    const jumpBtn = item.url ? `<a class="pin-open-btn" style="display:inline-block;margin-top:8px;" href="${esc(item.url)}"${ext}>Go To Page &rarr;</a>` : "";
    const loreTag = item.lore_year !== null && item.lore_year !== undefined ? `<span class="pin-badge is-lore">LORE YEAR: ${esc(item.lore_year)}</span>` : "";
    bodyEl.innerHTML = `<div class="pin-badges"><span class="pin-badge">${esc(item.kind || "post")}</span>${loreTag}<span class="pin-badge">POSTED ${esc(item.posted_at || "")}</span></div><h2 style="font-family:var(--poster);font-size:2rem;text-transform:uppercase;margin:0 0 8px;">${esc(item.title)}</h2>${imgHtml}<p style="font-family:var(--mono);font-size:0.84rem;line-height:1.6;">${esc(item.body || "")}</p>${jumpBtn}<div style="margin-top:16px;border-top:3px solid #000;padding-top:10px;"><strong style="font-family:var(--mono);font-size:0.74rem;">RECOMMENDED NEXT FROM THIS CARD:</strong><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">${related.map((r) => `<button class="feed-pill" type="button" data-rel="${esc(r.id)}">${esc(r.title)}</button>`).join("")}</div></div>`;
    bodyEl.querySelectorAll("[data-rel]").forEach((btn) => btn.addEventListener("click", () => {
      const next = allItems.find((x) => x.id === btn.dataset.rel);
      if (next) openItemReader(next, allItems);
    }));
    modal.classList.add("is-open");
  }

  async function initSpotlight(allItems) {
    const host = document.getElementById("home-featured-picks");
    if (!host) return;
    const picks = allItems.filter((x) => x.featured === true).slice(0, 4);
    host.innerHTML = picks.map((p) => {
      const tex = TEX_MAP[p.pin_style] || "var(--tex-peel)";
      const img = p.image ? `<img class="spot-thumb" src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" onerror="this.remove()" />` : "";
      const ext = p.external || String(p.url || "").startsWith("http") ? ' target="_blank" rel="noopener"' : "";
      return `<a class="spot-card" style="--spot-tex:${tex}" href="${esc(p.url || "/feed/")}"${ext}><div class="spot-card-in">${img}<span class="spot-kicker">${esc(p.kind || "page")} ${p.lore_era ? "// " + esc(p.lore_era) : ""}</span><h3>${esc(p.title)}</h3><p>${esc(p.body || "")}</p></div></a>`;
    }).join("");
  }

  async function initRoomGallery() {
    const host = document.getElementById("room-auto-gallery");
    if (!host) return;
    const bucket = host.dataset.bucket || "";
    try {
      const items = (await (await fetch("/data/sorted_media.json", { cache: "no-store" })).json()).filter((x) => x.bucket === bucket);
      if (!items.length) return;
      host.innerHTML = items.map((it) => `<div class="zine-shot-mat"><img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" onerror="this.parentElement.remove()" /><div class="zine-shot-cap">${esc(it.title)}</div></div>`).join("");
    } catch (_) {}
  }

  async function initMasonryFeed(allItems) {
    const grid = document.getElementById("gp-masonry"), ctrl = document.getElementById("gp-feed-controls");
    if (!grid || !ctrl) return;
    const trailNote = document.getElementById("gp-trail-note"), limit = Number(grid.dataset.limit || 0);
    let sortMode = "trail", filterKind = "all";

    function draw() {
      const trail = getTrail();
      if (trailNote) trailNote.textContent = trail.length ? "Trail active: prioritizing cards matching your recent picks (" + (trail[0].tags || []).slice(0, 3).join(", ") + ")" : "Click any card to teach the local Trail recommendation sort.";
      let list = allItems.slice();
      if (filterKind !== "all") list = list.filter((x) => x.kind === filterKind);
      if (sortMode === "trail") list.sort((a, b) => (scoreItem(b, trail) - scoreItem(a, trail)) || String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else if (sortMode === "newest") list.sort((a, b) => String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else list.sort(() => Math.random() - 0.5);
      if (limit > 0) list = list.slice(0, limit);

      grid.innerHTML = list.map((it) => {
        const sc = scoreItem(it, trail), tex = TEX_MAP[it.pin_style] || "var(--tex-gold)";
        const imgHtml = it.image ? `<div class="pin-media"><img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" onerror="this.parentElement.remove()" /></div>` : "";
        const loreBadge = it.lore_year !== null && it.lore_year !== undefined ? `<span class="pin-badge is-lore">${esc(it.lore_year)}${it.lore_era ? " &middot; " + esc(it.lore_era) : ""}</span>` : "";
        const recBadge = sc >= 4 ? `<span class="pin-badge is-rec">TRAIL MATCH</span>` : "";
        return `<article class="pin-card" style="--pin-tex:${tex}" data-id="${esc(it.id)}"><div class="pin-card-in">${imgHtml}<div class="pin-badges"><span class="pin-badge">${esc(it.kind || "post")}</span>${loreBadge}${recBadge}</div><h3>${esc(it.title)}</h3><p>${esc(it.body || "")}</p><div class="pin-foot"><span>POSTED ${esc(it.posted_at || "")}</span><button class="pin-open-btn" type="button">Open &rarr;</button></div></div></article>`;
      }).join("");

      grid.querySelectorAll(".pin-open-btn, .pin-card h3").forEach((el) => el.addEventListener("click", () => {
        const item = allItems.find((x) => x.id === el.closest(".pin-card").dataset.id);
        if (item) openItemReader(item, allItems);
      }));
    }

    const kinds = ["all", "game", "art", "blog", "lore", "tool"];
    ctrl.innerHTML = `<div class="feed-btn-row">${kinds.map((k) => `<button class="feed-pill${k === filterKind ? " is-active" : ""}" data-fk="${k}" type="button">${k}</button>`).join("")}</div><div class="feed-btn-row"><button class="feed-pill is-active" data-sm="trail" type="button">Trail (For You)</button><button class="feed-pill" data-sm="newest" type="button">Newest</button><button class="feed-pill" data-sm="shuffle" type="button">Shuffle</button></div>`;
    ctrl.querySelectorAll("[data-fk]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-fk]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); filterKind = b.dataset.fk; draw(); }));
    ctrl.querySelectorAll("[data-sm]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-sm]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); sortMode = b.dataset.sm; draw(); }));
    draw();
  }

  async function initTimeline(allItems) {
    const tl = document.getElementById("wa-timeline");
    if (!tl) return;
    const dated = allItems.filter((x) => x.lore_year !== null && x.lore_year !== undefined && x.lore_year !== "").sort((a, b) => Number(a.lore_year) - Number(b.lore_year));
    if (!dated.length) { tl.innerHTML = '<p class="muted-note">Add "lore_year": 2033 to any post in data/feed.json to pin it here.</p>'; return; }
    tl.innerHTML = dated.map((it, i) => {
      const side = i % 2 === 0 ? "is-left" : "is-right", tex = TEX_MAP[it.pin_style] || "var(--tex-gold)";
      return `<article class="wa-event ${side}" style="--ev-tex:${tex}"><div class="wa-event-in"><div class="wa-dates"><span class="wa-lore-date">IN-UNIVERSE: ${esc(it.lore_year)} ${it.lore_era ? "// " + esc(it.lore_era) : ""}</span><span class="wa-real-date">POSTED: ${esc(it.posted_at || "")}</span></div><h3>${esc(it.title)}</h3><p>${esc(it.body || "")}</p><button class="pin-open-btn" data-tl-id="${esc(it.id)}" type="button">Open Card &rarr;</button></div></article>`;
    }).join("");
    tl.querySelectorAll("[data-tl-id]").forEach((btn) => btn.addEventListener("click", () => {
      const item = allItems.find((x) => x.id === btn.dataset.tlId);
      if (item) openItemReader(item, allItems);
    }));
  }

  async function initGifBar() {
    const bar = document.getElementById("y2k-gif-bar");
    if (!bar) return;
    try {
      const gifs = await (await fetch("/data/gifs.json", { cache: "no-store" })).json();
      if (!gifs.length) return;
      const html = gifs.map((g, i) => `<img class="y2k-sticker-gif" style="--rot:${((i % 5) - 2) * 2.2}deg" src="${esc(g)}" alt="Sticker" loading="lazy" />`).join("");
      bar.insertAdjacentHTML("afterbegin", html);
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", async () => {
    initGifBar();
    initRoomGallery();
    const allItems = await loadAllFeedItems();
    initSpotlight(allItems);
    initMasonryFeed(allItems);
    initTimeline(allItems);
  });
})();
'''

RPD_STANDALONE_SIM_HTML = r'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Radiopunk: Descent — Pixel Scav Sim // Grit &amp; Pigment</title>
  <link rel="icon" type="image/png" href="/assets/ui/gp_logo.png" />
  <link href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #07090a; color: #f2ede2; font-family: "Silkscreen", monospace; overflow: hidden; height: 100vh; display: flex; flex-direction: column; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 14px; background: #0e1012; border-bottom: 3px solid #21cbc2; font-size: 11px; }
    button, a { font-family: inherit; font-size: 11px; padding: 4px 10px; border: 2px solid #000; background: #d9ff3b; color: #080807; cursor: pointer; text-decoration: none; font-weight: 700; }
    button:hover, a:hover { background: #21cbc2; }
    .stage { position: relative; flex: 1; background: radial-gradient(circle at 50% 10%, #152124, #050607); }
    canvas { width: 100%; height: 100%; display: block; image-rendering: pixelated; }
    .hud { position: absolute; left: 10px; bottom: 10px; background: rgba(8,8,7,0.85); border: 2px solid #21cbc2; padding: 6px 10px; font-size: 10px; max-width: 500px; pointer-events: none; }
  </style>
</head>
<body>
  <header>
    <span>RADIOPUNK: DESCENT // INVERTED CONE d20 SCAV SIM</span>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button id="btn-squad" type="button">+ Spawn 1d8 Squad</button>
      <button id="btn-regen" type="button">Regen Cone</button>
      <a href="/games/radiopunk-descent/">Back to RPD Room</a>
    </div>
  </header>
  <div class="stage">
    <canvas id="sim"></canvas>
    <div class="hud" id="hud">Booting Frozen Hate breach...</div>
  </div>
  <script src="/assets/js/bg-sims.js"></script>
  <script>
    const hud = document.getElementById("hud");
    const sim = window.GP_SIMS.createRpdScavSim(document.getElementById("sim"), {
      alwaysRun: true,
      onTick: function (st) {
        const sample = st.scavs.slice(0, 3).map(s => `${s.name}(${s.fac.name} HP${s.hp} AC${s.ac} [${s.mut}/${s.gear}])`).join(" | ");
        hud.textContent = `SQUAD #${st.squadNum} · ACTIVE SCAVS: ${st.scavs.length} · ${sample}`;
      }
    });
    document.getElementById("btn-squad").addEventListener("click", () => sim.spawnSquad());
    document.getElementById("btn-regen").addEventListener("click", () => sim.regen());
  </script>
</body>
</html>
'''

PLAYGROUND_BODY = r'''
  <div class="page-wrap">
    <div class="page-head">
      <h1>Y2K Playground, Synth &amp; Python Shenanigans</h1>
      <span class="muted-note">GIF desk &middot; RPD d20 Sim &middot; Pastel Triangles &middot; Omni Morpher Web &middot; Synth &middot; Python Drops</span>
    </div>

    <div class="pg-tabs" role="tablist">
      <button class="pg-tab-btn is-active" type="button" data-tab="tab-gifs">1. GIF &amp; Texture Board</button>
      <button class="pg-tab-btn" type="button" data-tab="tab-rpd">2. RPD d20 Scav Sim</button>
      <button class="pg-tab-btn" type="button" data-tab="tab-triangles">3. Pastel Triangles (py port)</button>
      <button class="pg-tab-btn" type="button" data-tab="tab-omni">4. Omni Morpher Web (py port)</button>
      <button class="pg-tab-btn" type="button" data-tab="tab-synth">5. Web Synth Deck</button>
      <button class="pg-tab-btn" type="button" data-tab="tab-py">6. Python Shenanigans</button>
    </div>

    <section id="tab-gifs" class="pg-panel is-active">
      <div class="feed-controls">
        <div class="feed-btn-row" id="pg-tile-btns"></div>
        <div class="feed-btn-row">
          <button class="feed-pill" id="pg-clear-btn" type="button">Clear Board</button>
          <button class="feed-pill is-nsfw-btn" id="pg-chaos-btn" type="button">Scatter Random GIFs!</button>
        </div>
      </div>
      <div id="pg-gif-tray" class="y2k-gif-bar" style="background:rgba(8,8,7,0.82);border:3px solid #000;margin-bottom:16px;">
        <span class="muted-note">Drop .gif files in <code>assets/gifs/</code> or <code>media_drop/gifs/</code> and run <code>python build_site.py</code>!</span>
      </div>
      <div id="pg-stage" class="pg-stage">
        <div style="background:rgba(8,8,7,0.85);color:var(--acid);display:inline-block;padding:6px 10px;border:2px solid #000;font-family:var(--mono);font-size:0.78rem;font-weight:900;">
          DRAG STICKERS ANYWHERE &middot; DOUBLE-CLICK TO REMOVE &middot; CLICK TEXTURES ABOVE TO SWAP WALLPAPER
        </div>
      </div>
    </section>

    <section id="tab-rpd" class="pg-panel">
      <div class="play-cab">
        <div class="play-cab-bar">
          <span>RADIOPUNK: DESCENT // INVERTED CONE d20 SCAV SIMULATOR</span>
          <a class="y2k-stamp-pill is-acid" href="/sims/radiopunk-bg.html" target="_blank" rel="noopener">Open Fullscreen Standalone Sim &rarr;</a>
        </div>
        <iframe class="play-frame" src="/sims/radiopunk-bg.html" title="Radiopunk Scav Simulator"></iframe>
      </div>
    </section>

    <section id="tab-triangles" class="pg-panel">
      <div class="feed-controls">
        <div class="feed-btn-row">
          <button class="feed-pill" id="tri-add" type="button">[A] Add Triangle</button>
          <button class="feed-pill" id="tri-freeze" type="button">[S] Stamp One to Trail</button>
          <button class="feed-pill" id="tri-pause" type="button">[SPACE] Pause</button>
          <button class="feed-pill is-nsfw-btn" id="tri-reset" type="button">[R] Reset</button>
        </div>
        <span class="muted-note">Browser port of <code>triangles1c.py</code> (Pastel Triangle Dreams)</span>
      </div>
      <canvas id="tri-canvas" class="pg-canvas-box"></canvas>
    </section>

    <section id="tab-omni" class="pg-panel">
      <div class="feed-controls">
        <div class="feed-btn-row">
          <button class="feed-pill" data-om-mode="1" type="button">Low</button>
          <button class="feed-pill is-active" data-om-mode="2" type="button">Medium</button>
          <button class="feed-pill" data-om-mode="3" type="button">High</button>
          <button class="feed-pill" id="om-rev" type="button">Reverse Universe</button>
          <button class="feed-pill" id="om-dna" type="button">Randomize DNA</button>
          <button class="feed-pill is-nsfw-btn" id="om-mic" type="button">Mic Reactive: OFF</button>
        </div>
        <span class="muted-note" id="om-hud">Browser feedback port of <code>omni7.py</code> (connected to Synth Lab audio!)</span>
      </div>
      <canvas id="om-canvas" class="pg-canvas-box"></canvas>
    </section>

    <section id="tab-synth" class="pg-panel">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-peel);">
        <div class="zine-scrap-in">
          <h3>Web Synth Deck (Drives Omni Morpher Too!)</h3>
          <p>Click keys or toggle the drone loop below. Audio output routes straight to your speakers AND pulses Omni Morpher Web in Tab 4.</p>
          <div class="feed-btn-row" style="margin:10px 0;">
            <button class="feed-pill is-active" data-wave="sawtooth" type="button">Sawtooth</button>
            <button class="feed-pill" data-wave="square" type="button">Square</button>
            <button class="feed-pill" data-wave="triangle" type="button">Triangle</button>
            <button class="feed-pill" data-wave="sine" type="button">Sub Sine</button>
            <button class="feed-pill is-nsfw-btn" id="syn-drone" type="button">Auto Arp Drone: OFF</button>
          </div>
          <div class="synth-keys" id="syn-keys"></div>
          <label style="font-weight:900;">Filter Cutoff: <input id="syn-cutoff" type="range" min="120" max="4200" value="1400" /></label>
        </div>
      </div>
    </section>

    <section id="tab-py" class="pg-panel">
      <p class="gp-slam-sub">Drop shareable <code>.py</code> scripts into <code>python_drop/</code> and run <code>python build_site.py</code> to auto-extract imports, docstrings, classes, and download cards. <a href="/shenanigans/" style="color:var(--cyan);">Open dedicated /shenanigans/ page &rarr;</a></p>
      <div id="py-list" class="g-rack"></div>
    </section>
  </div>

  <script>
  document.addEventListener("DOMContentLoaded", async function () {
    function openTab(tabId) {
      if (!document.getElementById(tabId)) return;
      document.querySelectorAll(".pg-tab-btn").forEach(b => b.classList.toggle("is-active", b.dataset.tab === tabId));
      document.querySelectorAll(".pg-panel").forEach(p => p.classList.toggle("is-active", p.id === tabId));
    }
    document.querySelectorAll(".pg-tab-btn").forEach(btn => btn.addEventListener("click", () => openTab(btn.dataset.tab)));
    if (window.location.hash && window.location.hash.startsWith("#tab-")) openTab(window.location.hash.slice(1));

    const stage = document.getElementById("pg-stage"), tileBtns = document.getElementById("pg-tile-btns"), tray = document.getElementById("pg-gif-tray");
    let gifs = [];
    try {
      const tiles = await (await fetch("/data/tileables.json", { cache: "no-store" })).json();
      tileBtns.innerHTML = tiles.map(t => `<button class="feed-pill" type="button" data-tex="${t}">${decodeURIComponent(t.split("/").pop()).replace(/\.[^.]+$/, "")}</button>`).join("");
      tileBtns.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
        stage.style.backgroundImage = 'url("' + b.dataset.tex + '")';
        stage.style.backgroundSize = b.dataset.tex.includes("trimsheet") ? "360px 360px" : "144px 144px";
      }));
    } catch (_) {}
    function spawnGif(src, x, y) {
      const img = document.createElement("img"); img.src = src; img.className = "pg-placed-gif";
      img.style.left = (x ?? (30 + Math.random() * Math.max(40, stage.clientWidth - 200))) + "px";
      img.style.top = (y ?? (45 + Math.random() * Math.max(40, stage.clientHeight - 180))) + "px";
      img.style.transform = "rotate(" + ((Math.random() * 18) - 9).toFixed(1) + "deg)";
      img.draggable = false; let ox = 0, oy = 0, drag = false;
      img.addEventListener("pointerdown", e => { drag = true; img.setPointerCapture(e.pointerId); ox = e.clientX - img.offsetLeft; oy = e.clientY - img.offsetTop; });
      img.addEventListener("pointermove", e => { if (!drag) return; img.style.left = (e.clientX - ox) + "px"; img.style.top = (e.clientY - oy) + "px"; });
      img.addEventListener("pointerup", () => { drag = false; });
      img.addEventListener("dblclick", () => img.remove());
      stage.appendChild(img);
    }
    try {
      gifs = await (await fetch("/data/gifs.json", { cache: "no-store" })).json();
      if (gifs.length) {
        tray.innerHTML = gifs.map(g => `<img class="y2k-sticker-gif" style="cursor:pointer" title="Click to spawn" src="${g}" />`).join("");
        tray.querySelectorAll("img").forEach(im => im.addEventListener("click", () => spawnGif(im.src)));
        gifs.slice(0, 6).forEach(g => spawnGif(g));
      }
    } catch (_) {}
    document.getElementById("pg-clear-btn").addEventListener("click", () => stage.querySelectorAll(".pg-placed-gif").forEach(el => el.remove()));
    document.getElementById("pg-chaos-btn").addEventListener("click", () => { if (gifs.length) for (let i = 0; i < 5; i++) spawnGif(gifs[Math.floor(Math.random() * gifs.length)]); });

    (function () {
      const c = document.getElementById("tri-canvas"), ctx = c.getContext("2d");
      c.width = 800; c.height = 480;
      let tris = [], trails = [], paused = false, fc = 0;
      function makeTri() { const sz = 16 + Math.random() * 16, ang = Math.random() * 6.28, spd = 70 + Math.random() * 120; return { x: 40 + Math.random() * (c.width - 80), y: 40 + Math.random() * (c.height - 80), vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, sz, hue: Math.random() * 360 }; }
      function pts(t) { return [0, 1, 2].map(i => { const a = i * 2.0944 + 0.5236; return [t.x + t.sz * Math.cos(a), t.y + t.sz * Math.sin(a)]; }); }
      function reset(n) { tris = Array.from({ length: n || 3 }, makeTri); trails = []; }
      reset(3);
      document.getElementById("tri-add").addEventListener("click", () => { if (tris.length < 20) tris.push(makeTri()); });
      document.getElementById("tri-freeze").addEventListener("click", () => { if (tris.length) { const idx = (Math.random() * tris.length) | 0; trails.push({ p: pts(tris[idx]), h: tris[idx].hue }); tris.splice(idx, 1); } });
      document.getElementById("tri-pause").addEventListener("click", () => { paused = !paused; });
      document.getElementById("tri-reset").addEventListener("click", () => reset(Math.max(1, tris.length)));
      setInterval(() => {
        if (!document.getElementById("tab-triangles").classList.contains("is-active")) return;
        const dt = 1 / 60;
        if (!paused) {
          fc++;
          tris.forEach(t => {
            if (fc % 2 === 0) { trails.push({ p: pts(t), h: t.hue }); if (trails.length > 1600) trails.shift(); }
            t.x += t.vx * dt; t.y += t.vy * dt; t.hue = (t.hue + 20 * dt) % 360;
            if (t.x < t.sz || t.x > c.width - t.sz) { t.vx *= -1; t.x = Math.max(t.sz, Math.min(c.width - t.sz, t.x)); }
            if (t.y < t.sz || t.y > c.height - t.sz) { t.vy *= -1; t.y = Math.max(t.sz, Math.min(c.height - t.sz, t.y)); }
          });
        }
        ctx.fillStyle = "#0a0a14"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.lineWidth = 2;
        trails.forEach(tr => { ctx.strokeStyle = `hsl(${tr.h},100%,60%)`; ctx.beginPath(); ctx.moveTo(tr.p[0][0], tr.p[0][1]); ctx.lineTo(tr.p[1][0], tr.p[1][1]); ctx.lineTo(tr.p[2][0], tr.p[2][1]); ctx.closePath(); ctx.stroke(); });
        tris.forEach(t => { const p = pts(t); ctx.strokeStyle = `hsl(${t.hue},100%,65%)`; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]); ctx.closePath(); ctx.stroke(); });
      }, 16);
    })();

    let synthPulse = 0, synthBass = 0;
    (function () {
      let ac = null, wave = "sawtooth", droneTimer = null;
      const notes = [110, 130.81, 146.83, 164.81, 196, 220, 261.63, 293.66, 329.63];
      const names = ["A2", "C3", "D3", "E3", "G3", "A3", "C4", "D4", "E4"];
      function playNote(freq, dur) {
        try {
          ac = ac || new (window.AudioContext || window.webkitAudioContext)();
          const osc = ac.createOscillator(), filt = ac.createBiquadFilter(), g = ac.createGain();
          osc.type = wave; osc.frequency.value = freq;
          filt.type = "lowpass"; filt.frequency.value = Number(document.getElementById("syn-cutoff").value || 1400);
          g.gain.setValueAtTime(0.18, ac.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (dur || 0.35));
          osc.connect(filt); filt.connect(g); g.connect(ac.destination);
          osc.start(); osc.stop(ac.currentTime + (dur || 0.35));
          synthPulse = 1.0; synthBass = freq < 180 ? 1.0 : 0.45;
        } catch (_) {}
      }
      const host = document.getElementById("syn-keys");
      host.innerHTML = notes.map((f, idx) => `<button class="synth-key" type="button" data-f="${f}">${names[idx]}</button>`).join("");
      host.querySelectorAll("button").forEach(b => b.addEventListener("click", () => playNote(Number(b.dataset.f), 0.4)));
      document.querySelectorAll("[data-wave]").forEach(b => b.addEventListener("click", () => {
        document.querySelectorAll("[data-wave]").forEach(x => x.classList.remove("is-active"));
        b.classList.add("is-active"); wave = b.dataset.wave;
      }));
      const dBtn = document.getElementById("syn-drone");
      dBtn.addEventListener("click", () => {
        if (droneTimer) { clearInterval(droneTimer); droneTimer = null; dBtn.textContent = "Auto Arp Drone: OFF"; }
        else { let step = 0; dBtn.textContent = "Auto Arp Drone: ON"; droneTimer = setInterval(() => { playNote(notes[(step++ * 3) % notes.length], 0.24); }, 210); }
      });
    })();

    (function () {
      const c = document.getElementById("om-canvas"), ctx = c.getContext("2d");
      c.width = 480; c.height = 270;
      const prev = document.createElement("canvas"); prev.width = c.width; prev.height = c.height;
      const pctx = prev.getContext("2d");
      let mode = 2, dir = 1, dna = Math.random() * 100, hueShift = 0, mx = 0.5, my = 0.5, micOn = false, micAnalyser = null, micData = null;
      const tris = Array.from({ length: 7 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, sz: 14 + Math.random() * 16, rot: Math.random() * 6.28, hue: Math.random() * 360 }));
      const parts = Array.from({ length: 48 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, r: 2 + Math.random() * 4, hue: Math.random() * 360 }));
      c.addEventListener("mousemove", e => { const r = c.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; });
      document.querySelectorAll("[data-om-mode]").forEach(b => b.addEventListener("click", () => {
        document.querySelectorAll("[data-om-mode]").forEach(x => x.classList.remove("is-active"));
        b.classList.add("is-active"); mode = Number(b.dataset.omMode);
      }));
      document.getElementById("om-rev").addEventListener("click", () => { dir *= -1; });
      document.getElementById("om-dna").addEventListener("click", () => { dna = Math.random() * 1000; hueShift = Math.random() * 360; });
      const micBtn = document.getElementById("om-mic");
      micBtn.addEventListener("click", async () => {
        if (micOn) { micOn = false; micBtn.textContent = "Mic Reactive: OFF"; return; }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          micAnalyser = ac.createAnalyser(); micAnalyser.fftSize = 256;
          ac.createMediaStreamSource(stream).connect(micAnalyser);
          micData = new Uint8Array(micAnalyser.frequencyBinCount);
          micOn = true; micBtn.textContent = "Mic Reactive: ON";
        } catch (_) {}
      });

      setInterval(() => {
        if (!document.getElementById("tab-omni").classList.contains("is-active")) return;
        synthPulse *= 0.85; synthBass *= 0.88;
        let audioAmp = synthPulse;
        if (micOn && micAnalyser && micData) {
          micAnalyser.getByteFrequencyData(micData);
          let sum = 0; for (let i = 0; i < 24; i++) sum += micData[i];
          audioAmp = Math.max(audioAmp, (sum / (24 * 255)) * 1.6);
        }
        const inten = mode === 1 ? 0.3 : mode === 2 ? 0.68 : 1.0;
        hueShift = (hueShift + (0.6 + audioAmp * 3.0) * dir) % 360;
        pctx.clearRect(0, 0, c.width, c.height); pctx.drawImage(c, 0, 0);
        ctx.fillStyle = `rgba(6, 6, 12, ${0.18 - inten * 0.09})`; ctx.fillRect(0, 0, c.width, c.height);
        ctx.save(); ctx.translate(c.width * mx, c.height * my);
        const zoom = 1.0 + (0.015 + audioAmp * 0.035) * dir * inten;
        ctx.scale(zoom, zoom); ctx.rotate((0.012 + Math.sin(dna) * 0.015) * dir * inten);
        ctx.globalAlpha = 0.82 + inten * 0.12; ctx.drawImage(prev, -c.width * mx, -c.height * my); ctx.restore();
        const t = performance.now() * 0.001 * dir;
        for (let k = 0; k < 28; k++) {
          const ang = t * 1.2 + k * 0.45 + dna, rad = (40 + (k * 4) + audioAmp * 55) % 140;
          ctx.fillStyle = `hsla(${(hueShift + k * 14) % 360},100%,62%,${0.45 + inten * 0.4})`;
          ctx.fillRect(c.width * 0.5 + Math.cos(ang) * rad * 1.4, c.height * 0.5 + Math.sin(ang * 1.3) * rad, 3, 3);
        }
        const dt = 0.033;
        tris.forEach(tr => {
          tr.x += tr.vx * dt * dir; tr.y += tr.vy * dt * dir; tr.rot += 1.8 * dt; tr.hue = (tr.hue + 40 * dt + audioAmp * 12) % 360;
          if (tr.x < tr.sz || tr.x > c.width - tr.sz) tr.vx *= -1;
          if (tr.y < tr.sz || tr.y > c.height - tr.sz) tr.vy *= -1;
          ctx.strokeStyle = `hsl(${(tr.hue + hueShift) % 360},100%,65%)`; ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 3; i++) { const a = tr.rot + i * 2.0944; const px = tr.x + tr.sz * Math.cos(a), py = tr.y + tr.sz * Math.sin(a); i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
          ctx.closePath(); ctx.stroke();
        });
        parts.forEach(pt => {
          pt.x += pt.vx * dt * (1 + audioAmp) * dir; pt.y += pt.vy * dt * (1 + audioAmp) * dir;
          if (pt.x < 4 || pt.x > c.width - 4) pt.vx *= -1;
          if (pt.y < 4 || pt.y > c.height - 4) pt.vy *= -1;
          ctx.fillStyle = `hsl(${(pt.hue + hueShift) % 360},100%,60%)`;
          ctx.fillRect(pt.x - pt.r, pt.y - pt.r, pt.r * 2, pt.r * 2);
        });
      }, 33);
    })();

    try {
      const list = await (await fetch("/data/python_shenanigans.json", { cache: "no-store" })).json();
      const host = document.getElementById("py-list");
      if (!list.length) {
        host.innerHTML = '<p class="muted-note">No scripts in <code>python_drop/</code> yet. Drop .py files there and re-run <code>python build_site.py</code>.</p>';
      } else {
        host.innerHTML = list.map(s => `<div class="g-card" style="--gc-tex:var(--tex-peel)"><div class="g-card-in"><div><h3>${s.file}</h3><p>${s.summary}</p><p><strong>Imports:</strong> ${(s.imports || []).join(", ") || "stdlib"}<br /><strong>Classes/Funcs:</strong> ${(s.classes || []).concat(s.functions || []).slice(0, 6).join(", ") || "script"}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><a class="y2k-stamp-pill is-acid" href="${s.download_url}" download>Download .py</a>${s.web_port ? `<a class="y2k-stamp-pill is-cyan" href="${s.web_port}">Open Web Port &rarr;</a>` : ""}</div></div></div>`).join("");
      }
    } catch (_) {}
  });
  </script>
'''

SHENANIGANS_BODY = r'''
  <div class="page-wrap">
    <div class="page-head"><h1>Jackledead Python Shenanigans</h1><span class="muted-note">Auto-parsed .py downloads + live HTML5 browser ports</span></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-peel);"><div class="zine-scrap-in"><h3>Live In-Browser Remakes</h3>Playable HTML5 conversions right on-site: <a href="/playground/#tab-triangles" style="color:var(--blood);font-weight:900;">Pastel Triangles (triangles1c.py)</a> and <a href="/playground/#tab-omni" style="color:var(--blood);font-weight:900;">Omni Morpher Web (omni7.py)</a>.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-dragon);"><div class="zine-scrap-in"><h3>Distribute .py Scripts</h3>Drop shareable Python files into <code>python_drop/</code> and run <code>python build_site.py</code>. Imports, docstrings, classes, and download links build automatically.</div></div>
    </div>
    <div id="sh-list" class="g-rack"></div>
  </div>
  <script>
  document.addEventListener("DOMContentLoaded", async () => {
    try {
      const list = await (await fetch("/data/python_shenanigans.json", { cache: "no-store" })).json();
      const host = document.getElementById("sh-list");
      if (!list.length) { host.innerHTML = '<p class="muted-note">Drop .py scripts into <code>python_drop/</code> and run <code>python build_site.py</code> to list downloadable Python files here.</p>'; return; }
      host.innerHTML = list.map(s => `<div class="g-card" style="--gc-tex:var(--tex-trim)"><div class="g-card-in"><div><h3>${s.file}</h3><p>${s.summary}</p><p><strong>Imports:</strong> ${(s.imports || []).join(", ") || "stdlib"}<br /><strong>Symbols:</strong> ${(s.classes || []).concat(s.functions || []).slice(0, 6).join(", ") || "script"}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><a class="y2k-stamp-pill is-acid" href="${s.download_url}" download>Download .py</a>${s.web_port ? `<a class="y2k-stamp-pill is-cyan" href="${s.web_port}">Web Port &rarr;</a>` : ""}</div></div></div>`).join("");
    } catch (_) {}
  });
  </script>
'''

INDEX_BODY = r'''
  <section class="gp-ochre-crown">
    <div class="gp-crown-emblem">
      <span class="gp-crown-glyph">GP</span>
      <img src="/assets/ui/gp_logo.png" alt="Grit & Pigment"
           onload="this.parentElement.classList.add('has-real-logo');var g=this.parentElement.querySelector('.gp-crown-glyph');if(g)g.style.display='none';"
           onerror="this.remove()" />
    </div>
  </section>

  <div class="gp-banner-zone">
    <div class="gp-marker-card">
      <a class="gp-marker-img-link" href="https://jackledead.itch.io/" target="_blank" rel="noopener">
        <img class="gp-marker-img" src="/assets/ui/banner_marker.png" alt="Marshall Hiatt — Grit & Pigment LLC"
             onload="var c=this.closest('.gp-marker-card');c.classList.add('has-marker-img');c.querySelectorAll('.gp-marker-name,.gp-marker-roles,.gp-marker-bottom').forEach(function(el){el.style.display='none';});"
             onerror="this.parentElement.remove()" />
      </a>
      <h1 class="gp-marker-name">Marshall Hiatt</h1>
      <div class="gp-marker-roles">Owner<br />Artist<br />Developer</div>
      <div class="gp-marker-bottom">
        <a class="gp-bracket-link" href="https://jackledead.itch.io/" target="_blank" rel="noopener">[[ jackledead.itch.io ]]</a>
        <span>Grit &amp; Pigment LLC</span>
      </div>
    </div>
  </div>

  <div class="y2k-marquee-wrap" aria-hidden="true">
    <div class="y2k-marquee-track">
      <span>GRIT &amp; PIGMENT 2026</span>
      <span>PLAY MEAT POND, MEAT PIXELS &amp; PICKXEL MECHA IN-BROWSER</span>
      <span>NO COMMISSIONS // TIP ON ITCH.IO</span>
      <span>OUROBOROS BOX: APATHY // RADIOPUNK // SAND SWORD</span>
      <span>PYTHON SHENANIGANS + OMNI MORPHER + SYNTH LAB</span>
      <span>GRIT &amp; PIGMENT 2026</span>
      <span>PLAY MEAT POND, MEAT PIXELS &amp; PICKXEL MECHA IN-BROWSER</span>
    </div>
  </div>

  <div id="y2k-gif-bar" class="y2k-gif-bar">
    <a class="y2k-stamp-pill is-red" data-pocket="mecha" href="/games/play/pickxel-mecha/"><span class="pocket-label">PLAY PICKXEL MECHA &rarr;</span></a>
    <a class="y2k-stamp-pill is-cyan" data-pocket="pond" href="/games/play/meat-pond/"><span class="pocket-label">PLAY MEAT POND &rarr;</span></a>
    <a class="y2k-stamp-pill is-pink" data-pocket="meat" href="/games/play/meat-pixels/"><span class="pocket-label">PLAY MEAT PIXELS &rarr;</span></a>
    <a class="y2k-stamp-pill is-acid" data-pocket="triangles" href="/playground/"><span class="pocket-label">Y2K PLAYGROUND &rarr;</span></a>
  </div>

  <section class="gp-spotlight-wrap" aria-label="Chosen Articles & Pages">
    <div id="home-featured-picks" class="gp-spotlight-grid"></div>
  </section>

  <div class="gp-tape" aria-hidden="true">
    <span class="gp-tape-cut">/// OUROBOROS BOX /// THE APATHY /// RADIOPUNK: DESCENT /// SAND SWORD ///</span>
  </div>

  <section class="gp-ouroboros-wall">
    <div class="gp-inner">
      <h2 class="gp-slam-head">The Ouroboros Box</h2>
      <p class="gp-slam-sub">Three connected epochs. Two forks from Radiopunk: Descent + separate browser micro-lite.</p>
      <div id="home-ouroboros" class="gp-box-grid"></div>
    </div>
  </section>

  <section class="gp-feed-band">
    <h2 class="gp-slam-head">Chaos Scrapbook Feed</h2>
    <p id="gp-trail-note" class="gp-slam-sub">Click any card to teach the local Trail recommendation sort.</p>
    <div id="gp-feed-controls" class="feed-controls"></div>
    <div id="gp-masonry" class="pin-masonry" data-limit="9"></div>
    <p style="text-align:right;margin-top:6px;"><a class="y2k-stamp-pill is-acid" href="/feed/">Open Full Feed &rarr;</a></p>
  </section>

  <section class="gp-floor">
    <div class="gp-flyer">
      <h2>Tools, Tiles &amp; Itch</h2>
      <div id="home-moneymakers" class="gp-moneymaker-list"></div>
    </div>

    <div class="gp-right-stack">
      <div class="gp-crt">
        <div class="gp-crt-screen">
          <h2 class="gp-crt-head" id="report-stamp">&gt; ACTIVE BUILD LOG</h2>
          <div id="home-updates-list"></div>
        </div>
      </div>

      <div id="contact" class="gp-support-slab">
        <img class="gp-mascot-stamp" src="/assets/ui/mascot.png" alt="Mascot" onerror="this.remove()" />
        <div class="gp-support-slab-in">
          <h2>Support &amp;<br />Direct Line</h2>
          <span class="gp-no-comm-stamp">Not Taking Commissions</span>
          <p class="gp-support-copy">No custom slots or freelance hire. Back the games and tools via tips on itch.io or Threadless prints.</p>
          <div class="gp-support-row"><span>Tip on Itch</span><a href="https://jackledead.itch.io/radiopunk-descent" target="_blank" rel="noopener">Radiopunk: Descent &rarr;</a></div>
          <div class="gp-support-row"><span>Tools / Synths</span><a href="https://jackledead.itch.io/synthartia" target="_blank" rel="noopener">SynthArtia</a> / <a href="https://jackledead.itch.io/mandalsand-sand-and-symmetry" target="_blank" rel="noopener">MandalSand</a></div>
          <div class="gp-support-row"><span>Prints &amp; Tees</span><a href="https://gritandpigment.threadless.com/" target="_blank" rel="noopener">Threadless &rarr;</a></div>
          <div class="gp-support-row"><span>Direct Mail</span><a href="mailto:contact@gritandpigment.com">contact@gritandpigment.com</a></div>
          <a class="gp-support-more" href="/contact/">How Tipping Works &rarr;</a>
        </div>
      </div>
    </div>
  </section>

  <div class="gp-portal-strip">
    <a class="gp-portal-btn hub" data-pocket="meat" href="/hub/"><strong class="pocket-title">Art Hub</strong><span>Artwork archive &amp; studies</span></a>
    <a class="gp-portal-btn lore" data-pocket="scav" href="/lore/"><strong class="pocket-title">Timeline</strong><span>World-Anvil dual-date Jackleverse</span></a>
    <a class="gp-portal-btn thread" data-pocket="mecha" href="/games/"><strong class="pocket-title">Games Arcade</strong><span>Meat Pond, Meat Pixels, Pickxel Mecha + Ouroboros</span></a>
    <a class="gp-portal-btn play" data-pocket="triangles" href="/playground/"><strong class="pocket-title">Playground</strong><span>GIFs, Omni Morpher, Synth &amp; Python Shenanigans</span></a>
  </div>
  <script>
  document.addEventListener("DOMContentLoaded", async function () {
    function hEsc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
    try {
      const d = await (await fetch("/data/games.json", { cache: "no-store" })).json();
      document.getElementById("home-ouroboros").innerHTML = (d.ouroboros || []).map(g => {
        const ext = g.external ? ' target="_blank" rel="noopener"' : "";
        const op = g.url ? `<a class="gp-box-item ${hEsc(g.style||"")}" href="${hEsc(g.url)}"${ext}>` : `<div class="gp-box-item ${hEsc(g.style||"")}">`;
        const cl = g.url ? "</a>" : "</div>";
        return `${op}<div><div class="gp-box-num">${hEsc(g.label||"")}</div><h3>${hEsc(g.title)}</h3><p>${hEsc(g.blurb||"")}</p></div><div class="gp-box-action">${hEsc(g.cta||"")}</div>${cl}`;
      }).join("");
      document.getElementById("home-moneymakers").innerHTML = (d.money_makers || []).map(g => {
        const ext = g.external ? ' target="_blank" rel="noopener"' : "";
        return `<a class="gp-mm-row" href="${hEsc(g.url)}"${ext}><span>${hEsc(g.title)}</span><span class="gp-mm-tag">${hEsc(g.tag||"LIVE")}</span></a>`;
      }).join("");
    } catch (_) {}
    try {
      const d = await (await fetch("/data/updates.json", { cache: "no-store" })).json();
      if (d.stamp) document.getElementById("report-stamp").textContent = "> BUILD LOG // " + d.stamp;
      document.getElementById("home-updates-list").innerHTML = (d.items || []).map(it => {
        const p = Math.max(0, Math.min(100, Number(it.percent)||0));
        return `<div class="gp-log-line"><span>${hEsc(it.name)}</span><span>${hEsc(it.status||p+"%")}</span><div class="gp-bar-track"><div class="gp-bar-fill" style="width:${p}%"></div></div></div>`;
      }).join("");
    } catch (_) {}
    try {
      const d = await (await fetch("/data/thebreathingsea.json", { cache: "no-store" })).json();
      let posts = Array.isArray(d) ? d : (d.posts || []), tag = "All";
      function drawSea() {
        const tags = ["All"];
        posts.forEach(p => { const t = p.tag || "Notes"; if (!tags.includes(t)) tags.push(t); });
        const bar = document.getElementById("sea-filters");
        bar.innerHTML = tags.map(t => `<button class="sea-pill${t===tag?" is-active":""}" type="button" data-t="${hEsc(t)}">${hEsc(t)}</button>`).join("");
        bar.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { tag = b.dataset.t; drawSea(); }));
        const vis = tag === "All" ? posts : posts.filter(p => (p.tag || "Notes") === tag);
        document.getElementById("sea-posts").innerHTML = vis.length ? vis.map(p => {
          const paras = String(p.body||"").split(/\n\s*\n/).filter(Boolean).map(l=>`<p>${hEsc(l).replace(/\n/g,"<br />")}</p>`).join("");
          const img = p.image ? `<img src="${hEsc(p.image)}" alt="${hEsc(p.title||"")}" loading="lazy" />` : "";
          return `<article class="sea-post"><p class="sea-post-meta">${hEsc(p.date||"")} &middot; ${hEsc(p.tag||"Notes")}</p><h2>${hEsc(p.title||"Untitled")}</h2>${img}${paras}</article>`;
        }).join("") : '<p style="text-align:center;color:var(--sea-muted);">No posts yet.</p>';
      }
      drawSea();
    } catch (_) {}
  });
  </script>
'''

SEA_BLOCK = r'''  <main id="view-sea" class="sea-shell">
    <header class="sea-header">
      <p class="sea-kicker">Layout B &middot; Journal &amp; Notes</p>
      <h1 class="sea-title">thebreathingsea</h1>
      <p class="sea-subtitle">A quieter tide of studio notes, textiles, sketches, and small observations.</p>
    </header>
    <div id="sea-filters" class="sea-filters"></div>
    <div id="sea-posts"><p style="text-align:center;color:var(--sea-muted);">Loading posts...</p></div>
  </main>
'''

HEAD_LAYOUT_SCRIPT = r'''  <script>
    (function () {
      var q = new URLSearchParams(window.location.search).get("view");
      var saved = "";
      try { saved = localStorage.getItem("gp_layout") || ""; } catch (e) {}
      if (q === "sea" || (q !== "gp" && saved === "sea")) document.body.dataset.layout = "sea";
    })();
  </script>
'''

GAMES_BODY = r'''
  <div class="page-wrap">
    <div class="page-head">
      <h1>Games &amp; Browser Arcade</h1>
      <span class="muted-note">Playable right here in browser + Ouroboros Box + direct itch.io releases</span>
    </div>
    <h2 class="gp-slam-head">Playable In-Browser Right Now</h2>
    <p class="gp-slam-sub">Boot Meat Pond, Meat Pixels, Pickxel Mecha, or OuroborosBoxLite straight in your browser.</p>
    <div id="band-playable" class="arcade-grid"></div>
    <h2 class="gp-slam-head">The Ouroboros Box (Godot 4.7)</h2>
    <p class="gp-slam-sub">Three connected epochs + the separate low-spec 2.5D micro-lite.</p>
    <div id="band-ouroboros" class="gp-box-grid" style="margin-bottom:44px;"></div>
    <h2 class="gp-slam-head">Tools, Tilesets &amp; Shop</h2>
    <div id="band-money" class="g-rack"></div>
    <h2 class="gp-slam-head">More Public Releases &amp; Experiments</h2>
    <div id="band-public" class="g-rack"></div>
    <div id="band-extra-wrap" style="display:none;"><h2 class="gp-slam-head">Newly Activated Pages</h2><div id="band-extra" class="g-rack"></div></div>
  </div>
  <script>
  document.addEventListener("DOMContentLoaded", async () => {
    const TEX = ["var(--tex-peel)", "var(--tex-dragon)", "var(--tex-snake)", "var(--tex-gold)", "var(--tex-tribal)", "var(--tex-muscle)", "var(--tex-moldy)"];
    function gEsc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
    function card(g, idx){
      const ext = g.external ? ' target="_blank" rel="noopener"' : "";
      return `<a class="g-card" style="--gc-tex:${TEX[idx % TEX.length]}" href="${gEsc(g.url)}"${ext}><div class="g-card-in"><div><h3>${gEsc(g.title)}</h3><p>${gEsc(g.blurb||"")}</p></div><span class="g-card-tag">${gEsc(g.tag||"OPEN")}</span></div></a>`;
    }
    try {
      const d = await (await fetch("/data/games.json", { cache: "no-store" })).json();
      document.getElementById("band-playable").innerHTML = (d.playable_web || []).map((g, idx) => {
        const tex = TEX[(idx + 2) % TEX.length];
        const prev = g.thumb ? `<img src="${gEsc(g.thumb)}" alt="${gEsc(g.title)}" loading="lazy" onerror="this.remove()" />` : `<div class="arcade-sim-badge" style="${gEsc(g.badge_style || "background:#111;color:var(--acid);")}">${gEsc(g.badge_text || g.title)}</div>`;
        const itchBtn = g.itch_url ? `<a class="y2k-stamp-pill is-cyan" href="${gEsc(g.itch_url)}" target="_blank" rel="noopener">Itch Page &rarr;</a>` : "";
        const ext = g.external ? ' target="_blank" rel="noopener"' : "";
        return `<article class="arcade-cab" style="--cab-tex:${tex}"><div class="arcade-cab-in"><div class="arcade-screen-preview">${prev}</div><span class="spot-kicker">${gEsc(g.tag || "WEB PLAYABLE")}</span><h3>${gEsc(g.title)}</h3><p>${gEsc(g.blurb || "")}</p><div class="arcade-actions"><a class="y2k-stamp-pill is-acid" href="${gEsc(g.url)}"${ext}>Play Now &rarr;</a>${itchBtn}</div></div></article>`;
      }).join("");
      document.getElementById("band-ouroboros").innerHTML = (d.ouroboros||[]).map(g=>{
        const ext = g.external ? ' target="_blank" rel="noopener"' : "";
        const op = g.url ? `<a class="gp-box-item ${gEsc(g.style||"")}" href="${gEsc(g.url)}"${ext}>` : `<div class="gp-box-item ${gEsc(g.style||"")}">`;
        const cl = g.url ? "</a>" : "</div>";
        return `${op}<div><div class="gp-box-num">${gEsc(g.label||"")}</div><h3>${gEsc(g.title)}</h3><p>${gEsc(g.blurb||"")}</p></div><div class="gp-box-action">${gEsc(g.cta||"")}</div>${cl}`;
      }).join("");
      document.getElementById("band-money").innerHTML = (d.money_makers||[]).map(card).join("");
      document.getElementById("band-public").innerHTML = (d.public_itch||[]).map(card).join("");
    } catch (_) {}
    try {
      const ex = (await (await fetch("/data/live_drafts.json", { cache: "no-store" })).json()).filter(x=>x.show_on_games);
      if (ex.length) { document.getElementById("band-extra-wrap").style.display="block"; document.getElementById("band-extra").innerHTML=ex.map(card).join(""); }
    } catch (_) {}
  });
  </script>
'''

PLAY_MEAT_POND_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Browser Arcade:</span><a class="jv-epoch-pill is-here" href="/games/play/meat-pond/">Meat Pond v27</a><a class="jv-epoch-pill" href="/games/play/meat-pixels/">Meat Pixels v24</a><a class="jv-epoch-pill" href="/games/play/pickxel-mecha/">Pickxel Mecha</a><a class="jv-epoch-pill is-web" href="/games/">All Games &rarr;</a></nav>
    <div class="play-cab"><div class="play-cab-bar"><span>MEAT POND v27: APEX SEASONS // LIVE IN-BROWSER</span><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="y2k-stamp-pill is-acid" type="button" onclick="document.getElementById('game-frame').requestFullscreen()">Fullscreen</button><a class="y2k-stamp-pill is-cyan" href="/games/meat-pond/Meat_Pond_v27.html" target="_blank" rel="noopener">Open Raw Tab &rarr;</a><a class="y2k-stamp-pill is-pink" href="https://jackledead.itch.io/meat-pond" target="_blank" rel="noopener">Tip / Itch Page &rarr;</a></div></div><iframe id="game-frame" class="play-frame" src="/games/meat-pond/Meat_Pond_v27.html" title="Meat Pond v27" allow="microphone"></iframe></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-moldy);"><div class="zine-scrap-in"><h3>How The Pond Works</h3>Abstract pixel fish made of elemental pixels eat each other, plants, or both depending on genetics. They give birth, kill, and die while crabs/shrimp work the floor and birds dive from above. Click &amp; hold if the pond settles into peaceful equilibrium to spawn a shark or predator.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-snake);"><div class="zine-scrap-in"><h3>Seasons &amp; Ecology</h3>Summer is &ldquo;Shark Week&rdquo; (carnivore season). In winter, an ice layer freezes across the top and blocks birds from diving underneath, so they migrate away. Large crabs can get aggressive toward small fish.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-dragon);"><div class="zine-scrap-in"><h3>FAQ: Why the Mic Permission?</h3>Optional music/audio visualizer connecting sound highs and lows to the background fractal and fish movement. You never have to turn on the mic&mdash;it runs locally in your browser, isn&rsquo;t connected to the internet, and saves zero data.</div></div>
    </div>
    <h2 class="gp-slam-head">Screenshots</h2>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="meat-pond"></div>
  </div>
'''

PLAY_MEAT_PIXELS_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Browser Arcade:</span><a class="jv-epoch-pill" href="/games/play/meat-pond/">Meat Pond v27</a><a class="jv-epoch-pill is-here" href="/games/play/meat-pixels/">Meat Pixels v24</a><a class="jv-epoch-pill" href="/games/play/pickxel-mecha/">Pickxel Mecha</a><a class="jv-epoch-pill is-web" href="/games/">All Games &rarr;</a></nav>
    <div class="play-cab"><div class="play-cab-bar"><span>MEAT PIXELS v24: THE MEAT GROWS AND EATS // LIVE IN-BROWSER</span><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="y2k-stamp-pill is-acid" type="button" onclick="document.getElementById('game-frame').requestFullscreen()">Fullscreen</button><a class="y2k-stamp-pill is-cyan" href="/games/meatpixels/" target="_blank" rel="noopener">Open Raw Tab &rarr;</a><a class="y2k-stamp-pill is-pink" href="https://jackledead.itch.io/meat-pixels" target="_blank" rel="noopener">Tip / Itch Page &rarr;</a></div></div><iframe id="game-frame" class="play-frame" src="/games/meatpixels/index.html" title="Meat Pixels v24"></iframe></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-muscle);"><div class="zine-scrap-in"><h3>The Meat Grows And Eats</h3>I am tired, boss. Make the 32 elements do stuff. the meat will win, usually. Fire burns. Xeno infects. Figure it out.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-peel);"><div class="zine-scrap-in"><h3>Modes &amp; Photo Sim</h3>Boot an Empty Canvas, feed a real photo into <strong>Simulate Photo</strong>, spawn <strong>Random Biology</strong>, or trigger <strong>Total War</strong>&mdash;with live weather, temperature, and pixel-scale sliders.</div></div>
    </div>
    <h2 class="gp-slam-head">Screenshots</h2>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="meat-pixels"></div>
  </div>
'''

PLAY_PICKXEL_MECHA_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Browser Arcade:</span><a class="jv-epoch-pill" href="/games/play/meat-pond/">Meat Pond v27</a><a class="jv-epoch-pill" href="/games/play/meat-pixels/">Meat Pixels v24</a><a class="jv-epoch-pill is-here" href="/games/play/pickxel-mecha/">Pickxel Mecha</a><a class="jv-epoch-pill is-web" href="/games/">All Games &rarr;</a></nav>
    <div class="play-cab"><div class="play-cab-bar"><span>PICKXEL MECHA // LIVE IN-BROWSER</span><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="y2k-stamp-pill is-acid" type="button" onclick="document.getElementById('game-frame').requestFullscreen()">Fullscreen</button><a class="y2k-stamp-pill is-cyan" href="/games/pickxel-mecha/" target="_blank" rel="noopener">Open Raw Tab &rarr;</a></div></div><iframe id="game-frame" class="play-frame" src="/games/pickxel-mecha/index.html" title="Pickxel Mecha"></iframe></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-trim);"><div class="zine-scrap-in"><h3>Controls</h3><strong>W / A / S / D</strong> &mdash; Move<br /><strong>Left Mouse</strong> &mdash; Shoot (Hold for auto/turrets)<br /><strong>Right Mouse</strong> &mdash; Melee<br /><strong>M</strong> &mdash; Map &amp; fast travel / traders (WASD on map, E to land/trade)<br /><strong>I</strong> &mdash; Inventory &middot; <strong>G</strong> &mdash; Garage<br /><strong>X</strong> &mdash; Dismount / Mount &middot; <strong>E</strong> &mdash; Interact / Quick Loot<br /><strong>ESC</strong> &mdash; Pause</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-snake);"><div class="zine-scrap-in"><h3>Play Pickxel Mecha Today!</h3>Loot, shoot, and trade, dodge your way to riches and survival. Build up your mecha and have the best hunk a junk in this apocalyptic sci-fi world. Or find the sleekest handmade firearms and mow down your foes while wearing a Thermal Bikini Top and Kevlar Cargo Pants!</div></div>
    </div>
    <h2 class="gp-slam-head">Screenshots</h2>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="pickxel-mecha"></div>
  </div>
'''

OUROBOROS_LITE_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Epoch Spine:</span><a class="jv-epoch-pill" href="/games/sand-sword/">I &middot; Sand Sword</a><a class="jv-epoch-pill" href="/games/the-apathy/">III &middot; The Apathy</a><a class="jv-epoch-pill" href="/games/radiopunk-descent/">IV &middot; Radiopunk: Descent</a><a class="jv-epoch-pill is-here" href="/games/ouroboros-lite/">2.5D Micro Lite</a></nav>
    <div class="zine-room-hero" style="--hero-tex:var(--tex-peel);"><div class="zine-room-hero-in"><span class="zine-stamp">Separate Live Web Port &middot; Godot 3.5</span><h1 class="zine-room-title" style="text-shadow:4px 4px 0 var(--cyan);">Sand &amp; Radio 2.5D Micro Lite</h1><p style="font-family:var(--mono);font-size:0.9rem;color:#e4decb;max-width:65ch;">Low-overhead 2.5D micro-roguelike compiled in Godot 3.5 for Raspberry Pi and instant browser play&mdash;kept distinct from the full <em>Radiopunk: Descent</em> Godot 4.7 project.</p><p style="margin-top:14px;"><a class="y2k-stamp-pill is-cyan" href="https://jackledead.github.io/OuroborosBoxLite/" target="_blank" rel="noopener">Play Live on GitHub Pages &rarr;</a></p></div></div>
    <h2 class="gp-slam-head">Screenshots</h2>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="ouroboros-lite"></div>
  </div>
'''

FEED_PAGE_BODY = r'''
  <div class="page-wrap">
    <div class="page-head"><h1>Scrapbook &amp; Art Feed</h1><span class="muted-note">Pinterest masonry &middot; Blog posts, sorted PNGs/WebPs, screenshots &amp; lore cards</span></div>
    <p id="gp-trail-note" class="gp-slam-sub">Click any card to teach the local Trail recommendation sort.</p>
    <div id="gp-feed-controls" class="feed-controls"></div>
    <div id="gp-masonry" class="pin-masonry"></div>
  </div>
'''

LORE_PAGE_BODY = r'''
  <div class="page-wrap">
    <div class="page-head"><h1>Jackleverse Timeline</h1><span class="muted-note">Dual-Date Spine: In-Universe Year + Real Post Date</span></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-snake);"><div class="zine-scrap-in"><h3>Epoch I // Sand Sword</h3>Post-Atlantis bronze &amp; Silt antiquity. Procedural deity names per run; <em>Apis</em> is a later name given to a nameless Sand Sword god. Playable across 2 levels in <em>The Apathy</em> and its own multiplayer RPG fork.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-fir);"><div class="zine-scrap-in"><h3>Epoch II // 1944&ndash;1960s</h3><em>Wheelrot</em> (Aug 2025 UE5 demo), <em>Renegade: Dieselworldia</em>, <em>The Pact</em>, and <em>Armor &amp; Artillery</em> (Grandpappy&rsquo;s war ledgers on Leo&rsquo;s shelf).</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-moldy);"><div class="zine-scrap-in"><h3>Epoch III // 1999&ndash;2030</h3><em>The Apathy</em>: Vaster Corp (owned by The Red / vampires) seeds Frozen Hate; high-rise closures creep from poles (2004 Weston &rarr; 2030 Neo-Tokyo).</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-trim);"><div class="zine-scrap-in"><h3>Epoch IV // Post-2040</h3><em>Radiopunk: Descent</em> (real-world root fork, Godot Nov 2025): scavengers drop beneath permafrost past Air Pharma &amp; Wakakashira ruins. Separate from <em>OuroborosBoxLite</em>.</div></div>
    </div>
    <h2 class="gp-slam-head">Chronological Feed Pins</h2>
    <p class="gp-slam-sub">Tag any filename with <code>lore2033</code> or add <code>"lore_year": 2033</code> in <code>data/feed.json</code> to pin it here.</p>
    <div id="wa-timeline" class="wa-timeline"></div>
  </div>
'''

CONTACT_BODY = r'''
  <div class="page-wrap">
    <div class="page-head"><h1>Contact &amp; Support</h1><span class="muted-note">No commissions &middot; Support via itch.io tipping &amp; Threadless</span></div>
    <div class="ct-grid">
      <section class="ct-slab" style="transform:rotate(-0.8deg);"><div class="ct-slab-in"><span class="gp-no-comm-stamp">Not Taking Commissions</span><h2 style="font-family:var(--poster);font-size:2.1rem;text-transform:uppercase;margin:4px 0 10px;">How to Tip on Itch.io</h2><p class="gp-support-copy">I am not taking commissions, custom art slots, or freelance hire. Back the games and tools directly via tips on itch.io or physical merch on Threadless.</p><ol class="ct-steps"><li>Open any published game, tool, or tileset directly on itch.io (<a href="https://jackledead.itch.io/radiopunk-descent" target="_blank" rel="noopener">Radiopunk: Descent</a>, <a href="https://jackledead.itch.io/synthartia" target="_blank" rel="noopener">SynthArtia</a>, <a href="https://jackledead.itch.io/mandalsand-sand-and-symmetry" target="_blank" rel="noopener">MandalSand</a>, or <a href="https://jackledead.itch.io/jackleearth-hex-tileset" target="_blank" rel="noopener">JackleEarth</a>).</li><li>Click <strong>Download Now</strong> (pay-what-you-want) or <strong>Buy Now</strong>.</li><li>Add any optional tip amount before checkout.</li><li>Checkout via card or PayPal&mdash;tips go directly toward future builds.</li></ol><p style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px;"><a class="y2k-stamp-pill is-cyan" href="https://jackledead.itch.io/radiopunk-descent" target="_blank" rel="noopener">Tip on Radiopunk: Descent &rarr;</a><a class="y2k-stamp-pill is-acid" href="https://gritandpigment.threadless.com/" target="_blank" rel="noopener">Threadless Shop &rarr;</a></p></div></section>
      <aside class="ct-slab" style="background-image:var(--tex-muscle);box-shadow:9px 9px 0 var(--blood);transform:rotate(1deg);"><img class="gp-mascot-stamp" src="/assets/ui/mascot.png" alt="Mascot" onerror="this.remove()" /><div class="ct-slab-in"><h2 style="font-family:var(--poster);font-size:1.9rem;text-transform:uppercase;margin:0 0 12px;padding-right:70px;">Direct Line</h2><div class="gp-support-row"><span>Mail</span><a href="mailto:contact@gritandpigment.com">contact@gritandpigment.com</a></div><div class="gp-support-row"><span>Itch Catalog</span><a href="https://jackledead.itch.io/" target="_blank" rel="noopener">jackledead.itch.io</a></div><div class="gp-support-row"><span>Shop</span><a href="https://gritandpigment.threadless.com/" target="_blank" rel="noopener">Threadless</a></div><div class="gp-support-row"><span>2.5D Lite</span><a href="/games/ouroboros-lite/">OuroborosBoxLite</a></div></div></aside>
    </div>
  </div>
'''

APATHY_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Epoch Spine:</span><a class="jv-epoch-pill" href="/games/sand-sword/">I &middot; Sand Sword</a><a class="jv-epoch-pill is-here" href="/games/the-apathy/">III &middot; The Apathy</a><a class="jv-epoch-pill" href="/games/radiopunk-descent/">IV &middot; Radiopunk: Descent</a><a class="jv-epoch-pill is-web" href="/lore/">Timeline &rarr;</a></nav>
    <div class="zine-room-hero" style="--hero-tex:var(--tex-muscle);"><div class="zine-room-hero-in"><span class="zine-stamp">Ouroboros Box 1 &middot; Epoch III &middot; Draft on Itch</span><h1 class="zine-room-title">The Apathy</h1><p style="font-family:var(--mono);font-size:0.9rem;color:#e4decb;max-width:64ch;">Leo&rsquo;s civilian London, Edgar &amp; Eddy&rsquo;s coastal Lamont, and Wallace&rsquo;s frozen 2004 Weston&mdash;plus Neo-Tokyo closing out in 2030. Wired to three doors, two crossover levels into <em>Sand Sword</em>, and music by Alahu.</p><p style="font-family:var(--serif);font-style:italic;font-size:1.55rem;color:var(--acid);margin:10px 0 0;">&ldquo;The high is a loan; the crash is interest.&rdquo;</p></div></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-fir);"><div class="zine-scrap-in"><h2>Main Menu</h2>Leo (London supervillain cursed with blue saurian/dragon blood magic), Edgar/Eddy (Lamont), and Wallace (Weston timber).</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-moldy);"><div class="zine-scrap-in"><h2>Library Du Leo</h2>Bookshelf anthology: <em>Qalamity (1984&ndash;1996)</em>, <em>Armor &amp; Artillery (1944)</em>, <em>Renegade: Dieselworld (1949)</em>, <em>Chronicle of Thorton</em>, <em>Void Hunter</em>, <em>Neo-Tokyo Pulse</em>.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-tribal);"><div class="zine-scrap-in"><h2>ROM Library</h2>Optical music discs (<em>Acid</em>, <em>Washed Up</em>) and playable game discs (<em>Chosin Basin &rsquo;52</em>, <em>Blood Meridian &rsquo;94</em>, <em>Monster Trucking</em>, <em>Thrasher</em>).</div></div>
    </div>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="the-apathy"></div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;background:#0b0b0a;border:3px solid #000;padding:14px;font-family:var(--mono);font-size:0.84rem;"><span>Godot 4.7 &middot; Music by Alahu &middot; Hard fork of Radiopunk: Descent</span><div style="display:flex;gap:10px;flex-wrap:wrap;"><a class="y2k-stamp-pill is-cyan" href="https://jackledead.itch.io/radiopunk-descent" target="_blank" rel="noopener">Support via Radiopunk Itch &rarr;</a><a class="y2k-stamp-pill is-acid" href="/games/">Back to Games</a></div></div>
  </div>
'''

RADIOPUNK_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Epoch Spine:</span><a class="jv-epoch-pill" href="/games/sand-sword/">I &middot; Sand Sword</a><a class="jv-epoch-pill" href="/games/the-apathy/">III &middot; The Apathy</a><a class="jv-epoch-pill is-here" href="/games/radiopunk-descent/">IV &middot; Radiopunk: Descent</a><a class="jv-epoch-pill is-web" href="/sims/radiopunk-bg.html" target="_blank" rel="noopener">Open Full Scav Sim &rarr;</a></nav>
    <div class="zine-room-hero" style="--hero-tex:var(--tex-trim);"><div class="zine-room-hero-in"><span class="zine-stamp">Ouroboros Box 2 &middot; Epoch IV &middot; Public on Itch</span><h1 class="zine-room-title" style="text-shadow:4px 4px 0 var(--cyan);">Radiopunk: Descent</h1><p style="font-family:var(--mono);font-size:0.9rem;color:#e4decb;max-width:65ch;">CDDA-inspired, library-based procedural 2.5D Doomlike started in Godot in November 2025. Scavengers drop through Frozen Prologue, Breach Airlock, Enter the Depths, A Den of Rats, and Find the Food inside collapsed concrete megastructures.</p></div></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-snow);"><div class="zine-scrap-in"><h3>Corporate Ruins</h3>Explore collapsed municipal cores bearing faded stamps of Vaster Corp, Air Pharma, and licensed contractor Wakakashira.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-shadow);"><div class="zine-scrap-in"><h3>First Man &amp; Eden</h3>Scavengers trace First Man&mdash;who sought Eden, vampire elite heaven&mdash;through the Sea of Scavs, Firstman cadres, and Vredit.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-muscle);"><div class="zine-scrap-in"><h3>2.5D Hand Mesh &amp; Root Fork</h3>Shares the 2.5D physical hand mesh with <em>Sand Sword</em> under a curtain shader; real-world root codebase for <em>The Apathy</em> and <em>Sand Sword</em>.</div></div>
    </div>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="radiopunk-descent"></div>
    <div style="background:#0d1616;border:3px solid var(--cyan);padding:16px;margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;font-family:var(--mono);font-size:0.82rem;"><div><strong style="color:var(--cyan);">Distinct from OuroborosBoxLite:</strong> <em>Sand &amp; Radio 2.5D Descent Micro Lite</em> has its own room and live GitHub Pages port.</div><a class="y2k-stamp-pill is-cyan" href="/games/ouroboros-lite/">2.5D Micro-Lite Page &rarr;</a></div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;background:#0b0b0a;border:3px solid #000;padding:14px;font-family:var(--mono);font-size:0.84rem;"><span>Godot 4.7 &middot; Started Nov 2025 &middot; Root of Ouroboros Box</span><div style="display:flex;gap:10px;flex-wrap:wrap;"><a class="y2k-stamp-pill is-pink" href="https://jackledead.itch.io/radiopunk-descent" target="_blank" rel="noopener">Open / Tip on Itch &rarr;</a><a class="y2k-stamp-pill is-acid" href="/games/">Back to Games</a></div></div>
  </div>
'''

SAND_SWORD_BODY = r'''
  <div class="page-wrap">
    <nav class="jv-epoch-bar"><span class="jv-epoch-label">Epoch Spine:</span><a class="jv-epoch-pill is-here" href="/games/sand-sword/">I &middot; Sand Sword</a><a class="jv-epoch-pill" href="/games/the-apathy/">III &middot; The Apathy</a><a class="jv-epoch-pill" href="/games/radiopunk-descent/">IV &middot; Radiopunk: Descent</a><a class="jv-epoch-pill is-web" href="/lore/">Timeline &rarr;</a></nav>
    <div class="zine-room-hero" style="--hero-tex:var(--tex-snake);"><div class="zine-room-hero-in"><span class="zine-stamp">Ouroboros Box 3 &middot; Epoch I &middot; IN DEV</span><h1 class="zine-room-title" style="text-shadow:4px 4px 0 #d89b3b;">Sand Sword Multiplayer</h1><p style="font-family:var(--mono);font-size:0.9rem;color:#f3e0b5;max-width:65ch;">The same world set in biblical / Conan-like bronze, iron, and Silt antiquity&mdash;spanning <em>Frozen Wastes</em> and <em>Airy Desert</em>. Exists both as 2 playable levels inside <em>The Apathy</em> and as its own standalone Godot 4.7 multiplayer RPG.</p></div></div>
    <div class="zine-collage-scatter">
      <div class="zine-scrap" style="--scrap-tex:var(--tex-sand);"><div class="zine-scrap-in"><h3>Random Deities Per Run</h3><em>Sand Sword</em> uses randomly generated deity names every playthrough&mdash;even The Trog&rsquo;s demon name shifts per run. <em>Apis</em> is a later name given to a nameless <em>Sand Sword</em> god.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-ranier);"><div class="zine-scrap-in"><h3>2.5D Hands &amp; Workbench</h3>Dynamic 2.5D hand models, RGB channel-packed inked portraits, climbing hooks/pitons, mounts, and tag-driven Synthesis Workbench crafting.</div></div>
      <div class="zine-scrap" style="--scrap-tex:var(--tex-dragon);"><div class="zine-scrap-in"><h3>Saurians &amp; Pig People</h3>Home to Pig People (Thorton in <em>The Chronicle of Thorton</em>) and Verdant/Crimson/Azure Saurians whose DNA is extracted for Air Pharma&rsquo;s Green Serum.</div></div>
    </div>
    <div id="room-auto-gallery" class="zine-shots" data-bucket="sand-sword"></div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;background:#0b0b0a;border:3px solid #000;padding:14px;font-family:var(--mono);font-size:0.84rem;"><span>Godot 4.7 &middot; Status: IN DEV &middot; Hard fork of Radiopunk: Descent</span><div style="display:flex;gap:10px;flex-wrap:wrap;"><a class="y2k-stamp-pill is-acid" href="https://jackledead.itch.io/jack-pack-jackledead-game-pack-1" target="_blank" rel="noopener">Early Build in Jack Pack 1 &rarr;</a><a class="y2k-stamp-pill is-cyan" href="/games/">Back to Games</a></div></div>
  </div>
'''

CURATED_GAMES = {
    "playable_web": [
        {"title": "Pickxel Mecha", "url": "/games/play/pickxel-mecha/", "external": False, "itch_url": "", "thumb": "/games/pickxel-mecha/screenshots/screenshotMPS01a.png", "tag": "BROWSER ARCADE // MECHA RPG", "blurb": "Loot, shoot, and trade across the wasteland. Build your hunk-a-junk mecha, fast travel biomes, and wear Thermal Bikini Tops with Kevlar Cargo Pants."},
        {"title": "Meat Pond v27", "url": "/games/play/meat-pond/", "external": False, "itch_url": "https://jackledead.itch.io/meat-pond", "thumb": "", "badge_text": "MEAT POND // APEX SEASONS", "badge_style": "background:linear-gradient(145deg,#041a10,#0c3622);color:#00ffaa;", "tag": "BROWSER SIM // AUDIO REACTIVE", "blurb": "Elemental pixel fish, crabs, shrimp, diving birds, Shark Week summers, winter ice sheets, and an optional local-only music visualizer."},
        {"title": "Meat Pixels v24", "url": "/games/play/meat-pixels/", "external": False, "itch_url": "https://jackledead.itch.io/meat-pixels", "thumb": "", "badge_text": "MEAT PIXELS // 32 ELEMENTS", "badge_style": "background:linear-gradient(145deg,#240308,#580814);color:#ff2a4b;", "tag": "BROWSER SANDBOX // POWDER", "blurb": "I am tired, boss. Make the 32 elements do stuff. the meat will win, usually. Simulate photos, Random Biology, or Total War."},
        {"title": "Sand & Radio 2.5D Micro Lite", "url": "/games/ouroboros-lite/", "external": False, "itch_url": "", "thumb": "", "badge_text": "OUROBOROS BOX LITE 2.5D", "badge_style": "background:linear-gradient(145deg,#0a1618,#19363c);color:#21cbc2;", "tag": "LIVE GITHUB PAGES PORT", "blurb": "Separate low-spec Godot 3.5 browser / Raspberry Pi micro-roguelike (distinct from Radiopunk: Descent)."},
    ],
    "ouroboros": [
        {"label": "Box 1 // Epoch III", "title": "The Apathy", "style": "is-apathy", "url": "/games/the-apathy/", "external": False, "blurb": "London, Lamont, Weston, Library Du Leo & ROM Library. Hard-forked from Radiopunk: Descent.", "cta": "Open Room ->"},
        {"label": "Box 2 // Epoch IV", "title": "Radiopunk: Descent", "style": "is-rpd", "url": "/games/radiopunk-descent/", "external": False, "blurb": "CDDA-inspired procedural 2.5D Doomlike inside post-2040 permafrost downscrapers. Fork root.", "cta": "Open Room ->"},
        {"label": "Box 3 // Epoch I", "title": "Sand Sword Multiplayer", "style": "is-sand", "url": "/games/sand-sword/", "external": False, "blurb": "Biblical-antiquity bronze & Silt RPG: 2 levels in The Apathy + standalone multiplayer fork (IN DEV).", "cta": "Open Room ->"},
        {"label": "Micro Lite // Live Web", "title": "Sand & Radio 2.5D", "style": "is-lite", "url": "/games/ouroboros-lite/", "external": False, "blurb": "Separate Godot 3.5 browser / Raspberry Pi micro-roguelike (distinct from Radiopunk: Descent).", "cta": "Open Room ->"},
    ],
    "money_makers": [
        {"title": "SynthArtia", "url": "https://jackledead.itch.io/synthartia", "external": True, "tag": "TOOL / ITCH", "blurb": "3D spatial synesthetic painting & audio instrument."},
        {"title": "MandalSand: Sand and Symmetry", "url": "https://jackledead.itch.io/mandalsand-sand-and-symmetry", "external": True, "tag": "TOOL / ITCH", "blurb": "Sand-painting symmetry & choir synthesizer."},
        {"title": "Hex Tileset: Jacklecha A", "url": "https://jackledead.itch.io/jacklecha", "external": True, "tag": "TILESET", "blurb": "Published hex map pack on itch.io."},
        {"title": "JackleEarth Hex Tileset", "url": "https://jackledead.itch.io/jackleearth-hex-tileset", "external": True, "tag": "TILESET", "blurb": "Published terrain hex tileset on itch.io."},
        {"title": "Jacklekit Hex Tileset B", "url": "https://jackledead.itch.io/jacklekit-hex-tileset-b", "external": True, "tag": "TILESET", "blurb": "Published tabletop hex tileset on itch.io."},
        {"title": "Grit & Pigment Shop (Prints & Apparel)", "url": "https://gritandpigment.threadless.com/", "external": True, "tag": "THREADLESS", "blurb": "Physical prints, shirts, and studio designs."},
    ],
    "public_itch": [
        {"title": "Radiopunk: Descent (Itch Listing)", "url": "https://jackledead.itch.io/radiopunk-descent", "external": True, "tag": "PUBLISHED", "blurb": "Direct itch.io download & tip page for Radiopunk: Descent."},
        {"title": "Jack Pack: Jackledead Game Pack 1", "url": "https://jackledead.itch.io/jack-pack-jackledead-game-pack-1", "external": True, "tag": "PUBLISHED", "blurb": "Collection featuring early Sand Sword, Voxel RPG, and arcade builds."},
        {"title": "Champion Survivor Solo RPG", "url": "https://jackledead.itch.io/champion-survivor-solo-rpg", "external": True, "tag": "PUBLISHED", "blurb": "Public tabletop/solo RPG release on itch.io."},
        {"title": "Pit Dive (0e)", "url": "https://jackledead.itch.io/pit-dive-0e", "external": True, "tag": "PUBLISHED", "blurb": "Public tabletop/zine release on itch.io."},
        {"title": "Lost at Sea on a Boat", "url": "https://jackledead.itch.io/lost-at-sea-on-a-boat", "external": True, "tag": "PUBLISHED", "blurb": "Public itch.io release."},
        {"title": "Python Shenanigans & Web Ports", "url": "/shenanigans/", "external": False, "tag": "PYTHON LAB", "blurb": "Downloadable .py scripts + Omni Morpher / Pastel Triangles HTML5 ports."},
        {"title": "Radiopunk d20 Scav Sim (Standalone)", "url": "/sims/radiopunk-bg.html", "external": False, "tag": "WEB SIM", "blurb": "Inverted-cone 1d8 scav descent simulator."},
        {"title": "JackledeadHub Gallery for Art", "url": "https://jackledead.itch.io/jackledeadhub-gallery-for-art", "external": True, "tag": "ART HUB ITCH", "blurb": "Companion itch.io download alongside the onsite /hub/."},
    ],
}

CLEAN_UPDATES = {
    "stamp": "20261225",
    "items": [
        {"name": "Ouroboros Box 2: Radiopunk Descent", "percent": 72, "status": "4.7"},
        {"name": "Ouroboros Box 1: The Apathy", "percent": 65, "status": "4.7"},
        {"name": "Ouroboros Box 3: Sand Sword Multiplayer", "percent": 48, "status": "4.7"},
        {"name": "Pickxel Mecha / Meat Pond / Meat Pixels", "percent": 100, "status": "PLAYABLE"},
        {"name": "SynthArtia / MandalSand / Python Labs", "percent": 90, "status": "LIVE"},
    ],
}

INITIAL_FEED = [
    {"id": "pickxel-mecha-launch", "title": "Play Pickxel Mecha In-Browser!", "kind": "game", "featured": True, "tags": ["pickxel-mecha", "playable", "mecha", "wasteland"], "lore_year": None, "lore_era": "", "posted_at": "2026-12-25", "image": "/games/pickxel-mecha/screenshots/screenshotMPS01a.png", "url": "/games/play/pickxel-mecha/", "body": "Loot, shoot, and trade across wasteland biomes. Build up your hunk-a-junk mecha or mow down foes in a Thermal Bikini Top and Kevlar Cargo Pants.", "pin_style": "trim"},
    {"id": "meat-pond-v27-live", "title": "Meat Pond v27 — Apex Seasons Sim", "kind": "game", "featured": True, "tags": ["meat-pond", "playable", "ecosystem", "audio"], "lore_year": None, "lore_era": "", "posted_at": "2026-12-25", "url": "/games/play/meat-pond/", "body": "Elemental pixel fish, crabs, shrimp, diving birds, Shark Week summers, winter ice sheets, and optional local-only music visualizer.", "pin_style": "moldy"},
    {"id": "meat-pixels-v24-live", "title": "Meat Pixels v24 — The Meat Grows and Eats", "kind": "game", "featured": True, "tags": ["meat-pixels", "playable", "powder", "32-elements"], "lore_year": None, "lore_era": "", "posted_at": "2026-12-25", "url": "/games/play/meat-pixels/", "body": "Make the 32 elements do stuff. the meat will win, usually. Simulate photos, Random Biology, or Total War.", "pin_style": "muscle"},
    {"id": "apathy-flat-1", "title": "The Apathy — Three Doors in Leo's Flat", "kind": "game", "featured": True, "tags": ["the-apathy", "leo", "london", "bookshelf", "cd-rack"], "lore_year": 1999, "lore_era": "Epoch III", "posted_at": "2026-12-25", "image": "/assets/games/apathy_1.webp", "url": "/games/the-apathy/", "body": "Sector 01 London: Main Menu, Library Du Leo (Qalamity, Armor & Artillery, Void Hunter, Chronicle of Thorton, Neo-Tokyo Pulse), and the ROM Library CD rack.", "pin_style": "peel"},
    {"id": "sand-sword-airy", "title": "Sand Sword — Procedural Deities & Airy Desert", "kind": "game", "tags": ["sand-sword", "saurians", "apis", "the-apathy", "epoch-1"], "lore_year": -1000, "lore_era": "Epoch I", "posted_at": "2026-12-25", "image": "/assets/games/sand_sword_1.png", "url": "/games/sand-sword/", "body": "Biblical-antiquity world with randomly generated deity names every playthrough—even The Trog's demon name shifts per run, and Apis is a later name given to a nameless Sand Sword god. Playable across 2 levels in The Apathy and as a standalone multiplayer fork.", "pin_style": "snake"},
    {"id": "pappy-ledgers-1944", "title": "Armor & Artillery — Pappy's War Ledgers", "kind": "lore", "tags": ["armor-and-artillery", "grandpappy", "the-red", "vaster", "epoch-2"], "lore_year": 1944, "lore_era": "Epoch II", "posted_at": "2026-12-25", "url": "/games/the-apathy/", "body": "Playable directly on Leo's bookshelf across the 1940s (Trench Knight on 1944 Bull Rush Crimson Serum), 1950s (Korean War helicopter pilot Longbow), and 1960s. Grandpappy links Leo, Wallace, and Carolyn.", "pin_style": "fir"},
    {"id": "eddy-lamont-2002", "title": "Lamont Chronicle — Before the Northwest Closure", "kind": "game", "tags": ["the-apathy", "eddy", "lamont", "wakakashira", "vaster"], "lore_year": 2002, "lore_era": "Epoch III", "posted_at": "2026-12-25", "image": "/assets/games/apathy_2.webp", "url": "/games/the-apathy/", "body": "Edgar & Eddy operating in coastal Lamont before the ~2003-ish Northwest high-rise closure—clashing with Vaster Corp and licensed Yakuza subsidiary Wakakashira.", "pin_style": "shadow"},
    {"id": "wallace-weston-2004", "title": "The Deerhunter — Weston Post-Closure 2004", "kind": "lore", "tags": ["the-apathy", "wallace", "weston", "vaster", "grandpappy"], "lore_year": 2004, "lore_era": "Epoch III", "posted_at": "2026-12-25", "url": "/games/the-apathy/", "body": "Former Vaster spec-ops veteran (until Carolyn's birth in 1994) surviving the frozen 2004 Weston waste while rich citizens live inside the blood-bank high-rise.", "pin_style": "ranier"},
    {"id": "neotokyo-2030", "title": "Neo-Tokyo Pulse — Polar Creep Closes Japan", "kind": "lore", "tags": ["the-apathy", "neo-tokyo", "lmonicka", "vaster", "frozen-hate"], "lore_year": 2030, "lore_era": "Epoch III", "posted_at": "2026-12-25", "url": "/games/the-apathy/", "body": "Freeze and high-rise closure creep slowly from the poles toward the equator, reaching Japan in 2030 to close out The Apathy's timeline.", "pin_style": "dragon"},
    {"id": "rpd-descent-2045", "title": "Radiopunk: Descent — Downscraper Strata", "kind": "game", "tags": ["radiopunk", "vaster", "air-pharma", "wakakashira", "eden"], "lore_year": 2045, "lore_era": "Epoch IV", "posted_at": "2026-12-25", "url": "/games/radiopunk-descent/", "body": "CDDA-inspired procedural 2.5D Doomlike started in Godot Nov 2025. Scavengers peel through collapsed concrete high-rises stamped with Air Pharma, Vaster Corp, and Wakakashira sigils while chasing First Man's trail toward Eden.", "pin_style": "trim"},
]


def cleanup_old_lore_dirs() -> None:
    lore_root = REPO_ROOT / "lore"
    if lore_root.exists():
        for child in lore_root.iterdir():
            if child.is_dir() and (child / LORE_MARKER).exists():
                shutil.rmtree(child)


def main() -> None:
    print(f"Target repo root: {REPO_ROOT}")
    ensure_gitignore_lines(["__pycache__/", "*.py[cod]", ".DS_Store", "Thumbs.db", "*~", "tools/hub/", "tools/_backups/", "_drafts/", "media_drop/", "python_drop/"])

    trimsheet_url = prepare_trimsheet_url()
    ingest_media_drops()
    ingest_python_shenanigans()
    scan_tileables()
    cleanup_old_lore_dirs()

    write_text(".nojekyll", "", overwrite=False)
    write_text("CNAME", "gritandpigment.com\n", overwrite=False)
    write_text("games/meat-pond/index.html", '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=Meat_Pond_v27.html"><title>Meat Pond v27</title></head><body style="background:#000;color:#0f8;"><a href="Meat_Pond_v27.html">Launch Meat Pond v27</a></body></html>\n', overwrite=False)
    write_text("data/feed.json", json.dumps(INITIAL_FEED, indent=2) + "\n", overwrite=True, backup=True)

    write_text("assets/css/site.css", SITE_CSS.replace("__TRIMSHEET_URL__", trimsheet_url), overwrite=True)
    write_text("assets/js/site-shell.js", SITE_SHELL_JS, overwrite=True)
    write_text("assets/js/bg-sims.js", BG_SIMS_JS, overwrite=True)
    write_text("assets/js/feed-web.js", FEED_WEB_JS, overwrite=True)

    write_text("sims/radiopunk-bg.html", RPD_STANDALONE_SIM_HTML, overwrite=True)
    write_text("index.html", render_page("Grit & Pigment LLC // Marshall Hiatt", INDEX_BODY, extra_scripts=["/assets/js/feed-web.js"], sea_block=SEA_BLOCK, head_script=HEAD_LAYOUT_SCRIPT), overwrite=True)
    write_text("feed/index.html", render_page("Scrapbook Feed // Grit & Pigment", FEED_PAGE_BODY, extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("lore/index.html", render_page("Jackleverse Timeline // Grit & Pigment", LORE_PAGE_BODY, body_class="room-lore", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("playground/index.html", render_page("Y2K Playground, Synth & Python // Grit & Pigment", PLAYGROUND_BODY), overwrite=True)
    write_text("shenanigans/index.html", render_page("Python Shenanigans // Grit & Pigment", SHENANIGANS_BODY), overwrite=True)
    write_text("contact/index.html", render_page("Contact & Support // Grit & Pigment", CONTACT_BODY), overwrite=True)
    write_text("games/index.html", render_page("Games & Browser Arcade // Grit & Pigment", GAMES_BODY, body_class="room-arcade"), overwrite=True)
    write_text("games/play/meat-pond/index.html", render_page("Play Meat Pond v27 // Grit & Pigment", PLAY_MEAT_POND_BODY, body_class="room-apathy", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/play/meat-pixels/index.html", render_page("Play Meat Pixels v24 // Grit & Pigment", PLAY_MEAT_PIXELS_BODY, body_class="room-arcade", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/play/pickxel-mecha/index.html", render_page("Play Pickxel Mecha // Grit & Pigment", PLAY_PICKXEL_MECHA_BODY, body_class="room-rpd", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/ouroboros-lite/index.html", render_page("Sand & Radio 2.5D Micro Lite // Grit & Pigment", OUROBOROS_LITE_BODY, body_class="room-rpd", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/the-apathy/index.html", render_page("The Apathy // Grit & Pigment", APATHY_BODY, body_class="room-apathy", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/radiopunk-descent/index.html", render_page("Radiopunk: Descent // Grit & Pigment", RADIOPUNK_BODY, body_class="room-rpd", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)
    write_text("games/sand-sword/index.html", render_page("Sand Sword Multiplayer // Grit & Pigment", SAND_SWORD_BODY, body_class="room-sand", extra_scripts=["/assets/js/feed-web.js"]), overwrite=True)

    write_text("data/games.json", json.dumps(CURATED_GAMES, indent=2) + "\n", overwrite=True, backup=True)
    write_text("data/updates.json", json.dumps(CLEAN_UPDATES, indent=2) + "\n", overwrite=True, backup=True)

    (REPO_ROOT / "assets" / "ui").mkdir(parents=True, exist_ok=True)
    (REPO_ROOT / "assets" / "games").mkdir(parents=True, exist_ok=True)
    sync_private_drafts()

    print("\nDONE! Run 'python -m http.server 8080' and test all direct itch links, pocket buttons & playground tabs.")


if __name__ == "__main__":
    main()