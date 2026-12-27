#!/usr/bin/env python3
"""tools/gemini_tagger.py — Context-library-backed Gemini vision manifest builder."""
import argparse, base64, datetime, json, mimetypes, os, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "data" / "ai_media_manifest.json"
LIB_JSON = ROOT / "data" / "ai_context_library.json"
IMAGE_EXTS = {".webp", ".png", ".jpg", ".jpeg"}

SCHEMA_RULE = """Return ONLY valid JSON with keys:
title (short punchy title),
bucket (hub|blog|the-apathy|radiopunk-descent|sand-sword|ouroboros-lite|mandalsand|synthartia|lipid-texturer|pickxel-mecha|meat-pond|meat-pixels|odium|void-hunter),
kind (art|game|blog|lore|tool),
tags (array of 4-8 lowercase kebab tags),
lore_year (integer or null),
lore_era ("" or "Epoch I"/"Epoch II"/"Epoch III"/"Epoch IV"),
nsfw_guess (boolean),
featured_pick (boolean),
caption (1-2 grounded sentences referencing real studio materials or exact game elements seen)."""

BUCKET_CARD_MAP = {
    "blog":              ["studio_wet_ink", "studio_dry_tools", "studio_digital"],
    "hub":               ["studio_dry_tools", "studio_wet_ink", "studio_digital"],
    "the-apathy":        ["epoch_iii", "items_the_apathy", "jackleverse_nodes"],
    "games":             ["epoch_iii", "items_the_apathy", "jackleverse_nodes"],
    "sand-sword":        ["epoch_i", "items_sand_sword", "jackleverse_nodes"],
    "radiopunk-descent": ["epoch_iv", "items_radiopunk", "jackleverse_nodes"],
    "ouroboros-lite":    ["items_ouroboros_lite", "epoch_i", "epoch_iv"],
    "mandalsand":        ["web_tools_arcade", "studio_digital"],
    "synthartia":        ["web_tools_arcade", "studio_digital"],
    "lipid-texturer":    ["web_tools_arcade", "studio_digital"],
    "pickxel-mecha":     ["web_tools_arcade"],
    "meat-pond":         ["web_tools_arcade"],
    "meat-pixels":       ["web_tools_arcade"],
    "odium":             ["web_tools_arcade"],
    "void-hunter":       ["web_tools_arcade", "epoch_iii"],
}

def load_api_key() -> str:
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("Missing GEMINI_API_KEY env var or .env entry.")

def gemini_post(api_key: str, model: str, parts: list, thinking: str, res: str, as_json: bool = True) -> str:
    gen_cfg = {"mediaResolution": res}
    if as_json:
        gen_cfg["responseMimeType"] = "application/json"
    if "2.5" in model:
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 512 if thinking == "low" else 2048}
    else:
        gen_cfg["thinkingConfig"] = {"thinkingLevel": thinking}

    payload = {"contents": [{"parts": parts}], "generationConfig": gen_cfg}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    for attempt in range(4):
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"),
                                     headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return data["candidates"][0]["content"]["parts"][-1]["text"]
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")
            if e.code == 400 and "mediaResolution" in payload["generationConfig"]:
                payload["generationConfig"].pop("mediaResolution", None)
                payload["generationConfig"].pop("thinkingConfig", None)
                continue
            if e.code in (429, 500, 503) and attempt < 3:
                wait = 15.0 * (attempt + 1)
                print(f"    [rate-limit/busy HTTP {e.code}] sleeping {wait:.0f}s...")
                time.sleep(wait)
                continue
            raise RuntimeError(f"HTTP {e.code}: {body[:260]}")
    raise RuntimeError("Failed after retries")

def select_context(lib: dict, api_key: str, model: str, img_b64: str, mime: str, meta: dict, two_pass: bool) -> str:
    cards = lib.get("cards", {})
    folder = meta["folder"].lower()
    picked_keys = list(BUCKET_CARD_MAP.get(folder, ["studio_dry_tools", "jackleverse_nodes"]))

    if two_pass:
        avail = {k: v[:110] + "..." for k, v in cards.items()}
        p1_prompt = f"Pick up to 3 most relevant context keys for this image ({meta['rel_path']}). Keys:\n{json.dumps(avail)}\nReturn JSON: {{\"keys\": [\"...\"]}}"
        raw = gemini_post(api_key, model, [{"text": p1_prompt}, {"inlineData": {"mimeType": mime, "data": img_b64}}],
                          "low", "MEDIA_RESOLUTION_LOW", as_json=True)
        try:
            extra = json.loads(raw).get("keys", [])
            for k in extra:
                if k in cards and k not in picked_keys:
                    picked_keys.append(k)
        except Exception:
            pass

    snippets = [lib.get("core_spine", "")] + [cards[k] for k in picked_keys[:4] if k in cards]
    return "\n\n".join(snippets)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="gemini-helium")
    ap.add_argument("--thinking", default="low", choices=["low", "medium"])
    ap.add_argument("--delay", type=float, default=4.5, help="Seconds between calls (prevents 429)")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--two-pass", action="store_true", help="Pass 1 low-res card selector + Pass 2 medium-res decode")
    ap.add_argument("--retag-prefix", default="", help="Re-process cached paths starting with this prefix (e.g. /assets/media/blog/)")
    args = ap.parse_args()

    if not LIB_JSON.exists():
        raise SystemExit("Run `python tools/build_context_library.py` first!")
    lib = json.loads(LIB_JSON.read_text(encoding="utf-8"))
    api_key = load_api_key()
    existing = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else {}

    files = sorted(
        p for d in (ROOT / "assets" / "media", ROOT / "assets" / "games") if d.exists()
        for p in d.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTS and "gifs" not in p.parts
    )

    done = 0
    for fp in files:
        rel = "/" + fp.relative_to(ROOT).as_posix()
        force = bool(args.retag_prefix and rel.startswith(args.retag_prefix))
        if rel in existing and not force:
            continue
        st = fp.stat()
        meta = {
            "rel_path": rel, "folder": fp.parent.name, "filename": fp.name,
            "modified": datetime.date.fromtimestamp(st.st_mtime).isoformat(),
            "created": datetime.date.fromtimestamp(st.st_ctime).isoformat(),
        }
        mime = mimetypes.guess_type(fp.name)[0] or "image/webp"
        b64 = base64.b64encode(fp.read_bytes()).decode("ascii")
        try:
            ctx_blob = select_context(lib, api_key, args.model, b64, mime, meta, args.two_pass)
            prompt = f"{ctx_blob}\n\n{SCHEMA_RULE}\n\nFile context:\n{json.dumps(meta)}"
            raw = gemini_post(api_key, args.model, [{"text": prompt}, {"inlineData": {"mimeType": mime, "data": b64}}],
                              args.thinking, "MEDIA_RESOLUTION_MEDIUM", as_json=True)
            suggestion = json.loads(raw)
            existing[rel] = {"source_meta": meta, "ai": suggestion}
            OUT_JSON.write_text(json.dumps(existing, indent=2), encoding="utf-8")
            done += 1
            print(f"[{done}] {rel} -> {suggestion.get('title')} ({suggestion.get('bucket')})")
        except Exception as err:
            print(f"[skip] {rel}: {err}")
        if args.limit and done >= args.limit:
            break
        time.sleep(args.delay)

    print(f"Done. {len(existing)} total entries in {OUT_JSON.relative_to(ROOT)}.")

if __name__ == "__main__":
    main()