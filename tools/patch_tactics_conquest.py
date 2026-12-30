#!/usr/bin/env python3
"""tools/patch_tactics_conquest.py — Idempotent injector wiring Tasks 4, 5 & 6 into index.html + tactics.js."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"


def backup_once(fp: Path) -> None:
    bak = fp.with_suffix(fp.suffix + ".conquest.bak")
    if not bak.exists():
        shutil.copy2(fp, bak)
        print(f"[bak] {bak.relative_to(ROOT)}")


def patch_once(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label} (already applied)")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_index() -> None:
    backup_once(IDX)
    txt = IDX.read_text(encoding="utf-8")

    # 1. Load new modules right before tactics.js
    txt = patch_once(
        txt, "js/props_webgl.js",
        '  <script src="js/sim_runner.js"></script>\n  <script src="tactics.js"></script>',
        '  <script src="js/sim_runner.js"></script>\n  <script src="js/props_webgl.js"></script>\n  <script src="js/settlements.js"></script>\n  <script src="js/warbands.js"></script>\n  <script src="tactics.js"></script>',
        "index: script tags",
    )

    # 2. World Crawl top bar pills (Inside/Outside + Joined Faction)
    txt = patch_once(
        txt, 'id="wc-inside-pill"',
        '<span id="wc-biome" class="wc-stat" style="color:var(--cyan);">Shaft</span>',
        '<span id="wc-biome" class="wc-stat" style="color:var(--cyan);">Shaft</span>\n        <span id="wc-inside-pill" class="wc-stat">OUTSIDE</span>\n        <span id="wc-fac-pill" class="wc-stat" style="color:var(--ochre);">Independent</span>',
        "index: wc status pills",
    )

    # 3. Settlement / Walls / World JSON Save-Load buttons in wc-side
    txt = patch_once(
        txt, 'id="wc-btn-hub"',
        '<button id="wc-btn-shop" type="button">Trade Gear &amp; Scrap</button>',
        '<button id="wc-btn-shop" type="button">Trade Gear &amp; Scrap</button>\n              <button id="wc-btn-hub" type="button" style="background:var(--ochre);">Fief / Garrison / Siege</button>\n              <button id="wc-btn-walls" type="button">Step Inside Walls</button>',
        "index: hub & walls buttons",
    )
    txt = patch_once(
        txt, 'id="wc-btn-export"',
        '<button id="wc-btn-save" type="button" style="background:var(--ochre);">Save Crawl</button>',
        '<button id="wc-btn-export" type="button">Export World .json</button>\n        <button id="wc-btn-import" type="button">Import .json</button>\n        <input id="wc-import-file" type="file" accept=".json" hidden />\n        <button id="wc-btn-save" type="button" style="background:var(--ochre);">Save Crawl</button>',
        "index: world json save/import",
    )

    # 4. Hub modal + True Permadeath Game Over modal
    modals = """
  <!-- SETTLEMENT / GARRISON / FACTION / SIEGE MODAL -->
  <div id="hub-ov" class="ov hidden" style="z-index:62;">
    <div class="ov-card" style="width:min(880px,100%);">
      <div class="ov-head">
        <h1 id="hub-title">Settlement</h1>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="hub-owner" style="font-size:10px;color:var(--ochre);">Owner</span>
          <button id="hub-join-fac" type="button" style="background:var(--cyan);">Join Faction</button>
          <button id="hub-close" type="button">Close</button>
        </div>
      </div>
      <div class="ov-body">
        <div id="hub-siege-box" class="box" style="display:none;border-color:var(--vermilion);margin-bottom:10px;"></div>
        <div class="two-col">
          <div class="box">
            <div class="box-head"><span>INVESTMENT (1 TYPE, TIERS 1-3)</span><button id="hub-collect" class="act" type="button">Collect Profits</button></div>
            <div id="hub-invest-list" class="shop-list"></div>
          </div>
          <div class="box">
            <div class="box-head"><span>GARRISON / WARDENS (HEALS &amp; DEFENDS)</span></div>
            <div style="font-size:9px;color:#ccc;margin-bottom:6px;">Stationed units heal +6 HP/day and fight sieges. Pull out free anytime.</div>
            <div id="hub-gar-list" class="shop-list" style="max-height:130px;margin-bottom:8px;"></div>
            <div class="box-head"><span>STATION FROM PARTY</span></div>
            <div id="hub-party-list" class="shop-list" style="max-height:130px;"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- TRUE PERMADEATH GAME OVER -->
  <div id="gameover-ov" class="ov hidden" style="z-index:90;">
    <div class="ov-card" style="width:min(480px,100%);border-color:var(--vermilion);">
      <div class="ov-head"><h1 style="color:var(--vermilion);">SQUAD WIPED</h1></div>
      <div class="ov-body">
        <p id="go-msg" style="font-size:11px;line-height:1.55;margin-bottom:16px;">Every fighter fell in the waste. No miracle respawn.</p>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
          <button id="go-load" type="button" style="background:var(--cyan);">Load Last Save</button>
          <button id="go-new" class="warn" type="button">Start Fresh Crawl</button>
        </div>
      </div>
    </div>
  </div>
"""
    txt = patch_once(txt, 'id="hub-ov"', '  <script src="js/names.js"></script>', modals + '\n  <script src="js/names.js"></script>', "index: hub & gameover modals")
    IDX.write_text(txt, encoding="utf-8")


def patch_js() -> None:
    backup_once(JS)
    txt = JS.read_text(encoding="utf-8")

    # 1. Module handles + state vars
    txt = patch_once(
        txt, "const P = window.RPTProps;",
        "const S = window.RPTSim;",
        "const S = window.RPTSim;\n  const P = window.RPTProps;\n  const ST = window.RPTSettlements;\n  const WB = window.RPTWarbands;",
        "js: module handles",
    )
    txt = patch_once(
        txt, "let mapProps = [];",
        "let reachCache = null;",
        "let reachCache = null;\n  let mapProps = [], activeGauntlet = null;\n  let combatLoop = W.createLoopTracker(8), worldLoop = W.createLoopTracker(10);",
        "js: conquest & prop state",
    )

    # 2. Spawn 2x2 broken cars inside buildMap
    txt = patch_once(
        txt, "P.placePropsOnMap",
        "invalidateReach();\n    if (!simActive) { terrainCv.width",
        'mapProps = (!simActive && P) ? P.placePropsOnMap(sizeIdx === 0 ? 1 : sizeIdx === 1 ? 2 : 4, cols, rows, tAt, "broken_car_1") : [];\n    invalidateReach();\n    if (!simActive) { terrainCv.width',
        "js: spawn 2x2 broken cars",
    )

    # 3. Block kind 9 (multi-hex prop) in reach, cover, knockback & clickHex
    txt = patch_once(
        txt, "nt.kind === 9",
        "if (nt.wall || nt.kind === 2 || nt.kind === 3 || (occ && (occ.hp > 0 || occ.downed > 0))) continue;",
        "if (nt.wall || nt.kind === 2 || nt.kind === 3 || nt.kind === 9 || (occ && (occ.hp > 0 || occ.downed > 0))) continue;",
        "js: reach blocks kind 9",
    )
    txt = patch_once(
        txt, "at.kind === 9",
        "return (at.wall || at.kind === 2 || at.z >= tt.z + 1) ? 3 : 0;",
        "return (at.wall || at.kind === 2 || at.kind === 9 || at.z >= tt.z + 1) ? 3 : 0;",
        "js: cover includes kind 9",
    )
    txt = patch_once(
        txt, "t.kind === 9) { doAttack",
        "if ((u && u.side !== activeSide && (u.hp > 0 || u.downed > 0)) || t.kind === 2 || t.kind === 3) { doAttack(sel, col, row, mode === \"net\"); return; }",
        "if ((u && u.side !== activeSide && (u.hp > 0 || u.downed > 0)) || t.kind === 2 || t.kind === 3 || t.kind === 9) { doAttack(sel, col, row, mode === \"net\"); return; }",
        "js: clickHex attacks kind 9",
    )

    # 4. Damage multi-hex car prop across all 4 cells
    txt = patch_once(
        txt, "t.propUid",
        "function damageTileProp(c, r, dmg) {\n    const t = tAt(c, r); if (!t || (t.kind !== 2 && t.kind !== 3)) return false;",
        """function damageTileProp(c, r, dmg) {
    const t = tAt(c, r); if (!t) return false;
    if (t.kind === 9 && t.propUid) {
      const pr = mapProps.find((x) => x.uid === t.propUid && !x.destroyed); if (!pr) return false;
      pr.hp -= dmg; addSparks(hexCenterWorld(c, r, t.z).cx, hexCenterWorld(c, r, t.z).cy, "#c5b66e", 8);
      if (pr.hp <= 0) {
        pr.destroyed = true;
        pr.cells.forEach((cl) => { const ct = tAt(cl.col, cl.row); ct.kind = 8; ct.propUid = null; ct.scorch = true; rebakePatch(cl.col, cl.row); });
        invalidateReach(); addFloat(c, r, `${pr.name.toUpperCase()} BOOM!`, "#d9ff3b");
        if (pr.explodesAtZero) detonateBarrel(c, r, 1);
      } else addFloat(c, r, `WRECK -${dmg}`, "#c5b66e");
      markDirty(); return true;
    }
    if (t.kind !== 2 && t.kind !== 3) return false;""",
        "js: damage multi-hex props",
    )

    # 5. Painter-order draw of 2x2 broken car PBR props merged with units
    txt = patch_once(
        txt, 'kind: "prop"',
        "const showU = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).sort((a, b) => a.drawY - b.drawY);\n    let anyMv = false; for (const u of showU) if (drawUnit(u, tNow)) anyMv = true; if (anyMv) needsDraw = true;",
        """const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: u.drawY, u }));
    if (P && !simActive) {
      for (const pr of mapProps) {
        if (pr.destroyed) continue;
        const pts = pr.cells.map((cl) => hexCenterWorld(cl.col, cl.row, tAt(cl.col, cl.row).z));
        const maxY = Math.max(...pts.map((p) => p.cy));
        drawItems.push({ kind: "prop", sortY: maxY - 2, pr, pts });
      }
    }
    drawItems.sort((a, b) => a.sortY - b.sortY);
    let anyMv = false;
    for (const di of drawItems) {
      if (di.kind === "unit") { if (drawUnit(di.u, tNow)) anyMv = true; }
      else {
        const st = P.getPropStamp(di.pr, [0.55, 0.65, 0.75]);
        const cx = di.pts.reduce((a, p) => a + p.cx, 0) / di.pts.length;
        const cy = di.pts.reduce((a, p) => a + p.cy, 0) / di.pts.length;
        if (st) {
          const def = P.PROP_DEFS[di.pr.defId], dw = DRAW_W * 2.05 * (def?.drawScale || 1), dh = dw * (st.height / Math.max(1, st.width));
          ctx.drawImage(st, cx - dw * 0.5, cy - dh * 0.58 + (def?.yOffset || 0), dw, dh);
        } else { ctx.fillStyle = "#5a2a24"; ctx.fillRect(cx - 28, cy - 18, 56, 36); }
      }
    }
    if (anyMv) needsDraw = true;""",
        "js: painter-sorted 2x2 car PBR render",
    )

    # 6. Violent heal check + Combat loop-breaker in executeAiUnit
    txt = patch_once(
        txt, "W.shouldUnitHealNow",
        "if (!impulsive && u.hp <= 12 && u.canItem && u.items.some((x, i) => x && x.role === \"heal\" && u.itemUses[i] > 0)) doItemOrRevive(u, u.col, u.row, false);",
        "const gIdHeal = (u.side === 0 && crawl?.goal?.id) || \"\";\n    if (!impulsive && W.shouldUnitHealNow(u, gIdHeal) && u.canItem && u.items.some((x, i) => x && x.role === \"heal\" && u.itemUses[i] > 0)) doItemOrRevive(u, u.col, u.row, false);",
        "js: Violent self-preservation heal",
    )
    txt = patch_once(
        txt, "hpPct: u.hp / Math.max",
        "impulsive, smart, personality: u.personality, goalId: gId,",
        "impulsive, smart, personality: u.personality, goalId: gId, hpPct: u.hp / Math.max(1, u.maxHp), repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),",
        "js: combat loop breaker score",
    )
    txt = patch_once(
        txt, "W.recordChoice(combatLoop",
        "if (bc !== u.col || br !== u.row) doMove(u, bc, br, false);",
        "if (bc !== u.col || br !== u.row) { W.recordChoice(combatLoop, `${u.id}:${bc},${br}`); doMove(u, bc, br, false); }",
        "js: combat loop breaker record",
    )

    # 7. Task 4 True Permadeath Game Over + Task 6 Gauntlet carry-over in finishCrawlBattle
    old_finish = '    if (!nextP.length) { const fb = crawl.party[0]; fb.hp = 12; nextP.push(fb); crawl.creds = Math.max(0, crawl.creds - 20); crawl.pos = { col: 2, row: 5 }; }\n    crawl.party = nextP;\n    if (won && pendingEncounter) { wcTile(pendingEncounter.col, pendingEncounter.row).cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1; document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`; }\n    pendingEncounter = null; saveCrawl(); openWorldMap();'
    new_finish = '''    if (!nextP.length || (!won && activeGauntlet)) {
      crawl.party = []; saveCrawl(); triggerGameOver(activeGauntlet ? "Your squad was broken inside a warband gauntlet." : "Every fighter died in combat. No mercy respawn.");
      return;
    }
    // Preserve spent ammo/items/nades across no-rest Warband Gauntlet waves!
    if (activeGauntlet && won) {
      if (activeGauntlet.waveIdx + 1 < activeGauntlet.wb.squads.length) {
        activeGauntlet.waveIdx++;
        const wave = activeGauntlet.wb.squads[activeGauntlet.waveIdx];
        crawl.party = nextP;
        pushFeed(`Gauntlet Wave ${activeGauntlet.waveIdx + 1}/${activeGauntlet.wb.squads.length}: ${wave.label} (NO REST!)`, "#d82d22");
        startGauntletWave(activeGauntlet.wb, activeGauntlet.waveIdx, activeGauntlet.biome, activeGauntlet.inside);
        return;
      } else {
        activeGauntlet.wb.defeated = true;
        const st = crawl.settlements?.[`${activeGauntlet.wb.col},${activeGauntlet.wb.row}`];
        if (st && st.siege?.wbId === activeGauntlet.wb.id) st.siege = null;
        crawl.creds += 95;
        document.getElementById("wc-msg").textContent = `Defeated ${activeGauntlet.wb.leaderName}'s warband! (+95 V bounty)`;
        activeGauntlet = null;
      }
    }
    crawl.party = nextP;
    if (won && pendingEncounter) { wcTile(pendingEncounter.col, pendingEncounter.row).cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1; document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`; }
    pendingEncounter = null; saveCrawl(); openWorldMap();'''
    txt = patch_once(txt, "triggerGameOver(", old_finish, new_finish, "js: true permadeath wipe & gauntlet finish")

    # 8. Starvation kills (NO 2 HP floor!) + daily conquest/siege/warband tick in travelWcTo
    old_travel = '''    if (crawl.fuel > 0) crawl.fuel--;
    else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(4, p.hp - 2); }); document.getElementById("wc-msg").textContent = "Out of fuel! Hiking on rations (-2 HP)."; }
    else { crawl.party.forEach((p) => { p.hp = Math.max(2, p.hp - 4); }); document.getElementById("wc-msg").textContent = "Out of fuel and food! Party hurting."; }'''
    new_travel = '''    const prevDay = crawl.day;
    crawl.insideSettlement = false;
    if (crawl.fuel > 0) crawl.fuel--;
    else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(1, p.hp - 2); }); document.getElementById("wc-msg").textContent = "Out of fuel! Hiking on rations (-2 HP)."; }
    else {
      // Starvation kills outright (NO 2 HP safety floor!)
      const deadNames = [];
      crawl.party = crawl.party.filter((p) => { p.hp -= 5; if (p.hp <= 0) { deadNames.push(p.name); return false; } return true; });
      if (deadNames.length) pushFeed(`Starved to death: ${deadNames.join(", ")}`, "#d82d22");
      if (!crawl.party.length) { saveCrawl(); triggerGameOver("Your entire squad starved to death in the wasteland."); return; }
      document.getElementById("wc-msg").textContent = `STARVING! -5 HP${deadNames.length ? ` (${deadNames.length} died)` : ""}`;
    }
    if (crawl.day > prevDay) tickConquestDay();'''
    txt = patch_once(txt, "Starved to death:", old_travel, new_travel, "js: lethal starvation & daily conquest tick")

    # 9. Init settlements/warbands on newCrawl & preload PBR prop assets + wire extra conquest UI helpers
    txt = patch_once(
        txt, "ST.initSettlements(crawl",
        'crawl = { facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8, fuel: 12, food: 12, creds: 65, battlesFought: 0, pos: { col: 2, row: 5 }, tiles: wTiles, party, stash: [pickBudgetItem(["heal", "vice"], 35), cloneObj(pick(COLOR_NADES))] };',
        'crawl = { facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8, fuel: 12, food: 12, creds: 65, battlesFought: 0, insideSettlement: true, joinedFaction: null, pos: { col: 2, row: 5 }, tiles: wTiles, party, stash: [pickBudgetItem(["heal", "vice"], 35), cloneObj(pick(COLOR_NADES))] };\n    if (ST) ST.initSettlements(crawl, FACTIONS);\n    if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);',
        "js: init settlements & warbands",
    )

    # 10. Add Conquest, Hub, Siege, Game Over & Auto-Runner actions right before })();
    conquest_tail = '''
  // ---------- CONQUEST, GARRISON, SIEGES, GAME OVER & WORLD JSON ----------
  function triggerGameOver(msg) {
    autoCrawl = false; clearTimers(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    closeAllOverlays();
    document.getElementById("go-msg").textContent = msg;
    document.getElementById("gameover-ov").classList.remove("hidden");
  }
  function tickConquestDay() {
    if (!crawl) return;
    const logs = [];
    if (ST) logs.push(...ST.processDailyPayouts(crawl, pickBudgetItem));
    if (WB) logs.push(...WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn));
    if (ST) logs.push(...ST.tickSieges(crawl));
    if (logs.length) document.getElementById("wc-msg").textContent = logs[0];
    logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));
  }
  function startGauntletWave(wb, waveIdx, bio, inside) {
    const wave = wb.squads[waveIdx];
    activeGauntlet = { wb, waveIdx, biome: bio, inside };
    pendingEncounter = null;
    closeAllOverlays();
    startMatch("crawl", bio, inside ? 0 : 1, 2, crawl.party, null);
    // Replace side 1 with exact warband wave members (no rest between waves!)
    const fObj = { id: wb.facId, name: wb.facName, col: wb.facCol };
    units = units.filter((u) => u.side === 0).concat(spawnSquad(1, fObj, wave.members));
    selId = units[0]?.id || null;
    pushFeed(`Gauntlet ${waveIdx + 1}/${wb.squads.length}: ${wave.label}${inside ? " (INSIDE WALLS)" : " (OUTSIDE)"}`, "#d82d22");
    refreshUI(); markDirty();
    if (isSpectating()) queueNextAiUnit(0);
  }
  function openHubModal() {
    if (!crawl || !ST) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row);
    const st = crawl.settlements?.[`${cur.col},${cur.row}`];
    if (!st) { document.getElementById("wc-msg").textContent = "Step onto a Highrise, Outpost, or Dock first."; return; }
    document.getElementById("hub-title").textContent = `${st.name} (${st.nodeType})`;
    document.getElementById("hub-owner").textContent = `Held by ${st.ownerFacName}${crawl.joinedFaction === st.ownerFacId ? " (ALLY - 0% TAX)" : " (30% TAX)"}`;
    const jfBtn = document.getElementById("hub-join-fac");
    jfBtn.disabled = crawl.joinedFaction === st.ownerFacId;
    jfBtn.textContent = crawl.joinedFaction === st.ownerFacId ? "Allied" : `Join ${st.ownerFacName}`;
    jfBtn.onclick = () => {
      crawl.joinedFaction = st.ownerFacId;
      const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
      const wb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
      pushFeed(`Joined ${st.ownerFacName}! Rival ${wb.leaderName}'s warband marched onto the map!`, "#d82d22");
      saveCrawl(); refreshWorldUI(); openHubModal();
    };
    const sgBox = document.getElementById("hub-siege-box");
    if (st.siege) {
      sgBox.style.display = "block";
      sgBox.innerHTML = `<strong style="color:var(--vermilion);">UNDER SIEGE by ${esc(st.siege.attackerName)} (${esc(st.siege.facName)}) — ${st.siege.daysLeft}d left</strong> <button id="hub-break-siege" class="warn" type="button" style="margin-left:8px;">Fight ${crawl.insideSettlement ? "Inside Walls" : "Outside Walls"}</button>`;
      document.getElementById("hub-break-siege").onclick = () => {
        const wb = (crawl.warbands || []).find((w) => w.id === st.siege.wbId);
        if (wb) startGauntletWave(wb, 0, cur.biome, !!crawl.insideSettlement);
      };
    } else sgBox.style.display = "none";

    document.getElementById("hub-collect").onclick = () => { const r = ST.collectAtSettlement(crawl, cur); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); openHubModal(); };
    document.getElementById("hub-invest-list").innerHTML = ST.allowedTypesFor(st.nodeType).map((def) => {
      const owned = st.improvement?.id === def.id, locked = st.improvement && !owned;
      const nextT = owned ? st.improvement.tier + 1 : 1, tDef = nextT <= 3 ? def.tiers[nextT - 1] : null;
      return `<div class="shop-row"><div style="flex:1;"><strong>${esc(def.name)}${owned ? ` (T${st.improvement.tier})` : ""}</strong><div style="font-size:9px;color:#bbb;">${esc(def.desc)}</div></div><button class="act" data-inv="${def.id}" ${locked || !tDef || crawl.creds < tDef.cost ? "disabled" : ""} type="button">${tDef ? `T${nextT} (${tDef.cost}V)` : "MAX"}</button></div>`;
    }).join("");
    document.querySelectorAll("[data-inv]").forEach((b) => { b.onclick = () => { const r = ST.investOrUpgrade(crawl, cur, b.dataset.inv); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); openHubModal(); }; });

    document.getElementById("hub-gar-list").innerHTML = st.garrison.map((g, i) => `<div class="shop-row"><div style="flex:1;"><strong>${esc(g.name)}</strong> (${g.hp}/${g.maxHp} HP)</div><button data-pull="${i}" ${crawl.party.length >= 6 ? "disabled" : ""} type="button">Pull Out</button></div>`).join("") || '<div style="color:#888;font-size:9px;">No wardens stationed.</div>';
    document.querySelectorAll("[data-pull]").forEach((b) => { b.onclick = () => { const r = ST.withdrawUnit(crawl, cur, Number(b.dataset.pull)); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); openHubModal(); }; });

    document.getElementById("hub-party-list").innerHTML = crawl.party.map((p, i) => `<div class="shop-row"><div style="flex:1;"><strong>${esc(p.name)}</strong> (${p.hp}/${p.maxHp} HP)</div><button data-park="${i}" ${crawl.party.length <= 1 || st.garrison.length >= 4 ? "disabled" : ""} type="button">Station</button></div>`).join("");
    document.querySelectorAll("[data-park]").forEach((b) => { b.onclick = () => { const r = ST.stationUnit(crawl, cur, Number(b.dataset.park)); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); openHubModal(); }; });

    document.getElementById("hub-ov").classList.remove("hidden");
  }

  // Extra Conquest button hooks
  document.getElementById("wc-btn-hub")?.addEventListener("click", openHubModal);
  document.getElementById("hub-close")?.addEventListener("click", () => document.getElementById("hub-ov").classList.add("hidden"));
  document.getElementById("wc-btn-walls")?.addEventListener("click", () => {
    if (!crawl) return; const cur = wcTile(crawl.pos.col, crawl.pos.row);
    if (!["highrise", "outpost", "dock"].includes(cur.nodeType)) { document.getElementById("wc-msg").textContent = "No walls on wild hexes."; return; }
    crawl.insideSettlement = !crawl.insideSettlement;
    document.getElementById("wc-inside-pill").textContent = crawl.insideSettlement ? "INSIDE WALLS" : "OUTSIDE";
    document.getElementById("wc-btn-walls").textContent = crawl.insideSettlement ? "Exit Walls" : "Step Inside Walls";
    saveCrawl();
  });
  document.getElementById("wc-btn-export")?.addEventListener("click", () => { if (crawl) S.downloadMarkdown(JSON.stringify(crawl, null, 2), `radiopunk-world-day${crawl.day}.json`); });
  document.getElementById("wc-btn-import")?.addEventListener("click", () => document.getElementById("wc-import-file").click());
  document.getElementById("wc-import-file")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const rd = new FileReader(); rd.onload = () => { try { crawl = JSON.parse(rd.result); if (ST) ST.initSettlements(crawl, FACTIONS); saveCrawl(); openWorldMap(); } catch (_) { alert("Invalid world JSON."); } };
    rd.readAsText(f);
  });
  document.getElementById("go-new")?.addEventListener("click", () => newCrawl(document.getElementById("wc-fac").value, false));
  document.getElementById("go-load")?.addEventListener("click", () => { const s = loadCrawl(); if (s && s.party?.length) { crawl = s; if (ST) ST.initSettlements(crawl, FACTIONS); openWorldMap(); } else openMenu("world"); });

  // Preload WebGL 1.0 PBR broken car assets cleanly at boot
  if (P) P.preloadPropAssets(() => { markDirty(); });
'''
    txt = patch_once(txt, "function triggerGameOver(", '  Promise.allSettled([', conquest_tail + '\n  Promise.allSettled([', "js: conquest, garrison, siege & gameover functions")
    JS.write_text(txt, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_js()
    print("\nDONE! Hard refresh browser (Ctrl+Shift+R). Note: ensure car_1_base.png, car_1_masks.png & car_1_combined.png are in games/radiopunk-tactics/assets/props/.")