#!/usr/bin/env python3
"""tools/build_helper.py — Clean chat pastes, validate syntax, and prep build_site.py."""
import argparse, ast, json, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def clean_chat_blob(raw: str) -> str:
    # Strip outer ```lang ... ``` fences if accidentally copied
    raw = raw.strip()
    m = re.match(r"^```[a-zA-Z0-9_-]*\r?\n(.*?)\r?\n```$", raw, re.DOTALL)
    if m:
        raw = m.group(1)
    # Normalize smart quotes / NBSP that browsers sometimes inject
    repl = {"\u201c": '"', "\u201d": '"', "\u2018": "'", "\u2019": "'", "\u00a0": " "}
    for k, v in repl.items():
        raw = raw.replace(k, v)
    return raw.rstrip() + "\n"

def safe_write(target: Path, text: str) -> None:
    ext = target.suffix.lower()
    if ext == ".py":
        ast.parse(text, filename=str(target))
    elif ext == ".json":
        json.loads(text)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        shutil.copy2(target, target.with_suffix(target.suffix + ".bak"))
    target.write_text(text, encoding="utf-8")
    print(f"[ok] Validated and wrote {target}")

def main():
    ap = argparse.ArgumentParser(description="Clean chat code pastes or run pre-build checks.")
    ap.add_argument("--write", type=str, help="Target file path relative to repo root (reads from stdin or --from)")
    ap.add_argument("--from-file", type=str, help="Optional raw text file instead of stdin")
    ap.add_argument("--run-build", action="store_true", help="Validate JSON data files then run build_site.py")
    args = ap.parse_args()

    if args.write:
        raw = Path(args.from_file).read_text(encoding="utf-8") if args.from_file else (
            print("Paste code/JSON, then press Ctrl+Z + Enter (Win) or Ctrl+D (Linux):") or sys.stdin.read()
        )
        cleaned = clean_chat_blob(raw)
        safe_write(ROOT / args.write, cleaned)

    if args.run_build:
        for jp in sorted((ROOT / "data").glob("*.json")):
            json.loads(jp.read_text(encoding="utf-8"))
            print(f"[json ok] {jp.relative_to(ROOT)}")
        subprocess.run([sys.executable, str(ROOT / "build_site.py")], check=True)

if __name__ == "__main__":
    main()