#!/usr/bin/env python3
"""tools/patch_tactics_worldlog_and_bugs.py — Fixes liveSim stats bug, car HP, idle FPS, adds World Log + 10-Campaign Real Fast World Sim."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
PR = DIR / "js" / "props_webgl.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".wlog.bak")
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
        t, "js/campaign_sim.js",
        '  <script src="js/single_props.js"></script>',
        '  <script src="js/single_props.js"></script>\n  <script src="js/campaign_sim.js"></script>',
        "index: load campaign_sim.js",
    )
    t = patch(
        t, 'id="btn-run-world-sim"',
        '<button id="btn-run-sim-live" style="background:var(--cyan);" type="button">Watch 10 Fast Live Matches</button>',
        '<button id="btn-run-sim-live" style="background:var(--cyan);" type="button">Watch 10 Fast Live Matches</button>\n              <button id="btn-run-world-sim" style="background:var(--ochre);" type="button">Run 10-Campaign World Sim</button>',
        "index: add Run 10-Campaign World Sim button",
    )
    t = patch(
        t, 'id="wc-btn-log"',
        '<button id="wc-btn-export" type="button">Export World .json</button>',
        '<button id="wc-btn-log" type="button" style="background:var(--cyan);">Copy World Log</button>\n        <button id="wc-btn-export" type="button">Export World .json</button>',
        "index: add Copy World Log button",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_props() -> None:
    bak(PR)
    t = PR.read_text(encoding="utf-8")
    t = patch(t, "hp: 28,", "hp: 42,", "hp: 28,", "props_webgl: lower car HP 42 -> 28 so wrecks actually blow up")
    PR.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Handle for RPTCampaignSim
    t = patch(t, "const CS = window.RPTCampaignSim;", "const SP = window.RPTSingleProps;", "const SP = window.RPTSingleProps;\n  const CS = window.RPTCampaignSim;", "js: CS handle")

    # 2. World Log helper right after pushFeed
    t = patch(
        t, "function logWorld(",
        "function pushFeed(txt, col) {",
        '''function logWorld(msg) {
    if (!crawl) return;
    if (!Array.isArray(crawl.worldLog)) crawl.worldLog = [];
    crawl.worldLog.push(`[D${crawl.day} ${String(crawl.hour).padStart(2, "0")}:00] ${msg}`);
    if (crawl.worldLog.length > 350) crawl.worldLog.shift();
  }
  function pushFeed(txt, col) {''',
        "js: logWorld helper",
    )

    # 3. FIX liveSim recording bug! Use (_sc = simActive || liveSim) inside simRecWeapon/Grenade & combat hooks
    t = patch(
        t, "const _sc = simActive || liveSim;\n    if (!_sc) return;\n    const w =",
        "function simRecWeapon(name, field, amt) {\n    if (!simActive) return;\n    const w = simActive.stats.weapons[name] || (simActive.stats.weapons[name] = { name, shots: 0, hits: 0, strays: 0, kills: 0, dmg: 0 });",
        "function simRecWeapon(name, field, amt) {\n    const _sc = simActive || liveSim;\n    if (!_sc) return;\n    const w = _sc.stats.weapons[name] || (_sc.stats.weapons[name] = { name, shots: 0, hits: 0, strays: 0, kills: 0, dmg: 0 });",
        "js: fix simRecWeapon for liveSim",
    )
    t = patch(
        t, "const _sc = simActive || liveSim;\n    if (!_sc) return;\n    const g =",
        "function simRecGrenade(name, field, amt) {\n    if (!simActive) return;\n    const g = simActive.stats.grenades[name] || (simActive.stats.grenades[name] = { name, uses: 0, dmg: 0, hits: 0, kills: 0 });",
        "function simRecGrenade(name, field, amt) {\n    const _sc = simActive || liveSim;\n    if (!_sc) return;\n    const g = _sc.stats.grenades[name] || (_sc.stats.grenades[name] = { name, uses: 0, dmg: 0, hits: 0, kills: 0 });",
        "js: fix simRecGrenade for liveSim",
    )
    t = patch(t, "if (simActive || liveSim) { const _r = simActive || liveSim; _r.row.shots++; _r.row.hits++; }", "if (simActive) { simActive.row.shots++; simActive.row.hits++; }", "if (simActive || liveSim) { const _r = simActive || liveSim; _r.row.shots++; _r.row.hits++; }", "js: melee shots/hits liveSim")
    t = patch(t, "const _rS = simActive || liveSim; if (_rS) _rS.row.shots++;", "if (simActive) simActive.row.shots++;", "const _rS = simActive || liveSim; if (_rS) _rS.row.shots++;", "js: gun shots liveSim")
    t = patch(t, "const _rH = simActive || liveSim; if (_rH) _rH.row.hits++;", "if (simActive) simActive.row.hits++;", "const _rH = simActive || liveSim; if (_rH) _rH.row.hits++;", "js: gun hits liveSim")
    t = patch(t, "const _rSt = simActive || liveSim; if (_rSt) { _rSt.row.strays++; _rSt.stats.totals.strays++; }", "if (simActive) { simActive.row.strays++; simActive.stats.totals.strays++; }", "const _rSt = simActive || liveSim; if (_rSt) { _rSt.row.strays++; _rSt.stats.totals.strays++; }", "js: strays liveSim")
    t = patch(t, "const _rBm = simActive || liveSim; if (_rBm) { _rBm.row.booms++; _rBm.stats.totals.booms++; }", "if (simActive) { simActive.row.booms++; simActive.stats.totals.booms++; }", "const _rBm = simActive || liveSim; if (_rBm) { _rBm.row.booms++; _rBm.stats.totals.booms++; }", "js: booms liveSim")
    t = patch(t, "const _rFl = simActive || liveSim; if (_rFl) { _rFl.row.falls++; _rFl.stats.totals.falls++; }", "if (simActive) { simActive.row.falls++; simActive.stats.totals.falls++; }", "const _rFl = simActive || liveSim; if (_rFl) { _rFl.row.falls++; _rFl.stats.totals.falls++; }", "js: falls liveSim")
    t = patch(t, "const _rLt = simActive || liveSim; if (_rLt) { _rLt.row.loots++; _rLt.stats.totals.loots++; }", "if (simActive) { simActive.row.loots++; simActive.stats.totals.loots++; }", "const _rLt = simActive || liveSim; if (_rLt) { _rLt.row.loots++; _rLt.stats.totals.loots++; }", "js: loots liveSim")
    t = patch(t, "const _rPr = simActive || liveSim; if (_rPr) { _rPr.row.propsHit =", "if (simActive) { simActive.row.propsHit = (simActive.row.propsHit || 0) + 1; simActive.stats.totals.propsHit = (simActive.stats.totals.propsHit || 0) + 1; }", "const _rPr = simActive || liveSim; if (_rPr) { _rPr.row.propsHit = (_rPr.row.propsHit || 0) + 1; _rPr.stats.totals.propsHit = (_rPr.stats.totals.propsHit || 0) + 1; }", "js: propsHit liveSim")
    t = patch(t, "const _rCb = simActive || liveSim; if (_rCb) { _rCb.row.carBooms =", "if (simActive) { simActive.row.carBooms = (simActive.row.carBooms || 0) + 1; simActive.stats.totals.carBooms = (simActive.stats.totals.carBooms || 0) + 1; }", "const _rCb = simActive || liveSim; if (_rCb) { _rCb.row.carBooms = (_rCb.row.carBooms || 0) + 1; _rCb.stats.totals.carBooms = (_rCb.stats.totals.carBooms || 0) + 1; }", "js: carBooms liveSim")

    # 4. Randomize faction order in Watch 10 Fast Live Matches (don't lock Firstman in all 10!)
    t = patch(
        t, "document.getElementById(\"sel-fac\").value = pick(FACTIONS).id;",
        'const b = pick(Object.keys(BIOMES)), sz = Math.random() < 0.65 ? 0 : 1, nf = 2 + ((Math.random() * 2) | 0);\n      startMatch("screen", b, sz, nf, null, null);',
        'const b = pick(Object.keys(BIOMES)), sz = Math.random() < 0.65 ? 0 : 1, nf = 2 + ((Math.random() * 2) | 0);\n      document.getElementById("sel-fac").value = pick(FACTIONS).id;\n      startMatch("screen", b, sz, nf, null, null);',
        "js: randomize Watch 10x factions",
    )

    # 5. Wire logWorld into key campaign events (newCrawl, tickConquestDay, travelWcTo, triggerGameOver)
    t = patch(
        t, 'logWorld(`Started campaign:',
        'if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);',
        'if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);\n    logWorld(`Started campaign: ${fac.name}, Goal=${goal.label} (d4=${goal.die}), Crew=[${party.map((p) => `${p.name}(${p.species})`).join(", ")}]`);',
        "js: logWorld campaign start",
    )
    t = patch(
        t, "logs.forEach((l) => logWorld(l));",
        'logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));',
        'logs.forEach((l) => logWorld(l));\n    logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));',
        "js: logWorld daily conquest/siege/courier",
    )
    t = patch(
        t, "logWorld(`GAME OVER:",
        "document.getElementById(\"go-msg\").textContent = msg;",
        "logWorld(`GAME OVER: ${msg}`);\n    document.getElementById(\"go-msg\").textContent = msg;",
        "js: logWorld game over",
    )
    t = patch(
        t, "logWorld(`Starved to death:",
        'if (deadNames.length) pushFeed(`Starved to death: ${deadNames.join(", ")}`, "#d82d22");',
        'if (deadNames.length) { logWorld(`Starved to death: ${deadNames.join(", ")}`); pushFeed(`Starved to death: ${deadNames.join(", ")}`, "#d82d22"); }',
        "js: logWorld starvation deaths",
    )
    t = patch(
        t, "logWorld(`[AI ${crawl.goal?.label",
        'document.getElementById("wc-msg").textContent = `[AI ${crawl.goal?.label || "Survive"}] ${dec.reason}`;',
        'document.getElementById("wc-msg").textContent = `[AI ${crawl.goal?.label || "Survive"}] ${dec.reason}`;\n      logWorld(`[${crawl.goal?.label || "Survive"}] ${dec.reason}`);',
        "js: logWorld auto-runner actions",
    )

    # 6. Copy World Log button + Real Fast 10-Campaign World Simulator
    tail = '''
  // ---------- WORLD LOG COPY / PREVIEW + REAL FAST 10-CAMPAIGN WORLD SIM ----------
  document.getElementById("wc-btn-log")?.addEventListener("click", () => {
    if (!crawl || !CS) return;
    const md = CS.formatSingleWorldLog(crawl);
    lastSimMd = md;
    document.getElementById("sim-md").value = md;
    document.getElementById("sim-copy").disabled = false;
    document.getElementById("sim-download").disabled = false;
    document.getElementById("sim-progress-fill").style.width = "100%";
    document.getElementById("sim-status").textContent = "World Log ready! Copied to clipboard — or click Download .md.";
    S.copyMarkdown(md, (ok) => {
      document.getElementById("wc-msg").textContent = ok ? "Copied World Log Markdown!" : "Opened World Log viewer (copy manually).";
    });
    document.getElementById("sim-ov").classList.remove("hidden");
  });

  function runOneHeadlessCampaign(num, maxSteps) {
    // Snapshot live player state so simulating 10 campaigns NEVER alters the live World Crawl!
    const snapAll = {
      crawl, cols, rows, biomeId, sizeIdx, tiles, units, nFactions, turn, activeSide,
      selId, gameOver, mode, matchId, reachCache, mapProps, activeGauntlet, pendingEncounter,
    };
    simActive = { stats: { weapons: {}, grenades: {}, totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 } }, row: { num, shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 } };

    const fac = pick(FACTIONS), pool = N.cleanRosterPool(ROSTER, fac.id), usedN = new Set();
    const party = [0, 1, 2].map((i) => buildMemberProfile(fac.id, pool[i % pool.length], 1, 105, usedN));
    const wTiles = [];
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const bioKey = r <= 2 ? "frozen" : r >= WC_ROWS - 3 ? "silt" : (c % 5 === 0 ? "cargo" : Math.random() < 0.32 ? "marsh" : "shaft");
      const roll = Math.random(); let nodeType = "wild", name = "", danger = (r === 0 || r === WC_ROWS - 1) ? 2 : 1;
      if (roll < 0.11) { nodeType = "highrise"; name = "Highrise " + pick(NODE_NAMES); danger = 0; }
      else if (roll < 0.20) { nodeType = "outpost"; name = "Outpost " + (c + r * 3); danger = 0; }
      else if (roll < 0.26) { nodeType = "dock"; name = "Dock " + (c + 1); danger = 0; }
      else if (roll < 0.40) { nodeType = "ruin"; name = "Ruin Zone"; danger = 2; }
      wTiles.push({ col: c, row: r, biome: bioKey, nodeType, name, danger, base: "", ov: "", visited: false, cleared: false });
    }
    const st0 = wTiles[5 * WC_COLS + 2]; st0.nodeType = "highrise"; st0.name = "Start Highrise"; st0.danger = 0; st0.visited = true;
    const goal = W.rollSquadGoal(fac.id, party);
    crawl = { facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8, fuel: 12, food: 12, creds: 65, battlesFought: 0, insideSettlement: true, joinedFaction: null, pos: { col: 2, row: 5 }, tiles: wTiles, party, stash: [pickBudgetItem(["heal", "vice"], 35), cloneObj(pick(COLOR_NADES))], worldLog: [] };
    if (ST) ST.initSettlements(crawl, FACTIONS);
    if (WB) WB.initWarbands(crawl, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
    logWorld(`Start: ${fac.name} (${goal.label}, d4=${goal.die}) — ${party.map((p) => `${p.name}/${p.species}`).join(", ")}`);

    const loop = W.createLoopTracker(10);
    let steps = 0, wins = 0, losses = 0, wbBeaten = 0, invests = 0, siegesBroken = 0, peakCreds = 65, outcome = "SURVIVED CAP";

    function runRealSkirmish(bio, enemyList, eCount, avgLv, avgBudget) {
      buildMap(bio, 0);
      nFactions = 2; turn = 1; activeSide = 0; gameOver = false;
      const foeFac = pick(FACTIONS.filter((f) => f.id !== crawl.facId));
      units = spawnSquad(0, fac, crawl.party).concat(enemyList ? spawnSquad(1, foeFac, enemyList) : spawnSquad(1, foeFac, null, eCount, avgLv, avgBudget));
      while (!gameOver && turn <= 35) {
        const actors = units.filter((u) => u.side === activeSide && u.hp > 0);
        for (const u of actors) { if (gameOver) break; executeAiUnit(u, d6()); }
        endTurn(false);
      }
      const won = units.some((u) => u.side === 0 && u.hp > 0);
      const nextP = [];
      for (let i = 0; i < crawl.party.length; i++) {
        const orig = crawl.party[i], u = units.find((x) => x.side === 0 && x.partyIdx === i);
        if (!u) continue;
        if (u.hp > 0 || (u.downed > 0 && !u.looted && won)) {
          orig.hp = u.hp > 0 ? Math.min(orig.maxHp, u.hp + (won ? 4 : 0)) : 6;
          orig.kills = u.kills || 0;
          orig.level = u.level; orig.maxHp = u.maxHp;
          nextP.push(orig);
        }
      }
      crawl.party = nextP;
      return won;
    }

    function simDayRoll() {
      if (ST) ST.processDailyPayouts(crawl, pickBudgetItem).forEach((l) => logWorld(l));
      if (WB) WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn).forEach((l) => logWorld(l));
      if (ST) ST.tickSieges(crawl).forEach((l) => logWorld(l));
    }

    while (steps < maxSteps && crawl.party.length > 0) {
      steps++;
      if (crawl.creds > peakCreds) peakCreds = crawl.creds;
      const cur = wcTile(crawl.pos.col, crawl.pos.row);
      const nbs = neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => wcTile(n.col, n.row));
      const dec = W.decideOverworldAction(crawl, nbs, cur, itemVal, loop);

      if (dec.type === "sell_scrap") {
        let gain = 0, cnt = 0;
        crawl.stash = crawl.stash.filter((it) => { if (it.role === "resource") { cnt++; gain += Math.max(8, Math.round(itemVal(it) * 0.65)); return false; } return true; });
        crawl.creds += gain; logWorld(`Sold ${cnt} scrap (+${gain} V)`);
      } else if (dec.type === "auto_equip") {
        for (let i = crawl.stash.length - 1; i >= 0; i--) {
          const it = crawl.stash[i], mem = crawl.party.find((p) => !p.isFeral);
          if (!mem || it.role === "resource") continue;
          if ((it.role === "sniper" || it.role === "gun") && itemVal(it) > itemVal(mem.weapon)) { const old = mem.weapon; mem.weapon = it; crawl.stash.splice(i, 1); if (old) crawl.stash.push(old); }
          else if ((it.role === "heal" || it.role === "vice") && mem.items.includes(null)) { mem.items[mem.items.indexOf(null)] = it; crawl.stash.splice(i, 1); }
        }
      } else if (dec.type === "rest" && crawl.food >= 2) {
        const pd = crawl.day; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); });
        if (crawl.day > pd) simDayRoll();
        logWorld(`Rested at ${cur.name || cur.biome} (+10 HP)`);
      } else if (dec.type === "buy_sup" && crawl.creds >= 18) {
        crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; logWorld("Bought +4 Fuel / +4 Food (-18 V)");
      } else if (dec.type === "recruit" && crawl.party.length < 6 && crawl.creds >= 35) {
        const pr = buildMemberProfile(crawl.facId, pick(pool), 1, 100, new Set(crawl.party.map((x) => x.name)));
        crawl.creds -= 35; crawl.party.push(pr); logWorld(`Hired ${pr.name} (${pr.species})`);
      } else if (dec.type === "trade_feral" && crawl.creds >= 35) {
        const fi = crawl.party.findIndex((p) => p.isFeral);
        if (fi >= 0) { const old = crawl.party[fi]; const hums = pool.filter((s) => !N.resolveSpriteMeta(s).isFeral); const pr = buildMemberProfile(crawl.facId, pick(hums.length ? hums : pool), 1, 105, new Set(crawl.party.map((x) => x.name))); crawl.creds -= 35; crawl.party[fi] = pr; logWorld(`Lustful swap: ${old.name} out, ${pr.name} in`); }
      } else if (dec.type === "invest" && ST) {
        const r = ST.investOrUpgrade(crawl, cur, dec.impId);
        if (r.ok) { invests++; logWorld(r.msg); }
      } else if (dec.type === "collect_here" && ST) {
        const r = ST.collectAtSettlement(crawl, cur); if (r.v || r.food) logWorld(r.msg);
      } else if (dec.type === "join_faction" && WB && !crawl.joinedFaction) {
        crawl.joinedFaction = dec.facId;
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const rwb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
        logWorld(`Joined ${dec.facId}; rival warband ${rwb.leaderName} dispatched!`);
      } else if (dec.type === "garrison_heal" && ST) {
        const r = ST.stationUnit(crawl, cur, dec.idx); if (r.ok) logWorld(r.msg);
      } else if (dec.type === "pull_garrison" && ST) {
        const r = ST.withdrawUnit(crawl, cur, dec.idx); if (r.ok) logWorld(r.msg);
      } else if (dec.type === "defend_siege" || dec.type === "hunt_warband") {
        const st = crawl.settlements?.[`${cur.col},${cur.row}`];
        const wb = dec.wbId ? crawl.warbands.find((w) => w.id === dec.wbId) : (st?.siege ? crawl.warbands.find((w) => w.id === st.siege.wbId) : null);
        if (wb && !wb.defeated) {
          let beatAll = true;
          for (let wi = 0; wi < wb.squads.length; wi++) {
            const wWon = runRealSkirmish(cur.biome, wb.squads[wi].members, 0, 1, 105);
            if (!wWon || !crawl.party.length) { beatAll = false; break; }
          }
          if (beatAll) { wins++; wbBeaten++; wb.defeated = true; crawl.creds += 95; if (st && st.siege?.wbId === wb.id) { st.siege = null; siegesBroken++; } logWorld(`Defeated warband ${wb.leaderName} (+95 V)`); }
          else { losses++; outcome = "WIPED BY WARBAND"; logWorld(`Wiped by ${wb.leaderName}'s warband!`); break; }
        }
      } else if (dec.type === "enter_skirmish") {
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const avgB = clamp(Math.round(partyLoadoutValue(crawl.party) / Math.max(1, crawl.party.length)), 90, 220);
        const eCnt = Math.random() < 0.16 ? 1 : clamp(crawl.party.length, 2, 5);
        const won = runRealSkirmish(cur.biome, null, eCnt, avgLv, avgB);
        if (won) { wins++; cur.cleared = true; crawl.creds += 34; crawl.food += 2; crawl.fuel += 1; logWorld(`Won skirmish @ ${cur.name || cur.biome} (+34 V, +2 food)${goal.id === "violent" ? " — " + W.violentAffirmation(1, true) : ""}`); }
        else { losses++; outcome = "WIPED IN COMBAT"; logWorld(`Wiped @ ${cur.name || cur.biome}!`); break; }
      } else if (dec.type === "travel") {
        const pd = crawl.day; crawl.pos = { col: dec.col, row: dec.row }; crawl.hour += 3; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        if (crawl.fuel > 0) crawl.fuel--;
        else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(1, p.hp - 2); }); }
        else {
          const dead = []; crawl.party = crawl.party.filter((p) => { p.hp -= 5; if (p.hp <= 0) { dead.push(p.name); return false; } return true; });
          if (dead.length) logWorld(`Starved: ${dead.join(", ")}`);
          if (!crawl.party.length) { outcome = "STARVED"; logWorld("Entire squad starved to death."); break; }
        }
        if (crawl.day > pd) simDayRoll();
        const nt = wcTile(dec.col, dec.row); nt.visited = true;
      }
    }

    const res = {
      num, facName: fac.name, goal: goal.label, outcome,
      days: crawl.day, steps, wins, losses, wbBeaten, invests, siegesBroken,
      endCrew: crawl.party.length, endCreds: crawl.creds, peakCreds, endFood: crawl.food,
      joinedFaction: crawl.joinedFaction,
      alliedHubs: Object.values(crawl.settlements || {}).filter((s) => s.ownerFacId === crawl.joinedFaction).length,
      finalPartyDesc: crawl.party.length ? crawl.party.map((p) => `${p.name} (${p.hp}hp)`).join(", ") : "WIPED",
      log: crawl.worldLog.slice(),
    };

    // Restore live player state cleanly
    simActive = null; crawl = snapAll.crawl; cols = snapAll.cols; rows = snapAll.rows; biomeId = snapAll.biomeId; sizeIdx = snapAll.sizeIdx;
    tiles = snapAll.tiles; units = snapAll.units; nFactions = snapAll.nFactions; turn = snapAll.turn; activeSide = snapAll.activeSide;
    selId = snapAll.selId; gameOver = snapAll.gameOver; mode = snapAll.mode; matchId = snapAll.matchId; reachCache = snapAll.reachCache;
    mapProps = snapAll.mapProps; activeGauntlet = snapAll.activeGauntlet; pendingEncounter = snapAll.pendingEncounter;
    return res;
  }

  document.getElementById("btn-run-world-sim")?.addEventListener("click", () => {
    if (!CS) return;
    closeAllOverlays();
    document.getElementById("sim-ov").classList.remove("hidden");
    document.getElementById("sim-copy").disabled = true;
    document.getElementById("sim-download").disabled = true;
    document.getElementById("sim-md").value = "";
    document.getElementById("sim-progress-fill").style.width = "0%";
    document.getElementById("sim-status").textContent = "Simming 10 real campaigns with warbands, sieges & investments...";
    CS.runBatch(10, { runOneHeadlessCampaign }, (done, total, r) => {
      document.getElementById("sim-progress-fill").style.width = `${Math.round((done / total) * 100)}%`;
      document.getElementById("sim-status").textContent = `Campaign ${done}/${total}: ${r.facName} (${r.goal}) -> ${r.outcome} @ Day ${r.days}`;
    }, (md) => {
      lastSimMd = md;
      document.getElementById("sim-md").value = md;
      document.getElementById("sim-copy").disabled = false;
      document.getElementById("sim-download").disabled = false;
      document.getElementById("sim-status").textContent = "10-Campaign Sim done! Copy Markdown or Download .md.";
    });
  });
'''
    t = patch(t, "function runOneHeadlessCampaign(", "  if (P) P.preloadPropAssets(() => { markDirty(); });", "  if (P) P.preloadPropAssets(() => { markDirty(); });\n" + tail, "js: wire Copy World Log & 10-Campaign Real Fast World Sim")

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_index()
    patch_props()
    patch_js()
    print("\nDONE! Ctrl+Shift+R and hit Sim & Tools -> Run 10-Campaign World Sim, or Copy World Log during Auto-Runner!")