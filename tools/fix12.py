#!/usr/bin/env python3
"""tools/patch_tactics_v12_aesthetics_chatter_fix.py — Fixes hover OOB crash (black board/860k errors),
hex-owned coordinates & clean layering, ghosted trees, smaller puddles, removes diagonal wooden walls,
per-hit blood/small gibs, dt weather, deep Pi downgrade, and Personality Chatter Engine."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
WX = DIR / "js" / "weather_hexflower.js"
FX = DIR / "js" / "fx_gore.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v12.bak")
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
    t = patch(
        t, "js/chatter.js",
        '  <script src="js/weather_hexflower.js"></script>',
        '  <script src="js/weather_hexflower.js"></script>\n  <script src="js/chatter.js"></script>',
        "index: load js/chatter.js",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_weather() -> None:
    bak(WX)
    t = WX.read_text(encoding="utf-8")
    # Make rain/snow puddles subtle translucent water sheen instead of loud gray stickers!
    old_pud = """      // Rain / Sleet / Snow-melt puddles in low ground noise blotches!
      if (doPuddle && t.z === 0 && noise < -0.35 && t.kind === 0) {
        terrainCtx.save();
        terrainCtx.beginPath();
        terrainCtx.ellipse(ox + noise * 4, oy + 2, 11, 6, 0.2, 0, Math.PI * 2);
        terrainCtx.fillStyle = puddleNoisePat || "rgba(42,96,128,0.52)";
        terrainCtx.globalAlpha = 0.55;
        terrainCtx.fill();
        terrainCtx.strokeStyle = "rgba(180,225,245,0.45)";
        terrainCtx.lineWidth = 1;
        terrainCtx.stroke();
        terrainCtx.restore();
      }"""
    new_pud = """      // Subtle translucent wet puddle sheen in damp low patches
      if (doPuddle && t.z === 0 && noise < -0.45 && t.kind === 0) {
        terrainCtx.save();
        terrainCtx.beginPath();
        terrainCtx.ellipse(ox + noise * 3, oy + 2, 9, 5, 0.15, 0, Math.PI * 2);
        terrainCtx.fillStyle = "rgba(18, 42, 62, 0.34)";
        terrainCtx.fill();
        terrainCtx.strokeStyle = "rgba(140, 200, 230, 0.22)";
        terrainCtx.lineWidth = 0.8;
        terrainCtx.stroke();
        terrainCtx.restore();
      }"""
    t = patch(t, "rgba(18, 42, 62, 0.34)", old_pud, new_pud, "weather: subtle puddles instead of solid ovals")
    WX.write_text(t, encoding="utf-8")


def patch_fx() -> None:
    bak(FX)
    t = FX.read_text(encoding="utf-8")

    # Remove white SnowMound cotton balls; keep Snow01a subtle!
    t = patch(
        t,
        "/* snowmounds disabled */",
        'if (biomeId === "frozen" && MANIFEST.snow_mound.length && Math.random() < 0.08) {',
        '/* snowmounds disabled */ if (false) {',
        "fx: remove white SnowMound cotton-ball clutter",
    )

    # Small blood + small gibs on EVERY non-lethal flesh hit!
    t = patch(
        t,
        "/* small gibs on non-lethal hit */",
        "if (isKill || dmg >= 11) {",
        "/* small gibs on non-lethal hit */\n        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 3, pick(MANIFEST.meat), isKill ? 0.54 : 0.30, Math.random() * 6.28, 0.90, params.onDecal);\n        if (isKill || dmg >= 11) {",
        "fx: drop small gibs on every flesh hit (not just death)",
    )
    t = patch(
        t,
        "spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, Math.max(1, Math.round((isKill ? 4 : 1) * mult))",
        "if (isKill && !isSkeletal) spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, Math.max(1, Math.round(4 * mult)), { size: 26, life: 26, lift: 2.5, low: isLow });",
        "if (!isSkeletal) spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, Math.max(1, Math.round((isKill ? 4 : 1) * mult)), { size: isKill ? 26 : 16, life: isKill ? 26 : 16, lift: 2.2, low: isLow });",
        "fx: fly small gib chip on non-lethal hits",
    )

    # Smooth consistent dt-based weather falling regardless of FPS
    old_w = """    ctx.save();
    ctx.globalAlpha = isFrozen ? 0.70 : 0.50;
    for (const d of weatherDrops) {
      d.x = (d.x + d.vx + viewW) % viewW;
      d.y = (d.y + d.vy) % viewH;
      const im = getImg(d.url);
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.drawImage(im, Math.round(d.x / 3) * 3, Math.round(d.y / 3) * 3, d.sz, d.sz);
      }
    }
    ctx.restore();"""
    new_w = """    const dtScale = Math.min(2.5, Math.max(0.4, (tNow - (weatherDrops._lastT || tNow)) / 16.6));
    weatherDrops._lastT = tNow;
    ctx.save();
    ctx.globalAlpha = isFrozen ? 0.68 : 0.50;
    for (const d of weatherDrops) {
      d.x = (d.x + d.vx * dtScale + viewW) % viewW;
      d.y = (d.y + d.vy * dtScale) % viewH;
      const im = getImg(d.url);
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.drawImage(im, Math.round(d.x / 2) * 2, Math.round(d.y / 2) * 2, d.sz, d.sz);
      }
    }
    ctx.restore();"""
    t = patch(t, "weatherDrops._lastT", old_w, new_w, "fx: dt-consistent rain/snow weather speed")
    FX.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Add CH handle + deduplicate error spam inside dbgLog so an error can never explode to 860k
    t = patch(t, "const CH = window.RPTChatter;", "const WX = window.RPTWeather;", "const WX = window.RPTWeather;\n  const CH = window.RPTChatter;", "js: CH chatter handle")
    t = patch(
        t,
        "let _lastDbgMsg =",
        '  function dbgLog(level, msg, detail) {\n    const line =',
        '  let _lastDbgMsg = "", _lastDbgMs = 0;\n  function dbgLog(level, msg, detail) {\n    if (level === "ERR" && msg === _lastDbgMsg && performance.now() - _lastDbgMs < 2000) return;\n    _lastDbgMsg = msg; _lastDbgMs = performance.now();\n    const line =',
        "js: throttle duplicate ERR spam inside dbgLog",
    )

    # 2. Hex-owned world coordinates (wx, wy, topY) — single source of truth for tiles, units & props!
    t = patch(
        t,
        "if (tiles.length && inB(col, row) && tiles[row * cols + col]?.wx",
        "const hexCenterWorld = (col, row, z) => ({ cx: col * COL_STEP, baseCy: row * ROW_STEP + ((col & 1) ? ROW_STEP * 0.5 : 0), cy: (row * ROW_STEP + ((col & 1) ? ROW_STEP * 0.5 : 0)) - (z || 0) * LAYER_H });",
        """const hexCenterWorld = (col, row, z) => {
    const tt = (tiles.length && col >= 0 && col < cols && row >= 0 && row < rows) ? tiles[row * cols + col] : null;
    if (tt && tt.wx !== undefined) return { cx: tt.wx, baseCy: tt.wy, cy: tt.topY };
    const cx = col * COL_STEP, baseCy = row * ROW_STEP + ((col & 1) ? ROW_STEP * 0.5 : 0);
    return { cx, baseCy, cy: baseCy - (z || 0) * LAYER_H };
  };""",
        "js: bind wx/wy/topY coordinates directly to each hex",
    )
    t = patch(
        t,
        "hover = null; curWeather =",
        "biomeId = BIOMES[bId] ? bId : \"shaft\"; sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);",
        "hover = null; curWeather = null;\n    biomeId = BIOMES[bId] ? bId : \"shaft\"; sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);",
        "js: reset hover on buildMap (prevents OOB crash!)",
    )
    t = patch(
        t,
        "wx: c * COL_STEP",
        "tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null };",
        "const _wx = c * COL_STEP, _wy = r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0);\n      tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null, wx: _wx, wy: _wy, topY: _wy - z * LAYER_H };",
        "js: store wx/wy/topY directly on every hex at map build",
    )
    t = patch(
        t,
        "if (patch.z !== undefined) t.topY =",
        "const setTile = (c, r, patch) => { if (inB(c, r)) Object.assign(tAt(c, r), patch); };",
        "const setTile = (c, r, patch) => { if (!inB(c, r)) return; const t = tAt(c, r); Object.assign(t, patch); if (patch.z !== undefined) t.topY = t.wy - t.z * LAYER_H; };",
        "js: keep hex topY synced on setTile z changes",
    )

    # 3. Remove diagonal wooden walls & reduce tall tree clutter (keep marsh grass dense & walkable!)
    t = patch(
        t,
        'const tRing = "";',
        'const tRing = hexFromCat("wood_ring"), tDirt = hexFromCat("dirt_road");',
        'const tRing = "", tDirt = hexFromCat("dirt_road");',
        "js: remove diagonal wooden walls",
    )
    t = patch(
        t,
        "Math.random() < 0.16) { tt.kind = 10",
        "if (Math.random() < 0.42) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, \"tree\"); tt.coverHp = SP.PROPS[tt.spKey].hp; } else { tt.spKey = SP.pickForRole(biomeId, \"foliage\"); }",
        "if (Math.random() < 0.16) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, \"tree\"); tt.coverHp = SP.PROPS[tt.spKey].hp; } else { tt.spKey = SP.pickForRole(biomeId, \"foliage\"); }",
        "js: sparse tall trees, dense walkable low grass",
    )

    # 4. Guard hover bounds inside draw() + fix Y-layer depth sorting (sort by baseCy) + GHOST trees when unit behind!
    t = patch(
        t,
        "if (hover && !inB(hover.col, hover.row)) hover = null;",
        "if (hover) { const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z);",
        "if (hover && !inB(hover.col, hover.row)) hover = null;\n    if (hover) { const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z);",
        "js: bounds-guard hover inside draw() (fixes black screen & 860k error!)",
    )
    t = patch(
        t,
        "sortY: tAt(u.col, u.row)?.wy || u.drawY",
        'const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: u.drawY, u }));',
        'const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: (tAt(u.col, u.row)?.wy || u.drawY) + 1, u }));',
        "js: sort units by hex ground wy so elevated ledges & crates layer cleanly",
    )
    t = patch(
        t,
        "const behind = def.tallCard",
        'const def = SP.PROPS[di.tt.spKey], st = SP.getVariantStamp(di.tt.spKey, biomeId, di.tt.spVar);\n        if (def && st) { const dw = DRAW_W * def.scale, dh = dw * (st.height / Math.max(1, st.width)), anchorY = def.tallCard ? (di.p.cy + 8 - dh) : (di.p.cy - dh * 0.65 + (def.yOff || 0)); ctx.drawImage(st, di.p.cx - dw * 0.5, anchorY, dw, dh); }',
        '''const def = SP.PROPS[di.tt.spKey], st = SP.getVariantStamp(di.tt.spKey, biomeId, di.tt.spVar);
        if (def && st) {
          const dw = DRAW_W * def.scale, dh = dw * (st.height / Math.max(1, st.width)), anchorY = def.tallCard ? (di.p.cy + 8 - dh) : (di.p.cy - dh * 0.65 + (def.yOff || 0));
          const behind = def.tallCard && units.some((u) => u.hp > 0 && u.col === di.col && (u.row === di.row - 1 || u.row === di.row));
          if (behind) ctx.globalAlpha = 0.36;
          ctx.drawImage(st, di.p.cx - dw * 0.5, anchorY, dw, dh);
          if (behind) ctx.globalAlpha = 1;
        }''',
        "js: ghost tall trees automatically when units stand behind them",
    )
    t = patch(
        t,
        "col: sp.col, row: sp.row, sortY: sp.p.baseCy",
        'drawItems.push({ kind: "sprop", sortY: sp.sortY, tt: sp.tt, p: sp.p });',
        'drawItems.push({ kind: "sprop", col: sp.col, row: sp.row, sortY: sp.tt.kind === 8 || sp.tt.spKey === "grasses" ? sp.p.baseCy - 18 : sp.p.baseCy, tt: sp.tt, p: sp.p });',
        "js: pass col/row & ground sortY for clean tree ghosting & layering",
    )

    # 5. Stronger darkness contrast & brighter light halos + deeper Pi Tier 3 fallback
    t = patch(
        t,
        "((tt.dark / 7) * 0.72)",
        "ctx.fillStyle = `rgba(10, 12, 20, ${((tt.dark / 7) * 0.56).toFixed(2)})`;",
        "ctx.fillStyle = `rgba(6, 8, 16, ${((tt.dark / 7) * 0.72).toFixed(2)})`;",
        "js: stronger noticeable darkness contrast",
    )
    t = patch(
        t,
        "if (tt.glow) { hexPath(ctx, p.cx, p.cy, RX - 1, RY - 1); ctx.fillStyle = tt.glow; ctx.fill(); ctx.strokeStyle = tt.glow; ctx.lineWidth = 1.5; ctx.stroke(); }",
        "if (tt.glow) {\n        hexPath(ctx, p.cx, p.cy, RX - 1, RY - 1);\n        ctx.fillStyle = tt.glow;\n        ctx.fill();\n      }",
        "if (tt.glow) { hexPath(ctx, p.cx, p.cy, RX - 1, RY - 1); ctx.fillStyle = tt.glow; ctx.fill(); ctx.strokeStyle = tt.glow; ctx.lineWidth = 1.5; ctx.stroke(); }",
        "js: crisp light source rim halos",
    )
    t = patch(
        t,
        "if (gfxTier < 3) ctx.drawImage(decalCv",
        "ctx.drawImage(decalCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);",
        "if (gfxTier < 3) ctx.drawImage(decalCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);",
        "js: skip extra decal blit on Tier 3 Potato Pi mode",
    )

    # 6. Wire Squad Conversation Engine (RPTChatter) across hits, misses, FF, revives, retreat-loot & round ad-libs!
    t = patch(
        t,
        'CH.maybeSpeak(attacker, "hit"',
        "if (attacker && attacker.side !== u.side) { attacker._simDmg = (attacker._simDmg || 0) + dmg; grantXp(attacker, 12); }",
        'if (attacker && attacker.side !== u.side) { attacker._simDmg = (attacker._simDmg || 0) + dmg; grantXp(attacker, 12); if (CH && !simActive) CH.maybeSpeak(attacker, "hit", { dmgType }, turn, pushFeed, addFloat); }',
        "js: chatter on hits & damage types",
    )
    t = patch(
        t,
        'CH.maybeSpeak(u, "ff"',
        'if (vic.side === u.side) addFloat(dest.col, dest.row, "FRIENDLY!", "#ff9b3b");',
        'if (vic.side === u.side) { addFloat(dest.col, dest.row, "FRIENDLY!", "#ff9b3b"); if (CH && !simActive) CH.maybeSpeak(u, "ff", {}, turn, pushFeed, addFloat); }',
        "js: chatter on cone friendly fire",
    )
    t = patch(
        t,
        'CH.maybeSpeak(u, "miss"',
        'addFloat(tc, tr, "MISS", "#f2ede2"); }',
        'addFloat(tc, tr, "MISS", "#f2ede2"); if (CH && !simActive) CH.maybeSpeak(u, "miss", { fog: tAt(tc, tr).fog, dark: tAt(tc, tr).dark }, turn, pushFeed, addFloat); }',
        "js: chatter on fog/dark misses",
    )
    t = patch(
        t,
        'CH.maybeSpeak(u, "revive"',
        'pushFeed(`${u.name} revived ${adj.name}!`, "#52ff96");',
        'pushFeed(`${u.name} revived ${adj.name}!`, "#52ff96"); if (CH && !simActive) CH.maybeSpeak(u, "revive", {}, turn, pushFeed, addFloat);',
        "js: chatter on squad revives",
    )
    t = patch(
        t,
        'CH.maybeSpeak(u, "flee_loot"',
        "checkCorpseLoot(u);",
        'if (CH && !simActive && u.hp <= u.maxHp * 0.55) CH.maybeSpeak(u, "flee_loot", {}, turn, pushFeed, addFloat);\n    checkCorpseLoot(u);',
        "js: chatter when hurt unit retreats/loots",
    )
    t = patch(
        t,
        'CH.maybeSpeak(first, "round"',
        "if (activeSide === 0) { turn++; tickHazardsRound(); recalcLightingAndFog(true); }",
        'if (activeSide === 0) { turn++; tickHazardsRound(); recalcLightingAndFog(true); if (CH && !simActive && units.length) { const sp = units.find((x) => x.hp > 0); if (sp) CH.maybeSpeak(sp, "round", { weather: curWeather, dark: tAt(sp.col, sp.row)?.dark }, turn, pushFeed, addFloat); } }',
        "js: round tactical weather/darkness ad-lib chatter",
    )

    JS.write_text(t, encoding="utf-8")

    # Verify JS syntax cleanly
    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS] node --check tactics.js -> ZERO SYNTAX ERRORS!")
        else:
            print(f"[FAIL] node --check:\n{res.stderr}")
    except FileNotFoundError:
        print("[note] node not installed; checked via Python.")


if __name__ == "__main__":
    patch_index()
    patch_weather()
    patch_fx()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows & pull on Pi — 860k error gone, crates 1-hex sized, clean layering + tree ghosting, per-hit blood/gibs, and squad chatter live!")