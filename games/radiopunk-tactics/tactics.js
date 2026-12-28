// Radiopunk Tactics — CDDA-Scale Stacked Hex Engine (Pre-Baked Offscreen Canvas + Prefab Structures)
(function () {
  // Compact CDDA-scale flat-top hexes (~7 hexes fit inside the old single tile footprint)
  const DRAW_W = 42, DRAW_H = 26;
  const RX = DRAW_W * 0.5, RY = DRAW_H * 0.5;
  const COL_STEP = DRAW_W * 0.75 - 1;   // 30.5 px interlocking ink seam
  const ROW_STEP = DRAW_H - 1;          // 25 px
  const LAYER_H = 8;                    // Heroscape Z-step height
  const WORLD_SAVE_KEY = "gp_rp_tactics_crawl_v1";
  const RANGE_MULT = 1.65;              // Scales weapon ranges for CDDA hex density

  const MAP_SIZES = [
    { label: "Skirmish", cols: 36, rows: 26, zoom: 1.12 },
    { label: "Block",    cols: 54, rows: 38, zoom: 0.96 },
    { label: "Sprawl",   cols: 76, rows: 52, zoom: 0.80 },
  ];

  const FACTIONS = [
    { id: "firstman", name: "Firstman Remnant", col: "#21cbc2" },
    { id: "scavs",    name: "Sea of Scavs",     col: "#d9ff3b" },
    { id: "vaster",   name: "Vaster Enforcers", col: "#d82d22" },
    { id: "mutants",  name: "Highrise Mutants", col: "#52ff96" },
    { id: "saurians", name: "Saurians & Kin",   col: "#ff9b3b" },
  ];

  const COLOR_NADES = [
    { id: "red_nade", name: "Crimson Nade", color: "red",    hex: "#d82d22", dmg: 13, desc: "Blood blast, heals thrower 50%" },
    { id: "yel_nade", name: "Adrenal Fire", color: "yellow", hex: "#d9ff3b", dmg: 16, desc: "Fire blast, scorches hex ring" },
    { id: "blu_nade", name: "Psionic Blue", color: "blue",   hex: "#21cbc2", dmg: 10, desc: "Breaks cover, +15% Aim" },
    { id: "grn_nade", name: "Ironskin Bio", color: "green",  hex: "#52ff96", dmg: 11, desc: "Allies inside get +4 AC" },
    { id: "blk_nade", name: "Sump Tar",     color: "black",  hex: "#8c44cc", dmg: 14, desc: "Poisons enemies 3 turns" },
  ];

  const HEX_BASE = "/games/radiopunk-tactics/assets/hextiles/";
  const FALLBACK_HEX_CATS = {
    rock_graybrown: ["Rocky/GrayBrown/Jacklecha Tileset 1038.png","Rocky/GrayBrown/Jacklecha Tileset 1039.png","Rocky/GrayBrown/Jacklecha Tileset 1148.png","Rocky/GrayBrown/Jacklecha Tileset 1149.png"],
    rock_gray:      ["Rocky/Gray/Jacklecha Tileset 1056.png","Rocky/Gray/Jacklecha Tileset 2056.png"],
    rock_blue:      ["Rocky/Blues/Jacklecha Tileset 1057.png","Rocky/Blues/Jacklecha Tileset 2057.png"],
    rock_yellow:    ["Rocky/Yellows/Jacklecha Tileset 1035.png","Rocky/Yellows/Jacklecha Tileset 1112.png"],
    rock_orange:    ["Rocky/Reds/Orange/Jacklecha Tileset 1032.png"],
    rock_red:       ["Rocky/Reds/Dark/Jacklecha Tileset 1069.png","Rocky/Reds/Dark/Jacklecha Tileset 1083.png"],
    cracked:        ["Cracked Earth/Jacklecha Tileset 1014.png","Cracked Earth/Jacklecha Tileset 1015.png"],
    crater:         ["Craters/mat/Jacklecha Tileset 1023.png"],
    grass_dark:     ["Grassy/Dark/Jacklecha Tileset 1048.png","Grassy/Dark/Jacklecha Tileset 2048.png"],
    grass_dry:      ["Grassy/Dry/Jacklecha Tileset 1034.png","Grassy/Dry/Jacklecha Tileset 1049.png"],
    grass_green:    ["Grassy/Green/Jacklecha Tileset 1041.png"],
    sand_tan:       ["Sandy/Sand Colored/Tan/Jacklecha Tileset 2140.png","Sandy/Sand Colored/Tan/Jacklecha Tileset 2141.png"],
    sand_dark:      ["Sandy/Sand Colored/Dark/Jacklecha Tileset 1091.png","Sandy/Sand Colored/Dark/Jacklecha Tileset 2091.png"],
    sand_red:       ["Sandy/Red/Jacklecha Tileset 1090.png"],
    snow:           ["Snow and Ice/Snow/Jacklecha Tileset 1050.png","Snow and Ice/Snow/Jacklecha Tileset 1103.png"],
    glacier_blue:   ["Snow and Ice/Glacier/Blue/Jacklecha Tileset 1063.png"],
    swamp_cold:     ["Swampy/Cold/Jacklecha Tileset 1059.png"],
    swamp_warm:     ["Swampy/Warm/Jacklecha Tileset 1000.png","Swampy/Warm/Jacklecha Tileset 1047.png"],
    water_shallow:  ["Water/Shallow/Blue/Jacklecha Tileset 1001.png"],
    water_shallow_green: ["Water/Shallow/Green/Jacklecha Tileset 2103.png"],
    water_deep:     ["Water/Deep/Blue/Jacklecha Tileset 1073.png","Water/Deep/Blue/Jacklecha Tileset 1136.png"],
    city:           ["Settlements/City/City/Jacklecha Tileset 1029.png","Settlements/City/City/Jacklecha Tileset 1030.png"],
    dense_city:     ["Settlements/City/Dense City/Jacklecha Tileset 1010.png"],
    rural_cold:     ["Settlements/Rural/Cold Rural/Jacklecha Tileset 1058.png"],
    rural_warm:     ["Settlements/Rural/Warm Rural/Jacklecha Tileset 1088.png"],
    dock:           ["Settlements/Dock/Jacklecha Tileset 2013.png"],
    forest_overlay: ["Foresty/Style A/Style A Overlay/Jacklecha Tileset 2113.png"],
    forest_snow:    ["Foresty/Style B/Natural Colors/Snow/Jacklecha Tileset 1124.png"],
    forest_warm:    ["Foresty/Style B/Natural Colors/Warm/Jacklecha Tileset 1127.png"],
    dirt_road:      ["Dirt Roads/Jacklecha Tileset 401.png"],
    fire:           ["Fire/Jacklecha Tileset 302.png"],
    wood_ring:      ["Wooden Walls/Jacklecha Tileset 303.png"],
  };
  let HEX_CATS = {};
  Object.keys(FALLBACK_HEX_CATS).forEach((k) => { HEX_CATS[k] = FALLBACK_HEX_CATS[k].map((p) => encodeURI(HEX_BASE + p)); });

  function sanitizeHexCats(cats) {
    const out = Object.assign({}, cats);
    // Fix build_hex_manifest "coloRED" substring merge
    if (out.sand_red && out.sand_red.length) {
      const tan = [], dark = [], red = [];
      out.sand_red.forEach((u) => { if (u.includes("/Tan/")) tan.push(u); else if (u.includes("/Dark/")) dark.push(u); else red.push(u); });
      if (tan.length) out.sand_tan = tan;
      if (dark.length) out.sand_dark = dark;
      out.sand_red = red.length ? red : tan;
    }
    if (out.wood_wall) {
      const full = out.wood_wall.filter((u) => u.includes("303."));
      out.wood_ring = full.length ? full : out.wood_wall;
    }
    // Keep cracked dark/muted (skip 2014-2021 bright white tiles that break visual hierarchy)
    if (out.cracked) out.cracked = out.cracked.filter((u) => !/201[4-9]|202[01]/.test(u));
    return out;
  }

  // Tight muted palettes per biome so structures & units read instantly like CDDA
  const BIOMES = {
    shaft: {
      name: "Shaft 04 Pit", bg: "#121310",
      floorA: "rock_graybrown", floorB: "rock_gray", high: "rock_gray", wall: "rock_red",
      road: "cracked", acid: "water_shallow_green", water: "water_deep", ov: "",
      sideLo: ["#3b372e", "#2b2821", "#1c1a15"], sideHi: ["#4a4c4b", "#353736", "#232524"],
    },
    frozen: {
      name: "Frozen Overpass", bg: "#11181d",
      floorA: "snow", floorB: "rock_blue", high: "glacier_blue", wall: "rock_blue",
      road: "rock_gray", acid: "swamp_cold", water: "water_deep", ov: "forest_snow",
      sideLo: ["#4b5e6d", "#364450", "#222c34"], sideHi: ["#617e94", "#455b6b", "#2c3b46"],
    },
    silt: {
      name: "Silt Crossing", bg: "#1a140d",
      floorA: "sand_tan", floorB: "sand_dark", high: "rock_yellow", wall: "rock_orange",
      road: "cracked", acid: "swamp_warm", water: "water_shallow", ov: "forest_warm",
      sideLo: ["#735837", "#543f26", "#362817"], sideHi: ["#85472d", "#63331f", "#402013"],
    },
    cargo: {
      name: "Vaster Cargo Deck", bg: "#111413",
      floorA: "rock_gray", floorB: "rock_graybrown", high: "cracked", wall: "rock_red",
      road: "city", acid: "water_shallow_green", water: "water_deep", ov: "",
      sideLo: ["#3d4442", "#2b302f", "#1a1e1d"], sideHi: ["#524f40", "#3b392e", "#24231c"],
    },
    marsh: {
      name: "Lowland Marsh", bg: "#0f1510",
      floorA: "grass_dark", floorB: "grass_dry", high: "grass_green", wall: "rock_graybrown",
      road: "sand_dark", acid: "swamp_warm", water: "water_shallow", ov: "forest_overlay",
      sideLo: ["#35412d", "#242d1e", "#161c12"], sideHi: ["#524a39", "#3c3629", "#252119"],
    },
  };

  const FALLBACK_ITEMS = [
    { id: "eel54_dmr", display_name: "Eel-54 DMR", role: "sniper", range: 18, opt_range: 11, damage: 15, knockback: 0, value: 90, icon: "/assets/wiki/sniperriflevaster54nato308eelimportfoldabledmr.webp" },
    { id: "radiosmg", display_name: "RadioSMG", role: "gun", range: 12, opt_range: 7, damage: 11, knockback: 0, value: 65, icon: "/assets/wiki/radiosmg.webp" },
    { id: "pump_shotgun", display_name: "Pump Shotgun", role: "gun", range: 9, opt_range: 4, damage: 15, knockback: 1, value: 70, icon: "/assets/wiki/pumpshotgun.webp" },
    { id: "vaster_police_pistol", display_name: "Vaster Pistol", role: "gun", range: 11, opt_range: 6, damage: 10, knockback: 0, value: 45, icon: "/assets/wiki/policepistol.webp" },
    { id: "lead_pipe", display_name: "Lead Pipe", role: "melee", range: 1, opt_range: 1, damage: 12, knockback: 1, value: 25, icon: "/assets/wiki/lead_pipe.webp" },
    { id: "knife", display_name: "Knife", role: "melee", range: 1, opt_range: 1, damage: 10, knockback: 1, value: 20, icon: "/assets/wiki/knife.webp" },
    { id: "mint_luft_cigs", display_name: "Mint Lufts", role: "vice", description: "+15% Aim & +3 Move", value: 18, icon: "/assets/wiki/mintlufts.webp" },
    { id: "health_kit", display_name: "Health Kit", role: "heal", description: "Heal +12 HP or Revive pal", value: 35, icon: "/assets/wiki/healthkit.webp" },
  ];

  const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
  const wcCv = document.getElementById("wc-cv"), wcCtx = wcCv.getContext("2d");

  // Offscreen baked terrain canvas & pre-scaled stamp cache for zero-lag rendering
  const terrainCv = document.createElement("canvas"), terrainCtx = terrainCv.getContext("2d");
  let terrainPadX = 64, terrainPadY = 96;
  const IMG_CACHE = {}, STAMP_CACHE = {};

  let viewW = 900, viewH = 600, dpr = 1;
  let camX = 0, camY = 0, targetCamX = 0, targetCamY = 0, zoom = 0.96, shake = 0;
  let needsDraw = true, lastFrameMs = 0, slowSkip = false;

  let ITEMS = FALLBACK_ITEMS, ROSTER = {}, ac = null;
  let cols = 54, rows = 38, biomeId = "shaft", sizeIdx = 1;
  let tiles = [], units = [], tracers = [], particles = [], floats = [], matchId = 0;
  let nFactions = 2, turn = 1, activeSide = 0, selId = null, actionMode = "primary", hover = null;
  let mode = "solo", gameOver = false, tutStep = -1, screenLoopTimer = null;
  let aiTimer = null, aiThinkEnd = 0, aiRoll = 3;
  let reachCache = null; // { uid, col, row, moveRange, dist, list }
  let keys = {}, pointerDown = false, dragBtn = 0, isDragging = false, lastPtr = { x: 0, y: 0 }, downPtr = { x: 0, y: 0 };
  let ws = null, mySlot = 0, cachedRooms = [];
  let crawl = null, pendingEncounter = null, wcHover = null, wcOffX = 0, wcOffY = 0, wcScale = 1, shopStock = [];

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const d20 = () => 1 + ((Math.random() * 20) | 0);
  const d6 = () => 1 + ((Math.random() * 6) | 0);
  const cloneObj = (o) => JSON.parse(JSON.stringify(o));
  const tAt = (c, r) => tiles[r * cols + c];
  const inB = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows;
  const hexFromCat = (cat) => (HEX_CATS[cat] && HEX_CATS[cat].length) ? HEX_CATS[cat][0] : "";
  const hexRandFromCat = (cat) => (HEX_CATS[cat] && HEX_CATS[cat].length) ? pick(HEX_CATS[cat]) : "";
  const unitAt = (c, r) => units.find((u) => (u.hp > 0 || u.downed > 0) && u.col === c && u.row === r);
  const getActiveUnit = () => units.find((u) => u.id === selId && u.hp > 0) || null;
  const pickItem = (roles) => { const p = ITEMS.filter((x) => roles.includes(x.role)); return cloneObj(p.length ? pick(p) : FALLBACK_ITEMS[0]); };

  function markDirty() { needsDraw = true; }

  // Load image + bake crisp 42x26 offscreen stamp once so Canvas never rescales PNGs per frame
  function getImg(src, bakeStamp) {
    if (!src) return null;
    let im = IMG_CACHE[src];
    if (!im) {
      im = new Image();
      im.onload = () => {
        if (bakeStamp && !STAMP_CACHE[src]) {
          const sc = document.createElement("canvas");
          sc.width = DRAW_W; sc.height = DRAW_H;
          const sctx = sc.getContext("2d");
          sctx.imageSmoothingEnabled = false;
          sctx.drawImage(im, 0, 0, DRAW_W, DRAW_H);
          STAMP_CACHE[src] = sc;
        }
        if (tiles.length) bakeAllTerrain();
        markDirty();
      };
      im.src = src;
      IMG_CACHE[src] = im;
    }
    return im;
  }
  const getStamp = (src) => STAMP_CACHE[src] || null;

  function beep(freq, dur, type) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (dur || 0.08));
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (dur || 0.08));
    } catch (_) {}
  }

  // Flat-top odd-q hex math
  function oddqToCube(col, row) { const r = row - ((col - (col & 1)) >> 1); return { q: col, r, s: -col - r }; }
  function cubeToOddq(q, r) { return { col: q, row: r + ((q - (q & 1)) >> 1) }; }
  function cubeRound(qf, rf, sf) {
    let q = Math.round(qf), r = Math.round(rf), s = Math.round(sf);
    const qd = Math.abs(q - qf), rd = Math.abs(r - rf), sd = Math.abs(s - sf);
    if (qd > rd && qd > sd) q = -r - s; else if (rd > sd) r = -q - s; else s = -q - r;
    return { q, r, s };
  }
  function hexDist(c0, r0, c1, r1) {
    const a = oddqToCube(c0, r0), b = oddqToCube(c1, r1);
    return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));
  }
  function neighborsIn(c, r, maxC, maxR) {
    const dirs = (c & 1) ? [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]] : [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
    const out = [];
    for (const [dc, dr] of dirs) { const nc = c + dc, nr = r + dr; if (nc >= 0 && nc < maxC && nr >= 0 && nr < maxR) out.push({ col: nc, row: nr }); }
    return out;
  }
  const hexNeighbors = (c, r) => neighborsIn(c, r, cols, rows);
  function hexLine(c0, r0, c1, r1) {
    const a = oddqToCube(c0, r0), b = oddqToCube(c1, r1);
    const n = Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));
    if (n === 0) return [{ col: c0, row: r0 }];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const cu = cubeRound(a.q + (b.q - a.q) * t + 1e-6, a.r + (b.r - a.r) * t + 1e-6, a.s + (b.s - a.s) * t - 2e-6);
      const od = cubeToOddq(cu.q, cu.r);
      if (inB(od.col, od.row)) out.push(od);
    }
    return out;
  }
  function hexCenterWorld(col, row, z) {
    const cx = col * COL_STEP, baseCy = row * ROW_STEP + ((col & 1) ? ROW_STEP * 0.5 : 0);
    return { cx, baseCy, cy: baseCy - (z || 0) * LAYER_H };
  }
  function pointInHex(px, py, cx, cy, rx, ry) {
    const ax = Math.abs(px - cx), ay = Math.abs(py - cy);
    return ax <= rx && ay <= ry && (2 * ry * ax + rx * ay) <= (2 * rx * ry);
  }
  function pickHexAtScreen(sx, sy) {
    if (!tiles.length) return null;
    const wx = (sx - viewW * 0.5) / zoom + camX, wy = (sy - viewH * 0.5) / zoom + camY;
    // Narrow row/col window around cursor instead of scanning all 4,000 hexes
    const cEst = Math.round(wx / COL_STEP), rEst = Math.round(wy / ROW_STEP);
    const rMin = clamp(rEst - 3, 0, rows - 1), rMax = clamp(rEst + 6, 0, rows - 1);
    const cMin = clamp(cEst - 2, 0, cols - 1), cMax = clamp(cEst + 2, 0, cols - 1);
    for (let r = rMax; r >= rMin; r--) for (let parity = 1; parity >= 0; parity--) {
      for (let c = cMin; c <= cMax; c++) {
        if ((c & 1) !== parity) continue;
        const p = hexCenterWorld(c, r, tAt(c, r).z);
        if (pointInHex(wx, wy, p.cx, p.cy, RX, RY)) return { col: c, row: r };
      }
    }
    return null;
  }
  function hexPath(tc, cx, cy, rx, ry) {
    tc.beginPath();
    tc.moveTo(cx + rx, cy); tc.lineTo(cx + rx * 0.5, cy + ry); tc.lineTo(cx - rx * 0.5, cy + ry);
    tc.lineTo(cx - rx, cy); tc.lineTo(cx - rx * 0.5, cy - ry); tc.lineTo(cx + rx * 0.5, cy - ry);
    tc.closePath();
  }

  function pushFeed(txt, col) {
    const kf = document.getElementById("kill-feed"), div = document.createElement("div");
    div.className = "kf-line"; div.style.borderLeftColor = col || "#d9ff3b"; div.textContent = txt;
    kf.prepend(div); while (kf.children.length > 2) kf.lastChild.remove();
  }
  function addFloat(col, row, txt, color) {
    const p = hexCenterWorld(col, row, inB(col, row) ? tAt(col, row).z : 0);
    floats.push({ x: p.cx, y: p.cy - 20, txt, col: color || "#f2ede2", life: 52 });
    markDirty();
  }
  function addSparks(wx, wy, color, count) {
    const cap = slowSkip ? 4 : count;
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.7 + Math.random() * 2.2;
      particles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.1, life: 14 + ((Math.random() * 10) | 0), col: color });
    }
    markDirty();
  }
  function focusTile(col, row) {
    if (!inB(col, row)) return;
    const p = hexCenterWorld(col, row, tAt(col, row).z);
    targetCamX = p.cx; targetCamY = p.cy; markDirty();
  }
  function invalidateReach() { reachCache = null; }

  // CDDA-scale architectural prefabs: bending walls, rooms with doors, watchtowers, checkpoints
  function setTile(c, r, patch) {
    if (!inB(c, r)) return;
    Object.assign(tAt(c, r), patch);
  }
  function stampBuilding(cx, cy, bio, wallTex, floorTex, radX, radY, withDoor) {
    const doorSide = (Math.random() * 4) | 0;
    for (let dy = -radY; dy <= radY; dy++) for (let dx = -radX; dx <= radX; dx++) {
      const c = cx + dx, r = cy + dy;
      if (!inB(c, r)) continue;
      const edge = (dx === -radX || dx === radX || dy === -radY || dy === radY);
      if (edge) {
        const isDoor = withDoor && (
          (doorSide === 0 && dy === radY && dx === 0) ||
          (doorSide === 1 && dy === -radY && dx === 0) ||
          (doorSide === 2 && dx === -radX && dy === 0) ||
          (doorSide === 3 && dx === radX && dy === 0)
        );
        const broken = Math.random() < 0.14;
        if (isDoor) setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex, ov: "" });
        else if (broken) setTile(c, r, { kind: 2, wall: false, z: 1, coverHp: 14, base: floorTex, ov: "" });
        else setTile(c, r, { kind: 1, wall: true, z: 2, base: wallTex, ov: "" });
      } else {
        setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex, ov: "" });
      }
    }
    if (Math.random() < 0.85) setTile(cx, cy, { kind: 6, wall: false, z: 0, base: floorTex });
    if (Math.random() < 0.5 && inB(cx + 1, cy)) setTile(cx + 1, cy, { kind: 2, coverHp: 12, wall: false });
  }
  function stampTower(cx, cy, highTex, wallTex) {
    // 7-hex raised watchtower platform + rim walls + ramp entry
    setTile(cx, cy, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
    const nbs = hexNeighbors(cx, cy);
    const rampIdx = (Math.random() * nbs.length) | 0;
    nbs.forEach((n, i) => {
      if (i === rampIdx) {
        setTile(n.col, n.row, { z: 1, kind: 5, wall: false, base: highTex, ov: hexFromCat("dirt_road") });
      } else if (i % 2 === 0) {
        setTile(n.col, n.row, { z: 2, kind: 2, coverHp: 16, wall: false, base: highTex, ov: "" });
      } else {
        setTile(n.col, n.row, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
      }
    });
    if (Math.random() < 0.7) setTile(cx, cy, { kind: 6 });
    const back = nbs[(rampIdx + 3) % nbs.length];
    if (back && tAt(back.col, back.row).kind !== 6) setTile(back.col, back.row, { z: 3, kind: 1, wall: true, base: wallTex });
  }
  function stampBendingWall(sc, sr, len, wallTex, floorTex) {
    let c = sc, r = sr, dirIdx = (Math.random() * 6) | 0;
    for (let i = 0; i < len; i++) {
      if (!inB(c, r)) break;
      if (i > 0 && Math.random() < 0.25) dirIdx = (dirIdx + (Math.random() < 0.5 ? 1 : 5)) % 6;
      const gap = i === ((len / 2) | 0);
      if (gap) setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex });
      else if (Math.random() < 0.22) setTile(c, r, { kind: 2, wall: false, z: 0, coverHp: 14, base: floorTex });
      else setTile(c, r, { kind: 1, wall: true, z: 1, base: wallTex, ov: "" });
      if (i === 0 && Math.random() < 0.6) {
        const nb = hexNeighbors(c, r)[0];
        if (nb && tAt(nb.col, nb.row).kind === 0) setTile(nb.col, nb.row, { kind: 3, coverHp: 8 });
      }
      const nexts = hexNeighbors(c, r);
      const step = nexts[dirIdx % nexts.length];
      if (!step) break;
      c = step.col; r = step.row;
    }
  }

  function buildMap(bId, sIdx) {
    biomeId = BIOMES[bId] ? bId : "shaft";
    sizeIdx = clamp(Number(sIdx) || 0, 0, MAP_SIZES.length - 1);
    cols = MAP_SIZES[sizeIdx].cols; rows = MAP_SIZES[sizeIdx].rows;
    const bio = BIOMES[biomeId];

    // Pick ONE consistent tile per role for the whole map — instant CDDA readability!
    const tFloorA = hexRandFromCat(bio.floorA) || hexFromCat("rock_graybrown");
    const tFloorB = hexRandFromCat(bio.floorB) || tFloorA;
    const tHigh   = hexRandFromCat(bio.high) || tFloorB;
    const tWall   = hexRandFromCat(bio.wall) || tHigh;
    const tRoad   = hexRandFromCat(bio.road) || tFloorB;
    const tAcid   = hexRandFromCat(bio.acid) || tFloorB;
    const tWater  = hexRandFromCat(bio.water) || tAcid;
    const tOv     = bio.ov ? hexRandFromCat(bio.ov) : "";
    const tRing   = hexFromCat("wood_ring");
    const tDirt   = hexFromCat("dirt_road");
    [tFloorA, tFloorB, tHigh, tWall, tRoad, tAcid, tWater, tOv, tRing, tDirt, hexFromCat("fire")].forEach((u) => getImg(u, true));

    // Simple smooth value-noise patches (no random polka-dot confetti!)
    const seedA = Math.random() * 100, seedB = Math.random() * 100;
    const patch = (c, r, sc, sd) => Math.sin(c * sc + sd) * Math.cos(r * sc * 1.1 - sd * 0.7) + 0.5 * Math.sin((c + r) * sc * 0.6 + sd);

    tiles = new Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n1 = patch(c, r, 0.23, seedA), n2 = patch(c, r, 0.16, seedB);
      let z = n1 > 0.72 ? 1 : 0;
      let kind = 0, base = n1 > 0.15 ? tFloorA : tFloorB, ov = "";
      if (z === 1) base = tHigh;
      else if (n2 < -0.92 && c > 4 && c < cols - 5 && r > 4 && r < rows - 5) {
        kind = n2 < -1.12 ? 7 : 4;
        base = kind === 7 ? tWater : tAcid;
      } else if (tOv && n2 > 0.78 && Math.random() < 0.35) {
        ov = tOv;
      }
      tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, wall: false, scorch: false };
    }

    // Winding road spine across the map linking compounds
    let rc = 2, rr = (rows / 2) | 0;
    while (rc < cols - 2) {
      setTile(rc, rr, { kind: 0, wall: false, z: 0, base: tRoad, ov: "" });
      if (inB(rc, rr + 1)) setTile(rc, rr + 1, { kind: 0, wall: false, z: 0, base: tRoad, ov: "" });
      if (Math.random() < 0.28) rr = clamp(rr + (Math.random() < 0.5 ? -1 : 1), 4, rows - 5);
      rc++;
    }

    // Stamp real man-sized buildings, towers & bending barricade walls
    const nBld = sizeIdx === 0 ? 3 : sizeIdx === 1 ? 5 : 8;
    for (let i = 0; i < nBld; i++) {
      const bx = 7 + ((Math.random() * (cols - 14)) | 0);
      const by = 6 + ((Math.random() * (rows - 12)) | 0);
      if (Math.random() < 0.42) stampTower(bx, by, tHigh, tWall);
      else stampBuilding(bx, by, bio, tWall, tRoad, 2 + ((Math.random() * 2) | 0), 2, true);
    }
    const nWalls = sizeIdx === 0 ? 4 : sizeIdx === 1 ? 7 : 11;
    for (let i = 0; i < nWalls; i++) {
      const wx = 5 + ((Math.random() * (cols - 10)) | 0);
      const wy = 4 + ((Math.random() * (rows - 8)) | 0);
      stampBendingWall(wx, wy, 5 + ((Math.random() * 5) | 0), tWall, tFloorB);
    }

    // Scattered fuel barrels & crate pairs near fighting lanes
    const nProps = sizeIdx === 0 ? 12 : sizeIdx === 1 ? 22 : 34;
    for (let i = 0; i < nProps; i++) {
      const pc = 4 + ((Math.random() * (cols - 8)) | 0), pr = 4 + ((Math.random() * (rows - 8)) | 0);
      const t = tAt(pc, pr);
      if (t.kind !== 0 || t.wall) continue;
      if (Math.random() < 0.38) { t.kind = 3; t.coverHp = 8; }
      else { t.kind = 2; t.coverHp = 14; if (biomeId === "marsh") t.ov = tRing; }
    }

    // Auto-place ramps along steep edges so towers & ridges stay climbable
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = tAt(c, r);
      if (t.kind === 0 && !t.wall && hexNeighbors(c, r).some((n) => !tAt(n.col, n.row).wall && tAt(n.col, n.row).z >= t.z + 2)) {
        t.kind = 5; t.ov = tDirt;
      }
    }

    terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2);
    terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2);
    bakeAllTerrain();
    invalidateReach();
    markDirty();
  }

  // ---------- Offscreen Baked Terrain Renderer (1 drawImage per frame!) ----------
  function drawTileTo(tc, c, r, bio) {
    const t = tAt(c, r);
    const ox = terrainPadX + c * COL_STEP;
    const baseY = terrainPadY + r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0);
    const oy = baseY - t.z * LAYER_H;

    // Extruded stacked sides
    const dp = (t.z + 1) * LAYER_H + (t.wall ? 5 : 0);
    const sides = t.z >= 2 ? bio.sideHi : bio.sideLo;
    tc.strokeStyle = "#080807"; tc.lineWidth = 1;
    const drawFace = (col, x0, y0, x1, y1) => {
      tc.fillStyle = col; tc.beginPath();
      tc.moveTo(x0, y0); tc.lineTo(x1, y1); tc.lineTo(x1, y1 + dp); tc.lineTo(x0, y0 + dp);
      tc.closePath(); tc.fill(); tc.stroke();
    };
    drawFace(sides[0], ox - RX, oy, ox - RX * 0.5, oy + RY);
    drawFace(sides[1], ox - RX * 0.5, oy + RY, ox + RX * 0.5, oy + RY);
    drawFace(sides[2], ox + RX * 0.5, oy + RY, ox + RX, oy);

    // Top cap pre-scaled stamp
    const st = getStamp(t.base);
    if (st) tc.drawImage(st, ox - RX, oy - RY);
    else {
      hexPath(tc, ox, oy, RX, RY);
      tc.fillStyle = t.wall ? "#6d3b2e" : t.kind === 4 ? "#2f6b29" : t.kind === 7 ? "#204e6e" : t.z >= 1 ? "#636259" : "#444135";
      tc.fill(); tc.strokeStyle = "#080807"; tc.lineWidth = 1.2; tc.stroke();
    }
    if (t.ov) {
      const ovSt = getStamp(t.ov);
      if (ovSt) tc.drawImage(ovSt, ox - RX, oy - RY);
    }
    if (t.wall) {
      // Dark cap edge highlight so man-sized building walls pop immediately
      hexPath(tc, ox, oy, RX - 1.5, RY - 1);
      tc.fillStyle = "rgba(8,8,7,0.38)"; tc.fill();
      tc.strokeStyle = "#080807"; tc.lineWidth = 1.8; tc.stroke();
    }
    if (t.scorch) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(8,8,7,0.4)"; tc.fill(); }
    if (t.hz === 1) {
      hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(217,255,59,0.28)"; tc.fill();
      const fi = getStamp(hexFromCat("fire")); if (fi) tc.drawImage(fi, ox - 14, oy - 14, 28, 22);
    } else if (t.hz === 2) {
      hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(140,68,204,0.4)"; tc.fill();
    }
    if (t.kind === 4) { hexPath(tc, ox, oy, RX - 3, RY - 2); tc.fillStyle = "rgba(82,255,150,0.25)"; tc.fill(); }
    if (t.kind === 2) {
      tc.fillStyle = "#8a683a"; tc.fillRect(ox - 8, oy - 9, 16, 12);
      tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 8, oy - 9, 16, 12);
    } else if (t.kind === 3) {
      tc.fillStyle = "#d82d22"; tc.fillRect(ox - 6, oy - 11, 12, 14);
      tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 6, oy - 11, 12, 14);
      tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 4, oy - 7, 8, 3);
    } else if (t.kind === 6) {
      tc.fillStyle = "#c5b66e"; tc.fillRect(ox - 7, oy - 7, 14, 10);
      tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 7, oy - 7, 14, 10);
    } else if (t.kind === 5) {
      tc.fillStyle = "rgba(242,237,226,0.75)"; tc.font = "bold 8px monospace"; tc.textAlign = "center";
      tc.fillText("^", ox, oy + 3); tc.textAlign = "left";
    }
  }

  function bakeAllTerrain() {
    const bio = BIOMES[biomeId] || BIOMES.shaft;
    terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height);
    for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) {
      drawTileTo(terrainCtx, c, r, bio);
    }
    markDirty();
  }
  function rebakePatch(cc, cr) {
    const bio = BIOMES[biomeId] || BIOMES.shaft;
    const p = hexCenterWorld(cc, cr, 0);
    const rx0 = terrainPadX + p.cx - COL_STEP * 2.5, ry0 = terrainPadY + p.baseCy - ROW_STEP * 3.5;
    const rw = COL_STEP * 5, rh = ROW_STEP * 6;
    terrainCtx.save();
    terrainCtx.beginPath(); terrainCtx.rect(rx0, ry0, rw, rh); terrainCtx.clip();
    terrainCtx.clearRect(rx0, ry0, rw, rh);
    const r0 = clamp(cr - 3, 0, rows - 1), r1 = clamp(cr + 4, 0, rows - 1);
    const c0 = clamp(cc - 3, 0, cols - 1), c1 = clamp(cc + 3, 0, cols - 1);
    for (let r = r0; r <= r1; r++) for (let par = 0; par <= 1; par++) for (let c = c0; c <= c1; c++) {
      if ((c & 1) === par) drawTileTo(terrainCtx, c, r, bio);
    }
    terrainCtx.restore();
    markDirty();
  }

  function findSpawnHex(bc, br, used) {
    for (let rad = 0; rad <= 10; rad++) {
      for (let r = br - rad; r <= br + rad; r++) for (let c = bc - rad; c <= bc + rad; c++) {
        if (!inB(c, r) || used.has(`${c},${r}`)) continue;
        const t = tAt(c, r);
        if (t.wall || t.kind === 2 || t.kind === 3 || t.kind === 4 || t.kind === 7) continue;
        used.add(`${c},${r}`); return { col: c, row: r };
      }
    }
    return { col: clamp(bc, 1, cols - 2), row: clamp(br, 1, rows - 2) };
  }

  function spawnSquad(side, facObj, customList) {
    const pool = (ROSTER[facObj.id] && ROSTER[facObj.id].length) ? ROSTER[facObj.id] : [{ name: facObj.name, img: "" }];
    const corners = [[4, 4], [cols - 5, rows - 5], [cols - 5, 4], [4, rows - 5]];
    const [bc, br] = corners[side % 4];
    const usedCoords = new Set(), usedSprites = new Set();
    const count = customList ? customList.length : 3;
    return Array.from({ length: count }, (_, i) => {
      const spot = findSpawnHex(bc, br, usedCoords), cp = customList ? customList[i] : null;
      let sp = cp ? { name: cp.name, img: cp.sprite } : pick(pool);
      if (!cp) { for (let k = 0; k < 10 && usedSprites.has(sp.img); k++) sp = pick(pool); usedSprites.add(sp.img); }
      getImg(sp.img, false);
      const p = hexCenterWorld(spot.col, spot.row, tAt(spot.col, spot.row).z);
      return {
        id: `${side}-${i}`, side, facName: facObj.name, colHex: facObj.col,
        name: sp.name, sprite: sp.img, col: spot.col, row: spot.row, drawX: p.cx, drawY: p.cy,
        hp: cp ? Math.max(8, cp.hp) : 28, maxHp: cp ? cp.maxHp : 28, downed: 0, ac: 11, skill: cp ? cp.skill : 4,
        moveRange: 8, movedThisTurn: false, canMoveOrNade: true, canAttack: true, canItem: true,
        weapon: cp ? cp.weapon : pickItem(["sniper", "gun"]), melee: cp ? cp.melee : pickItem(["melee"]),
        nade: cp ? cp.nade : cloneObj(pick(COLOR_NADES)), item: cp ? cp.item : pickItem(["heal", "vice"]),
        ammo: 6, maxAmmo: 6, nadeUses: 1, itemUses: 2, aimBuff: 0, acBuff: 0, poison: 0,
        kills: cp ? (cp.kills || 0) : 0, partyIdx: cp ? i : -1,
      };
    });
  }

  // LoS, cover, cached reachability, odds
  function hasLoS(c0, r0, c1, r1) {
    const line = hexLine(c0, r0, c1, r1);
    const z0 = tAt(c0, r0).z + 1.15, z1 = tAt(c1, r1).z + 1.15, n = line.length - 1;
    for (let i = 1; i < n; i++) {
      const t = tAt(line[i].col, line[i].row), rayZ = z0 + (z1 - z0) * (i / n);
      if ((t.wall && t.z + 1.1 >= rayZ) || t.z > rayZ + 0.15) return false;
    }
    return true;
  }
  function coverBonus(tc, tr, sc, sr) {
    const line = hexLine(tc, tr, sc, sr);
    if (line.length < 3) return 0;
    const at = tAt(line[1].col, line[1].row), tt = tAt(tc, tr);
    return (at.wall || at.kind === 2 || at.z >= tt.z + 1) ? 3 : 0;
  }
  const calcEffectiveMaxRange = (u, tz) => Math.round((u.weapon.range || 10) * RANGE_MULT) + Math.max(0, tAt(u.col, u.row).z - tz) * 3;
  function calcShotOdds(u, tgt) {
    const d = hexDist(u.col, u.row, tgt.col, tgt.row);
    if (d <= 1) return { pct: 100, dc: 0, mod: 20, dist: d, isMelee: true };
    const sz = tAt(u.col, u.row).z, tz = tAt(tgt.col, tgt.row).z;
    const opt = Math.round((u.weapon.opt_range || 7) * RANGE_MULT);
    const rangePen = d > opt ? (d - opt) * 1.15 : 0;
    const mod = Math.round(u.skill + u.aimBuff + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - rangePen);
    const dc = tgt.ac + tgt.acBuff + coverBonus(tgt.col, tgt.row, u.col, u.row);
    return { pct: clamp(Math.round(((21 - (dc - mod)) / 20) * 100), 5, 95), dc, mod, dist: d, isMelee: false };
  }
  function getReach(u) {
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === u.moveRange) {
      return reachCache;
    }
    const dist = new Float32Array(cols * rows).fill(999);
    const list = [];
    dist[u.row * cols + u.col] = 0;
    const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      // Fast min-pop without full sort
      let bi = 0;
      for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0];
      if (cur.c > dist[cur.row * cols + cur.col]) continue;
      list.push(cur);
      const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row);
        if (nt.wall || nt.kind === 2 || nt.kind === 3 || unitAt(nb.col, nb.row)) continue;
        const dz = nt.z - ct.z;
        if (dz > ((ct.kind === 5 || nt.kind === 5) ? 2 : 1)) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz > 0 ? 1.5 : 1);
        const ni = nb.row * cols + nb.col;
        if (nc <= u.moveRange && nc < dist[ni]) { dist[ni] = nc; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr: u.moveRange, dist, list };
    return reachCache;
  }

  // Combat & environment
  function damageTileProp(c, r, dmg) {
    const t = tAt(c, r);
    if (!t || (t.kind !== 2 && t.kind !== 3)) return false;
    t.coverHp -= dmg;
    const p = hexCenterWorld(c, r, t.z); addSparks(p.cx, p.cy, "#c5b66e", 7);
    if (t.coverHp <= 0) {
      const wasB = t.kind === 3; t.kind = 8; t.coverHp = 0; t.scorch = true; t.ov = "";
      rebakePatch(c, r); invalidateReach();
      if (wasB) detonateBarrel(c, r, 0); else addFloat(c, r, "SHATTER!", "#c5b66e");
    } else addFloat(c, r, `CRACK -${dmg}`, "#c5b66e");
    return true;
  }
  function applyKnockback(tgt, sc, sr) {
    if (!tgt || tgt.hp <= 0) return;
    const sa = hexCenterWorld(sc, sr, 0), ta = hexCenterWorld(tgt.col, tgt.row, 0);
    const dx = ta.cx - sa.cx, dy = ta.cy - sa.cy;
    let best = null, bestDot = -999;
    for (const nb of hexNeighbors(tgt.col, tgt.row)) {
      const nt = tAt(nb.col, nb.row);
      if (nt.wall || nt.kind === 2 || nt.kind === 3 || unitAt(nb.col, nb.row) || nt.z > tAt(tgt.col, tgt.row).z + 1) continue;
      const np = hexCenterWorld(nb.col, nb.row, 0), dot = (np.cx - ta.cx) * dx + (np.cy - ta.cy) * dy;
      if (dot > bestDot) { bestDot = dot; best = nb; }
    }
    if (!best) return;
    const drop = tAt(tgt.col, tgt.row).z - tAt(best.col, best.row).z;
    tgt.col = best.col; tgt.row = best.row; invalidateReach();
    if (drop >= 1) damageUnit(tgt, drop * 4, "Gravity", `Fall ${drop}z`, "#ff9b3b");
    else addFloat(tgt.col, tgt.row, "SHOVED!", "#ff9b3b");
    if (tAt(tgt.col, tgt.row).kind === 4) damageUnit(tgt, 4, "Acid Pool", "Burn", "#52ff96");
  }
  function damageUnit(u, dmg, srcName, wepName, col) {
    if (!u || (u.hp <= 0 && u.downed <= 0)) return;
    const p = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    if (u.downed > 0) { u.downed = 0; u.hp = 0; invalidateReach(); addSparks(p.cx, p.cy - 8, "#d82d22", 12); pushFeed(`${srcName} finished off ${u.name}!`, "#d82d22"); return; }
    u.hp = Math.max(0, u.hp - dmg);
    addSparks(p.cx, p.cy - 10, col || "#d82d22", 8); addFloat(u.col, u.row, `-${dmg}`, "#ff5e52");
    if (u.hp === 0) {
      u.downed = 3; shake = Math.max(shake, 5); beep(110, 0.2, "sawtooth");
      pushFeed(`${srcName} (${wepName}) DOWNED ${u.name}!`, "#d82d22");
      const k = units.find((x) => x.name === srcName); if (k) k.kills = (k.kills || 0) + 1;
    } else { beep(210, 0.07, "square"); pushFeed(`${srcName} hit ${u.name} -${dmg} (${wepName})`, col || "#d9ff3b"); }
    markDirty();
  }
  function detonateBarrel(cc, cr, depth) {
    if (depth > 3) return;
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    shake = Math.max(shake, 10); beep(75, 0.25, "sawtooth");
    addSparks(p.cx, p.cy - 8, "#d9ff3b", 18); addFloat(cc, cr, "BOOM!", "#d9ff3b");
    for (const h of [{ col: cc, row: cr }].concat(hexNeighbors(cc, cr))) {
      const t = tAt(h.col, h.row); t.hz = 1; t.scorch = true;
      if (t.kind === 3) { t.kind = 8; t.coverHp = 0; rebakePatch(h.col, h.row); detonateBarrel(h.col, h.row, depth + 1); }
      else if (t.kind === 2) { t.kind = 8; t.coverHp = 0; t.ov = ""; }
      const v = unitAt(h.col, h.row);
      if (v) { damageUnit(v, 16, "Fuel Barrel", "Blast", "#ff7744"); if (h.col !== cc || h.row !== cr) applyKnockback(v, cc, cr); }
    }
    rebakePatch(cc, cr); invalidateReach();
  }
  function detonateNade(u, cc, cr, nade, broadcast) {
    u.canMoveOrNade = false; u.nadeUses = Math.max(0, u.nadeUses - 1);
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    shake = Math.max(shake, 8); beep(85, 0.22, "sawtooth"); addSparks(p.cx, p.cy - 6, nade.hex, 16);
    let dealt = 0;
    for (const h of [{ col: cc, row: cr }].concat(hexNeighbors(cc, cr))) {
      const t = tAt(h.col, h.row);
      if (nade.color === "yellow") { t.hz = 1; t.scorch = true; }
      if (nade.color === "black") t.hz = 2;
      if (nade.color === "blue") t.scorch = true;
      if (t.kind === 2 || t.kind === 3) damageTileProp(h.col, h.row, 20);
      const v = unitAt(h.col, h.row);
      if (v) {
        if (nade.color === "green" && v.side === u.side) { v.acBuff = Math.max(v.acBuff, 4); addFloat(h.col, h.row, "+4 AC", "#52ff96"); }
        else if (v.side !== u.side) { damageUnit(v, nade.dmg, u.name, nade.name, nade.hex); dealt += nade.dmg; if (nade.color === "black") v.poison = 3; if (h.col !== cc || h.row !== cr) applyKnockback(v, cc, cr); }
      }
    }
    rebakePatch(cc, cr); invalidateReach();
    if (nade.color === "red" && dealt > 0) { const hl = Math.ceil(dealt * 0.5); u.hp = Math.min(u.maxHp, u.hp + hl); addFloat(u.col, u.row, `+${hl} BLOOD`, "#ff5e52"); }
    if (nade.color === "blue") { u.aimBuff += 3; addFloat(u.col, u.row, "+15% AIM", "#21cbc2"); }
    addFloat(cc, cr, nade.name.toUpperCase(), nade.hex);
    if (tutStep === 2) setTutStep(3);
    if (broadcast) sendNet({ t: "nade", id: u.id, cx: cc, cy: cr });
    checkWin(); refreshUI();
  }
  function doMove(u, tc, tr, broadcast) {
    u.col = tc; u.row = tr; u.canMoveOrNade = false; u.movedThisTurn = true; beep(310, 0.05, "triangle");
    invalidateReach();
    const t = tAt(tc, tr);
    if (t.kind === 4) damageUnit(u, 4, "Acid Pool", "Burn", "#52ff96");
    if (t.hz === 1) damageUnit(u, 4, "Fire", "Burn", "#d9ff3b");
    if (t.hz === 2) { u.poison = Math.max(u.poison, 2); addFloat(tc, tr, "POISONED", "#8c44cc"); }
    if (t.kind === 6) {
      t.kind = 0; u.ammo = u.maxAmmo; u.nadeUses++; u.itemUses++; rebakePatch(tc, tr);
      if (mode === "crawl" && crawl) { crawl.creds += 18; pushFeed(`${u.name} looted cache (+18 V, +Nade, +Item)!`, "#d9ff3b"); }
      else pushFeed(`${u.name} looted cache (+Ammo, +Nade, +Item)!`, "#d9ff3b");
      beep(620, 0.1, "sine");
    }
    if (tutStep === 0) setTutStep(1);
    focusTile(tc, tr);
    if (broadcast) sendNet({ t: "move", id: u.id, x: tc, y: tr });
    checkWin(); refreshUI(); markDirty();
  }
  function fireTracer(sc, sr, tc, tr, col, onImpact) {
    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);
    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || "#d9ff3b", p: 0, speed: 0.12, onImpact });
    markDirty();
  }
  function doAttack(u, tc, tr, broadcast, forcedRoll) {
    if (!u.canAttack) return;
    const tgt = unitAt(tc, tr), d = hexDist(u.col, u.row, tc, tr);
    if (d <= 1 && tgt && tgt.side !== u.side) {
      u.canAttack = false;
      damageUnit(tgt, u.melee.damage, u.name, u.melee.display_name, u.colHex);
      if (u.melee.knockback) applyKnockback(tgt, u.col, u.row);
      if (tutStep === 1) setTutStep(2);
      if (broadcast) sendNet({ t: "atk", id: u.id, tx: tc, ty: tr, roll: 20 });
      checkWin(); refreshUI(); return;
    }
    if (d > calcEffectiveMaxRange(u, tAt(tc, tr).z) || !hasLoS(u.col, u.row, tc, tr)) return;
    u.canAttack = false; if (u.ammo > 0) u.ammo--;
    beep(470, 0.06, "sawtooth"); shake = Math.max(shake, u.weapon.knockback ? 5 : 2.5);
    const rolled = typeof forcedRoll === "number" ? forcedRoll : d20();

    if (!tgt) {
      fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
        if (!damageTileProp(tc, tr, u.weapon.damage)) { const p = hexCenterWorld(tc, tr, tAt(tc, tr).z); addSparks(p.cx, p.cy - 4, "#ccc", 5); }
        checkWin(); refreshUI();
      });
    } else if (tgt.side !== u.side) {
      const odds = calcShotOdds(u, tgt);
      if (rolled + odds.mod >= odds.dc) {
        fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
          damageUnit(tgt, u.weapon.damage, u.name, u.weapon.display_name, u.colHex);
          if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
          if (u.ammo === 0) { u.ammo = u.maxAmmo; pushFeed(`${u.name} reloaded.`, "#21cbc2"); }
          checkWin(); refreshUI();
        });
      } else {
        const line = hexLine(u.col, u.row, tc, tr);
        const stray = (line.length >= 4 && (rolled % 2 === 0)) ? line[clamp(1 + (rolled % (line.length - 2)), 1, line.length - 2)] : (hexNeighbors(tc, tr)[rolled % hexNeighbors(tc, tr).length] || { col: tc, row: tr });
        fireTracer(u.col, u.row, stray.col, stray.row, "#ff9b3b", () => {
          const by = unitAt(stray.col, stray.row);
          if (by && by.id !== u.id) { damageUnit(by, Math.max(5, Math.round(u.weapon.damage * 0.7)), u.name, "Stray Shot", "#ff9b3b"); addFloat(stray.col, stray.row, "STRAY!", "#ff9b3b"); }
          else if (damageTileProp(stray.col, stray.row, u.weapon.damage)) pushFeed(`${u.name} missed ${tgt.name} and smashed cover!`, "#c5b66e");
          else {
            const p = hexCenterWorld(stray.col, stray.row, tAt(stray.col, stray.row).z);
            addSparks(p.cx, p.cy - 4, "#aaa", 6); tAt(stray.col, stray.row).scorch = true; rebakePatch(stray.col, stray.row);
            pushFeed(`${u.name} missed ${tgt.name} (${odds.pct}% shot)`, "#999"); addFloat(tc, tr, "MISS", "#f2ede2");
          }
          if (u.ammo === 0) { u.ammo = u.maxAmmo; pushFeed(`${u.name} reloaded.`, "#21cbc2"); }
          checkWin(); refreshUI();
        });
      }
    }
    if (tutStep === 1) setTutStep(2);
    if (broadcast) sendNet({ t: "atk", id: u.id, tx: tc, ty: tr, roll: rolled });
    focusTile(tc, tr); refreshUI();
  }
  function doItemOrRevive(u, tc, tr, broadcast) {
    if (!u.canItem || u.itemUses <= 0) return;
    const adj = unitAt(tc, tr); beep(540, 0.12, "sine");
    if (adj && adj.side === u.side && adj.downed > 0 && hexDist(u.col, u.row, tc, tr) <= 1) {
      u.canItem = false; u.itemUses--; adj.downed = 0; adj.hp = u.item.role === "heal" ? 10 : 4;
      pushFeed(`${u.name} revived ${adj.name} (${adj.hp} HP)!`, "#52ff96"); addFloat(adj.col, adj.row, `UP +${adj.hp}`, "#52ff96");
    } else {
      u.canItem = false; u.itemUses--;
      if (u.item.role === "heal") { u.hp = Math.min(u.maxHp, u.hp + 12); u.poison = 0; pushFeed(`${u.name} used ${u.item.display_name} (+12 HP)`, "#52ff96"); addFloat(u.col, u.row, "+12 HP", "#52ff96"); }
      else { u.aimBuff += 3; u.moveRange += 3; invalidateReach(); pushFeed(`${u.name} popped ${u.item.display_name} (+15% Aim, +3 Move)`, "#21cbc2"); addFloat(u.col, u.row, "SURGE!", "#21cbc2"); }
    }
    if (tutStep === 3) setTutStep(-1);
    if (broadcast) sendNet({ t: "itm", id: u.id, tx: tc, ty: tr });
    refreshUI(); markDirty();
  }

  // Turn engine & fast sampled 1d6s AI brain
  function clearTimers() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (screenLoopTimer) { clearTimeout(screenLoopTimer); screenLoopTimer = null; }
    aiThinkEnd = 0; document.getElementById("think-pill").classList.remove("show");
  }
  function spreadFireTick() {
    const ignite = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (tAt(c, r).hz === 1 && Math.random() < 0.08) {
        const dry = hexNeighbors(c, r).filter((n) => { const nt = tAt(n.col, n.row); return nt.hz === 0 && !nt.wall && nt.kind !== 7 && nt.kind !== 4 && nt.ov; });
        if (dry.length) ignite.push(pick(dry));
      }
    }
    ignite.forEach((n) => { const nt = tAt(n.col, n.row); nt.hz = 1; nt.scorch = true; rebakePatch(n.col, n.row); });
  }
  function endTurn(broadcast) {
    if (gameOver) return;
    clearTimers(); invalidateReach();
    activeSide = (activeSide + 1) % nFactions;
    if (activeSide === 0) { turn++; spreadFireTick(); }
    units.filter((u) => u.side === activeSide).forEach((u) => {
      if (u.downed > 0) { if (--u.downed === 0) pushFeed(`${u.name} bled out!`, "#d82d22"); return; }
      if (u.hp <= 0) return;
      if (u.poison > 0) { u.poison--; damageUnit(u, 3, "Sump Tar", "Poison", "#8c44cc"); }
      if (tAt(u.col, u.row).hz === 1) damageUnit(u, 4, "Fire", "Burn", "#d9ff3b");
      u.canMoveOrNade = true; u.canAttack = true; u.canItem = true;
      u.movedThisTurn = false; u.moveRange = 8; u.acBuff = Math.max(0, u.acBuff - 2);
    });
    const first = units.find((u) => u.side === activeSide && u.hp > 0);
    selId = first ? first.id : null; if (first) focusTile(first.col, first.row);
    if (broadcast) sendNet({ t: "end" });
    checkWin(); refreshUI(); markDirty();
    if (!gameOver && (mode === "screen" || ((mode === "solo" || mode === "tut" || mode === "crawl") && activeSide > 0))) queueNextAiUnit(0);
  }
  function queueNextAiUnit(idx) {
    if (gameOver) return;
    const myMatch = matchId, aiUnits = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (idx >= aiUnits.length) { endTurn(false); return; }
    const u = aiUnits[idx]; selId = u.id; focusTile(u.col, u.row);
    aiRoll = d6();
    const waitMs = mode === "screen" ? aiRoll * 1000 : 350 + aiRoll * 50;
    aiThinkEnd = performance.now() + waitMs;
    if (mode === "screen") document.getElementById("bot-msg").textContent = `${u.name} rolling d6=${aiRoll} (${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"})...`;
    refreshUI(); markDirty();
    aiTimer = setTimeout(() => {
      if (matchId !== myMatch || gameOver) return;
      aiThinkEnd = 0; document.getElementById("think-pill").classList.remove("show");
      executeAiUnit(u, aiRoll);
      aiTimer = setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx + 1); }, mode === "screen" ? 850 : 320);
    }, waitMs);
  }
  function executeAiUnit(u, iqRoll) {
    if (!u || u.hp <= 0 || gameOver) return;
    const foes = units.filter((f) => f.side !== u.side && f.hp > 0);
    if (!foes.length) return;
    foes.sort((a, b) => hexDist(u.col, u.row, a.col, a.row) - hexDist(u.col, u.row, b.col, b.row));
    const impulsive = iqRoll <= 2, smart = iqRoll >= 5;
    const tgt = impulsive ? pick(foes) : (smart ? foes.slice().sort((a, b) => a.hp - b.hp)[0] : foes[0]);
    const downedAlly = units.find((a) => a.side === u.side && a.downed > 0);

    if (!impulsive && u.hp <= 12 && u.canItem && u.itemUses > 0 && u.item.role === "heal") doItemOrRevive(u, u.col, u.row, false);
    const reach = getReach(u);
    if (smart && downedAlly && u.canMoveOrNade && u.canItem && u.itemUses > 0) {
      const rev = hexNeighbors(downedAlly.col, downedAlly.row).find((n) => reach.dist[n.row * cols + n.col] <= u.moveRange);
      if (rev) { doMove(u, rev.col, rev.row, false); doItemOrRevive(u, downedAlly.col, downedAlly.row, false); }
    }
    const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);
    const wantNade = u.canMoveOrNade && u.nadeUses > 0 && dTgt <= 12 && (
      (impulsive && Math.random() < 0.5) ||
      (smart && foes.some((f) => f.id !== tgt.id && hexDist(f.col, f.row, tgt.col, tgt.row) <= 1) && !units.some((a) => a.side === u.side && a.hp > 0 && hexDist(a.col, a.row, tgt.col, tgt.row) <= 1)) ||
      (!impulsive && !smart && Math.random() < 0.3)
    );
    if (wantNade) detonateNade(u, tgt.col, tgt.row, u.nade, false);
    else if (u.canMoveOrNade && reach.list.length) {
      // Sample reachable hexes only (fast even on 76x52 maps!)
      const cap = impulsive ? 14 : smart ? 64 : 30;
      const pool = reach.list;
      let bc = u.col, br = u.row, best = -9999;
      for (let i = 0; i < Math.min(cap, pool.length); i++) {
        const node = pool.length <= cap ? pool[i] : pick(pool);
        const t = tAt(node.col, node.row), df = hexDist(node.col, node.row, tgt.col, tgt.row);
        const opt = Math.round((u.weapon.opt_range || 7) * RANGE_MULT);
        let sc = impulsive ? -df + Math.random() * 8 : -Math.abs(df - opt) * 1.1 + t.z * (smart ? 3 : 1) + coverBonus(node.col, node.row, tgt.col, tgt.row) * (smart ? 3.2 : 1.2) + (t.kind === 6 ? 8 : 0) - ((t.hz > 0 || t.kind === 4) ? (smart ? 40 : 12) : 0) + (smart && hasLoS(node.col, node.row, tgt.col, tgt.row) ? 5 : 0) + Math.random() * (smart ? 0.5 : 3);
        if (sc > best) { best = sc; bc = node.col; br = node.row; }
      }
      if (bc !== u.col || br !== u.row) doMove(u, bc, br, false);
    }
    if (smart && u.canAttack) {
      const barrel = hexNeighbors(tgt.col, tgt.row).find((h) => tAt(h.col, h.row).kind === 3 && hexDist(u.col, u.row, h.col, h.row) <= calcEffectiveMaxRange(u, tAt(h.col, h.row).z) && hasLoS(u.col, u.row, h.col, h.row));
      if (barrel) { doAttack(u, barrel.col, barrel.row, false); return; }
    }
    if (u.canAttack) {
      const shot = foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= calcEffectiveMaxRange(u, tAt(f.col, f.row).z) && hasLoS(u.col, u.row, f.col, f.row));
      if (shot) doAttack(u, shot.col, shot.row, false);
    }
  }
  function checkWin() {
    if (gameOver) return;
    const aliveSides = new Set(units.filter((u) => u.hp > 0).map((u) => u.side));
    if (aliveSides.size > 1) return;
    gameOver = true; clearTimers();
    const winSide = Array.from(aliveSides)[0], winner = units.find((u) => u.side === winSide);
    const msg = winner ? `${winner.facName} holds the Cone!` : "Mutual wipeout!";
    pushFeed(msg, "#d9ff3b");
    if (mode === "screen") {
      document.getElementById("bot-msg").textContent = `${msg} Next AI skirmish in 4s...`;
      screenLoopTimer = setTimeout(() => { if (mode === "screen") startScreensaver(); }, 4200);
      return;
    }
    const bar = document.getElementById("post-battle-bar"), btn = document.getElementById("pb-btn");
    document.getElementById("pb-text").textContent = msg;
    if (mode === "crawl") { btn.textContent = winSide === 0 ? "Collect Loot & Return" : "Limp Back to Map"; btn.onclick = () => finishCrawlBattle(winSide === 0); }
    else { btn.textContent = "Back to Menu"; btn.onclick = () => { bar.classList.remove("show"); openMenu("play"); }; }
    bar.classList.add("show");
  }

  function setTutStep(step) {
    tutStep = step;
    const nm = getActiveUnit()?.name || "your unit";
    const msgs = [
      `Tutorial 1/4: Click a teal hex to move ${nm} (drag or WASD to pan).`,
      `Tutorial 2/4: Click a red foe to shoot, or step beside them for 100% melee.`,
      `Tutorial 3/4: Press [2] Grenade and drop a blast ring near an enemy.`,
      `Tutorial 4/4: Press [3] Item to heal or buff, then SPACE to end turn.`,
    ];
    document.getElementById("btn-skip-tut").style.display = step >= 0 ? "inline-block" : "none";
    if (step >= 0) document.getElementById("bot-msg").textContent = msgs[step];
  }

  function refreshUI() {
    const sel = getActiveUnit();
    document.getElementById("turn-banner").textContent = `TURN ${turn} · ${mode === "screen" ? "SCREENSAVER AI" : `FACTION ${activeSide + 1}`}${mode === "net" ? ` (P${mySlot + 1})` : ""}`;
    if (sel) {
      const imgEl = document.getElementById("act-img");
      imgEl.src = sel.sprite || ""; imgEl.style.display = sel.sprite ? "block" : "none";
      document.getElementById("act-name").textContent = sel.name;
      const facEl = document.getElementById("act-fac"); facEl.textContent = sel.facName; facEl.style.background = sel.colHex;
      document.getElementById("act-hp-fill").style.width = `${clamp((sel.hp / sel.maxHp) * 100, 0, 100)}%`;
      document.getElementById("act-hp-txt").textContent = `HP ${sel.hp}/${sel.maxHp}`;
      document.getElementById("act-elev").textContent = `Z${tAt(sel.col, sel.row).z}`;
      const tags = [];
      if (sel.aimBuff > 0) tags.push(`<span class="st-tag good">+${sel.aimBuff * 5}% AIM</span>`);
      if (sel.acBuff > 0) tags.push(`<span class="st-tag good">+${sel.acBuff} AC</span>`);
      if (sel.poison > 0) tags.push(`<span class="st-tag bad">POISON ${sel.poison}T</span>`);
      if (sel.movedThisTurn) tags.push(`<span class="st-tag">MOVED</span>`);
      document.getElementById("act-status").innerHTML = tags.join("");
      const gl = (it, x) => `<div class="gear-line">${it?.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<span>${esc(it?.display_name || "None")} ${x || ""}</span></div>`;
      document.getElementById("act-gear").innerHTML = gl(sel.weapon, `(${sel.ammo}/${sel.maxAmmo})`) + gl(sel.melee, `(${sel.melee.damage} dmg)`) + gl(sel.item, `x${sel.itemUses}`);
      document.getElementById("act-ap-label").textContent = `${(sel.canMoveOrNade ? 1 : 0) + (sel.canAttack ? 1 : 0) + (sel.canItem ? 1 : 0)} LEFT`;
      const nb = document.getElementById("btn-nade"); nb.textContent = `[2] ${sel.nade.name} (${sel.nadeUses})`; nb.style.background = sel.nade.hex; nb.style.color = (sel.nade.color === "red" || sel.nade.color === "black") ? "#fff" : "#080807";
    }
    document.getElementById("pip-mov").className = `pip${sel && sel.canMoveOrNade ? " on" : ""}`;
    document.getElementById("pip-atk").className = `pip${sel && sel.canAttack ? " on" : ""}`;
    document.getElementById("pip-itm").className = `pip${sel && sel.canItem ? " on" : ""}`;
    document.getElementById("alive-count").textContent = `${units.filter((u) => u.hp > 0).length} UP`;
    document.getElementById("roster").innerHTML = units.map((u) => {
      const dead = u.hp <= 0 && u.downed <= 0;
      const ic = u.sprite ? `<img src="${esc(u.sprite)}" alt="" />` : `<div style="width:32px;height:32px;background:${u.colHex};"></div>`;
      return `<div class="unit-row${u.id === selId ? " sel" : ""}${u.downed > 0 ? " down" : ""}${dead ? " dead" : ""}" data-uid="${u.id}">${ic}<div style="min-width:0;flex:1;"><div style="color:${u.colHex};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.id === selId ? "▸ " : ""}${esc(u.name)}</div><div style="font-size:9px;color:#ccc;">${dead ? "DEAD" : u.downed > 0 ? `DOWN (${u.downed}t)` : `HP ${u.hp}/${u.maxHp} · Z${tAt(u.col, u.row).z}`}</div></div></div>`;
    }).join("");
    document.querySelectorAll("[data-uid]").forEach((r) => { r.onclick = () => { const u = units.find((x) => x.id === r.dataset.uid); if (u && (u.hp > 0 || u.downed > 0)) { if (u.side === activeSide && u.hp > 0) { selId = u.id; invalidateReach(); } focusTile(u.col, u.row); refreshUI(); markDirty(); } }; });
    document.getElementById("m-resume").style.display = tiles.length && !gameOver ? "inline-block" : "none";
    document.getElementById("btn-world-toggle").style.display = (crawl && mode === "crawl") ? "inline-block" : "none";
  }

  // Ultra-fast Main Frame Loop (single terrain blit + active overlays + adaptive frame-skip)
  function resizeCanvas() {
    const st = cv.parentElement; if (!st) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    viewW = Math.max(320, st.clientWidth); viewH = Math.max(240, st.clientHeight);
    cv.width = Math.round(viewW * dpr); cv.height = Math.round(viewH * dpr);
    markDirty();
  }
  function drawUnit(u, tNow) {
    const pos = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    const dx = pos.cx - u.drawX, dy = pos.cy - u.drawY;
    const moving = Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4;
    if (moving) { u.drawX += dx * 0.28; u.drawY += dy * 0.28; } else { u.drawX = pos.cx; u.drawY = pos.cy; }

    const isSel = u.id === selId && u.hp > 0, bob = isSel ? Math.sin(tNow * 0.007) * 2.5 : 0;
    const x = u.drawX, y = u.drawY;
    hexPath(ctx, x, y, isSel ? RX - 2 : RX - 4, isSel ? RY - 1 : RY - 3);
    if (isSel) { ctx.fillStyle = "rgba(217,255,59,0.28)"; ctx.fill(); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.side === activeSide ? u.colHex : "rgba(0,0,0,0.5)";
    ctx.lineWidth = isSel ? 2.8 : 1.5; ctx.stroke();

    const sz = isSel ? 30 : 25, sy = y - sz + 7 + bob;
    ctx.fillStyle = u.downed > 0 ? "#4a0b0b" : "#080807"; ctx.fillRect(x - sz / 2 - 1.5, sy - 1.5, sz + 3, sz + 3);
    const im = getImg(u.sprite); ctx.imageSmoothingEnabled = false;
    if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, x - sz / 2, sy, sz, sz);
    else { ctx.fillStyle = u.colHex; ctx.fillRect(x - sz / 2, sy, sz, sz); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.colHex; ctx.lineWidth = isSel ? 2.2 : 1.4; ctx.strokeRect(x - sz / 2 - 1.5, sy - 1.5, sz + 3, sz + 3);

    if (u.downed > 0) {
      ctx.fillStyle = "#d82d22"; ctx.fillRect(x - 14, sy - 10, 28, 8);
      ctx.fillStyle = "#fff"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.fillText(`DN${u.downed}`, x, sy - 3); ctx.textAlign = "left";
    } else {
      ctx.fillStyle = "#080807"; ctx.fillRect(x - 13, sy - 6, 26, 4);
      ctx.fillStyle = u.hp > u.maxHp * 0.45 ? "#52ff96" : "#d82d22"; ctx.fillRect(x - 12, sy - 5, Math.max(2, (24 * u.hp) / u.maxHp), 2);
      [u.canMoveOrNade, u.canAttack, u.canItem].forEach((ok, i) => { ctx.fillStyle = ok ? "#d9ff3b" : "#3a3a35"; ctx.fillRect(x - 8 + i * 6, y + 8, 4, 3); });
    }
    if (isSel) {
      const ay = sy - 15 + Math.sin(tNow * 0.01) * 2.5;
      ctx.fillStyle = "#d9ff3b"; ctx.strokeStyle = "#080807"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, ay + 8); ctx.lineTo(x - 6, ay); ctx.lineTo(x + 6, ay); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return moving;
  }

  function draw(tNow) {
    requestAnimationFrame(draw);
    // Adaptive skip if previous frame lagged > 30ms
    if (slowSkip) { slowSkip = false; return; }
    const startT = performance.now();

    const panning = keys["w"] || keys["arrowup"] || keys["s"] || keys["arrowdown"] || keys["a"] || keys["arrowleft"] || keys["d"] || keys["arrowright"];
    if (panning) {
      const sp = 11 / zoom;
      if (keys["w"] || keys["arrowup"]) targetCamY -= sp;
      if (keys["s"] || keys["arrowdown"]) targetCamY += sp;
      if (keys["a"] || keys["arrowleft"]) targetCamX -= sp;
      if (keys["d"] || keys["arrowright"]) targetCamX += sp;
      needsDraw = true;
    }
    if (Math.abs(targetCamX - camX) > 0.4 || Math.abs(targetCamY - camY) > 0.4) {
      camX += (targetCamX - camX) * 0.18; camY += (targetCamY - camY) * 0.18; needsDraw = true;
    }
    if (aiThinkEnd > 0) {
      const pill = document.getElementById("think-pill");
      pill.textContent = `d6=${aiRoll} ${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"} ${Math.max(0, (aiThinkEnd - performance.now()) / 1000).toFixed(1)}s`;
      pill.classList.add("show");
    }
    const activeAnim = tracers.length || particles.length || floats.length || shake > 0.2 || selId !== null;
    if (!needsDraw && !activeAnim && tNow - lastFrameMs < 120) return;
    lastFrameMs = tNow; needsDraw = false;

    const bio = BIOMES[biomeId] || BIOMES.shaft;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bio.bg; ctx.fillRect(0, 0, viewW, viewH);
    if (!tiles.length) { ctx.restore(); return; }

    let sxOff = 0, syOff = 0;
    if (shake > 0.2) { sxOff = (Math.random() - 0.5) * shake; syOff = (Math.random() - 0.5) * shake; shake *= 0.84; } else shake = 0;
    ctx.translate(viewW * 0.5 + sxOff, viewH * 0.5 + syOff); ctx.scale(zoom, zoom); ctx.translate(-camX, -camY);

    // 1 single GPU blit for ALL 1,000–4,000 stacked Heroscape hexes!
    ctx.drawImage(terrainCv, -terrainPadX, -terrainPadY);

    const sel = getActiveUnit();
    const canAct = sel && sel.side === activeSide && !gameOver && mode !== "screen" && !((mode === "solo" || mode === "tut" || mode === "crawl") && activeSide > 0) && !(mode === "net" && activeSide !== mySlot);
    if (canAct && sel.canMoveOrNade && actionMode === "primary") {
      const reach = getReach(sel);
      ctx.fillStyle = "rgba(33,203,194,0.28)"; ctx.strokeStyle = "rgba(33,203,194,0.75)"; ctx.lineWidth = 1.2;
      for (let i = 1; i < reach.list.length; i++) {
        const nd = reach.list[i], p = hexCenterWorld(nd.col, nd.row, tAt(nd.col, nd.row).z);
        hexPath(ctx, p.cx, p.cy, RX - 1.5, RY - 1); ctx.fill(); ctx.stroke();
      }
    }
    if (hover) {
      const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z);
      hexPath(ctx, hp.cx, hp.cy, RX - 1, RY - 1); ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2.2; ctx.stroke();
    }

    // Painter-sorted units (tiny list: 6–12 units max)
    const liveUnits = units.filter((u) => u.hp > 0 || u.downed > 0).sort((a, b) => a.drawY - b.drawY);
    let anyMoving = false;
    for (const u of liveUnits) if (drawUnit(u, tNow)) anyMoving = true;
    if (anyMoving) needsDraw = true;

    if (canAct && hover) {
      const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z);
      if (actionMode === "nade") {
        for (const rh of [{ col: hover.col, row: hover.row }].concat(hexNeighbors(hover.col, hover.row))) {
          const rp = hexCenterWorld(rh.col, rh.row, tAt(rh.col, rh.row).z);
          hexPath(ctx, rp.cx, rp.cy, RX - 1, RY - 1); ctx.fillStyle = "rgba(217,255,59,0.22)"; ctx.fill(); ctx.strokeStyle = sel.nade.hex; ctx.lineWidth = 1.8; ctx.stroke();
        }
      } else {
        const tgt = unitAt(hover.col, hover.row);
        if (tgt && tgt.side !== activeSide && tgt.hp > 0 && hasLoS(sel.col, sel.row, tgt.col, tgt.row)) {
          const sp = hexCenterWorld(sel.col, sel.row, tAt(sel.col, sel.row).z), odds = calcShotOdds(sel, tgt);
          const inR = odds.dist <= calcEffectiveMaxRange(sel, tAt(tgt.col, tgt.row).z);
          ctx.strokeStyle = inR ? "#d82d22" : "#777"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(sp.cx, sp.cy - 10); ctx.lineTo(hp.cx, hp.cy - 10); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "#080807"; ctx.fillRect(hp.cx - 38, hp.cy - 52, 76, 15); ctx.strokeStyle = inR ? "#d9ff3b" : "#888"; ctx.lineWidth = 1.2; ctx.strokeRect(hp.cx - 38, hp.cy - 52, 76, 15);
          ctx.fillStyle = inR ? "#d9ff3b" : "#aaa"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center";
          ctx.fillText(!inR ? "OUT RANGE" : odds.isMelee ? "MELEE 100%" : `AIM ${odds.pct}%`, hp.cx, hp.cy - 41); ctx.textAlign = "left";
        }
      }
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
      const tr = tracers[i]; tr.p += tr.speed;
      const t0 = clamp(tr.p - 0.35, 0, 1), t1 = clamp(tr.p, 0, 1);
      ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * t0, tr.y0 + (tr.y1 - tr.y0) * t0);
      ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke();
      if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.14; pt.life--;
      ctx.fillStyle = pt.col; ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3); if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.y -= 0.4; f.life--;
      ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
      ctx.fillStyle = "#080807"; ctx.fillText(f.txt, f.x + 1, f.y + 1); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); ctx.textAlign = "left";
      if (f.life <= 0) floats.splice(i, 1);
    }
    ctx.restore();
    if (performance.now() - startT > 30) slowSkip = true;
  }

  function clickHex(col, row) {
    if (gameOver || mode === "screen" || ((mode === "solo" || mode === "tut" || mode === "crawl") && activeSide > 0) || (mode === "net" && activeSide !== mySlot)) return;
    const u = unitAt(col, row), sel = getActiveUnit();
    if (u && u.side === activeSide && u.hp > 0 && actionMode === "primary") { selId = u.id; invalidateReach(); focusTile(u.col, u.row); refreshUI(); markDirty(); return; }
    if (!sel || sel.side !== activeSide) return;
    if (actionMode === "item") { doItemOrRevive(sel, col, row, mode === "net"); setActionMode("primary"); return; }
    if (actionMode === "nade") { if (sel.canMoveOrNade && sel.nadeUses > 0 && hexDist(sel.col, sel.row, col, row) <= 12) detonateNade(sel, col, row, sel.nade, mode === "net"); setActionMode("primary"); return; }
    if (u && u.side === activeSide && u.downed > 0 && hexDist(sel.col, sel.row, col, row) <= 1) { doItemOrRevive(sel, col, row, mode === "net"); return; }
    const t = tAt(col, row);
    if ((u && u.side !== activeSide) || t.kind === 2 || t.kind === 3) { doAttack(sel, col, row, mode === "net"); return; }
    if (sel.canMoveOrNade && getReach(sel).dist[row * cols + col] <= sel.moveRange) doMove(sel, col, row, mode === "net");
  }
  const setActionMode = (am) => { actionMode = am; document.querySelectorAll("[data-act]").forEach((b) => b.classList.toggle("on", b.dataset.act === am)); markDirty(); };
  function updateHoverMsg() {
    if (tutStep >= 0 || !hover || mode === "screen" || !tiles.length) return;
    const t = tAt(hover.col, hover.row), names = ["Ground", "Wall", "Crate Cover", "Fuel Barrel", "Acid Pool", "Ramp", "Loot Cache", "Water", "Rubble"];
    let msg = `(${hover.col},${hover.row}) ${names[t.kind] || "Ground"} · Height Z${t.z}${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · SUMP TAR" : ""}`;
    const sel = getActiveUnit(), tgt = unitAt(hover.col, hover.row);
    if (sel && tgt && tgt.side !== activeSide && tgt.hp > 0) {
      const o = calcShotOdds(sel, tgt), inR = o.dist <= calcEffectiveMaxRange(sel, t.z);
      msg += inR ? (o.isMelee ? " · Melee 100%" : ` · Aim ${o.pct}% (${o.dist} hex)`) : ` · Out of range (${o.dist} hex)`;
    }
    document.getElementById("bot-msg").textContent = msg;
  }

  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointerdown", (e) => { pointerDown = true; isDragging = false; dragBtn = e.button; lastPtr = downPtr = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect();
    if (pointerDown && (Math.hypot(e.clientX - downPtr.x, e.clientY - downPtr.y) > 7 || dragBtn === 2 || dragBtn === 1)) {
      isDragging = true; targetCamX -= (e.clientX - lastPtr.x) / zoom; targetCamY -= (e.clientY - lastPtr.y) / zoom; camX = targetCamX; camY = targetCamY; markDirty();
    }
    lastPtr = { x: e.clientX, y: e.clientY };
    const nh = pickHexAtScreen(e.clientX - r.left, e.clientY - r.top);
    if ((nh?.col !== hover?.col) || (nh?.row !== hover?.row)) { hover = nh; updateHoverMsg(); markDirty(); }
  });
  cv.addEventListener("pointerup", (e) => {
    if (pointerDown && !isDragging && dragBtn === 0) { const r = cv.getBoundingClientRect(); hover = pickHexAtScreen(e.clientX - r.left, e.clientY - r.top); if (hover) clickHex(hover.col, hover.row); }
    pointerDown = false;
  });
  cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.5); markDirty(); }, { passive: false });

  // Server browser
  const defaultRelayUrl = () => (location.protocol === "https:" || location.hostname.endsWith("gritandpigment.com")) ? "wss://lobby.gritandpigment.com" : `ws://${location.hostname || "localhost"}:8916`;
  const sendNet = (obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  const sendSyncState = () => sendNet({ t: "sync", biomeId, sizeIdx, cols, rows, nFactions, turn, activeSide, selId, gameOver, tiles, units });
  function renderServerTable() {
    const tb = document.getElementById("srv-list"), openOnly = document.getElementById("srv-filter-open").value === "open", hidePw = document.getElementById("srv-hide-pw").checked;
    const rowsData = cachedRooms.filter((r) => (!openOnly || r.players < r.max_players) && (!hidePw || !r.has_pw));
    tb.innerHTML = rowsData.length ? rowsData.map((r) => {
      const full = r.players >= r.max_players;
      return `<tr><td>${r.has_pw ? "LOCK" : "OPEN"}</td><td><strong>${esc(r.name)}</strong></td><td style="color:var(--ochre);">${esc(r.code)}</td><td>${r.players} / ${r.max_players}</td><td style="color:${full ? "#d82d22" : "#52ff96"};">${full ? "FULL" : "JOINABLE"}</td><td><button class="act" data-jcode="${esc(r.code)}" data-pw="${r.has_pw ? 1 : 0}" ${full ? "disabled" : ""} type="button">Join</button></td></tr>`;
    }).join("") : '<tr><td colspan="6" style="color:#888;text-align:center;padding:18px;">No open rooms yet. Host one from Host Room!</td></tr>';
    tb.querySelectorAll("[data-jcode]").forEach((b) => { b.onclick = () => { const pw = b.dataset.pw === "1" ? (prompt("Room Password:") || "") : ""; ensureWs(() => ws.send(JSON.stringify({ t: "join", code: b.dataset.jcode, password: pw }))); }; });
  }
  function ensureWs(cb) {
    const url = document.getElementById("ws-url").value.trim();
    if (ws && ws.readyState === 1) { cb(); return; }
    if (ws) ws.close();
    document.getElementById("net-stat").textContent = "Connecting...";
    try { ws = new WebSocket(url); } catch (_) { document.getElementById("net-stat").textContent = "Invalid relay address"; return; }
    ws.onopen = () => { document.getElementById("net-stat").textContent = "Connected to relay"; cb(); };
    ws.onerror = () => { document.getElementById("net-stat").textContent = "Relay offline (check Pi server)"; };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === "rooms") { cachedRooms = m.rooms || []; renderServerTable(); document.getElementById("net-stat").textContent = `${cachedRooms.length} room(s) listed`; }
      if (m.t === "room") { mySlot = m.slot; nFactions = m.max_players; mode = "net"; closeAllOverlays(); if (mySlot === 0) startMatch("net", document.getElementById("host-biome").value, Number(document.getElementById("host-size").value), nFactions); }
      if (m.t === "peer_join") { pushFeed(`${m.peer} joined! Syncing...`, "#d9ff3b"); if (mySlot === 0) sendSyncState(); }
      if (m.t === "sync") {
        biomeId = m.biomeId || "shaft"; sizeIdx = m.sizeIdx || 0; cols = m.cols; rows = m.rows; tiles = m.tiles; units = m.units;
        tiles.forEach((t) => { getImg(t.base, true); if (t.ov) getImg(t.ov, true); }); units.forEach((u) => getImg(u.sprite, false));
        terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2); terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2);
        bakeAllTerrain(); invalidateReach();
        nFactions = m.nFactions; turn = m.turn; activeSide = m.activeSide; selId = m.selId; gameOver = m.gameOver;
        closeAllOverlays(); const f = getActiveUnit(); if (f) focusTile(f.col, f.row); pushFeed("Map synced from host.", "#21cbc2"); refreshUI(); markDirty();
      }
      if (m.t === "move") { const u = units.find((x) => x.id === m.id); if (u) doMove(u, m.x, m.y, false); }
      if (m.t === "atk") { const u = units.find((x) => x.id === m.id); if (u) doAttack(u, m.tx, m.ty, false, m.roll); }
      if (m.t === "nade") { const u = units.find((x) => x.id === m.id); if (u) detonateNade(u, m.cx, m.cy, u.nade, false); }
      if (m.t === "itm") { const u = units.find((x) => x.id === m.id); if (u) doItemOrRevive(u, m.tx, m.ty, false); }
      if (m.t === "end") endTurn(false);
      if (m.t === "err") document.getElementById("net-stat").textContent = m.msg;
    };
  }

  // World Crawl
  const WC_COLS = 18, WC_ROWS = 12, WC_RX = 34, WC_RY = 24, WC_COL_STEP = WC_RX * 1.5 - 0.5, WC_ROW_STEP = WC_RY * 2 - 0.5;
  const NODE_NAMES = ["Sector 04", "Rust Basin", "Orcott Lock", "Cold Mile", "Slag Dock", "Highrise 12", "Salt Flat", "Ash Camp", "Pipe Junction", "Sump Gate", "Dune Spire", "Frost Bridge"];
  const saveCrawl = () => { if (!crawl) return; try { localStorage.setItem(WORLD_SAVE_KEY, JSON.stringify(crawl)); updateCrawlSaveInfo(); } catch (_) {} };
  const loadCrawl = () => { try { const raw = localStorage.getItem(WORLD_SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (_) { return null; } };
  const wcTile = (c, r) => crawl.tiles[r * WC_COLS + c];
  function updateCrawlSaveInfo() {
    const s = loadCrawl();
    document.getElementById("wc-cont").disabled = !(s && s.party?.length);
    document.getElementById("wc-save-info").textContent = s?.party?.length ? `Saved: Day ${s.day}, ${s.party.length} fighters, ${s.creds} V, Fuel ${s.fuel}.` : "No local crawl save yet.";
  }
  function newCrawl(facId) {
    const fac = FACTIONS.find((f) => f.id === facId) || FACTIONS[0], pool = (ROSTER[fac.id] && ROSTER[fac.id].length) ? ROSTER[fac.id] : [{ name: fac.name, img: "" }];
    const party = [0, 1, 2].map((i) => ({ name: pool[i % pool.length].name, sprite: pool[i % pool.length].img, hp: 28, maxHp: 28, skill: 4, kills: 0, weapon: pickItem(["sniper", "gun"]), melee: pickItem(["melee"]), item: pickItem(["heal", "vice"]), nade: cloneObj(pick(COLOR_NADES)) }));
    const wTiles = [];
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const bioKey = r <= 2 ? "frozen" : r >= WC_ROWS - 3 ? "silt" : (c % 5 === 0 ? "cargo" : Math.random() < 0.32 ? "marsh" : "shaft");
      const roll = Math.random(); let nodeType = "wild", name = "", danger = (r === 0 || r === WC_ROWS - 1) ? 2 : 1, ov = "";
      if (roll < 0.09) { nodeType = "highrise"; name = "Highrise " + pick(NODE_NAMES); danger = 0; ov = hexFromCat("city"); }
      else if (roll < 0.16) { nodeType = "outpost"; name = "Outpost " + (c + r * 3); danger = 0; ov = hexFromCat(bioKey === "frozen" ? "rural_cold" : "rural_warm"); }
      else if (roll < 0.21) { nodeType = "dock"; name = "Dock " + (c + 1); danger = 0; ov = hexFromCat("dock"); }
      else if (roll < 0.36) { nodeType = "ruin"; name = "Ruin Zone"; danger = 2; ov = hexFromCat("crater"); }
      else if (bioKey === "marsh" && Math.random() < 0.5) ov = hexFromCat("forest_overlay");
      const base = hexFromCat(bioKey === "frozen" ? "snow" : bioKey === "silt" ? "sand_tan" : bioKey === "marsh" ? "grass_dark" : bioKey === "cargo" ? "rock_gray" : "rock_graybrown");
      getImg(base, false); if (ov) getImg(ov, false);
      wTiles.push({ col: c, row: r, biome: bioKey, nodeType, name, danger, base, ov, visited: false, cleared: false });
    }
    const st = wTiles[5 * WC_COLS + 2]; st.nodeType = "highrise"; st.name = "Start Highrise"; st.danger = 0; st.ov = hexFromCat("city"); st.visited = true;
    crawl = { facId: fac.id, facName: fac.name, facCol: fac.col, day: 1, hour: 8, fuel: 12, food: 12, creds: 65, pos: { col: 2, row: 5 }, tiles: wTiles, party };
    saveCrawl(); openWorldMap();
  }
  function openWorldMap() { clearTimers(); mode = "crawl"; closeAllOverlays(); document.getElementById("world-ov").classList.remove("hidden"); refreshWorldUI(); setTimeout(drawWorldMap, 30); }
  function refreshWorldUI() {
    if (!crawl) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row), safe = ["highrise", "outpost", "dock"].includes(cur.nodeType);
    document.getElementById("wc-day").textContent = `Day ${crawl.day} ${String(crawl.hour).padStart(2, "0")}:00`;
    document.getElementById("wc-fuel").textContent = `Fuel ${crawl.fuel}`; document.getElementById("wc-food").textContent = `Food ${crawl.food}`;
    document.getElementById("wc-creds").textContent = `${crawl.creds} V`; document.getElementById("wc-biome").textContent = BIOMES[cur.biome].name;
    document.getElementById("wc-node-name").textContent = cur.name || (cur.cleared ? "Cleared Ground" : BIOMES[cur.biome].name);
    document.getElementById("wc-node-tag").textContent = safe ? "SAFE" : cur.cleared ? "CLEAR" : cur.nodeType === "ruin" ? "HOT" : "WILD";
    document.getElementById("wc-node-info").textContent = safe ? "Safe stop. Trade gear, buy supplies, recruit up to 6, rest, or take a contract." : cur.cleared ? "Picked clean. Click a glowing neighbor hex to move." : cur.nodeType === "ruin" ? "Ruined sprawl. High ambush odds, heavier loot." : "Open stretch. Click a neighbor hex to travel or sweep here.";
    document.getElementById("wc-btn-shop").disabled = !safe;
    document.getElementById("wc-btn-recruit").disabled = !safe || crawl.party.length >= 6 || crawl.creds < 35;
    document.getElementById("wc-btn-buy-sup").disabled = !safe || crawl.creds < 18;
    document.getElementById("wc-btn-rest").disabled = crawl.food < 2;
    document.getElementById("wc-btn-enter").textContent = safe ? "Take Contract Skirmish" : "Sweep This Hex";
    document.getElementById("wc-party-count").textContent = `${crawl.party.length}/6`;
    document.getElementById("wc-party").innerHTML = crawl.party.map((p) => `<div class="unit-row" style="cursor:default;">${p.sprite ? `<img src="${esc(p.sprite)}" alt="" />` : `<div style="width:32px;height:32px;background:${crawl.facCol};"></div>`}<div style="min-width:0;flex:1;"><div style="color:${crawl.facCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</div><div style="font-size:9px;color:#ccc;">HP ${p.hp}/${p.maxHp} · ${esc(p.weapon.display_name)}</div></div></div>`).join("");
  }
  function drawWorldMap() {
    if (!crawl || document.getElementById("world-ov").classList.contains("hidden")) return;
    const rect = wcCv.parentElement.getBoundingClientRect(), wDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(300, rect.width - (window.innerWidth > 860 ? 270 : 0)), h = Math.max(220, window.innerWidth > 860 ? rect.height : rect.height - 220);
    if (wcCv.width !== Math.round(w * wDpr) || wcCv.height !== Math.round(h * wDpr)) { wcCv.width = Math.round(w * wDpr); wcCv.height = Math.round(h * wDpr); }
    wcCtx.setTransform(wDpr, 0, 0, wDpr, 0, 0); wcCtx.fillStyle = "#121310"; wcCtx.fillRect(0, 0, w, h);
    const gW = WC_COLS * WC_COL_STEP + WC_RX, gH = WC_ROWS * WC_ROW_STEP + WC_RY;
    wcScale = Math.min((w - 24) / gW, (h - 24) / gH);
    wcOffX = (w - gW * wcScale) * 0.5 + WC_RX * wcScale; wcOffY = (h - gH * wcScale) * 0.5 + WC_RY * wcScale;
    const adj = new Set(neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => `${n.col},${n.row}`));
    wcCtx.save(); wcCtx.translate(wcOffX, wcOffY); wcCtx.scale(wcScale, wcScale);
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const t = wcTile(c, r), cx = c * WC_COL_STEP, cy = r * WC_ROW_STEP + ((c & 1) ? WC_ROW_STEP * 0.5 : 0);
      const im = getImg(t.base, false);
      if (im && im.complete && im.naturalWidth > 0) wcCtx.drawImage(im, cx - WC_RX, cy - WC_RY, WC_RX * 2, WC_RY * 2);
      else { hexPath(wcCtx, cx, cy, WC_RX, WC_RY); wcCtx.fillStyle = t.biome === "frozen" ? "#6c8799" : t.biome === "silt" ? "#a67d46" : t.biome === "marsh" ? "#3c5434" : "#4f4a3c"; wcCtx.fill(); wcCtx.strokeStyle = "#080807"; wcCtx.lineWidth = 1.5; wcCtx.stroke(); }
      if (t.ov) { const oi = getImg(t.ov, false); if (oi && oi.complete && oi.naturalWidth > 0) wcCtx.drawImage(oi, cx - WC_RX, cy - WC_RY, WC_RX * 2, WC_RY * 2); }
      if (t.cleared) { hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.fillStyle = "rgba(8,8,7,0.38)"; wcCtx.fill(); }
      if (adj.has(`${c},${r}`)) { hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.strokeStyle = "rgba(33,203,194,0.85)"; wcCtx.lineWidth = 2.5; wcCtx.stroke(); }
      if (wcHover && wcHover.col === c && wcHover.row === r) { hexPath(wcCtx, cx, cy, WC_RX - 1, WC_RY - 1); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 3; wcCtx.stroke(); }
      wcCtx.textAlign = "center";
      if (["highrise", "outpost", "dock"].includes(t.nodeType)) {
        wcCtx.fillStyle = t.nodeType === "highrise" ? "#d9ff3b" : "#21cbc2"; wcCtx.strokeStyle = "#080807"; wcCtx.lineWidth = 2;
        wcCtx.fillRect(cx - 10, cy - 10, 20, 12); wcCtx.strokeRect(cx - 10, cy - 10, 20, 12);
        wcCtx.fillStyle = "#080807"; wcCtx.font = "bold 8px monospace"; wcCtx.fillText(t.nodeType === "highrise" ? "HR" : t.nodeType === "dock" ? "DK" : "OP", cx, cy - 1);
      } else if (t.nodeType === "ruin" && !t.cleared) { wcCtx.fillStyle = "#ff9b3b"; wcCtx.font = "bold 10px monospace"; wcCtx.fillText("!", cx, cy + 3); }
      wcCtx.textAlign = "left";
      if (c === crawl.pos.col && r === crawl.pos.row) {
        hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 4; wcCtx.stroke();
        const li = crawl.party[0] ? getImg(crawl.party[0].sprite, false) : null;
        if (li && li.complete && li.naturalWidth > 0) { wcCtx.imageSmoothingEnabled = false; wcCtx.drawImage(li, cx - 16, cy - 22, 32, 32); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 2; wcCtx.strokeRect(cx - 16, cy - 22, 32, 32); }
        else { wcCtx.fillStyle = "#d9ff3b"; wcCtx.fillRect(cx - 8, cy - 8, 16, 16); }
      }
    }
    wcCtx.restore();
  }
  function pickWcHex(sx, sy) {
    const wx = (sx - wcOffX) / wcScale, wy = (sy - wcOffY) / wcScale;
    for (let r = WC_ROWS - 1; r >= 0; r--) for (let c = WC_COLS - 1; c >= 0; c--) {
      if (pointInHex(wx, wy, c * WC_COL_STEP, r * WC_ROW_STEP + ((c & 1) ? WC_ROW_STEP * 0.5 : 0), WC_RX, WC_RY)) return { col: c, row: r };
    }
    return null;
  }
  function travelWcTo(col, row) {
    if (!crawl || hexDist(crawl.pos.col, crawl.pos.row, col, row) !== 1) return;
    crawl.pos = { col, row }; crawl.hour += 3; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
    if (crawl.fuel > 0) crawl.fuel--;
    else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(4, p.hp - 2); }); document.getElementById("wc-msg").textContent = "Out of fuel! Hiking on rations (-2 HP)."; }
    else { crawl.party.forEach((p) => { p.hp = Math.max(2, p.hp - 4); }); document.getElementById("wc-msg").textContent = "Out of fuel and food! Party hurting."; }
    const t = wcTile(col, row); t.visited = true; saveCrawl(); refreshWorldUI(); drawWorldMap();
    if (!["highrise", "outpost", "dock"].includes(t.nodeType) && !t.cleared) {
      if (Math.random() < (t.nodeType === "ruin" ? 0.7 : 0.38)) launchCrawlBattle(t);
      else { const f = 6 + ((Math.random() * 10) | 0); crawl.creds += f; document.getElementById("wc-msg").textContent = `Quiet stretch. Salvaged ${f} V.`; saveCrawl(); refreshWorldUI(); }
    }
  }
  function launchCrawlBattle(tile) {
    const safe = ["highrise", "outpost", "dock"].includes(tile.nodeType);
    pendingEncounter = { col: tile.col, row: tile.row, reward: safe ? 38 : (tile.nodeType === "ruin" ? 45 : 28) };
    closeAllOverlays();
    startMatch("crawl", tile.biome, tile.nodeType === "highrise" ? 1 : (Math.random() < 0.5 ? 0 : 1), tile.danger >= 2 && Math.random() < 0.45 ? 3 : 2, crawl.party);
  }
  function finishCrawlBattle(won) {
    document.getElementById("post-battle-bar").classList.remove("show");
    if (!crawl) { openMenu("world"); return; }
    const nextP = [];
    for (let i = 0; i < crawl.party.length; i++) {
      const orig = crawl.party[i], u = units.find((x) => x.side === 0 && x.partyIdx === i);
      if (!u) nextP.push(orig);
      else if (u.hp > 0) { orig.hp = Math.min(orig.maxHp, u.hp + (won ? 4 : 0)); orig.kills = u.kills || 0; nextP.push(orig); }
      else if (u.downed > 0 && won) { orig.hp = 6; nextP.push(orig); }
    }
    if (!nextP.length) { const fb = crawl.party[0]; fb.hp = 12; nextP.push(fb); crawl.creds = Math.max(0, crawl.creds - 20); crawl.pos = { col: 2, row: 5 }; document.getElementById("wc-msg").textContent = "Dragged back to Start Highrise (-20 V)."; }
    crawl.party = nextP;
    if (won && pendingEncounter) { wcTile(pendingEncounter.col, pendingEncounter.row).cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1; document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`; }
    pendingEncounter = null; saveCrawl(); openWorldMap();
  }

  // Trader Shop
  function openShop() {
    if (!crawl) return;
    shopStock = [...Array(4)].map(() => pickItem(["sniper", "gun"])).concat([...Array(2)].map(() => pickItem(["melee"])), [...Array(2)].map(() => pickItem(["heal", "vice"])));
    document.getElementById("shop-ov").classList.remove("hidden"); renderShop();
  }
  function renderShop() {
    document.getElementById("shop-creds").textContent = `${crawl.creds} V`;
    const selEl = document.getElementById("shop-party-sel"), keep = Number(selEl.value) || 0;
    selEl.innerHTML = crawl.party.map((p, i) => `<option value="${i}">${esc(p.name)} (HP ${p.hp}/${p.maxHp})</option>`).join("");
    selEl.value = String(clamp(keep, 0, Math.max(0, crawl.party.length - 1)));
    const mem = crawl.party[Number(selEl.value) || 0];
    document.getElementById("shop-buy").innerHTML = shopStock.map((it, i) => {
      const cost = clamp(Math.round((it.value || 30) * 0.65), 12, 85);
      return `<div class="shop-row">${it.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<div style="flex:1;min-width:0;"><strong>${esc(it.display_name)}</strong><div style="font-size:9px;color:#bbb;">${esc(it.role)}${it.damage ? ` · ${it.damage} dmg` : ""}</div></div><button class="act" data-buy="${i}" data-cost="${cost}" ${crawl.creds < cost ? "disabled" : ""} type="button">${cost} V</button></div>`;
    }).join("") || '<div style="color:#888;padding:8px;">Sold out!</div>';
    document.querySelectorAll("[data-buy]").forEach((b) => { b.onclick = () => { const i = Number(b.dataset.buy), cost = Number(b.dataset.cost), it = shopStock[i]; if (!it || !mem || crawl.creds < cost) return; crawl.creds -= cost; if (it.role === "sniper" || it.role === "gun") mem.weapon = it; else if (it.role === "melee") mem.melee = it; else mem.item = it; shopStock.splice(i, 1); beep(520, 0.08, "sine"); saveCrawl(); refreshWorldUI(); renderShop(); }; });
    const slots = mem ? [{ k: "weapon", l: "Primary", it: mem.weapon }, { k: "melee", l: "Melee", it: mem.melee }, { k: "item", l: "Item", it: mem.item }] : [];
    document.getElementById("shop-sell").innerHTML = slots.map((s) => {
      const val = clamp(Math.round((s.it?.value || 15) * 0.35), 6, 40);
      return `<div class="shop-row">${s.it?.icon ? `<img src="${esc(s.it.icon)}" alt="" onerror="this.remove()" />` : ""}<div style="flex:1;min-width:0;"><strong>${esc(s.it?.display_name || "Empty")}</strong><div style="font-size:9px;color:#bbb;">${s.l}</div></div><button data-sell="${s.k}" data-val="${val}" type="button">Sell +${val} V</button></div>`;
    }).join("");
    document.querySelectorAll("[data-sell]").forEach((b) => { b.onclick = () => { const k = b.dataset.sell; crawl.creds += Number(b.dataset.val); if (k === "weapon") mem.weapon = cloneObj(FALLBACK_ITEMS[3]); else if (k === "melee") mem.melee = cloneObj(FALLBACK_ITEMS[5]); else mem.item = cloneObj(FALLBACK_ITEMS[7]); saveCrawl(); refreshWorldUI(); renderShop(); }; });
  }

  // Overlays & Boot
  function closeAllOverlays() {
    document.getElementById("menu-ov").classList.add("hidden"); document.getElementById("world-ov").classList.add("hidden");
    document.getElementById("shop-ov").classList.add("hidden"); document.getElementById("post-battle-bar").classList.remove("show");
  }
  function openMenu(tabName) {
    clearTimers();
    document.getElementById("menu-ov").classList.remove("hidden"); document.getElementById("world-ov").classList.add("hidden"); document.getElementById("shop-ov").classList.add("hidden");
    if (tabName) {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    }
    updateCrawlSaveInfo(); refreshUI();
  }
  function startMatch(newMode, bId, sIdx, nf, customParty) {
    matchId++; clearTimers(); mode = newMode; tracers = []; particles = []; floats = [];
    gameOver = false; turn = 1; activeSide = 0; actionMode = "primary";
    nFactions = mode === "tut" ? 2 : clamp(Number(nf) || 2, 2, 4);
    buildMap(bId, sIdx);
    const chosenId = (mode === "crawl" && crawl) ? crawl.facId : document.getElementById("sel-fac").value;
    const baseFac = FACTIONS.find((f) => f.id === chosenId) || FACTIONS[0];
    const ordered = [baseFac].concat(FACTIONS.filter((f) => f.id !== baseFac.id).sort(() => Math.random() - 0.5)).slice(0, nFactions);
    units = ordered.flatMap((f, idx) => spawnSquad(idx, f, (idx === 0 && customParty) ? customParty : null));
    selId = units[0]?.id || null;
    zoom = MAP_SIZES[sizeIdx].zoom;
    closeAllOverlays();
    document.getElementById("kill-feed").innerHTML = "";
    pushFeed(`${ordered.map((f) => f.name).join(" vs ")} — ${BIOMES[biomeId].name} (${MAP_SIZES[sizeIdx].label} ${cols}x${rows})`, "#21cbc2");
    setTutStep(mode === "tut" ? 0 : -1);
    if (units[0]) { const p = hexCenterWorld(units[0].col, units[0].row, tAt(units[0].col, units[0].row).z); camX = targetCamX = p.cx; camY = targetCamY = p.cy; }
    refreshUI(); markDirty();
    if (mode === "screen") queueNextAiUnit(0);
    if (mode === "net" && mySlot === 0) sendSyncState();
  }
  function startScreensaver() {
    startMatch("screen", pick(Object.keys(BIOMES)), Math.random() < 0.5 ? 1 : (Math.random() < 0.7 ? 0 : 2), 2 + ((Math.random() * 3) | 0), null);
  }

  // Controls
  const facHtml = FACTIONS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
  document.getElementById("sel-fac").innerHTML = facHtml;
  document.getElementById("wc-fac").innerHTML = facHtml;
  document.getElementById("ws-url").value = defaultRelayUrl();

  document.querySelectorAll(".tab-btn").forEach((btn) => { btn.onclick = () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${btn.dataset.tab}`));
    if (btn.dataset.tab === "world") updateCrawlSaveInfo();
  }; });
  document.getElementById("btn-menu").onclick = () => openMenu();
  document.getElementById("m-resume").onclick = () => { closeAllOverlays(); markDirty(); if (mode === "screen") queueNextAiUnit(0); };
  document.getElementById("btn-world-toggle").onclick = () => openWorldMap();
  document.getElementById("btn-side-toggle").onclick = () => document.getElementById("side-panel").classList.toggle("open");
  document.getElementById("btn-cam-center").onclick = () => { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); };
  document.getElementById("btn-zoom-in").onclick = () => { zoom = clamp(zoom * 1.18, 0.45, 2.5); markDirty(); };
  document.getElementById("btn-zoom-out").onclick = () => { zoom = clamp(zoom * 0.85, 0.45, 2.5); markDirty(); };
  document.getElementById("btn-skip-tut").onclick = () => { mode = "solo"; setTutStep(-1); };
  document.getElementById("m-solo").onclick = () => startMatch("solo", document.getElementById("sel-biome").value, document.getElementById("sel-size").value, document.getElementById("sel-nf").value);
  document.getElementById("m-hotseat").onclick = () => startMatch("hotseat", document.getElementById("sel-biome").value, document.getElementById("sel-size").value, document.getElementById("sel-nf").value);
  document.getElementById("m-screen").onclick = () => startScreensaver();
  document.getElementById("m-tut").onclick = () => startMatch("tut", "shaft", 0, 2);

  document.getElementById("wc-new").onclick = () => newCrawl(document.getElementById("wc-fac").value);
  document.getElementById("wc-cont").onclick = () => { const s = loadCrawl(); if (s) { crawl = s; crawl.tiles.forEach((t) => { getImg(t.base, false); if (t.ov) getImg(t.ov, false); }); openWorldMap(); } };
  document.getElementById("wc-btn-menu").onclick = () => openMenu("world");
  document.getElementById("wc-btn-save").onclick = () => { saveCrawl(); document.getElementById("wc-msg").textContent = "Crawl saved in this browser."; };
  document.getElementById("wc-btn-enter").onclick = () => { if (crawl) launchCrawlBattle(wcTile(crawl.pos.col, crawl.pos.row)); };
  document.getElementById("wc-btn-shop").onclick = () => openShop();
  document.getElementById("wc-btn-recruit").onclick = () => {
    if (!crawl || crawl.party.length >= 6 || crawl.creds < 35) return;
    const pool = (ROSTER[crawl.facId] && ROSTER[crawl.facId].length) ? ROSTER[crawl.facId] : [{ name: "Scav", img: "" }], sp = pick(pool);
    crawl.creds -= 35; crawl.party.push({ name: sp.name, sprite: sp.img, hp: 28, maxHp: 28, skill: 4, kills: 0, weapon: pickItem(["sniper", "gun"]), melee: pickItem(["melee"]), item: pickItem(["heal", "vice"]), nade: cloneObj(pick(COLOR_NADES)) });
    beep(580, 0.1, "sine"); document.getElementById("wc-msg").textContent = `Recruited ${sp.name}!`; saveCrawl(); refreshWorldUI(); drawWorldMap();
  };
  document.getElementById("wc-btn-buy-sup").onclick = () => { if (!crawl || crawl.creds < 18) return; crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; beep(490, 0.08, "sine"); document.getElementById("wc-msg").textContent = "Bought +4 Fuel and +4 Food."; saveCrawl(); refreshWorldUI(); };
  document.getElementById("wc-btn-rest").onclick = () => { if (!crawl || crawl.food < 2) return; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; } crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); }); document.getElementById("wc-msg").textContent = "Rested 8h (+10 HP each)."; saveCrawl(); refreshWorldUI(); };
  document.getElementById("shop-close").onclick = () => document.getElementById("shop-ov").classList.add("hidden");
  document.getElementById("shop-party-sel").onchange = () => renderShop();
  wcCv.addEventListener("pointermove", (e) => { const r = wcCv.getBoundingClientRect(); wcHover = pickWcHex(e.clientX - r.left, e.clientY - r.top); drawWorldMap(); });
  wcCv.addEventListener("pointerup", (e) => { const r = wcCv.getBoundingClientRect(); const h = pickWcHex(e.clientX - r.left, e.clientY - r.top); if (h) travelWcTo(h.col, h.row); });

  document.getElementById("btn-relay-toggle").onclick = () => { const b = document.getElementById("relay-box"); b.style.display = b.style.display === "none" ? "block" : "none"; };
  document.getElementById("srv-filter-open").onchange = renderServerTable;
  document.getElementById("srv-hide-pw").onchange = renderServerTable;
  document.getElementById("btn-refresh").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "list" })));
  document.getElementById("btn-host").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "host", name: document.getElementById("host-name").value.trim() || "ConeRoom", password: document.getElementById("host-pw").value, max_players: Number(document.getElementById("host-max").value), public: document.getElementById("host-pub").checked, map_idx: 0 })));
  document.getElementById("btn-join").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "join", code: document.getElementById("join-code").value.trim().toUpperCase(), password: document.getElementById("join-pw").value })));

  document.getElementById("btn-end").onclick = () => { if (mode !== "screen" && (mode !== "net" || activeSide === mySlot)) endTurn(mode === "net"); };
  document.getElementById("btn-tab").onclick = () => { const mine = units.filter((u) => u.side === activeSide && u.hp > 0); if (!mine.length) return; const n = mine[(mine.findIndex((u) => u.id === selId) + 1) % mine.length]; selId = n.id; invalidateReach(); focusTile(n.col, n.row); refreshUI(); markDirty(); };
  document.querySelectorAll("[data-act]").forEach((b) => { b.onclick = () => setActionMode(b.dataset.act); });

  window.addEventListener("keydown", (e) => {
    keys[e.key.toLowerCase()] = true;
    const mO = !document.getElementById("menu-ov").classList.contains("hidden");
    const wO = !document.getElementById("world-ov").classList.contains("hidden");
    const sO = !document.getElementById("shop-ov").classList.contains("hidden");
    if (e.key === "Escape") { if (sO) document.getElementById("shop-ov").classList.add("hidden"); else if (mode === "screen") openMenu("play"); else if (!mO && !wO) openMenu(); return; }
    if (mO || wO || sO) return;
    if (e.key === " ") { e.preventDefault(); document.getElementById("btn-end").click(); }
    if (e.key === "Tab") { e.preventDefault(); document.getElementById("btn-tab").click(); }
    if (e.key.toLowerCase() === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }
    if (e.key === "+" || e.key === "=") { zoom = clamp(zoom * 1.18, 0.45, 2.5); markDirty(); }
    if (e.key === "-") { zoom = clamp(zoom * 0.85, 0.45, 2.5); markDirty(); }
    if (e.key === "1") setActionMode("primary");
    if (e.key === "2") setActionMode("nade");
    if (e.key === "3") setActionMode("item");
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener("resize", () => { resizeCanvas(); drawWorldMap(); });

  resizeCanvas(); buildMap("shaft", 1);
  focusTile(Math.floor(cols * 0.5), Math.floor(rows * 0.5)); camX = targetCamX; camY = targetCamY;
  updateCrawlSaveInfo(); requestAnimationFrame(draw);

  Promise.allSettled([
    fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : FALLBACK_ITEMS)),
    fetch("/games/radiopunk-tactics/data/roster_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})),
    fetch("/games/radiopunk-tactics/data/hextiles_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
  ]).then(([ir, rr, hr]) => {
    if (ir.status === "fulfilled" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value;
    if (rr.status === "fulfilled" && rr.value) ROSTER = rr.value;
    if (hr.status === "fulfilled" && hr.value?.categories) {
      HEX_CATS = sanitizeHexCats(hr.value.categories);
      if (!units.length) buildMap("shaft", 1);
    }
  });
})();