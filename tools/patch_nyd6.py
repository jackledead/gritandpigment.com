#!/usr/bin/env python3
"""tools/patch_part6_rocketman_ticks.py
Applies RocketMan + Sand Sword batched tick optimizations to Radiopunk Tactics:
  1. Loads js/tick_director.js right before tactics.js inside boot_probe.js.
  2. Replaces O(N) unitAt() linear finds & tree-ghost units.some() with O(1) unitGrid spatial lookup.
  3. Bakes DF fog/darkness/glow onto a single offscreen atmoCv canvas (1 blit/frame instead of 936 hex fills!).
  4. Frees atmoCv to 1x1 on Overworld alongside terrainCv & decalCv.
  5. Batches floats, rings, particles, and animTiles round-robin using RPTTick.runBatch() with dt scaling.
  6. Throttles think-pill DOM writes via RPTTick.canRunEvery().
  7. Wraps draw() phases with RPTTick.begin/end & adds a "Tick Report" button inside the LOG modal.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
BP = DIR / "js" / "boot_probe.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p6.bak")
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


def patch_boot_probe() -> None:
    bak(BP)
    t = BP.read_text(encoding="utf-8")
    t = patch(
        t,
        '"js/tick_director.js"',
        '      "js/chatter.js",\n      "tactics.js"',
        '      "js/chatter.js",\n      "js/tick_director.js",\n      "tactics.js"',
        "boot_probe: load js/tick_director.js right before tactics.js",
    )
    BP.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. TD handle + atmoCv offscreen canvas + O(1) unitGrid state
    t = patch(
        t,
        "const TD = window.RPTTick;",
        "const CH = window.RPTChatter;",
        "const CH = window.RPTChatter;\n  const TD = window.RPTTick;",
        "tactics: add TD (RPTTick) handle",
    )
    t = patch(
        t,
        "const atmoCv = document.createElement",
        "const decalCv = document.createElement(\"canvas\"), decalCtx = decalCv.getContext(\"2d\");",
        "const decalCv = document.createElement(\"canvas\"), decalCtx = decalCv.getContext(\"2d\");\n  const atmoCv = document.createElement(\"canvas\"), atmoCtx = atmoCv.getContext(\"2d\");",
        "tactics: add dedicated atmoCv offscreen atmosphere canvas",
    )

    # 2. O(1) spatial lookup grid for unitAt() (auto-refreshes whenever dirty)
    old_unit_at = '  const unitAt = (c, r) => units.find((u) => (u.hp > 0 || u.downed > 0) && u.col === c && u.row === r);'
    new_unit_at = '''  let _unitGrid = [];
  let _unitGridStamp = -1;
  let _unitGridRev = 0;
  const markUnitGridDirty = () => { _unitGridRev++; };
  function syncUnitGrid() {
    if (_unitGridStamp === _unitGridRev && _unitGrid.length === cols * rows) return;
    if (_unitGrid.length !== cols * rows) _unitGrid = new Array(cols * rows);
    else _unitGrid.fill(null);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if ((u.hp > 0 || u.downed > 0) && u.col >= 0 && u.col < cols && u.row >= 0 && u.row < rows) {
        _unitGrid[u.row * cols + u.col] = u;
      }
    }
    _unitGridStamp = _unitGridRev;
  }
  const unitAt = (c, r) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows || !units.length) return null;
    syncUnitGrid();
    return _unitGrid[r * cols + c] || null;
  };'''
    t = patch(t, "function syncUnitGrid()", old_unit_at, new_unit_at, "tactics: replace O(N) unitAt() with O(1) unitGrid")

    # Mark unitGrid dirty whenever reach invalidates or units move/die/turn changes
    t = patch(
        t,
        "markUnitGridDirty();",
        "const invalidateReach = () => { reachCache = null; };",
        "const invalidateReach = () => { reachCache = null; markUnitGridDirty(); };",
        "tactics: invalidate unitGrid alongside reach cache",
    )

    # 3. Bake DF fog / darkness / glow onto atmoCv (1 blit per frame instead of 936 hex fills!)
    atmo_baker = """  let _atmoTimer = null;
  function scheduleAtmoBake() {
    if (simActive || !tiles.length) return;
    if (_atmoTimer) return;
    _atmoTimer = setTimeout(() => { _atmoTimer = null; bakeAtmosphere(); }, 80);
  }
  function bakeAtmosphere() {
    if (simActive || !tiles.length) return;
    if (!terrainCv.width || terrainCv.width <= 1) return;
    if (atmoCv.width !== terrainCv.width || atmoCv.height !== terrainCv.height) {
      atmoCv.width = terrainCv.width;
      atmoCv.height = terrainCv.height;
    }
    atmoCtx.imageSmoothingEnabled = false;
    atmoCtx.clearRect(0, 0, atmoCv.width, atmoCv.height);
    const fCol = curWeather?.id === "sandstorm" ? "182, 138, 80" : "194, 208, 202";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r);
      if (!tt.dark && !tt.fog && !tt.glow) continue;
      const p = hexCenterWorld(c, r, tt.z);
      const ax = Math.round(terrainPadX + p.cx), ay = Math.round(terrainPadY + p.cy);
      if (tt.dark > 0) {
        hexPath(atmoCtx, ax, ay, RX, RY);
        atmoCtx.fillStyle = `rgba(6, 8, 16, ${((tt.dark / 7) * 0.72).toFixed(2)})`;
        atmoCtx.fill();
      }
      if (tt.glow) {
        hexPath(atmoCtx, ax, ay, RX - 1, RY - 1);
        atmoCtx.fillStyle = tt.glow;
        atmoCtx.fill();
      }
      if (tt.fog > 0) {
        hexPath(atmoCtx, ax, ay, RX, RY);
        atmoCtx.fillStyle = `rgba(${fCol}, ${((tt.fog / 7) * 0.50).toFixed(2)})`;
        atmoCtx.fill();
      }
    }
    markDirty();
  }
"""
    t = patch(
        t,
        "function bakeAtmosphere()",
        "  function recalcLightingAndFog(doDiffuse) {",
        atmo_baker + "  function recalcLightingAndFog(doDiffuse) {",
        "tactics: add bakeAtmosphere() single-blit offscreen fog/dark/glow canvas",
    )

    # Trigger scheduleAtmoBake() at end of recalcLightingAndFog
    t = patch(
        t,
        "scheduleAtmoBake();\n  }\n  const hexCenterWorld",
        "    }\n  }\n  const hexCenterWorld",
        "    }\n    scheduleAtmoBake();\n  }\n  const hexCenterWorld",
        "tactics: trigger scheduleAtmoBake() on lighting/fog change",
    )

    # Free atmoCv to 1x1 when entering Overworld
    t = patch(
        t,
        "if (atmoCv) { atmoCv.width = 1; atmoCv.height = 1; }",
        "if (decalCv) { decalCv.width = 1; decalCv.height = 1; }",
        "if (decalCv) { decalCv.width = 1; decalCv.height = 1; } if (atmoCv) { atmoCv.width = 1; atmoCv.height = 1; }",
        "tactics: free atmoCv backing RAM on Overworld",
    )

    # 4. Replace per-frame 936-tile fog/dark/glow loop inside draw() with ONE blit of atmoCv!
    old_fog_loop = """    // Per-hex DF 0/7-7/7 Fog, Darkness & Light Pools (strictly viewport culled — zero rectangle artifact!)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r);
      if (!tt.dark && !tt.fog && !tt.glow) continue;
      const p = hexCenterWorld(c, r, tt.z);
      if (p.cx < minWX - 30 || p.cx > maxWX + 30 || p.cy < minWY - 30 || p.cy > maxWY + 30) continue;
      if (tt.dark > 0) {
        hexPath(ctx, p.cx, p.cy, RX, RY);
        ctx.fillStyle = `rgba(6, 8, 16, ${((tt.dark / 7) * 0.72).toFixed(2)})`;
        ctx.fill();
      }
      if (tt.glow) { hexPath(ctx, p.cx, p.cy, RX - 1, RY - 1); ctx.fillStyle = tt.glow; ctx.fill(); ctx.strokeStyle = tt.glow; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (tt.fog > 0) {
        hexPath(ctx, p.cx, p.cy, RX, RY);
        const fCol = curWeather?.id === "sandstorm" ? "182, 138, 80" : "194, 208, 202";
        ctx.fillStyle = `rgba(${fCol}, ${((tt.fog / 7) * 0.50).toFixed(2)})`;
        ctx.fill();
      }
    }"""
    new_fog_blit = """    // Single-blit pre-baked DF Fog / Darkness / Glow layer (RocketMan optimization: 1 drawImage vs 936 fills!)
    if (TD) TD.begin("atmo");
    if (sx1 > sx0 && sy1 > sy0 && atmoCv.width > 1 && atmoCv.height > 1) {
      ctx.drawImage(atmoCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);
    }
    if (TD) TD.end("atmo");"""
    t = patch(t, 'TD.begin("atmo")', old_fog_loop, new_fog_blit, "tactics: replace 936 per-frame fog/dark fills with 1 atmoCv blit")

    # 5. Also handle em-dash-scrubbed comment version of fog loop just in case Part 1 replaced —
    old_fog_loop_nodash = old_fog_loop.replace("—", "-")
    if old_fog_loop_nodash != old_fog_loop and 'TD.begin("atmo")' not in t:
        t = patch(t, 'TD.begin("atmo")', old_fog_loop_nodash, new_fog_blit, "tactics: replace 936 fog fills (scrubbed-comment anchor)")

    # 6. Replace O(U) tree-ghost units.some() with O(1) unitAt() lookup!
    old_behind = "const behind = def.tallCard && units.some((u) => u.hp > 0 && u.col === di.col && (u.row === di.row - 1 || u.row === di.row));"
    new_behind = "const _bu0 = def.tallCard ? unitAt(di.col, di.row) : null; const _bu1 = def.tallCard ? unitAt(di.col, di.row - 1) : null; const behind = !!((_bu0 && _bu0.hp > 0) || (_bu1 && _bu1.hp > 0));"
    t = patch(t, "const _bu0 =", old_behind, new_behind, "tactics: O(1) unitAt() tree ghosting check")

    # 7. Throttle think-pill DOM writes via TD.canRunEvery + profile frame start/end
    old_draw_start = "    requestAnimationFrame(draw); updateFps(tNow);"
    new_draw_start = "    requestAnimationFrame(draw); updateFps(tNow); const _tdF0 = performance.now(); const _tdBud = TD ? TD.getBudgets() : { floats: 12, particles: 24, rings: 10, animTiles: 24, uiMs: 120 };"
    t = patch(t, "const _tdBud =", old_draw_start, new_draw_start, "tactics: fetch RocketMan per-tier batch budgets in draw()")

    old_think = '    if (aiThinkEnd > 0) { const pill = document.getElementById("think-pill"); pill.textContent = `d6=${aiRoll} ${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"} ${Math.max(0, (aiThinkEnd - performance.now()) / 1000).toFixed(1)}s`; pill.classList.add("show"); }'
    new_think = '    if (aiThinkEnd > 0 && (!TD || TD.canRunEvery("think_pill", _tdBud.uiMs, tNow))) { const pill = document.getElementById("think-pill"); if (pill) { pill.textContent = `d6=${aiRoll} ${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"} ${Math.max(0, (aiThinkEnd - performance.now()) / 1000).toFixed(1)}s`; pill.classList.add("show"); } }'
    t = patch(t, 'canRunEvery("think_pill"', old_think, new_think, "tactics: throttle think-pill DOM writes")

    # 8. Batch floats, particles, rings round-robin (Sand Sword pattern!) instead of ticking all every frame!
    old_fx_loops = """    for (let i = rings.length - 1; i >= 0; i--) { const rg = rings[i]; rg.r += (rg.maxR - rg.r) * 0.22; rg.life--; ctx.strokeStyle = rg.col; ctx.globalAlpha = rg.life / 22; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.65, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; if (rg.life <= 0) rings.splice(i, 1); }
    for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; tr.tick = (tr.tick || 0) + 1; if (FX && tr.tick % 2 === 0 && gfxTier < 2) FX.emitSmokePuff(tr.x0 + (tr.x1 - tr.x0) * tr.p, tr.y0 + (tr.y1 - tr.y0) * tr.p, gfxTier >= 2 || manualLow); const t0 = clamp(tr.p - 0.35, 0, 1), t1 = clamp(tr.p, 0, 1); if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) { ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * t0, tr.y0 + (tr.y1 - tr.y0) * t0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); } if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); } }
    if (FX && !simActive) FX.stepAndDrawFx(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);
    for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.14; pt.life--; ctx.fillStyle = pt.col; ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3); if (pt.life <= 0) particles.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.y -= 0.4; f.life--; ctx.font = "bold 10px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#080807"; ctx.fillText(f.txt, f.x + 1, f.y + 1); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); ctx.textAlign = "left"; if (f.life <= 0) floats.splice(i, 1); }"""

    # Also match the Part 1 hook-tracer version cleanly!
    old_fx_hook = old_fx_loops.replace(
        "if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) {",
        'if (tr.proj === "hook") { ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(tr.x0, tr.y0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); ctx.fillStyle = "#c5b66e"; ctx.fillRect(tr.x0 + (tr.x1 - tr.x0) * t1 - 3, tr.y0 + (tr.y1 - tr.y0) * t1 - 3, 6, 6); } else if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) {',
    )

    new_fx_loops = """    if (TD) TD.begin("fx");
    if (TD) {
      TD.runBatch("rings", rings, _tdBud.rings, (rg, idx, sc) => {
        rg.r += (rg.maxR - rg.r) * Math.min(0.9, 0.22 * sc); rg.life -= sc;
        if (rg.life <= 0) rings.splice(idx, 1);
      });
    } else {
      for (let i = rings.length - 1; i >= 0; i--) { const rg = rings[i]; rg.r += (rg.maxR - rg.r) * 0.22; rg.life--; if (rg.life <= 0) rings.splice(i, 1); }
    }
    for (let i = 0; i < rings.length; i++) { const rg = rings[i]; ctx.strokeStyle = rg.col; ctx.globalAlpha = Math.max(0.1, rg.life / 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(Math.round(rg.x), Math.round(rg.y), rg.r, rg.r * 0.65, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; tr.tick = (tr.tick || 0) + 1; if (FX && tr.tick % 2 === 0 && gfxTier < 2) FX.emitSmokePuff(tr.x0 + (tr.x1 - tr.x0) * tr.p, tr.y0 + (tr.y1 - tr.y0) * tr.p, gfxTier >= 2 || manualLow); const t0 = clamp(tr.p - 0.35, 0, 1), t1 = clamp(tr.p, 0, 1); if (tr.proj === "hook") { ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(tr.x0, tr.y0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); ctx.fillStyle = "#c5b66e"; ctx.fillRect(tr.x0 + (tr.x1 - tr.x0) * t1 - 3, tr.y0 + (tr.y1 - tr.y0) * t1 - 3, 6, 6); } else if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) { ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * t0, tr.y0 + (tr.y1 - tr.y0) * t0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); } if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); } }
    if (FX && !simActive && gfxTier < 3) FX.stepAndDrawFx(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);
    if (TD && _tdBud.particles > 0) {
      TD.runBatch("particles", particles, _tdBud.particles, (pt, idx, sc) => { pt.x += pt.vx * sc; pt.y += pt.vy * sc; pt.vy += 0.14 * sc; pt.life -= sc; if (pt.life <= 0) particles.splice(idx, 1); });
    } else if (_tdBud.particles === 0) { particles.length = 0; }
    for (let i = 0; i < particles.length; i++) { const pt = particles[i]; ctx.fillStyle = pt.col; ctx.fillRect(Math.round(pt.x - 1.5), Math.round(pt.y - 1.5), 3, 3); }
    // Batched floating text boxes (Sand Sword pattern: only update 3-4/frame, draw all cached positions!)
    if (TD) {
      TD.runBatch("floats", floats, _tdBud.floats, (f, idx, sc) => { f.y -= 0.42 * sc; f.life -= sc; if (f.life <= 0) floats.splice(idx, 1); });
    } else {
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.y -= 0.4; f.life--; if (f.life <= 0) floats.splice(i, 1); }
    }
    if (floats.length) {
      ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i], fx = Math.round(f.x), fy = Math.round(f.y);
        ctx.fillStyle = "#080807"; ctx.fillText(f.txt, fx + 1, fy + 1);
        ctx.fillStyle = f.col; ctx.fillText(f.txt, fx, fy);
      }
      ctx.textAlign = "left";
    }
    if (TD) TD.end("fx");"""

    if old_fx_hook in t:
        t = t.replace(old_fx_hook, new_fx_loops, 1)
        print("[ok]   tactics: batched floats/rings/particles round-robin (hook variant)")
    elif old_fx_loops in t:
        t = t.replace(old_fx_loops, new_fx_loops, 1)
        print("[ok]   tactics: batched floats/rings/particles round-robin")
    else:
        print("[warn] tactics: fx loop anchor not found")

    # 9. End-of-frame spike report into LOG
    t = patch(
        t,
        "TD.endFrame(",
        "    if (WX && !simActive && tiles.length) WX.drawFogHazeOverlay(ctx, viewW, viewH, curWeather, tNow);",
        '    if (WX && !simActive && tiles.length) WX.drawFogHazeOverlay(ctx, viewW, viewH, curWeather, tNow);\n    if (TD) TD.endFrame(performance.now() - _tdF0, (msg) => dbgLog("PERF", msg));',
        "tactics: enable RocketMan spike logging into LOG console",
    )

    # 10. Add "Tick Report" button inside LOG modal header
    t = patch(
        t,
        "btn-tick-report",
        '<button id="dbg-copy" class="act" type="button">Copy Log</button>',
        '<button id="btn-tick-report" type="button" style="background:#21cbc2;color:#080807;">Tick Report</button>\n          <button id="dbg-copy" class="act" type="button">Copy Log</button>',
        "tactics: add Tick Report button inside LOG modal",
    )
    t = patch(
        t,
        'document.getElementById("btn-tick-report")',
        'document.getElementById("dbg-close").onclick =',
        'document.getElementById("btn-tick-report")?.addEventListener("click", () => { if (TD && debugPreEl) debugPreEl.textContent = TD.getReport() + "\\n\\n" + debugLogs.slice().reverse().join("\\n"); });\n      document.getElementById("dbg-close").onclick =',
        "tactics: wire Tick Report button output",
    )

    # 11. Batch animTiles on Potato/Pi so only a few animated hazards redraw per tick
    old_at = "      for (let i = 0; i < animTiles.length; i++) {\n        const at = animTiles[i];"
    new_at = """      const _atStep = (gfxTier >= 2 && animTiles.length > _tdBud.animTiles) ? Math.max(1, Math.floor(animTiles.length / _tdBud.animTiles)) : 1;
      for (let i = (gfxTier >= 2 ? (Math.floor(tNow / 180) % _atStep) : 0); i < animTiles.length; i += _atStep) {
        const at = animTiles[i];"""
    t = patch(t, "const _atStep =", old_at, new_at, "tactics: stagger animTiles updates on Pi/Potato")

    JS.write_text(t, encoding="utf-8")

    for fp in (BP, DIR / "js" / "tick_director.js", JS):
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
    patch_boot_probe()
    patch_tactics()
    print("\nDONE! Push to GitHub, pull on Pi, open Tactics, then check LOG -> Tick Report to see exact ms breakdown per phase!")