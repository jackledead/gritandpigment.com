// games/radiopunk-tactics/js/weather_hexflower.js
// 19-Hex Weather Hex Flower + High/Low Pressure Systems + Snow/Puddle Terrain Noise Blending
(function () {
  // 19-hex Weather Flower (High Pressure / Warm top-left <-> Low Pressure / Stormy bottom-right)
  const FLOWER = [
    /* 0 */  { id: "sunny",     label: "Harsh Sun",  pressure: "HIGH", mb: 1028, aimMod: 0,  visCap: 99, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.00 },
    /* 1 */  { id: "clear",     label: "Clear",      pressure: "HIGH", mb: 1022, aimMod: 0,  visCap: 99, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.00 },
    /* 2 */  { id: "clear",     label: "Crisp Air",  pressure: "HIGH", mb: 1019, aimMod: 0,  visCap: 99, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.00 },
    /* 3 */  { id: "windy",     label: "High Wind",  pressure: "MID",  mb: 1013, aimMod: -2, visCap: 99, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.03 },
    /* 4 */  { id: "sandstorm", label: "Dust / Sand",pressure: "MID",  mb: 1011, aimMod: -2, visCap: 10, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.22 },
    /* 5 */  { id: "fog",       label: "Smog Haze",  pressure: "MID",  mb: 1009, aimMod: -1, visCap: 8,  movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.30 },
    /* 6 */  { id: "fog",       label: "Thick Fog",  pressure: "LOW",  mb: 1005, aimMod: -2, visCap: 7,  movePen: 0, isWet: true,  isSnow: false, fogAlpha: 0.38 },
    /* 7 */  { id: "rain",      label: "Light Rain", pressure: "LOW",  mb: 1002, aimMod: -1, visCap: 14, movePen: 0, isWet: true,  isSnow: false, fogAlpha: 0.12 },
    /* 8 */  { id: "rain",      label: "Downpour",   pressure: "LOW",  mb: 997,  aimMod: -2, visCap: 11, movePen: 0, isWet: true,  isSnow: false, fogAlpha: 0.18 },
    /* 9 */  { id: "lightning", label: "Thunder",    pressure: "LOW",  mb: 991,  aimMod: -2, visCap: 10, movePen: 0, isWet: true,  isSnow: false, fogAlpha: 0.20 },
    /* 10 */ { id: "sleet",     label: "Sleet-Mix",  pressure: "LOW",  mb: 995,  aimMod: -2, visCap: 10, movePen: 1, isWet: true,  isSnow: true,  fogAlpha: 0.20 },
    /* 11 */ { id: "snow",      label: "Snowing",    pressure: "LOW",  mb: 999,  aimMod: -1, visCap: 12, movePen: 0, isWet: false, isSnow: true,  fogAlpha: 0.14 },
    /* 12 */ { id: "snow",      label: "Heavy Snow", pressure: "LOW",  mb: 994,  aimMod: -2, visCap: 9,  movePen: 1, isWet: false, isSnow: true,  fogAlpha: 0.22 },
    /* 13 */ { id: "blizzard",  label: "Blizzard",   pressure: "LOW",  mb: 984,  aimMod: -3, visCap: 6,  movePen: 1, isWet: false, isSnow: true,  fogAlpha: 0.36 },
    /* 14 */ { id: "windy",     label: "Gale Front", pressure: "MID",  mb: 1007, aimMod: -2, visCap: 14, movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.08 },
    /* 15 */ { id: "rain",      label: "Acid Rain",  pressure: "LOW",  mb: 998,  aimMod: -1, visCap: 11, movePen: 0, isWet: true,  isSnow: false, fogAlpha: 0.16 },
    /* 16 */ { id: "sleet",     label: "Freezing Mix",pressure:"LOW",  mb: 996,  aimMod: -2, visCap: 10, movePen: 1, isWet: true,  isSnow: true,  fogAlpha: 0.22 },
    /* 17 */ { id: "snow",      label: "Drift Snow", pressure: "MID",  mb: 1004, aimMod: -1, visCap: 13, movePen: 0, isWet: false, isSnow: true,  fogAlpha: 0.10 },
    /* 18 */ { id: "fog",       label: "Ice Mist",   pressure: "HIGH", mb: 1016, aimMod: -1, visCap: 8,  movePen: 0, isWet: false, isSnow: false, fogAlpha: 0.28 },
  ];

  // Adjacency graph for the 19-hex flower [N, NE, SE, S, SW, NW]
  const NEIGHBORS = {
    0:  [1, 3, 2, 1, 18, 14],
    1:  [2, 5, 3, 0, 18, 0],
    2:  [17, 7, 5, 1, 0, 14],
    3:  [1, 5, 6, 4, 0, 0],
    4:  [3, 6, 8, 9, 14, 0],
    5:  [2, 7, 8, 6, 3, 1],
    6:  [5, 8, 9, 4, 3, 5],
    7:  [17, 15, 10, 8, 5, 2],
    8:  [7, 10, 9, 6, 5, 7],
    9:  [8, 10, 13, 15, 4, 6],
    10: [11, 12, 13, 9, 8, 7],
    11: [17, 16, 12, 10, 7, 17],
    12: [11, 13, 13, 9, 10, 11],
    13: [12, 16, 13, 9, 10, 12],
    14: [0, 3, 4, 9, 15, 2],
    15: [7, 16, 9, 14, 8, 7],
    16: [11, 13, 13, 15, 10, 11],
    17: [18, 11, 11, 7, 2, 2],
    18: [0, 1, 17, 11, 14, 0],
  };

  const TEX_HEIGHT = "/games/radiopunk-tactics/assets/textures/tex_1798071581008_512px_height.png";
  const TEX_DIFF   = "/games/radiopunk-tactics/assets/textures/tex_1798071581008_512px_diffuse.png";
  const CLOUD_URL  = "/games/radiopunk-tactics/assets/hextiles/Weather/Jacklecha%20Tileset%20308.png";

  let hImg = null, dImg = null, snowNoisePat = null, puddleNoisePat = null;
  let globalFlowerNode = 7; // Start inclined toward active weather!

  function preloadTextures(onReady) {
    if (!hImg) { hImg = new Image(); hImg.onload = () => { snowNoisePat = null; if (onReady) onReady(); }; hImg.src = TEX_HEIGHT; }
    if (!dImg) { dImg = new Image(); dImg.onload = () => { puddleNoisePat = null; if (onReady) onReady(); }; dImg.src = TEX_DIFF; }
  }

  function initOverworldWeather(crawl, cols, rows) {
    crawl.weather = crawl.weather || {
      node: globalFlowerNode,
      highCenter: { col: 3, row: 2, rad: 5 },
      lowCenter:  { col: cols - 5, row: rows - 4, rad: 6 },
    };
  }

  function stepOverworldWeather(crawl, cols, rows, curBiome) {
    initOverworldWeather(crawl, cols, rows);
    const w = crawl.weather;
    // Drift High & Low pressure centers across the overworld
    w.highCenter.col = (w.highCenter.col + 1 + cols) % cols;
    w.lowCenter.col  = (w.lowCenter.col + 1 + cols) % cols;
    if (Math.random() < 0.45) w.lowCenter.row = Math.max(1, Math.min(rows - 2, w.lowCenter.row + (Math.random() < 0.5 ? -1 : 1)));

    // 2d6 Hex Flower step biased toward wet/snowy states so rain & snow feel alive!
    const distLow = Math.hypot(crawl.pos.col - w.lowCenter.col, crawl.pos.row - w.lowCenter.row);
    const distHigh = Math.hypot(crawl.pos.col - w.highCenter.col, crawl.pos.row - w.highCenter.row);
    const nbs = NEIGHBORS[w.node] || NEIGHBORS[7];
    let pickIdx;
    const roll = 2 + ((Math.random() * 6) | 0) + ((Math.random() * 6) | 0);
    if (distLow <= w.lowCenter.rad || roll >= 7) {
      // Pull toward Rain / Snow / Blizzard / Sleet / Lightning
      pickIdx = (curBiome === "frozen") ? nbs[1] : nbs[2];
    } else if (distHigh <= w.highCenter.rad && roll <= 4) {
      pickIdx = nbs[0];
    } else {
      pickIdx = nbs[roll % nbs.length];
    }
    w.node = pickIdx;
    globalFlowerNode = pickIdx;
    return getState(w.node, curBiome);
  }

  function getState(nodeIdx, biomeId) {
    const idx = (typeof nodeIdx === "number") ? nodeIdx : globalFlowerNode;
    let st = Object.assign({}, FLOWER[idx] || FLOWER[7]);
    // Biome micro-climate nudge (Frozen pushes cold rain into snow/sleet; Silt pushes snow/fog into dust)
    if (biomeId === "frozen" && (st.id === "rain" || st.id === "lightning")) {
      st = Object.assign({}, FLOWER[11], { label: st.id === "lightning" ? "Thundersnow" : "Snowing" });
    } else if (biomeId === "silt" && (st.id === "snow" || st.id === "blizzard")) {
      st = Object.assign({}, FLOWER[4], { label: "Dust Squall" });
    }
    return st;
  }

  function rollBattleWeather(biomeId, crawlWeatherNode) {
    if (typeof crawlWeatherNode === "number") return getState(crawlWeatherNode, biomeId);
    // Standalone Quick Play / Screensaver picks weighted toward evocative weather (snow & rain common!)
    const pool = biomeId === "frozen" ? [11, 12, 13, 10, 16, 17, 18, 2]
      : biomeId === "marsh" ? [7, 8, 9, 5, 6, 15, 10, 1]
      : biomeId === "silt" ? [4, 4, 0, 3, 14, 5, 7]
      : [7, 8, 9, 10, 11, 5, 6, 3, 1];
    globalFlowerNode = pool[(Math.random() * pool.length) | 0];
    return getState(globalFlowerNode, biomeId);
  }

  // Paint 512px texture-noise snow coating & rain/snow puddles straight onto terrainCv!
  function applyWeatherTerrainPass(terrainCtx, padX, padY, cols, rows, hexCenterFn, tAtFn, hexPathFn, rx, ry, weatherState, biomeId) {
    if (!weatherState) return;
    preloadTextures();
    const doSnow = weatherState.isSnow || biomeId === "frozen";
    const doPuddle = weatherState.isWet || weatherState.isSnow;

    if (doSnow && hImg && hImg.complete && hImg.naturalWidth > 0 && !snowNoisePat) {
      snowNoisePat = terrainCtx.createPattern(hImg, "repeat");
    }
    if (doPuddle && dImg && dImg.complete && dImg.naturalWidth > 0 && !puddleNoisePat) {
      puddleNoisePat = terrainCtx.createPattern(dImg, "repeat");
    }

    const sSeed = Math.random() * 50;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = tAtFn(c, r);
      if (t.wall || t.kind === 7 || t.kind === 4) continue;
      const p = hexCenterFn(c, r, t.z);
      const ox = padX + p.cx, oy = padY + p.cy;
      const noise = Math.sin(c * 0.41 + sSeed) * Math.cos(r * 0.37 - sSeed * 0.6);

      // Snow noise frosting across tiles using 512px height texture!
      if (doSnow && noise > -0.15) {
        hexPathFn(terrainCtx, ox, oy, rx - 1, ry - 1);
        terrainCtx.save();
        terrainCtx.fillStyle = snowNoisePat || "rgba(232,244,255,0.42)";
        terrainCtx.globalAlpha = weatherState.id === "blizzard" ? 0.48 : weatherState.isSnow ? 0.36 : 0.24;
        terrainCtx.fill();
        terrainCtx.restore();
      }

      // Rain / Sleet / Snow-melt puddles in low ground noise blotches!
      if (doPuddle && t.z === 0 && noise < -0.35 && t.kind === 0) {
        terrainCtx.save();
        terrainCtx.beginPath();
        terrainCtx.ellipse(ox + noise * 4, oy + 2, 11, 6, 0.2, 0, Math.PI * 2);
        terrainCtx.fillStyle = puddleNoisePat || "rgba(42,96,128,0.52)";
        terrainCtx.globalAlpha = 0.55;
        terrainCtx.fill();
        terrainCtx.strokeStyle = "rgba(180,225,245,0.45)";
        terrainCtx.lineWidth = 1;
        terrainCtx.stroke();
        terrainCtx.restore();
      }
    }
  }

  function drawOverworldPressure(wcCtx, crawl, colStep, rowStep, getImgFn) {
    if (!crawl?.weather) return;
    const { highCenter, lowCenter } = crawl.weather;
    const drawMarker = (pt, lbl, col) => {
      const cx = pt.col * colStep, cy = pt.row * rowStep + ((pt.col & 1) ? rowStep * 0.5 : 0);
      wcCtx.save();
      wcCtx.strokeStyle = col;
      wcCtx.lineWidth = 2;
      wcCtx.setLineDash([5, 4]);
      wcCtx.beginPath();
      wcCtx.ellipse(cx, cy, pt.rad * colStep * 0.65, pt.rad * rowStep * 0.65, 0, 0, Math.PI * 2);
      wcCtx.stroke();
      wcCtx.setLineDash([]);
      const cim = getImgFn ? getImgFn(CLOUD_URL, false) : null;
      if (cim && cim.complete && cim.naturalWidth > 0 && lbl === "L") {
        wcCtx.globalAlpha = 0.8;
        wcCtx.drawImage(cim, cx - 12, cy - 14, 24, 24);
      }
      wcCtx.fillStyle = col;
      wcCtx.font = "bold 10px monospace";
      wcCtx.textAlign = "center";
      wcCtx.fillText(lbl, cx, cy + 4);
      wcCtx.restore();
    };
    drawMarker(highCenter, "H", "#ffd95e");
    drawMarker(lowCenter, "L", "#21cbc2");
  }

  function drawFogHazeOverlay(ctx, viewW, viewH, weatherState, tNow) {
    if (!weatherState || weatherState.fogAlpha <= 0) return;
    ctx.save();
    if (weatherState.id === "sandstorm") ctx.fillStyle = `rgba(182, 134, 72, ${weatherState.fogAlpha})`;
    else if (weatherState.isSnow || weatherState.id === "blizzard") ctx.fillStyle = `rgba(210, 228, 242, ${weatherState.fogAlpha})`;
    else ctx.fillStyle = `rgba(165, 178, 172, ${weatherState.fogAlpha})`;
    ctx.fillRect(0, 0, viewW, viewH);
    // Occasional storm lightning flash
    if (weatherState.id === "lightning" && Math.floor(tNow / 180) % 29 === 0) {
      ctx.fillStyle = "rgba(210, 245, 255, 0.25)";
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.restore();
  }

  window.RPTWeather = {
    FLOWER,
    CLOUD_URL,
    preloadTextures,
    initOverworldWeather,
    stepOverworldWeather,
    getState,
    rollBattleWeather,
    applyWeatherTerrainPass,
    drawOverworldPressure,
    drawFogHazeOverlay,
  };
})();