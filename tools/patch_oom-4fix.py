#!/usr/bin/env python3
"""tools/patch_part4_pi_oom_fix.py
Fixes the Raspberry Pi OOM crash on Potato mode switch:
  1. Debounces bakeAllTerrain() via scheduleBake() (1 bake per burst instead of 1 per image load).
  2. Actually unloads old decoded images (im.src = "") when swapping Potato mode & deduplicates tile URLs via Set.
  3. Frees inactive canvas VRAM/RAM (wcCv -> 1x1 during battle, terrainCv/decalCv -> 1x1 on Overworld).
  4. Caps Overworld wcCv DPR by BOOT.dprCap.
  5. Fixes the im.src !== src absolute-vs-relative fallback bug with a clean _fellBack guard across all loaders.
  6. Fixes FPS pill label so Tier 3 / Potato prints POTATO (not LOW) & prevents redundant mid-battle hot-swaps.
  7. Checks on disk and via a 1-time HEAD probe that assets_potato/ is actually present and served.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
FX = DIR / "js" / "fx_gore.js"
SP = DIR / "js" / "single_props.js"
PR = DIR / "js" / "props_webgl.js"
POT = DIR / "assets_potato"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p4.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak]  {b.relative_to(ROOT).as_posix()}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} -> anchor not found")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def check_potato_disk() -> None:
    if not POT.exists():
        print("[FAIL] games/radiopunk-tactics/assets_potato/ DOES NOT EXIST! Run: python tools/bake_potato_assets.py --clean")
        return
    files = [p for p in POT.rglob("*") if p.is_file()]
    total_kb = sum(p.stat().st_size for p in files) / 1024.0
    print(f"[disk] assets_potato/: {len(files)} files ({total_kb:.1f} KB / {total_kb / 1024:.2f} MB)")
    sample = POT / "character-icons" / "firstman.png"
    print(f"[disk] sample firstman.png present: {sample.exists()}")


def fix_onerror_guards() -> None:
    # tactics.js
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Add debounced scheduleBake() + safe freeImgCache() + potato 1-time HEAD check
    helper_block = """  let _bakeTimer = null;
  function scheduleBake() {
    if (simActive || !tiles.length) return;
    if (_bakeTimer) return;
    _bakeTimer = setTimeout(() => { _bakeTimer = null; if (tiles.length && !simActive) bakeAllTerrain(); }, 110);
  }
  function freeImgObj(im) {
    if (!im) return;
    try { im.onload = null; im.onerror = null; im.src = ""; } catch (_) {}
  }
  function freeCacheMap(obj) {
    Object.keys(obj).forEach((k) => {
      if (obj[k] && typeof obj[k].src === "string") freeImgObj(obj[k]);
      delete obj[k];
    });
  }
  function verifyPotatoPackLive() {
    if (!window.RPT_POTATO_MODE) return;
    const probe = "/games/radiopunk-tactics/assets_potato/character-icons/firstman.png";
    fetch(probe, { method: "HEAD", cache: "no-store" }).then((r) => {
      if (!r.ok) {
        dbgLog("ERR", "POTATO PACK 404: " + probe + " (push assets_potato/ to Pi or re-run bake_potato_assets.py)");
        pushFeed("POTATO PACK MISSING ON SERVER (404) - falling back.", "#d82d22");
      } else {
        dbgLog("INFO", "Potato 64px pack verified (200 OK).");
      }
    }).catch(() => {});
  }
"""
    t = patch(t, "function scheduleBake()", "  function getImg(src, bakeStamp) {", helper_block + "  function getImg(src, bakeStamp) {", "tactics: add debounced scheduleBake, freeCacheMap & Potato HEAD check")

    # 2. Safe single-shot _fellBack onerror + debounced scheduleBake inside getImg
    t = patch(
        t,
        "if (im._fellBack) return;",
        "im.onerror = () => { if (url !== src && im.src !== src) im.src = src; };",
        "im.onerror = () => { if (im._fellBack) return; im._fellBack = true; if (url !== src) { im.src = src; } };",
        "tactics: fix im.src !== src fallback loop",
    )
    t = patch(
        t,
        "if (tiles.length && bakeStamp && !simActive) scheduleBake();",
        "if (tiles.length && bakeStamp && !simActive) bakeAllTerrain();",
        "if (tiles.length && bakeStamp && !simActive) scheduleBake();",
        "tactics: debounce bakeAllTerrain inside getImg.onload",
    )

    # 3. Safe applyPotatoMode: unload old bitmaps FIRST, deduplicate URLs with Set, bake once!
    old_apply_pat = """  function applyPotatoMode(on) {
    const prev = !!window.RPT_POTATO_MODE;
    window.RPT_POTATO_MODE = !!on;
    window.RPT_LOW_SPEC = !!on || gfxTier >= 2;
    try { localStorage.setItem("gp_rpt_potato", on ? "1" : "0"); } catch (_) {}
    if (prev !== !!on) {
      if (FX && FX.clearCache) FX.clearCache();
      if (SP && SP.clearCache) SP.clearCache();
      if (P && P.clearStampCache) P.clearStampCache();
      if (tiles.length && !simActive) {
        tiles.forEach((tt) => { if (tt.base) getImg(tt.base, true); if (tt.ov) getImg(tt.ov, true); });
        units.forEach((u) => { if (u.sprite) getImg(u.sprite, false); });
        bakeAllTerrain();
      }
      dbgLog("INFO", on ? "Switched to POTATO 64px / 32-color asset pack." : "Switched back to uncompressed assets.");
    }
    resizeCanvas();
    markDirty();
  }"""
    new_apply_pat = """  function applyPotatoMode(on) {
    const want = !!on;
    const prev = !!window.RPT_POTATO_MODE;
    window.RPT_POTATO_MODE = want;
    window.RPT_LOW_SPEC = want || gfxTier >= 2;
    try { localStorage.setItem("gp_rpt_potato", want ? "1" : "0"); } catch (_) {}
    if (want) {
      try { localStorage.setItem("gp_rpt_cap", "potato"); } catch (_) {}
      decalCv.width = 1; decalCv.height = 1;
    }
    if (prev !== want) {
      if (_bakeTimer) { clearTimeout(_bakeTimer); _bakeTimer = null; }
      freeCacheMap(IMG_CACHE);
      Object.keys(STAMP_CACHE).forEach((k) => {
        try { STAMP_CACHE[k].width = 1; STAMP_CACHE[k].height = 1; } catch (_) {}
        delete STAMP_CACHE[k];
      });
      if (FX && FX.clearCache) FX.clearCache();
      if (SP && SP.clearCache) SP.clearCache();
      if (P && P.clearStampCache) P.clearStampCache();
      if (tiles.length && !simActive) {
        const seenTile = new Set();
        for (let i = 0; i < tiles.length; i++) {
          const tt = tiles[i];
          if (tt.base && !seenTile.has(tt.base)) { seenTile.add(tt.base); getImg(tt.base, true); }
          if (tt.ov && !seenTile.has(tt.ov)) { seenTile.add(tt.ov); getImg(tt.ov, true); }
        }
        const seenSpr = new Set();
        for (let i = 0; i < units.length; i++) {
          const sp = units[i].sprite;
          if (sp && !seenSpr.has(sp)) { seenSpr.add(sp); getImg(sp, false); }
        }
        scheduleBake();
      }
      if (want) verifyPotatoPackLive();
      dbgLog("INFO", want ? "Switched to POTATO 64px / 32-color pack (old cache freed)." : "Switched to uncompressed pack.");
    }
    resizeCanvas();
    markDirty();
  }"""
    t = patch(t, "freeCacheMap(IMG_CACHE);", old_apply_pat, new_apply_pat, "tactics: free old bitmaps & deduplicate URLs in applyPotatoMode")

    # 4. Make sure Potato pill prints POTATO before checking manualLow!
    old_tag = 'const pill = document.getElementById("btn-fps"), tag = manualLow ? "LOW" : gfxTier === 3 ? "POTATO" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";'
    new_tag = 'const pill = document.getElementById("btn-fps"), tag = (window.RPT_POTATO_MODE || gfxTier >= 3) ? "POTATO" : manualLow ? "LOW" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";'
    t = patch(t, '(window.RPT_POTATO_MODE || gfxTier >= 3) ? "POTATO"', old_tag, new_tag, "tactics: show POTATO instead of LOW when in Potato mode")

    # 5. Never trigger redundant mid-battle applyPotatoMode(true) if already on Potato!
    t = patch(
        t,
        "if (gfxTier === 3 && !window.RPT_POTATO_MODE) applyPotatoMode(true);",
        "if (gfxTier === 3) applyPotatoMode(true);",
        "if (gfxTier === 3 && !window.RPT_POTATO_MODE) applyPotatoMode(true);",
        "tactics: guard against redundant Potato hot-swap mid-battle",
    )

    # 6. Guarantee RPT_POTATO_MODE is set from BOOT at top (even if an earlier patch missed an anchor)
    t = patch(
        t,
        "if (window.RPT_BOOT_PROFILE) return !!window.RPT_BOOT_PROFILE.potatoAssets;",
        "    if (BOOT) return !!BOOT.potatoAssets;",
        "    if (window.RPT_BOOT_PROFILE) return !!window.RPT_BOOT_PROFILE.potatoAssets;",
        "tactics: tighten BOOT.potatoAssets guard",
    )

    # 7. Free inactive canvases! Shrink wcCv to 1x1 when entering battle; shrink terrainCv/decalCv to 1x1 on Overworld!
    t = patch(
        t,
        "if (wcCv) { wcCv.width = 1; wcCv.height = 1; }",
        "if (!simActive) { terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2);",
        "if (!simActive) { if (wcCv) { wcCv.width = 1; wcCv.height = 1; } terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2);",
        "tactics: free Overworld wcCv backing RAM during battles",
    )
    t = patch(
        t,
        "if (terrainCv) { terrainCv.width = 1; terrainCv.height = 1; }",
        'mode = "crawl"; closeAllOverlays();',
        'mode = "crawl"; if (terrainCv) { terrainCv.width = 1; terrainCv.height = 1; } if (decalCv) { decalCv.width = 1; decalCv.height = 1; } closeAllOverlays();',
        "tactics: free Battle terrainCv/decalCv backing RAM on Overworld",
    )

    # 8. Cap Overworld wcCv DPR by BOOT.dprCap + disable smoothing & dedup newCrawl image calls!
    t = patch(
        t,
        "const wDpr = BOOT ? Math.min(BOOT.dprCap, window.devicePixelRatio || 1)",
        "const rect = wcCv.parentElement.getBoundingClientRect(), wDpr = Math.min(window.devicePixelRatio || 1, 1.5);",
        "const rect = wcCv.parentElement.getBoundingClientRect(), wDpr = BOOT ? Math.min(BOOT.dprCap, window.devicePixelRatio || 1) : Math.min(window.devicePixelRatio || 1, 1.5);",
        "tactics: cap Overworld wcCv DPR by BOOT.dprCap",
    )
    old_nc_loop = 'getImg(base, false); if (ov) getImg(ov, false);'
    new_nc_loop = 'if (!window.RPT_POTATO_MODE) { getImg(base, false); if (ov) getImg(ov, false); }'
    t = patch(t, "if (!window.RPT_POTATO_MODE) { getImg(base, false);", old_nc_loop, new_nc_loop, "tactics: avoid 216 redundant getImg calls inside newCrawl() on Potato")

    # 9. Verify Potato pack once on boot if active
    t = patch(
        t,
        "verifyPotatoPackLive();",
        'dbgLog("INFO", "Radiopunk Tactics booted cleanly.");',
        'dbgLog("INFO", "Radiopunk Tactics booted cleanly.");\n  verifyPotatoPackLive();',
        "tactics: probe assets_potato/ at boot when Potato mode active",
    )

    # 10. Also properly release decoded bitmaps inside purgeUnusedCaches()
    t = patch(
        t,
        "freeImgObj(IMG_CACHE[k]);",
        "Object.keys(IMG_CACHE).forEach((k) => { if (!keep.has(k)) delete IMG_CACHE[k]; });",
        "Object.keys(IMG_CACHE).forEach((k) => { if (!keep.has(k)) { freeImgObj(IMG_CACHE[k]); delete IMG_CACHE[k]; } });",
        "tactics: freeImgObj inside purgeUnusedCaches()",
    )

    JS.write_text(t, encoding="utf-8")

    # Also patch _fellBack in fx_gore.js, single_props.js, props_webgl.js
    for fp, old, new, lbl in [
        (FX, "im.onerror = () => { if (resolved !== src && im.src !== src) im.src = src; };",
             "im.onerror = () => { if (im._fellBack) return; im._fellBack = true; if (resolved !== src) im.src = src; };",
             "fx_gore: fix im.src !== src fallback loop"),
        (SP, "im.onerror = () => { if (url !== rawUrl && im.src !== rawUrl) im.src = rawUrl; };",
             "im.onerror = () => { if (im._fellBack) return; im._fellBack = true; if (url !== rawUrl) im.src = rawUrl; };",
             "single_props: fix im.src !== rawUrl fallback loop"),
        (PR, "if (resolved !== url && entry.img.src !== url) { entry.img.src = url; return; }",
             "if (!entry.img._fellBack && resolved !== url) { entry.img._fellBack = true; entry.img.src = url; return; }",
             "props_webgl: fix entry.img.src !== url fallback loop"),
    ]:
        if not fp.exists():
            continue
        bak(fp)
        txt = fp.read_text(encoding="utf-8")
        txt = patch(txt, "_fellBack", old, new, lbl)
        fp.write_text(txt, encoding="utf-8")

    for fp in (JS, FX, SP, PR):
        if not fp.exists():
            continue
        try:
            res = subprocess.run(["node", "--check", str(fp)], capture_output=True, text=True, timeout=10)
            if res.returncode == 0:
                print(f"[PASS] node --check {fp.name} -> ZERO ERRORS")
            else:
                print(f"[FAIL] node --check {fp.name}:\n{res.stderr}")
        except FileNotFoundError:
            pass


if __name__ == "__main__":
    check_potato_disk()
    fix_onerror_guards()
    print("\nDONE! Commit + push BOTH the patched JS AND games/radiopunk-tactics/assets_potato/, pull on the Pi, and hard refresh!")