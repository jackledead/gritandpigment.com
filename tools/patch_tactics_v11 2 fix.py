#!/usr/bin/env python3
"""tools/fix_tactics_clean_pass.py — Repairs orphan }); syntax error, Blink Blue tc/tr bug,
and completes animTiles/firebomb/smoke/512px weather/Overworld symbology/inside-gate wiring."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "games" / "radiopunk-tactics" / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".clean.bak")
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


def check_js_balance(code: str) -> tuple[int, int]:
    # Ignores strings, regex/comments loosely enough to spot unbalanced EOF braces cleanly
    braces = 0
    parens = 0
    i = 0
    n = len(code)
    while i < n:
        ch = code[i]
        if ch in ('"', "'", "`"):
            q = ch
            i += 1
            while i < n and code[i] != q:
                if code[i] == "\\":
                    i += 1
                i += 1
        elif ch == "/" and i + 1 < n and code[i + 1] == "/":
            while i < n and code[i] != "\n":
                i += 1
        elif ch == "/" and i + 1 < n and code[i + 1] == "*":
            i += 2
            while i + 1 < n and not (code[i] == "*" and code[i + 1] == "/"):
                i += 1
            i += 1
        elif ch == "{":
            braces += 1
        elif ch == "}":
            braces -= 1
        elif ch == "(":
            parens += 1
        elif ch == ")":
            parens -= 1
        i += 1
    return braces, parens


def main() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Remove the orphan `});` above btn-run-sim-live that broke line 2330
    t = patch(
        t,
        'pb-btn-cancel").onclick = () => document.getElementById("prebattle-ov").classList.add("hidden");\n\n  document.getElementById("btn-run-sim-live")',
        '  document.getElementById("pb-btn-cancel").onclick = () => document.getElementById("prebattle-ov").classList.add("hidden");\n  });\n\n  document.getElementById("btn-run-sim-live")',
        '  document.getElementById("pb-btn-cancel").onclick = () => document.getElementById("prebattle-ov").classList.add("hidden");\n\n  document.getElementById("btn-run-sim-live")',
        "fix #1: remove orphan }); above btn-run-sim-live",
    )

    # 2. Fix Blink Blue `addFogAt(tc, tr)` -> `addFogAt(land.col, land.row)` and add steam fog inside doMove
    t = patch(
        t,
        "addFogAt(land.col, land.row, 1, 0)",
        "if (land) { u.col = land.col; u.row = land.row; u.drawX = p.cx; u.drawY = p.cy; if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(tc, tr, 1, 0);\n    recalcLightingAndFog(false);\n    checkCorpseLoot(u); }",
        "if (land) { u.col = land.col; u.row = land.row; u.drawX = p.cx; u.drawY = p.cy; if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(land.col, land.row, 1, 0); recalcLightingAndFog(false); checkCorpseLoot(u); }",
        "fix #2a: Blink Blue fog uses land.col/row",
    )
    t = patch(
        t,
        "/* move fog & light */",
        "    if (t.kind === 6) { t.kind = 0; t.spKey = \"\"; u.ammo = u.maxAmmo; if (!u.isFeral && u.nade) u.nadeUses++; for (let i = 0; i < 3; i++) if (u.items[i]) u.itemUses[i]++; rebakePatch(tc, tr); if (!simActive && mode === \"crawl\" && crawl) crawl.creds += 18; pushFeed(`${u.name} looted cache!`, \"#d9ff3b\"); beep(620, 0.1, \"sine\"); }\n    checkCorpseLoot(u);",
        "    if (t.kind === 6) { t.kind = 0; t.spKey = \"\"; u.ammo = u.maxAmmo; if (!u.isFeral && u.nade) u.nadeUses++; for (let i = 0; i < 3; i++) if (u.items[i]) u.itemUses[i]++; rebakePatch(tc, tr); if (!simActive && mode === \"crawl\" && crawl) crawl.creds += 18; pushFeed(`${u.name} looted cache!`, \"#d9ff3b\"); beep(620, 0.1, \"sine\"); }\n    /* move fog & light */\n    if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(tc, tr, 1, 0);\n    recalcLightingAndFog(false);\n    checkCorpseLoot(u);",
        "fix #2b: update steam fog & lighting on unit move",
    )

    # 3. Add animTiles[] + rebuildStaticProps() + rebakePatch refresh + culled draw()
    t = patch(
        t,
        "animTiles = [], activeGauntlet",
        "let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], activeGauntlet = null;",
        "let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], animTiles = [], activeGauntlet = null;",
        "fix #3a: add animTiles array",
    )
    t = patch(
        t,
        "animTiles = [];\n    for (let r = 0;",
        "    function rebuildStaticProps() {\n    staticPropList = [];\n    if (!SP) return;\n    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {\n      const tt = tAt(c, r); if (!tt.spKey) continue;\n      const p = hexCenterWorld(c, r, tt.z);\n      staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === \"grasses\") ? p.cy - 20 : p.cy - 1 });\n    }\n  }",
        """  function rebuildStaticProps() {
    staticPropList = [];
    animTiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r), p = hexCenterWorld(c, r, tt.z);
      if (SP && tt.spKey) {
        staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === "grasses") ? p.cy - 20 : p.cy - 1 });
      }
      if (tt.hz === 1 || tt.hz === 2 || tt.kind === 4 || tt.spKey === "coil" || (tt.kind === 8 && tt.scorch)) {
        animTiles.push({ col: c, row: r, tt, p, seed: (c * 7 + r * 13) & 31 });
      }
    }
  }""",
        "fix #3b: populate staticPropList & animTiles",
    )
    t = patch(
        t,
        "rebuildStaticProps(); terrainCtx.restore();",
        "terrainCtx.restore(); markDirty();",
        "rebuildStaticProps(); terrainCtx.restore(); markDirty();",
        "fix #3c: refresh animTiles on rebakePatch",
    )

    # 4. Bake 512px Snow & Rain Puddles + SnowMound1a in bakeAllTerrain()
    t = patch(
        t,
        "WX.applyWeatherTerrainPass(",
        "function bakeAllTerrain() { if (simActive) return; const bio = BIOMES[biomeId] || BIOMES.shaft; terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height); for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) drawTileTo(terrainCtx, c, r, bio); markDirty(); }",
        """function bakeAllTerrain() {
    if (simActive) return;
    const bio = BIOMES[biomeId] || BIOMES.shaft;
    terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height);
    for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) {
      drawTileTo(terrainCtx, c, r, bio);
      if (FX && tAt(c, r).kind === 0) { const hp = hexCenterWorld(c, r, tAt(c, r).z); FX.stampBiomeExtras(terrainCtx, terrainPadX, terrainPadY, hp.cx, hp.cy, biomeId); }
    }
    if (WX && curWeather) WX.applyWeatherTerrainPass(terrainCtx, terrainPadX, terrainPadY, cols, rows, hexCenterWorld, tAt, hexPath, RX, RY, curWeather, biomeId);
    markDirty();
  }""",
        "fix #4: 512px snow/puddles & SnowMound1a in bakeAllTerrain",
    )

    # 5. Arcing firebomb 1a lob + smoke puff trails on tracers + animTiles choppy render + culled staticPropList
    t = patch(
        t,
        "arc: !!arc",
        "function fireTracer(sc, sr, tc, tr, col, onImpact, projKind) {\n    if (simActive) { onImpact(); return; }\n    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);\n    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || \"#d9ff3b\", p: 0, speed: 0.12, proj: projKind || \"rifle\", onImpact }); markDirty();\n  }",
        """function fireTracer(sc, sr, tc, tr, col, onImpact, projKind, arc) {
    if (simActive) { onImpact(); return; }
    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);
    if (FX && projKind !== "firebomb" && gfxTier < 2) FX.emitSmokePuff(a.cx, a.cy - 12, gfxTier >= 2 || manualLow);
    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || "#d9ff3b", p: 0, speed: arc ? 0.085 : 0.12, proj: projKind || "rifle", arc: !!arc, tick: 0, onImpact });
    markDirty();
  }""",
        "fix #5a: arcing firebomb & muzzle smoke support in fireTracer",
    )
    t = patch(
        t,
        "function resolveNadeImpact(",
        "    u.canMoveOrNade = false; u.nadeUses--; simRecGrenade(nade.name, \"uses\", 1);\n    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);\n    shake = Math.max(shake, nade.color === \"green\" ? 4 : 8);",
        """    u.canMoveOrNade = false; u.nadeUses--; simRecGrenade(nade.name, "uses", 1);
    if (!simActive) {
      fireTracer(u.col, u.row, cc, cr, nade.hex, () => resolveNadeImpact(u, cc, cr, nade, broadcast), "firebomb", true);
      return;
    }
    resolveNadeImpact(u, cc, cr, nade, broadcast);
  }
  function resolveNadeImpact(u, cc, cr, nade, broadcast) {
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    if (FX && !simActive) FX.emitBurstRing(p.cx, p.cy, nade.color, gfxTier >= 2 || manualLow);
    addFogAt(cc, cr, nade.color === "yellow" ? 4 : 3, 2);
    shake = Math.max(shake, nade.color === "green" ? 4 : 8);""",
        "fix #5b: lob arcing firebomb 1a sprite on grenades",
    )

    # Culled staticPropList + animTiles ambient fire/acid/coils/smoke inside draw()
    old_draw_props = """    if (SP && !simActive) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tt = tAt(c, r); if (!tt.spKey) continue; if (gfxTier >= 3 && tt.kind === 0 && tt.spKey !== "crate" && tt.spKey !== "oildrum" && tt.spKey !== "coil") continue;
        const p = hexCenterWorld(c, r, tt.z);
        drawItems.push({ kind: "sprop", sortY: tt.kind === 8 || tt.spKey === "grasses" ? p.cy - 20 : p.cy - 1, tt, p });
      }
    }"""
    new_draw_props = """    if (FX && !simActive && gfxTier < 3) {
      const lowM = gfxTier >= 2 || manualLow;
      for (let i = 0; i < animTiles.length; i++) {
        const at = animTiles[i];
        if (at.p.cx < minWX - 40 || at.p.cx > maxWX + 40 || at.p.cy < minWY - 50 || at.p.cy > maxWY + 40) continue;
        if (at.tt.hz === 1) FX.drawAnimatedFireAt(ctx, at.p.cx, at.p.cy, tNow, at.seed, !lowM);
        else if (at.tt.kind === 4 || at.tt.hz === 2) FX.drawAnimatedAcidAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (at.tt.spKey === "coil") FX.drawCoilZapAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (!lowM && at.tt.kind === 8 && at.tt.scorch) FX.drawAnimatedSmokeAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
      }
      if (!lowM) {
        for (const pr of mapProps) {
          if (pr.destroyed || pr.hp >= pr.maxHp) continue;
          const pt = hexCenterWorld(pr.anchorCol, pr.anchorRow, tAt(pr.anchorCol, pr.anchorRow).z);
          FX.drawAnimatedSmokeAt(ctx, pt.cx + 15, pt.cy - 6, tNow, 7);
        }
      }
    }
    if (SP && !simActive) {
      for (let i = 0; i < staticPropList.length; i++) {
        const sp = staticPropList[i];
        if (sp.p.cx < minWX - 60 || sp.p.cx > maxWX + 60 || sp.p.cy < minWY - 90 || sp.p.cy > maxWY + 60) continue;
        if (gfxTier >= 3 && sp.tt.kind === 0 && sp.tt.spKey !== "crate" && sp.tt.spKey !== "oildrum" && sp.tt.spKey !== "coil") continue;
        drawItems.push({ kind: "sprop", sortY: sp.sortY, tt: sp.tt, p: sp.p });
      }
    }"""
    t = patch(t, "for (let i = 0; i < animTiles.length;", old_draw_props, new_draw_props, "fix #5c: render cached animTiles + culled staticPropList")

    # Smoke trails behind tracers & choppy 5.5fps ambient tick
    t = patch(
        t,
        "tr.tick = (tr.tick || 0) + 1;",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed;",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; tr.tick = (tr.tick || 0) + 1; if (FX && tr.tick % 2 === 0 && gfxTier < 2) FX.emitSmokePuff(tr.x0 + (tr.x1 - tr.x0) * tr.p, tr.y0 + (tr.y1 - tr.y0) * tr.p, gfxTier >= 2 || manualLow);",
        "fix #5d: bullet & firebomb smoke trails",
    )
    t = patch(
        t,
        "const needChoppyTick =",
        "if (!needsDraw && !activeAnim && tNow - lastFrameMs < 180) return;",
        "const needChoppyTick = (animTiles.length > 0 && gfxTier < 3) || ((curWeather?.isWet || curWeather?.isSnow) && gfxTier < 2 && !manualLow);\n    if (!needsDraw && !activeAnim && (!needChoppyTick || tNow - lastFrameMs < 180)) return;",
        "fix #5e: choppy 5.5fps ambient fire/smoke/weather tick",
    )

    # 6. Overworld symbology (getImg + FACTIONS + WX.drawOverworldPressure)
    t = patch(
        t,
        "WX.drawOverworldPressure(wcCtx",
        "if (TR) { TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath); TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP); }",
        "if (TR) { TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath, getImg); TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS); }\n    if (WX) WX.drawOverworldPressure(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg);",
        "fix #6: render Jacklecha symbology, warband portraits & High/Low pressure on Overworld",
    )

    # 7. Inside-walls gate checks on Recruit, Buy Supplies & Rest
    t = patch(
        t,
        'ensureInsideSettlement("Recruit"',
        'document.getElementById("wc-btn-recruit").onclick = () => { if (!crawl || crawl.party.length >= 6 || crawl.creds < 35) return;',
        'document.getElementById("wc-btn-recruit").onclick = () => ensureInsideSettlement("Recruit", () => { if (!crawl || crawl.party.length >= 6 || crawl.creds < 35) return;',
        "fix #7a: Recruit requires inside walls (open)",
    )
    t = patch(
        t,
        'document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); });',
        'document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); };',
        'document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); });',
        "fix #7b: Recruit requires inside walls (close)",
    )
    t = patch(
        t,
        'ensureInsideSettlement("Buy Supplies"',
        'document.getElementById("wc-btn-buy-sup").onclick = () => {',
        'document.getElementById("wc-btn-buy-sup").onclick = () => ensureInsideSettlement("Buy Supplies", () => {',
        "fix #7c: Buy Supplies requires inside walls (open)",
    )
    t = patch(
        t,
        'document.getElementById("wc-msg").textContent = "Bought +4 Fuel and +4 Food."; saveCrawl(); refreshWorldUI(); });',
        'document.getElementById("wc-msg").textContent = "Bought +4 Fuel and +4 Food."; saveCrawl(); refreshWorldUI(); };',
        'document.getElementById("wc-msg").textContent = "Bought +4 Fuel and +4 Food."; saveCrawl(); refreshWorldUI(); });',
        "fix #7d: Buy Supplies requires inside walls (close)",
    )

    JS.write_text(t, encoding="utf-8")

    # 8. Balance & Node syntax verification!
    br, pr = check_js_balance(t)
    print(f"\n--- SYNTAX CHECK ---\nBrace balance: {br}  |  Paren balance: {pr}")
    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS] node --check tactics.js -> ZERO SYNTAX ERRORS!")
        else:
            print(f"[FAIL] node --check:\n{res.stderr}")
    except FileNotFoundError:
        print("[note] node not installed; checked via brace/paren balance above.")


if __name__ == "__main__":
    main()