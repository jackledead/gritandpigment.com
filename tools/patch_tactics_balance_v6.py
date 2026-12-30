#!/usr/bin/env python3
"""tools/patch_tactics_v6_expansion.py — Smart ally-revive/comms/grenade AI, stronger level-ups, percentage territory map,
visible warbands w/ procedural gang names, and Plant-A-Flag settlement founding."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
WB = DIR / "js" / "warbands.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v6.bak")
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
        t, "js/territory.js",
        '  <script src="js/warbands.js"></script>',
        '  <script src="js/warbands.js"></script>\n  <script src="js/territory.js"></script>',
        "index: load territory.js",
    )
    t = patch(
        t, 'id="wc-claims-box"',
        '<p id="wc-node-info" style="font-size:10px;line-height:1.45;color:#d6d0c1;margin-bottom:8px;">Click any glowing neighbor hex to travel.</p>',
        '<p id="wc-node-info" style="font-size:10px;line-height:1.45;color:#d6d0c1;margin-bottom:6px;">Click any glowing neighbor hex to travel.</p>\n            <div id="wc-claims-box" style="font-size:9px;color:var(--acid);border:1px solid #35372e;background:#10110e;padding:5px;margin-bottom:7px;line-height:1.4;">Unclaimed Wasteland</div>',
        "index: add live hex ownership % readout",
    )
    flag_modal = """
  <!-- PLANT A FLAG: FOUND NEW SETTLEMENT -->
  <div id="flag-ov" class="ov hidden" style="z-index:72;">
    <div class="ov-card" style="width:min(480px,100%);border-color:var(--acid);">
      <div class="ov-head"><h1>Claim Wasteland Hex?</h1></div>
      <div class="ov-body form-grid">
        <p style="font-size:10px;line-height:1.5;color:#d6d0c1;">You cleared this stretch. Plant your flag and leave 1 squadmate behind as Founding Warden to grow a new Outpost (unlocks investing, healing, garrisoning, and territory borders).</p>
        <div class="form-row"><label for="flag-name">Outpost Name:</label><input id="flag-name" type="text" placeholder="New Rust" /></div>
        <div class="form-row"><label for="flag-warden">Founding Warden:</label><select id="flag-warden"></select></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px;">
          <button id="flag-skip" type="button">Keep Moving</button>
          <button id="flag-plant" class="act" type="button">Plant Flag &amp; Found</button>
        </div>
      </div>
    </div>
  </div>
"""
    t = patch(t, 'id="flag-ov"', '  <script src="js/names.js"></script>', flag_modal + '\n  <script src="js/names.js"></script>', "index: add Plant Flag modal")
    IDX.write_text(t, encoding="utf-8")


def patch_warbands() -> None:
    bak(WB)
    t = WB.read_text(encoding="utf-8")
    t = patch(
        t, "gangName:",
        "leaderName: leaderProf.name, col, row, isRival: !!isRival,",
        'leaderName: leaderProf.name, gangName: (window.RPTTerritory ? window.RPTTerritory.generateGangName() : "Raiders"), col, row, isRival: !!isRival,',
        "warbands: assign procedural gang names",
    )
    t = patch(
        t, "wb.gangName",
        'logs.push(`${wb.leaderName}\'s warband laid siege to ${st.name} (3 days)!`);',
        'logs.push(`${wb.leaderName}\'s ${wb.gangName || "warband"} laid siege to ${st.name} (3 days)!`);',
        "warbands: show gang name in siege logs",
    )
    WB.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Handle for RPTTerritory + per-turn squad coordination blackboard
    t = patch(t, "const TR = window.RPTTerritory;", "const CS = window.RPTCampaignSim;", "const CS = window.RPTCampaignSim;\n  const TR = window.RPTTerritory;", "js: TR handle")
    t = patch(t, "let squadComms =", "let reachCache = null;", "let reachCache = null;\n  let squadComms = {};", "js: squadComms blackboard")

    # 2. Impactful Level-Ups (veterans actually feel stronger!) + persist dmgBonus / ac / maxAmmo
    old_lvl = '''      if (u.isFeral) { u.maxHp += 6; u.hp = Math.min(u.maxHp, u.hp + 6); u.naturalAtk.damage += 2; if (u.level % 2 === 0) u.baseMove++; if (u.level % 3 === 0) u.barkPower++; u.str++; u.dex++; u.con++; }
      else { u.maxHp += 3; u.hp = Math.min(u.maxHp, u.hp + 3); if (u.level % 3 === 1) u.str++; else if (u.level % 3 === 2) u.dex++; else u.con++; if (u.level % 2 === 0) u.skill++; }'''
    new_lvl = '''      if (u.isFeral) {
        u.maxHp += 10; u.hp = Math.min(u.maxHp, u.hp + 10);
        u.naturalAtk.damage += 3; u.skill += 1;
        if (u.level % 2 === 0) { u.baseMove++; u.ac += 1; u.barkPower += 1; }
        u.str++; u.dex++; u.con++;
      } else {
        u.maxHp += 7; u.hp = Math.min(u.maxHp, u.hp + 7);
        u.skill += 1;
        if (u.level % 2 === 0) u.dmgBonus = (u.dmgBonus || 0) + 2;
        if (u.level % 3 === 0) { u.ac += 1; u.baseMove++; u.maxAmmo++; u.ammo = u.maxAmmo; }
        if (u.level % 3 === 1) u.str++; else if (u.level % 3 === 2) u.dex++; else u.con++;
      }'''
    t = patch(t, "u.maxHp += 10; u.hp = Math.min(u.maxHp", old_lvl, new_lvl, "js: impactful level-ups")

    # Apply dmgBonus in attack damage & persist ac/dmgBonus/maxAmmo
    t = patch(t, "dmgBonus: prof.dmgBonus || 0,", "downed: 0, looted: false, ac: prof.isFeral ? 13 : 11, skill: prof.skill || 4,", "downed: 0, looted: false, ac: prof.ac || (prof.isFeral ? 13 : 11), dmgBonus: prof.dmgBonus || 0, skill: prof.skill || 4,", "js: carry ac & dmgBonus into spawn")
    t = patch(t, "m.damage + (u.dmgBonus || 0)", "damageUnit(tgt, m.damage, u.name, m.display_name, u.colHex, u);", "damageUnit(tgt, m.damage + (u.dmgBonus || 0), u.name, m.display_name, u.colHex, u);", "js: apply dmgBonus to melee")
    t = patch(t, "u.weapon.damage + (u.dmgBonus || 0)", "damageUnit(tgt, u.weapon.damage, u.name, u.weapon.display_name, u.colHex, u);", "damageUnit(tgt, u.weapon.damage + (u.dmgBonus || 0), u.name, u.weapon.display_name, u.colHex, u);", "js: apply dmgBonus to guns")
    t = patch(t, "orig.dmgBonus = u.dmgBonus || 0;", "orig.str = u.str; orig.dex = u.dex; orig.con = u.con; orig.skill = u.skill; orig.baseMove = u.baseMove;", "orig.str = u.str; orig.dex = u.dex; orig.con = u.con; orig.skill = u.skill; orig.baseMove = u.baseMove; orig.ac = u.ac; orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo;", "js: persist veteran stats to crawl party")

    # Reset squadComms on each turn switch
    t = patch(t, "squadComms[activeSide] = {};", "activeSide = (activeSide + 1) % nFactions; if (activeSide === 0) { turn++; tickHazardsRound(); }", "activeSide = (activeSide + 1) % nFactions; squadComms[activeSide] = {}; if (activeSide === 0) { turn++; tickHazardsRound(); }", "js: reset squadComms per turn")

    # 3. Replace executeAiUnit with Smarter Squad AI (Talk-To Ratio, ALWAYS revive/heal/grab loot, Grenade Foreplay!)
    old_ai_start = "function executeAiUnit(u, iqRoll) {"
    old_ai_end = "  function checkWin() {"
    i0 = t.find(old_ai_start)
    i1 = t.find(old_ai_end)
    if i0 != -1 and i1 != -1 and "/* smart squad ai v6 */" not in t:
        smart_ai = '''function executeAiUnit(u, iqRoll) {
    /* smart squad ai v6 */
    if (!u || u.hp <= 0 || gameOver) return;
    const foes = units.filter((f) => f.side !== u.side && f.hp > 0); if (!foes.length) return;
    const comm = squadComms[u.side] || (squadComms[u.side] = { focusId: null, reviveClaims: {}, nadeSpots: [] });
    // Proximity Talk-To Ratio: closer living allies share focus-fire & revive coordination!
    const nearAllies = units.filter((a) => a.side === u.side && a.id !== u.id && a.hp > 0 && hexDist(u.col, u.row, a.col, a.row) <= 7);
    const talkRatio = nearAllies.reduce((s, a) => s + clamp(1 - hexDist(u.col, u.row, a.col, a.row) / 9, 0.2, 1), 0);
    const hpPct = u.hp / Math.max(1, u.maxHp);
    const gId = (u.side === 0 && crawl?.goal?.id) || "";
    const smart = iqRoll >= 4 || talkRatio >= 1.2;
    const mildNoise = iqRoll <= 2;

    foes.sort((a, b) => hexDist(u.col, u.row, a.col, a.row) - hexDist(u.col, u.row, b.col, b.row));
    let tgt = foes[0];
    const focused = comm.focusId ? foes.find((f) => f.id === comm.focusId) : null;
    if (focused && (talkRatio >= 0.4 || smart)) tgt = focused;
    else if (smart) tgt = foes.slice().sort((a, b) => (a.hp - b.hp) * 1.4 + (hexDist(u.col, u.row, a.col, a.row) - hexDist(u.col, u.row, b.col, b.row)))[0];
    comm.focusId = tgt.id;

    // 1. Survival instinct ALWAYS fires (not suppressed by 1d6 roll!): heal when low HP!
    const healThreshold = gId === "violent" ? 0.45 : gId === "survive" ? 0.68 : 0.56;
    if (hpPct <= healThreshold && u.canItem && u.items.some((x, i) => x && x.role === "heal" && u.itemUses[i] > 0)) {
      doItemOrRevive(u, u.col, u.row, false);
    }

    const reach = getReach(u);
    // 2. Priority ally revive! Saving a downed teammate avoids losing 35V hiring a new guy!
    const downedAllies = units.filter((a) => a.side === u.side && a.downed > 0 && !a.looted && (!comm.reviveClaims[a.id] || comm.reviveClaims[a.id] === u.id));
    downedAllies.sort((a, b) => a.downed - b.downed);
    if (downedAllies.length && u.canItem && u.canMoveOrNade) {
      const da = downedAllies[0];
      const rSpot = hexNeighbors(da.col, da.row).find((n) => reach.dist[n.row * cols + n.col] <= u.moveRange);
      if (rSpot) {
        comm.reviveClaims[da.id] = u.id;
        if (rSpot.col !== u.col || rSpot.row !== u.row) doMove(u, rSpot.col, rSpot.row, false);
        doItemOrRevive(u, da.col, da.row, false);
        if (!simActive && nearAllies.length && Math.random() < 0.45) addFloat(u.col, u.row, "GOT YOU!", "#52ff96");
      } else if (!u.isFeral && u.nade?.color === "blue" && u.nadeUses > 0 && hexDist(u.col, u.row, da.col, da.row) <= 12) {
        const land = hexNeighbors(da.col, da.row).find((n) => !tAt(n.col, n.row).wall);
        if (land) {
          comm.reviveClaims[da.id] = u.id;
          detonateNade(u, land.col, land.row, u.nade, false);
          doItemOrRevive(u, da.col, da.row, false);
        }
      }
    }

    const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);
    // 3. Feral branch: free Bark + advance + Dash lunge bite!
    if (u.isFeral) {
      if (!u.barkUsed && dTgt <= 7) doBark(u, false);
      if (u.canMoveOrNade && reach.list.length) {
        const lootHex = reach.list.find((nd) => tAt(nd.col, nd.row).kind === 6 && hexDist(nd.col, nd.row, tgt.col, tgt.row) <= dTgt + 2);
        let best = lootHex || null, bd = 999;
        if (!best) for (const nd of reach.list) { const df = hexDist(nd.col, nd.row, tgt.col, tgt.row); if (df < bd) { bd = df; best = nd; } }
        if (best && (best.col !== u.col || best.row !== u.row)) doMove(u, best.col, best.row, false, false);
      }
      if (u.canAttack) {
        const adj = foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1);
        if (adj) doAttack(u, adj.col, adj.row, false);
        else { const dr = Math.max(5, Math.round(u.baseMove * 0.65)), dashR = getReach(u, dr); let db = null, dd = hexDist(u.col, u.row, tgt.col, tgt.row); for (const nd of dashR.list) { const df = hexDist(nd.col, nd.row, tgt.col, tgt.row); if (df < dd) { dd = df; db = nd; } } if (db) doMove(u, db.col, db.row, false, true); }
      }
      return;
    }

    // 4. Tactical Grenade Foreplay BEFORE moving/shooting!
    if (u.canMoveOrNade && u.nade && u.nadeUses > 0 && dTgt <= 12) {
      const nc = u.nade.color;
      const clusterHit = foes.some((f) => f.id !== tgt.id && hexDist(f.col, f.row, tgt.col, tgt.row) <= 1);
      const tgtCover = coverBonus(tgt.col, tgt.row, u.col, u.row) > 0;
      const nearExpl = hexNeighbors(tgt.col, tgt.row).some((h) => tAt(h.col, h.row).kind === 3 || tAt(h.col, h.row).kind === 9);
      let throwSpot = null;
      if (nc === "green") {
        const hurtAlly = nearAllies.find((a) => a.hp / Math.max(1, a.maxHp) < 0.72 && hexDist(u.col, u.row, a.col, a.row) <= 12);
        if (hurtAlly && dTgt <= 14) throwSpot = { col: hurtAlly.col, row: hurtAlly.row };
        else if (clusterHit || Math.random() < 0.55) throwSpot = { col: tgt.col, row: tgt.row };
      } else if (nc === "blue" && !tAt(tgt.col, tgt.row).wall) {
        if (tgt.hp <= 12 || dTgt <= 8 || Math.random() < 0.45) throwSpot = { col: tgt.col, row: tgt.row };
      } else if (clusterHit || tgtCover || nearExpl || Math.random() < (mildNoise ? 0.55 : 0.42)) {
        throwSpot = { col: tgt.col, row: tgt.row };
      }
      if (throwSpot && !(nc === "blue" && tAt(throwSpot.col, throwSpot.row).wall)) {
        comm.nadeSpots.push(throwSpot);
        detonateNade(u, throwSpot.col, throwSpot.row, u.nade, false);
        if (!simActive && nearAllies.length && Math.random() < 0.4) addFloat(u.col, u.row, "FRAG OUT!", u.nade.hex);
      }
    }

    // 5. Smart Move: ALWAYS grab reachable Loot Cache ON the hex if near path; avoid buddy nade spots!
    if (u.canMoveOrNade && reach.list.length) {
      const cap = smart ? 68 : 34, pool = reach.list;
      let bc = u.col, br = u.row, best = -9999;
      for (let i = 0; i < Math.min(cap, pool.length); i++) {
        const nd = pool.length <= cap ? pool[i] : pick(pool), t = tAt(nd.col, nd.row);
        let sc = W.scoreCombatTile({
          t: { z: t.z, kind: t.kind, hz: t.hz, sameSide: t.hzSide === u.side },
          distToFoe: hexDist(nd.col, nd.row, tgt.col, tgt.row),
          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
        });
        if (t.kind === 6) sc += 26;
        if (nearAllies.length && hexDist(nd.col, nd.row, nearAllies[0].col, nearAllies[0].row) <= 4) sc += 2.5;
        if (comm.nadeSpots.some((ns) => hexDist(nd.col, nd.row, ns.col, ns.row) <= 1)) sc -= 18;
        if (mildNoise) sc += (Math.random() - 0.5) * 3.5;
        if (sc > best) { best = sc; bc = nd.col; br = nd.row; }
      }
      if (bc !== u.col || br !== u.row) { W.recordChoice(combatLoop, `${u.id}:${bc},${br}`); doMove(u, bc, br, false); }
    }

    // 6. Focus-fire or blow barrels/cars beside foes
    if (smart && u.canAttack) {
      const boom = hexNeighbors(tgt.col, tgt.row).find((h) => { const ht = tAt(h.col, h.row); return (ht.kind === 3 || ht.kind === 9) && hexDist(u.col, u.row, h.col, h.row) <= calcEffMaxRange(u, ht.z) && hasLoS(u.col, u.row, h.col, h.row); });
      if (boom) { doAttack(u, boom.col, boom.row, false); return; }
    }
    if (u.canAttack) {
      const shot = (tgt.hp > 0 && hexDist(u.col, u.row, tgt.col, tgt.row) <= calcEffMaxRange(u, tAt(tgt.col, tgt.row).z) && hasLoS(u.col, u.row, tgt.col, tgt.row))
        ? tgt
        : foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= calcEffMaxRange(u, tAt(f.col, f.row).z) && hasLoS(u.col, u.row, f.col, f.row));
      if (shot) doAttack(u, shot.col, shot.row, false);
    }
  }
'''
        t = t[:i0] + smart_ai + t[i1:]
        print("[ok]   js: Smart Squad AI v6 (revives, heals, loot, Talk-To comms, grenade foreplay)")
    else:
        print("[skip/warn] js: Smart Squad AI v6")

    # 4. Territory claims overlay + visible warbands inside drawWorldMap()
    t = patch(
        t, "TR.drawTerritoryOverlay(",
        "wcCtx.restore();\n  }\n  function pickWcHex(",
        '''if (TR) {
      TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath);
      TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP);
    }
    wcCtx.restore();
  }
  function pickWcHex(''',
        "js: draw colored territory borders & visible warbands on world map",
    )

    # 5. Live ownership % display on current/hovered hex
    t = patch(
        t, "TR.formatClaimsText(",
        'document.getElementById("wc-party-count").textContent =',
        'if (TR && document.getElementById("wc-claims-box")) document.getElementById("wc-claims-box").textContent = "Claims: " + TR.formatClaimsText(crawl, wcHover ? wcTile(wcHover.col, wcHover.row) : cur, FACTIONS);\n    document.getElementById("wc-party-count").textContent =',
        "js: show live ownership % in wc-claims-box",
    )
    t = patch(
        t, "wcHover && TR",
        'wcHover = pickWcHex(e.clientX - r.left, e.clientY - r.top); drawWorldMap();',
        'wcHover = pickWcHex(e.clientX - r.left, e.clientY - r.top); if (wcHover && TR && document.getElementById("wc-claims-box")) document.getElementById("wc-claims-box").textContent = "Claims: " + TR.formatClaimsText(crawl, wcTile(wcHover.col, wcHover.row), FACTIONS); drawWorldMap();',
        "js: hover updates ownership % readout",
    )

    # 6. Init claims on newCrawl & spread claims every day in tickConquestDay
    t = patch(
        t, "TR.initClaims(crawl",
        "if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);",
        "if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);\n    if (TR) TR.initClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);",
        "js: init territory claims on newCrawl",
    )
    t = patch(
        t, "TR.spreadClaims(crawl",
        'if (ST) logs.push(...ST.tickSieges(crawl));',
        'if (ST) logs.push(...ST.tickSieges(crawl));\n    if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);',
        "js: spread territory claims daily",
    )

    # 7. Plant Flag modal after winning a wasteland battle (when manual & party >= 2)
    t = patch(
        t, "openPlantFlagModal(",
        'if (won && pendingEncounter) { wcTile(pendingEncounter.col, pendingEncounter.row).cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1; document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`; }\n    pendingEncounter = null; saveCrawl(); openWorldMap();',
        '''let flagTile = null;
    if (won && pendingEncounter) {
      const wt = wcTile(pendingEncounter.col, pendingEncounter.row);
      wt.cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1;
      if (TR) TR.addClaim(wt, crawl.joinedFaction || crawl.facId, 65);
      document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`;
      if (!autoCrawl && wt.nodeType !== "highrise" && wt.nodeType !== "outpost" && wt.nodeType !== "dock" && crawl.party.length >= 2) flagTile = wt;
    }
    pendingEncounter = null; saveCrawl(); openWorldMap();
    if (flagTile && TR) openPlantFlagModal(flagTile);''',
        "js: claim hex & offer Plant Flag after wasteland victory",
    )

    flag_tail = '''
  let _flagTargetTile = null;
  function openPlantFlagModal(tile) {
    _flagTargetTile = tile;
    document.getElementById("flag-name").value = TR.generateOutpostName();
    document.getElementById("flag-warden").innerHTML = crawl.party.map((p, i) => `<option value="${i}">${esc(p.name)} (${esc(p.species)}, LV ${p.level || 1})</option>`).join("");
    document.getElementById("flag-ov").classList.remove("hidden");
  }
  document.getElementById("flag-skip")?.addEventListener("click", () => { document.getElementById("flag-ov").classList.add("hidden"); _flagTargetTile = null; });
  document.getElementById("flag-plant")?.addEventListener("click", () => {
    if (!_flagTargetTile || !crawl || !TR) return;
    const fObj = FACTIONS.find((f) => f.id === (crawl.joinedFaction || crawl.facId)) || FACTIONS[0];
    const r = TR.foundSettlementFromHex(crawl, _flagTargetTile, document.getElementById("flag-name").value, Number(document.getElementById("flag-warden").value) || 0, fObj);
    document.getElementById("flag-ov").classList.add("hidden");
    if (r.ok) { logWorld(r.msg); pushFeed(r.msg, "#d9ff3b"); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); drawWorldMap(); }
    _flagTargetTile = null;
  });
'''
    t = patch(t, "function openPlantFlagModal(", "  if (P) P.preloadPropAssets(() => { markDirty(); });", flag_tail + "\n  if (P) P.preloadPropAssets(() => { markDirty(); });", "js: Plant Flag modal handlers")

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_warbands()
    patch_js()
    print("\nDONE! Ctrl+Shift+R — open World Crawl to see colored territory borders, ownership %, visible warbands & procedural gang names!")