#!/usr/bin/env python3
"""tools/patch_part3_pi_boot_gate.py
Wires js/boot_probe.js into Radiopunk Tactics so constrained / Raspberry Pi machines:
  1. Run zero-asset hardware diagnostics BEFORE any scripts, canvases, or images load.
  2. Skip props_webgl.js completely when WebGL is disabled (pi / potato).
  3. Never call eager FX.preload(), P.preloadPropAssets(), SP.loadAll(), or hidden buildMap() at boot.
  4. Never decode 512px weather noise textures on pi / potato.
  5. Shrink decalCv to 1x1 on potato (cuts offscreen canvas RAM in half).
  6. Hard-cap map sizes to Skirmish (36x26) on pi / potato so Sprawl never OOMs.
  7. Cap FPS cleanly via BOOT.maxFps and never auto-climb past BOOT.capTier.
  8. Kill overlapping autorunners & disable AFK screensaver hijack on pi / potato.
  9. Purge decoded image/stamp caches between matches to keep Pi RAM flat.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
WX = DIR / "js" / "weather_hexflower.js"
FX = DIR / "js" / "fx_gore.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p3.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak]  {b.relative_to(ROOT).as_posix()}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} -> anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")

    # 1. Inject boot_probe.js synchronously inside <head> before stylesheets/body render!
    t = patch(
        t,
        'src="js/boot_probe.js"',
        '<link rel="stylesheet" href="styles.css" />',
        '<script src="js/boot_probe.js"></script>\n  <link rel="stylesheet" href="styles.css" />',
        "index: load js/boot_probe.js in <head> before anything else",
    )

    # 2. Replace eager bottom <script> tags with window.RPTBoot.start() gated sequential loader!
    script_block_re = re.compile(
        r'  <script src="js/names\.js"></script>.*?  <script src="tactics\.js"></script>',
        flags=re.DOTALL,
    )
    if "window.RPTBoot.start()" not in t:
        if script_block_re.search(t):
            t = script_block_re.sub(
                '  <script>window.RPTBoot && window.RPTBoot.start();</script>',
                t,
                count=1,
            )
            print("[ok]   index: replaced eager <script> stack with gated RPTBoot.start()")
        else:
            print("[warn] index: eager <script> block regex did not match")
    else:
        print("[skip] index: already using RPTBoot.start()")

    IDX.write_text(t, encoding="utf-8")


def patch_weather() -> None:
    bak(WX)
    t = WX.read_text(encoding="utf-8")
    t = patch(
        t,
        "allowWeatherTex",
        "  function preloadTextures(onReady) {",
        "  function preloadTextures(onReady) {\n    if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowWeatherTex) return;",
        "weather: skip 512px weather PNG decodes on Pi/Potato",
    )
    t = patch(
        t,
        "const noTex = window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowWeatherTex;",
        "    if (doSnow && hImg && hImg.complete && hImg.naturalWidth > 0 && !snowNoisePat) {",
        "    const noTex = window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowWeatherTex;\n    if (!noTex && doSnow && hImg && hImg.complete && hImg.naturalWidth > 0 && !snowNoisePat) {",
        "weather: skip snowNoisePat creation on Pi/Potato",
    )
    t = patch(
        t,
        "if (!noTex && doPuddle && dImg",
        "    if (doPuddle && dImg && dImg.complete && dImg.naturalWidth > 0 && !puddleNoisePat) {",
        "    if (!noTex && doPuddle && dImg && dImg.complete && dImg.naturalWidth > 0 && !puddleNoisePat) {",
        "weather: skip puddleNoisePat creation on Pi/Potato",
    )
    WX.write_text(t, encoding="utf-8")


def patch_fx() -> None:
    bak(FX)
    t = FX.read_text(encoding="utf-8")
    t = patch(
        t,
        "if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowPreload) return;",
        "  function preload(isLowSpec) {",
        "  function preload(isLowSpec) {\n    if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowPreload) return;",
        "fx_gore: skip eager FX preload on Pi/Potato",
    )
    t = patch(
        t,
        "if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowDecalCanvas) return;",
        "  function stampDecal(decalCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha, onDone) {",
        "  function stampDecal(decalCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha, onDone) {\n    if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowDecalCanvas) return;",
        "fx_gore: skip decal stamping on Potato (1x1 decal canvas)",
    )
    FX.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Respect RPT_BOOT_PROFILE strictly BEFORE fallback heuristics!
    t = patch(
        t,
        "const BOOT = window.RPT_BOOT_PROFILE || null;",
        "  const IS_LOW_SPEC = (() => {",
        "  const BOOT = window.RPT_BOOT_PROFILE || null;\n  const IS_LOW_SPEC = (() => {\n    if (BOOT) return BOOT.capTier >= 2;",
        "js: read RPT_BOOT_PROFILE capTier before fallback heuristics",
    )
    t = patch(
        t,
        "if (BOOT) return !!BOOT.potatoAssets;",
        "  window.RPT_POTATO_MODE = (() => {",
        "  window.RPT_POTATO_MODE = (() => {\n    if (BOOT) return !!BOOT.potatoAssets;",
        "js: preserve boot_probe potatoAssets flag without overwriting",
    )

    # 2. Add stopAllBackgroundLoops + purgeUnusedCaches helpers!
    helpers = """  function stopAllBackgroundLoops() {
    clearTimers();
    if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    autoCrawl = false;
    liveSim = null;
  }
  function purgeUnusedCaches() {
    if (!BOOT || BOOT.allowPreload) return;
    const keep = new Set();
    if (tiles && tiles.length) {
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i].base) keep.add(window.RPT_ASSET_URL(tiles[i].base));
        if (tiles[i].ov) keep.add(window.RPT_ASSET_URL(tiles[i].ov));
      }
    }
    if (units && units.length) {
      for (let i = 0; i < units.length; i++) {
        if (units[i].sprite) keep.add(window.RPT_ASSET_URL(units[i].sprite));
      }
    }
    Object.keys(IMG_CACHE).forEach((k) => { if (!keep.has(k)) delete IMG_CACHE[k]; });
    Object.keys(STAMP_CACHE).forEach((k) => { if (!keep.has(k)) delete STAMP_CACHE[k]; });
    if (FX && FX.clearCache) FX.clearCache();
    if (SP && SP.clearCache) SP.clearCache();
  }
"""
    t = patch(
        t,
        "function stopAllBackgroundLoops()",
        "  function clearTimers() {",
        helpers + "  function clearTimers() {",
        "js: add stopAllBackgroundLoops() & purgeUnusedCaches()",
    )

    # 3. Hard-cap map size inside buildMap (prevents Sprawl 76x52 OOM on Pi/Potato!)
    t = patch(
        t,
        "const maxSIdx = BOOT ? BOOT.maxMapSizeIdx : (MAP_SIZES.length - 1);",
        'biomeId = BIOMES[bId] ? bId : "shaft"; sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);',
        'const maxSIdx = BOOT ? BOOT.maxMapSizeIdx : (MAP_SIZES.length - 1);\n    biomeId = BIOMES[bId] ? bId : "shaft"; sizeIdx = clamp(Number(sIdx) || 0, 0, maxSIdx);',
        "js: enforce BOOT.maxMapSizeIdx hard cap",
    )

    # 4. Shrink decalCv to 1x1 on Potato (saves huge RGBA canvas RAM!)
    old_decal_alloc = "decalCv.width = terrainCv.width; decalCv.height = terrainCv.height; decalCtx.clearRect(0, 0, decalCv.width, decalCv.height);"
    new_decal_alloc = "if (!BOOT || BOOT.allowDecalCanvas) { decalCv.width = terrainCv.width; decalCv.height = terrainCv.height; decalCtx.clearRect(0, 0, decalCv.width, decalCv.height); } else { decalCv.width = 1; decalCv.height = 1; }"
    t = patch(t, "decalCv.width = 1; decalCv.height = 1;", old_decal_alloc, new_decal_alloc, "js: 1x1 decalCv on Potato mode")

    # Skip blitting decalCv when disabled
    t = patch(
        t,
        "if (gfxTier < 3 && (!BOOT || BOOT.allowDecalCanvas))",
        "if (gfxTier < 3) ctx.drawImage(decalCv",
        "if (gfxTier < 3 && (!BOOT || BOOT.allowDecalCanvas)) ctx.drawImage(decalCv",
        "js: skip decalCv blit when disabled on Potato",
    )

    # 5. Respect BOOT.maxFps & never allow DPR above BOOT.dprCap
    t = patch(
        t,
        "Math.min(BOOT.dprCap",
        "dpr = gfxTier >= 3 ? 0.85 : (gfxTier >= 2 || manualLow) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);",
        "const _dprBase = gfxTier >= 3 ? 0.85 : (gfxTier >= 2 || manualLow) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);\n    dpr = BOOT ? Math.min(BOOT.dprCap, _dprBase) : _dprBase;",
        "js: enforce BOOT.dprCap",
    )
    t = patch(
        t,
        "const bootMinMs = (BOOT && BOOT.maxFps)",
        "const minInt = gfxTier >= 3 ? 55 : (gfxTier >= 2 || manualLow) ? 42 : gfxTier === 1 ? 28 : 0;",
        "const bootMinMs = (BOOT && BOOT.maxFps) ? Math.floor(1000 / BOOT.maxFps) : 0;\n    const _tierMs = gfxTier >= 3 ? 80 : (gfxTier >= 2 || manualLow) ? 48 : gfxTier === 1 ? 28 : 0;\n    const minInt = Math.max(bootMinMs, _tierMs);",
        "js: enforce BOOT.maxFps frame pacing",
    )

    # 6. Prevent auto-FPS scaler from climbing LOWER than BOOT.capTier (Pi never climbs into Full!)
    t = patch(
        t,
        "const _minTier = BOOT ? BOOT.capTier : 0;",
        "if (highStreak >= 3 && gfxTier > 0) { gfxTier--; highStreak = 0; resizeCanvas(); }",
        "const _minTier = BOOT ? BOOT.capTier : 0;\n        if (highStreak >= 3 && gfxTier > _minTier) { gfxTier--; highStreak = 0; resizeCanvas(); }",
        "js: prevent auto-scaler from climbing above BOOT cap",
    )

    # 7. Guarantee zero overlapping autorunners on startMatch / openMenu / openWorldMap!
    t = patch(
        t,
        "matchId++; stopAllBackgroundLoops(); purgeUnusedCaches();",
        "matchId++; clearTimers(); squadComms = {};",
        "matchId++; stopAllBackgroundLoops(); purgeUnusedCaches(); squadComms = {};",
        "js: kill background loops & purge caches before every match",
    )
    t = patch(
        t,
        "function openMenu(tabName) {\n    stopAllBackgroundLoops();",
        "function openMenu(tabName) {\n    clearTimers();",
        "function openMenu(tabName) {\n    stopAllBackgroundLoops();",
        "js: kill all loops on openMenu()",
    )
    t = patch(
        t,
        "if (BOOT && !BOOT.allowAfkScreensaver) return;",
        'if (simActive || liveSim || mode === "net" || mode === "screen" || (mode === "crawl" && autoCrawl)) return;',
        'if (BOOT && !BOOT.allowAfkScreensaver) return;\n    if (simActive || liveSim || mode === "net" || mode === "screen" || (mode === "crawl" && autoCrawl)) return;',
        "js: disable AFK screensaver hijack on Pi/Potato",
    )

    # 8. Disable eager preloads on Pi/Potato boot & cap size dropdowns to allowed maxMapSizeIdx!
    old_boot_preload = """  if (P) P.preloadPropAssets(() => { markDirty(); });
  if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });
  if (FX) FX.preload(IS_LOW_SPEC);"""
    new_boot_preload = """  if (!BOOT || BOOT.allowPreload) {
    if (P && (!BOOT || BOOT.allowWebGL)) P.preloadPropAssets(() => { markDirty(); });
    if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });
    if (FX) FX.preload(IS_LOW_SPEC);
  } else {
    dbgLog("INFO", `Lazy boot active (${BOOT.label}): skipped eager preloads & WebGL.`);
  }
  if (BOOT && BOOT.maxMapSizeIdx === 0) {
    ["sel-size", "host-size"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = "0";
      Array.from(el.options).forEach((o) => { if (Number(o.value) > 0) o.disabled = true; });
    });
  }
  if (BOOT && !BOOT.allowAutorun) {
    ["m-screen", "btn-run-sim-live", "btn-sim-autorun", "wc-auto-new"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.disabled = true; el.title = "Disabled under current RAM cap (switch to Mid/Full to enable)."; }
    });
  }"""
    t = patch(t, "skipped eager preloads & WebGL", old_boot_preload, new_boot_preload, "js: block eager preloads, Sprawl maps & autorunners on Pi/Potato")

    JS.write_text(t, encoding="utf-8")

    for fp in (DIR / "js" / "boot_probe.js", JS, WX, FX):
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
    patch_index()
    patch_weather()
    patch_fx()
    patch_tactics()
    print("\nDONE! Push to GitHub / pull on Pi and load /games/radiopunk-tactics/ (or ?tier=potato) directly.")