// games/radiopunk-tactics/js/ai_weights.js
// Weight engine for Overworld Auto-Runner (1d4 goals + personalities) & Combat AI decisions
(function () {
  const GOALS = {
    1: {
      id: "greedy", label: "Greedy", desc: "Chases Vredits, high-value gear, scrap sales, and rich Ruins.",
      w: { creds: 1.8, gear: 1.6, recruits: 0.4, purgeFerals: 0.2, kills: 0.7, survival: 0.7, risk: 1.2 },
    },
    2: {
      id: "lustful", label: "Lustful", desc: "Builds a crowded humanoid crew, trading out feral beasts over time.",
      w: { creds: 0.9, gear: 0.8, recruits: 2.2, purgeFerals: 2.0, kills: 0.6, survival: 1.0, risk: 0.85 },
    },
    3: {
      id: "violent", label: "Violent", desc: "Hunts fights and Ruins, thriving on kill-feed affirmation.",
      w: { creds: 0.6, gear: 1.0, recruits: 0.8, purgeFerals: 0.0, kills: 2.3, survival: 0.45, risk: 1.65 },
    },
    4: {
      id: "survive", label: "Survive", desc: "Preserves HP, fuel, and food; prefers ranged smart engagements.",
      w: { creds: 0.8, gear: 1.0, recruits: 0.7, purgeFerals: 0.1, kills: 0.35, survival: 2.2, risk: 0.35 },
    },
  };

  const VIOLENT_AFFIRMATIONS = [
    "GOOD KILL. KEEP MOVING.",
    "RED ON THE CONCRETE. WORTH IT.",
    "ANOTHER ONE OFF THE BOARD.",
    "THEY SHOULD'VE STAYED IN THE SUMP.",
    "THREE SECONDS OF SILENCE. THEN MORE.",
    "BLOOD PAID FOR THE WALK.",
    "LEDGER SAYS: CLEAN SWEEP.",
  ];

  const PERSONALITY_BIAS = {
    greedy:    { greedy: 0.7, lustful: 0.0, violent: 0.1, survive: 0.1 },
    bold:      { greedy: 0.1, lustful: 0.1, violent: 0.6, survive: -0.2 },
    cautious:  { greedy: 0.1, lustful: 0.0, violent: -0.2, survive: 0.8 },
    scavenger: { greedy: 0.6, lustful: 0.0, violent: 0.0, survive: 0.3 },
    brawler:   { greedy: 0.0, lustful: 0.2, violent: 0.7, survive: -0.1 },
    sniper:    { greedy: 0.1, lustful: 0.0, violent: 0.2, survive: 0.6 },
    pack:      { greedy: 0.0, lustful: 0.7, violent: 0.2, survive: 0.2 },
    zealot:    { greedy: -0.1, lustful: 0.1, violent: 0.6, survive: 0.1 },
    mercy:     { greedy: -0.1, lustful: 0.5, violent: -0.2, survive: 0.5 },
  };

  const pick = (a) => a[(Math.random() * a.length) | 0];
  const jitter = (mag) => (Math.random() - 0.5) * mag;

  // Roll 1d4 goal biased slightly by squad type (faction) & individual personalities
  function rollSquadGoal(facId, party) {
    const scores = { 1: 1.0, 2: 1.0, 3: 1.0, 4: 1.0 };
    // Base 1d4 primary impulse
    const die = 1 + ((Math.random() * 4) | 0);
    scores[die] += 1.9;
    // Faction leanings
    if (facId === "scavs") scores[1] += 0.9;
    if (facId === "firstman") scores[4] += 0.8;
    if (facId === "vaster") scores[3] += 0.7;
    if (facId === "mutants") scores[3] += 0.6;
    if (facId === "saurians") scores[2] += 0.7;
    // Party personalities
    for (const p of (party || [])) {
      const b = PERSONALITY_BIAS[p.personality] || {};
      scores[1] += b.greedy || 0;
      scores[2] += b.lustful || 0;
      scores[3] += b.violent || 0;
      scores[4] += b.survive || 0;
    }
    let bestId = die, bestSc = -999;
    for (const k of [1, 2, 3, 4]) {
      const sc = scores[k] + Math.random() * 0.65;
      if (sc > bestSc) { bestSc = sc; bestId = k; }
    }
    return { die, ...GOALS[bestId], scores };
  }

  function avgHpRatio(party) {
    if (!party || !party.length) return 0;
    return party.reduce((a, p) => a + (p.hp / Math.max(1, p.maxHp)), 0) / party.length;
  }

  // Decide next Overworld action with medium intelligence + medium-low randomization
  function decideOverworldAction(crawl, neighbors, curTile, itemValFn) {
    const g = crawl.goal || GOALS[4];
    const w = g.w;
    const safe = ["highrise", "outpost", "dock"].includes(curTile.nodeType);
    const hpPct = avgHpRatio(crawl.party);
    const feralCount = crawl.party.filter((p) => p.isFeral).length;
    const sentCount = crawl.party.length - feralCount;
    const scrapInStash = (crawl.stash || []).filter((it) => it.role === "resource");
    const gearInStash = (crawl.stash || []).filter((it) => it.role !== "resource");

    const opts = [];

    // 1. Sell scrap at safe hubs
    if (safe && scrapInStash.length > 0) {
      opts.push({
        type: "sell_scrap",
        score: (55 + scrapInStash.length * 14) * w.creds + jitter(14),
        reason: `Cashing ${scrapInStash.length} scrap piece(s) for Vredits`,
      });
    }

    // 2. Equip upgrades sitting in stash
    if (gearInStash.length > 0 && crawl.party.some((p) => !p.isFeral)) {
      opts.push({
        type: "auto_equip",
        score: (52 + gearInStash.length * 10) * w.gear + jitter(10),
        reason: "Swapping better gear from stash onto squad",
      });
    }

    // 3. Rest when hurting
    if (crawl.food >= 2 && hpPct < 0.85) {
      const need = (1 - hpPct) * 110;
      opts.push({
        type: "rest",
        score: need * w.survival + (hpPct < 0.5 ? 45 : 0) + jitter(12),
        reason: `Resting to recover (${Math.round(hpPct * 100)}% avg HP)`,
      });
    }

    // 4. Buy Fuel / Food supplies
    if (safe && crawl.creds >= 18 && (crawl.fuel < 8 || crawl.food < 8)) {
      const lowBonus = (crawl.fuel <= 3 || crawl.food <= 3) ? 80 : 35;
      opts.push({
        type: "buy_sup",
        score: lowBonus * Math.max(0.9, w.survival) + jitter(10),
        reason: `Restocking Fuel (${crawl.fuel}) and Food (${crawl.food})`,
      });
    }

    // 5. Recruit squadmates (Lustful loves big humanoid party!)
    if (safe && crawl.party.length < 6 && crawl.creds >= 35) {
      const emptyNeed = (6 - crawl.party.length) * 15;
      opts.push({
        type: "recruit",
        score: (30 + emptyNeed) * w.recruits + jitter(14),
        reason: `Recruiting new hand (${crawl.party.length}/6 crew)`,
      });
    }

    // 6. Lustful goal trades out feral animals for humanoids over time
    if (safe && feralCount > 0 && sentCount >= 1 && crawl.creds >= 35 && g.id === "lustful") {
      opts.push({
        type: "trade_feral",
        score: (65 + feralCount * 22) * w.purgeFerals + jitter(14),
        reason: "Trading out feral beast for a humanoid recruit",
      });
    }

    // 7. Buy gear upgrades if rich
    if (safe && crawl.creds >= 48 && Math.random() < 0.85) {
      opts.push({
        type: "buy_gear",
        score: (40 + (crawl.creds - 40) * 0.6) * w.gear + jitter(16),
        reason: "Shopping for stronger hardware",
      });
    }

    // 8. Pick a fight on current tile (Violent loves contracts/sweeps)
    if (!curTile.cleared && (safe ? Math.random() < 0.65 : true)) {
      const fightBase = safe ? 26 : (curTile.nodeType === "ruin" ? 58 : 34);
      const hpPenalty = hpPct < 0.45 ? -55 : hpPct < 0.65 ? -18 : 0;
      opts.push({
        type: "enter_skirmish",
        score: (fightBase * w.kills) + hpPenalty + (curTile.nodeType === "ruin" ? 18 * w.creds : 0) + jitter(18),
        reason: safe ? "Taking a paid contract skirmish" : `Sweeping ${curTile.name || "sector"}`,
      });
    }

    // 9. Travel to an adjacent hex
    for (const nb of neighbors) {
      let sc = 22 + jitter(16);
      const isHub = ["highrise", "outpost", "dock"].includes(nb.nodeType);
      if (isHub) {
        if (hpPct < 0.55 || crawl.fuel <= 4 || crawl.food <= 4) sc += 52 * w.survival;
        if (scrapInStash.length > 0) sc += 32 * w.creds;
        if (crawl.party.length < 5) sc += 28 * w.recruits;
      } else if (nb.nodeType === "ruin" && !nb.cleared) {
        sc += 34 * w.risk + 22 * w.kills + 18 * w.creds;
        if (hpPct < 0.5) sc -= 40 * w.survival;
      } else if (!nb.cleared) {
        sc += 18 * w.kills + 12 * w.creds;
      } else {
        sc -= 12;
      }
      if (!nb.visited) sc += 14;
      opts.push({
        type: "travel",
        col: nb.col,
        row: nb.row,
        score: sc,
        reason: `Moving to ${nb.name || nb.biome}`,
      });
    }

    opts.sort((a, b) => b.score - a.score);
    // Medium-low randomization: pick best 72% of time, else #2
    const chosen = (opts.length > 1 && Math.random() < 0.28) ? opts[1] : opts[0];
    return chosen || { type: "rest", reason: "Holding camp" };
  }

  function violentAffirmation(kills, won) {
    if (!won && kills <= 0) return "";
    return pick(VIOLENT_AFFIRMATIONS);
  }

  // Combat tile weighting incorporating goal + personality + d6 IQ roll
  function scoreCombatTile(params) {
    const { t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId } = params;
    if (impulsive) return -distToFoe + Math.random() * 8;
    let rangePref = optRange;
    if (personality === "brawler") rangePref = Math.max(1, optRange - 4);
    if (personality === "sniper" || goalId === "survive") rangePref = optRange + 2;
    let sc = -Math.abs(distToFoe - rangePref) * 1.15;
    sc += t.z * (smart ? 3.2 : 1.1);
    sc += cover * (smart ? 3.1 : 1.3);
    if (t.kind === 6) sc += (goalId === "greedy" || personality === "scavenger") ? 18 : 8;
    if (t.hz === 1 || t.kind === 4) sc -= smart ? 42 : 14;
    if (t.hz === 2) sc -= smart ? 28 : 10;
    if (t.hz === 3) sc += t.sameSide ? 7 : -16;
    if (hasLoS) sc += smart ? 6 : 2;
    if (goalId === "violent" || personality === "bold") sc += Math.max(0, 12 - distToFoe) * 0.5;
    if (goalId === "survive" || personality === "cautious") sc += Math.min(10, distToFoe) * 0.35 + cover * 1.4;
    sc += Math.random() * (smart ? 0.5 : 3.2);
    return sc;
  }

  window.RPTWeights = {
    GOALS,
    PERSONALITY_BIAS,
    rollSquadGoal,
    decideOverworldAction,
    violentAffirmation,
    scoreCombatTile,
  };
})();