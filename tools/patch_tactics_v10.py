#!/usr/bin/env python3
"""tools/patch_tactics_v10_shelter_ux_decal_weather.py — Fallout-Shelter mobile HUD, focal pinch-zoom,
permanent decalCv gore layer, Hex Flower weather + 512px snow/puddles, Hex Flower settlement diplomacy & starving sieges,
lush grass, procedural rebar/pipe SVGs & Jacklecha symbology."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
CSS = DIR / "styles.css"
FX = DIR / "js" / "fx_gore.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v10.bak")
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
        t, "js/weather_hexflower.js",
        '  <script src="js/territory.js"></script>',
        '  <script src="js/territory.js"></script>\n  <script src="js/weather_hexflower.js"></script>',
        "index: load weather_hexflower.js",
    )
    t = patch(
        t, 'id="weather-pill"',
        '<span id="mp-timer-pill">TIMER 40s</span>',
        '<span id="weather-pill" class="wc-stat" style="display:none;color:var(--cyan);">CLEAR</span>\n    <span id="mp-timer-pill">TIMER 40s</span>',
        "index: top bar weather pill",
    )
    t = patch(
        t, 'id="wc-weather-pill"',
        '<span id="wc-fac-pill" class="wc-stat" style="color:var(--ochre);">Independent</span>',
        '<span id="wc-fac-pill" class="wc-stat" style="color:var(--ochre);">Independent</span>\n        <span id="wc-weather-pill" class="wc-stat" style="color:var(--cyan);">Clear 1019mb</span>',
        "index: world crawl weather pill",
    )
    old_mob = """        <div class="mob-bar">
          <button id="mob-tab" type="button">TAB</button>
          <button id="mob-end" class="warn" type="button">END</button>
        </div>"""
    new_mob = """        <div id="shelter-dock" class="shelter-dock">
          <button id="sd-unit-btn" class="sd-unit" type="button" title="Inspect active unit">
            <img id="sd-img" src="" alt="" />
            <div class="sd-uinfo"><span id="sd-name">Unit</span><span id="sd-hp">28/28</span></div>
          </button>
          <div id="sd-roster" class="sd-roster"></div>
          <button id="mob-tab" class="sd-next" type="button">NEXT</button>
          <div class="sd-acts">
            <button id="sd-atk" class="act on" type="button">ATK</button>
            <button id="sd-nade" class="act" type="button">NADE</button>
            <button id="sd-itm" class="act" type="button">ITM</button>
            <button id="mob-end" class="warn" type="button">END</button>
          </div>
        </div>"""
    t = patch(t, 'id="shelter-dock"', old_mob, new_mob, "index: Fallout-Shelter mobile dock")
    IDX.write_text(t, encoding="utf-8")


def patch_css() -> None:
    bak(CSS)
    t = CSS.read_text(encoding="utf-8")
    old_mob_css = """.mob-bar {
  display: none;
  position: absolute;
  right: 8px;
  bottom: 10px;
  gap: 4px;
  z-index: 11;
}
.mob-bar button { padding: 7px 10px; font-size: 11px; }"""
    new_mob_css = """.shelter-dock {
  display: none;
  align-items: center;
  gap: 5px;
  background: var(--ink);
  border-top: 3px solid var(--ochre);
  padding: 5px 6px;
  flex-shrink: 0;
  z-index: 15;
  overflow-x: auto;
}
.sd-unit {
  display: flex; align-items: center; gap: 5px; padding: 3px 6px;
  background: var(--paper); color: var(--ink); flex-shrink: 0; min-height: 38px;
}
.sd-unit img { width: 28px; height: 28px; image-rendering: pixelated; background: #000; border: 2px solid var(--ink); }
.sd-uinfo { display: flex; flex-direction: column; text-align: left; font-size: 8px; line-height: 1.2; max-width: 68px; overflow: hidden; }
.sd-uinfo span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sd-roster { display: flex; gap: 3px; align-items: center; flex: 1; min-width: 0; overflow-x: auto; padding: 1px 2px; }
.sd-pip-btn {
  position: relative; padding: 2px; background: #1a1b17; border: 2px solid #444; box-shadow: none;
  flex-shrink: 0; min-height: 34px; width: 34px; display: flex; align-items: center; justify-content: center;
}
.sd-pip-btn.sel { border-color: var(--acid); background: #2c3119; }
.sd-pip-btn.spent { opacity: 0.45; }
.sd-pip-btn img { width: 26px; height: 26px; image-rendering: pixelated; }
.sd-ap-dot { position: absolute; right: 1px; bottom: 1px; width: 7px; height: 7px; background: var(--green); border: 1px solid #000; }
.sd-next { background: var(--ochre); padding: 6px 8px; font-size: 9px; flex-shrink: 0; }
.sd-next.pulse { background: var(--acid); animation: sdPulse 0.7s infinite alternate; }
@keyframes sdPulse { from { transform: scale(1); } to { transform: scale(1.06); } }
.sd-acts { display: flex; gap: 4px; flex-shrink: 0; }
.sd-acts button { padding: 7px 8px; font-size: 9px; min-height: 38px; }"""
    t = patch(t, ".shelter-dock {", old_mob_css, new_mob_css, "css: Fallout-Shelter dock styles")
    t = patch(
        t,
        ".shelter-dock { display: flex; }",
        ".mob-bar { display: flex; }",
        ".shelter-dock { display: flex; }\n  .bot-strip { display: none; }",
        "css: show Fallout-Shelter dock on <=860px & free vertical canvas space",
    )
    CSS.write_text(t, encoding="utf-8")


def patch_fx_gore() -> None:
    bak(FX)
    t = FX.read_text(encoding="utf-8")
    old_sd = """  // Stretch 64px sprites cleanly onto terrainCv so permanent gore/debris actually pops!
  function stampDecal(terrainCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha) {
    if (!terrainCtx || !url) return;
    const im = getImg(url);
    if (!im || !im.complete || im.naturalWidth === 0) return;
    const w = Math.min(54, Math.max(22, im.naturalWidth * (scale || 0.56)));
    const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
    terrainCtx.save();
    terrainCtx.globalAlpha = alpha ?? 0.94;
    terrainCtx.translate(padX + worldX, padY + worldY);
    if (rotRad) terrainCtx.rotate(rotRad);
    terrainCtx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
    terrainCtx.restore();
  }"""
    new_sd = """  // Bulletproof persistent decal stamp (if image hasn't decoded yet, stamps cleanly on onload!)
  function stampDecal(decalCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha, onDone) {
    if (!decalCtx || !url) return;
    const drawNow = (im) => {
      const w = Math.min(56, Math.max(24, im.naturalWidth * (scale || 0.58)));
      const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
      decalCtx.save();
      decalCtx.globalAlpha = alpha ?? 0.94;
      decalCtx.translate(padX + worldX, padY + worldY);
      if (rotRad) decalCtx.rotate(rotRad);
      decalCtx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
      decalCtx.restore();
      if (onDone) onDone();
    };
    const im = getImg(url);
    if (!im) return;
    if (im.complete && im.naturalWidth > 0) drawNow(im);
    else im.addEventListener("load", () => { if (im.naturalWidth > 0) drawNow(im); }, { once: true });
  }"""
    t = patch(t, "decalCtx.globalAlpha", old_sd, new_sd, "fx_gore: async-safe persistent decal stamping")
    t = patch(
        t,
        "onDone: params.onDecal",
        "stampDecal(terrainCtx, padX, padY,",
        "stampDecal(terrainCtx, padX, padY,",
        "fx_gore: keep stampDecal calls clean",
    )
    # Add params.onDecal support cleanly on stampDecal calls inside emitImpactMess
    t = t.replace(", 0.94);", ", 0.94, params.onDecal);").replace(", 0.92);", ", 0.92, params.onDecal);").replace(", 0.96);", ", 0.96, params.onDecal);").replace(", 0.95);", ", 0.95, params.onDecal);").replace(", 0.88);", ", 0.88, params.onDecal);").replace(", 0.90);", ", 0.90, params.onDecal);")
    FX.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Weather handle + dedicated offscreen decalCv + curWeather + Rebar/Pipe SVG stamps
    t = patch(t, "const WX = window.RPTWeather;", "const FX = window.RPTFxGore;", "const FX = window.RPTFxGore;\n  const WX = window.RPTWeather;", "js: WX handle")
    t = patch(
        t,
        "const decalCv = document.createElement",
        "const terrainCv = document.createElement(\"canvas\"), terrainCtx = terrainCv.getContext(\"2d\");",
        "const terrainCv = document.createElement(\"canvas\"), terrainCtx = terrainCv.getContext(\"2d\");\n  const decalCv = document.createElement(\"canvas\"), decalCtx = decalCv.getContext(\"2d\");\n  let curWeather = null;",
        "js: dedicated persistent decalCv & curWeather state",
    )

    rebar_block = '''  // Pre-baked SVG Rebar & Broken Pipes stamps poking out of ruins & walls
  const REBAR_IMGS = [
    "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="30" viewBox="0 0 44 30"><path d="M8 22 L3 10 L7 7 M14 23 L17 5 L22 3 M29 24 L37 11 L41 13" stroke="#7a3e26" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M20 24 L24 12" stroke="#99a1a6" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="12" r="2" fill="#222"/></svg>'),
    "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="30" viewBox="0 0 44 30"><path d="M6 20 L14 8 M31 21 L40 9" stroke="#5d666b" stroke-width="3.2" stroke-linecap="round"/><path d="M12 24 L9 11 M25 24 L29 6 L34 8" stroke="#8a4424" stroke-width="2" fill="none"/></svg>'),
  ].map((u) => { const im = new Image(); im.src = u; return im; });
'''
    t = patch(t, "const REBAR_IMGS =", "  const IMG_CACHE = {}, STAMP_CACHE = {};", rebar_block + "  const IMG_CACHE = {}, STAMP_CACHE = {};", "js: procedural SVG rebar & broken pipe stamps")

    # 2. Creative tileset usage (chevrons/rivers/lush grass) + size decalCv + roll Weather in buildMap
    t = patch(
        t,
        "curWeather = WX ? WX.rollBattleWeather",
        'biomeId = BIOMES[bId] ? bId : "shaft"; sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);',
        'biomeId = BIOMES[bId] ? bId : "shaft"; sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);\n    curWeather = WX ? WX.rollBattleWeather(biomeId, mode === "crawl" ? crawl?.weather?.node : null) : null;',
        "js: roll Hex Flower battle weather",
    )
    t = patch(
        t,
        "const dampGrass =",
        'if (Math.random() < 0.48) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, "tree"); tt.coverHp = SP.PROPS[tt.spKey].hp; } else { tt.spKey = SP.pickForRole(biomeId, "foliage"); }',
        'if (Math.random() < 0.42) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, "tree"); tt.coverHp = SP.PROPS[tt.spKey].hp; } else { tt.spKey = SP.pickForRole(biomeId, "foliage"); }',
        "js: adjust foliage/tree ratio",
    )
    t = patch(
        t,
        "/* lush grass spread */",
        "else if (tt.kind === 0 && !tt.wall && Math.random() < 0.045) {",
        "/* lush grass spread */\n        else if (tt.kind === 0 && !tt.wall && Math.random() < (biomeId === \"marsh\" ? 0.24 : (biomeId === \"frozen\" ? 0.03 : 0.11))) {",
        "js: spread way more grass & foliage where grass grows",
    )
    t = patch(
        t,
        "decalCv.width = terrainCv.width;",
        "if (!simActive) { terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2); terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2); bakeAllTerrain(); markDirty(); }",
        "if (!simActive) { terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2); terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2); decalCv.width = terrainCv.width; decalCv.height = terrainCv.height; decalCtx.clearRect(0, 0, decalCv.width, decalCv.height); bakeAllTerrain(); markDirty(); }",
        "js: allocate & clear dedicated decalCv on buildMap",
    )

    # Draw Rebar & Pipes SVG on Walls (kind 1) & Scorched Ruins (kind 8) inside drawTileTo()
    t = patch(
        t,
        "REBAR_IMGS[(c + r)",
        'if (t.wall) { hexPath(tc, ox, oy, RX - 1.5, RY - 1); tc.fillStyle = "rgba(8,8,7,0.38)"; tc.fill(); tc.strokeStyle = "#080807"; tc.lineWidth = 1.8; tc.stroke(); }',
        'if (t.wall) { hexPath(tc, ox, oy, RX - 1.5, RY - 1); tc.fillStyle = "rgba(8,8,7,0.38)"; tc.fill(); tc.strokeStyle = "#080807"; tc.lineWidth = 1.8; tc.stroke(); const rb = REBAR_IMGS[(c + r) % REBAR_IMGS.length]; if (rb.complete && rb.naturalWidth > 0) tc.drawImage(rb, ox - 20, oy - 22, 40, 26); }\n    if (t.kind === 8 && t.scorch) { const rb = REBAR_IMGS[(c * 3 + r) % REBAR_IMGS.length]; if (rb.complete && rb.naturalWidth > 0) tc.drawImage(rb, ox - 18, oy - 16, 36, 22); }',
        "js: draw rebar & broken pipes SVGs sticking out of ruins & walls",
    )

    # Apply 512px texture-noise snow & rain puddles inside bakeAllTerrain()
    t = patch(
        t,
        "WX.applyWeatherTerrainPass(",
        "function bakeAllTerrain() { if (simActive) return; const bio = BIOMES[biomeId] || BIOMES.shaft; terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height); for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) { drawTileTo(terrainCtx, c, r, bio); if (FX && tAt(c, r).kind === 0) { const hp = hexCenterWorld(c, r, tAt(c, r).z); FX.stampBiomeExtras(terrainCtx, terrainPadX, terrainPadY, hp.cx, hp.cy, biomeId); } } markDirty(); }",
        "function bakeAllTerrain() { if (simActive) return; const bio = BIOMES[biomeId] || BIOMES.shaft; terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height); for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) { drawTileTo(terrainCtx, c, r, bio); if (FX && tAt(c, r).kind === 0) { const hp = hexCenterWorld(c, r, tAt(c, r).z); FX.stampBiomeExtras(terrainCtx, terrainPadX, terrainPadY, hp.cx, hp.cy, biomeId); } } if (WX && curWeather) WX.applyWeatherTerrainPass(terrainCtx, terrainPadX, terrainPadY, cols, rows, hexCenterWorld, tAt, hexPath, RX, RY, curWeather, biomeId); markDirty(); }",
        "js: paint 512px snow noise & rain puddles onto baked terrain",
    )

    # Route ALL FX.emitImpactMess decals onto decalCtx (NEVER erased by rebakePatch!) + pass onDecal: markDirty
    t = t.replace("terrainCtx, padX: terrainPadX, padY: terrainPadY", "terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty")
    print("[ok]   js: routed all gore/gib/oil/bark/bolt decals to permanent decalCtx")

    # Blit decalCv right over terrainCv & render fog/haze weather overlay
    t = patch(
        t,
        "ctx.drawImage(decalCv",
        "if (sx1 > sx0 && sy1 > sy0) ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);",
        "if (sx1 > sx0 && sy1 > sy0) {\n      ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);\n      ctx.drawImage(decalCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);\n    }",
        "js: blit permanent decalCv gore layer over terrainCv",
    )
    t = patch(
        t,
        "WX.drawFogHazeOverlay(",
        "ctx.restore();\n    if (FX && !simActive && tiles.length) FX.drawWeatherScreen(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);",
        "ctx.restore();\n    if (WX && !simActive && tiles.length) WX.drawFogHazeOverlay(ctx, viewW, viewH, curWeather, tNow);\n    if (FX && !simActive && tiles.length) FX.drawWeatherScreen(ctx, tNow, (curWeather?.isSnow ? \"frozen\" : curWeather?.isWet ? \"marsh\" : biomeId), viewW, viewH, gfxTier >= 2 || manualLow);",
        "js: draw fog haze, lightning & dynamic snow/rain weather drops",
    )

    # 3. Apply Weather modifiers to LoS/Range, Shot Odds & Movement
    t = patch(
        t,
        "curWeather.visCap",
        "const calcEffMaxRange = (u, tz) => u.isFeral ? 1 : Math.round(((u.weapon?.range || 1) * RANGE_MULT)) + Math.max(0, tAt(u.col, u.row).z - tz) * 3;",
        "const calcEffMaxRange = (u, tz) => u.isFeral ? 1 : Math.min(curWeather?.visCap || 99, Math.round(((u.weapon?.range || 1) * RANGE_MULT)) + Math.max(0, tAt(u.col, u.row).z - tz) * 3);",
        "js: weather visCap limits max range in fog/blizzard/dust",
    )
    t = patch(
        t,
        "curWeather?.aimMod",
        "const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));",
        "const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));",
        "js: weather aimMod in wind/rain/blizzard/fog",
    )

    # 4. Fallout-Shelter Mobile Dock Sync + Weather Pill inside refreshUI()
    shelter_ui = '''    const wp = document.getElementById("weather-pill");
    if (wp && curWeather) { wp.style.display = "inline-block"; wp.textContent = `${curWeather.label.toUpperCase()} · ${curWeather.pressure} ${curWeather.mb}mb`; }
    // Fallout-Shelter Mobile Bottom Dock sync
    const sdName = document.getElementById("sd-name"), sdHp = document.getElementById("sd-hp"), sdImg = document.getElementById("sd-img");
    if (sel && sdName) {
      sdName.textContent = sel.name; sdHp.textContent = `${sel.hp}/${sel.maxHp}`;
      sdImg.src = sel.sprite || ""; sdImg.style.display = sel.sprite ? "block" : "none";
      const sdRos = document.getElementById("sd-roster");
      if (sdRos) {
        sdRos.innerHTML = units.filter((u) => u.side === activeSide && u.hp > 0).map((u) => {
          const ap = (u.canMoveOrNade ? 1 : 0) + (u.canAttack ? 1 : 0) + (u.canItem ? 1 : 0);
          return `<button type="button" class="sd-pip-btn${u.id === selId ? " sel" : ""}${ap === 0 ? " spent" : ""}" data-sdu="${u.id}">${u.sprite ? `<img src="${esc(u.sprite)}" alt="" />` : ""}${ap > 0 ? `<span class="sd-ap-dot"></span>` : ""}</button>`;
        }).join("");
        sdRos.querySelectorAll("[data-sdu]").forEach((b) => { b.onclick = () => { selId = b.dataset.sdu; selItemIdx = 0; invalidateReach(); const uu = getActiveUnit(); if (uu) focusTile(uu.col, uu.row); refreshUI(); markDirty(); }; });
      }
      const noAp = !sel.canMoveOrNade && !sel.canAttack && !sel.canItem;
      const moreAp = units.some((u) => u.side === activeSide && u.id !== sel.id && u.hp > 0 && (u.canMoveOrNade || u.canAttack || u.canItem));
      const mTab = document.getElementById("mob-tab");
      if (mTab) { mTab.classList.toggle("pulse", human && noAp && moreAp); mTab.textContent = (human && noAp && !moreAp) ? "DONE" : "NEXT"; }
      const sAtk = document.getElementById("sd-atk"), sNad = document.getElementById("sd-nade"), sItm = document.getElementById("sd-itm"), sEnd = document.getElementById("mob-end");
      if (sAtk) { sAtk.disabled = document.getElementById("btn-atk").disabled; sAtk.textContent = sel.isFeral ? "BITE" : "ATK"; sAtk.classList.toggle("on", actionMode === "primary"); }
      if (sNad) { sNad.disabled = document.getElementById("btn-nade").disabled; sNad.textContent = sel.isFeral ? sel.vocal.slice(0, 4) : "NADE"; sNad.classList.toggle("on", actionMode === "nade"); }
      if (sItm) { sItm.disabled = document.getElementById("btn-itm").disabled; sItm.classList.toggle("on", actionMode === "item"); }
      if (sEnd) sEnd.disabled = !human;
    }
'''
    t = patch(t, "sdName.textContent = sel.name", 'document.getElementById("btn-end").disabled = !human;', 'document.getElementById("btn-end").disabled = !human;\n' + shelter_ui, "js: Fallout-Shelter dock & weather pill UI sync")

    # Wire shelter dock action buttons & smart NEXT-READY cycling on TAB/mob-tab
    t = patch(
        t,
        'document.getElementById("sd-atk")?.addEventListener',
        'document.getElementById("mob-tab").onclick = () => document.getElementById("btn-tab").click();',
        '''document.getElementById("mob-tab").onclick = () => {
    const mine = units.filter((u) => u.side === activeSide && u.hp > 0); if (!mine.length) return;
    const curI = mine.findIndex((u) => u.id === selId);
    const ready = mine.find((u, idx) => idx !== curI && (u.canMoveOrNade || u.canAttack || u.canItem));
    const n = ready || mine[(curI + 1) % mine.length];
    selId = n.id; selItemIdx = 0; invalidateReach(); focusTile(n.col, n.row); refreshUI(); markDirty();
  };
  document.getElementById("sd-unit-btn")?.addEventListener("click", () => document.getElementById("side-panel").classList.toggle("open"));
  document.getElementById("sd-atk")?.addEventListener("click", () => setActionMode("primary"));
  document.getElementById("sd-nade")?.addEventListener("click", () => setActionMode("nade"));
  document.getElementById("sd-itm")?.addEventListener("click", () => setActionMode("item"));''',
        "js: smart NEXT-READY jump & Fallout-Shelter dock listeners",
    )

    # 5. Focal-point two-finger pinch-to-zoom (opposite pinch/spread works smoothly!)
    old_pinch = """    if (activePtrs.size === 2) { const pts = Array.from(activePtrs.values()), d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1; setZoom(zoom * (d / pinchDist0)); pinchDist0 = d; return; }"""
    new_pinch = """    if (activePtrs.size === 2) {
      const pts = Array.from(activePtrs.values());
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (lastPtr.twoMid) { targetCamX -= (mid.x - lastPtr.twoMid.x) / zoom; targetCamY -= (mid.y - lastPtr.twoMid.y) / zoom; camX = targetCamX; camY = targetCamY; }
      lastPtr.twoMid = mid;
      setZoom(zoom * (d / pinchDist0)); pinchDist0 = d; return;
    }
    lastPtr.twoMid = null;"""
    t = patch(t, "lastPtr.twoMid = mid;", old_pinch, new_pinch, "js: true focal-midpoint pinch/spread zoom & pan")

    # 6. Wire Settlement Hex Flower Diplomacy, Starving Sieges & Hex Flower Weather inside Overworld!
    t = patch(
        t,
        "WX.initOverworldWeather(",
        "if (TR) TR.initClaims(c, WC_COLS, WC_ROWS, neighborsIn);",
        "if (TR) TR.initClaims(c, WC_COLS, WC_ROWS, neighborsIn);\n    if (WX) WX.initOverworldWeather(c, WC_COLS, WC_ROWS);",
        "js: init overworld Hex Flower weather",
    )
    old_tick = '''  function tickConquestDay() {
    if (!crawl) return;
    const logs = [];
    if (ST) logs.push(...ST.processDailyPayouts(crawl, pickBudgetItem));
    if (WB) logs.push(...WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn));
    if (ST) logs.push(...ST.tickSieges(crawl));
    if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);
    if (logs.length) document.getElementById("wc-msg").textContent = logs[0];
    logs.forEach((l) => logWorld(l)); logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));
  }'''
    new_tick = '''  function tickConquestDay() {
    if (!crawl) return;
    const logs = [];
    if (WX) {
      const curBio = wcTile(crawl.pos.col, crawl.pos.row)?.biome || "shaft";
      const ws = WX.stepOverworldWeather(crawl, WC_COLS, WC_ROWS, curBio);
      logs.push(`Weather front: ${ws.label} (${ws.pressure} ${ws.mb}mb)`);
    }
    if (ST) logs.push(...ST.processDailyPayouts(crawl, pickBudgetItem));
    if (ST && WB) {
      logs.push(...ST.stepSettlementDiplomacy(crawl, FACTIONS, (fObj, sc, sr) => {
        const wb = WB.createWarband(fObj, sc, sr, 2, 1, 105, false, N, buildMemberProfile, ROSTER);
        crawl.warbands.push(wb); return wb;
      }));
    }
    if (WB) logs.push(...WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn));
    if (ST) logs.push(...ST.tickSieges(crawl, (st) => {
      const dead = [];
      crawl.party = crawl.party.filter((p) => { p.hp -= 5; if (p.hp <= 0) { dead.push(p.name); return false; } return true; });
      if (dead.length) logs.push(`Starved inside besieged ${st.name}: ${dead.join(", ")}`);
      if (!crawl.party.length) triggerGameOver(`Your squad starved to death trapped inside besieged ${st.name}.`);
    }));
    if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);
    if (logs.length) document.getElementById("wc-msg").textContent = logs[0];
    logs.forEach((l) => logWorld(l)); logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));
  }'''
    t = patch(t, "ST.stepSettlementDiplomacy(", old_tick, new_tick, "js: wire Hex Flower weather, settlement diplomacy & starving sieges")

    # Pass getImg to TR.drawTerritoryOverlay & draw WX.drawOverworldPressure on Overworld!
    t = patch(
        t,
        "WX.drawOverworldPressure(",
        "if (TR) { TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath); TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS); }",
        "if (TR) { TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath, getImg); TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS); }\n    if (WX) WX.drawOverworldPressure(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg);",
        "js: render Jacklecha symbology & High/Low pressure on Overworld",
    )
    t = patch(
        t,
        "wc-weather-pill",
        'const fPill = document.getElementById("wc-fac-pill");',
        'const wPill = document.getElementById("wc-weather-pill"); if (wPill && WX) { const ws = WX.getState(crawl.weather?.node, cur.biome); wPill.textContent = `${ws.label} ${ws.mb}mb`; }\n    const fPill = document.getElementById("wc-fac-pill");',
        "js: update World Crawl weather pill",
    )

    # Clear FX particles cleanly on match start
    t = patch(
        t,
        "if (FX) FX.clearFx();",
        "tracers = []; particles = []; floats = []; rings = [];",
        "tracers = []; particles = []; floats = []; rings = []; if (FX) FX.clearFx();",
        "js: clear FX particles on match start",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_css()
    patch_fx_gore()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows & pull on Pi — check the Fallout-Shelter mobile dock, permanent blood/meat/bone decals, Hex Flower snow/fog/puddles, rebar walls & Jacklecha symbology!")