// games/radiopunk-tactics/js/ai_weights.js
// Conquest-aware weight engine: Lust/Greed core kept, Violent self-preserves, Survive invests/eats/hires, loop breaker included
(function () {
  const GOALS = {
    1: { id: "greedy",  label: "Greedy",  desc: "Chases coin, high-value investments, tax dodges & gear.", w: { creds: 1.8, gear: 1.6, recruits: 0.4, purgeFerals: 0.2, kills: 0.7, survival: 0.75, risk: 1.2, invest: 1.75 } },
    2: { id: "lustful", label: "Lustful", desc: "Builds big humanoid crew, chases brothels & stations couriers.", w: { creds: 0.9, gear: 0.8, recruits: 2.2, purgeFerals: 2.0, kills: 0.6, survival: 1.0, risk: 0.85, invest: 1.4 } },
    3: { id: "violent", label: "Violent", desc: "Hunts warbands & sieges, thrives on kill affirmation, patches critical HP.", w: { creds: 0.6, gear: 1.0, recruits: 0.8, purgeFerals: 0.0, kills: 2.3, survival: 0.72, risk: 1.45, invest: 0.4 } },
    4: { id: "survive", label: "Survive", desc: "Heavy investor, guards food/HP, garrisons wounded, commits when healthy.", w: { creds: 0.95, gear: 1.1, recruits: 1.35, purgeFerals: 0.1, kills: 0.95, survival: 2.05, risk: 0.65, invest: 2.0 } },
  };
  const VIOLENT_AFFIRMATIONS = ["GOOD KILL. KEEP MOVING.", "RED ON THE CONCRETE. WORTH IT.", "ANOTHER ONE OFF THE BOARD.", "THEY SHOULD'VE STAYED IN THE SUMP.", "BLOOD PAID FOR THE WALK.", "LEDGER SAYS: CLEAN SWEEP."];
  const PERSONALITY_BIAS = {
    greedy: { greedy: 0.7, lustful: 0, violent: 0.1, survive: 0.1 }, bold: { greedy: 0.1, lustful: 0.1, violent: 0.6, survive: -0.2 },
    cautious: { greedy: 0.1, lustful: 0, violent: -0.2, survive: 0.8 }, scavenger: { greedy: 0.6, lustful: 0, violent: 0, survive: 0.3 },
    brawler: { greedy: 0, lustful: 0.2, violent: 0.7, survive: -0.1 }, sniper: { greedy: 0.1, lustful: 0, violent: 0.2, survive: 0.6 },
    pack: { greedy: 0, lustful: 0.7, violent: 0.2, survive: 0.2 }, zealot: { greedy: -0.1, lustful: 0.1, violent: 0.6, survive: 0.1 },
    mercy: { greedy: -0.1, lustful: 0.5, violent: -0.2, survive: 0.5 },
  };
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const jitter = (m) => (Math.random() - 0.5) * m;

  const createLoopTracker = (maxH) => ({ hist: [], max: maxH || 10 });
  const countRecent = (tr, k) => (!tr || !tr.hist) ? 0 : tr.hist.reduce((n, x) => n + (x === k ? 1 : 0), 0);
  const recordChoice = (tr, k) => { if (!tr || !tr.hist) return; tr.hist.push(k); while (tr.hist.length > tr.max) tr.hist.shift(); };
  const isOscillating = (tr) => { if (!tr || tr.hist.length < 4) return false; const h = tr.hist, l = h.length; return (h[l - 1] === h[l - 3] && h[l - 2] === h[l - 4]) || countRecent(tr, h[l - 1]) >= 3; };
  const avgHpRatio = (party) => (!party || !party.length) ? 0 : party.reduce((a, p) => a + (p.hp / Math.max(1, p.maxHp)), 0) / party.length;
  const shouldUnitHealNow = (u, gId) => (!u || u.hp <= 0) ? false : (u.hp / Math.max(1, u.maxHp)) <= (gId === "violent" ? 0.42 : gId === "survive" ? 0.62 : 0.48);

  function rollSquadGoal(facId, party) {
    const scores = { 1: 1, 2: 1, 3: 1, 4: 1 }, die = 1 + ((Math.random() * 4) | 0); scores[die] += 1.9;
    if (facId === "scavs") scores[1] += 0.9; if (facId === "firstman") scores[4] += 0.8;
    if (facId === "vaster" || facId === "mutants") scores[3] += 0.65; if (facId === "saurians") scores[2] += 0.7;
    for (const p of (party || [])) { const b = PERSONALITY_BIAS[p.personality] || {}; scores[1] += b.greedy || 0; scores[2] += b.lustful || 0; scores[3] += b.violent || 0; scores[4] += b.survive || 0; }
    let bestId = die, bestSc = -999; for (const k of [1, 2, 3, 4]) { const sc = scores[k] + Math.random() * 0.65; if (sc > bestSc) { bestSc = sc; bestId = k; } }
    return { die, ...GOALS[bestId], scores };
  }

  function pickInvestmentForGoal(st, goalId) {
    const ST = window.RPTSettlements; if (!ST) return null;
    if (st.improvement) return st.improvement.tier < 3 ? st.improvement.id : null;
    const allowed = ST.allowedTypesFor(st.nodeType).map((x) => x.id);
    const prefs = goalId === "lustful" ? ["brothel", "courier_station", "tannery"]
      : goalId === "greedy" ? ["machinery", "brothel", "forge", "courier_station"]
      : goalId === "survive" ? ["fishery", "courier_station", "tannery", "forge"]
      : ["forge", "machinery", "courier_station"];
    return prefs.find((id) => allowed.includes(id)) || allowed[0] || null;
  }

  function decideOverworldAction(crawl, neighbors, curTile, itemValFn, loopTracker) {
    const g = crawl.goal || GOALS[4], w = g.w;
    const safe = ["highrise", "outpost", "dock"].includes(curTile.nodeType);
    const st = crawl.settlements?.[`${curTile.col},${curTile.row}`] || null;
    const hpPct = avgHpRatio(crawl.party);
    const feralCount = crawl.party.filter((p) => p.isFeral).length;
    const sentCount = crawl.party.length - feralCount;
    const scrap = (crawl.stash || []).filter((it) => it.role === "resource");
    const gear = (crawl.stash || []).filter((it) => it.role !== "resource");
    const starvingSoon = crawl.food <= 3 || (crawl.food / Math.max(1, crawl.party.length)) < 1.2;
    const criticalFood = crawl.food <= 1;
    const opts = [], pen = (k) => countRecent(loopTracker, k) * 55;

    // Conquest actions: Defend siege, Join faction, Invest, Garrison/Withdraw, Hunt Warband
    if (st && st.siege && hpPct >= 0.45) {
      const k = `defend:${st.col},${st.row}`;
      opts.push({ type: "defend_siege", key: k, score: (95 * Math.max(w.kills, w.invest)) + jitter(10) - pen(k), reason: `Breaking siege at ${st.name}` });
    }
    const wbHere = (crawl.warbands || []).find((x) => !x.defeated && x.col === curTile.col && x.row === curTile.row);
    if (wbHere && (g.id === "violent" || hpPct >= 0.65)) {
      const k = `wb:${wbHere.id}`;
      opts.push({ type: "hunt_warband", wbId: wbHere.id, key: k, score: (75 * w.kills) + (g.id === "violent" ? 35 : 0) + jitter(12) - pen(k), reason: `Engaging ${wbHere.leaderName}'s warband` });
    }
    if (safe && st && st.improvement && (st.improvement.storedV > 0 || st.improvement.storedFood > 0 || st.improvement.storedGifts?.length > 0)) {
      const k = `col:${st.col},${st.row}`;
      opts.push({ type: "collect_here", key: k, score: 110 * w.creds + jitter(6) - pen(k), reason: `Collecting profits at ${st.name}` });
    }
    if (safe && st && window.RPTSettlements) {
      const impId = pickInvestmentForGoal(st, g.id);
      const nextT = st.improvement ? st.improvement.tier + 1 : 1;
      const tCost = impId ? window.RPTSettlements.IMPROVEMENTS[impId].tiers[nextT - 1]?.cost : 9999;
      if (impId && !criticalFood && crawl.creds >= tCost) {
        const k = `inv:${st.col},${st.row}:${impId}:${nextT}`;
        opts.push({ type: "invest", impId, key: k, score: (92 * w.invest) + (g.id === "lustful" && impId === "brothel" ? 55 : 0) + jitter(12) - pen(k), reason: `Investing in ${window.RPTSettlements.IMPROVEMENTS[impId].name} T${nextT}` });
      }
      if (!crawl.joinedFaction && (st.improvement || crawl.day >= 2 || (g.id === "violent" && Math.random() < 0.55))) {
        const k = `join:${st.ownerFacId}`;
        opts.push({ type: "join_faction", facId: st.ownerFacId, key: k, score: 62 * (g.id === "greedy" ? 1.4 : 1.1) + jitter(10) - pen(k), reason: `Joining ${st.ownerFacName} (${g.id === "greedy" ? "dodge taxes" : "start war"})` });
      }
      // Station critically wounded units as garrison wardens to heal safely!
      const badUnit = crawl.party.findIndex((p) => p.hp / Math.max(1, p.maxHp) < 0.48);
      if (badUnit >= 0 && crawl.party.length > 2 && st.garrison.length < 4 && (g.id === "survive" || g.id === "lustful")) {
        const k = `gar:${st.col},${st.row}:${badUnit}`;
        opts.push({ type: "garrison_heal", idx: badUnit, key: k, score: 78 * w.survival + jitter(10) - pen(k), reason: `Garrisoning ${crawl.party[badUnit].name} to heal` });
      }
      // Pull healthy wardens back out when party has room
      const healthyGar = st.garrison.findIndex((p) => p.hp >= p.maxHp * 0.85);
      if (healthyGar >= 0 && crawl.party.length < 6) {
        const k = `pull:${st.col},${st.row}:${healthyGar}`;
        opts.push({ type: "pull_garrison", idx: healthyGar, key: k, score: 64 * w.recruits + jitter(8) - pen(k), reason: `Pulling healed warden ${st.garrison[healthyGar].name}` });
      }
    }

    if (safe && scrap.length > 0) { const k = `sell:${curTile.col},${curTile.row}`; opts.push({ type: "sell_scrap", key: k, score: (55 + scrap.length * 14) * w.creds + (starvingSoon ? 35 : 0) + jitter(10) - pen(k), reason: `Cashing ${scrap.length} scrap` }); }
    if (gear.length > 0 && crawl.party.some((p) => !p.isFeral)) { const k = `equip:${curTile.col},${curTile.row}:${gear.length}`; opts.push({ type: "auto_equip", key: k, score: (52 + gear.length * 10) * w.gear + jitter(8) - pen(k), reason: "Equipping stash upgrades" }); }

    const restThresh = g.id === "violent" ? 0.65 : g.id === "survive" ? 0.72 : 0.68;
    if (crawl.food >= 2 && hpPct < restThresh && (crawl.food >= 5 || hpPct < 0.50)) {
      const k = `rest:${curTile.col},${curTile.row}`;
      opts.push({ type: "rest", key: k, score: ((1 - hpPct) * 120 * w.survival) + (g.id === "violent" && hpPct < 0.45 ? 65 : 0) + (hpPct < 0.48 ? 50 : 0) + jitter(8) - pen(k), reason: `Resting (${Math.round(hpPct * 100)}% HP, ${crawl.food} food)` });
    }
    if (safe && crawl.creds >= 18 && (crawl.fuel < 8 || crawl.food < 8 || starvingSoon)) {
      const k = `sup:${curTile.col},${curTile.row}`;
      opts.push({ type: "buy_sup", key: k, score: (criticalFood ? 180 : starvingSoon ? 120 : crawl.fuel <= 3 ? 85 : 38) * Math.max(1.0, w.survival * 0.75) + jitter(6) - pen(k), reason: `Restocking Fuel & Food` });
    }
    if (safe && crawl.party.length < 6 && crawl.creds >= 35 && (!criticalFood || g.id === "lustful")) {
      const k = `rec:${curTile.col},${curTile.row}:${crawl.party.length}`;
      opts.push({ type: "recruit", key: k, score: (32 + (6 - crawl.party.length) * 16) * w.recruits + (g.id === "survive" && crawl.party.length < 4 ? 55 : 0) + jitter(10) - pen(k), reason: `Hiring crew (${crawl.party.length}/6)` });
    }
    if (safe && feralCount > 0 && sentCount >= 1 && crawl.creds >= 35 && g.id === "lustful") {
      const k = `tferal:${curTile.col},${curTile.row}`; opts.push({ type: "trade_feral", key: k, score: (65 + feralCount * 22) * w.purgeFerals + jitter(14) - pen(k), reason: "Trading out feral beast for humanoid" });
    }
    if (safe && crawl.creds >= 48 && !criticalFood && Math.random() < 0.8) {
      const k = `bgear:${curTile.col},${curTile.row}:${crawl.creds}`; opts.push({ type: "buy_gear", key: k, score: (40 + (crawl.creds - 40) * 0.5) * w.gear + jitter(14) - pen(k), reason: "Buying hardware" });
    }
    if (!curTile.cleared && (safe ? Math.random() < 0.68 : true)) {
      const k = `fight:${curTile.col},${curTile.row}`;
      const brokeBoost = crawl.creds < 55 ? 55 : 0;
      const violentCool = (g.id === "violent" && hpPct < 0.68) ? -45 : 0;
      opts.push({ type: "enter_skirmish", key: k, score: ((safe ? 42 : curTile.nodeType === "ruin" ? 62 : 42) * w.kills) + brokeBoost + violentCool + (hpPct < 0.42 ? -75 : hpPct < 0.60 ? -22 : 0) + (g.id === "survive" && hpPct >= 0.68 ? 28 : 0) + (criticalFood ? 36 : 0) + jitter(12) - pen(k), reason: safe ? "Contract skirmish" : `Sweeping ${curTile.name || "sector"}` });
    }

    for (const nb of neighbors) {
      const k = `travel:${nb.col},${nb.row}`; let sc = 24 + jitter(14) - pen(k);
      const isHub = ["highrise", "outpost", "dock"].includes(nb.nodeType);
      const nSt = crawl.settlements?.[`${nb.col},${nb.row}`];
      if (isHub) {
        if (hpPct < 0.55 || crawl.fuel <= 4 || starvingSoon) sc += (criticalFood ? 95 : 58) * w.survival;
        if (scrap.length > 0) sc += 32 * w.creds;
        if (nSt?.siege) sc += 45 * w.kills;
        if (g.id === "lustful" && nb.nodeType === "highrise") sc += 25;
      } else if (nb.nodeType === "ruin" && !nb.cleared) { sc += 34 * w.risk + 22 * w.kills + 18 * w.creds; if (hpPct < 0.48) sc -= 46 * w.survival; }
      else if (!nb.cleared) sc += 20 * w.kills + 14 * w.creds;
      else sc -= 14;
      if (!nb.visited) sc += 18;
      opts.push({ type: "travel", col: nb.col, row: nb.row, key: k, score: sc, reason: `Moving to ${nb.name || nb.biome}` });
    }

    opts.sort((a, b) => b.score - a.score);
    let chosen = isOscillating(loopTracker) ? (opts.find((o) => countRecent(loopTracker, o.key) === 0) || opts[0]) : ((opts.length > 1 && Math.random() < 0.24) ? opts[1] : opts[0]);
    chosen = chosen || { type: "rest", key: `rest:${curTile.col},${curTile.row}`, reason: "Holding camp" };
    recordChoice(loopTracker, chosen.key);
    return chosen;
  }

  const violentAffirmation = (kills, won) => (!won && kills <= 0) ? "" : pick(VIOLENT_AFFIRMATIONS);

  function scoreCombatTile(params) {
    const { t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount } = params;
    const hp = typeof hpPct === "number" ? hpPct : 1;
    if (impulsive) return -distToFoe + Math.random() * 8 - (repeatCount || 0) * 12;
    let rangePref = optRange;
    if (personality === "brawler") rangePref = Math.max(1, optRange - 4);
    if (personality === "sniper" || (goalId === "survive" && hp < 0.7)) rangePref = optRange + 2;
    let sc = -Math.abs(distToFoe - rangePref) * 1.15 + t.z * (smart ? 3.2 : 1.1) + cover * (smart ? 3.1 : 1.35);
    if (t.kind === 6) sc += (goalId === "greedy" || personality === "scavenger") ? 18 : 8;
    if (t.hz === 1 || t.kind === 4) sc -= smart ? 44 : 16;
    if (t.hz === 2) sc -= smart ? 30 : 12;
    if (t.hz === 3) sc += t.sameSide ? 8 : -16;
    if (hasLoS) sc += (smart ? 7 : 3) + (goalId === "survive" && hp >= 0.65 ? 5 : 0);
    if (goalId === "violent") sc += hp < 0.42 ? (cover * 2.4 + Math.min(8, distToFoe) * 0.45) : Math.max(0, 12 - distToFoe) * 0.55;
    else if (personality === "bold") sc += Math.max(0, 12 - distToFoe) * 0.5;
    if ((goalId === "survive" && hp < 0.65) || personality === "cautious") sc += Math.min(10, distToFoe) * 0.35 + cover * 1.5;
    return sc - (repeatCount || 0) * 14 + Math.random() * (smart ? 0.5 : 2.6);
  }

  window.RPTWeights = {
    GOALS, PERSONALITY_BIAS, createLoopTracker, recordChoice, countRecent, isOscillating,
    rollSquadGoal, shouldUnitHealNow, decideOverworldAction, violentAffirmation, scoreCombatTile,
  };
})();