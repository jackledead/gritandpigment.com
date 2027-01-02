// games/radiopunk-tactics/js/territory.js
// Jacklecha symbology icons, percentage claims, colored faction borders & warband/ruler portraits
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
  const OUTPOST_PREFIX = ["New", "Little", "Fort", "Camp", "Point", "Cross", "Old", "Low", "East", "West", "Dry", "Cold"];
  const OUTPOST_NOUN = [
    "Hope", "Slag", "Valve", "Trench", "Basin", "Roost", "Rust", "Scrap", "Cistern",
    "Kiln", "Cairn", "Kettle", "Bunker", "Drain", "Silt", "Pine", "Beacon", "Ditch", "Shack",
  ];

  // Exact Jacklecha symbology tiles from your pack
  const HB = "/games/radiopunk-tactics/assets/hextiles/";
  const SYMBOLS = {
    highrise: encodeURI(HB + "Settlements/Fantasy Pixel/Jacklecha Tileset 2010.png"),
    outpost:  encodeURI(HB + "Settlements/Fantasy Pixel/Jacklecha Tileset 2011.png"),
    camp:     encodeURI(HB + "Settlements/Fantasy Pixel/Jacklecha Tileset 2012.png"),
    dock:     encodeURI(HB + "Boats/Jacklecha Tileset 2029.png"),
    radio:    encodeURI(HB + "Markers/Jacklecha Tileset 1080.png"),
    ruin_q:   encodeURI(HB + "Markers/Jacklecha Tileset 2074.png"),
    ruin_ex:  encodeURI(HB + "Markers/Jacklecha Tileset 2044.png"),
    skull:    encodeURI(HB + "Markers/Jacklecha Tileset 2096.png"),
    flags: {
      firstman:   "/games/radiopunk-tactics/assets/faction-ui/firstmans-icon.png",
      scavs:      "/games/radiopunk-tactics/assets/faction-ui/scavs-icon.png",
      lurkers:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
      vaster:     "/games/radiopunk-tactics/assets/faction-ui/vaster-icon.png",
      frozen:     "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
      modredites: "/games/radiopunk-tactics/assets/faction-ui/mords-icon.png",
      mutants:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
      saurians:   "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
    },
  };

  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const generateGangName = () => `${pick(GANG_PREFIX)}${pick(GANG_SUFFIX)}`;
  const generateOutpostName = () => `${pick(OUTPOST_PREFIX)} ${pick(OUTPOST_NOUN)}`;

  function preloadSymbols(getImgFn) {
    if (!getImgFn) return;
    [SYMBOLS.highrise, SYMBOLS.outpost, SYMBOLS.camp, SYMBOLS.dock, SYMBOLS.radio, SYMBOLS.ruin_q, SYMBOLS.ruin_ex, SYMBOLS.skull]
      .concat(Object.values(SYMBOLS.flags)).forEach((u) => getImgFn(u, false));
  }

  function normalizeClaims(claims) {
    let sum = 0;
    for (const k of Object.keys(claims)) { if (claims[k] <= 0.5) delete claims[k]; else sum += claims[k]; }
    if (sum > 100) { const f = 100 / sum; for (const k of Object.keys(claims)) claims[k] = Math.round(claims[k] * f); }
  }
  function addClaim(tile, ownerId, amount) {
    if (!tile || !ownerId) return;
    tile.claims = tile.claims || {};
    const cur = tile.claims[ownerId] || 0, gain = Math.max(0, amount);
    for (const k of Object.keys(tile.claims)) if (k !== ownerId) tile.claims[k] = Math.max(0, tile.claims[k] - Math.round(gain * 0.45));
    tile.claims[ownerId] = clamp(Math.round(cur + gain), 0, 100);
    normalizeClaims(tile.claims);
  }
  function getTopOwner(tile) {
    if (!tile || !tile.claims) return null;
    let bestId = null, bestPct = 0;
    for (const [id, pct] of Object.entries(tile.claims)) if (pct > bestPct) { bestPct = pct; bestId = id; }
    return bestPct >= 12 ? { id: bestId, pct: Math.round(bestPct) } : null;
  }
  function ownerMeta(crawl, ownerId, factions) {
    const f = (factions || []).find((x) => x.id === ownerId);
    if (f) return { name: f.name, col: f.col };
    const wb = (crawl.warbands || []).find((w) => w.id === ownerId);
    if (wb) return { name: `${wb.leaderName}'s ${wb.gangName || "Band"}`, col: wb.facCol || "#ff9b3b" };
    return { name: ownerId, col: "#c5b66e" };
  }

  function initClaims(crawl, wcCols, wcRows, neighborsFn) {
    for (const t of crawl.tiles) t.claims = t.claims || {};
    for (const st of Object.values(crawl.settlements || {})) {
      const center = crawl.tiles[st.row * wcCols + st.col]; if (!center) continue;
      addClaim(center, st.ownerFacId, 95);
      for (const n1 of neighborsFn(st.col, st.row, wcCols, wcRows)) {
        const t1 = crawl.tiles[n1.row * wcCols + n1.col]; addClaim(t1, st.ownerFacId, 52);
        for (const n2 of neighborsFn(n1.col, n1.row, wcCols, wcRows)) {
          const t2 = crawl.tiles[n2.row * wcCols + n2.col];
          if (!Object.keys(t2.claims).length) addClaim(t2, st.ownerFacId, 24);
        }
      }
    }
  }

  function spreadClaims(crawl, wcCols, wcRows, neighborsFn) {
    for (const st of Object.values(crawl.settlements || {})) {
      const ct = crawl.tiles[st.row * wcCols + st.col]; if (ct) addClaim(ct, st.ownerFacId, 16);
      for (const nb of neighborsFn(st.col, st.row, wcCols, wcRows)) {
        const nt = crawl.tiles[nb.row * wcCols + nb.col]; if (nt) addClaim(nt, st.ownerFacId, 6);
      }
    }
    for (const wb of (crawl.warbands || [])) {
      if (wb.defeated) continue;
      const wt = crawl.tiles[wb.row * wcCols + wb.col];
      if (wt) { addClaim(wt, wb.facId, 22); addClaim(wt, wb.id, 18); }
      for (const nb of neighborsFn(wb.col, wb.row, wcCols, wcRows)) {
        const nt = crawl.tiles[nb.row * wcCols + nb.col]; if (nt) addClaim(nt, wb.facId, 8);
      }
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#c5b66e").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
  }

  function formatClaimsText(crawl, tile, factions) {
    if (!tile || !tile.claims) return "Unclaimed Wasteland (100%)";
    const entries = Object.entries(tile.claims).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return "Unclaimed Wasteland (100%)";
    const total = entries.reduce((a, [, p]) => a + p, 0);
    const parts = entries.slice(0, 3).map(([id, p]) => `${ownerMeta(crawl, id, factions).name} ${Math.round(p)}%`);
    if (total < 98) parts.push(`Unclaimed ${Math.round(100 - total)}%`);
    return parts.join(" · ");
  }

  function getHexEdgeVerts(cx, cy, rx, ry) {
    return [[cx + rx, cy], [cx + rx * 0.5, cy + ry], [cx - rx * 0.5, cy + ry], [cx - rx, cy], [cx - rx * 0.5, cy - ry], [cx + rx * 0.5, cy - ry]];
  }

  function drawTerritoryOverlay(wcCtx, crawl, factions, wcCols, wcRows, rx, ry, colStep, rowStep, hexPathFn, getImgFn) {
    for (const t of crawl.tiles) {
      const top = getTopOwner(t); if (!top) continue;
      const meta = ownerMeta(crawl, top.id, factions);
      const cx = t.col * colStep, cy = t.row * rowStep + ((t.col & 1) ? rowStep * 0.5 : 0);
      hexPathFn(wcCtx, cx, cy, rx - 1, ry - 1);
      wcCtx.fillStyle = hexToRgba(meta.col, clamp(0.11 + (top.pct / 100) * 0.24, 0.11, 0.35));
      wcCtx.fill();
    }
    for (const t of crawl.tiles) {
      const top = getTopOwner(t); if (!top) continue;
      const meta = ownerMeta(crawl, top.id, factions);
      const cx = t.col * colStep, cy = t.row * rowStep + ((t.col & 1) ? rowStep * 0.5 : 0);
      const verts = getHexEdgeVerts(cx, cy, rx - 1.5, ry - 1.5);
      const edgeMap = (t.col & 1)
        ? [[1, 0, 5, 0], [1, 1, 0, 1], [0, 1, 1, 2], [-1, 1, 2, 3], [-1, 0, 3, 4], [0, -1, 4, 5]]
        : [[1, -1, 5, 0], [1, 0, 0, 1], [0, 1, 1, 2], [-1, 0, 2, 3], [-1, -1, 3, 4], [0, -1, 4, 5]];
      wcCtx.strokeStyle = meta.col; wcCtx.lineWidth = 2.4; wcCtx.beginPath();
      for (const [dc, dr, a, b] of edgeMap) {
        const nc = t.col + dc, nr = t.row + dr;
        const nTop = (nc >= 0 && nc < wcCols && nr >= 0 && nr < wcRows) ? getTopOwner(crawl.tiles[nr * wcCols + nc]) : null;
        if (!nTop || nTop.id !== top.id) { wcCtx.moveTo(verts[a][0], verts[a][1]); wcCtx.lineTo(verts[b][0], verts[b][1]); }
      }
      wcCtx.stroke();
    }
    // Stamp real Jacklecha symbology icons on Ruins / Settlements
    if (getImgFn) {
      for (const t of crawl.tiles) {
        if (t.nodeType !== "ruin" || t.cleared) continue;
        const cx = t.col * colStep, cy = t.row * rowStep + ((t.col & 1) ? rowStep * 0.5 : 0);
        const sym = t.danger >= 2 ? SYMBOLS.ruin_ex : SYMBOLS.ruin_q;
        const im = getImgFn(sym, false);
        if (im && im.complete && im.naturalWidth > 0) wcCtx.drawImage(im, cx - 12, cy - 12, 24, 21);
      }
    }
  }

  function drawWarbandsOnMap(wcCtx, crawl, colStep, rowStep, getImgFn, factions) {
    preloadSymbols(getImgFn);
    for (const st of Object.values(crawl.settlements || {})) {
      const cx = st.col * colStep, cy = st.row * rowStep + ((st.col & 1) ? rowStep * 0.5 : 0);
      const facCol = (factions || []).find((f) => f.id === st.ownerFacId)?.col || "#c5b66e";
      // Draw real Jacklecha castle/house/boat + faction flag!
      const bSym = st.nodeType === "highrise" ? SYMBOLS.highrise : st.nodeType === "dock" ? SYMBOLS.dock : SYMBOLS.outpost;
      const bim = getImgFn ? getImgFn(bSym, false) : null;
      if (bim && bim.complete && bim.naturalWidth > 0) wcCtx.drawImage(bim, cx - 22, cy - 20, 44, 38);
      const fim = getImgFn ? getImgFn(SYMBOLS.flags[st.ownerFacId] || SYMBOLS.flags.scavs, false) : null;
      if (fim && fim.complete && fim.naturalWidth > 0) wcCtx.drawImage(fim, cx - 24, cy - 22, 20, 18);

      if (st.improvement?.id === "courier_station") {
        const rim = getImgFn ? getImgFn(SYMBOLS.radio, false) : null;
        if (rim && rim.complete && rim.naturalWidth > 0) wcCtx.drawImage(rim, cx - 20, cy + 2, 16, 14);
      }
      if (st.siege) {
        wcCtx.save();
        wcCtx.strokeStyle = "#d82d22"; wcCtx.lineWidth = 3;
        wcCtx.beginPath(); wcCtx.ellipse(cx, cy, 24, 17, 0, 0, Math.PI * 2); wcCtx.stroke();
        wcCtx.fillStyle = "#d82d22"; wcCtx.fillRect(cx - 22, cy - 25, 44, 10);
        wcCtx.fillStyle = "#fff"; wcCtx.font = "bold 7px monospace"; wcCtx.textAlign = "center";
        wcCtx.fillText(`SIEGE ${st.siege.daysLeft}d · F${st.foodStock ?? 0}`, cx, cy - 17);
        wcCtx.restore();
      } else if (st.blockadedBy) {
        wcCtx.save(); wcCtx.fillStyle = "#ff9b3b"; wcCtx.font = "bold 7px monospace"; wcCtx.textAlign = "center";
        wcCtx.fillText("BLOCKADE", cx, cy - 18); wcCtx.restore();
      }
      const gar = st.garrison && st.garrison[0];
      if (gar && gar.sprite && getImgFn) {
        const im = getImgFn(gar.sprite, false);
        if (im && im.complete && im.naturalWidth > 0) {
          wcCtx.save(); wcCtx.imageSmoothingEnabled = false;
          wcCtx.drawImage(im, cx + 8, cy - 16, 15, 15);
          wcCtx.strokeStyle = facCol; wcCtx.lineWidth = 1.5; wcCtx.strokeRect(cx + 8, cy - 16, 15, 15);
          wcCtx.restore();
        }
      }
    }

    // Roving Warbands with actual Leader Portrait + Skull badge!
    for (const wb of (crawl.warbands || [])) {
      if (wb.defeated) continue;
      const cx = wb.col * colStep, cy = wb.row * rowStep + ((wb.col & 1) ? rowStep * 0.5 : 0);
      const borderCol = wb.isRival ? "#d82d22" : (wb.facCol || "#ff9b3b");
      wcCtx.save();
      const im = (wb.leaderSprite && getImgFn) ? getImgFn(wb.leaderSprite, false) : null;
      if (im && im.complete && im.naturalWidth > 0) {
        wcCtx.imageSmoothingEnabled = false;
        wcCtx.fillStyle = "#080807"; wcCtx.fillRect(cx - 13, cy - 20, 26, 26);
        wcCtx.drawImage(im, cx - 12, cy - 19, 24, 24);
        wcCtx.strokeStyle = borderCol; wcCtx.lineWidth = 2.4; wcCtx.strokeRect(cx - 13, cy - 20, 26, 26);
        const wFim = getImgFn ? getImgFn(SYMBOLS.flags[wb.facId] || "", false) : null;
        if (wFim && wFim.complete && wFim.naturalWidth > 0) { wcCtx.fillStyle = "#080807"; wcCtx.fillRect(cx + 3, cy - 22, 13, 13); wcCtx.drawImage(wFim, cx + 4, cy - 21, 11, 11); }
      } else {
        const sim = getImgFn ? getImgFn(SYMBOLS.skull, false) : null;
        if (sim && sim.complete && sim.naturalWidth > 0) wcCtx.drawImage(sim, cx - 14, cy - 18, 28, 24);
      }
      wcCtx.fillStyle = borderCol; wcCtx.fillRect(cx - 16, cy + 6, 32, 10);
      wcCtx.fillStyle = "#080807"; wcCtx.font = "bold 7px monospace"; wcCtx.textAlign = "center";
      wcCtx.fillText(`${wb.squads?.length || 1}W ${String(wb.leaderName || "").split(" ")[0].slice(0, 5)}`, cx, cy + 13);
      wcCtx.restore();
    }
  }

  function foundSettlementFromHex(crawl, tile, customName, wardenIdx, ownerFac) {
    if (!crawl || !tile || crawl.party.length < 2) return { ok: false, msg: "Need at least 2 crew to leave a warden behind." };
    const warden = crawl.party[wardenIdx];
    if (!warden) return { ok: false, msg: "Pick a valid founding warden." };
    const sName = String(customName || "").trim() || generateOutpostName();
    crawl.party.splice(wardenIdx, 1);
    tile.nodeType = "outpost"; tile.name = sName; tile.danger = 0; tile.cleared = true;
    crawl.settlements = crawl.settlements || {};
    crawl.settlements[`${tile.col},${tile.row}`] = {
      col: tile.col, row: tile.row, name: sName, nodeType: "outpost",
      ownerFacId: ownerFac.id, ownerFacName: ownerFac.name,
      improvement: null, garrison: [warden], militia: 42, foodStock: 65, polNode: 1, blockadedBy: null, siege: null,
    };
    addClaim(tile, ownerFac.id, 100);
    return { ok: true, name: sName, wardenName: warden.name, msg: `Founded ${sName}! ${warden.name} stays behind as Warden.` };
  }

  window.RPTTerritory = {
    SYMBOLS, preloadSymbols, generateGangName, generateOutpostName, addClaim, getTopOwner, ownerMeta,
    initClaims, spreadClaims, formatClaimsText, drawTerritoryOverlay, drawWarbandsOnMap, foundSettlementFromHex,
  };
})();