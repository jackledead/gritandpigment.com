#!/usr/bin/env python3
"""tools/gemini_tagger.py — One-by-one Gemini vision manifest suggester for Grit & Pigment."""
import argparse, base64, datetime, json, mimetypes, os, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "data" / "ai_media_manifest.json"
IMAGE_EXTS = {".webp", ".png", ".jpg", ".jpeg"}

SYSTEM_GUIDE = """You catalog art & dev screenshots for Marshall Hiatt (Grit & Pigment LLC).
Canon epochs: Epoch 0 (Piston Lung), Epoch I (Sand Sword, biblical bronze/Silt/Saurians),
Epoch II (1944-1950s Armor & Artillery / Wheelrot / The Pact), Epoch III (1999-2030 The Apathy:
London/Leo, Lamont/Eddy, Weston/Wallace, Neo-Tokyo), Epoch IV (Post-2040 Radiopunk: Descent).
Keep OuroborosBoxLite distinct from Radiopunk: Descent. Never invent commission prices.
Return ONLY valid JSON with keys:
title (short punchy title), bucket (hub|blog|the-apathy|radiopunk-descent|sand-sword|ouroboros-lite|mandalsand|synthartia|pickxel-mecha|meat-pond|meat-pixels|odium|void-hunter),
kind (art|game|blog|lore|tool), tags (array of 4-8 lowercase kebab tags),
lore_year (integer or null), lore_era ("" or "Epoch I"/"Epoch II"/"Epoch III"/"Epoch IV"),
nsfw_guess (boolean), featured_pick (boolean), caption (1-2 grounded sentences)."""

def load_api_key() -> str:
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("Missing GEMINI_API_KEY env var or .env entry.")

def call_gemini(api_key: str, model: str, thinking: str, img_path: Path, meta: dict) -> dict:
    mime = mimetypes.guess_type(img_path.name)[0] or "image/webp"
    b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
    prompt = f"{SYSTEM_GUIDE}\n\nFile context:\n{json.dumps(meta, indent=2)}"

    gen_cfg = {
        "responseMimeType": "application/json",
        "mediaResolution": "MEDIA_RESOLUTION_MEDIUM",
    }
    if "2.5" in model:
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 512 if thinking == "low" else 2048}
    else:
        gen_cfg["thinkingConfig"] = {"thinkingLevel": thinking}

    payload = {
        "contents": [{"parts": [
            {"text": prompt},
            {"inlineData": {"mimeType": mime, "data": b64}},
        ]}],
        "generationConfig": gen_cfg,
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    for attempt in range(3):
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"),
                                     headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            txt = data["candidates"][0]["content"]["parts"][-1]["text"]
            return json.loads(txt)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")
            if e.code == 400 and "mediaResolution" in payload["generationConfig"]:
                payload["generationConfig"].pop("mediaResolution", None)
                payload["generationConfig"].pop("thinkingConfig", None)
                continue
            if e.code in (429, 500, 503) and attempt < 2:
                time.sleep(2.5 * (attempt + 1))
                continue
            raise RuntimeError(f"HTTP {e.code}: {body[:260]}")
    raise RuntimeError("Failed after retries")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="gemini-helium", help="gemini-helium | gemini-4-hydrogen | gemini-2.5-flash-lite")
    ap.add_argument("--thinking", default="low", choices=["low", "medium"])
    ap.add_argument("--delay", type=float, default=1.2, help="Seconds between calls")
    ap.add_argument("--limit", type=int, default=0, help="Max new images this run (0 = all)")
    args = ap.parse_args()

    api_key = load_api_key()
    existing = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else {}
    scan_dirs = [ROOT / "assets" / "media", ROOT / "assets" / "games"]
    files = sorted(
        p for d in scan_dirs if d.exists() for p in d.rglob("*")
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS and "gifs" not in p.parts
    )

    done = 0
    for fp in files:
        rel = "/" + fp.relative_to(ROOT).as_posix()
        if rel in existing:
            continue
        st = fp.stat()
        meta = {
            "rel_path": rel,
            "folder": fp.parent.name,
            "filename": fp.name,
            "modified": datetime.date.fromtimestamp(st.st_mtime).isoformat(),
            "created": datetime.date.fromtimestamp(st.st_ctime).isoformat(),
        }
        try:
            suggestion = call_gemini(api_key, args.model, args.thinking, fp, meta)
            existing[rel] = {"source_meta": meta, "ai": suggestion}
            OUT_JSON.write_text(json.dumps(existing, indent=2), encoding="utf-8")
            done += 1
            print(f"[{done}] {rel} -> {suggestion.get('title')} ({suggestion.get('bucket')})")
        except Exception as err:
            print(f"[skip] {rel}: {err}")
        if args.limit and done >= args.limit:
            break
        time.sleep(args.delay)

    print(f"Done. {len(existing)} total entries cached in {OUT_JSON.relative_to(ROOT)}.")

if __name__ == "__main__":
    main()