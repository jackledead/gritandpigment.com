// games/radiopunk-tactics/js/territory.js
// Overworld percentage claims, procedural warband/gang names, colored borders, visible warband tokens & founding new settlements
(function () {
  const GANG_PREFIX = [
    "Butter", "Ash", "Salt", "Rust", "Silt", "Bile", "Coal", "Copper", "Pipe",
    "Scrap", "Slag", "Grime", "Tar", "Soot", "Glass", "Bleak", "Cold", "Red",
    "Tin", "Dog", "Bone", "Meat", "Sump", "Iron", "Wire", "Lead", "Chalk", "Cinder",
  ];
  const GANG_SUFFIX = [
    "raiders", "mouths", "lungs", "knives", "hounds", "jaw Mob", "backs", "skins",
    "hands", "teeth", "boots", "wrenches", "boys", "kin", "pack", "crew", "dogs",
    "burners", "scavs", "rats", "eaters", "drifters", "breakers", "runners", "seven",
  ];
  const OUTPOST_PREFIX = [
    "New", "Little", "Fort", "Camp", "Point", "Cross", "Old", "Low", "East", "West", "Dry", "Cold",
  ];
  const OUTPOST_NOUN = [
    "Hope", "Slag", "Valve", "Trench", "Basin", "Roost", "Rust", "Scrap", "Cistern",
    "Kiln", "Cairn", "Kettle", "Bunker", "Drain", "Silt", "Pine", "Beacon", "Ditch", "Shack",
  ];

  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function generateGangName() {
    const p = pick(GANG_PREFIX), s = pick(GANG_SUFFIX);
    return s.includes(" ") ? `${p}${s}` : `${p}${s}`;
  }

  function generateOutpostName() {
    return `${pick(OUTPOST_PREFIX)} ${pick(OUTPOST_NOUN)}`;
  }

  // Normalize claims dictionary so percentages never exceed 100 total
  function normalizeClaims(claims) {
    let sum = 0;
    for (const k of Object.keys(claims)) {
      if (claims[k] <= 0.5) delete claims[k];
      else sum += claims[k];
    }
    if (sum > 100) {
      const f = 100 / sum;
      for (const k of Object.keys(claims)) claims[k] = Math.round(claims[k] * f);
    }
  }

  function addClaim(tile, ownerId, amount) {
    if (!tile || !ownerId) return;
    tile.claims = tile.claims || {};
    // Displace a portion of rival claims when pushing territory
    const cur = tile.claims[ownerId] || 0;
    const gain = Math.max(0, amount);
    for (const k of Object.keys(tile.claims)) {
      if (k !== ownerId) tile.claims[k] = Math.max(0, tile.claims[k] - Math.round(gain * 0.45));
    }
    tile.claims[ownerId] = clamp(Math.round(cur + gain), 0, 100);
    normalizeClaims(tile.claims);
  }

  function getTopOwner(tile) {
    if (!tile || !tile.claims) return null;
    let bestId = null, bestPct = 0;
    for (const [id, pct] of Object.entries(tile.claims)) {
      if (pct > bestPct) { bestPct = pct; bestId = id; }
    }
    return bestPct >= 12 ? { id: bestId, pct: Math.round(bestPct) } : null;
  }

  function ownerMeta(crawl, ownerId, factions) {
    const f = (factions || []).find((x) => x.id === ownerId);
    if (f) return { name: f.name, col: f.col };
    const wb = (crawl.warbands || []).find((w) => w.id === ownerId);
    if (wb) return { name: wb.gangName || `${wb.leaderName}'s Band`, col: wb.facCol || "#ff9b3b" };
    return { name: ownerId, col: "#c5b66e" };
  }

  function initClaims(crawl, wcCols, wcRows, neighborsFn) {
    for (const t of crawl.tiles) t.claims = t.claims || {};
    // Radiate initial influence from every settlement
    for (const st of Object.values(crawl.settlements || {})) {
      const center = crawl.tiles[st.row * wcCols + st.col];
      if (!center) continue;
      addClaim(center, st.ownerFacId, 95);
      for (const n1 of neighborsFn(st.col, st.row, wcCols, wcRows)) {
        const t1 = crawl.tiles[n1.row * wcCols + n1.col];
        addClaim(t1, st.ownerFacId, 52);
        for (const n2 of neighborsFn(n1.col, n1.row, wcCols, wcRows)) {
          const t2 = crawl.tiles[n2.row * wcCols + n2.col];
          if (!Object.keys(t2.claims).length) addClaim(t2, st.ownerFacId, 24);
        }
      }
    }
  }

  // Daily wasteland land-grab tick: hubs radiate pressure, warbands paint claims wherever they march
  function spreadClaims(crawl, wcCols, wcRows, neighborsFn) {
    for (const st of Object.values(crawl.settlements || {})) {
      const ct = crawl.tiles[st.row * wcCols + st.col];
      if (ct) addClaim(ct, st.ownerFacId, 16);
      for (const nb of neighborsFn(st.col, st.row, wcCols, wcRows)) {
        const nt = crawl.tiles[nb.row * wcCols + nb.col];
        if (nt) addClaim(nt, st.ownerFacId, 6);
      }
    }
    for (const wb of (crawl.warbands || [])) {
      if (wb.defeated) continue;
      const wt = crawl.tiles[wb.row * wcCols + wb.col];
      if (wt) {
        addClaim(wt, wb.facId, 22);
        addClaim(wt, wb.id, 18);
      }
      for (const nb of neighborsFn(wb.col, wb.row, wcCols, wcRows)) {
        const nt = crawl.tiles[nb.row * wcCols + nb.col];
        if (nt) addClaim(nt, wb.facId, 8);
      }
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#c5b66e").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function formatClaimsText(crawl, tile, factions) {
    if (!tile || !tile.claims) return "Unclaimed Wasteland (100%)";
    const entries = Object.entries(tile.claims)
      .filter(([, p]) => p > 0)
      .sort((a, b) => b[1] - a[1]);
    if (!entries.length) return "Unclaimed Wasteland (100%)";
    const total = entries.reduce((a, [, p]) => a + p, 0);
    const parts = entries.slice(0, 3).map(([id, p]) => `${ownerMeta(crawl, id, factions).name} ${Math.round(p)}%`);
    if (total < 98) parts.push(`Unclaimed ${Math.round(100 - total)}%`);
    return parts.join(" · ");
  }

  // Flat-top odd-q neighbor index -> corresponding hex edge vertices for crisp geopolitical border lines
  function getHexEdgeVerts(cx, cy, rx, ry) {
    return [
      [cx + rx, cy],             // 0: E
      [cx + rx * 0.5, cy + ry],  // 1: SE
      [cx - rx * 0.5, cy + ry],  // 2: SW
      [cx - rx, cy],             // 3: W
      [cx - rx * 0.5, cy - ry],  // 4: NW
      [cx + rx * 0.5, cy - ry],  // 5: NE
    ];
  }

  function drawTerritoryOverlay(wcCtx, crawl, factions, wcCols, wcRows, rx, ry, colStep, rowStep, hexPathFn) {
    // 1. Soft colored claim tone overlay inside every owned hex
    for (const t of crawl.tiles) {
      const top = getTopOwner(t);
      if (!top) continue;
      const meta = ownerMeta(crawl, top.id, factions);
      const cx = t.col * colStep, cy = t.row * rowStep + ((t.col & 1) ? rowStep * 0.5 : 0);
      const alpha = clamp(0.11 + (top.pct / 100) * 0.24, 0.11, 0.35);
      hexPathFn(wcCtx, cx, cy, rx - 1, ry - 1);
      wcCtx.fillStyle = hexToRgba(meta.col, alpha);
      wcCtx.fill();
    }

    // 2. Crisp bold territory boundary lines strictly along edges facing a different owner!
    for (const t of crawl.tiles) {
      const top = getTopOwner(t);
      if (!top) continue;
      const meta = ownerMeta(crawl, top.id, factions);
      const cx = t.col * colStep, cy = t.row * rowStep + ((t.col & 1) ? rowStep * 0.5 : 0);
      const verts = getHexEdgeVerts(cx, cy, rx - 1.5, ry - 1.5);
      // Flat-top neighbor dirs paired to edges [vStart, vEnd]
      const edgeMap = (t.col & 1)
        ? [[1, 0, 5, 0], [1, 1, 0, 1], [0, 1, 1, 2], [-1, 1, 2, 3], [-1, 0, 3, 4], [0, -1, 4, 5]]
        : [[1, -1, 5, 0], [1, 0, 0, 1], [0, 1, 1, 2], [-1, 0, 2, 3], [-1, -1, 3, 4], [0, -1, 4, 5]];
      wcCtx.strokeStyle = meta.col;
      wcCtx.lineWidth = 2.6;
      wcCtx.beginPath();
      for (const [dc, dr, a, b] of edgeMap) {
        const nc = t.col + dc, nr = t.row + dr;
        const nTop = (nc >= 0 && nc < wcCols && nr >= 0 && nr < wcRows) ? getTopOwner(crawl.tiles[nr * wcCols + nc]) : null;
        if (!nTop || nTop.id !== top.id) {
          wcCtx.moveTo(verts[a][0], verts[a][1]);
          wcCtx.lineTo(verts[b][0], verts[b][1]);
        }
      }
      wcCtx.stroke();
    }
  }

  function drawWarbandsOnMap(wcCtx, crawl, colStep, rowStep) {
    for (const wb of (crawl.warbands || [])) {
      if (wb.defeated) continue;
      const cx = wb.col * colStep;
      const cy = wb.row * rowStep + ((wb.col & 1) ? rowStep * 0.5 : 0);
      // Distinct diamond banner + wave badge so warbands stand out immediately
      wcCtx.save();
      wcCtx.fillStyle = wb.isRival ? "#d82d22" : (wb.facCol || "#ff9b3b");
      wcCtx.strokeStyle = "#080807";
      wcCtx.lineWidth = 2;
      wcCtx.beginPath();
      wcCtx.moveTo(cx, cy - 16);
      wcCtx.lineTo(cx + 12, cy - 6);
      wcCtx.lineTo(cx, cy + 4);
      wcCtx.lineTo(cx - 12, cy - 6);
      wcCtx.closePath();
      wcCtx.fill();
      wcCtx.stroke();

      wcCtx.fillStyle = "#080807";
      wcCtx.font = "bold 8px monospace";
      wcCtx.textAlign = "center";
      wcCtx.fillText(`${wb.squads?.length || 1}W`, cx, cy - 3);
      wcCtx.fillStyle = "#f2ede2";
      wcCtx.font = "bold 7px monospace";
      wcCtx.fillText(String(wb.leaderName || "Band").split(" ")[0].slice(0, 7), cx, cy + 12);
      wcCtx.restore();
    }
  }

  function foundSettlementFromHex(crawl, tile, customName, wardenIdx, ownerFac) {
    if (!crawl || !tile || crawl.party.length < 2) return { ok: false, msg: "Need at least 2 crew to leave a warden behind." };
    const warden = crawl.party[wardenIdx];
    if (!warden) return { ok: false, msg: "Pick a valid founding warden." };
    const sName = String(customName || "").trim() || generateOutpostName();
    crawl.party.splice(wardenIdx, 1);
    tile.nodeType = "outpost";
    tile.name = sName;
    tile.danger = 0;
    tile.cleared = true;
    crawl.settlements = crawl.settlements || {};
    const k = `${tile.col},${tile.row}`;
    crawl.settlements[k] = {
      col: tile.col, row: tile.row, name: sName, nodeType: "outpost",
      ownerFacId: ownerFac.id, ownerFacName: ownerFac.name,
      improvement: null,
      garrison: [warden],
      militia: 38,
      siege: null,
    };
    addClaim(tile, ownerFac.id, 100);
    return { ok: true, name: sName, wardenName: warden.name, msg: `Founded ${sName}! ${warden.name} stays behind as Warden.` };
  }

  window.RPTTerritory = {
    generateGangName,
    generateOutpostName,
    addClaim,
    getTopOwner,
    ownerMeta,
    initClaims,
    spreadClaims,
    formatClaimsText,
    drawTerritoryOverlay,
    drawWarbandsOnMap,
    foundSettlementFromHex,
  };
})();