#!/usr/bin/env python3
"""tools/patch_tactics_pi_lite.py — Lighter startup, zero-WebGL Pi auto-detect, lazy props & 4-tier dynamic downgrade."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
PR = DIR / "js" / "props_webgl.js"
SP = DIR / "js" / "single_props.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".pilite.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak] {b.relative_to(ROOT)}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_props_webgl() -> None:
    if not PR.exists():
        print("[warn] Missing js/props_webgl.js")
        return
    bak(PR)
    t = PR.read_text(encoding="utf-8")
    t = patch(
        t,
        "if (window.RPT_LOW_SPEC) {",
        "function preloadPropAssets(onDone) {\n    if (onDone) readyListeners.push(onDone);\n    Object.values(PBR_PATHS).forEach(loadImg);",
        """function preloadPropAssets(onDone) {
    if (onDone) readyListeners.push(onDone);
    if (window.RPT_LOW_SPEC) {
      Object.values(PROP_DEFS).forEach((def) => { loadImg(def.fallbackSprite); loadImg(def.baseSprite); });
      pbrLoaded = true;
      const cbs = readyListeners.slice(); readyListeners = [];
      setTimeout(() => cbs.forEach((fn) => fn()), 60);
      return;
    }
    Object.values(PBR_PATHS).forEach(loadImg);""",
        "props_webgl: skip 4x 512px PBR textures in low-spec mode",
    )
    t = patch(
        t,
        "!window.RPT_LOW_SPEC && initWebGL()",
        "const canGl = initWebGL() && baseE.ok && maskE.ok &&",
        "const canGl = !window.RPT_LOW_SPEC && initWebGL() && baseE.ok && maskE.ok &&",
        "props_webgl: skip WebGL context creation in low-spec mode",
    )
    PR.write_text(t, encoding="utf-8")


def patch_single_props() -> None:
    if not SP.exists():
        print("[warn] Missing js/single_props.js")
        return
    bak(SP)
    t = SP.read_text(encoding="utf-8")
    t = patch(
        t,
        "const maxV = window.RPT_LOW_SPEC ? 2 : 6;",
        "const vi = ((variantIdx || 0) % 6 + 6) % 6;",
        "const maxV = window.RPT_LOW_SPEC ? 2 : 6;\n    const vi = ((variantIdx || 0) % maxV + maxV) % maxV;",
        "single_props: cap to 2 cached variants in low-spec mode",
    )
    t = patch(
        t,
        "window.RPT_LOW_SPEC ? (def.tallCard ? 76 : 44)",
        "const maxDim = def.tallCard ? 128 : 72;",
        "const maxDim = window.RPT_LOW_SPEC ? (def.tallCard ? 76 : 44) : (def.tallCard ? 128 : 72);",
        "single_props: smaller offscreen stamps on low-spec/Pi",
    )
    t = patch(
        t,
        "if (!window.RPT_LOW_SPEC) {\n    try {",
        "    try {\n      const id = cx.getImageData(0, 0, sw, sh);",
        "    if (!window.RPT_LOW_SPEC) {\n    try {\n      const id = cx.getImageData(0, 0, sw, sh);",
        "single_props: skip pixel-tint CPU loop on low-spec (open)",
    )
    t = patch(
        t,
        "/* end low-spec tint guard */",
        "    } catch (_) {\n      // Fallback: leave untinted crisp sprite if canvas pixel read blocked\n    }",
        "    } catch (_) {\n      // Fallback: leave untinted crisp sprite if canvas pixel read blocked\n    }\n    } /* end low-spec tint guard */",
        "single_props: skip pixel-tint CPU loop on low-spec (close)",
    )
    t = patch(
        t,
        "if (window.RPT_LOW_SPEC && !lazyKey)",
        "function loadAll(cb) {\n    if (cb) onLoadCb = cb;",
        "function loadAll(cb, lazyKey) {\n    if (cb) onLoadCb = cb;\n    if (window.RPT_LOW_SPEC && !lazyKey) return;",
        "single_props: lazy-load only needed sprites on low-spec",
    )
    SP.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Early low-spec / Pi auto-detection at frame 0 (before building maps or loading WebGL!)
    detect_block = """  const IS_LOW_SPEC = (() => {
    try {
      const q = new URLSearchParams(location.search).get("low");
      if (q === "1") return true;
      if (q === "0") return false;
      if (localStorage.getItem("gp_rpt_low") === "1") return true;
      const ua = navigator.userAgent || "";
      const mem = navigator.deviceMemory || 8;
      const cores = navigator.hardwareConcurrency || 8;
      if (mem <= 2) return true;
      if (/aarch64|armv7|armv6|raspbian/i.test(ua)) return true;
      if (/Linux/i.test(ua) && cores <= 4 && mem <= 4) return true;
    } catch (_) {}
    return false;
  })();
  window.RPT_LOW_SPEC = IS_LOW_SPEC;
"""
    t = patch(
        t,
        "window.RPT_LOW_SPEC =",
        "const DRAW_W = 42, DRAW_H = 26, RX = 21, RY = 13;",
        detect_block + "\n  const DRAW_W = 42, DRAW_H = 26, RX = 21, RY = 13;",
        "js: frame-0 Pi / low-spec auto-detector",
    )

    # 2. Boot directly into gfxTier=2 (LOW) when IS_LOW_SPEC is detected
    t = patch(
        t,
        "gfxTier = IS_LOW_SPEC ? 2 : 0",
        "let fpsAvg = 60, fpsFrames = 0, fpsTimer = performance.now(), gfxTier = 0, manualLow = false, lowStreak = 0, highStreak = 0;",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), gfxTier = IS_LOW_SPEC ? 2 : 0, manualLow = IS_LOW_SPEC, lowStreak = 0, highStreak = 0;",
        "js: start directly in low tier on Pi/low-spec",
    )

    # 3. 4-tier dynamic downgrade (adds Tier 3 POTATO emergency step)
    t = patch(
        t,
        "gfxTier < 3",
        "if (fpsAvg < 20) { lowStreak++; highStreak = 0; if (lowStreak >= 4 && gfxTier < 2) { gfxTier++; lowStreak = 0; resizeCanvas(); } }",
        "if (fpsAvg < 22) { lowStreak++; highStreak = 0; if (lowStreak >= 3 && gfxTier < 3) { gfxTier++; lowStreak = 0; window.RPT_LOW_SPEC = gfxTier >= 2; resizeCanvas(); markDirty(); } }",
        "js: add dynamic Tier 3 POTATO downgrade",
    )
    t = patch(
        t,
        'gfxTier === 3 ? "POTATO"',
        'const tag = manualLow ? "LOW" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";',
        'const tag = manualLow ? "LOW" : gfxTier === 3 ? "POTATO" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";',
        "js: FPS badge shows POTATO at Tier 3",
    )
    t = patch(
        t,
        "gfxTier >= 3 ? 0.85",
        "dpr = (gfxTier >= 2 || manualLow) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);",
        "dpr = gfxTier >= 3 ? 0.85 : (gfxTier >= 2 || manualLow) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);",
        "js: DPR 0.85 at Tier 3",
    )
    t = patch(
        t,
        "gfxTier >= 3 ? 55",
        "const minInt = (gfxTier >= 2 || manualLow) ? 42 : gfxTier === 1 ? 28 : 0;",
        "const minInt = gfxTier >= 3 ? 55 : (gfxTier >= 2 || manualLow) ? 42 : gfxTier === 1 ? 28 : 0;",
        "js: 18fps cap at Tier 3",
    )
    t = patch(
        t,
        "if (gfxTier >= 3 && tt.kind === 0",
        "const tt = tAt(c, r); if (!tt.spKey) continue;",
        "const tt = tAt(c, r); if (!tt.spKey) continue; if (gfxTier >= 3 && tt.kind === 0 && tt.spKey !== \"crate\" && tt.spKey !== \"oildrum\" && tt.spKey !== \"coil\") continue;",
        "js: skip decorative foliage props at Tier 3",
    )
    t = patch(
        t,
        "if (gfxTier >= 3) { u.drawX = pos.cx; u.drawY = pos.cy; }",
        "if (mv) { u.drawX += dx * (gfxTier >= 2 ? 0.5 : 0.28); u.drawY += dy * (gfxTier >= 2 ? 0.5 : 0.28); } else { u.drawX = pos.cx; u.drawY = pos.cy; }",
        "if (gfxTier >= 3) { u.drawX = pos.cx; u.drawY = pos.cy; } else if (mv) { u.drawX += dx * (gfxTier >= 2 ? 0.5 : 0.28); u.drawY += dy * (gfxTier >= 2 ? 0.5 : 0.28); } else { u.drawX = pos.cx; u.drawY = pos.cy; }",
        "js: snap unit movement cleanly at Tier 3",
    )

    # 4. Persist manual LOW toggle in localStorage
    t = patch(
        t,
        'localStorage.setItem("gp_rpt_low"',
        'document.getElementById("btn-fps").onclick = () => { manualLow = !manualLow; gfxTier = manualLow ? 2 : 0; resizeCanvas(); markDirty(); };',
        'document.getElementById("btn-fps").onclick = () => { manualLow = !manualLow; gfxTier = manualLow ? 2 : 0; window.RPT_LOW_SPEC = manualLow; try { localStorage.setItem("gp_rpt_low", manualLow ? "1" : "0"); } catch (_) {} resizeCanvas(); markDirty(); };',
        "js: persist manual LOW toggle across refreshes",
    )

    # 5. Lightweight startup boot: skip building giant 54x38 map twice + skip eager single_props preload on Pi
    t = patch(
        t,
        "if (!IS_LOW_SPEC) buildMap(\"shaft\", 0);",
        'resizeCanvas(); buildMap("shaft", 1);',
        'resizeCanvas(); if (!IS_LOW_SPEC) buildMap("shaft", 0); else { const ss = document.getElementById("sel-size"); if (ss) ss.value = "0"; const hs = document.getElementById("host-size"); if (hs) hs.value = "0"; }',
        "js: light startup boot (default Skirmish on Pi, zero hidden map bake)",
    )
    t = patch(
        t,
        "if (!units.length && !IS_LOW_SPEC) buildMap",
        'if (!units.length) buildMap("shaft", 1);',
        'if (!units.length && !IS_LOW_SPEC) buildMap("shaft", 0);',
        "js: stop double-baking backdrop map after manifest fetch",
    )
    t = patch(
        t,
        "if (SP && !IS_LOW_SPEC) SP.loadAll",
        "if (SP) SP.loadAll(() => { markDirty(); });",
        "if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });",
        "js: skip eager 18-PNG decode on Pi boot",
    )

    # 6. Lazy-load placed single-tile props on Pi when a battle actually starts
    t = patch(
        t,
        "if (SP && IS_LOW_SPEC && !simActive)",
        "invalidateReach();\n    if (!simActive) { terrainCv.width",
        "if (SP && IS_LOW_SPEC && !simActive) { SP.loadAll(() => markDirty(), true); }\n    invalidateReach();\n    if (!simActive) { terrainCv.width",
        "js: lazy-load single_props only when entering a battle on Pi",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_props_webgl()
    patch_single_props()
    patch_tactics()
    print("\nDONE! On Pi launch directly at /games/radiopunk-tactics/?low=1 (no iframe wrapper!).")