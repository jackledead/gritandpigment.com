#!/usr/bin/env python3
"""tools/backup_tactics.py — Timestamped .zip backup of Radiopunk Tactics to E:\\Downloads."""
import argparse
import datetime as dt
import json
import sys
import urllib.parse
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TACTICS_DIR = ROOT / "games" / "radiopunk-tactics"
WRAPPER_DIR = ROOT / "games" / "play" / "radiopunk-tactics"
EXTRA_FILES = [
    ROOT / "tools" / "build_hex_manifest.py",
    ROOT / "tools" / "inject_scraped_items.py",
    ROOT / "tools" / "backup_tactics.py",
    ROOT / "server" / "lobby_relay.py",
]

SKIP_DIRS = {"__pycache__", ".git", "node_modules", ".venv", "_drafts"}
SKIP_EXTS = {".pyc", ".pyo", ".tmp", ".bak", ".zip", ".kra"}


def should_skip(path: Path) -> bool:
    if any(part in SKIP_DIRS for part in path.parts):
        return True
    low = path.name.lower()
    if path.suffix.lower() in SKIP_EXTS:
        return True
    if "-autosave" in low or low.endswith(".kra~"):
        return True
    return False


def collect_referenced_wiki_icons() -> list[Path]:
    found: list[Path] = []
    seen: set[Path] = set()
    for name in ("items_db.json", "roster_db.json"):
        fp = TACTICS_DIR / "data" / name
        if not fp.exists():
            continue
        try:
            data = json.loads(fp.read_text(encoding="utf-8"))
        except Exception as err:
            print(f"[warn] Could not parse {fp.name}: {err}")
            continue
        raw_blob = json.dumps(data)
        for token in raw_blob.split('"'):
            if token.startswith("/assets/wiki/"):
                rel = urllib.parse.unquote(token.lstrip("/"))
                target = ROOT / rel
                if target.is_file() and target not in seen:
                    seen.add(target)
                    found.append(target)
    return found


def main() -> int:
    ap = argparse.ArgumentParser(description="Back up Radiopunk Tactics source & used assets to a .zip.")
    ap.add_argument("--out", default=r"E:\Downloads", help="Destination folder (default: E:\\Downloads)")
    ap.add_argument("--no-wiki", action="store_true", help="Skip referenced /assets/wiki/ item icons")
    args = ap.parse_args()

    if not TACTICS_DIR.exists():
        print(f"[error] Missing game directory: {TACTICS_DIR}", file=sys.stderr)
        return 1

    out_dir = Path(args.out)
    # Fail cleanly if the drive letter isn't mounted
    if out_dir.drive and not Path(out_dir.drive + "\\").exists():
        print(f"[error] Drive {out_dir.drive}\\ is not available. Pass --out <folder>.", file=sys.stderr)
        return 1
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
    except Exception as err:
        print(f"[error] Could not create output directory {out_dir}: {err}", file=sys.stderr)
        return 1

    stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    zip_path = out_dir / f"radiopunk_tactics_{stamp}.zip"

    files_to_pack: list[Path] = []
    seen: set[Path] = set()

    def add_file(fp: Path) -> None:
        try:
            rp = fp.resolve()
        except Exception:
            rp = fp
        if rp in seen or not fp.is_file() or should_skip(fp):
            return
        seen.add(rp)
        files_to_pack.append(fp)

    for folder in (TACTICS_DIR, WRAPPER_DIR):
        if not folder.exists():
            continue
        for fp in sorted(folder.rglob("*")):
            if fp.is_file():
                add_file(fp)

    for fp in EXTRA_FILES:
        if fp.exists():
            add_file(fp)

    if not args.no_wiki:
        for fp in collect_referenced_wiki_icons():
            add_file(fp)

    total_raw = 0
    try:
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            for fp in files_to_pack:
                arcname = fp.relative_to(ROOT).as_posix()
                zf.write(fp, arcname=arcname)
                total_raw += fp.stat().st_size
    except Exception as err:
        print(f"[error] Backup failed while writing {zip_path}: {err}", file=sys.stderr)
        return 1

    zip_bytes = zip_path.stat().st_size
    print(f"[ok] Saved: {zip_path}")
    print(f"     Files: {len(files_to_pack)}")
    print(f"     Size:  {zip_bytes / (1024 * 1024):.2f} MB zipped ({total_raw / (1024 * 1024):.2f} MB raw)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())