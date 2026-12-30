#!/usr/bin/env python3
"""tools/patch_tactics_props_and_sim.py — Wires single_props.js (18 sprites x 6 biome variants + tall 2.5D trees),
puts 2x2 cars into 10x sims, adds Watch 10 Fast Live Matches, separates grenade kills, & fixes idle FPS counter."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
SIM = DIR / "js" / "sim_runner.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".props.bak")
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
        t, "js/single_props.js",
        '  <script src="js/props_webgl.js"></script>',
        '  <script src="js/props_webgl.js"></script>\n  <script src="js/single_props.js"></script>',
        "index: load single_props.js",
    )
    t = patch(
        t, 'id="btn-run-sim-live"',
        '<button id="btn-run-sim" class="act" type="button">Run 10-Battle Sim (High Speed)</button>',
        '<button id="btn-run-sim" class="act" type="button">Run 10-Battle Sim (High Speed)</button>\n              <button id="btn-run-sim-live" style="background:var(--cyan);" type="button">Watch 10 Fast Live Matches</button>',
        "index: add Watch 10 Fast Live Matches button",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_sim() -> None:
    bak(SIM)
    t = SIM.read_text(encoding="utf-8")
    t = patch(
        t, "Car Booms",
        'lines.push("| # | Biome | Size | Factions | Winner | Turns | Alive | Shots | Hits | Strays | Booms | Falls | Loots |");\n    lines.push("|---:|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|");\n    for (const b of stats.battles) {\n      lines.push(`| ${b.num} | ${b.biome} | ${b.size} | ${b.factions} | ${b.winner} | ${b.turns} | ${b.alive}/${b.total} | ${b.shots} | ${b.hits} | ${b.strays} | ${b.booms} | ${b.falls} | ${b.loots} |`);\n    }',
        'lines.push("| # | Biome | Size | Factions | Winner | Turns | Alive | Shots | Hits | Strays | Booms | Cars | Props | Falls | Loots |");\n    lines.push("|---:|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");\n    for (const b of stats.battles) {\n      lines.push(`| ${b.num} | ${b.biome} | ${b.size} | ${b.factions} | ${b.winner} | ${b.turns} | ${b.alive}/${b.total} | ${b.shots} | ${b.hits} | ${b.strays} | ${b.booms} | ${b.carBooms || 0} | ${b.propsHit || 0} | ${b.falls} | ${b.loots} |`);\n    }',
        "sim: add Cars & Props columns",
    )
    t = patch(
        t, "| Grenade | Uses | Total Dmg | Hits | Kills |",
        'lines.push("| Grenade | Uses | Total Dmg | Hits |");\n    lines.push("|---|---:|---:|---:|");\n    for (const g of Object.values(stats.grenades).sort((a, b) => b.uses - a.uses)) {\n      lines.push(`| ${g.name} | ${g.uses} | ${g.dmg} | ${g.hits} |`);\n    }',
        'lines.push("| Grenade | Uses | Total Dmg | Hits | Kills |");\n    lines.push("|---|---:|---:|---:|---:|");\n    for (const g of Object.values(stats.grenades).sort((a, b) => b.uses - a.uses)) {\n      lines.push(`| ${g.name} | ${g.uses} | ${g.dmg} | ${g.hits} | ${g.kills || 0} |`);\n    }',
        "sim: add grenade Kills column",
    )
    t = patch(
        t, "carBooms: 0",
        "totals: { strays: 0, booms: 0, falls: 0, loots: 0 },",
        "totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 },",
        "sim: totals add carBooms & propsHit",
    )
    t = patch(
        t, "Car Wrecks Blown",
        "lines.push(`- Total Stray Hits: ${stats.totals.strays}  |  Barrel Chains: ${stats.totals.booms}  |  Cliff Falls: ${stats.totals.falls}  |  Corpse/Dogtag Loots: ${stats.totals.loots}`);",
        "lines.push(`- Total Stray Hits: ${stats.totals.strays}  |  Barrel Chains: ${stats.totals.booms}  |  Car Wrecks Blown: ${stats.totals.carBooms || 0}  |  Props Smashed: ${stats.totals.propsHit || 0}  |  Cliff Falls: ${stats.totals.falls}  |  Corpse/Dogtag Loots: ${stats.totals.loots}`);",
        "sim: notes add car & prop stats",
    )
    SIM.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Handle for RPTSingleProps + live10x state
    t = patch(
        t, "const SP = window.RPTSingleProps;",
        "const WB = window.RPTWarbands;",
        "const WB = window.RPTWarbands;\n  const SP = window.RPTSingleProps;",
        "js: SP handle",
    )
    t = patch(
        t, "let liveSim = null;",
        "let lastSimMd = \"\";",
        "let lastSimMd = \"\";\n  let liveSim = null;",
        "js: liveSim state",
    )

    # 2. SPAWN 2x2 CARS IN SIM TOO (physical footprint!) + assign real single-tile sprite keys & 6 variants + tall 2.5D trees
    t = patch(
        t, "kind: 10",
        'mapProps = (!simActive && P) ? P.placePropsOnMap(sizeIdx === 0 ? 1 : sizeIdx === 1 ? 2 : 4, cols, rows, tAt, "broken_car_1") : [];',
        '''mapProps = P ? P.placePropsOnMap(sizeIdx === 0 ? 1 : sizeIdx === 1 ? 2 : 4, cols, rows, tAt, "broken_car_1") : [];
    // Assign real full-color single_tile sprites + 6 biome-themed variants + tall 2.5D card trees
    if (SP) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tt = tAt(c, r);
        tt.spVar = (Math.random() * 6) | 0;
        if (tt.kind === 2) { tt.spKey = SP.pickForRole(biomeId, "cover"); tt.coverHp = SP.PROPS[tt.spKey].hp; }
        else if (tt.kind === 3) { tt.spKey = SP.pickForRole(biomeId, "explosive"); tt.coverHp = SP.PROPS[tt.spKey].hp; }
        else if (tt.kind === 6) { tt.spKey = SP.pickForRole(biomeId, "loot"); }
        else if (tt.kind === 0 && !tt.wall && Math.random() < 0.045) {
          const inCorner = (c < 7 || c > cols - 8) && (r < 7 || r > rows - 8);
          if (!inCorner) {
            if (Math.random() < 0.48) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, "tree"); tt.coverHp = SP.PROPS[tt.spKey].hp; }
            else { tt.spKey = SP.pickForRole(biomeId, "foliage"); }
          }
        }
      }
    }''',
        "js: spawn cars in sims + assign 18 single-tile props & tall trees",
    )

    # 3. Skip ugly flat rectangles inside drawTileTo when SP draws the real sprite
    t = patch(
        t, "if (!SP || !t.spKey)",
        'if (t.kind === 2) { tc.fillStyle = "#8a683a"; tc.fillRect(ox - 8, oy - 9, 16, 12); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 8, oy - 9, 16, 12); }\n    else if (t.kind === 3) { tc.fillStyle = "#d82d22"; tc.fillRect(ox - 6, oy - 11, 12, 14); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 6, oy - 11, 12, 14); tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 4, oy - 7, 8, 3); }\n    else if (t.kind === 6) { tc.fillStyle = "#c5b66e"; tc.fillRect(ox - 7, oy - 7, 14, 10); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 7, oy - 7, 14, 10); }',
        'if (!SP || !t.spKey) {\n      if (t.kind === 2) { tc.fillStyle = "#8a683a"; tc.fillRect(ox - 8, oy - 9, 16, 12); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 8, oy - 9, 16, 12); }\n      else if (t.kind === 3) { tc.fillStyle = "#d82d22"; tc.fillRect(ox - 6, oy - 11, 12, 14); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 6, oy - 11, 12, 14); tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 4, oy - 7, 8, 3); }\n      else if (t.kind === 6) { tc.fillStyle = "#c5b66e"; tc.fillRect(ox - 7, oy - 7, 14, 10); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 7, oy - 7, 14, 10); }\n    }',
        "js: replace flat rectangles with real sprites",
    )

    # 4. Block & cover & damage for kind 10 (tall 2.5D tree trunk) + track carBooms / propsHit
    t = patch(
        t, "nt.kind === 10",
        "if (nt.wall || nt.kind === 2 || nt.kind === 3 || nt.kind === 9 || (occ && (occ.hp > 0 || occ.downed > 0))) continue;",
        "if (nt.wall || nt.kind === 2 || nt.kind === 3 || nt.kind === 9 || nt.kind === 10 || (occ && (occ.hp > 0 || occ.downed > 0))) continue;",
        "js: reach blocks tree trunk kind 10",
    )
    t = patch(
        t, "at.kind === 10",
        "return (at.wall || at.kind === 2 || at.kind === 9 || at.z >= tt.z + 1) ? 3 : 0;",
        "return (at.wall || at.kind === 2 || at.kind === 9 || at.kind === 10 || at.z >= tt.z + 1) ? 3 : 0;",
        "js: cover includes tree trunk kind 10",
    )
    t = patch(
        t, "pr.explodesAtZero) detonateBarrel",
        "if (pr.explodesAtZero) detonateBarrel(c, r, 1);",
        "if (simActive) { simActive.row.carBooms = (simActive.row.carBooms || 0) + 1; simActive.stats.totals.carBooms = (simActive.stats.totals.carBooms || 0) + 1; }\n        if (pr.explodesAtZero) detonateBarrel(c, r, 1);",
        "js: record carBooms in sim",
    )
    t = patch(
        t, "t.kind !== 10",
        "if (t.kind !== 2 && t.kind !== 3) return false;",
        "if (t.kind !== 2 && t.kind !== 3 && t.kind !== 10) return false;\n    if (simActive) { simActive.row.propsHit = (simActive.row.propsHit || 0) + 1; simActive.stats.totals.propsHit = (simActive.stats.totals.propsHit || 0) + 1; }",
        "js: damage tree trunks & record propsHit",
    )
    t = patch(
        t, "t.kind === 10) { doAttack",
        'if ((u && u.side !== activeSide && (u.hp > 0 || u.downed > 0)) || t.kind === 2 || t.kind === 3 || t.kind === 9) { doAttack(sel, col, row, mode === "net"); return; }',
        'if ((u && u.side !== activeSide && (u.hp > 0 || u.downed > 0)) || t.kind === 2 || t.kind === 3 || t.kind === 9 || t.kind === 10) { doAttack(sel, col, row, mode === "net"); return; }',
        "js: allow shooting tree trunks",
    )

    # 5. Clean rubble sprite on shattered props
    t = patch(
        t, 't.spKey = SP ? SP.pickForRole(biomeId, "rubble")',
        'const wasB = t.kind === 3; t.kind = 8; t.coverHp = 0; t.scorch = true; t.ov = ""; rebakePatch(c, r);',
        'const wasB = t.kind === 3; t.kind = 8; t.coverHp = 0; t.scorch = true; t.ov = ""; t.spKey = SP ? SP.pickForRole(biomeId, "rubble") : ""; rebakePatch(c, r);',
        "js: turn shattered props into pottery shards rubble",
    )

    # 6. Draw 1-tile tinted props + tall 2.5D card trees right in merged painter-order Y-sort pass!
    t = patch(
        t, 'kind: "sprop"',
        'const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: u.drawY, u }));',
        '''const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: u.drawY, u }));
    if (SP && !simActive) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tt = tAt(c, r);
        if (!tt.spKey) continue;
        const p = hexCenterWorld(c, r, tt.z);
        drawItems.push({ kind: "sprop", sortY: tt.kind === 8 || tt.spKey === "grasses" ? p.cy - 20 : p.cy - 1, tt, p });
      }
    }''',
        "js: enqueue 1-tile props & tall 2.5D trees into painter sort",
    )
    t = patch(
        t, "SP.getVariantStamp(",
        'if (di.kind === "unit") { if (drawUnit(di.u, tNow)) anyMv = true; }\n      else {',
        '''if (di.kind === "unit") { if (drawUnit(di.u, tNow)) anyMv = true; }
      else if (di.kind === "sprop") {
        const def = SP.PROPS[di.tt.spKey], st = SP.getVariantStamp(di.tt.spKey, biomeId, di.tt.spVar);
        if (def && st) {
          const dw = DRAW_W * def.scale, dh = dw * (st.height / Math.max(1, st.width));
          // Tall 2.5D card trees anchor trunk dead-center on tile bottom; canopy rises tall above units!
          const anchorY = def.tallCard ? (di.p.cy + 8 - dh) : (di.p.cy - dh * 0.65 + (def.yOff || 0));
          ctx.drawImage(st, di.p.cx - dw * 0.5, anchorY, dw, dh);
        }
      }
      else {''',
        "js: render 1-tile tinted props & tall 2.5D trees",
    )

    # 7. Separate grenade kills into Section 5 Grenades instead of polluting Section 4 Weapons!
    t = patch(
        t, "const isNade =",
        'simRecWeapon(wepName, "kills", 1);',
        'const isNade = COLOR_NADES.some((cn) => cn.name === wepName);\n        if (isNade) simRecGrenade(wepName, "kills", 1); else simRecWeapon(wepName, "kills", 1);',
        "js: keep grenade kills out of Weapon table",
    )
    t = patch(
        t, "kills: 0, dmg: 0, hits: 0",
        "const g = simActive.stats.grenades[name] || (simActive.stats.grenades[name] = { name, uses: 0, dmg: 0, hits: 0 });",
        "const g = simActive.stats.grenades[name] || (simActive.stats.grenades[name] = { name, uses: 0, dmg: 0, hits: 0, kills: 0 });",
        "js: init grenade kills counter",
    )
    t = patch(
        t, "carBooms: 0, propsHit: 0",
        "row: { num, biome: \"\", size: \"\", factions: \"\", winner: \"Draw\", turns: 0, alive: 0, total: 0, shots: 0, hits: 0, strays: 0, booms: 0, falls: 0, loots: 0 }",
        "row: { num, biome: \"\", size: \"\", factions: \"\", winner: \"Draw\", turns: 0, alive: 0, total: 0, shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 }",
        "js: sim row add carBooms & propsHit",
    )

    # 8. Fix FPS idle counter falsely tripping "FPS 26 PI" on desktop when camera is still
    t = patch(
        t, "updateFps(tNow); // true rAF rate",
        "function draw(tNow) {\n    requestAnimationFrame(draw); updateFps(tNow);\n    const minInt = (gfxTier >= 2 || manualLow) ? 42 : gfxTier === 1 ? 28 : 0;",
        "function draw(tNow) {\n    requestAnimationFrame(draw); updateFps(tNow); // true rAF rate\n    const minInt = (gfxTier >= 2 || manualLow) ? 42 : gfxTier === 1 ? 28 : 0;",
        "js: fps tick comment anchor",
    )
    t = patch(
        t, "fpsAvg < 20",
        "if (fpsAvg < 28) { lowStreak++; highStreak = 0; if (lowStreak >= 2 && gfxTier < 2) { gfxTier++; lowStreak = 0; resizeCanvas(); } }",
        "if (fpsAvg < 20) { lowStreak++; highStreak = 0; if (lowStreak >= 4 && gfxTier < 2) { gfxTier++; lowStreak = 0; resizeCanvas(); } }",
        "js: stop false PI throttle on desktop PCs",
    )

    # 9. Preload single_props + add "Watch 10 Fast Live Matches" runner
    live_sim_tail = '''
  // Load all 18 full-color single_tile props + tall 2.5D card trees
  if (SP) SP.loadAll(() => { markDirty(); });

  // Fast visual 10-match live runner (watches real turns play out at high speed, then opens Markdown report!)
  document.getElementById("btn-run-sim-live")?.addEventListener("click", () => {
    const stats = {
      battles: [], factions: {}, weapons: {}, grenades: {}, mvps: [], elapsedMs: 0,
      kinds: { sentient: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 }, feral: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 } },
      totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 },
    };
    const t0 = performance.now();
    let battleNum = 0;
    function nextLive() {
      battleNum++;
      if (battleNum > 10) {
        stats.elapsedMs = Math.round(performance.now() - t0);
        liveSim = null;
        lastSimMd = S.buildMarkdown(stats);
        document.getElementById("sim-md").value = lastSimMd;
        document.getElementById("sim-copy").disabled = false;
        document.getElementById("sim-download").disabled = false;
        document.getElementById("sim-progress-fill").style.width = "100%";
        document.getElementById("sim-status").textContent = "Live 10x complete! Copy Markdown or click Download .md.";
        document.getElementById("sim-ov").classList.remove("hidden");
        return;
      }
      const b = pick(Object.keys(BIOMES)), sz = Math.random() < 0.65 ? 0 : 1, nf = 2 + ((Math.random() * 2) | 0);
      startMatch("screen", b, sz, nf, null, null);
      clearTimers();
      liveSim = { stats, battleNum, row: { num: battleNum, biome: BIOMES[b].name, size: `${cols}x${rows}`, factions: Array.from(new Set(units.map((u) => u.facName.split(" ")[0]))).join(" vs "), winner: "Draw", turns: 0, alive: 0, total: units.length, shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 } };
      pushFeed(`LIVE 10x [${battleNum}/10]: ${liveSim.row.factions} — ${BIOMES[b].name}`, "#21cbc2");
      function stepFast() {
        if (!liveSim || liveSim.battleNum !== battleNum) return;
        if (gameOver || turn > 40) {
          const alive = units.filter((u) => u.hp > 0);
          liveSim.row.turns = turn; liveSim.row.alive = alive.length; liveSim.row.winner = alive.length ? alive[0].facName : "Draw";
          stats.battles.push(liveSim.row);
          const fNames = Array.from(new Set(units.map((u) => u.facName)));
          for (const fn of fNames) { const f = stats.factions[fn] || (stats.factions[fn] = { name: fn, matches: 0, wins: 0, turnsSum: 0, kills: 0, downs: 0, deaths: 0 }); f.matches++; f.turnsSum += turn; if (fn === liveSim.row.winner) f.wins++; }
          for (const u of units) { const k = stats.kinds[u.isFeral ? "feral" : "sentient"]; k.units++; if (u.hp > 0) k.survived++; k.kills += u.kills || 0; k.barks += u._simBarks || 0; k.dashes += u._simDashes || 0; k.dmg += u._simDmg || 0; stats.mvps.push({ name: u.name, species: u.species, fac: u.facName, battle: battleNum, kills: u.kills || 0, dmg: u._simDmg || 0, revives: u._simRevives || 0, loots: u._simLoots || 0, alive: u.hp > 0 }); }
          setTimeout(nextLive, 350);
          return;
        }
        const actors = units.filter((u) => u.side === activeSide && u.hp > 0);
        actors.forEach((u) => { if (!gameOver) executeAiUnit(u, d6()); });
        endTurn(false);
        clearTimers();
        markDirty();
        setTimeout(stepFast, 55);
      }
      setTimeout(stepFast, 80);
    }
    nextLive();
  });
'''
    t = patch(t, 'if (SP) SP.loadAll', '  if (P) P.preloadPropAssets(() => { markDirty(); });', '  if (P) P.preloadPropAssets(() => { markDirty(); });\n' + live_sim_tail, "js: preload single_props & Watch 10 Fast Live Matches")

    # 10. Also fix spawnSquad weapon check if sim_runner runs headless
    t = patch(
        t, "if (simActive && liveSim)",
        "const isNade =",
        "const _lRow = simActive ? simActive.row : liveSim?.row;\n        const isNade =",
        "js: liveSim row hook",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_sim()
    patch_js()
    print("\nDONE! Run launch_site.py (or Ctrl+Shift+R) and check those tall 2.5D trees, tinted 1-tile props, and 2x2 cars in the 10x sim!")