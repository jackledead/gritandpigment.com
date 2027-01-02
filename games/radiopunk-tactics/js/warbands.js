// games/radiopunk-tactics/js/warbands.js
// Named leaders (with portraits), roving warbands, gang names, timed sieges & rival faction dispatch
(function () {
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clampCol = (c, cols) => Math.max(0, Math.min(cols - 1, c));
  const clampRow = (r, rows) => Math.max(0, Math.min(rows - 1, r));

  function createWarband(facObj, col, row, squadCount, avgLv, avgBudget, isRival, N, buildMemberFn, rosterObj) {
    const pool = N.cleanRosterPool(rosterObj, facObj.id);
    const sentPool = pool.filter((s) => !N.resolveSpriteMeta(s).isFeral);
    const usedN = new Set();
    const leaderSpriteObj = N.pickFactionSprite ? N.pickFactionSprite(rosterObj, facObj.id, { isLeader: true, noFeral: true }) : pick(sentPool.length ? sentPool : pool);
    const leaderProf = buildMemberFn(facObj.id, leaderSpriteObj, Math.min(12, avgLv + 1), Math.min(240, avgBudget + 35), usedN);
    const squads = [];
    for (let s = 0; s < squadCount; s++) {
      const isLeaderWave = s === squadCount - 1;
      const cnt = isLeaderWave ? 3 : (2 + ((Math.random() * 2) | 0));
      const members = [];
      for (let i = 0; i < cnt; i++) {
        members.push(isLeaderWave && i === 0
          ? leaderProf
          : buildMemberFn(facObj.id, N.pickFactionSprite ? N.pickFactionSprite(rosterObj, facObj.id, {}) : pick(pool), isLeaderWave ? Math.min(12, avgLv + 1) : avgLv, avgBudget, usedN));
      }
      squads.push({ label: isLeaderWave ? `${leaderProf.name}'s Guard` : `Escort Wave ${s + 1}`, members });
    }
    const gangName = window.RPTTerritory ? window.RPTTerritory.generateGangName() : "Raiders";
    return {
      id: `wb-${Date.now().toString(36)}-${(Math.random() * 9999) | 0}`,
      facId: facObj.id, facName: facObj.name, facCol: facObj.col,
      leaderName: leaderProf.name,
      leaderSprite: leaderProf.sprite || leaderSpriteObj?.img || "",
      gangName,
      col, row, isRival: !!isRival,
      strength: squadCount * (22 + avgLv * 6),
      squads, defeated: false,
    };
  }

  function initWarbands(crawl, factions, cols, rows, N, buildMemberFn, rosterObj) {
    crawl.warbands = crawl.warbands || [];
    if (crawl.warbands.length > 0) return;
    for (let i = 0; i < 2; i++) {
      const fac = factions[(i + 1) % factions.length];
      crawl.warbands.push(createWarband(fac, clampCol(4 + i * 8, cols), clampRow(3 + i * 5, rows), 2, 1, 105, false, N, buildMemberFn, rosterObj));
    }
  }

  function spawnRivalWarbandForPlayer(crawl, joinedFacId, factions, playerVal, playerLv, cols, rows, N, buildMemberFn, rosterObj) {
    const rivals = factions.filter((f) => f.id !== joinedFacId);
    const rivalFac = pick(rivals.length ? rivals : factions);
    const targetBudget = Math.max(95, Math.min(240, Math.round(playerVal / Math.max(1, crawl.party.length))));
    const nSquads = Math.max(2, Math.min(3, Math.ceil(crawl.party.length / 2)));
    const wb = createWarband(
      rivalFac,
      clampCol(crawl.pos.col + (crawl.pos.col < cols / 2 ? 5 : -5), cols),
      clampRow(crawl.pos.row + (Math.random() < 0.5 ? -3 : 3), rows),
      nSquads, Math.min(12, playerLv), targetBudget, true, N, buildMemberFn, rosterObj
    );
    crawl.warbands.push(wb);
    return wb;
  }

  function stepWarbands(crawl, cols, rows, neighborsFn) {
    const logs = [];
    for (const wb of (crawl.warbands || [])) {
      if (wb.defeated) continue;
      const stCur = crawl.settlements?.[`${wb.col},${wb.row}`];
      if (stCur && stCur.siege?.wbId === wb.id) continue;

      const nbs = neighborsFn(wb.col, wb.row, cols, rows);
      if (!nbs.length) continue;
      let target = null;
      if (wb.isRival) target = crawl.pos;
      else {
        const hubs = Object.values(crawl.settlements || {}).filter((s) => s.ownerFacId !== wb.facId && !s.siege);
        if (hubs.length) target = pick(hubs);
      }
      let next = pick(nbs);
      if (target) {
        nbs.sort((a, b) => (Math.abs(a.col - target.col) + Math.abs(a.row - target.row)) - (Math.abs(b.col - target.col) + Math.abs(b.row - target.row)));
        next = Math.random() < 0.72 ? nbs[0] : pick(nbs);
      }
      wb.col = next.col; wb.row = next.row;

      const st = crawl.settlements?.[`${wb.col},${wb.row}`];
      if (st && st.ownerFacId !== wb.facId && !st.siege) {
        if (window.RPTSettlements && window.RPTSettlements.applyRaidLoot && Math.random() < (wb.facId === "modredites" ? 0.75 : 0.35)) {
          const rLoot = window.RPTSettlements.applyRaidLoot(st, wb.facId === "modredites" ? 1.1 : 0.7);
          if (rLoot.lootV > 0 || rLoot.rawFoodTaken > 0) {
            logs.push(`${wb.leaderName}'s ${wb.gangName || "band"} harassed ${st.name} (-${rLoot.lootV}V, -${rLoot.rawFoodTaken} town food)`);
          }
        }
        st.siege = {
          wbId: wb.id, attackerName: wb.leaderName, attackerSprite: wb.leaderSprite || "",
          facId: wb.facId, facName: wb.facName,
          strength: wb.strength || 40, daysLeft: 3, maxDays: 3,
        };
        logs.push(`${wb.leaderName}'s ${wb.gangName || "warband"} laid siege to ${st.name} (3 days)!`);
      }
    }
    return logs;
  }

  const findWarbandAt = (crawl, col, row) => (crawl.warbands || []).find((wb) => !wb.defeated && wb.col === col && wb.row === row) || null;
  const findSiegeAt = (crawl, col, row) => {
    const st = crawl.settlements?.[`${col},${row}`];
    if (!st || !st.siege) return null;
    return { st, wb: (crawl.warbands || []).find((w) => w.id === st.siege.wbId) || null };
  };

  window.RPTWarbands = { createWarband, initWarbands, spawnRivalWarbandForPlayer, stepWarbands, findWarbandAt, findSiegeAt };
})();