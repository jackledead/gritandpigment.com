// games/radiopunk-tactics/js/settlements.js
// Viking Conquest investments, Garrisons, Hex Flower Settlement Diplomacy, Blockades & Starving Sieges
(function () {
  const IMPROVEMENTS = {
    brothel: {
      id: "brothel", name: "Pleasure Den", biomes: ["highrise", "outpost"],
      desc: "Strong Vredit trickle, vices & willing hands.",
      tiers: [
        { cost: 85,  payoutV: 14, giftRole: "vice", buildDays: 1 },
        { cost: 145, payoutV: 28, giftRole: "vice", buildDays: 2 },
        { cost: 230, payoutV: 48, giftRole: "vice", buildDays: 2 },
      ],
    },
    tannery: {
      id: "tannery", name: "Hide Tannery", biomes: ["outpost", "dock"],
      desc: "Turns beast scrap into Vredits & med supplies.",
      tiers: [
        { cost: 70,  payoutV: 11, giftRole: "heal", buildDays: 1 },
        { cost: 125, payoutV: 22, giftRole: "heal", buildDays: 2 },
        { cost: 205, payoutV: 39, giftRole: "heal", buildDays: 2 },
      ],
    },
    machinery: {
      id: "machinery", name: "Machinery Works", biomes: ["highrise", "dock"],
      desc: "Solid cash flow & periodic guns/parts.",
      tiers: [
        { cost: 110, payoutV: 17, giftRole: "gun", buildDays: 2 },
        { cost: 185, payoutV: 33, giftRole: "gun", buildDays: 2 },
        { cost: 290, payoutV: 56, giftRole: "sniper", buildDays: 3 },
      ],
    },
    forge: {
      id: "forge", name: "Scrap Forge", biomes: ["outpost"],
      desc: "Forges melee steel and reliable income.",
      tiers: [
        { cost: 90,  payoutV: 13, giftRole: "melee", buildDays: 1 },
        { cost: 160, payoutV: 26, giftRole: "melee", buildDays: 2 },
        { cost: 255, payoutV: 44, giftRole: "melee", buildDays: 2 },
      ],
    },
    fishery: {
      id: "fishery", name: "Basin Fishery", biomes: ["dock"],
      desc: "Daily food crates + coin payout.",
      tiers: [
        { cost: 65,  payoutV: 8,  giftFood: 2, buildDays: 1 },
        { cost: 115, payoutV: 16, giftFood: 4, buildDays: 1 },
        { cost: 190, payoutV: 29, giftFood: 6, buildDays: 2 },
      ],
    },
    courier_station: {
      id: "courier_station", name: "Courier Station", biomes: ["highrise", "outpost", "dock"],
      desc: "Auto-hauls remote investment profits & gifts daily.",
      tiers: [
        { cost: 95,  payoutV: 4, feePct: 0.15, buildDays: 1 },
        { cost: 160, payoutV: 9, feePct: 0.08, buildDays: 1 },
        { cost: 240, payoutV: 16, feePct: 0.0, buildDays: 2 },
      ],
    },
  };

  // 7-node Political Hex Flower [0: Chill, 1: Grow, 2: Expand Claims, 3: Pressure/Convert, 4: Blockade, 5: Launch Raid, 6: Fortify]
  const POL_FLOWER = ["chill", "grow", "expand", "convert", "blockade", "raid", "fortify"];
  const POL_LINKS = {
    0: [1, 2, 0, 6],
    1: [6, 2, 0, 3],
    2: [3, 4, 1, 5],
    3: [4, 5, 2, 0],
    4: [5, 3, 2, 6],
    5: [4, 3, 6, 1],
    6: [1, 0, 5, 2],
  };

  const TAX_RATE = 0.30;
  const settlementKey = (tile) => `${tile.col},${tile.row}`;
  const allowedTypesFor = (nodeType) => Object.values(IMPROVEMENTS).filter((im) => im.biomes.includes(nodeType));

  function initSettlements(crawl, factions) {
    crawl.settlements = crawl.settlements || {};
    for (const t of crawl.tiles) {
      if (!["highrise", "outpost", "dock"].includes(t.nodeType)) continue;
      const k = settlementKey(t);
      if (!crawl.settlements[k]) {
        const owner = factions[(t.col + t.row) % factions.length];
        crawl.settlements[k] = {
          col: t.col, row: t.row, name: t.name || k, nodeType: t.nodeType,
          ownerFacId: owner.id, ownerFacName: owner.name,
          improvement: null, garrison: [],
          militia: t.nodeType === "highrise" ? 70 : 48,
          foodStock: t.nodeType === "dock" ? 95 : t.nodeType === "highrise" ? 80 : 65,
          polNode: (t.col + t.row) % POL_FLOWER.length,
          blockadedBy: null,
          siege: null,
        };
      } else {
        const s = crawl.settlements[k];
        if (!Array.isArray(s.garrison)) s.garrison = [];
        if (typeof s.militia !== "number") s.militia = t.nodeType === "highrise" ? 70 : 48;
        if (typeof s.foodStock !== "number") s.foodStock = 70;
        if (typeof s.polNode !== "number") s.polNode = 0;
      }
    }
  }

  function getCourierTier(crawl) {
    let best = 0;
    Object.values(crawl.settlements || {}).forEach((st) => {
      if (st.improvement?.id === "courier_station" && st.improvement.tier > best && crawl.day >= st.improvement.readyDay) best = st.improvement.tier;
    });
    return best;
  }

  function garrisonPower(st) {
    const gSum = (st.garrison || []).reduce((acc, p) => acc + (12 + (p.level || 1) * 5) * ((p.hp || 1) / Math.max(1, p.maxHp || 28)), 0);
    return Math.round((st.militia || 15) + gSum);
  }

  function investOrUpgrade(crawl, tile, impId) {
    const st = crawl.settlements?.[settlementKey(tile)], def = IMPROVEMENTS[impId];
    if (!st || !def) return { ok: false, msg: "Invalid settlement or building." };
    if (!def.biomes.includes(st.nodeType)) return { ok: false, msg: `${def.name} does not fit a ${st.nodeType}.` };
    if (st.improvement && st.improvement.id !== impId) return { ok: false, msg: `Limit 1 improvement per settlement (${IMPROVEMENTS[st.improvement.id].name}).` };
    const nextTier = st.improvement ? st.improvement.tier + 1 : 1;
    if (nextTier > 3) return { ok: false, msg: "Already max Tier 3." };
    const tDef = def.tiers[nextTier - 1];
    if (crawl.creds < tDef.cost) return { ok: false, msg: `Need ${tDef.cost} V.` };
    crawl.creds -= tDef.cost;
    st.improvement = {
      id: impId, tier: nextTier, readyDay: crawl.day + tDef.buildDays,
      storedV: st.improvement?.storedV || 0, storedFood: st.improvement?.storedFood || 0, storedGifts: st.improvement?.storedGifts || [],
    };
    return { ok: true, msg: `Building ${def.name} Tier ${nextTier} (ready Day ${st.improvement.readyDay}).` };
  }

  function stationUnit(crawl, tile, partyIdx) {
    const st = crawl.settlements?.[settlementKey(tile)];
    if (!st) return { ok: false, msg: "Not a settlement." };
    if (crawl.party.length <= 1) return { ok: false, msg: "Must keep at least 1 unit with you." };
    if (st.garrison.length >= 4) return { ok: false, msg: "Garrison full (4/4)." };
    const u = crawl.party[partyIdx]; if (!u) return { ok: false, msg: "Invalid unit." };
    crawl.party.splice(partyIdx, 1); st.garrison.push(u);
    return { ok: true, msg: `${u.name} stationed as warden at ${st.name}.` };
  }

  function withdrawUnit(crawl, tile, garIdx) {
    const st = crawl.settlements?.[settlementKey(tile)];
    if (!st) return { ok: false, msg: "Not a settlement." };
    if (crawl.party.length >= 6) return { ok: false, msg: "Party full (6/6)." };
    const u = st.garrison[garIdx]; if (!u) return { ok: false, msg: "Invalid warden." };
    st.garrison.splice(garIdx, 1); crawl.party.push(u);
    return { ok: true, msg: `${u.name} rejoined your party for free.` };
  }

  function collectAtSettlement(crawl, tile) {
    const st = crawl.settlements?.[settlementKey(tile)];
    if (!st || !st.improvement) return { v: 0, food: 0, gifts: 0, msg: "Nothing banked here." };
    const im = st.improvement, v = im.storedV || 0, f = im.storedFood || 0, g = (im.storedGifts || []).length;
    if (!v && !f && !g) return { v: 0, food: 0, gifts: 0, msg: "No profits banked yet." };
    crawl.creds += v; crawl.food += f; im.storedGifts.forEach((it) => crawl.stash.push(it));
    im.storedV = 0; im.storedFood = 0; im.storedGifts = [];
    return { v, food: f, gifts: g, msg: `Collected +${v} V${f ? `, +${f} Food` : ""}${g ? `, +${g} gift(s)` : ""}.` };
  }

  function processDailyPayouts(crawl, pickItemFn) {
    const courierTier = getCourierTier(crawl);
    const feePct = courierTier > 0 ? IMPROVEMENTS.courier_station.tiers[courierTier - 1].feePct : 1;
    const logs = [];
    for (const st of Object.values(crawl.settlements || {})) {
      // Only heal stationed wardens if city isn't starving under siege!
      if (!st.siege || st.foodStock > 0) {
        for (const g of (st.garrison || [])) if (g.hp < g.maxHp) g.hp = Math.min(g.maxHp, g.hp + 6);
      }
      const im = st.improvement;
      if (!im || crawl.day < im.readyDay) continue;
      const def = IMPROVEMENTS[im.id], tDef = def.tiers[im.tier - 1];
      const taxed = crawl.joinedFaction !== st.ownerFacId;
      const netV = taxed ? Math.max(1, Math.round((tDef.payoutV || 0) * (1 - TAX_RATE))) : (tDef.payoutV || 0);
      im.storedV += netV;
      if (tDef.giftFood) im.storedFood += tDef.giftFood;
      if (tDef.giftRole && Math.random() < 0.30 * im.tier && pickItemFn) {
        const gift = pickItemFn([tDef.giftRole], 70 + im.tier * 40);
        if (gift) im.storedGifts.push(gift);
      }
      if ((courierTier > 0 || (im.id === "brothel" && courierTier > 0)) && !st.siege && (im.storedV > 0 || im.storedFood > 0 || im.storedGifts.length > 0)) {
        const hauledV = Math.round(im.storedV * (1 - feePct));
        crawl.creds += hauledV; crawl.food += im.storedFood;
        im.storedGifts.forEach((it) => crawl.stash.push(it));
        logs.push(`Courier (${st.name}): +${hauledV} V${taxed ? " taxed" : ""}${im.storedFood ? `, +${im.storedFood} Food` : ""}`);
        im.storedV = 0; im.storedFood = 0; im.storedGifts = [];
      }
    }
    return logs;
  }

  // Hex Flower Settlement-to-Settlement Diplomacy (Grow, Chill, Expand, Convert, Blockade, Launch Warband)
  function stepSettlementDiplomacy(crawl, factions, spawnWarbandFn) {
    const logs = [];
    const list = Object.values(crawl.settlements || {});
    for (const st of list) {
      if (st.siege) continue;
      st.blockadedBy = null;
      const links = POL_LINKS[st.polNode || 0] || POL_LINKS[0];
      // Faction leaning: Vaster/Mutants lean aggro, Firstman/Scavs lean grow/chill/expand
      const facBias = (st.ownerFacId === "modredites" || st.ownerFacId === "vaster" || st.ownerFacId === "lurkers") ? 1 : 0;
      st.polNode = links[(Math.random() < 0.6 ? facBias : ((Math.random() * links.length) | 0)) % links.length];
      const act = POL_FLOWER[st.polNode];

      if (act === "grow" || act === "fortify") {
        st.militia = Math.min(95, (st.militia || 48) + 4);
        st.foodStock = Math.min(100, (st.foodStock || 60) + 10);
      } else if (act === "chill") {
        st.foodStock = Math.min(100, (st.foodStock || 60) + 12);
      } else if (act === "expand" && window.RPTTerritory) {
        const tile = crawl.tiles.find((t) => t.col === st.col && t.row === st.row);
        if (tile) window.RPTTerritory.addClaim(tile, st.ownerFacId, 18);
      } else if (act === "blockade" || act === "convert") {
        // Find nearest rival settlement and pressure/blockade its trade & food!
        const rivals = list.filter((o) => o.ownerFacId !== st.ownerFacId).sort((a, b) => (Math.abs(a.col - st.col) + Math.abs(a.row - st.row)) - (Math.abs(b.col - st.col) + Math.abs(b.row - st.row)));
        const tgt = rivals[0];
        if (tgt && Math.abs(tgt.col - st.col) + Math.abs(tgt.row - st.row) <= 7) {
          tgt.foodStock = Math.max(0, (tgt.foodStock || 60) - 14);
          tgt.blockadedBy = st.ownerFacName;
          if (act === "convert" && tgt.foodStock <= 15 && Math.random() < 0.35) {
            tgt.ownerFacId = st.ownerFacId; tgt.ownerFacName = st.ownerFacName;
            logs.push(`${st.name} blockaded & converted ${tgt.name} to ${st.ownerFacName}!`);
          }
        }
      } else if (act === "raid" && spawnWarbandFn && (crawl.warbands || []).filter((w) => !w.defeated).length < 6 && Math.random() < (st.ownerFacId === "modredites" ? 0.65 : 0.35)) {
        const fObj = factions.find((f) => f.id === st.ownerFacId);
        if (fObj) {
          const wb = spawnWarbandFn(fObj, st.col, st.row);
          if (wb) logs.push(`${st.name} mustered ${wb.leaderName}'s ${wb.gangName}!`);
        }
      }
    }
    return logs;
  }

  // Time-based sieges that STARVE cities & anyone inside walls slowly to death!
  function tickSieges(crawl, onPlayerStarveFn) {
    const logs = [];
    for (const st of Object.values(crawl.settlements || {})) {
      if (!st.siege) continue;
      const sg = st.siege;
      // Blockade drains city food!
      st.foodStock = Math.max(0, (st.foodStock || 0) - 24);
      if (st.foodStock <= 0) {
        st.militia = Math.max(0, st.militia - 8);
        // Slowly starve stationed wardens!
        const deadG = [];
        st.garrison = (st.garrison || []).filter((g) => {
          g.hp -= 6;
          if (g.hp <= 0) { deadG.push(g.name); return false; }
          return true;
        });
        if (deadG.length) logs.push(`Starved inside ${st.name}: ${deadG.join(", ")}`);
        // If player is camped INSIDE this starving besieged city, they starve too!
        if (crawl.insideSettlement && crawl.pos.col === st.col && crawl.pos.row === st.row && onPlayerStarveFn) {
          onPlayerStarveFn(st);
        }
      }

      const atkRoll = sg.strength * (0.65 + Math.random() * 0.7);
      const defRoll = garrisonPower(st) * (0.7 + Math.random() * 0.7);
      sg.daysLeft--;
      if (atkRoll > defRoll) {
        const loss = Math.min(12, Math.max(4, Math.round((atkRoll - defRoll) * 0.45)));
        st.militia = Math.max(0, st.militia - loss);
        for (const g of st.garrison) g.hp = Math.max(1, g.hp - Math.round(loss * 0.4));
        logs.push(`Siege @ ${st.name}: ${sg.attackerName} pushed (-${loss} mil, food ${st.foodStock}).`);
      } else {
        sg.strength = Math.max(0, sg.strength - Math.max(5, Math.round((defRoll - atkRoll) * 0.65)));
        logs.push(`Siege @ ${st.name}: walls held (${sg.strength} left, food ${st.foodStock}).`);
      }

      if (sg.strength <= 0) {
        logs.push(`Siege broken at ${st.name}! Defenders held the walls.`);
        const wb = (crawl.warbands || []).find((w) => w.id === sg.wbId);
        if (wb) wb.defeated = true;
        st.siege = null;
      } else if (sg.daysLeft <= 0 || st.militia <= 0) {
        st.ownerFacId = sg.facId; st.ownerFacName = sg.facName;
        st.militia = st.nodeType === "highrise" ? 48 : 34; st.foodStock = 40;
        if (st.garrison.length) { logs.push(`${st.name} starved & fell to ${sg.facName}! ${st.garrison.length} warden(s) lost.`); st.garrison = []; }
        else logs.push(`${st.name} captured by ${sg.facName}!`);
        st.siege = null;
      }
    }
    return logs;
  }

  window.RPTSettlements = {
    IMPROVEMENTS, TAX_RATE, POL_FLOWER, allowedTypesFor, settlementKey,
    initSettlements, getCourierTier, garrisonPower,
    investOrUpgrade, stationUnit, withdrawUnit,
    collectAtSettlement, processDailyPayouts, stepSettlementDiplomacy, tickSieges,
  };
})();