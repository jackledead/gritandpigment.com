// games/radiopunk-tactics/js/ai_weights.js
// Faction-aware AI weights: Modredite rage-charge smother, Running momentum reward,
// Thermal scale (-100 Cold Lover <-> +100 Fire Lover), Adrenal fight/flight & Crush co-op.
(function () {
  const GOALS = {
    1: { id: "greedy",  label: "Greedy",  desc: "Chases coin, XP, investments, tax dodges & gear.", w: { creds: 1.85, gear: 1.6, recruits: 0.45, purgeFerals: 0.2, kills: 0.85, survival: 0.75, risk: 1.25, invest: 1.75, raid: 0.45, xpThirst: 1.35 } },
    2: { id: "lustful", label: "Lustful", desc: "Builds big crew, bonds tightly with Crushes, chases dens & couriers.", w: { creds: 0.9, gear: 0.85, recruits: 2.25, purgeFerals: 2.0, kills: 0.65, survival: 1.0, risk: 0.85, invest: 1.4, raid: 0.1, xpThirst: 1.0 } },
    3: { id: "violent", label: "Violent", desc: "Hunts warbands, sieges & raids villages; charges & smothers foes.", w: { creds: 0.7, gear: 1.05, recruits: 1.35, purgeFerals: 0.0, kills: 2.45, survival: 0.72, risk: 1.55, invest: 0.45, raid: 2.2, xpThirst: 1.1 } },
    4: { id: "survive", label: "Survive", desc: "Heavy investor, guards food/HP, hugs cover, garrisons wounded.", w: { creds: 0.95, gear: 1.15, recruits: 1.35, purgeFerals: 0.1, kills: 0.9, survival: 2.1, risk: 0.65, invest: 2.0, raid: 0.0, xpThirst: 1.0 } }
  };

  const VIOLENT_AFFIRMATIONS = [
    "GOOD KILL. KEEP MOVING.",
    "RED ON THE CONCRETE. WORTH IT.",
    "ANOTHER ONE OFF THE BOARD.",
    "THEY SHOULD'VE STAYED IN THE SUMP.",
    "BLOOD PAID FOR THE WALK.",
    "LEDGER SAYS: CLEAN SWEEP.",
    "TAKE THEIR BOOTS AND BURN THE SIGN.",
    "THE EMPIRE GROWS ONE WRECK AT A TIME."
  ];

  const PERSONALITY_BIAS = {
    greedy:    { greedy: 0.7, lustful: 0, violent: 0.15, survive: 0.1 },
    bold:      { greedy: 0.1, lustful: 0.1, violent: 0.65, survive: -0.2 },
    cautious:  { greedy: 0.1, lustful: 0, violent: -0.2, survive: 0.85 },
    scavenger: { greedy: 0.65, lustful: 0, violent: 0, survive: 0.3 },
    brawler:   { greedy: 0, lustful: 0.2, violent: 0.75, survive: -0.1 },
    sniper:    { greedy: 0.1, lustful: 0, violent: 0.2, survive: 0.65 },
    pack:      { greedy: 0, lustful: 0.7, violent: 0.2, survive: 0.25 },
    zealot:    { greedy: -0.1, lustful: 0.1, violent: 0.65, survive: 0.1 },
    mercy:     { greedy: -0.1, lustful: 0.5, violent: -0.25, survive: 0.55 }
  };

  const EMPATHETIC_SET = new Set(["mercy", "pack", "cautious"]);

  const pick = (a) => a[(Math.random() * a.length) | 0];
  const jitter = (m) => (Math.random() - 0.5) * m;

  const createLoopTracker = (maxH) => ({ hist: [], max: maxH || 10 });
  const countRecent = (tr, k) => (!tr || !tr.hist) ? 0 : tr.hist.reduce((n, x) => n + (x === k ? 1 : 0), 0);
  const recordChoice = (tr, k) => { if (!tr || !tr.hist) return; tr.hist.push(k); while (tr.hist.length > tr.max) tr.hist.shift(); };
  const isOscillating = (tr) => {
    if (!tr || tr.hist.length < 4) return false;
    const h = tr.hist, l = h.length;
    return (h[l - 1] === h[l - 3] && h[l - 2] === h[l - 4]) || countRecent(tr, h[l - 1]) >= 3;
  };
  const avgHpRatio = (party) => (!party || !party.length) ? 0 : party.reduce((a, p) => a + (p.hp / Math.max(1, p.maxHp)), 0) / party.length;
  const shouldUnitHealNow = (u, gId) => (!u || u.hp <= 0) ? false : (u.hp / Math.max(1, u.maxHp)) <= (gId === "violent" ? 0.42 : gId === "survive" ? 0.64 : 0.50);

  function getEmpathyMult(personality) {
    return EMPATHETIC_SET.has(personality) ? 2.0 : 1.0;
  }

  function scoreWeaponForUnit(w, u) {
    if (!w) return 0;
    let sc = (w.damage || 10) * 3 + (w.range || 8) * 1.4;
    const fl = w.flaw ? w.flaw.id : "";
    const pers = u?.personality || "bold";
    const isSniper = pers === "sniper" || w.role === "sniper";
    const isHeavy = pers === "brawler" || pers === "bold" || /smg|mg|shotgun|boomstick/i.test(w.display_name || "");
    if (isSniper && (fl === "aim" || fl === "dmg")) sc -= 28;
    else if (isHeavy && (fl === "dmg" || fl === "mag")) sc -= 24;
    else if (fl === "jam" || fl === "ff") sc -= 12;
    else if (fl) sc -= 8;
    return sc;
  }

  function rollSquadGoal(facId, party) {
    const f = String(facId || "scavs").toLowerCase();
    const scores = { 1: 1, 2: 1, 3: 1, 4: 1 };
    const die = 1 + ((Math.random() * 4) | 0);
    scores[die] += 1.9;

    if (f === "scavs") { scores[1] += 1.0; scores[4] += 0.4; }
    if (f === "firstman") { scores[4] += 0.9; scores[1] += 0.5; }
    if (f === "vaster") { scores[3] += 0.8; scores[1] += 0.7; }
    if (f === "lurkers" || f === "mutants") { scores[3] += 0.9; scores[4] += 0.45; }
    if (f === "frozen" || f === "saurians") { scores[4] += 1.1; scores[2] += 0.6; }
    if (f === "modredites") { scores[3] += 2.3; scores[1] += 0.65; }

    for (const p of (party || [])) {
      const b = PERSONALITY_BIAS[p.personality] || {};
      scores[1] += b.greedy || 0;
      scores[2] += b.lustful || 0;
      scores[3] += b.violent || 0;
      scores[4] += b.survive || 0;
    }

    let bestId = die, bestSc = -999;
    for (const k of [1, 2, 3, 4]) {
      const sc = scores[k] + Math.random() * 0.6;
      if (sc > bestSc) { bestSc = sc; bestId = k; }
    }
    const baseGoal = GOALS[bestId];
    const wOut = Object.assign({}, baseGoal.w);
    if (f === "modredites") {
      wOut.kills = Math.max(wOut.kills, 1.85);
      wOut.raid = Math.max(wOut.raid || 0, 2.0);
      wOut.recruits = Math.max(wOut.recruits, 1.55);
      wOut.risk = Math.max(wOut.risk, 1.45);
    }
    return {
      die,
      id: baseGoal.id,
      label: f === "modredites" && baseGoal.id !== "violent" ? `${baseGoal.label} (Blood-Bent)` : baseGoal.label,
      desc: baseGoal.desc,
      w: wOut,
      scores,
      isModredite: f === "modredites"
    };
  }

  function pickInvestmentForGoal(st, goalId, facId) {
    const ST = window.RPTSettlements;
    if (!ST) return null;
    if (st.improvement) return st.improvement.tier < 3 ? st.improvement.id : null;
    const allowed = ST.allowedTypesFor(st.nodeType).map((x) => x.id);
    let prefs;
    if (facId === "frozen") prefs = ["fishery", "tannery", "courier_station", "forge"];
    else if (facId === "vaster") prefs = ["machinery", "courier_station", "forge", "brothel"];
    else if (facId === "modredites") prefs = ["forge", "machinery", "brothel", "courier_station"];
    else if (facId === "lurkers") prefs = ["tannery", "fishery", "forge", "courier_station"];
    else if (goalId === "lustful") prefs = ["brothel", "courier_station", "tannery"];
    else if (goalId === "greedy") prefs = ["machinery", "brothel", "forge", "courier_station"];
    else if (goalId === "survive") prefs = ["fishery", "courier_station", "tannery", "forge"];
    else prefs = ["forge", "machinery", "courier_station"];
    return prefs.find((id) => allowed.includes(id)) || allowed[0] || null;
  }

  function decideOverworldAction(crawl, neighbors, curTile, itemValFn, loopTracker) {
    const g = crawl.goal || GOALS[4];
    const w = g.w || GOALS[4].w;
    const fId = String(crawl.facId || "scavs").toLowerCase();
    const isMod = fId === "modredites" || !!g.isModredite;
    const safe = ["highrise", "outpost", "dock"].includes(curTile.nodeType);
    const st = crawl.settlements?.[`${curTile.col},${curTile.row}`] || null;
    const hpPct = avgHpRatio(crawl.party);
    const feralCount = crawl.party.filter((p) => p.isFeral).length;
    const sentCount = crawl.party.length - feralCount;
    const scrap = (crawl.stash || []).filter((it) => it.role === "resource");
    const gear = (crawl.stash || []).filter((it) => it.role !== "resource");
    const starvingSoon = crawl.food <= 4 || (crawl.food / Math.max(1, crawl.party.length)) < 1.3;
    const criticalFood = crawl.food <= 1;
    const opts = [];
    const pen = (k) => countRecent(loopTracker, k) * 52;

    if (safe && st && st.ownerFacId !== (crawl.joinedFaction || fId) && hpPct >= 0.42) {
      const vAvail = typeof st.vStock === "number" ? st.vStock : 60;
      const fAvail = typeof st.foodStock === "number" ? st.foodStock : 45;
      const hasLoot = vAvail >= 16 || fAvail >= 14;
      const contested = !!(window.RPTSettlements && window.RPTSettlements.isSettlementContested && window.RPTSettlements.isSettlementContested(crawl, st));
      const chaosBonus = (st.siege ? 26 : 0) + (st.blockadedBy ? 18 : 0) + (contested ? 18 : 0);
      const desperate = (crawl.food <= 2 || (crawl.fuel <= 1 && crawl.creds < 18));
      const weakTarget = (st.militia || 40) <= 38;
      const richTarget = vAvail >= 65 || fAvail >= 55;

      let canRaid = false, raidBase = 0, reasonTag = "Opportunistic raid";
      if (hasLoot) {
        if (isMod) { canRaid = true; raidBase = 112; reasonTag = contested || st.siege ? "Warband pillage" : "Sustained raid"; }
        else if (g.id === "violent") { canRaid = true; raidBase = 76; reasonTag = st.siege ? "Sacking besieged town" : "Violent raid"; }
        else if (g.id === "greedy" && (richTarget && (weakTarget || contested || st.siege))) { canRaid = true; raidBase = 58; reasonTag = "Greedy plunder"; }
        else if (g.id === "lustful" && weakTarget && (contested || st.siege || Math.random() < 0.25)) { canRaid = true; raidBase = 40; reasonTag = "Weak-gate raid"; }
        else if (g.id === "survive" && desperate) { canRaid = true; raidBase = 74; reasonTag = "Desperation raid"; }
        else if (chaosBonus >= 18 && weakTarget && Math.random() < 0.35) { canRaid = true; raidBase = 44; reasonTag = "Contested harassment"; }
      }
      if (canRaid) {
        const k = `raid:${st.col},${st.row}`;
        const rPen = isMod ? countRecent(loopTracker, k) * 16 : countRecent(loopTracker, k) * 42;
        const lootBoost = Math.min(28, (vAvail * 0.14) + (fAvail * 0.12));
        opts.push({ type: "raid_village", key: k, score: raidBase + chaosBonus + lootBoost + jitter(14) - rPen, reason: `${reasonTag} at ${st.name}` });
      }
    }

    if (st && st.siege && hpPct >= 0.44) {
      const k = `defend:${st.col},${st.row}`;
      opts.push({ type: "defend_siege", key: k, score: (96 * Math.max(w.kills, w.invest)) + jitter(10) - pen(k), reason: `Breaking siege at ${st.name}` });
    }
    const wbHere = (crawl.warbands || []).find((x) => !x.defeated && x.col === curTile.col && x.row === curTile.row);
    if (wbHere && (isMod || g.id === "violent" || hpPct >= 0.62)) {
      const k = `wb:${wbHere.id}`;
      opts.push({ type: "hunt_warband", wbId: wbHere.id, key: k, score: (78 * w.kills) + (isMod ? 42 : g.id === "violent" ? 30 : 0) + jitter(12) - pen(k), reason: `Engaging ${wbHere.leaderName}'s warband` });
    }
    if (safe && st && st.improvement && (st.improvement.storedV > 0 || st.improvement.storedFood > 0 || st.improvement.storedGifts?.length > 0)) {
      const k = `col:${st.col},${st.row}`;
      opts.push({ type: "collect_here", key: k, score: 112 * w.creds + jitter(6) - pen(k), reason: `Collecting profits at ${st.name}` });
    }
    if (safe && st && window.RPTSettlements) {
      const impId = pickInvestmentForGoal(st, g.id, fId);
      const nextT = st.improvement ? st.improvement.tier + 1 : 1;
      const tCost = impId ? window.RPTSettlements.IMPROVEMENTS[impId].tiers[nextT - 1]?.cost : 9999;
      if (impId && !criticalFood && crawl.creds >= tCost && (!isMod || st.ownerFacId === fId)) {
        const k = `inv:${st.col},${st.row}:${impId}:${nextT}`;
        opts.push({ type: "invest", impId, key: k, score: (90 * w.invest) + (g.id === "lustful" && impId === "brothel" ? 52 : 0) + jitter(12) - pen(k), reason: `Investing in ${window.RPTSettlements.IMPROVEMENTS[impId].name} T${nextT}` });
      }
      if (!crawl.joinedFaction && (st.improvement || crawl.day >= 2 || (isMod && st.ownerFacId === fId))) {
        const k = `join:${st.ownerFacId}`;
        opts.push({ type: "join_faction", facId: st.ownerFacId, key: k, score: 62 * (g.id === "greedy" ? 1.4 : 1.1) + jitter(10) - pen(k), reason: `Joining ${st.ownerFacName}` });
      }
      const badUnit = crawl.party.findIndex((p) => p.hp / Math.max(1, p.maxHp) < 0.46);
      if (badUnit >= 0 && crawl.party.length > 2 && st.garrison.length < 4 && (g.id === "survive" || g.id === "lustful")) {
        const k = `gar:${st.col},${st.row}:${badUnit}`;
        opts.push({ type: "garrison_heal", idx: badUnit, key: k, score: 80 * w.survival + jitter(8) - pen(k), reason: `Garrisoning ${crawl.party[badUnit].name} to heal` });
      }
      const healthyGar = st.garrison.findIndex((p) => p.hp >= p.maxHp * 0.85);
      if (healthyGar >= 0 && crawl.party.length < 6) {
        const k = `pull:${st.col},${st.row}:${healthyGar}`;
        opts.push({ type: "pull_garrison", idx: healthyGar, key: k, score: 68 * w.recruits + jitter(8) - pen(k), reason: `Pulling healed warden ${st.garrison[healthyGar].name}` });
      }
    }

    if (safe && scrap.length > 0) {
      const k = `sell:${curTile.col},${curTile.row}`;
      opts.push({ type: "sell_scrap", key: k, score: (58 + scrap.length * 14) * w.creds + (starvingSoon ? 38 : 0) + jitter(10) - pen(k), reason: `Cashing ${scrap.length} scrap` });
    }
    if (gear.length > 0 && crawl.party.some((p) => !p.isFeral)) {
      const k = `equip:${curTile.col},${curTile.row}:${gear.length}`;
      opts.push({ type: "auto_equip", key: k, score: (60 + gear.length * 12) * w.gear + jitter(8) - pen(k), reason: "Equipping & trading stash upgrades" });
    }

    const restThresh = isMod ? 0.48 : g.id === "violent" ? 0.62 : g.id === "survive" ? 0.74 : 0.68;
    if (crawl.food >= 2 && hpPct < restThresh && (crawl.food >= 5 || hpPct < 0.48)) {
      const k = `rest:${curTile.col},${curTile.row}`;
      opts.push({ type: "rest", key: k, score: ((1 - hpPct) * 122 * w.survival) + (hpPct < 0.44 ? 65 : 0) + jitter(8) - pen(k), reason: `Resting (${Math.round(hpPct * 100)}% HP, ${crawl.food} food)` });
    }
    if (safe && crawl.creds >= 18 && (crawl.fuel < 8 || crawl.food < 9 || starvingSoon)) {
      const k = `sup:${curTile.col},${curTile.row}`;
      opts.push({ type: "buy_sup", key: k, score: (criticalFood ? 190 : starvingSoon ? 132 : crawl.fuel <= 3 ? 90 : 40) * Math.max(1.0, w.survival * 0.75) + jitter(6) - pen(k), reason: "Restocking Fuel & Food" });
    }
    if (safe && crawl.party.length < 6 && crawl.creds >= 35 && (!criticalFood || g.id === "lustful" || isMod)) {
      const k = `rec:${curTile.col},${curTile.row}:${crawl.party.length}`;
      const modBonus = isMod && crawl.party.length < 6 ? 46 : 0;
      opts.push({ type: "recruit", key: k, score: (34 + (6 - crawl.party.length) * 18) * w.recruits + modBonus + jitter(10) - pen(k), reason: `Hiring crew (${crawl.party.length}/6)` });
    }
    if (safe && feralCount > 0 && sentCount >= 1 && crawl.creds >= 35 && (g.id === "lustful" || fId === "vaster")) {
      const k = `tferal:${curTile.col},${curTile.row}`;
      opts.push({ type: "trade_feral", key: k, score: (62 + feralCount * 22) * w.purgeFerals + jitter(12) - pen(k), reason: "Trading feral beast for humanoid" });
    }
    if (safe && crawl.creds >= 48 && !criticalFood && Math.random() < 0.85) {
      const k = `bgear:${curTile.col},${curTile.row}:${crawl.creds}`;
      opts.push({ type: "buy_gear", key: k, score: (42 + (crawl.creds - 40) * 0.5) * w.gear + jitter(12) - pen(k), reason: "Buying hardware" });
    }
    if (!curTile.cleared && (safe ? Math.random() < 0.7 : true)) {
      const k = `fight:${curTile.col},${curTile.row}`;
      const brokeBoost = crawl.creds < 55 ? 55 : 0;
      const ruinBoost = (fId === "lurkers" && curTile.nodeType === "ruin") ? 28 : 0;
      const xpHunt = (g.id === "greedy") ? 18 : 0;
      opts.push({
        type: "enter_skirmish",
        key: k,
        score: ((safe ? 42 : curTile.nodeType === "ruin" ? 64 : 44) * w.kills) + brokeBoost + ruinBoost + xpHunt + (hpPct < 0.42 ? -75 : hpPct < 0.58 ? -20 : 0) + (criticalFood ? 34 : 0) + jitter(12) - pen(k),
        reason: safe ? "Contract skirmish" : `Sweeping ${curTile.name || "sector"}`
      });
    }

    for (const nb of neighbors) {
      const k = `travel:${nb.col},${nb.row}`;
      let sc = 24 + jitter(14) - pen(k);
      const isHub = ["highrise", "outpost", "dock"].includes(nb.nodeType);
      const nSt = crawl.settlements?.[`${nb.col},${nb.row}`];
      if (isHub) {
        if (hpPct < 0.55 || crawl.fuel <= 4 || starvingSoon) sc += (criticalFood ? 105 : 64) * w.survival;
        if (scrap.length > 0) sc += 34 * w.creds;
        if (nSt?.siege) sc += 48 * w.kills;
        if (isMod && nSt && nSt.ownerFacId !== fId && (nSt.foodStock === undefined || nSt.foodStock > 10)) sc += 56;
        if (g.id === "lustful" && nb.nodeType === "highrise") sc += 25;
        if (fId === "frozen" && nb.nodeType === "dock") sc += 22;
      } else if (nb.nodeType === "ruin" && !nb.cleared) {
        sc += 34 * w.risk + 22 * w.kills + 18 * w.creds + (fId === "lurkers" ? 24 : 0);
        if (hpPct < 0.48) sc -= 46 * w.survival;
      } else if (!nb.cleared) {
        sc += 20 * w.kills + 14 * w.creds;
      } else {
        sc -= 14;
      }
      if (fId === "frozen" && nb.biome === "frozen") sc += 14;
      if (!nb.visited) sc += 18;
      opts.push({ type: "travel", col: nb.col, row: nb.row, key: k, score: sc, reason: `Moving to ${nb.name || nb.biome}` });
    }

    opts.sort((a, b) => b.score - a.score);
    let chosen = isOscillating(loopTracker)
      ? (opts.find((o) => countRecent(loopTracker, o.key) === 0) || opts[0])
      : ((opts.length > 1 && Math.random() < 0.22) ? opts[1] : opts[0]);
    chosen = chosen || { type: "rest", key: `rest:${curTile.col},${curTile.row}`, reason: "Holding camp" };
    recordChoice(loopTracker, chosen.key);
    return chosen;
  }

  const violentAffirmation = (kills, won) => (!won && kills <= 0) ? "" : pick(VIOLENT_AFFIRMATIONS);

  function scoreCombatTile(params) {
    const {
      t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount,
      dex, con, isCold, nearWarmth, hasHook, hasSniper, climbRisk
    } = params;
    const hp = typeof hpPct === "number" ? hpPct : 1;
    const uDex = typeof dex === "number" ? dex : 5;
    const uCon = typeof con === "number" ? con : 5;
    if (impulsive) return -distToFoe + Math.random() * 8 - (repeatCount || 0) * 12;

    const isMod = !!params.isModredite || goalId === "violent";
    let rangePref = optRange;
    if (personality === "brawler" || isMod) rangePref = Math.max(1, optRange - 4);
    if (personality === "sniper" || hasSniper || (goalId === "survive" && hp < 0.7)) rangePref = optRange + 2;

    const adrMode = params.adrenalMode || "";
    const emp = getEmpathyMult(personality);
    let adrenalBias = 0;
    if (adrMode === "fight" || isMod) {
      rangePref = Math.max(1, rangePref - 3);
      adrenalBias = Math.max(0, 20 - distToFoe) * (1.3 * emp) + (isMod ? 8 : 0);
    } else if (adrMode === "flight") {
      rangePref = optRange + 4;
      adrenalBias = (cover * 2.5 * emp) + Math.min(10, distToFoe) * 0.6;
    }

    const tZ = typeof params.targetZ === "number" ? params.targetZ : 0;
    const zAdv = t.z - tZ;
    const zWeight = (hasSniper || personality === "sniper") ? (smart ? 4.4 : 2.6) : (smart ? 2.4 : 1.2);
    const perchBonus = (zAdv >= 4 ? (hasSniper ? 22 : 12) : zAdv >= 2 ? (hasSniper ? 12 : 6) : 0) + (zAdv <= -4 ? -12 : 0);
    const ladderBonus = (params.isLadder && zAdv < 4) ? (smart ? 9 : 4) : 0;
    const bridgeBonus = (params.isBridge && hasLoS) ? (smart ? 7 : 3) : 0;
    const zipBonus = (params.isZipline && smart) ? 8 : 0;
    const doorBonus = (params.isDoor && !hasLoS) ? 12 : 0;
    const shoveBonus = (params.foeNearDrop && distToFoe <= 4) ? (smart ? 18 : 8) : 0;

    // Thermal sliding scale (-100 Cold Lover <-> +100 Fire Lover)!
    const tPref = typeof params.thermalPref === "number" ? params.thermalPref : 0;
    let thermalScore = 0;
    if (params.nearFire && t.hz !== 1) {
      if (tPref > 15) thermalScore += (tPref / 100) * 20;
      else if (tPref < -15) thermalScore -= (Math.abs(tPref) / 100) * 48; // Cold lovers flee flames!
    }
    if (isCold && tPref < -15) thermalScore += (Math.abs(tPref) / 100) * 10;

    // Reward movement! Running / momentum gets bonus for actually covering ground instead of shuffling 1 hex.
    const moveSteps = params.moveSteps || 0;
    const moveReward = (params.isRunning || isMod || adrMode === "fight")
      ? Math.min(18, moveSteps * 2.2)
      : Math.min(8, moveSteps * 1.1);

    const isJammed = !!params.isJammed;
    const jamLootBonus = (isJammed && (params.hasLootDrop || t.kind === 6)) ? 32 : 0;

    const crushDist = typeof params.crushDist === "number" ? params.crushDist : 99;
    const crushBonus = (crushDist <= 2) ? (goalId === "lustful" || personality === "pack" || personality === "mercy" ? 16 : 10) : (crushDist <= 5 ? 3 : 0);
    const greedyXp = (personality === "greedy" || goalId === "greedy") ? ((hasLoS ? 6 : 0) + (crushDist <= 2 ? 6 : 0) + ((t.kind === 6 || params.hasLootDrop) ? 14 : 0)) : 0;
    const soundBonus = (!hasLoS && typeof params.distToSound === "number") ? -params.distToSound * 0.9 : 0;

    const threatened = !!params.threatened;
    const isBrawler = personality === "brawler" || personality === "bold" || isMod || adrMode === "fight";
    const isCoverLover = !isMod && (personality === "cautious" || personality === "sniper" || goalId === "survive" || adrMode === "flight");
    const covMult = threatened ? (isCoverLover ? (smart ? 6.8 : 4.0) : isBrawler ? (smart ? 3.5 : 1.8) : (smart ? 5.2 : 2.8)) : 1.1;
    const exposedPen = (threatened && cover <= 0 && !params.isBridge) ? (isCoverLover ? -24 : isBrawler ? -8 : -16) : 0;

    const _stag = params.stagnation || 0;
    const _camp = params.campTurns || 0;
    const engageDrive = !hasLoS ? (-distToFoe * (1.85 + _stag * 0.9 + _camp * 0.6 + (isMod ? 0.6 : 0))) : (-Math.abs(distToFoe - rangePref) * 1.15);
    const campHoldPen = params.isCurTile ? -((_camp * 22) + (_stag * 18) + (!hasLoS ? 14 : 0) + (isMod ? 14 : 0)) : 0;

    let sc = engageDrive + campHoldPen + moveReward + thermalScore + soundBonus + adrenalBias + crushBonus + greedyXp + jamLootBonus - Math.abs(distToFoe - rangePref) * 0.4 + (Math.min(12, t.z) * zWeight * 0.65) + perchBonus + ladderBonus + bridgeBonus + zipBonus + doorBonus + shoveBonus + (cover * covMult) + exposedPen;

    if (climbRisk && climbRisk > 0) {
      const climbEdge = uDex - climbRisk;
      sc += climbEdge >= 1 ? 4 : (climbEdge * (smart ? 4.5 : 1.8));
    }
    if (isCold && !params.nearFire && tPref >= 0 && uCon <= 4) sc -= 4;
    if (hasHook && t.z >= 2 && hasLoS) sc += 10;

    if (t.moveCost && t.moveCost >= 1.8) sc -= smart ? 5 : 2;
    if (t.kind === 6 || params.hasLootDrop) sc += (goalId === "greedy" || personality === "scavenger") ? 20 : 10;
    if (t.hz === 1 || t.kind === 4) sc -= smart ? 44 : 16;
    if (t.hz === 2) sc -= smart ? 30 : 12;
    if (t.hz === 3) sc += t.sameSide ? 8 : -16;
    if (hasLoS) sc += (smart ? 20 : 12) + (goalId === "survive" && hp >= 0.65 ? 6 : 0);
    if (isMod) sc += hp < 0.35 ? (cover * 2.0 + Math.min(8, distToFoe) * 0.45) : Math.max(0, 16 - distToFoe) * 0.85;
    else if (personality === "bold") sc += Math.max(0, 14 - distToFoe) * 0.55;
    if ((goalId === "survive" && hp < 0.65) || personality === "cautious") sc += Math.min(10, distToFoe) * 0.35 + cover * 1.5;
    return sc - (repeatCount || 0) * 14 + Math.random() * (smart ? 0.5 : 2.6);
  }

  window.RPTWeights = {
    GOALS,
    PERSONALITY_BIAS,
    EMPATHETIC_SET,
    getEmpathyMult,
    scoreWeaponForUnit,
    createLoopTracker,
    recordChoice,
    countRecent,
    isOscillating,
    rollSquadGoal,
    shouldUnitHealNow,
    decideOverworldAction,
    violentAffirmation,
    scoreCombatTile
  };
})();