#!/usr/bin/env python3
"""tools/patch_tactics_v11_df_fog_lighting_cones.py — DF 0/7-7/7 per-hex fog & darkness, light sources,
time-of-day tint, Filterer/Gas Masker merge + fog immunity, 0.2s-3.0s d6 AI w/ lag slowdown, smart AI cones & headless purge."""
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
NM = DIR / "js" / "names.js"
WX = DIR / "js" / "weather_hexflower.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v11.bak")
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


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    # Strip any remaining headless sim buttons regardless of exact whitespace
    t_new = re.sub(r'\s*<button[^>]*id=["\']btn-run-sim["\'][^>]*>.*?</button>', "", t, flags=re.S)
    t_new = re.sub(r'\s*<button[^>]*id=["\']btn-run-world-sim["\'][^>]*>.*?</button>', "", t_new, flags=re.S)
    if t_new != t:
        t = t_new
        print("[ok]   index: purged leftover headless sim buttons")
    else:
        print("[skip] index: no headless buttons present")

    t = patch(
        t,
        'id="time-pill"',
        '<span id="weather-pill"',
        '<span id="time-pill" class="wc-stat" style="display:none;color:var(--ochre);">14:00</span>\n    <span id="weather-pill"',
        "index: add time-of-day pill",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_names() -> None:
    bak(NM)
    t = NM.read_text(encoding="utf-8")
    t = patch(
        t,
        '"Filterer":',
        '"Feral":     ["the Rabid", "the Starving", "the Ankle-Biter", "the Skittering", "the Static-Touched"],',
        '"Filterer":  ["the Charcoal-Lung", "the Sealed", "the Valve-Breather", "the Mask-Born", "the Wheezing"],\n    "Feral":     ["the Rabid", "the Starving", "the Ankle-Biter", "the Skittering", "the Static-Touched"],',
        "names: add Filterer / Gas Masker lineage titles",
    )
    t = patch(
        t,
        'match: "filterer"',
        '{ match: "gas_masker",      species: "Filterer",  gender: "Neutral", genderCode: "nb" },',
        '{ match: "gas_masker",      species: "Filterer",  gender: "Neutral", genderCode: "nb" },\n    { match: "filterer",        species: "Filterer",  gender: "Neutral", genderCode: "nb" },',
        "names: unify Filterer & Gas Masker archetype",
    )
    NM.write_text(t, encoding="utf-8")


def patch_weather() -> None:
    bak(WX)
    t = WX.read_text(encoding="utf-8")
    # Remove broken rectangle overlay completely (keep only subtle lightning flash if storming!)
    old_fog = """  function drawFogHazeOverlay(ctx, viewW, viewH, weatherState, tNow) {
    if (!weatherState || weatherState.fogAlpha <= 0) return;
    ctx.save();
    if (weatherState.id === "sandstorm") ctx.fillStyle = `rgba(182, 134, 72, ${weatherState.fogAlpha})`;
    else if (weatherState.isSnow || weatherState.id === "blizzard") ctx.fillStyle = `rgba(210, 228, 242, ${weatherState.fogAlpha})`;
    else ctx.fillStyle = `rgba(165, 178, 172, ${weatherState.fogAlpha})`;
    ctx.fillRect(0, 0, viewW, viewH);
    // Occasional storm lightning flash
    if (weatherState.id === "lightning" && Math.floor(tNow / 180) % 29 === 0) {
      ctx.fillStyle = "rgba(210, 245, 255, 0.25)";
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.restore();
  }"""
    new_fog = """  function drawFogHazeOverlay(ctx, viewW, viewH, weatherState, tNow) {
    // Per-hex DF 0/7-7/7 fog & lighting handles atmosphere cleanly; keep only brief lightning flicker
    if (weatherState?.id === "lightning" && Math.floor(tNow / 180) % 29 === 0) {
      ctx.save();
      ctx.fillStyle = "rgba(210, 245, 255, 0.18)";
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }"""
    t = patch(t, "Per-hex DF 0/7-7/7 fog", old_fog, new_fog, "weather: delete broken screen-space fog rectangle")
    WX.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Time-of-day state + DF 0/7-7/7 fog & lighting engine
    t = patch(
        t,
        "let gameHour = 14;",
        "let curWeather = null;",
        "let curWeather = null, gameHour = 14;",
        "js: add gameHour state",
    )

    df_env_helpers = '''  function ambientDarkForHour(hr, wState) {
    let base = (hr >= 8 && hr <= 16) ? 0 : (hr >= 6 && hr <= 7) || (hr >= 17 && hr <= 19) ? 3 : 6;
    if (wState && (wState.id === "blizzard" || wState.id === "lightning" || wState.id === "fog")) base = Math.min(7, base + 1);
    return base;
  }
  function addFogAt(cc, cr, amt, rad) {
    if (!tiles.length) return;
    const rMax = rad || 1;
    for (let r = clamp(cr - rMax, 0, rows - 1); r <= clamp(cr + rMax, 0, rows - 1); r++) {
      for (let c = clamp(cc - rMax, 0, cols - 1); c <= clamp(cc + rMax, 0, cols - 1); c++) {
        const d = hexDist(cc, cr, c, r);
        if (d > rMax) continue;
        const t = tAt(c, r);
        if (t && !t.wall) t.fog = clamp((t.fog || 0) + Math.max(1, amt - d), 0, 7);
      }
    }
  }
  function recalcLightingAndFog(doDiffuse) {
    if (!tiles.length) return;
    const amb = ambientDarkForHour(gameHour, curWeather);
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].dark = amb;
      tiles[i].glow = null;
    }
    const applyLight = (lc, lr, rad, str, col) => {
      for (let r = clamp(lr - rad, 0, rows - 1); r <= clamp(lr + rad, 0, rows - 1); r++) {
        for (let c = clamp(lc - rad, 0, cols - 1); c <= clamp(lc + rad, 0, cols - 1); c++) {
          const d = hexDist(lc, lr, c, r);
          if (d > rad) continue;
          const t = tAt(c, r);
          t.dark = Math.max(0, t.dark - Math.round(str * (1 - d / (rad + 0.6))));
          if (col && d <= rad - 1 && !t.glow) t.glow = col;
        }
      }
    };
    for (const sp of staticPropList) {
      if (sp.tt.hz === 1) {
        applyLight(sp.col, sp.row, 4, 7, "rgba(255,155,59,0.22)");
        if (doDiffuse) addFogAt(sp.col, sp.row, 2, 1);
      } else if (sp.tt.spKey === "coil") {
        applyLight(sp.col, sp.row, 3, 5, "rgba(33,203,194,0.18)");
      } else if (sp.tt.spKey === "terminal" || sp.tt.spKey === "vendor") {
        applyLight(sp.col, sp.row, 3, 4, "rgba(82,255,150,0.16)");
      }
    }
    for (const u of units) {
      if (u.hp > 0) applyLight(u.col, u.row, 2, 3, null);
    }
    if (doDiffuse) {
      const ventChance = (!curWeather || curWeather.id === "clear" || curWeather.id === "sunny" || curWeather.id === "windy") ? 0.55 : 0.25;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const t = tAt(c, r);
        if (t.fog > 0 && Math.random() < ventChance) t.fog = Math.max(0, t.fog - 1);
      }
    }
  }
'''
    t = patch(t, "function ambientDarkForHour(", "  function hexCenterWorld(", df_env_helpers + "  function hexCenterWorld(", "js: DF 0/7-7/7 fog, time-of-day darkness & light sources")

    # Seed initial fog & gameHour inside buildMap
    t = patch(
        t,
        "t.fog = clamp(baseFog",
        "tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false };",
        "const baseFog = (curWeather?.id === \"blizzard\" || curWeather?.id === \"fog\") ? (n2 > 0 ? 4 : 2) : (curWeather?.isWet || curWeather?.isSnow) ? (n2 > 0.2 ? 2 : 0) : 0;\n      tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null };",
        "js: seed per-hex 0/7-7/7 fog density in buildMap",
    )
    t = patch(
        t,
        "gameHour = (mode === \"crawl\"",
        'curWeather = WX ? WX.rollBattleWeather(biomeId, mode === "crawl" ? crawl?.weather?.node : null) : null;',
        'curWeather = WX ? WX.rollBattleWeather(biomeId, mode === "crawl" ? crawl?.weather?.node : null) : null;\n    gameHour = (mode === "crawl" && crawl) ? (crawl.hour || 12) : pick([9, 13, 16, 20, 23, 2, 6]);',
        "js: sync or roll match time-of-day gameHour",
    )
    t = patch(
        t,
        "recalcLightingAndFog(false);",
        "rebuildStaticProps();\n    invalidateReach();",
        "rebuildStaticProps();\n    recalcLightingAndFog(false);\n    invalidateReach();",
        "js: compute initial hex lighting right after buildMap",
    )

    # 2. High-heat/activity fog generation (moving in snow/wet, explosions, firebombs, fires!) + tick lighting on round/move
    t = patch(
        t,
        "if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(tc, tr, 1, 0);",
        "checkCorpseLoot(u);",
        "if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(tc, tr, 1, 0);\n    recalcLightingAndFog(false);\n    checkCorpseLoot(u);",
        "js: exertion steam fog in wet/cold & update unit light pool on move",
    )
    t = patch(
        t,
        "addFogAt(cc, cr, 4, 2);",
        'addSparks(p.cx, p.cy - 8, "#d9ff3b", 18); addFloat(cc, cr, "BOOM!", "#d9ff3b");',
        'addSparks(p.cx, p.cy - 8, "#d9ff3b", 18); addFloat(cc, cr, "BOOM!", "#d9ff3b");\n    addFogAt(cc, cr, 4, 2);',
        "js: barrel & car explosions create 4/7 smoke/steam fog",
    )
    t = patch(
        t,
        "addFogAt(cc, cr, nade.color === \"yellow\" ? 4 : 3, 2);",
        'if (FX && !simActive) FX.emitBurstRing(p.cx, p.cy, nade.color, gfxTier >= 2 || manualLow);',
        'if (FX && !simActive) FX.emitBurstRing(p.cx, p.cy, nade.color, gfxTier >= 2 || manualLow);\n    addFogAt(cc, cr, nade.color === "yellow" ? 4 : 3, 2);',
        "js: grenades generate heat/smoke fog banks",
    )
    t = patch(
        t,
        "recalcLightingAndFog(true);",
        "if (activeSide === 0) { turn++; tickHazardsRound(); }",
        "if (activeSide === 0) { turn++; tickHazardsRound(); recalcLightingAndFog(true); }",
        "js: diffuse fog & update lighting each round",
    )

    # 3. Render Per-Hex Fog (0/7..7/7) & Per-Hex Darkness (0/7..7/7) + Light Pools strictly in viewport!
    per_hex_atmo = '''    // Per-hex DF 0/7-7/7 Fog, Darkness & Light Pools (strictly viewport culled — zero rectangle artifact!)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r);
      if (!tt.dark && !tt.fog && !tt.glow) continue;
      const p = hexCenterWorld(c, r, tt.z);
      if (p.cx < minWX - 30 || p.cx > maxWX + 30 || p.cy < minWY - 30 || p.cy > maxWY + 30) continue;
      if (tt.dark > 0) {
        hexPath(ctx, p.cx, p.cy, RX, RY);
        ctx.fillStyle = `rgba(10, 12, 20, ${((tt.dark / 7) * 0.56).toFixed(2)})`;
        ctx.fill();
      }
      if (tt.glow) {
        hexPath(ctx, p.cx, p.cy, RX - 1, RY - 1);
        ctx.fillStyle = tt.glow;
        ctx.fill();
      }
      if (tt.fog > 0) {
        hexPath(ctx, p.cx, p.cy, RX, RY);
        const fCol = curWeather?.id === "sandstorm" ? "182, 138, 80" : "194, 208, 202";
        ctx.fillStyle = `rgba(${fCol}, ${((tt.fog / 7) * 0.50).toFixed(2)})`;
        ctx.fill();
      }
    }'''
    t = patch(
        t,
        "Per-hex DF 0/7-7/7 Fog, Darkness & Light Pools",
        "    if (anyMv) needsDraw = true;",
        "    if (anyMv) needsDraw = true;\n" + per_hex_atmo,
        "js: render per-hex fog, darkness & light pools inside viewport",
    )

    # 4. Fog & Darkness combat accuracy penalty (Filterer gas mask ignores fog!) + Hover tooltip readout!
    t = patch(
        t,
        "const isFilt =",
        "const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));",
        """const tgtT = tAt(tgt.col, tgt.row);
    const isFilt = String(u.species || "").toLowerCase().includes("filter");
    const fogPen = isFilt ? 0 : Math.floor((tgtT.fog || 0) * 0.7);
    const darkPen = Math.floor((tgtT.dark || 0) * 0.5);
    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) - fogPen - darkPen + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));""",
        "js: fog/dark Aim penalty + Filterer gas mask fog immunity",
    )
    t = patch(
        t,
        "Fog ${t.fog || 0}/7",
        'let msg = `(${hover.col},${hover.row}) ${names[t.kind] || "Ground"} · Z${t.z}${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · SUMP TAR" : t.hz === 3 ? " · VINE TRAP" : ""}`;',
        'let msg = `(${hover.col},${hover.row}) ${names[t.kind] || "Ground"} · Z${t.z} · Fog ${t.fog || 0}/7 · Dark ${t.dark || 0}/7${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · TAR" : t.hz === 3 ? " · VINE" : ""}`;',
        "js: hover bar shows Fog X/7 & Dark Y/7",
    )
    t = patch(
        t,
        'sp.includes("gas_mask")',
        'else if (sp.includes("filter")) { r.Acid = 0.25; r.Chemical = 0.25; }',
        'else if (sp.includes("filter") || sp.includes("gas_mask")) { r.Acid = 0.30; r.Chemical = 0.35; r.Cold = 0.15; }',
        "js: Filterer / Gas Masker resists",
    )

    # 5. Top bar Time-of-Day pill inside refreshUI()
    t = patch(
        t,
        'const tp = document.getElementById("time-pill");',
        'const wp = document.getElementById("weather-pill");',
        'const tp = document.getElementById("time-pill"); if (tp) { tp.style.display = "inline-block"; tp.textContent = `${String(gameHour).padStart(2, "0")}:00 ${gameHour >= 20 || gameHour <= 5 ? "NIGHT" : gameHour <= 7 || gameHour >= 17 ? "DUSK" : "DAY"}`; }\n    const wp = document.getElementById("weather-pill");',
        "js: show Time of Day pill in top bar",
    )

    # 6. AI 1d6 Think Time mapped to 0.2s–3.0s with 1.5x/2.2x/3.0x slowdown when lagging (no skip hacks!)
    old_think = "const waitMs = isSpectating() ? aiRoll * 1000 : 320 + aiRoll * 50;"
    new_think = """const BASE_THINK_MS = [0, 200, 600, 1100, 1600, 2300, 3000];
    const lagMult = gfxTier >= 3 ? 3.0 : gfxTier === 2 ? 2.2 : gfxTier === 1 ? 1.5 : 1.0;
    const waitMs = Math.round((isSpectating() ? BASE_THINK_MS[aiRoll] : (180 + aiRoll * 90)) * lagMult);"""
    t = patch(t, "BASE_THINK_MS", old_think, new_think, "js: 1d6 AI think mapped 0.2s-3.0s with lag slowdown")

    # 7. Smart AI Cone Target Scoring (Shotguns & Auto Rifles actually try to pack enemies & cars into their cones!)
    t = patch(
        t,
        "const acp = getWeaponConeProfile(u.weapon);",
        "    if (u.canAttack) {\n      const shot =",
        """    if (u.canAttack) {
      const acp = getWeaponConeProfile(u.weapon);
      if (acp.halfDeg > 0 && u.weapon) {
        let bestSpot = null, bestCScore = -999;
        for (const f of foes) {
          if (f.hp <= 0 || hexDist(u.col, u.row, f.col, f.row) > Math.min(acp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(u, tAt(f.col, f.row).z))) continue;
          const wedge = getHexesInCone(u.col, u.row, f.col, f.row, acp.halfDeg, acp.mode === "shotgun" ? 8 : 14);
          let cSc = 0;
          for (const wh of wedge) {
            const wu = unitAt(wh.col, wh.row), wt = tAt(wh.col, wh.row);
            if (wu && wu.hp > 0) cSc += (wu.side !== u.side ? 10 : -14);
            if (wt.kind === 9 || wt.kind === 3) cSc += 5;
          }
          if (cSc > bestCScore) { bestCScore = cSc; bestSpot = f; }
        }
        if (bestSpot && bestCScore > 0) { doAttack(u, bestSpot.col, bestSpot.row, false); return; }
      }
      const shot =""",
        "js: AI evaluates cone multi-hits & avoids allies inside wedge",
    )

    # 8. Watch 10 Live Matches waits cleanly if tracers/firebombs are mid-flight before ending turn
    t = patch(
        t,
        "if (tracers.length > 0)",
        "if (gameOver || turn > 40) {",
        "if (tracers.length > 0) { setTimeout(stepFast, 55); return; }\n          if (gameOver || turn > 40) {",
        "js: Watch 10 Live Matches lets cone pellets & firebombs land cleanly",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_names()
    patch_weather()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows & pull on Pi! Toggle F12 Mobile Toolbar to inspect the Fallout-Shelter bottom dock, shoot cones into fog/darkness, and watch 0/7-7/7 steam & lighting live!")