#!/usr/bin/env python3
"""tools/patch_part2_tactics_potato_sim.py
Part 2 Radiopunk Tactics upgrades:
  1. Fixes every-other-row vertical blur at zoom: COL_STEP = 31, ROW_STEP = 26 (pure integer odd-q offset 13!),
     imageSmoothingEnabled = false on all canvases, and rounded draw coordinates.
  2. Adds Potato PC 64px / 32-color mode (Tier 3) with seamless /assets/ -> /assets_potato/ rewriting,
     fallback onerror, clickable FPS mode cycle (AUTO -> PI LOW -> POTATO 64PX -> FULL), ?potato=1,
     and auto-escalation if Tier 2 (PI LOW) still drops under 18 FPS! Identical MP math across all tiers.
  3. Wires the 10-Day (or until failure) Campaign World Autorunner + Master Markdown Log button into Sim & Tools,
     tracking fights (10-battle table format), hooks/climbs/frosts/trades, level-ups, character diffs & economy.
  4. Upgrades Overworld auto-trading so all squadmates swap weapons, melee, nades, and 3-slot consumables cleanly.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
FX = DIR / "js" / "fx_gore.js"
SP = DIR / "js" / "single_props.js"
PR = DIR / "js" / "props_webgl.js"
WX = DIR / "js" / "weather_hexflower.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p2.bak")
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
    old_auto = '<button id="btn-sim-autorun" style="background:var(--ochre);" type="button">Launch Auto-Runner Continuum</button>'
    new_auto = (
        '<div class="form-row"><label for="sim-camp-days">Master Log Day Cap:</label>'
        '<select id="sim-camp-days"><option value="10" selected>10 Days (or Until Failure)</option>'
        '<option value="20">20 Days (or Until Failure)</option><option value="30">30 Days (or Until Failure)</option></select></div>\n'
        '              <button id="btn-run-camp-master" class="act" type="button">Run Campaign Master Log (.md)</button>\n'
        '              <button id="btn-sim-autorun" style="background:var(--ochre);" type="button">Launch Auto-Runner Continuum</button>'
    )
    t = patch(t, 'id="btn-run-camp-master"', old_auto, new_auto, "index: add Campaign Master Log button + Day Cap selector")
    t = patch(
        t,
        'title="Click to cycle: Auto -> Pi Low -> Potato 64px (32-color) -> Full"',
        'title="Auto-scales under 28 FPS. Click to toggle Pi Low mode."',
        'title="Click to cycle: Auto -> Pi Low -> Potato 64px (32-color) -> Full"',
        "index: update FPS button tooltip",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_fx() -> None:
    bak(FX)
    t = FX.read_text(encoding="utf-8")
    t = patch(
        t,
        "const resolved = window.RPT_ASSET_URL ?",
        """  function getImg(src) {
    if (!src) return null;
    if (!CACHE[src]) {
      const im = new Image();
      im.src = src;
      CACHE[src] = im;
    }
    return CACHE[src];
  }""",
        """  function getImg(src) {
    if (!src) return null;
    const resolved = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    if (!CACHE[resolved]) {
      const im = new Image();
      im.onerror = () => { if (resolved !== src && im.src !== src) im.src = src; };
      im.src = resolved;
      CACHE[resolved] = im;
    }
    return CACHE[resolved];
  }""",
        "fx_gore: Potato asset resolver + safe fallback",
    )
    t = patch(
        t,
        "clearCache:",
        "clearFx: () => { activeFx.length = 0; },",
        "clearFx: () => { activeFx.length = 0; },\n    clearCache: () => { Object.keys(CACHE).forEach((k) => delete CACHE[k]); },",
        "fx_gore: add clearCache for live Potato switch",
    )
    t = patch(
        t,
        "decalCtx.imageSmoothingEnabled = false;",
        "decalCtx.save();",
        "decalCtx.save();\n      decalCtx.imageSmoothingEnabled = false;",
        "fx_gore: disable smoothing on decal stamps",
    )
    FX.write_text(t, encoding="utf-8")


def patch_single_props() -> None:
    bak(SP)
    t = SP.read_text(encoding="utf-8")
    t = patch(
        t,
        "const resolved = window.RPT_ASSET_URL ?",
        """    for (const def of Object.values(PROPS)) {
      const url = enc(def.file);
      if (imgCache[url]) continue;
      const im = new Image();
      im.onload = () => { if (onLoadCb) onLoadCb(); };
      im.src = url;
      imgCache[url] = im;
    }""",
        """    for (const def of Object.values(PROPS)) {
      const rawUrl = enc(def.file);
      const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(rawUrl) : rawUrl;
      if (imgCache[url]) continue;
      const im = new Image();
      im.onerror = () => { if (url !== rawUrl && im.src !== rawUrl) im.src = rawUrl; };
      im.onload = () => { if (onLoadCb) onLoadCb(); };
      im.src = url;
      imgCache[url] = im;
    }""",
        "single_props: Potato asset resolver",
    )
    t = patch(
        t,
        "const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(enc(def.file))",
        "const url = enc(def.file);\n    const im = imgCache[url];",
        "const rawUrl = enc(def.file);\n    const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(rawUrl) : rawUrl;\n    const im = imgCache[url];",
        "single_props: Potato stamp lookup",
    )
    t = patch(
        t,
        "cx.imageSmoothingEnabled = false;",
        "const cx = cv.getContext(\"2d\");\n    cx.drawImage(im, 0, 0, sw, sh);",
        "const cx = cv.getContext(\"2d\");\n    cx.imageSmoothingEnabled = false;\n    cx.drawImage(im, 0, 0, sw, sh);",
        "single_props: nearest-neighbor crisp stamp draw",
    )
    t = patch(
        t,
        "clearCache:",
        "window.RPTSingleProps = { PROPS, BIOME_POOLS, BIOME_TINTS, loadAll, getVariantStamp, pickForRole };",
        "window.RPTSingleProps = { PROPS, BIOME_POOLS, BIOME_TINTS, loadAll, getVariantStamp, pickForRole, clearCache: () => { Object.keys(imgCache).forEach((k) => delete imgCache[k]); Object.keys(variantCache).forEach((k) => delete variantCache[k]); } };",
        "single_props: add clearCache for live Potato switch",
    )
    SP.write_text(t, encoding="utf-8")


def patch_props_webgl() -> None:
    bak(PR)
    t = PR.read_text(encoding="utf-8")
    t = patch(
        t,
        "const resolved = window.RPT_ASSET_URL ?",
        """  function loadImg(url) {
    if (imgCache[url]) return imgCache[url];
    const entry = { img: new Image(), ok: false, failed: false };
    entry.img.crossOrigin = "anonymous";
    entry.img.onload = () => { entry.ok = true; checkReady(); };
    entry.img.onerror = () => { entry.failed = true; checkReady(); };
    entry.img.src = url;
    imgCache[url] = entry;
    return entry;
  }""",
        """  function loadImg(url) {
    const resolved = (window.RPT_ASSET_URL && !String(url).includes("car_1_masks")) ? window.RPT_ASSET_URL(url) : url;
    if (imgCache[resolved]) return imgCache[resolved];
    const entry = { img: new Image(), ok: false, failed: false };
    entry.img.crossOrigin = "anonymous";
    entry.img.onload = () => { entry.ok = true; checkReady(); };
    entry.img.onerror = () => {
      if (resolved !== url && entry.img.src !== url) { entry.img.src = url; return; }
      entry.failed = true; checkReady();
    };
    entry.img.src = resolved;
    imgCache[resolved] = entry;
    return entry;
  }""",
        "props_webgl: Potato asset resolver (keeps car_1_masks RGB intact)",
    )
    t = patch(
        t,
        "oc.imageSmoothingEnabled = false;",
        'const oc = outCv.getContext("2d");\n    oc.drawImage(bestFb, 0, 0, w, h);',
        'const oc = outCv.getContext("2d");\n    oc.imageSmoothingEnabled = false;\n    oc.drawImage(bestFb, 0, 0, w, h);',
        "props_webgl: crisp 2D vehicle fallback draw",
    )
    PR.write_text(t, encoding="utf-8")


def patch_weather() -> None:
    bak(WX)
    t = WX.read_text(encoding="utf-8")
    t = patch(
        t,
        "window.RPT_ASSET_URL ? window.RPT_ASSET_URL(TEX_HEIGHT)",
        'if (!hImg) { hImg = new Image(); hImg.onload = () => { snowNoisePat = null; if (onReady) onReady(); }; hImg.src = TEX_HEIGHT; }',
        'if (!hImg) { hImg = new Image(); hImg.onload = () => { snowNoisePat = null; if (onReady) onReady(); }; hImg.src = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(TEX_HEIGHT) : TEX_HEIGHT; }',
        "weather: Potato 64px height texture",
    )
    t = patch(
        t,
        "window.RPT_ASSET_URL ? window.RPT_ASSET_URL(TEX_DIFF)",
        'if (!dImg) { dImg = new Image(); dImg.onload = () => { puddleNoisePat = null; if (onReady) onReady(); }; dImg.src = TEX_DIFF; }',
        'if (!dImg) { dImg = new Image(); dImg.onload = () => { puddleNoisePat = null; if (onReady) onReady(); }; dImg.src = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(TEX_DIFF) : TEX_DIFF; }',
        "weather: Potato 64px diffuse texture",
    )
    WX.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Global Potato mode resolver (MUST sit at top before any asset loads!)
    potato_boot = """  window.RPT_POTATO_MODE = (() => {
    try {
      const q = new URLSearchParams(location.search).get("potato");
      if (q === "1") return true;
      if (q === "0") return false;
      return localStorage.getItem("gp_rpt_potato") === "1";
    } catch (_) { return false; }
  })();
  window.RPT_ASSET_URL = (url) => {
    if (!url || typeof url !== "string" || !window.RPT_POTATO_MODE) return url;
    return url.replace("/games/radiopunk-tactics/assets/", "/games/radiopunk-tactics/assets_potato/");
  };
"""
    t = patch(
        t,
        "window.RPT_ASSET_URL =",
        "const DRAW_W = 42, DRAW_H = 26, RX = 21, RY = 13;",
        potato_boot + "\n  const DRAW_W = 42, DRAW_H = 26, RX = 21, RY = 13;",
        "js: boot Potato 64px/32c asset resolver",
    )

    # 2. FIX EVERY-OTHER-ROW VERTICAL BLUR: Pure integer hex stepping (ROW_STEP 26 -> half is exact 13, COL_STEP 31)!
    t = patch(
        t,
        "const COL_STEP = 31, ROW_STEP = 26",
        "const COL_STEP = 30.5, ROW_STEP = 25, LAYER_H = 8;",
        "const COL_STEP = 31, ROW_STEP = 26, LAYER_H = 8;",
        "js: fix every-other-row blur via integer COL_STEP=31 & ROW_STEP=26",
    )

    # 3. Boot directly into Tier 3 Potato if ?potato=1 or saved in localStorage
    t = patch(
        t,
        "gfxTier = window.RPT_POTATO_MODE ? 3",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 4500, gfxTier = IS_LOW_SPEC ? 2 : 0, manualLow = IS_LOW_SPEC, lowStreak = 0, highStreak = 0;",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 4500, gfxTier = window.RPT_POTATO_MODE ? 3 : (IS_LOW_SPEC ? 2 : 0), manualLow = window.RPT_POTATO_MODE || IS_LOW_SPEC, lowStreak = 0, highStreak = 0, gfxModePref = window.RPT_POTATO_MODE ? 'potato' : (IS_LOW_SPEC ? 'pi' : 'auto');",
        "js: initialize 4-tier gfxModePref (auto/pi/potato/full)",
    )
    # Fallback in case Part 1 wasn't run beforehand
    t = patch(
        t,
        "gfxModePref =",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), gfxTier = IS_LOW_SPEC ? 2 : 0, manualLow = IS_LOW_SPEC, lowStreak = 0, highStreak = 0;",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 4500, gfxTier = window.RPT_POTATO_MODE ? 3 : (IS_LOW_SPEC ? 2 : 0), manualLow = window.RPT_POTATO_MODE || IS_LOW_SPEC, lowStreak = 0, highStreak = 0, gfxModePref = window.RPT_POTATO_MODE ? 'potato' : (IS_LOW_SPEC ? 'pi' : 'auto');",
        "js: initialize gfxModePref (fallback anchor)",
    )

    # 4. Crisp nearest-neighbor getImg + Potato path swap + fallback onerror + cache key separation
    old_getimg = """  function getImg(src, bakeStamp) {
    if (!src || simActive) return null;
    let im = IMG_CACHE[src];
    if (!im) {
      im = new Image();
      im.onload = () => {
        if (bakeStamp && !STAMP_CACHE[src]) {
          const sc = document.createElement("canvas"); sc.width = DRAW_W; sc.height = DRAW_H;
          const sctx = sc.getContext("2d"); sctx.imageSmoothingEnabled = false; sctx.drawImage(im, 0, 0, DRAW_W, DRAW_H);
          STAMP_CACHE[src] = sc;
        }
        if (tiles.length && bakeStamp && !simActive) bakeAllTerrain();
        markDirty();
      };
      im.src = src; IMG_CACHE[src] = im;
    }
    return im;
  }
  const getStamp = (src) => STAMP_CACHE[src] || null;"""
    new_getimg = """  function getImg(src, bakeStamp) {
    if (!src || simActive) return null;
    const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    let im = IMG_CACHE[url];
    if (!im) {
      im = new Image();
      im.onerror = () => { if (url !== src && im.src !== src) im.src = src; };
      im.onload = () => {
        if (bakeStamp && !STAMP_CACHE[url]) {
          const sc = document.createElement("canvas"); sc.width = DRAW_W; sc.height = DRAW_H;
          const sctx = sc.getContext("2d"); sctx.imageSmoothingEnabled = false; sctx.drawImage(im, 0, 0, DRAW_W, DRAW_H);
          STAMP_CACHE[url] = sc;
        }
        if (tiles.length && bakeStamp && !simActive) bakeAllTerrain();
        markDirty();
      };
      im.src = url; IMG_CACHE[url] = im;
    }
    return im;
  }
  const getStamp = (src) => {
    const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    return STAMP_CACHE[url] || STAMP_CACHE[src] || null;
  };
  function applyPotatoMode(on) {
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
    t = patch(t, "function applyPotatoMode(", old_getimg, new_getimg, "js: Potato getImg switcher + applyPotatoMode helper")

    # 5. Disable smoothing inside bakeAllTerrain & drawTileTo + round all pixel coordinates!
    t = patch(
        t,
        "terrainCtx.imageSmoothingEnabled = false;",
        "terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height);",
        "terrainCtx.imageSmoothingEnabled = false;\n    decalCtx.imageSmoothingEnabled = false;\n    terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height);",
        "js: disable smoothing on terrainCtx & decalCtx",
    )
    t = patch(
        t,
        "const ox = Math.round(",
        "const ox = terrainPadX + c * COL_STEP, baseY = terrainPadY + r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0), oy = baseY - t.z * LAYER_H;",
        "const ox = Math.round(terrainPadX + c * COL_STEP), baseY = Math.round(terrainPadY + r * ROW_STEP + ((c & 1) ? Math.round(ROW_STEP * 0.5) : 0)), oy = Math.round(baseY - t.z * LAYER_H);",
        "js: integer-round tile bake origins",
    )
    t = patch(
        t,
        "tc.drawImage(st, Math.round(ox - RX), Math.round(oy - RY))",
        "if (st) tc.drawImage(st, ox - RX, oy - RY);",
        "tc.imageSmoothingEnabled = false;\n    if (st) tc.drawImage(st, Math.round(ox - RX), Math.round(oy - RY));",
        "js: integer nearest-neighbor hex cap blit",
    )
    t = patch(
        t,
        "ctx.drawImage(st, Math.round(di.p.cx - dw * 0.5)",
        "ctx.drawImage(st, di.p.cx - dw * 0.5, anchorY, dw, dh);",
        "ctx.drawImage(st, Math.round(di.p.cx - dw * 0.5), Math.round(anchorY), Math.round(dw), Math.round(dh));",
        "js: integer-snap single prop draw coords",
    )
    t = patch(
        t,
        "const x = Math.round(u.drawX), y = Math.round(u.drawY);",
        "const isSel = u.id === selId && u.hp > 0, bob = (isSel && gfxTier === 0 && !manualLow) ? Math.sin(tNow * 0.007) * 2.5 : 0, x = u.drawX, y = u.drawY;",
        "const isSel = u.id === selId && u.hp > 0, bob = (isSel && gfxTier === 0 && !manualLow) ? Math.round(Math.sin(tNow * 0.007) * 2) : 0, x = Math.round(u.drawX), y = Math.round(u.drawY);",
        "js: integer-snap unit portraits at high zoom",
    )

    # 6. Auto-escalate PI LOW -> POTATO 64px/32c when FPS stays low + cycle button!
    old_fps_esc = "if (lowStreak >= 5 && gfxTier < 3) { gfxTier++; lowStreak = 0; resizeCanvas(); markDirty(); }"
    new_fps_esc = "if (lowStreak >= 4 && gfxTier < 3) { gfxTier++; lowStreak = 0; if (gfxTier === 3) applyPotatoMode(true); else { window.RPT_LOW_SPEC = gfxTier >= 2; resizeCanvas(); markDirty(); } }"
    t = patch(t, "if (gfxTier === 3) applyPotatoMode(true);", old_fps_esc, new_fps_esc, "js: auto-escalate Tier 2 PI -> Tier 3 Potato 64px/32c")

    old_fps_btn = 'document.getElementById("btn-fps").onclick = () => { manualLow = !manualLow; gfxTier = manualLow ? 2 : 0; window.RPT_LOW_SPEC = manualLow; try { localStorage.setItem("gp_rpt_low", manualLow ? "1" : "0"); } catch (_) {} resizeCanvas(); markDirty(); };'
    new_fps_btn = '''document.getElementById("btn-fps").onclick = () => {
    const order = ["auto", "pi", "potato", "full"];
    gfxModePref = order[(order.indexOf(gfxModePref) + 1) % order.length];
    if (gfxModePref === "auto") { manualLow = false; gfxTier = 0; applyPotatoMode(false); try { localStorage.setItem("gp_rpt_low", "0"); } catch (_) {} }
    else if (gfxModePref === "pi") { manualLow = true; gfxTier = 2; applyPotatoMode(false); try { localStorage.setItem("gp_rpt_low", "1"); } catch (_) {} }
    else if (gfxModePref === "potato") { manualLow = true; gfxTier = 3; applyPotatoMode(true); try { localStorage.setItem("gp_rpt_low", "1"); } catch (_) {} }
    else { manualLow = true; gfxTier = 0; applyPotatoMode(false); try { localStorage.setItem("gp_rpt_low", "0"); } catch (_) {} }
    const pill = document.getElementById("btn-fps");
    if (pill) pill.textContent = `FPS ${fpsAvg} ${gfxModePref === "potato" ? "POTATO" : gfxModePref.toUpperCase()}`;
  };'''
    t = patch(t, 'const order = ["auto", "pi", "potato", "full"];', old_fps_btn, new_fps_btn, "js: clickable 4-mode FPS switcher (AUTO/PI/POTATO/FULL)")

    # 7. Telemetry counters for hooks / climbs / frosts / trades (liveSim + simActive!)
    t = patch(
        t,
        "function simRecStat(",
        "function simRecGrenade(name, field, amt) {",
        """function simRecStat(field, amt) {
    const _sc = simActive || liveSim;
    if (!_sc) return;
    _sc.row[field] = (_sc.row[field] || 0) + (amt || 1);
    if (_sc.stats && _sc.stats.totals) _sc.stats.totals[field] = (_sc.stats.totals[field] || 0) + (amt || 1);
  }
  function simRecGrenade(name, field, amt) {""",
        "js: simRecStat helper for hooks/climbs/frosts/trades",
    )
    t = patch(t, 'simRecStat("hooks", 1);', 'addFloat(tgt.col, tgt.row, `DRAG ${atkStr}/${defStr}`, "#21cbc2");', 'simRecStat("hooks", 1);\n              addFloat(tgt.col, tgt.row, `DRAG ${atkStr}/${defStr}`, "#21cbc2");', "js: track hook drags in sim report")
    t = patch(t, 'simRecStat("climbs", 1);', 'addFloat(u.col, u.row, `SLIP! D${climbRoll}/${climbDc}`, "#ff9b3b");', 'simRecStat("climbs", 1);\n        addFloat(u.col, u.row, `SLIP! D${climbRoll}/${climbDc}`, "#ff9b3b");', "js: track climb slips in sim report")
    t = patch(t, 'simRecStat("climbs", 1); addFloat(tc, tr', 'addFloat(tc, tr, `CLIMB! ${climbRoll}/${climbDc}`, "#52ff96");', 'simRecStat("climbs", 1); addFloat(tc, tr, `CLIMB! ${climbRoll}/${climbDc}`, "#52ff96");', "js: track climb successes in sim report")
    t = patch(t, 'simRecStat("frosts", 1);', 'addFloat(u.col, u.row, `FROST ${conRoll}/${coldDc}`, "#89d4ff");', 'simRecStat("frosts", 1);\n            addFloat(u.col, u.row, `FROST ${conRoll}/${coldDc}`, "#89d4ff");', "js: track frostbite failures in sim report")
    t = patch(t, 'simRecStat("trades", 1);', 'pushFeed(`${u.name} passed ${needy.items[eSlot].display_name} to ${needy.name}`, "#52ff96");', 'simRecStat("trades", 1);\n          pushFeed(`${u.name} passed ${needy.items[eSlot].display_name} to ${needy.name}`, "#52ff96");', "js: track mid-battle item trades in sim report")

    # 8. Add Campaign Master Log runner (10/20/30 Days or Until Failure) with full state isolation & trading!
    master_runner = r'''
  // ---------- 10-DAY (OR UNTIL FAILURE) CAMPAIGN AUTORUNNER & MASTER LOG ----------
  function runOneHeadlessCampaign(num, maxSteps, targetDays) {
    const goalDays = Math.max(1, Number(targetDays) || 10);
    const snapAll = {
      crawl, cols, rows, biomeId, sizeIdx, tiles, units, nFactions, turn, activeSide,
      selId, gameOver, mode, matchId, reachCache, mapProps, activeGauntlet, pendingEncounter, curWeather, gameHour
    };
    const stats = {
      battles: [], factions: {}, weapons: {}, grenades: {}, mvps: [], elapsedMs: 0,
      kinds: {
        sentient: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
        feral:    { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
      },
      totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0, hooks: 0, climbs: 0, frosts: 0, trades: 0 },
    };

    const fac = pick(FACTIONS), pool = N.cleanRosterPool(ROSTER, fac.id), usedN = new Set();
    const party = [0, 1, 2].map((i) => buildMemberProfile(fac.id, pool[i % pool.length], 1, 105, usedN));
    const wTiles = [];
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const bioKey = r <= 2 ? "frozen" : r >= WC_ROWS - 3 ? "silt" : (c % 5 === 0 ? "cargo" : Math.random() < 0.32 ? "marsh" : "shaft");
      const roll = Math.random(); let nodeType = "wild", name = "", danger = (r === 0 || r === WC_ROWS - 1) ? 2 : 1;
      if (roll < 0.11) { nodeType = "highrise"; name = "Highrise " + pick(NODE_NAMES); danger = 0; }
      else if (roll < 0.20) { nodeType = "outpost"; name = "Outpost " + (c + r * 3); danger = 0; }
      else if (roll < 0.26) { nodeType = "dock"; name = "Dock " + (c + 1); danger = 0; }
      else if (roll < 0.40) { nodeType = "ruin"; name = pick(["Sunken Sub", "Plowshare Cut", "Cinder Yard", "Bile Sump", "Old Overpass"]); danger = 2; }
      wTiles.push({ col: c, row: r, biome: bioKey, nodeType, name, danger, base: "", ov: "", visited: false, cleared: false });
    }
    const st0 = wTiles[5 * WC_COLS + 2]; st0.nodeType = "highrise"; st0.name = "Start Highrise"; st0.danger = 0; st0.visited = true;
    const goal = W.rollSquadGoal(fac.id, party);
    crawl = {
      facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8,
      fuel: 16, food: 16, creds: 120, battlesFought: 0, insideSettlement: true, joinedFaction: null,
      pos: { col: 2, row: 5 }, tiles: wTiles, party,
      stash: [pickBudgetItem(["heal", "vice"], 45), pickBudgetItem(["gun", "melee"], 90), cloneObj(pick(COLOR_NADES))],
      worldLog: []
    };
    ensureCrawlStructs(crawl);

    const charHist = {};
    const snapMember = (m) => {
      if (!charHist[m.name]) {
        charHist[m.name] = {
          name: m.name, species: m.species, personality: m.personality,
          startLv: m.level || 1, endLv: m.level || 1,
          endHp: m.hp, endMaxHp: m.maxHp, str: m.str, dex: m.dex, con: m.con,
          startGun: m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed"),
          endGun: m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed"),
          resistsTxt: "", kills: m.kills || 0, status: "ACTIVE"
        };
      }
      const ch = charHist[m.name];
      ch.endLv = m.level || 1; ch.endHp = m.hp; ch.endMaxHp = m.maxHp;
      ch.str = m.str; ch.dex = m.dex; ch.con = m.con;
      ch.endGun = m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed");
      ch.kills = m.kills || 0;
      const rs = Object.entries(m.resists || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k.slice(0, 4)} ${Math.round(v * 100)}%`);
      ch.resistsTxt = rs.join(", ");
    };
    party.forEach(snapMember);

    const highlights = [];
    const weathersSeen = new Set();
    let battleNum = 0, steps = 0, wins = 0, losses = 0, wbBeaten = 0, invests = 0, siegesBroken = 0, outpostsFounded = 0;
    let scrapSold = 0, gearBought = 0, supBought = 0, gearSwaps = 0, trades = 0, invUses = 0, levelUps = 0;
    let peakCreds = crawl.creds, outcome = `SURVIVED ${goalDays} DAYS`;

    const loop = W.createLoopTracker(10);
    logWorld(`Start: ${fac.name}, Goal=${goal.label} (d4=${goal.die}), Crew=[${party.map((p) => `${p.name}/${p.species}/LV${p.level}`).join(", ")}]`);

    function smartEquipAndTradeParty() {
      const sents = crawl.party.filter((p) => !p.isFeral);
      if (!sents.length) return;
      for (let i = crawl.stash.length - 1; i >= 0; i--) {
        const it = crawl.stash[i];
        if (!it || it.role === "resource") continue;
        if (it.color) {
          const target = sents.find((m) => !m.nade);
          if (target) { target.nade = it; crawl.stash.splice(i, 1); gearSwaps++; highlights.push(`[D${crawl.day}] Equipped ${it.name} -> ${target.name}`); continue; }
        } else if (it.role === "sniper" || it.role === "gun") {
          const bestUp = sents.slice().sort((a, b) => itemVal(a.weapon) - itemVal(b.weapon))[0];
          if (bestUp && itemVal(it) > itemVal(bestUp.weapon)) {
            const old = bestUp.weapon; bestUp.weapon = it; crawl.stash.splice(i, 1);
            if (old) crawl.stash.push(old);
            gearSwaps++; highlights.push(`[D${crawl.day}] Upgraded gun: ${bestUp.name} took ${it.display_name} (dropped ${old ? old.display_name : "none"})`);
          }
        } else if (it.role === "melee") {
          const bestUp = sents.slice().sort((a, b) => itemVal(a.melee) - itemVal(b.melee))[0];
          if (bestUp && itemVal(it) > itemVal(bestUp.melee)) {
            const old = bestUp.melee; bestUp.melee = it; crawl.stash.splice(i, 1);
            if (old) crawl.stash.push(old);
            gearSwaps++; highlights.push(`[D${crawl.day}] Upgraded melee: ${bestUp.name} took ${it.display_name}`);
          }
        } else if (it.role === "heal" || it.role === "vice") {
          const needer = sents.slice().sort((a, b) => a.items.filter(Boolean).length - b.items.filter(Boolean).length)[0];
          const emptyIdx = needer ? needer.items.indexOf(null) : -1;
          if (emptyIdx >= 0) {
            needer.items[emptyIdx] = it; crawl.stash.splice(i, 1);
            trades++; highlights.push(`[D${crawl.day}] Issued ${it.display_name} -> ${needer.name} slot ${emptyIdx + 1}`);
          }
        }
      }
      // Party-to-party heal balancing: healthy stacked units hand extras to empty hurt buddies
      for (const giver of sents) {
        for (let si = 0; si < 3; si++) {
          const gIt = giver.items[si];
          if (!gIt || gIt.role !== "heal") continue;
          const gHeals = giver.items.filter((x) => x && x.role === "heal").length;
          if (gHeals < 2) break;
          const rec = sents.find((r) => r !== giver && !r.items.some((x) => x && x.role === "heal") && r.items.includes(null));
          if (!rec) break;
          rec.items[rec.items.indexOf(null)] = gIt;
          giver.items[si] = null;
          trades++; highlights.push(`[D${crawl.day}] Trade: ${giver.name} gave ${gIt.display_name} -> ${rec.name}`);
        }
      }
    }

    function simDayTick() {
      if (WX) {
        const ws = WX.stepOverworldWeather(crawl, WC_COLS, WC_ROWS, wcTile(crawl.pos.col, crawl.pos.row)?.biome || "shaft");
        weathersSeen.add(ws.label);
        logWorld(`Weather front: ${ws.label} (${ws.pressure} ${ws.mb}mb)`);
      }
      if (ST) ST.processDailyPayouts(crawl, pickBudgetItem).forEach((l) => logWorld(l));
      if (ST && WB) {
        ST.stepSettlementDiplomacy(crawl, FACTIONS, (fObj, sc, sr) => {
          const wb = WB.createWarband(fObj, sc, sr, 2, 1, 105, false, N, buildMemberProfile, ROSTER);
          crawl.warbands.push(wb); return wb;
        }).forEach((l) => logWorld(l));
      }
      if (WB) WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn).forEach((l) => logWorld(l));
      if (ST) ST.tickSieges(crawl, (st) => {
        const dead = [];
        crawl.party = crawl.party.filter((p) => {
          p.hp -= 5;
          if (p.hp <= 0) { dead.push(p.name); if (charHist[p.name]) charHist[p.name].status = `STARVED Day ${crawl.day} (${st.name})`; return false; }
          return true;
        });
        if (dead.length) { logWorld(`Starved in ${st.name}: ${dead.join(", ")}`); highlights.push(`[D${crawl.day}] Starved in siege: ${dead.join(", ")}`); }
      }).forEach((l) => logWorld(l));
      if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);
    }

    function runRealSkirmish(bio, enemyList, eCount, avgLv, avgBudget, label) {
      battleNum++;
      const row = {
        num: battleNum, day: crawl.day, biome: BIOMES[bio]?.name || bio, size: "36x26",
        factions: "", winner: "Draw", turns: 0, alive: 0, total: 0,
        shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0,
        hooks: 0, climbs: 0, frosts: 0, trades: 0
      };
      simActive = { stats, row };
      buildMap(bio, 0);
      if (curWeather?.label) weathersSeen.add(curWeather.label);
      nFactions = 2; turn = 1; activeSide = 0; gameOver = false;
      const foeFac = pick(FACTIONS.filter((f) => f.id !== crawl.facId));
      units = spawnSquad(0, fac, crawl.party).concat(enemyList ? spawnSquad(1, foeFac, enemyList) : spawnSquad(1, foeFac, null, eCount, avgLv, avgBudget));
      row.total = units.length;
      row.factions = `${fac.name.split(" ")[0]} vs ${foeFac.name.split(" ")[0]}${label ? " (" + label + ")" : ""}`;

      while (!gameOver && turn <= 35) {
        const actors = units.filter((u) => u.side === activeSide && u.hp > 0);
        for (const u of actors) { if (gameOver) break; executeAiUnit(u, d6()); }
        endTurn(false);
      }

      const alive = units.filter((u) => u.hp > 0);
      row.turns = turn; row.alive = alive.length;
      row.winner = alive.some((u) => u.side === 0) ? fac.name : (alive.length ? foeFac.name : "Draw");
      stats.battles.push(row);

      for (const fn of new Set(units.map((u) => u.facName))) {
        const ft = stats.factions[fn] || (stats.factions[fn] = { name: fn, matches: 0, wins: 0, turnsSum: 0, kills: 0, downs: 0, deaths: 0 });
        ft.matches++; ft.turnsSum += turn;
        if (fn === row.winner) ft.wins++;
      }
      for (const u of units) {
        const ft = stats.factions[u.facName];
        if (ft) { ft.kills += u.kills || 0; ft.downs += u._simDowns || 0; if (u.hp <= 0) ft.deaths++; }
        const kk = stats.kinds[u.isFeral ? "feral" : "sentient"];
        kk.units++; if (u.hp > 0) kk.survived++; kk.kills += u.kills || 0;
        kk.barks += u._simBarks || 0; kk.dashes += u._simDashes || 0; kk.dmg += u._simDmg || 0;
        stats.mvps.push({ name: u.name, species: u.species, fac: u.facName, battle: battleNum, kills: u.kills || 0, dmg: u._simDmg || 0, revives: u._simRevives || 0, loots: u._simLoots || 0, alive: u.hp > 0 });
      }
      trades += row.trades || 0;

      const won = alive.some((u) => u.side === 0);
      const nextP = [];
      for (let i = 0; i < crawl.party.length; i++) {
        const orig = crawl.party[i], u = units.find((x) => x.side === 0 && x.partyIdx === i);
        if (!u) continue;
        // Count spent consumables
        const usedHere = (u.items || []).reduce((acc, it, idx) => acc + (it && u.itemUses[idx] === 0 ? 1 : 0), 0);
        invUses += usedHere;
        if (u.hp > 0 || (u.downed > 0 && !u.looted && won)) {
          const prevLv = orig.level || 1;
          if (won) grantXp(u, 30);
          orig.hp = u.hp > 0 ? Math.min(orig.maxHp, u.hp + (won ? 4 : 0)) : 6;
          orig.maxHp = u.maxHp; orig.level = u.level; orig.xp = u.xp;
          orig.str = u.str; orig.dex = u.dex; orig.con = u.con;
          orig.skill = u.skill; orig.baseMove = u.baseMove; orig.ac = u.ac;
          orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo;
          orig.resists = cloneObj(u.resists); orig.kills = u.kills || 0;
          orig.items = u.items.map((it, idx) => (it && u.itemUses[idx] > 0 ? cloneObj(it) : null));
          if (u.isFeral) { orig.naturalAtk = u.naturalAtk; orig.barkPower = u.barkPower; }
          if ((orig.level || 1) > prevLv) {
            levelUps += ((orig.level || 1) - prevLv);
            highlights.push(`[D${crawl.day}] LEVEL UP: ${orig.name} LV${prevLv}->LV${orig.level} (HP ${orig.maxHp}, STR ${orig.str}/DEX ${orig.dex}/CON ${orig.con})`);
          }
          snapMember(orig);
          nextP.push(orig);
        } else {
          snapMember(orig);
          if (charHist[orig.name]) charHist[orig.name].status = `KIA Day ${crawl.day} (Battle #${battleNum})`;
          highlights.push(`[D${crawl.day}] KIA: ${orig.name} fell in Battle #${battleNum} (${row.biome})`);
        }
      }
      crawl.party = nextP;
      simActive = null;
      return won;
    }

    while (steps < maxSteps && crawl.day <= goalDays && crawl.party.length > 0) {
      steps++;
      if (crawl.creds > peakCreds) peakCreds = crawl.creds;
      smartEquipAndTradeParty();

      const cur = wcTile(crawl.pos.col, crawl.pos.row);
      const nbs = neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => wcTile(n.col, n.row));
      const dec = W.decideOverworldAction(crawl, nbs, cur, itemVal, loop);

      if (dec.type === "sell_scrap") {
        let gain = 0, cnt = 0;
        crawl.stash = crawl.stash.filter((it) => { if (it.role === "resource") { cnt++; gain += Math.max(8, Math.round(itemVal(it) * 0.65)); return false; } return true; });
        scrapSold += cnt; crawl.creds += gain; logWorld(`Sold ${cnt} scrap (+${gain} V)`);
      } else if (dec.type === "auto_equip") {
        smartEquipAndTradeParty();
      } else if (dec.type === "rest" && crawl.food >= 2) {
        const pd = crawl.day; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); snapMember(p); });
        if (crawl.day > pd) simDayTick();
        logWorld(`Rested 8h at ${cur.name || cur.biome} (+10 HP each)`);
      } else if (dec.type === "buy_sup" && crawl.creds >= 18) {
        crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; supBought++; logWorld("Bought +4 Fuel / +4 Food (-18 V)");
      } else if (dec.type === "buy_gear" && crawl.creds >= 48) {
        const g = pickBudgetItem(["sniper", "gun", "melee", "heal"], Math.min(145, crawl.creds));
        const cost = clamp(Math.round(itemVal(g) * 0.8), 18, 95);
        if (crawl.creds >= cost) { crawl.creds -= cost; crawl.stash.push(g); gearBought++; logWorld(`Bought ${g.display_name} (-${cost} V)`); highlights.push(`[D${crawl.day}] Purchased ${g.display_name} (-${cost} V)`); }
      } else if (dec.type === "recruit" && crawl.party.length < 6 && crawl.creds >= 35) {
        const pr = buildMemberProfile(crawl.facId, pick(pool), Math.max(1, Math.min(3, Math.floor(crawl.day / 4) + 1)), 105, new Set(crawl.party.map((x) => x.name)));
        crawl.creds -= 35; crawl.party.push(pr); snapMember(pr);
        logWorld(`Recruited ${pr.name} (${pr.species}, LV${pr.level})`);
      } else if (dec.type === "trade_feral" && crawl.creds >= 35) {
        const fi = crawl.party.findIndex((p) => p.isFeral);
        if (fi >= 0) {
          const old = crawl.party[fi]; if (old.lootDrop) crawl.stash.push(cloneObj(old.lootDrop));
          const hums = pool.filter((s) => !N.resolveSpriteMeta(s).isFeral);
          const pr = buildMemberProfile(crawl.facId, pick(hums.length ? hums : pool), 1, 105, new Set(crawl.party.map((x) => x.name)));
          crawl.creds -= 35; crawl.party[fi] = pr; if (charHist[old.name]) charHist[old.name].status = `TRADED Day ${crawl.day}`;
          snapMember(pr); trades++; logWorld(`Swapped feral ${old.name} for ${pr.name}`);
        }
      } else if (dec.type === "invest" && ST) {
        const r = ST.investOrUpgrade(crawl, cur, dec.impId);
        if (r.ok) { invests++; logWorld(r.msg); highlights.push(`[D${crawl.day}] ${r.msg}`); }
      } else if (dec.type === "collect_here" && ST) {
        const r = ST.collectAtSettlement(crawl, cur); if (r.v || r.food || r.gifts) logWorld(r.msg);
      } else if (dec.type === "join_faction" && WB && !crawl.joinedFaction) {
        crawl.joinedFaction = dec.facId;
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const rwb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
        logWorld(`Joined ${dec.facId}; rival ${rwb.leaderName}'s ${rwb.gangName} dispatched`);
      } else if (dec.type === "garrison_heal" && ST) {
        const u = crawl.party[dec.idx];
        const r = ST.stationUnit(crawl, cur, dec.idx);
        if (r.ok && u) { if (charHist[u.name]) charHist[u.name].status = `GARRISON (${cur.name})`; logWorld(r.msg); }
      } else if (dec.type === "pull_garrison" && ST) {
        const st = crawl.settlements?.[`${cur.col},${cur.row}`];
        const u = st?.garrison?.[dec.idx];
        const r = ST.withdrawUnit(crawl, cur, dec.idx);
        if (r.ok && u) { if (charHist[u.name]) charHist[u.name].status = "ACTIVE"; snapMember(u); logWorld(r.msg); }
      } else if (dec.type === "defend_siege" || dec.type === "hunt_warband") {
        const st = crawl.settlements?.[`${cur.col},${cur.row}`];
        const wb = dec.wbId ? crawl.warbands.find((w) => w.id === dec.wbId) : (st?.siege ? crawl.warbands.find((w) => w.id === st.siege.wbId) : null);
        if (wb && !wb.defeated) {
          let beatAll = true;
          for (let wi = 0; wi < wb.squads.length; wi++) {
            const wWon = runRealSkirmish(cur.biome, wb.squads[wi].members, 0, 1, 105, `Wave ${wi + 1}`);
            if (!wWon || !crawl.party.length) { beatAll = false; break; }
          }
          if (beatAll) {
            wins++; wbBeaten++; wb.defeated = true; crawl.creds += 95;
            if (st && st.siege?.wbId === wb.id) { st.siege = null; siegesBroken++; }
            logWorld(`Broke warband ${wb.leaderName}'s ${wb.gangName} (+95 V)`);
          } else {
            losses++; outcome = `WIPED BY WARBAND (${wb.leaderName})`; logWorld(`Wiped by ${wb.leaderName}'s warband`); break;
          }
        }
      } else if (dec.type === "enter_skirmish") {
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const avgB = clamp(Math.round(partyLoadoutValue(crawl.party) / Math.max(1, crawl.party.length)), 90, 220);
        const eCnt = Math.random() < 0.16 ? 1 : clamp(crawl.party.length, 2, 5);
        const won = runRealSkirmish(cur.biome, null, eCnt, avgLv, avgB, "");
        if (won) {
          wins++; cur.cleared = true; crawl.creds += 38; crawl.food += 2; crawl.fuel += 1;
          if (TR) TR.addClaim(cur, crawl.joinedFaction || crawl.facId, 60);
          logWorld(`Won skirmish at ${cur.name || cur.biome} (+38 V, +2 Food, +1 Fuel)`);
          if (cur.nodeType === "wild" && crawl.party.length >= 4 && Math.random() < 0.25 && TR) {
            const fObj = FACTIONS.find((f) => f.id === (crawl.joinedFaction || crawl.facId)) || FACTIONS[0];
            const wf = crawl.party[crawl.party.length - 1];
            const fr = TR.foundSettlementFromHex(crawl, cur, "", crawl.party.length - 1, fObj);
            if (fr.ok) { outpostsFounded++; if (charHist[wf.name]) charHist[wf.name].status = `WARDEN (${fr.name})`; logWorld(fr.msg); highlights.push(`[D${crawl.day}] ${fr.msg}`); }
          }
        } else {
          losses++; outcome = `WIPED IN COMBAT (Day ${crawl.day})`; logWorld(`Squad wiped at ${cur.name || cur.biome}`); break;
        }
      } else if (dec.type === "travel") {
        const pd = crawl.day; crawl.pos = { col: dec.col, row: dec.row }; crawl.hour += 3;
        while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        if (crawl.fuel > 0) crawl.fuel--;
        else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(1, p.hp - 2); }); }
        else {
          const dead = [];
          crawl.party = crawl.party.filter((p) => {
            p.hp -= 5;
            if (p.hp <= 0) { dead.push(p.name); if (charHist[p.name]) charHist[p.name].status = `STARVED Day ${crawl.day}`; return false; }
            return true;
          });
          if (dead.length) logWorld(`Starved on the road: ${dead.join(", ")}`);
          if (!crawl.party.length) { outcome = "STARVED"; logWorld("Entire squad starved to death."); break; }
        }
        if (crawl.day > pd) simDayTick();
        wcTile(dec.col, dec.row).visited = true;
      }
    }

    if (crawl.party.length === 0 && outcome.startsWith("SURVIVED")) outcome = `WIPED (Day ${crawl.day})`;

    const investList = Object.values(crawl.settlements || {})
      .filter((s) => s.improvement)
      .map((s) => `${s.name}: ${s.improvement.id} T${s.improvement.tier}`);

    const res = {
      num, targetDays: goalDays, facName: fac.name, goal: goal.label, goalDie: goal.die, outcome,
      days: Math.min(crawl.day, goalDays + 1), steps, wins, losses, wbBeaten, invests, siegesBroken, outpostsFounded,
      endCrew: crawl.party.length, endCreds: crawl.creds, peakCreds, endFuel: crawl.fuel, endFood: crawl.food,
      scrapSold, gearBought, supBought, gearSwaps, trades, invUses, levelUps,
      joinedFaction: crawl.joinedFaction,
      alliedHubs: Object.values(crawl.settlements || {}).filter((s) => s.ownerFacId === crawl.joinedFaction).length,
      investList, weathersSeen: Array.from(weathersSeen),
      rosterAudit: Object.values(charHist),
      highlights, stats,
      log: crawl.worldLog.slice(),
    };

    // Restore live game state completely untouched!
    simActive = null; crawl = snapAll.crawl; cols = snapAll.cols; rows = snapAll.rows; biomeId = snapAll.biomeId; sizeIdx = snapAll.sizeIdx;
    tiles = snapAll.tiles; units = snapAll.units; nFactions = snapAll.nFactions; turn = snapAll.turn; activeSide = snapAll.activeSide;
    selId = snapAll.selId; gameOver = snapAll.gameOver; mode = snapAll.mode; matchId = snapAll.matchId; reachCache = snapAll.reachCache;
    mapProps = snapAll.mapProps; activeGauntlet = snapAll.activeGauntlet; pendingEncounter = snapAll.pendingEncounter;
    curWeather = snapAll.curWeather; gameHour = snapAll.gameHour;
    return res;
  }

  document.getElementById("btn-run-camp-master")?.addEventListener("click", () => {
    if (!CS || !CS.runSingleMaster) return;
    const days = Number(document.getElementById("sim-camp-days")?.value) || 10;
    closeAllOverlays();
    document.getElementById("sim-ov").classList.remove("hidden");
    document.getElementById("sim-copy").disabled = true;
    document.getElementById("sim-download").disabled = true;
    document.getElementById("sim-md").value = "";
    document.getElementById("sim-progress-fill").style.width = "35%";
    document.getElementById("sim-status").textContent = `Running ${days}-day (or until failure) campaign with full fights, rolls, trades & level-ups...`;
    CS.runSingleMaster(days, { runOneHeadlessCampaign }, (md, r) => {
      lastSimMd = md;
      document.getElementById("sim-md").value = md;
      document.getElementById("sim-copy").disabled = false;
      document.getElementById("sim-download").disabled = false;
      document.getElementById("sim-progress-fill").style.width = "100%";
      document.getElementById("sim-status").textContent = `Master Log ready! ${r.facName} (${r.goal}) -> ${r.outcome} | ${r.wins}W/${r.losses}L | ${r.levelUps} lvl-ups | ${r.trades} trades.`;
    });
  });
'''
    t = patch(
        t,
        "function runOneHeadlessCampaign(",
        "  if (P) P.preloadPropAssets(() => { markDirty(); });",
        "  if (P) P.preloadPropAssets(() => { markDirty(); });\n" + master_runner,
        "js: wire 10-Day Campaign Master Log runner & overworld smart trading",
    )

    JS.write_text(t, encoding="utf-8")

    # Verify JS syntax cleanly on all modified JS files
    for fp in (JS, FX, SP, PR, WX, DIR / "js" / "campaign_sim.js"):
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
    patch_fx()
    patch_single_props()
    patch_props_webgl()
    patch_weather()
    patch_tactics()
    print("\nDONE! Now run 'python tools/bake_potato_assets.py' then Ctrl+Shift+R on Tactics (test ?potato=1 or click FPS button to cycle AUTO/PI/POTATO/FULL).")