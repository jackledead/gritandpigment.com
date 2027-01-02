// games/radiopunk-tactics/tactics.js
// Hardened Hex Engine wired to RPTNames, RPTWeights, RPTSim, RPTProps, RPTSettlements, RPTWarbands, RPTSingleProps, RPTCampaignSim & RPTTerritory
(function () {
  // ---------- AUTO DEBUG ERROR CATCHER & VERBOSE LOG ----------
  const debugLogs = [];
  let debugErrCount = 0;
  let debugBadgeEl = null, debugModalEl = null, debugPreEl = null;

  function dbgStamp() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
  }
  let _lastDbgMsg = "", _lastDbgMs = 0;
  function dbgLog(level, msg, detail) {
    if (level === "ERR" && msg === _lastDbgMsg && performance.now() - _lastDbgMs < 2000) return;
    _lastDbgMsg = msg; _lastDbgMs = performance.now();
    const line = `[${dbgStamp()}] [${level}] ${msg}${detail ? "\n  " + detail : ""}`;
    debugLogs.push(line);
    if (debugLogs.length > 220) debugLogs.shift();
    if (level === "ERR") {
      debugErrCount++;
      updateDebugBadge();
    }
    if (debugPreEl && debugModalEl && !debugModalEl.classList.contains("hidden")) {
      debugPreEl.textContent = debugLogs.slice().reverse().join("\n");
    }
  }
  function updateDebugBadge() {
    if (!debugBadgeEl) return;
    if (debugErrCount > 0) {
      debugBadgeEl.textContent = `[!] ERR (${debugErrCount})`;
      debugBadgeEl.style.background = "#d82d22";
      debugBadgeEl.style.color = "#fff";
      debugBadgeEl.style.borderColor = "#d9ff3b";
    } else {
      debugBadgeEl.textContent = "LOG";
      debugBadgeEl.style.background = "#1c1d19";
      debugBadgeEl.style.color = "#9ba39a";
      debugBadgeEl.style.borderColor = "#3a3c35";
    }
  }
  function mountDebugUI() {
    const top = document.querySelector(".top");
    if (top && !document.getElementById("btn-dbg-log")) {
      debugBadgeEl = document.createElement("button");
      debugBadgeEl.id = "btn-dbg-log";
      debugBadgeEl.type = "button";
      debugBadgeEl.title = "Open verbose debug log / caught errors";
      debugBadgeEl.setAttribute("data-tip", "ui_log");
      debugBadgeEl.style.cssText = "padding:3px 6px;font-size:9px;box-shadow:none;";
      updateDebugBadge();
      const sideBtn = document.getElementById("btn-side-toggle");
      top.insertBefore(debugBadgeEl, sideBtn || null);
      debugBadgeEl.onclick = () => {
        if (!debugModalEl) return;
        debugPreEl.textContent = debugLogs.slice().reverse().join("\n") || "No log entries yet.";
        debugModalEl.classList.remove("hidden");
      };
    }
    if (!document.getElementById("dbg-ov")) {
      debugModalEl = document.createElement("div");
      debugModalEl.id = "dbg-ov";
      debugModalEl.className = "ov hidden";
      debugModalEl.style.zIndex = "95";
      debugModalEl.innerHTML = `<div class="ov-card" style="width:min(820px,100%);">
        <div class="ov-head"><h1>Verbose Debug &amp; Error Log</h1>
        <div style="display:flex;gap:6px;">
          <button id="btn-tick-report" type="button" style="background:#21cbc2;color:#080807;">Tick Report</button>
          <button id="dbg-copy" class="act" type="button">Copy Log</button>
          <button id="btn-reset-cap" type="button" style="background:#c5b66e;color:#080807;">Reset Device Cap</button>
          <button id="dbg-clear" type="button">Clear</button>
          <button id="dbg-close" type="button">Close</button>
        </div></div>
        <div class="ov-body"><pre id="dbg-pre" style="background:#0c0d0a;color:#e8e4d8;border:2px solid #080807;padding:10px;max-height:58vh;overflow:auto;font-family:'Courier New',monospace;font-size:10px;white-space:pre-wrap;word-break:break-word;"></pre></div>
      </div>`;
      document.body.appendChild(debugModalEl);
      debugPreEl = document.getElementById("dbg-pre");
      document.getElementById("btn-tick-report")?.addEventListener("click", () => { if (TD && debugPreEl) debugPreEl.textContent = TD.getReport() + "\n\n" + debugLogs.slice().reverse().join("\n"); });
      document.getElementById("dbg-close").onclick = () => debugModalEl.classList.add("hidden");
      document.getElementById("btn-reset-cap")?.addEventListener("click", () => { if (window.RPTBoot && window.RPTBoot.resetAndReload) window.RPTBoot.resetAndReload(); });
      document.getElementById("dbg-clear").onclick = () => { debugLogs.length = 0; debugErrCount = 0; updateDebugBadge(); debugPreEl.textContent = "Cleared."; };
      document.getElementById("dbg-copy").onclick = () => {
        const txt = debugLogs.join("\n");
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).catch(() => {});
      };
    }
  }
  window.addEventListener("error", (ev) => {
    dbgLog("ERR", `${ev.message} (${(ev.filename || "").split("/").pop()}:${ev.lineno}:${ev.colno})`, ev.error?.stack || "");
  });
  window.addEventListener("unhandledrejection", (ev) => {
    dbgLog("ERR", `Unhandled Promise: ${ev.reason?.message || ev.reason}`, ev.reason?.stack || "");
  });
  mountDebugUI();

  const N = window.RPTNames;
  const W = window.RPTWeights;
  const S = window.RPTSim;
  const P = window.RPTProps;
  const ST = window.RPTSettlements;
  const WB = window.RPTWarbands;
  const SP = window.RPTSingleProps;
  const CS = window.RPTCampaignSim;
  const TR = window.RPTTerritory;
  const FX = window.RPTFxGore;
  const WX = window.RPTWeather;
  const CH = window.RPTChatter;
  const TD = window.RPTTick;
  const TT = window.RPTTooltips;

    const BOOT = window.RPT_BOOT_PROFILE || null;
  const IS_LOW_SPEC = window.RPT_BOOT_PROFILE ? (window.RPT_BOOT_PROFILE.capTier >= 2) : false;
  window.RPT_LOW_SPEC = IS_LOW_SPEC;

    window.RPT_POTATO_MODE = window.RPT_BOOT_PROFILE ? !!window.RPT_BOOT_PROFILE.potatoAssets : false;
  window.RPT_ASSET_URL = (url) => {
    if (!url || typeof url !== "string" || !window.RPT_POTATO_MODE) return url;
    return url.replace("/games/radiopunk-tactics/assets/", "/games/radiopunk-tactics/assets_potato/");
  };

  const DRAW_W = 42, DRAW_H = 26, RX = 21, RY = 13;
  const COL_STEP = 31, ROW_STEP = 26, LAYER_H = 8;
  let layerH = 8;
  const WORLD_SAVE_KEY = "gp_rp_tactics_crawl_v3";
  const RANGE_MULT = 1.25;

  const MAP_SIZES = [
    { label: "Skirmish", cols: 36, rows: 26, zoom: 1.12 },
    { label: "Block",    cols: 54, rows: 38, zoom: 0.96 },
    { label: "Sprawl",   cols: 76, rows: 52, zoom: 0.80 },
  ];

  const FACTION_ICONS = {
    firstman:   "/games/radiopunk-tactics/assets/faction-ui/firstmans-icon.png",
    scavs:      "/games/radiopunk-tactics/assets/faction-ui/scavs-icon.png",
    lurkers:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
    vaster:     "/games/radiopunk-tactics/assets/faction-ui/vaster-icon.png",
    frozen:     "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
    modredites: "/games/radiopunk-tactics/assets/faction-ui/mords-icon.png",
  };
  const getFacIcon = (facId) => FACTION_ICONS[N && N.normalizeFacId ? N.normalizeFacId(facId) : facId] || "";
  const FACTIONS = [
    { id: "firstman",   name: "Firstman Remnants", col: "#21cbc2", icon: FACTION_ICONS.firstman },
    { id: "scavs",      name: "Sea of Scavs",      col: "#d9ff3b", icon: FACTION_ICONS.scavs },
    { id: "lurkers",    name: "Rotten Lurkers",    col: "#9a5bc4", icon: FACTION_ICONS.lurkers },
    { id: "vaster",     name: "Vaster Loyalists",  col: "#d82d22", icon: FACTION_ICONS.vaster },
    { id: "frozen",     name: "Frozen Survivors",  col: "#7db7cf", icon: FACTION_ICONS.frozen },
    { id: "modredites", name: "Modredites",        col: "#ff5c1a", icon: FACTION_ICONS.modredites },
  ];

  const COLOR_NADES = [
    { id: "red_nade", name: "Crimson Nade", color: "red",    hex: "#d82d22", dmg: 13, value: 40, desc: "Blood blast, heals thrower 50%" },
    { id: "yel_nade", name: "Adrenal Fire", color: "yellow", hex: "#d9ff3b", dmg: 16, value: 42, desc: "Fire blast, scorches hex ring" },
    { id: "blu_nade", name: "Blink Blue",   color: "blue",   hex: "#21cbc2", dmg: 10, value: 48, desc: "10 dmg, teleports thrower, +1 Aim" },
    { id: "grn_nade", name: "Vine Trap",    color: "green",  hex: "#52ff96", dmg: 2,  value: 38, desc: "4t AoE: heals allies, hurts & slows foes" },
    { id: "blk_nade", name: "Sump Tar",     color: "black",  hex: "#8c44cc", dmg: 14, value: 44, desc: "Leaves tar, poisons foes 3 turns" },
  ];

  const FISTS = { id: "fists", display_name: "Fists", role: "melee", range: 1, opt_range: 1, damage: 6, knockback: 1, value: 0, icon: "" };
  const NON_WEAPON_LABELS = new Set(["Stray Shot", "Blast", "Burn", "Poison", "Thorns", "Gravity", "Fuel Barrel", "Acid Pool", "Fire", "Sump Tar", "Vine Trap"]);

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
    if (out.sand_red && out.sand_red.length) {
      const tan = [], dark = [], red = [];
      out.sand_red.forEach((u) => { if (u.includes("/Tan/")) tan.push(u); else if (u.includes("/Dark/")) dark.push(u); else red.push(u); });
      if (tan.length) out.sand_tan = tan; if (dark.length) out.sand_dark = dark; out.sand_red = red.length ? red : tan;
    }
    if (out.wood_wall) { const fr = out.wood_wall.filter((u) => u.includes("303.")); out.wood_ring = fr.length ? fr : out.wood_wall; }
    if (out.cracked) out.cracked = out.cracked.filter((u) => !/201[4-9]|202[01]/.test(u));
    return out;
  }

  // Per-tile material properties: move speed drag, fire->fog generation, shadow weight & fuel
  const TILE_PROPS = {
    concrete:     { label: "Concrete",      cost: 0.80, fireFog: 1, shadow: 1.0, fuel: 0.05 },
    tile_floor:   { label: "Hospital Tile", cost: 0.72, fireFog: 1, shadow: 0.8, fuel: 0.05 },
    steel_bridge: { label: "Skywalk Deck",  cost: 0.85, fireFog: 0, shadow: 1.4, fuel: 0.00 },
    gravel:       { label: "Gravel/Rubble", cost: 1.38, fireFog: 2, shadow: 1.1, fuel: 0.10 },
    grass:        { label: "Brush/Grass",   cost: 1.18, fireFog: 4, shadow: 1.3, fuel: 0.35 },
    mud:          { label: "Mud/Sump",      cost: 2.05, fireFog: 5, shadow: 1.2, fuel: 0.05 },
    water:        { label: "Flood Water",   cost: 2.45, fireFog: 5, shadow: 0.9, fuel: 0.00 },
    acid:         { label: "Acid Pool",     cost: 1.95, fireFog: 4, shadow: 1.0, fuel: 0.00 },
    sand:         { label: "Loose Silt",    cost: 1.42, fireFog: 2, shadow: 1.0, fuel: 0.05 },
    snow:         { label: "Packed Snow",   cost: 1.55, fireFog: 3, shadow: 0.9, fuel: 0.00 },
    ladder:       { label: "Steel Ladder",  cost: 1.00, fireFog: 0, shadow: 1.1, fuel: 0.00 },
    tree_trunk:   { label: "Thick Trunk",   cost: 2.15, fireFog: 4, shadow: 1.5, fuel: 0.45 },
    wood_deck:    { label: "Treehouse Deck",cost: 0.85, fireFog: 3, shadow: 1.2, fuel: 0.40 },
  };
  // Unit stance / pose foundation (occupies Z-height out of 7 for LoS, cover & future stealth)
  const POSE_DEFS = {
    running:   { id: "running",   label: "RUN",   height: 7, ac: 0, aim: -1, moveMult: 1.00 },
    standing:  { id: "standing",  label: "STAND", height: 6, ac: 0, aim: 0,  moveMult: 1.00 },
    crouching: { id: "crouching", label: "CROUCH",height: 4, ac: 1, aim: 1,  moveMult: 0.50 },
    prone:     { id: "prone",     label: "PRONE", height: 2, ac: 3, aim: 2,  moveMult: 0.25 },
    crawling:  { id: "crawling",  label: "CRAWL", height: 1, ac: 3, aim: -1, moveMult: 0.35 },
  };
  const POSE_ORDER = ["running", "standing", "crouching", "prone", "crawling"];
  const getPoseDef = (u) => POSE_DEFS[(u && u.pose) || "standing"] || POSE_DEFS.standing;
  const BIOMES = {
    shaft:  { name: "Shaft 04 Pit",      bg: "#121310", floorA: "rock_graybrown", floorB: "rock_gray",      high: "rock_gray",     wall: "rock_red",       road: "cracked",   acid: "water_shallow_green", water: "water_deep",    ov: "",               sideLo: ["#3b372e","#2b2821","#1c1a15"], sideHi: ["#4a4c4b","#353736","#232524"] },
    frozen: { name: "Frozen Overpass",   bg: "#11181d", floorA: "snow",           floorB: "rock_blue",      high: "glacier_blue",  wall: "rock_blue",      road: "rock_gray", acid: "swamp_cold",          water: "water_deep",    ov: "forest_snow",    sideLo: ["#4b5e6d","#364450","#222c34"], sideHi: ["#617e94","#455b6b","#2c3b46"] },
    silt:   { name: "Silt Crossing",     bg: "#1a140d", floorA: "sand_tan",       floorB: "sand_dark",      high: "rock_yellow",   wall: "rock_orange",    road: "cracked",   acid: "swamp_warm",          water: "water_shallow", ov: "forest_warm",    sideLo: ["#735837","#543f26","#362817"], sideHi: ["#85472d","#63331f","#402013"] },
    cargo:  { name: "Vaster Cargo Deck", bg: "#111413", floorA: "rock_gray",      floorB: "rock_graybrown", high: "cracked",       wall: "rock_red",       road: "city",      acid: "water_shallow_green", water: "water_deep",    ov: "",               sideLo: ["#3d4442","#2b302f","#1a1e1d"], sideHi: ["#524f40","#3b392e","#24231c"] },
    hospital: { name: "St. Vaster Ruin", bg: "#101314", floorA: "rock_gray", floorB: "cracked", high: "abstract_light", wall: "rock_graybrown", road: "abstract_dark", acid: "water_shallow_green", water: "water_deep", ov: "", sideLo: ["#3e4547","#2b3032","#1b1f21"], sideHi: ["#5a6366","#41494c","#2a3033"] },
    marsh:  { name: "Lowland Marsh",     bg: "#0f1510", floorA: "grass_dark",     floorB: "grass_dry",      high: "grass_green",   wall: "rock_graybrown", road: "sand_dark", acid: "swamp_warm",          water: "water_shallow", ov: "forest_overlay", sideLo: ["#35412d","#242d1e","#161c12"], sideHi: ["#524a39","#3c3629","#252119"] },
  };

  const FALLBACK_ITEMS = [
    { id: "eel54_dmr", display_name: "Eel-54 DMR", role: "sniper", range: 18, opt_range: 11, damage: 15, knockback: 0, value: 110, icon: "/assets/wiki/sniperriflevaster54nato308eelimportfoldabledmr.webp" },
    { id: "radiosmg", display_name: "RadioSMG", role: "gun", range: 12, opt_range: 7, damage: 11, knockback: 0, value: 65, icon: "/assets/wiki/radiosmg.webp" },
    { id: "pump_shotgun", display_name: "Pump Shotgun", role: "gun", range: 9, opt_range: 4, damage: 15, knockback: 1, value: 75, icon: "/assets/wiki/pumpshotgun.webp" },
    { id: "vaster_police_pistol", display_name: "Vaster Pistol", role: "gun", range: 11, opt_range: 6, damage: 10, knockback: 0, value: 42, icon: "/assets/wiki/policepistol.webp" },
    { id: "lead_pipe", display_name: "Lead Pipe", role: "melee", range: 1, opt_range: 1, damage: 12, knockback: 1, value: 24, icon: "/assets/wiki/lead_pipe.webp" },
    { id: "knife", display_name: "Knife", role: "melee", range: 1, opt_range: 1, damage: 10, knockback: 1, value: 20, icon: "/assets/wiki/knife.webp" },
    { id: "mint_luft_cigs", display_name: "Mint Lufts", role: "vice", description: "+15% Aim, +3 Move", value: 16, icon: "/assets/wiki/mintlufts.webp" },
    { id: "health_kit", display_name: "Health Kit", role: "heal", description: "Heal +12 HP or Revive", value: 30, icon: "/assets/wiki/healthkit.webp" },
    { id: "painkiller", display_name: "Painkiller", role: "heal", description: "Heal +10 HP", value: 22, icon: "/assets/wiki/painkiller.webp" },
  ];

  // State
  const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
  const wcCv = document.getElementById("wc-cv"), wcCtx = wcCv.getContext("2d");
  const terrainCv = document.createElement("canvas"), terrainCtx = terrainCv.getContext("2d");
  const decalCv = document.createElement("canvas"), decalCtx = decalCv.getContext("2d");
  const atmoCv = document.createElement("canvas"), atmoCtx = atmoCv.getContext("2d");
  let curWeather = null, gameHour = 14;
  const terrainPadX = 64, terrainPadY = 152;
  // Pre-baked SVG Rebar & Broken Pipes stamps poking out of ruins & walls
  const REBAR_IMGS = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M8 24 L3 10 L7 7 M14 25 L17 5 L22 3 M29 26 L37 11 L41 13" stroke="#7a3e26" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M20 26 L24 12" stroke="#99a1a6" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="12" r="2" fill="#222"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M6 22 L14 8 M31 23 L40 9" stroke="#5d666b" stroke-width="3.2" stroke-linecap="round"/><path d="M12 26 L9 11 M25 26 L29 6 L34 8" stroke="#8a4424" stroke-width="2" fill="none"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M5 26 L10 6 L16 6 L19 26 M25 26 L29 10 L35 12 L38 26" stroke="#6d3a24" stroke-width="2.1" fill="none"/><path d="M7 16 L18 16 M27 18 L37 19" stroke="#4a4f52" stroke-width="1.8"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M10 26 L8 12 L3 6 M18 27 L20 4 M24 27 L28 9 L36 4 M33 25 L39 14" stroke="#8d4628" stroke-width="2.0" fill="none"/><polygon points="10,27 32,27 28,20 14,21" fill="#52544f" stroke="#080807" stroke-width="1"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M4 24 L12 8 L22 14 L30 6 L40 22" stroke="#4b5357" stroke-width="2.4" fill="none"/><path d="M12 8 L12 25 M30 6 L30 25" stroke="#7c4a2e" stroke-width="1.8"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M6 26 L6 10 L38 10 L38 26" stroke="#737d82" stroke-width="2.1" fill="none"/><path d="M14 26 L14 10 M22 26 L22 10 M30 26 L30 10" stroke="#535c61" stroke-width="1.5"/><path d="M4 13 L18 7" stroke="#a64f2a" stroke-width="2"/></svg>',
  ].map((svg) => { const im = new Image(); im.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg); return im; });
  // Diegetic baked street & hospital signs (bent STOP/YIELD, EXIT, WARD, room numbers)
  const SIGN_IMGS = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="32" viewBox="0 0 38 32"><line x1="18" y1="30" x2="21" y2="12" stroke="#535c61" stroke-width="2.5"/><polygon points="14,3 24,3 29,8 29,15 24,19 14,19 9,15 9,8" fill="#a8241c" stroke="#080807" stroke-width="1.4" transform="rotate(-11 19 11)"/><text x="19" y="13" font-family="monospace" font-size="6" font-weight="bold" fill="#f2ede2" text-anchor="middle" transform="rotate(-11 19 11)">STOP</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="32" viewBox="0 0 38 32"><line x1="19" y1="30" x2="17" y2="14" stroke="#5d666b" stroke-width="2.4"/><polygon points="8,5 30,5 19,21" fill="#dfd07d" stroke="#080807" stroke-width="1.5" transform="rotate(8 19 12)"/><text x="19" y="12" font-family="monospace" font-size="4.8" font-weight="bold" fill="#080807" text-anchor="middle" transform="rotate(8 19 12)">YIELD</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="3" y="4" width="36" height="14" fill="#183824" stroke="#080807" stroke-width="1.8"/><text x="21" y="13.5" font-family="monospace" font-size="7.5" font-weight="bold" fill="#52ff96" text-anchor="middle">EXIT-&gt;</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="3" y="4" width="36" height="14" fill="#f2ede2" stroke="#080807" stroke-width="1.8"/><text x="21" y="13.5" font-family="monospace" font-size="7" font-weight="bold" fill="#080807" text-anchor="middle">WARD 04</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="4" y="5" width="34" height="13" fill="#222220" stroke="#c5b66e" stroke-width="1.6"/><text x="21" y="14" font-family="monospace" font-size="7" font-weight="bold" fill="#c5b66e" text-anchor="middle">104 //</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="4" y="5" width="34" height="13" fill="#1b2629" stroke="#21cbc2" stroke-width="1.6"/><text x="21" y="14" font-family="monospace" font-size="6.8" font-weight="bold" fill="#21cbc2" text-anchor="middle">SKYWALK</text></svg>',
  ].map((svg) => { const im = new Image(); im.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg); return im; });
  const IMG_CACHE = {}, STAMP_CACHE = {};

  let timeScale = (() => {
    try {
      const v = Number(localStorage.getItem("gp_rpt_timescale"));
      if ([0.5, 1, 2, 3].includes(v)) return v;
    } catch (_) {}
    return 1;
  })();
  const tsWait = (ms, minMs) => Math.max(minMs || 50, Math.round(ms / Math.max(0.25, timeScale)));
  let viewW = 900, viewH = 600, dpr = 1;
  let camX = 0, camY = 0, targetCamX = 0, targetCamY = 0, zoom = 0.96, shake = 0;
  let needsDraw = true, lastFrameMs = 0, lastTickMs = performance.now();
  let fpsAvg = (window.RPT_BOOT_PROFILE && window.RPT_BOOT_PROFILE.maxFps) ? window.RPT_BOOT_PROFILE.maxFps : (IS_LOW_SPEC ? 20 : 60), fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 5000, gfxTier = window.RPT_BOOT_PROFILE ? window.RPT_BOOT_PROFILE.capTier : (IS_LOW_SPEC ? 2 : 0), manualLow = true, lowStreak = 0, highStreak = 0, gfxModePref = window.RPT_BOOT_PROFILE ? window.RPT_BOOT_PROFILE.id : (window.RPT_POTATO_MODE ? 'potato' : (IS_LOW_SPEC ? 'pi' : 'full'));

  let ITEMS = FALLBACK_ITEMS, ROSTER = {}, ac = null;
  let cols = 54, rows = 38, biomeId = "shaft", sizeIdx = 1;
  let tiles = [], units = [], tracers = [], particles = [], floats = [], rings = [], matchId = 0;
  let nFactions = 2, turn = 1, activeSide = 0, selId = null, selItemIdx = 0, actionMode = "primary", hover = null;
  let lastSoundPos = null;
  let mode = "solo", gameOver = false, stagnationRounds = 0, dmgThisRound = false, tutStep = -1, screenLoopTimer = null;
  let aiTimer = null, aiThinkEnd = 0, aiRoll = 3;
  let mpTurnTimerSec = 0, mpTurnEnd = 0, mpTimerInterval = null;
  let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], animTiles = [], activeGauntlet = null;
  let combatLoop = W.createLoopTracker(8), worldLoop = W.createLoopTracker(10);

  let calledBodyPart = "auto";
  let viewZCap = 99, maxMapZ = 4, autoSnapTarget = true, snappedTarget = null, floorLabels = [];
  let keys = {}, spaceHeld = false, isDragging = false, dragBtn = -1, lastPtr = { x: 0, y: 0 }, downPtr = { x: 0, y: 0 };
  const activePtrs = new Map();
  let pinchDist0 = 0;

  let ws = null, mySlot = 0, cachedRooms = [];
  let crawl = null, autoCrawl = false, autoCrawlTimer = null, goAutoTimer = null;
  let pendingEncounter = null, pendingLaunchTile = null, loReturnBattle = false, loSelIdx = 0;
  let wcHover = null, wcOffX = 0, wcOffY = 0, wcScale = 1, wcZoom = 1.68, wcCamX = 0, wcCamY = 0, wcPanning = false, wcLastPtr = { x: 0, y: 0 }, shopStock = [];
  let simActive = null, liveSim = null, lastSimMd = "", _flagTargetTile = null;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const d20 = () => 1 + ((Math.random() * 20) | 0);
  const d6 = () => 1 + ((Math.random() * 6) | 0);
  const cloneObj = (o) => (o ? JSON.parse(JSON.stringify(o)) : null);
  const tAt = (c, r) => tiles[r * cols + c];
  const inB = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows;
  const isBlockedTile = (t) => !t || t.wall || t.kind === 2 || t.kind === 3 || t.kind === 9 || t.kind === 10;
  const hexFromCat = (cat) => (HEX_CATS[cat] && HEX_CATS[cat].length) ? HEX_CATS[cat][0] : "";
  const hexRandFromCat = (cat) => (HEX_CATS[cat] && HEX_CATS[cat].length) ? pick(HEX_CATS[cat]) : "";
  let _unitGrid = [];
  let _unitGridStamp = -1;
  let _unitGridRev = 0;
  const markUnitGridDirty = () => { _unitGridRev++; };
  function syncUnitGrid() {
    if (_unitGridStamp === _unitGridRev && _unitGrid.length === cols * rows) return;
    if (_unitGrid.length !== cols * rows) _unitGrid = new Array(cols * rows);
    else _unitGrid.fill(null);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if ((u.hp > 0 || u.downed > 0) && u.col >= 0 && u.col < cols && u.row >= 0 && u.row < rows) {
        _unitGrid[u.row * cols + u.col] = u;
      }
    }
    _unitGridStamp = _unitGridRev;
  }
  const unitAt = (c, r) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows || !units.length) return null;
    syncUnitGrid();
    return _unitGrid[r * cols + c] || null;
  };
  const getActiveUnit = () => units.find((u) => u.id === selId && u.hp > 0) || null;
  const markDirty = () => { needsDraw = true; };
  const invalidateReach = () => { reachCache = null; markUnitGridDirty(); };
  const makeCommBucket = () => ({ focusId: null, reviveClaims: {}, nadeSpots: [] });
  const getComm = (side) => {
    const c = squadComms[side];
    if (!c || !c.reviveClaims || !Array.isArray(c.nadeSpots)) squadComms[side] = makeCommBucket();
    return squadComms[side];
  };
  const itemVal = (it) => { if (!it) return 0; const raw = Number(it.value) || 20; return clamp(raw > 250 ? Math.round(60 + Math.sqrt(raw) * 3) : raw, 10, 180); };
  const pickBudgetItem = (roles, maxV) => {
    const p = ITEMS.filter((x) => roles.includes(x.role) && itemVal(x) <= maxV);
    if (p.length) return cloneObj(pick(p));
    const fb = ITEMS.filter((x) => roles.includes(x.role));
    return cloneObj(fb.length ? fb.slice().sort((a, b) => itemVal(a) - itemVal(b))[0] : FALLBACK_ITEMS[0]);
  };
  const partyLoadoutValue = (list) => list.reduce((s, p) => p.isFeral ? s + 95 + (p.level - 1) * 45 : s + itemVal(p.weapon) + itemVal(p.melee) + itemVal(p.nade) + (p.items || []).reduce((a, x) => a + itemVal(x), 0) + (p.level - 1) * 30, 0);
  const isSpectating = () => mode === "screen" || (mode === "crawl" && autoCrawl);
  const isHumanTurn = () => !simActive && !gameOver && !isSpectating() && !((mode === "solo" || mode === "tut" || mode === "crawl") && activeSide > 0) && !(mode === "net" && activeSide !== mySlot);

  function setZoom(val) {
    zoom = clamp(val, 0.45, 2.6);
    const zr = document.getElementById("btn-zoom-reset");
    if (zr) zr.textContent = `${Math.round(zoom * 100)}%`;
    markDirty();
  }
  let _bakeTimer = null;
  function scheduleBake() {
    if (simActive || !tiles.length) return;
    if (_bakeTimer) return;
    _bakeTimer = setTimeout(() => { _bakeTimer = null; if (tiles.length && !simActive) bakeAllTerrain(); }, 110);
  }
  function freeImgObj(im) {
    if (!im) return;
    try { im.onload = null; im.onerror = null; im.src = ""; } catch (_) {}
  }
  function freeCacheMap(obj) {
    Object.keys(obj).forEach((k) => {
      if (obj[k] && typeof obj[k].src === "string") freeImgObj(obj[k]);
      delete obj[k];
    });
  }
  function verifyPotatoPackLive() {
    if (!window.RPT_POTATO_MODE) return;
    const probe = "/games/radiopunk-tactics/assets_potato/character-icons/firstman.png";
    fetch(probe, { method: "HEAD", cache: "no-store" }).then((r) => {
      if (!r.ok) {
        dbgLog("ERR", "POTATO PACK 404: " + probe + " (push assets_potato/ to Pi or re-run bake_potato_assets.py)");
        pushFeed("POTATO PACK MISSING ON SERVER (404) - falling back.", "#d82d22");
      } else {
        dbgLog("INFO", "Potato 64px pack verified (200 OK).");
      }
    }).catch(() => {});
  }
  function getImg(src, bakeStamp) {
    if (!src || simActive) return null;
    const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    let im = IMG_CACHE[url];
    if (!im) {
      im = new Image();
      im.onerror = () => { if (im._fellBack) return; im._fellBack = true; if (url !== src) { im.src = src; } };
      im.onload = () => {
        if (bakeStamp && !STAMP_CACHE[url]) {
          const sc = document.createElement("canvas"); sc.width = DRAW_W; sc.height = DRAW_H;
          const sctx = sc.getContext("2d"); sctx.imageSmoothingEnabled = false; sctx.drawImage(im, 0, 0, DRAW_W, DRAW_H);
          STAMP_CACHE[url] = sc;
        }
        if (tiles.length && bakeStamp && !simActive) scheduleBake();
        markDirty();
      };
      im.src = url; IMG_CACHE[url] = im;
    }
    return im;
  }
  const getStamp = (src) => {
    const url = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    return STAMP_CACHE[url] || STAMP_CACHE[src] || null;
  };
  function applyPotatoMode(on) {
    const want = !!on;
    const prev = !!window.RPT_POTATO_MODE;
    window.RPT_POTATO_MODE = want;
    window.RPT_LOW_SPEC = want || gfxTier >= 2;
    try { localStorage.setItem("gp_rpt_potato", want ? "1" : "0"); } catch (_) {}
    if (want) {
      try { localStorage.setItem("gp_rpt_cap", "potato"); } catch (_) {}
      decalCv.width = 1; decalCv.height = 1;
    }
    if (prev !== want) {
      if (_bakeTimer) { clearTimeout(_bakeTimer); _bakeTimer = null; }
      freeCacheMap(IMG_CACHE);
      Object.keys(STAMP_CACHE).forEach((k) => {
        try { STAMP_CACHE[k].width = 1; STAMP_CACHE[k].height = 1; } catch (_) {}
        delete STAMP_CACHE[k];
      });
      if (FX && FX.clearCache) FX.clearCache();
      if (SP && SP.clearCache) SP.clearCache();
      if (P && P.clearStampCache) P.clearStampCache();
      if (tiles.length && !simActive) {
        const seenTile = new Set();
        for (let i = 0; i < tiles.length; i++) {
          const tt = tiles[i];
          if (tt.base && !seenTile.has(tt.base)) { seenTile.add(tt.base); getImg(tt.base, true); }
          if (tt.ov && !seenTile.has(tt.ov)) { seenTile.add(tt.ov); getImg(tt.ov, true); }
        }
        const seenSpr = new Set();
        for (let i = 0; i < units.length; i++) {
          const sp = units[i].sprite;
          if (sp && !seenSpr.has(sp)) { seenSpr.add(sp); getImg(sp, false); }
        }
        scheduleBake();
      }
      if (want) verifyPotatoPackLive();
      dbgLog("INFO", want ? "Switched to POTATO 64px / 32-color pack (old cache freed)." : "Switched to uncompressed pack.");
    }
    resizeCanvas();
    markDirty();
  }
  function beep(freq, dur, type) {
    if (simActive) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "square"; o.frequency.value = freq; g.gain.setValueAtTime(0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (dur || 0.08));
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (dur || 0.08));
    } catch (_) {}
  }

  // Hex math
  function oddqToCube(col, row) { const r = row - ((col - (col & 1)) >> 1); return { q: col, r, s: -col - r }; }
  function cubeToOddq(q, r) { return { col: q, row: r + ((q - (q & 1)) >> 1) }; }
  function cubeRound(qf, rf, sf) {
    let q = Math.round(qf), r = Math.round(rf), s = Math.round(sf);
    const qd = Math.abs(q - qf), rd = Math.abs(r - rf), sd = Math.abs(s - sf);
    if (qd > rd && qd > sd) q = -r - s; else if (rd > sd) r = -q - s; else s = -q - r;
    return { q, r, s };
  }
  function hexDist(c0, r0, c1, r1) { const a = oddqToCube(c0, r0), b = oddqToCube(c1, r1); return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s)); }
  function neighborsIn(c, r, maxC, maxR) {
    const dirs = (c & 1) ? [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]] : [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
    const out = []; for (const [dc, dr] of dirs) { const nc = c + dc, nr = r + dr; if (nc >= 0 && nc < maxC && nr >= 0 && nr < maxR) out.push({ col: nc, row: nr }); }
    return out;
  }
  const hexNeighbors = (c, r) => neighborsIn(c, r, cols, rows);
  function hexLine(c0, r0, c1, r1) {
    const a = oddqToCube(c0, r0), b = oddqToCube(c1, r1), n = Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));
    if (n === 0) return [{ col: c0, row: r0 }];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, cu = cubeRound(a.q + (b.q - a.q) * t + 1e-6, a.r + (b.r - a.r) * t + 1e-6, a.s + (b.s - a.s) * t - 2e-6), od = cubeToOddq(cu.q, cu.r);
      if (inB(od.col, od.row)) out.push(od);
    }
    return out;
  }
  function ambientDarkForHour(hr, wState) {
    let base = (hr >= 8 && hr <= 16) ? 0 : (hr >= 6 && hr <= 7) || (hr >= 17 && hr <= 19) ? 3 : 6;
    if (wState && (wState.id === "blizzard" || wState.id === "lightning" || wState.id === "fog")) base = Math.min(7, base + 1);
    return base;
  }
  function addFogAt(cc, cr, amt, rad) {
    if (!tiles.length) return;
    const rMax = rad || 1;
    for (let r = clamp(cr - rMax, 0, rows - 1); r <= clamp(cr + rMax, 0, rows - 1); r++) {
      for (let c = clamp(cc - rMax, 0, cols - 1); c <= clamp(cc + rMax, 0, cols - 1); c++) {
        const d = hexDist(cc, cr, c, r);
        if (d > rMax) continue;
        const t = tAt(c, r);
        const _mpF = (t && TILE_PROPS[t.mat]) ? TILE_PROPS[t.mat] : TILE_PROPS.concrete;
        const _fogBoost = amt >= 3 ? Math.max(0, (_mpF.fireFog || 1) - 1) : 0;
        if (t && !t.wall) t.fog = clamp((t.fog || 0) + Math.max(1, amt + _fogBoost - d), 0, 7);
      }
    }
  }
  let _atmoTimer = null;
  function scheduleAtmoBake() {
    if (simActive || !tiles.length) return;
    if (_atmoTimer) return;
    _atmoTimer = setTimeout(() => { _atmoTimer = null; bakeAtmosphere(); }, 80);
  }
  function bakeAtmosphere() {
    if (simActive || !tiles.length) return;
    if (!terrainCv.width || terrainCv.width <= 1) return;
    if (atmoCv.width !== terrainCv.width || atmoCv.height !== terrainCv.height) {
      atmoCv.width = terrainCv.width;
      atmoCv.height = terrainCv.height;
    }
    atmoCtx.imageSmoothingEnabled = false;
    atmoCtx.clearRect(0, 0, atmoCv.width, atmoCv.height);
    const fCol = curWeather?.id === "sandstorm" ? "182, 138, 80" : "194, 208, 202";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r);
      if (!tt.dark && !tt.fog && !tt.glow) continue;
      const p = hexCenterWorld(c, r, tt.z);
      const ax = Math.round(terrainPadX + p.cx), ay = Math.round(terrainPadY + p.cy);
      if (tt.dark > 0) {
        hexPath(atmoCtx, ax, ay, RX, RY);
        atmoCtx.fillStyle = `rgba(6, 8, 16, ${((tt.dark / 7) * 0.72).toFixed(2)})`;
        atmoCtx.fill();
      }
      if (tt.glow) {
        hexPath(atmoCtx, ax, ay, RX - 1, RY - 1);
        atmoCtx.fillStyle = tt.glow;
        atmoCtx.fill();
      }
      if (tt.fog > 0) {
        hexPath(atmoCtx, ax, ay, RX, RY);
        atmoCtx.fillStyle = `rgba(${fCol}, ${((tt.fog / 7) * 0.50).toFixed(2)})`;
        atmoCtx.fill();
      }
    }
    markDirty();
  }
  function recalcLightingAndFog(doDiffuse) {
    if (!tiles.length) return;
    const amb = ambientDarkForHour(gameHour, curWeather);
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].dark = amb;
      tiles[i].glow = null;
    }
    const applyLight = (lc, lr, rad, str, col) => {
      for (let r = clamp(lr - rad, 0, rows - 1); r <= clamp(lr + rad, 0, rows - 1); r++) {
        for (let c = clamp(lc - rad, 0, cols - 1); c <= clamp(lc + rad, 0, cols - 1); c++) {
          const d = hexDist(lc, lr, c, r);
          if (d > rad) continue;
          const t = tAt(c, r);
          t.dark = Math.max(0, t.dark - Math.round(str * (1 - d / (rad + 0.6))));
          if (col && d <= rad - 1 && !t.glow) t.glow = col;
        }
      }
    };
    for (const sp of staticPropList) {
      if (sp.tt.hz === 1) {
        applyLight(sp.col, sp.row, 4, 7, "rgba(255,155,59,0.22)");
        if (doDiffuse) addFogAt(sp.col, sp.row, 2, 1);
      } else if (sp.tt.spKey === "coil") {
        applyLight(sp.col, sp.row, 3, 5, "rgba(33,203,194,0.18)");
      } else if (sp.tt.spKey === "terminal" || sp.tt.spKey === "vendor") {
        applyLight(sp.col, sp.row, 3, 4, "rgba(82,255,150,0.16)");
      }
    }
    for (const u of units) {
      if (u.hp > 0) applyLight(u.col, u.row, 2, 3, null);
    }
    if (doDiffuse) {
      const ventChance = (!curWeather || curWeather.id === "clear" || curWeather.id === "sunny" || curWeather.id === "windy") ? 0.55 : 0.25;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const t = tAt(c, r);
        if (t.fog > 0 && Math.random() < ventChance) t.fog = Math.max(0, t.fog - 1);
      }
    }
    scheduleAtmoBake();
  }
  const hexCenterWorld = (col, row, z) => {
    const tt = (tiles.length && col >= 0 && col < cols && row >= 0 && row < rows) ? tiles[row * cols + col] : null;
    if (tt && tt.wx !== undefined) return { cx: tt.wx, baseCy: tt.wy, cy: tt.topY };
    const cx = col * COL_STEP, baseCy = row * ROW_STEP + ((col & 1) ? ROW_STEP * 0.5 : 0);
    return { cx, baseCy, cy: baseCy - (z || 0) * layerH };
  };
  const pointInHex = (px, py, cx, cy, rx, ry) => { const ax = Math.abs(px - cx), ay = Math.abs(py - cy); return ax <= rx && ay <= ry && (2 * ry * ax + rx * ay) <= (2 * rx * ry); };
  function pickHexAtScreen(sx, sy) {
    if (!tiles.length) return null;
    const wx = (sx - viewW * 0.5) / zoom + camX, wy = (sy - viewH * 0.5) / zoom + camY;
    const cEst = Math.round(wx / COL_STEP), rEst = Math.round(wy / ROW_STEP);
    for (let r = clamp(rEst + 9, 0, rows - 1); r >= clamp(rEst - 4, 0, rows - 1); r--) for (let par = 1; par >= 0; par--) {
      for (let c = clamp(cEst - 2, 0, cols - 1); c <= clamp(cEst + 2, 0, cols - 1); c++) {
        if ((c & 1) !== par) continue;
        const p = hexCenterWorld(c, r, tAt(c, r).z); if (pointInHex(wx, wy, p.cx, p.cy, RX, RY)) return { col: c, row: r };
      }
    }
    return null;
  }
  function hexPath(tc, cx, cy, rx, ry) {
    tc.beginPath(); tc.moveTo(cx + rx, cy); tc.lineTo(cx + rx * 0.5, cy + ry); tc.lineTo(cx - rx * 0.5, cy + ry);
    tc.lineTo(cx - rx, cy); tc.lineTo(cx - rx * 0.5, cy - ry); tc.lineTo(cx + rx * 0.5, cy - ry); tc.closePath();
  }

  function logWorld(msg) {
    if (!crawl) return;
    if (!Array.isArray(crawl.worldLog)) crawl.worldLog = [];
    crawl.worldLog.push(`[D${crawl.day} ${String(crawl.hour).padStart(2, "0")}:00] ${msg}`);
    if (crawl.worldLog.length > 350) crawl.worldLog.shift();
    if (!simActive) dbgLog("WORLD", msg);
  }
  function pushFeed(txt, col) {
    if (simActive) return;
    const kf = document.getElementById("kill-feed");
    if (kf) {
      const div = document.createElement("div");
      div.className = "kf-line"; div.style.borderLeftColor = col || "#d9ff3b"; div.textContent = txt;
      kf.prepend(div); while (kf.children.length > 2) kf.lastChild.remove();
    }
  }
  function addFloat(col, row, txt, color) {
    if (simActive) return;
    const p = hexCenterWorld(col, row, inB(col, row) ? tAt(col, row).z : 0);
    let fy = p.cy - 20;
    while (floats.some((f) => Math.abs(f.x - p.cx) < 34 && Math.abs(f.y - fy) < 11)) fy -= 11;
    floats.push({ x: p.cx, y: fy, txt, col: color || "#f2ede2", life: 52 });
    markDirty();
  }
  function addRing(col, row, maxRad, color) { if (simActive || gfxTier >= 2) return; const p = hexCenterWorld(col, row, tAt(col, row).z); rings.push({ x: p.cx, y: p.cy, r: 8, maxR: maxRad, col, life: 22 }); markDirty(); }
  function addSparks(wx, wy, color, count) { if (simActive || gfxTier >= 2) return; const cap = gfxTier === 1 ? Math.min(4, count) : count; for (let i = 0; i < cap; i++) { const a = Math.random() * Math.PI * 2, sp = 0.7 + Math.random() * 2.2; particles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.1, life: 14 + ((Math.random() * 10) | 0), col: color }); } markDirty(); }
  function focusTile(col, row) { if (simActive || !tiles.length || !inB(col, row)) return; const t = tAt(col, row); if (!t) return; const p = hexCenterWorld(col, row, t.z); targetCamX = p.cx; targetCamY = p.cy; markDirty(); }

  // Terrain gen + offscreen baked canvas
  const setTile = (c, r, patch) => { if (!inB(c, r)) return; const t = tAt(c, r); Object.assign(t, patch); if (patch.z !== undefined) t.topY = t.wy - t.z * layerH; };
  function stampBuilding(cx, cy, wallTex, floorTex, radX, radY) {
    const ds = (Math.random() * 4) | 0;
    for (let dy = -radY; dy <= radY; dy++) for (let dx = -radX; dx <= radX; dx++) {
      const c = cx + dx, r = cy + dy; if (!inB(c, r)) continue;
      const edge = (dx === -radX || dx === radX || dy === -radY || dy === radY);
      if (edge) {
        const door = (ds === 0 && dy === radY && dx === 0) || (ds === 1 && dy === -radY && dx === 0) || (ds === 2 && dx === -radX && dy === 0) || (ds === 3 && dx === radX && dy === 0);
        if (door) { setTile(c, r, { kind: 13, door: true, doorOpen: false, wall: false, z: 0, base: floorTex, ov: "" }); if (Math.random() < 0.4) tAt(c, r).signIdx = 4; }
        else if (Math.random() < 0.14) setTile(c, r, { kind: 2, wall: false, z: 1, coverHp: 14, base: floorTex, ov: "" });
        else setTile(c, r, { kind: 1, wall: true, z: 2, base: wallTex, ov: "" });
      } else setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex, ov: "" });
    }
    if (Math.random() < 0.85) setTile(cx, cy, { kind: 6, wall: false, z: 0, base: floorTex });
    if (Math.random() < 0.5 && inB(cx + 1, cy)) setTile(cx + 1, cy, { kind: 2, coverHp: 12, wall: false });
  }
  function stampTower(cx, cy, highTex, wallTex) {
    setTile(cx, cy, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
    const nbs = hexNeighbors(cx, cy), ri = (Math.random() * nbs.length) | 0;
    nbs.forEach((n, i) => {
      if (i === ri) setTile(n.col, n.row, { z: 1, kind: 5, wall: false, base: highTex, ov: hexFromCat("dirt_road") });
      else if (i % 2 === 0) setTile(n.col, n.row, { z: 2, kind: 2, coverHp: 16, wall: false, base: highTex, ov: "" });
      else setTile(n.col, n.row, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
    });
    if (Math.random() < 0.7) setTile(cx, cy, { kind: 6 });
    const back = nbs[(ri + 3) % nbs.length]; if (back && tAt(back.col, back.row).kind !== 6) setTile(back.col, back.row, { z: 3, kind: 1, wall: true, base: wallTex });
  }
  function stampBendingWall(sc, sr, len, wallTex, floorTex) {
    let c = sc, r = sr, di = (Math.random() * 6) | 0;
    for (let i = 0; i < len && inB(c, r); i++) {
      if (i > 0 && Math.random() < 0.25) di = (di + (Math.random() < 0.5 ? 1 : 5)) % 6;
      if (i === ((len / 2) | 0)) setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex });
      else if (Math.random() < 0.22) setTile(c, r, { kind: 2, wall: false, z: 0, coverHp: 14, base: floorTex });
      else setTile(c, r, { kind: 1, wall: true, z: 1, base: wallTex, ov: "" });
      const nbs = hexNeighbors(c, r), st = nbs[di % nbs.length]; if (!st) break; c = st.col; r = st.row;
    }
  }
  function getHexPool(cat, maxV) {
    const arr = (HEX_CATS[cat] && HEX_CATS[cat].length) ? HEX_CATS[cat] : [];
    if (!arr.length) return [""];
    const cap = (window.RPT_POTATO_MODE || gfxTier >= 2) ? Math.min(3, maxV || 3) : Math.min(6, maxV || 6);
    if (arr.length <= cap) return arr.slice();
    const out = [];
    for (let i = 0; i < cap; i++) out.push(arr[(i * Math.floor(arr.length / cap)) % arr.length]);
    return out;
  }
  function defaultMatForBiome(bId, z, kind) {
    if (kind === 11) return "ladder";
    if (kind === 4) return "acid";
    if (kind === 7) return "water";
    if (bId === "hospital") return z >= 10 ? "tile_floor" : "concrete";
    if (bId === "cargo") return z >= 1 ? "concrete" : "gravel";
    if (bId === "frozen") return z >= 1 ? "snow" : (Math.random() < 0.35 ? "gravel" : "snow");
    if (bId === "silt") return z >= 1 ? "gravel" : "sand";
    if (bId === "marsh") return Math.random() < 0.42 ? "mud" : "grass";
    return Math.random() < 0.45 ? "gravel" : "concrete";
  }
  function assignTileCost(t) {
    const mp = TILE_PROPS[t.mat] || TILE_PROPS.concrete;
    const v = 0.84 + Math.random() * 0.42; // wide per-tile speed variance!
    const pud = t.puddle ? (0.65 + Math.random() * 0.55) : 0;
    t.moveCost = Number(clamp((mp.cost * v) + pud, 0.65, 3.2).toFixed(2));
  }
  function scatterAcidPools(tAc, tAcEdge, count) {
    for (let i = 0; i < count; i++) {
      const sc = 5 + ((Math.random() * (cols - 10)) | 0);
      const sr = 5 + ((Math.random() * (rows - 10)) | 0);
      const blobs = [{ c: sc, r: sr }];
      const targetSize = 5 + ((Math.random() * 9) | 0);
      for (let step = 0; step < targetSize * 3 && blobs.length < targetSize; step++) {
        const seed = pick(blobs);
        const nb = pick(hexNeighbors(seed.c, seed.r));
        if (!nb || nb.c <= 2 || nb.c >= cols - 3 || nb.r <= 2 || nb.r >= rows - 3) continue;
        if (blobs.some((b) => b.c === nb.col && b.r === nb.row)) continue;
        const nt = tAt(nb.col, nb.row);
        if (nt.wall || nt.z >= 3 || nt.bridge) continue;
        if (Math.random() < 0.72) blobs.push({ c: nb.col, r: nb.row });
      }
      blobs.forEach((b) => {
        setTile(b.c, b.r, { kind: 4, wall: false, base: tAc, mat: "acid", puddle: false, acidEdge: false });
        assignTileCost(tAt(b.c, b.r));
      });
      // Frayed organic olive/swamp rim around irregular acid pools
      blobs.forEach((b) => {
        hexNeighbors(b.c, b.r).forEach((n) => {
          const nt = tAt(n.col, n.row);
          if (nt.kind === 0 && !nt.wall && !nt.bridge && Math.random() < 0.58) {
            nt.acidEdge = true; nt.base = tAcEdge || nt.base; nt.puddle = Math.random() < 0.35; assignTileCost(nt);
          }
        });
      });
    }
  }
  function placeLadder(c, r, z, baseTex) {
    if (!inB(c, r)) return;
    setTile(c, r, { kind: 11, ladder: true, wall: false, z, base: baseTex, mat: "ladder", ov: "", puddle: false });
    assignTileCost(tAt(c, r));
  }
  function setLabel(c, r, txt) {
    if (!inB(c, r)) return;
    const s = String(txt || '').toUpperCase();
    let idx = 4;
    if (s.includes('EXIT') || s.includes('HALL')) idx = 2;
    else if (s.includes('WARD') || s.includes('ROOF')) idx = 3;
    else if (s.includes('SKY') || s.includes('BRIDGE') || s.includes('CRANE')) idx = 5;
    else if (s.includes('STOP') || s.includes('PIT')) idx = 0;
    else if (s.includes('YIELD') || s.includes('GAP') || s.includes('RAFTER')) idx = 1;
    tAt(c, r).signIdx = idx;
  }
  function linkZipline(c0, r0, c1, r1) {
    if (!inB(c0, r0) || !inB(c1, r1)) return;
    tAt(c0, r0).ziplineTo = { col: c1, row: r1 };
    tAt(c1, r1).ziplineTo = { col: c0, row: r0 };
  }
  function paintTreeTrunkCluster(cc, cr, topZ, pBark, pDeck, pSteel) {
    setTile(cc, cr, { kind: 12, treeTrunk: true, wall: false, z: topZ, base: pick(pDeck), mat: "wood_deck", ov: "", puddle: false });
    assignTileCost(tAt(cc, cr));
    // Thick trunk climbable ring (slower, riskier bad ladders!)
    const nbs = hexNeighbors(cc, cr);
    nbs.forEach((n, i) => {
      if (i % 2 === 0) {
        setTile(n.col, n.row, { kind: 12, treeTrunk: true, wall: false, z: Math.max(2, topZ - 2), base: pick(pBark), mat: "tree_trunk", ov: "", puddle: false });
        assignTileCost(tAt(n.col, n.row));
      } else {
        setTile(n.col, n.row, { kind: i === 1 ? 6 : 0, wall: false, z: topZ, base: pick(pDeck), mat: "wood_deck", ov: "", puddle: false });
        assignTileCost(tAt(n.col, n.row));
      }
    });
    if (pSteel && nbs[3]) placeLadder(nbs[3].col, nbs[3].row, Math.max(1, Math.floor(topZ * 0.5)), pick(pSteel));
  }
  function buildHospitalLayout(pTile, pSteel, pConc, pWall, pAc, pSw) {
    // Matches Marshall's hand-drawn TF2 / CoH / Fallout Tactics blueprint:
    // West Wing (taller Z10/Z12) + East Wing (lower Z6/Z8) + ground Connecting Hallway (Z1) +
    // Hallway Roof (Z6) + North & South flanking Skywalks (Z9) + stepped West Rafters + Floor Stencils!
    const w0 = Math.max(4, Math.floor(cols * 0.14));
    const w1 = Math.max(w0 + 5, Math.floor(cols * 0.34));
    const e0 = Math.min(cols - 10, Math.floor(cols * 0.66));
    const e1 = Math.min(cols - 5, Math.floor(cols * 0.86));
    const rTop = Math.max(3, Math.floor(rows * 0.14));
    const rBot = Math.min(rows - 4, Math.floor(rows * 0.86));
    const rMid = Math.floor((rTop + rBot) * 0.5);
    const rSkN = rTop + 2;
    const rSkS = rBot - 2;

    const paintWing = (c0, c1, floorZ, roofZ, wingLbl) => {
      const cHall = Math.floor((c0 + c1) * 0.5);
      for (let r = rTop; r <= rBot; r++) for (let c = c0; c <= c1; c++) {
        const edge = (c === c0 || c === c1 || r === rTop || r === rBot);
        const crossHall = (r === rMid || r === rMid - 1 || c === cHall);
        const door = (r === rTop + 2 || r === rBot - 2 || r === rMid || c === cHall);
        if (edge && !door && Math.random() < 0.55) {
          setTile(c, r, { z: roofZ + 1, kind: 1, wall: true, base: pick(pWall), mat: "concrete" });
        } else if (edge && door && Math.random() < 0.65) {
          setTile(c, r, { z: floorZ, kind: 13, door: true, doorOpen: false, wall: false, base: pick(pTile), mat: "tile_floor" });
        } else if (crossHall) {
          setTile(c, r, { z: floorZ, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
          assignTileCost(tAt(c, r));
        } else {
          // Raised ward corner roofs vs walkable floor rooms
          const isRoofPatch = (r <= rTop + 1 || r >= rBot - 1) && (c !== cHall);
          const zH = isRoofPatch ? roofZ : floorZ;
          const k = (!edge && !isRoofPatch && Math.random() < 0.12) ? 2 : (!edge && Math.random() < 0.06) ? 6 : (!edge && Math.random() < 0.04) ? 3 : 0;
          setTile(c, r, { z: zH, kind: k, wall: false, base: pick(isRoofPatch ? pConc : pTile), mat: isRoofPatch ? "concrete" : "tile_floor", coverHp: k === 2 ? 14 : k === 3 ? 8 : 0 });
          assignTileCost(tAt(c, r));
        }
      }
      setLabel(cHall, rTop + 1, wingLbl + " ROOF");
      setLabel(cHall, rMid, wingLbl + " HALL");
      // Clean ladder shafts connecting exterior Z0 -> wing floorZ -> roofZ
      placeLadder(c0 - 1, rMid, 0, pick(pSteel));
      placeLadder(c0, rMid, floorZ, pick(pSteel));
      placeLadder(c1 + 1, rMid, 0, pick(pSteel));
      placeLadder(c1, rMid, floorZ, pick(pSteel));
      placeLadder(cHall, rTop + 2, floorZ, pick(pSteel));
      placeLadder(cHall, rTop + 1, roofZ, pick(pSteel));
      placeLadder(cHall, rBot - 2, floorZ, pick(pSteel));
      placeLadder(cHall, rBot - 1, roofZ, pick(pSteel));
    };
    // West Wing taller (Z4 floor, Z10 roof), East Wing shorter (Z3 floor, Z8 roof) matching orange sketch!
    paintWing(w0, w1, 4, 10, "W");
    paintWing(e0, e1, 3, 8, "E");

    // Stepped West Rafters (orange sketch!) climbing from courtyard Z0 up to West Wing roof Z10
    for (let i = 0; i < 4; i++) {
      const rc = w0 - 1 - Math.floor(i * 0.5);
      const rr = rBot - 3 + i;
      if (inB(rc, rr)) {
        setTile(rc, rr, { z: Math.max(0, 8 - i * 2), kind: 5, wall: false, bridge: true, base: pick(pSteel), mat: "steel_bridge" });
        assignTileCost(tAt(rc, rr));
      }
    }
    setLabel(Math.max(2, w0 - 2), rBot - 1, "RAFTERS");

    // Central Ground Connecting Hallway (blue LVL 1 sketch!) + overhead Hallway Roof (Z6)
    for (let c = w1 + 1; c < e0; c++) {
      setTile(c, rMid - 1, { z: 1, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
      setTile(c, rMid,     { z: 6, kind: (c === Math.floor((w1 + e0) * 0.5) ? 6 : 0), wall: false, bridge: true, base: pick(pConc), mat: "concrete" });
      setTile(c, rMid + 1, { z: 1, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
      assignTileCost(tAt(c, rMid - 1)); assignTileCost(tAt(c, rMid)); assignTileCost(tAt(c, rMid + 1));
    }
    setLabel(Math.floor((w1 + e0) * 0.5), rMid, "HALL ROOF");
    setLabel(Math.floor((w1 + e0) * 0.5), rMid + 1, "HALLWAY");
    placeLadder(w1 + 1, rMid, 6, pick(pSteel));
    placeLadder(e0 - 1, rMid, 6, pick(pSteel));

    // North & South Flanking Skywalk Bridges (blue LVL 2 sketch!)
    const paintSkywalk = (brRow, zLv, lbl) => {
      for (let c = w1; c <= e0; c++) {
        const cov = (c === w1 + 3 || c === e0 - 3) ? 2 : 0;
        setTile(c, brRow, { z: zLv, kind: cov, wall: false, bridge: true, base: pick(pSteel), mat: "steel_bridge", coverHp: cov ? 14 : 0 });
        assignTileCost(tAt(c, brRow));
      }
      const cm = Math.floor((w1 + e0) * 0.5);
      placeLadder(cm, brRow, zLv, pick(pSteel));
      placeLadder(cm, brRow + (brRow < rMid ? 1 : -1), 0, pick(pSteel));
      setLabel(cm, brRow, lbl);
    };
    paintSkywalk(rSkN, 9, "N SKYWALK");
    paintSkywalk(rSkS, 8, "S SKYWALK");

    scatterAcidPools(pAc, pSw, 2);
  }
  function buildShaftCanyonLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // La Brea Tar Canyon / Anti-Oasis: high Z7 canyon walls dropping into bubbling tar & acid basin!
    const cm = Math.floor(cols * 0.5), rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const dx = (c - cm) / Math.max(1, cols * 0.44);
      const dy = (r - rm) / Math.max(1, rows * 0.40);
      const d = Math.hypot(dx * 0.92, dy) + Math.sin(c * 0.35 + r * 0.22) * 0.14;
      let z = d > 1.05 ? 7 : d > 0.78 ? 5 : d > 0.55 ? 3 : d > 0.32 ? 1 : 0;
      const t = tAt(c, r);
      setTile(c, r, { z, kind: 0, wall: false, base: pick(z >= 5 ? pHi : z <= 1 ? pFB : pFA), mat: z <= 1 ? "mud" : (z >= 5 ? "gravel" : "concrete") });
      assignTileCost(t);
    }
    // Central La Brea Tar Pit / Anti-Oasis pool + drums perched on ledges for double-shove drops!
    for (let r = rm - 2; r <= rm + 2; r++) for (let c = cm - 3; c <= cm + 3; c++) {
      if (inB(c, r) && Math.hypot(c - cm, r - rm) <= 3.1) {
        setTile(c, r, { z: 0, kind: 0, hz: 2, hzTurns: 99, base: pick(pFB), mat: "mud", puddle: true });
        assignTileCost(tAt(c, r));
      }
    }
    setLabel(cm, rm, "TAR PIT");
    // 2 steel catwalk spans crossing the canyon at Z5
    for (let c = Math.max(4, cm - 9); c <= Math.min(cols - 5, cm + 9); c++) {
      setTile(c, rm - 3, { z: 5, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      setTile(c, rm + 3, { z: 5, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      assignTileCost(tAt(c, rm - 3)); assignTileCost(tAt(c, rm + 3));
    }
    placeLadder(cm - 4, rm - 3, 5, pick(pRd)); placeLadder(cm - 4, rm - 2, 1, pick(pRd));
    placeLadder(cm + 4, rm + 3, 5, pick(pRd)); placeLadder(cm + 4, rm + 2, 1, pick(pRd));
    scatterAcidPools(pAc, pSw, 2);
  }
  function buildFrozenOverpassLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Diagonal broken highway overpass (Z7) spanning a snowy valley (Z0-Z2)
    const rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const distRoad = Math.abs(r - (rm + (c - cols * 0.5) * 0.25));
      if (distRoad <= 1.6 && c >= 3 && c <= cols - 4) {
        // Snapped gap in the center!
        const isGap = Math.abs(c - cols * 0.5) <= 2;
        if (!isGap) {
          setTile(c, r, { z: 7, bridge: true, kind: Math.random() < 0.08 ? 2 : 0, wall: false, base: pick(pRd), mat: "concrete", coverHp: 14 });
          assignTileCost(tAt(c, r));
        } else {
          setTile(c, r, { z: 1, kind: 0, wall: false, base: pick(pFA), mat: "snow", puddle: true });
          assignTileCost(tAt(c, r));
        }
      }
    }
    const cm = Math.floor(cols * 0.5);
    placeLadder(cm - 3, rm, 7, pick(pRd)); placeLadder(cm - 2, rm, 1, pick(pRd));
    placeLadder(cm + 3, rm, 7, pick(pRd)); placeLadder(cm + 2, rm, 1, pick(pRd));
    setLabel(cm - 6, rm - 1, "OVERPASS"); setLabel(cm, rm, "SNAP GAP");
  }
  function buildSiltZigguratLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Crumbling desert stepped ziggurat/aqueduct spine (Z0..Z12) surrounded by slow loose sand
    const cm = Math.floor(cols * 0.5), rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const boxD = Math.max(Math.abs(c - cm) / 1.4, Math.abs(r - rm));
      if (boxD <= 2) setTile(c, r, { z: 12, kind: (c === cm && r === rm) ? 6 : 0, wall: false, base: pick(pHi), mat: "concrete" });
      else if (boxD <= 4.5) setTile(c, r, { z: 8, kind: Math.random() < 0.14 ? 2 : 0, wall: false, base: pick(pHi), mat: "gravel", coverHp: 14 });
      else if (boxD <= 7.5) setTile(c, r, { z: 4, kind: 0, wall: false, base: pick(pFA), mat: "gravel" });
      assignTileCost(tAt(c, r));
    }
    [[cm - 5, rm, 8], [cm + 5, rm, 8], [cm, rm - 5, 8], [cm, rm + 5, 8], [cm - 2, rm, 12], [cm + 2, rm, 12]].forEach(([lc, lr, lz]) => placeLadder(lc, lr, lz, pick(pRd)));
    setLabel(cm, rm, "ZIGGURAT");
  }
  function buildCargoStackLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Stacked shipping containers (Z3/Z6/Z9) + steel crane walkways!
    for (let i = 0; i < (sizeIdx === 0 ? 5 : 9); i++) {
      const cx = 6 + ((i * 7) % (cols - 12));
      const cy = 5 + ((i * 5) % (rows - 10));
      const zLv = [3, 6, 9][i % 3];
      for (let dc = 0; dc <= 3; dc++) for (let dr = 0; dr <= 1; dr++) {
        if (!inB(cx + dc, cy + dr)) continue;
        setTile(cx + dc, cy + dr, { z: zLv, kind: 0, wall: false, base: pick(pHi), mat: "steel_bridge" });
        assignTileCost(tAt(cx + dc, cy + dr));
      }
      placeLadder(cx, cy + 1, zLv, pick(pRd));
    }
    const rm = Math.floor(rows * 0.5);
    for (let c = 6; c < cols - 6; c++) {
      setTile(c, rm, { z: 9, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      assignTileCost(tAt(c, rm));
    }
    setLabel(Math.floor(cols * 0.5), rm, "CRANE WALK");
  }
  function buildMarshTreehouseLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Swamp w/ thick climbable tree trunks (kind 12), Treehouse decks (Z6) & Zipline cables!
    const tSpots = [
      [Math.floor(cols * 0.28), Math.floor(rows * 0.30)],
      [Math.floor(cols * 0.72), Math.floor(rows * 0.30)],
      [Math.floor(cols * 0.50), Math.floor(rows * 0.68)],
    ];
    tSpots.forEach(([tc, tr]) => paintTreeTrunkCluster(tc, tr, 6, pWa, pHi, pRd));
    linkZipline(tSpots[0][0], tSpots[0][1], tSpots[1][0], tSpots[1][1]);
    linkZipline(tSpots[1][0], tSpots[1][1], tSpots[2][0], tSpots[2][1]);
    linkZipline(tSpots[2][0], tSpots[2][1], tSpots[0][0], tSpots[0][1]);
    // Rotten wooden stilt walkways (Z2) winding above deep muck
    const rm = Math.floor(rows * 0.5);
    for (let c = 4; c < cols - 4; c++) {
      const rWalk = rm + Math.round(Math.sin(c * 0.28) * 3);
      const rWalk2 = Math.round(rows * 0.32 + Math.cos(c * 0.24) * 2);
      if (inB(c, rWalk2)) { setTile(c, rWalk2, { z: 2, bridge: true, kind: 0, wall: false, base: pick(pHi), mat: "wood_deck", puddle: false }); assignTileCost(tAt(c, rWalk2)); }
      if (inB(c, rWalk)) {
        setTile(c, rWalk, { z: 2, bridge: true, kind: 0, wall: false, base: pick(pHi), mat: "wood_deck", puddle: false });
        assignTileCost(tAt(c, rWalk));
      }
    }
    setLabel(tSpots[0][0], tSpots[0][1], "TREEHOUSE");
    setLabel(tSpots[1][0], tSpots[1][1], "TREEHOUSE");
    setLabel(tSpots[2][0], tSpots[2][1], "ZIPLINE");
    scatterAcidPools(pAc, pSw, 3);
  }
  function buildMap(bId, sIdx) {
    hover = null; curWeather = null;
    const maxSIdx = BOOT ? BOOT.maxMapSizeIdx : (MAP_SIZES.length - 1);
    biomeId = BIOMES[bId] ? bId : "shaft"; sizeIdx = clamp(Number(sIdx) || 0, 0, maxSIdx);
    curWeather = WX ? WX.rollBattleWeather(biomeId, mode === "crawl" ? crawl?.weather?.node : null) : null;
    gameHour = (mode === "crawl" && crawl) ? (crawl.hour || 12) : pick([9, 13, 16, 20, 23, 2, 6]);
    cols = MAP_SIZES[sizeIdx].cols; rows = MAP_SIZES[sizeIdx].rows;
    layerH = (biomeId === "hospital") ? 5 : 8;
    const bio = BIOMES[biomeId];
    const pFA = getHexPool(bio.floorA, 5), pFB = getHexPool(bio.floorB, 5), pHi = getHexPool(bio.high, 4);
    const pWa = getHexPool(bio.wall, 4), pRd = getHexPool(bio.road, 4);
    const tAc = hexRandFromCat(bio.acid) || pFB[0], tWt = hexRandFromCat(bio.water) || tAc, tOv = bio.ov ? hexRandFromCat(bio.ov) : "";
    const tSw = hexRandFromCat("swamp_warm") || hexRandFromCat("cracked") || pFB[0];
    const tFA = pFA[0], tFB = pFB[0], tHi = pHi[0], tWa = pWa[0], tRd = pRd[0];
    const tRing = "", tDirt = hexFromCat("dirt_road");
    if (!simActive) {
      const seenU = new Set();
      pFA.concat(pFB, pHi, pWa, pRd, [tAc, tWt, tSw, tOv, tDirt, hexFromCat("fire")]).forEach((u) => {
        if (u && !seenU.has(u)) { seenU.add(u); getImg(u, true); }
      });
    }
    const sA = Math.random() * 100, sB = Math.random() * 100, sC = Math.random() * 100;
    const nFn = (c, r, sc, sd) => Math.sin(c * sc + sd) * Math.cos(r * sc * 1.1 - sd * 0.7) + 0.5 * Math.sin((c + r) * sc * 0.6 + sd);
    tiles = new Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n1 = nFn(c, r, 0.23, sA), n2 = nFn(c, r, 0.16, sB), n3 = nFn(c, r, 0.58, sC);
      let z = (biomeId === "hospital") ? 0 : (n1 > 0.72 ? 1 : 0);
      let kind = 0;
      // Realistic noise muddying: blend multiple variants within same-colored regions!
      let pool = z === 1 ? pHi : (n1 > 0.18 ? pFA : (n1 < -0.25 ? pFB : (n3 > 0 ? pFA : pFB)));
      if (biomeId !== "hospital" && Math.abs(n1 - 0.18) < 0.18 && n3 > 0.15) pool = pFB;
      let base = pool[Math.abs(Math.floor((n3 + 2) * 11 + c * 3 + r * 5)) % pool.length] || tFA;
      let ov = "";
      if (biomeId !== "hospital" && z === 0 && n2 < -1.16 && c > 4 && c < cols - 5 && r > 4 && r < rows - 5) { kind = 7; base = tWt; }
      else if (z === 0 && tOv && n2 > 0.72 && Math.random() < 0.36) ov = tOv;
      const mat = defaultMatForBiome(biomeId, z, kind);
      const isPuddle = (z === 0 && kind === 0 && ((curWeather && curWeather.isWet) || biomeId === "marsh" || biomeId === "shaft") && n3 < -0.58 && Math.random() < 0.55);
      const mudSpeck = Math.abs(n3 * 0.6 + n1 * 0.4);
      const baseFog = (curWeather?.id === "blizzard" || curWeather?.id === "fog") ? (n2 > 0 ? 4 : 2) : (curWeather?.isWet || curWeather?.isSnow) ? (n2 > 0.2 ? 2 : 0) : 0;
      const _wx = c * COL_STEP, _wy = r * ROW_STEP + ((c & 1) ? Math.round(ROW_STEP * 0.5) : 0);
      const tt = { z, base, ov, kind, mat, puddle: isPuddle, mudSpeck, moveCost: 1, bridge: false, ladder: false, acidEdge: false, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null, wx: _wx, wy: _wy, topY: _wy - z * layerH };
      assignTileCost(tt);
      tiles[r * cols + c] = tt;
    }
    if (biomeId === "hospital") {
      buildHospitalLayout(pHi, pRd, pFA, pWa, tAc, tSw);
    } else {
      scatterAcidPools(tAc, tSw, sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5);
    }
    let rc = 2, rr = (rows / 2) | 0;
    while (rc < cols - 2) { setTile(rc, rr, { kind: 0, wall: false, z: 0, base: tRd, ov: "" }); if (Math.random() < 0.08) tAt(rc, rr).signIdx = Math.random() < 0.5 ? 0 : 1; if (inB(rc, rr + 1)) setTile(rc, rr + 1, { kind: 0, wall: false, z: 0, base: tRd, ov: "" }); if (Math.random() < 0.28) rr = clamp(rr + (Math.random() < 0.5 ? -1 : 1), 4, rows - 5); rc++; }
    if (biomeId !== "hospital" && biomeId !== "shaft") for (let i = 0; i < (sizeIdx === 0 ? 3 : sizeIdx === 1 ? 5 : 8); i++) { const bx = 7 + ((Math.random() * (cols - 14)) | 0), by = 6 + ((Math.random() * (rows - 12)) | 0); if (Math.random() < 0.42) stampTower(bx, by, tHi, tWa); else stampBuilding(bx, by, tWa, tRd, 2 + ((Math.random() * 2) | 0), 2); }
    if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 4 : sizeIdx === 1 ? 7 : 11); i++) stampBendingWall(5 + ((Math.random() * (cols - 10)) | 0), 4 + ((Math.random() * (rows - 8)) | 0), 5 + ((Math.random() * 5) | 0), tWa, tFB);
    for (let i = 0; i < (sizeIdx === 0 ? 12 : sizeIdx === 1 ? 22 : 34); i++) { const pc = 4 + ((Math.random() * (cols - 8)) | 0), pr = 4 + ((Math.random() * (rows - 8)) | 0), t = tAt(pc, pr); if (t.kind !== 0 || t.wall) continue; if (Math.random() < 0.38) { t.kind = 3; t.coverHp = 8; } else { t.kind = 2; t.coverHp = 14; if (biomeId === "marsh") t.ov = tRing; } }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = tAt(c, r); if (t.kind === 0 && !t.wall && hexNeighbors(c, r).some((n) => !tAt(n.col, n.row).wall && tAt(n.col, n.row).z >= t.z + 2)) { t.kind = 5; t.ov = tDirt; } }
    mapProps = P ? P.placePropsOnMap(sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5, cols, rows, tAt, "broken_car_1") : [];
    if (SP) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tt = tAt(c, r); tt.spVar = (Math.random() * 6) | 0;
        if (tt.kind === 11) continue;
        if (tt.kind === 2) { tt.spKey = SP.pickForRole(biomeId, "cover"); tt.coverHp = SP.PROPS[tt.spKey].hp; }
        else if (tt.kind === 3) { tt.spKey = SP.pickForRole(biomeId, "explosive"); tt.coverHp = SP.PROPS[tt.spKey].hp; }
        else if (tt.kind === 6) { tt.spKey = SP.pickForRole(biomeId, "loot"); }
        /* lush grass spread */
        else if (tt.kind === 0 && !tt.wall && Math.random() < (biomeId === "marsh" ? 0.24 : (biomeId === "frozen" ? 0.03 : 0.11))) {
          const inCorner = (c < 7 || c > cols - 8) && (r < 7 || r > rows - 8);
          if (!inCorner) { if (Math.random() < 0.16) { tt.kind = 10; tt.spKey = SP.pickForRole(biomeId, "tree"); tt.coverHp = SP.PROPS[tt.spKey].hp; } else { tt.spKey = SP.pickForRole(biomeId, "foliage"); } }
        }
      }
    }
    if (SP && IS_LOW_SPEC && !simActive) { SP.loadAll(() => markDirty(), true); }
    rebuildStaticProps();
    recalcLightingAndFog(false);
    invalidateReach();
    if (!simActive) { if (wcCv) { wcCv.width = 1; wcCv.height = 1; } terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2); terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2); if (!BOOT || BOOT.allowDecalCanvas) { decalCv.width = terrainCv.width; decalCv.height = terrainCv.height; decalCtx.clearRect(0, 0, decalCv.width, decalCv.height); } else { decalCv.width = 1; decalCv.height = 1; } bakeAllTerrain(); markDirty(); }
  }
  function drawTileTo(tc, c, r, bio) {
    const t = tAt(c, r), ox = terrainPadX + c * COL_STEP, baseY = terrainPadY + r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0), oy = baseY - t.z * LAYER_H;
    const dp = t.bridge ? 9 : ((t.z + 1) * layerH + (t.wall ? 5 : 0)), sides = t.z >= 2 ? bio.sideHi : bio.sideLo;
    tc.strokeStyle = "#080807"; tc.lineWidth = 1;
    const face = (col, x0, y0, x1, y1) => { tc.fillStyle = col; tc.beginPath(); tc.moveTo(x0, y0); tc.lineTo(x1, y1); tc.lineTo(x1, y1 + dp); tc.lineTo(x0, y0 + dp); tc.closePath(); tc.fill(); tc.stroke(); };
    face(sides[0], ox - RX, oy, ox - RX * 0.5, oy + RY); face(sides[1], ox - RX * 0.5, oy + RY, ox + RX * 0.5, oy + RY); face(sides[2], ox + RX * 0.5, oy + RY, ox + RX, oy);
    const st = getStamp(t.base);
    tc.imageSmoothingEnabled = false;
    if (st) tc.drawImage(st, Math.round(ox - RX), Math.round(oy - RY));
    else { hexPath(tc, ox, oy, RX, RY); tc.fillStyle = t.wall ? "#6d3b2e" : t.kind === 4 ? "#2f6b29" : t.kind === 7 ? "#204e6e" : t.z >= 1 ? "#636259" : "#444135"; tc.fill(); tc.strokeStyle = "#080807"; tc.lineWidth = 1.2; tc.stroke(); }
    if (t.ov) { const os = getStamp(t.ov); if (os) tc.drawImage(os, ox - RX, oy - RY); }
    if (t.wall) { hexPath(tc, ox, oy, RX - 1.5, RY - 1); tc.fillStyle = "rgba(8,8,7,0.38)"; tc.fill(); tc.strokeStyle = "#080807"; tc.lineWidth = 1.8; tc.stroke(); const rb = REBAR_IMGS[(c + r) % REBAR_IMGS.length]; if (rb.complete && rb.naturalWidth > 0) tc.drawImage(rb, ox - 20, oy - 22, 40, 26); }
    if (t.kind === 8 && t.scorch) { const rb = REBAR_IMGS[(c * 3 + r) % REBAR_IMGS.length]; if (rb.complete && rb.naturalWidth > 0) tc.drawImage(rb, ox - 18, oy - 16, 36, 22); }
    if (t.acidEdge && t.kind !== 4) { hexPath(tc, ox, oy, RX - 1.5, RY - 1.5); tc.fillStyle = "rgba(74,108,42,0.34)"; tc.fill(); }
    if (t.mudSpeck && t.mudSpeck > 0.35 && t.kind === 0 && !t.bridge) {
      hexPath(tc, ox, oy, RX - 1.5, RY - 1.5);
      tc.fillStyle = (c + r) % 2 === 0 ? "rgba(32,26,18,0.18)" : "rgba(18,16,14,0.14)";
      tc.fill();
      tc.fillStyle = "rgba(12,10,8,0.32)";
      tc.fillRect(ox + ((c * 7) % 14) - 7, oy + ((r * 5) % 8) - 4, 2, 2);
      tc.fillRect(ox - ((r * 9) % 12) + 3, oy + ((c * 3) % 8) - 3, 2, 1);
    }
    if (t.puddle && t.kind === 0 && !t.bridge) {
      tc.fillStyle = "rgba(22,48,64,0.36)"; tc.beginPath(); tc.ellipse(ox, oy + 2, 10, 5, 0.1, 0, Math.PI * 2); tc.fill();
      tc.strokeStyle = "rgba(155,215,235,0.28)"; tc.lineWidth = 0.8; tc.stroke();
    }
    if (t.bridge) {
      tc.strokeStyle = "rgba(12,16,18,0.55)"; tc.lineWidth = 1.1;
      tc.beginPath(); tc.moveTo(ox - 14, oy - 3); tc.lineTo(ox + 14, oy - 3); tc.moveTo(ox - 16, oy + 3); tc.lineTo(ox + 16, oy + 3); tc.stroke();
      // Skywalk drop support struts underneath deck edge
      tc.strokeStyle = "#181c1e"; tc.lineWidth = 2;
      tc.beginPath(); tc.moveTo(ox - 12, oy + 12); tc.lineTo(ox - 12, oy + 26); tc.moveTo(ox + 12, oy + 12); tc.lineTo(ox + 12, oy + 26); tc.stroke();
    }
    if (t.z > viewZCap) tc.globalAlpha = 0.14;
    if (t.kind === 12 || t.treeTrunk) {
      tc.fillStyle = "#3f2c1a"; tc.fillRect(ox - 10, oy - 8, 20, dp + 6);
      tc.strokeStyle = "#1c130a"; tc.lineWidth = 1.6;
      tc.beginPath(); tc.moveTo(ox - 6, oy - 8); tc.lineTo(ox - 5, oy + dp); tc.moveTo(ox + 3, oy - 8); tc.lineTo(ox + 4, oy + dp); tc.stroke();
    }
    if (t.ziplineTo) {
      tc.strokeStyle = "#d9ff3b"; tc.lineWidth = 2;
      tc.strokeRect(ox - 5, oy - 14, 10, 10);
      tc.fillStyle = "#080807"; tc.font = "bold 7px monospace"; tc.textAlign = "center"; tc.fillText("ZIP", ox, oy - 7); tc.textAlign = "left";
    }
    if (typeof t.signIdx === "number" && SIGN_IMGS[t.signIdx]) {
      const _sg = SIGN_IMGS[t.signIdx];
      if (_sg.complete && _sg.naturalWidth > 0) tc.drawImage(_sg, Math.round(ox - 19), Math.round(oy - 22), 38, 24);
    }
    if (t.kind === 13 || t.door) {
      if (!t.doorOpen) {
        tc.fillStyle = "#5b3b24"; tc.fillRect(ox - 12, oy - 16, 24, 22);
        tc.strokeStyle = "#080807"; tc.lineWidth = 1.6; tc.strokeRect(ox - 12, oy - 16, 24, 22);
        tc.fillStyle = "#d82d22"; tc.fillRect(ox - 8, oy - 7, 16, 3);
      } else {
        tc.fillStyle = "#3a2515"; tc.fillRect(ox - 14, oy - 15, 5, 19);
        tc.strokeStyle = "#080807"; tc.lineWidth = 1.2; tc.strokeRect(ox - 14, oy - 15, 5, 19);
      }
    }
    if (t.kind === 11 || t.ladder) {
      tc.fillStyle = "#080807"; tc.fillRect(ox - 7, oy - 12, 14, 22);
      tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 6, oy - 11, 2, 20); tc.fillRect(ox + 4, oy - 11, 2, 20);
      for (let ryL = -9; ryL <= 7; ryL += 4) tc.fillRect(ox - 5, oy + ryL, 10, 2);
    }
    if (t.scorch) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(8,8,7,0.4)"; tc.fill(); }
    if (t.hz === 1) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(217,255,59,0.28)"; tc.fill(); const fi = getStamp(hexFromCat("fire")); if (fi) tc.drawImage(fi, ox - 14, oy - 14, 28, 22); }
    else if (t.hz === 2) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(140,68,204,0.4)"; tc.fill(); }
    else if (t.hz === 3) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(82,255,150,0.26)"; tc.fill(); tc.strokeStyle = "#2b8a4e"; tc.lineWidth = 1.8; tc.beginPath(); tc.moveTo(ox - 12, oy + 4); tc.quadraticCurveTo(ox - 2, oy - 7, ox + 12, oy + 3); tc.moveTo(ox - 9, oy - 4); tc.quadraticCurveTo(ox + 2, oy + 8, ox + 10, oy - 4); tc.stroke(); }
    if (t.kind === 4) { hexPath(tc, ox, oy, RX - 3, RY - 2); tc.fillStyle = "rgba(82,255,150,0.25)"; tc.fill(); }
    if (!SP || !t.spKey) {
      if (t.kind === 2) { tc.fillStyle = "#8a683a"; tc.fillRect(ox - 8, oy - 9, 16, 12); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 8, oy - 9, 16, 12); }
      else if (t.kind === 3) { tc.fillStyle = "#d82d22"; tc.fillRect(ox - 6, oy - 11, 12, 14); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 6, oy - 11, 12, 14); tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 4, oy - 7, 8, 3); }
      else if (t.kind === 6) { tc.fillStyle = "#c5b66e"; tc.fillRect(ox - 7, oy - 7, 14, 10); tc.strokeStyle = "#080807"; tc.lineWidth = 1.4; tc.strokeRect(ox - 7, oy - 7, 14, 10); }
    }
    if (t.kind === 5) { tc.fillStyle = "rgba(242,237,226,0.75)"; tc.font = "bold 8px monospace"; tc.textAlign = "center"; tc.fillText("^", ox, oy + 3); tc.textAlign = "left"; }
    tc.globalAlpha = 1;
  }
  function bakeAllTerrain() {
    if (simActive) return;
    const bio = BIOMES[biomeId] || BIOMES.shaft;
    terrainCtx.imageSmoothingEnabled = false;
    decalCtx.imageSmoothingEnabled = false;
    terrainCtx.clearRect(0, 0, terrainCv.width, terrainCv.height);
    for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) {
      drawTileTo(terrainCtx, c, r, bio);
      if (FX && tAt(c, r).kind === 0) { const hp = hexCenterWorld(c, r, tAt(c, r).z); FX.stampBiomeExtras(terrainCtx, terrainPadX, terrainPadY, hp.cx, hp.cy, biomeId); }
    }
    if (WX && curWeather) WX.applyWeatherTerrainPass(terrainCtx, terrainPadX, terrainPadY, cols, rows, hexCenterWorld, tAt, hexPath, RX, RY, curWeather, biomeId);
    markDirty();
  }
  function rebuildStaticProps() {
    staticPropList = [];
    animTiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r), p = hexCenterWorld(c, r, tt.z);
      if (SP && tt.spKey) {
        staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === "grasses") ? p.cy - 20 : p.cy - 1 });
      }
      if (tt.hz === 1 || tt.hz === 2 || tt.kind === 4 || tt.spKey === "coil" || (tt.kind === 8 && tt.scorch)) {
        animTiles.push({ col: c, row: r, tt, p, seed: (c * 7 + r * 13) & 31 });
      }
    }
  }
  function rebakePatch(cc, cr) {
    if (simActive) return;
    const bio = BIOMES[biomeId] || BIOMES.shaft, p = hexCenterWorld(cc, cr, 0);
    const rx0 = terrainPadX + p.cx - COL_STEP * 2.5, ry0 = terrainPadY + p.baseCy - ROW_STEP * 3.5, rw = COL_STEP * 5, rh = ROW_STEP * 6;
    terrainCtx.save(); terrainCtx.beginPath(); terrainCtx.rect(rx0, ry0, rw, rh); terrainCtx.clip(); terrainCtx.clearRect(rx0, ry0, rw, rh);
    for (let r = clamp(cr - 3, 0, rows - 1); r <= clamp(cr + 4, 0, rows - 1); r++) for (let par = 0; par <= 1; par++) for (let c = clamp(cc - 3, 0, cols - 1); c <= clamp(cc + 3, 0, cols - 1); c++) if ((c & 1) === par) drawTileTo(terrainCtx, c, r, bio);
    rebuildStaticProps(); terrainCtx.restore(); markDirty();
  }

  // Roster builder
    const DMG_TYPES = ["Physical", "Bullet", "Fire", "Burn", "Acid", "Chemical", "Electric", "Cold"];
  function initSpeciesResists(meta) {
    const r = { Physical: 0, Bullet: 0, Fire: 0, Burn: 0, Acid: 0, Chemical: 0, Electric: 0, Cold: 0 };
    const sp = String(meta?.species || "").toLowerCase();
    if (sp.includes("jolt bat")) r.Electric = 0.50;
    else if (sp.includes("frost")) r.Cold = 0.55;
    else if (sp.includes("undead")) { r.Acid = 0.30; r.Chemical = 0.30; r.Cold = 0.25; }
    else if (sp.includes("filter") || sp.includes("gas_mask")) { r.Acid = 0.30; r.Chemical = 0.35; r.Cold = 0.15; }
    else if (sp.includes("bearkin") || sp.includes("walrus")) r.Cold = 0.25;
    return r;
  }
  function rollThermalPref(facId, meta, wep, nade) {
    const f = N && N.normalizeFacId ? N.normalizeFacId(facId) : String(facId || "").toLowerCase();
    const sp = String(meta?.species || "").toLowerCase();
    let base = Math.round((Math.random() - 0.5) * 140);
    if (f === "frozen" || /(frost|walrus|seal|blubber|nord)/.test(sp)) base -= 45;
    if (f === "modredites" || /(saurian|nomad)/.test(sp)) base += 35;
    if (nade?.color === "yellow" || /chemthrower/i.test(wep?.id || "")) base += 28;
    return clamp(base, -100, 100);
  }
  function buildMemberProfile(facId, sp, level, budget, usedNames) {
    const meta = N.resolveSpriteMeta(sp), lv = level || 1, pers = N.rollPersonality(meta.isFeral, facId);
    if (meta.isFeral) {
      const spc = meta.spec;
      return {
        name: N.generateCharacterName(meta, {}, usedNames), species: spc.species, isFeral: true, personality: pers, sprite: sp.img || "",
        level: lv, xp: 0, str: 6 + (lv - 1), dex: 7 + (lv - 1), con: 5 + (lv - 1),
        hp: 36 + (lv - 1) * 7, maxHp: 36 + (lv - 1) * 7, skill: 4 + Math.floor((lv - 1) / 2), baseMove: spc.move + Math.floor((lv - 1) / 2),
        resists: initSpeciesResists(meta), vocal: spc.vocal, barkPower: 2 + Math.floor((lv - 1) / 3),
        naturalAtk: { id: "nat_" + spc.species, display_name: spc.atk, role: "melee", range: 1, opt_range: 1, damage: spc.dmg + (lv - 1) * 2, knockback: 1, value: 0, icon: spc.icon },
        lootDrop: { id: "res_" + spc.loot.toLowerCase().replace(/\s+/g, "_"), display_name: spc.loot, role: "resource", value: spc.lootVal, description: "Raw beast salvage.", icon: spc.icon },
        weapon: null, melee: null, nade: null, items: [null, null, null], kills: 0,
      };
    }
    const maxB = budget || (100 + (lv - 1) * 30);
    const w = pickFactionWeapon(facId, ["sniper", "gun"], Math.max(55, Math.round(maxB * 0.65)));
    const m = pickFactionWeapon(facId, ["melee"], Math.max(25, Math.round(maxB * 0.35)));
    const n = cloneObj(pick(COLOR_NADES));
    const itSlots = [null, null, null];
    const rIt = Math.random();
    const nItems = lv >= 3 ? (rIt < 0.25 ? 2 : 3) : (rIt < 0.14 ? 0 : rIt < 0.50 ? 1 : rIt < 0.84 ? 2 : 3);
    for (let k = 0; k < nItems; k++) itSlots[k] = pickBudgetItem(k % 2 === 0 ? ["heal", "vice"] : ["vice", "heal"], 65);
    const dmgCap = Math.min(6, Math.floor((lv - 1) / 2) * 2);
    return {
      name: N.generateCharacterName(meta, { weapon: w, melee: m, nade: n }, usedNames), species: meta.species, isFeral: false, personality: pers, sprite: sp.img || "",
      thermalPref: rollThermalPref(facId, meta, w, n), gender: meta.gender || "Neutral", sexuality: pick(["straight", "straight", "bi", "gay"]), resists: initSpeciesResists(meta), level: Math.min(12, lv), xp: 0, str: 5 + Math.floor(lv / 3), dex: 5 + Math.floor(lv / 3), con: 5 + Math.floor(lv / 3),
      hp: 28 + (lv - 1) * 5, maxHp: 28 + (lv - 1) * 5, skill: 4 + Math.min(8, lv - 1), baseMove: 8 + Math.floor((lv - 1) / 3), dmgBonus: dmgCap,
      weapon: w, melee: m, nade: n, items: itSlots, revivesUsed: 0, kills: 0,
    };
  }
  function findSpawnHex(bc, br, used) {
    for (let rad = 0; rad <= 12; rad++) for (let r = br - rad; r <= br + rad; r++) for (let c = bc - rad; c <= bc + rad; c++) {
      if (!inB(c, r) || used.has(`${c},${r}`)) continue; const t = tAt(c, r);
      if (isBlockedTile(t) || t.kind === 4 || t.kind === 7) continue;
      if (biomeId === "hospital" && t.z > 6 && !t.ladder) continue;
      used.add(`${c},${r}`); return { col: c, row: r };
    }
    return { col: clamp(bc, 1, cols - 2), row: clamp(br, 1, rows - 2) };
  }
  function applyChiBalance(u, cnt) {
    if (cnt === 1) { u.maxHp = Math.round(u.maxHp * 1.75); u.hp = u.maxHp; u.skill += 2; u.ac += 1; u.baseMove += 2; u.moveRange = u.baseMove; if (u.isFeral) u.naturalAtk.damage += 4; else { if (u.weapon) u.weapon.damage += 3; if (u.nadeUses === 1) u.nadeUses = 2; } u.isBoss = true; }
    else if (cnt === 2) { u.maxHp = Math.round(u.maxHp * 1.4); u.hp = u.maxHp; u.skill += 1; if (u.isFeral) u.naturalAtk.damage += 2; else if (u.weapon) u.weapon.damage += 1; }
    else if (cnt >= 5) { u.maxHp = Math.max(12, Math.round(u.maxHp * 0.72)); u.hp = u.maxHp; u.skill -= 1; }
  }
  function spawnSquad(side, facObj, customList, countOverride, avgLevel, avgBudget) {
    const pool = N.cleanRosterPool(ROSTER, facObj.id);
    const corners = [[4, 4], [cols - 5, rows - 5], [cols - 5, 4], [4, rows - 5]];
    const [bc, br] = corners[side % 4], usedC = new Set(), usedS = new Set(), usedN = new Set();
    const count = customList ? customList.length : (countOverride || 3);
    return Array.from({ length: count }, (_, i) => {
      const spot = findSpawnHex(bc, br, usedC);
      let prof = customList ? customList[i] : null;
      if (!prof) { let sp = N.pickFactionSprite ? N.pickFactionSprite(ROSTER, facObj.id, { isLeader: i === 0, usedSet: usedS }) : pick(pool); usedS.add(sp.img || sp.file); prof = buildMemberProfile(facObj.id, sp, avgLevel || 1, avgBudget || 100, usedN); }
      getImg(prof.sprite, false); const _fIc = facObj.icon || getFacIcon(facObj.id); if (_fIc) getImg(_fIc, false);
      const p = hexCenterWorld(spot.col, spot.row, tAt(spot.col, spot.row).z);
      const itemSlots = (prof.items || [null, null, null]).slice(0, 3).map((it) => it ? cloneObj(it) : null);
      while (itemSlots.length < 3) itemSlots.push(null);
      const u = {
        id: `${side}-${i}`, side, facId: facObj.id, facIcon: facObj.icon || getFacIcon(facObj.id), facName: facObj.name, colHex: facObj.col,
        name: prof.name, species: prof.species || "Survivor", isFeral: !!prof.isFeral, personality: prof.personality || "bold",
        vocal: prof.vocal || "BARK", barkPower: prof.barkPower || 2, barkUsed: false,
        naturalAtk: prof.naturalAtk ? cloneObj(prof.naturalAtk) : null, lootDrop: prof.lootDrop ? cloneObj(prof.lootDrop) : null,
        sprite: prof.sprite || "", col: spot.col, row: spot.row, drawX: p.cx, drawY: p.cy,
        level: prof.level || 1, xp: prof.xp || 0, str: prof.str || 5, dex: prof.dex || 5, con: prof.con || 5,
        hp: clamp(prof.hp || prof.maxHp || 28, 1, prof.maxHp || 28), maxHp: prof.maxHp || 28,
        downed: 0, looted: false, resists: prof.resists ? cloneObj(prof.resists) : { Physical: 0, Bullet: 0, Fire: 0, Burn: 0, Acid: 0, Chemical: 0, Electric: 0, Cold: 0 }, ac: prof.ac || (prof.isFeral ? 13 : 11), dmgBonus: prof.dmgBonus || 0, skill: prof.skill || 4,
        baseMove: prof.baseMove || 8, moveRange: prof.baseMove || 8, movedThisTurn: false, canMoveOrNade: true, canAttack: true, canItem: true, pose: "standing", poseHeight: prof.isFeral ? 3 : 6, hasOverwatch: !!prof.hasOverwatch || (!prof.isFeral && (prof.level || 1) >= 4 && Math.random() < 0.45), overwatch: false,
        weapon: prof.isFeral ? null : cloneObj(prof.weapon), melee: prof.isFeral ? null : cloneObj(prof.melee), nade: prof.isFeral ? null : cloneObj(prof.nade),
        items: itemSlots, itemUses: itemSlots.map((it) => (it ? 1 : 0)), ammo: prof.maxAmmo || 6, maxAmmo: prof.maxAmmo || 6, nadeUses: (!prof.isFeral && prof.nade) ? 1 : 0,
        aimBuff: 0, aimDebuff: 0, acBuff: 0, acDebuff: 0, poison: 0, scared: 0, scaredStacks: 0, jamTurns: 0, legCrippled: 0, armCrippled: 0, kills: prof.kills || 0, revivesUsed: prof.revivesUsed || 0, owCooldown: 0, nadeCooldown: 0, campTurns: 0, dealtDmgThisTurn: false, sexuality: prof.sexuality || pick(["straight", "straight", "bi", "gay"]), gender: prof.gender || "Neutral", crushId: prof.crushId || null, crushName: prof.crushName || "", adrenalMode: "", adrenalTurns: 0, thermalPref: typeof prof.thermalPref === "number" ? prof.thermalPref : rollThermalPref(facObj.id, { species: prof.species }, prof.weapon, prof.nade), momentumBonus: 0, chargeBonus: 0, movedLastTurn: false, partyIdx: customList ? i : -1,
        _simDmg: 0, _simDowns: 0, _simBarks: 0, _simDashes: 0, _simRevives: 0, _simLoots: 0,
      };
      if (!customList) {
        applyChiBalance(u, count);
        if (mode === "crawl" && crawl && !activeGauntlet && side > 0) {
          const dm = crawl.day <= 3 ? 0.76 : 0.88;
          u.maxHp = Math.max(12, Math.round(u.maxHp * dm)); u.hp = u.maxHp;
        }
      }
      return u;
    });
  }

  function isSexualityMatch(a, b) {
    if (!a || !b || a.id === b.id || a.isFeral || b.isFeral) return false;
    const ga = a.gender || "Neutral", gb = b.gender || "Neutral";
    if (ga === "Neutral" || gb === "Neutral") return Math.random() < 0.55;
    if (a.sexuality === "bi") return true;
    if (a.sexuality === "gay") return ga === gb;
    return ga !== gb;
  }
  function isPhilosophyMatch(a, b) {
    if (!a || !b) return false;
    if (a.personality === b.personality) return true;
    const pairs = [["mercy", "pack"], ["bold", "brawler"], ["greedy", "scavenger"], ["sniper", "cautious"], ["zealot", "bold"]];
    return pairs.some(([x, y]) => (a.personality === x && b.personality === y) || (a.personality === y && b.personality === x));
  }
  const WEAPON_FLAWS = [
    { id: "aim", label: "-2 Aim",       aimPen: 2 },
    { id: "dmg", label: "-2 Dmg",       dmgPen: 2 },
    { id: "mag", label: "-2 Mag",       magPen: 2 },
    { id: "jam", label: "+12% Jam",     jamAdd: 0.12 },
    { id: "ff",  label: "+10% Scatter", ffAdd: 0.10 },
  ];
  function assignWeaponFlaw(w, forceClean) {
    if (!w || w.flaw || forceClean) return w;
    if (Math.random() < 0.78) {
      w.flaw = cloneObj(pick(WEAPON_FLAWS));
      if (w.flaw.dmgPen) w.damage = Math.max(4, (w.damage || 10) - w.flaw.dmgPen);
    }
    return w;
  }
  const FACTION_LOADOUT_PREFS = {
    modredites: { guns: ["mg_15", "boomstick", "pump_shotgun", "vaster_auto_pistol"], melees: ["machete", "warhammer", "rusted_sword", "claw_hammer"] },
    scavs:      { guns: ["radiosmg", "pipe_pistol_loaded", "pump_shotgun", "vaster_police_pistol"], melees: ["shuriken", "lead_pipe", "utility_knife", "shovel"] },
    vaster:     { guns: ["vaster_swat_breaching_hook", "vaster_carbine_model_30", "vaster_police_pistol", "eel54_dmr"], melees: ["flamberge", "steel_bastard_sword", "knife"] },
    firstman:   { guns: ["webley_revolver", "pump_shotgun", "g_rifle", "vaster_carbine_model_30"], melees: ["fine_steel_axe", "shovel", "lead_pipe"] },
    lurkers:    { guns: ["vaster_chemthrower", "pipe_pistol_loaded", "radiosmg", "webley_revolver"], melees: ["rusted_sword", "cyberskull", "knife", "machete"] },
    frozen:     { guns: ["nomad_horn_bow", "wooden_bow", "boomstick", "vaster_carbine_model_30"], melees: ["throwing_axe", "bronze_spear", "iron_akinakes", "knife"] },
  };
  function pickFactionWeapon(facId, roles, maxV) {
    const prefs = FACTION_LOADOUT_PREFS[N && N.normalizeFacId ? N.normalizeFacId(facId) : facId];
    if (prefs) {
      const ids = roles.includes("melee") ? prefs.melees : prefs.guns;
      const match = ITEMS.filter((x) => ids.includes(x.id) && itemVal(x) <= Math.max(maxV, 160));
      if (match.length && Math.random() < 0.72) return assignWeaponFlaw(cloneObj(pick(match)));
    }
    return assignWeaponFlaw(pickBudgetItem(roles, maxV));
  }
  function getWeaponClassRange(w) {
    if (!w) return 1;
    const id = String(w.id || "").toLowerCase(), nm = String(w.display_name || "").toLowerCase();
    if (/breaching_hook|climbing_leash/.test(id) || /breaching hook|climbing leash/.test(nm)) return 9;
    if (/shotgun|boomstick/.test(id + nm)) return /pump|boomstick/.test(id + nm) ? 6 : 7;
    if (/broken_bow|driftwood_bow/.test(id)) return 7;
    if (/wooden_bow/.test(id)) return 9;
    if (/nomad_horn_bow/.test(id)) return 11;
    if (/pistol|revolver/.test(id + nm)) return 8;
    if (/radiosmg|mg_15|smg/.test(id + nm)) return 11;
    if (/chemthrower/.test(id + nm)) return 6;
    if (/eel54|g_rifle|carbine/.test(id + nm)) return /eel54|g_rifle/.test(id + nm) ? 17 : 14;
    if (w.role === "melee") return Math.min(4, w.range || 1);
    return clamp(w.range || 10, 6, 16);
  }
  function getMoraleBonus(u, pct) {
    let sc = 0;
    if (u.adrenalMode === "fight") sc += 2;
    if (getCrushDist(u) <= 2) sc += 2;
    if (units.some((a) => a !== u && a.side === u.side && a.hp > 0 && hexDist(u.col, u.row, a.col, a.row) <= 5)) sc += 1;
    if ((pct || 50) >= 70) sc += 1;
    if (["bold", "brawler", "zealot"].includes(u.personality)) sc += 1;
    sc -= (u.scaredStacks || 0) * 2;
    if (u.hp / Math.max(1, u.maxHp) < 0.40) sc -= 2;
    if (sc >= 4) return { dmg: 1 + ((Math.random() * 6) | 0), tag: "GREAT" };
    if (sc >= 1) return { dmg: 1 + ((Math.random() * 4) | 0), tag: "GOOD" };
    return { dmg: ((1 + ((Math.random() * 4) | 0)) - 2), tag: "SHAKEN" };
  }
  function rollBodyPart(called, shooter, tgt, odds) {
    const useCalled = called && called !== "auto";
    if (useCalled) {
      const callDc = 12 + Math.floor((odds?.dist || 4) / 2) + Math.max(0, (tgt.ac || 11) - 10);
      const dexRoll = d20() + (shooter.dex || 5);
      if (dexRoll >= callDc) return called;
      return Math.random() < 0.45 ? "chest" : "miss";
    }
    const r = 1 + ((Math.random() * 10) | 0);
    if (r <= 6) return "chest";
    if (r === 7) return "head";
    if (r === 8) return "hand";
    if (r === 9) return "legs";
    return "arm";
  }
  function applyBodyPartEffect(part, tgt, shooter, baseDmg) {
    let finalDmg = baseDmg;
    if (part === "head") {
      finalDmg = Math.round(baseDmg * 1.65);
      simRecStat("headshots", 1);
      addFloat(tgt.col, tgt.row, "HEADSHOT!", "#d82d22");
      applyScaredSave(tgt, "con", 14, "headshot");
    } else if (part === "hand") {
      simRecStat("cripples", 1);
      if (!tgt.isFeral && tgt.weapon) {
        const wLoss = 1 + ((Math.random() * 8) | 0);
        tgt.weapon.damage = Math.max(0, (tgt.weapon.damage || 8) - wLoss);
        if (tgt.weapon.damage <= 2) {
          addFloat(tgt.col, tgt.row, `${tgt.weapon.display_name} BROKE!`, "#ff9b3b");
          pushFeed(`${shooter.name} shot ${tgt.name}'s hand - ${tgt.weapon.display_name} shattered!`, "#ff9b3b");
          tgt.weapon = null;
        } else {
          addFloat(tgt.col, tgt.row, `HAND! -${wLoss} WEP`, "#ff9b3b");
        }
      } else { addFloat(tgt.col, tgt.row, "HAND HIT!", "#ff9b3b"); }
    } else if (part === "legs") {
      simRecStat("cripples", 1);
      tgt.legCrippled = 2;
      tgt.moveRange = Math.max(2, Math.floor(tgt.moveRange * 0.5));
      addFloat(tgt.col, tgt.row, "LEG CRIPPLED!", "#ff9b3b");
    } else if (part === "arm") {
      simRecStat("cripples", 1);
      tgt.armCrippled = 2;
      tgt.aimDebuff = Math.min(5, (tgt.aimDebuff || 0) + 2);
      addFloat(tgt.col, tgt.row, "ARM! NO NADE", "#ff9b3b");
    }
    return finalDmg;
  }
  function assignSquadCrushes(list) {
    const bySide = {};
    list.forEach((u) => { (bySide[u.side] = bySide[u.side] || []).push(u); });
    Object.values(bySide).forEach((sq) => {
      const isLust = (sq[0]?.side === 0 && crawl?.goal?.id === "lustful");
      sq.forEach((u) => {
        if (u.isFeral || u.crushId) return;
        const cands = sq.filter((o) => o !== u && !o.isFeral && (isPhilosophyMatch(u, o) || (isLust && isSexualityMatch(u, o))));
        if (!cands.length) return;
        const best = cands.find((o) => isPhilosophyMatch(u, o) && isSexualityMatch(u, o)) || pick(cands);
        const chance = isLust ? 0.85 : (isSexualityMatch(u, best) && isPhilosophyMatch(u, best)) ? 0.72 : 0.45;
        if (best && Math.random() < chance) {
          u.crushId = best.id; u.crushName = best.name;
        }
      });
    });
  }
  function getCrushDist(u) {
    if (!u || !u.crushId) return 99;
    const cr = units.find((x) => x.id === u.crushId && x.hp > 0);
    return cr ? hexDist(u.col, u.row, cr.col, cr.row) : 99;
  }
  function triggerAdrenal(u, modeHint, reason) {
    if (!u || u.hp <= 0) return;
    const isFight = modeHint === "fight" || (modeHint !== "flight" && (["bold", "brawler", "zealot"].includes(u.personality) || u.isFeral || (u.hp / Math.max(1, u.maxHp)) >= 0.45));
    u.adrenalMode = isFight ? "fight" : "flight";
    u.adrenalTurns = 2;
    u.moveRange = Math.min(14, (u.moveRange || u.baseMove) + 2);
    if (isFight) u.aimBuff = Math.min(5, (u.aimBuff || 0) + 2);
    else u.acBuff = Math.min(5, (u.acBuff || 0) + 2);
    simRecStat("adrenal", 1);
    addFloat(u.col, u.row, isFight ? "ADRENAL FIGHT!" : "ADRENAL RUN!", isFight ? "#ff5c1a" : "#21cbc2");
    if (CH && !simActive) CH.maybeSpeak(u, isFight ? "adrenal_fight" : "adrenal_flight", { allyName: reason }, turn, pushFeed, addFloat);
  }
  function emitCombatSound(sc, sr, rad, actorSide) {
    lastSoundPos = { col: sc, row: sr };
    units.forEach((u) => {
      if (u.hp <= 0 || u.adrenalTurns > 0) return;
      if (hexDist(u.col, u.row, sc, sr) <= rad && Math.random() < 0.35) {
        triggerAdrenal(u, u.side === actorSide ? "fight" : "", "");
      }
    });
  }
  function xpNeededForNextLevel(curLv) {
    const lv = Math.max(1, curLv || 1);
    if (lv <= 9) return lv * 100;
    if (lv === 10) return 1000;
    return Math.min(256000, 1000 * Math.pow(2, lv - 10));
  }
  function grantSquadXp(side, amt, actor, reason) {
    if (actor && actor.hp > 0) grantXp(actor, amt);
    const share = Math.max(5, Math.round(amt * 0.40));
    units.forEach((ally) => {
      if (ally !== actor && ally.side === side && ally.hp > 0) grantXp(ally, share);
    });
  }
  function grantXp(u, amt) {
    const MAX_LEVEL = 15;
    if (!u || u.hp <= 0 || (u.level || 1) >= MAX_LEVEL || amt <= 0) return;
    let xpGain = amt;
    if (u.personality === "greedy" || (u.side === 0 && crawl?.goal?.id === "greedy")) xpGain = Math.round(xpGain * 1.25);
    if (getCrushDist(u) <= 2) { xpGain = Math.round(xpGain * 1.35); simRecStat("crushCoop", 1); }
    u.xp = (u.xp || 0) + xpGain;
    while ((u.level || 1) < MAX_LEVEL) {
      const need = xpNeededForNextLevel(u.level || 1);
      if (u.xp < need) break;
      u.xp -= need; u.level = (u.level || 1) + 1;
      if (u.isFeral) {
        u.maxHp += 7; u.hp = Math.min(u.maxHp, u.hp + 7);
        u.naturalAtk.damage = Math.min(30, u.naturalAtk.damage + 2);
        u.skill = Math.min(13, u.skill + 1);
        if (u.level % 2 === 0) { u.baseMove = Math.min(13, u.baseMove + 1); u.ac = Math.min(17, u.ac + 1); u.barkPower = Math.min(4, u.barkPower + 1); }
        u.str++; u.dex++; u.con++;
      } else {
        u.maxHp += 5; u.hp = Math.min(u.maxHp, u.hp + 5);
        u.skill = Math.min(13, u.skill + 1);
        /* weapon dmg stays fixed; upcycle gear */
        if (u.level % 4 === 0) u.dmgBonus = Math.min(3, (u.dmgBonus || 0) + 1);
        if (u.level % 3 === 0) { u.ac = Math.min(17, u.ac + 1); u.baseMove = Math.min(11, u.baseMove + 1); u.maxAmmo = Math.min(10, u.maxAmmo + 1); u.ammo = u.maxAmmo; }
        if (u.level % 3 === 1) u.str++; else if (u.level % 3 === 2) u.dex++; else u.con++;
        // Random Overwatch skill unlock after LV 3!
        if (!u.hasOverwatch && u.level >= 3 && (Math.random() < 0.35 || (u.weapon?.role === "sniper" && u.level >= 6))) {
          u.hasOverwatch = true;
          addFloat(u.col, u.row, "UNLOCK: OVERWATCH!", "#21cbc2");
          pushFeed(`${u.name} unlocked OVERWATCH skill!`, "#21cbc2");
        }
      }
      u.resists = u.resists || {}; const rPick = pick(DMG_TYPES), rStep = pick([0.05, 0.10, 0.15]);
      u.resists[rPick] = Math.min(0.95, Number(((u.resists[rPick] || 0) + rStep).toFixed(2)));
      addFloat(u.col, u.row, `LVL ${u.level}!`, "#d9ff3b");
      pushFeed(`${u.name} reached LV ${u.level}! (+${Math.round(rStep * 100)}% ${rPick} resist)`, "#d9ff3b");
    }
  }

  // LoS, cover, reach cache, odds
  function getWeaponConeProfile(w) {
    if (!w) return { halfDeg: 0, pellets: 1, mode: "single" };
    const nm = String(w.display_name || "").toLowerCase();
    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 24, pellets: 4, mode: "shotgun" };
    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 14, pellets: 3, mode: "auto" };
    return { halfDeg: 0, pellets: 1, mode: "single" };
  }
  function getHexesInCone(sc, sr, tc, tr, halfDeg, maxR) {
    if (sc === tc && sr === tr) return [];
    const sp = hexCenterWorld(sc, sr, 0), tp = hexCenterWorld(tc, tr, 0);
    const dir = Math.atan2(tp.cy - sp.cy, tp.cx - sp.cx), maxRad = (halfDeg * Math.PI) / 180, out = [];
    for (let r = clamp(sr - maxR, 0, rows - 1); r <= clamp(sr + maxR, 0, rows - 1); r++) {
      for (let c = clamp(sc - maxR, 0, cols - 1); c <= clamp(sc + maxR, 0, cols - 1); c++) {
        if (c === sc && r === sr) continue;
        const d = hexDist(sc, sr, c, r); if (d < 1 || d > maxR) continue;
        const cp = hexCenterWorld(c, r, 0);
        let diff = Math.atan2(cp.cy - sp.cy, cp.cx - sp.cx) - dir;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= maxRad && hasLoS(sc, sr, c, r)) out.push({ col: c, row: r, dist: d });
      }
    }
    return out;
  }
  function hasLoS(c0, r0, c1, r1) {
    const su = unitAt(c0, r0), tu = unitAt(c1, r1);
    const sh = ((su && su.poseHeight) || 6) / 6;
    const th = ((tu && tu.poseHeight) || 6) / 6;
    const line = hexLine(c0, r0, c1, r1), z0 = tAt(c0, r0).z + sh * 1.15, z1 = tAt(c1, r1).z + th * 1.15, n = line.length - 1;
    for (let i = 1; i < n; i++) { const t = tAt(line[i].col, line[i].row), rz = z0 + (z1 - z0) * (i / n); if (((t.wall || (t.kind === 13 && !t.doorOpen)) && t.z + 1.15 >= rz) || t.z > rz + 0.25) return false; }
    return true;
  }
  function coverBonus(tc, tr, sc, sr) {
    const line = hexLine(tc, tr, sc, sr);
    const tt = tAt(tc, tr);
    const tu = unitAt(tc, tr);
    const lowPose = tu && (tu.poseHeight || 6) <= 4;
    if (line.length >= 3) {
      const at = tAt(line[1].col, line[1].row);
      if (at.kind === 2 || (at.kind === 13 && !at.doorOpen)) return lowPose ? 5 : 4;
      if (at.wall || at.kind === 9 || at.kind === 10 || at.z >= tt.z + 1) return lowPose ? 4 : 3;
    }
    // Adjacent Vaster Crate still shields flanks!
    const dirX = Math.sign(sc - tc), dirY = Math.sign(sr - tr);
    for (const nb of hexNeighbors(tc, tr)) {
      const nt = tAt(nb.col, nb.row);
      if ((nt.kind === 2 || nt.kind === 9) && ((nb.col - tc) * dirX + (nb.row - tr) * dirY) > 0) return lowPose ? 4 : 3;
    }
    return 0;
  }
  const activeMelee = (u) => u.isFeral ? u.naturalAtk : (u.melee || FISTS);
  const calcEffMaxRange = (u, tz) => {
    if (u.isFeral || !u.weapon) return 1;
    const sz = tAt(u.col, u.row).z;
    const baseR = getWeaponClassRange(u.weapon);
    const highGround = sz >= (tz + 2);
    const pPen = highGround ? 0 : ((u.pose === "prone" || u.pose === "crawling") ? -3 : u.pose === "crouching" ? -2 : 0);
    const elevBonus = Math.max(0, sz - tz) * 2;
    return Math.max(2, Math.min(curWeather?.visCap || 99, baseR + pPen + elevBonus));
  };
  function calcShotOdds(u, tgt) {
    const d = hexDist(u.col, u.row, tgt.col, tgt.row);
    if (d <= 1 || u.isFeral || !u.weapon) return { pct: 100, dc: 0, mod: 20, dist: d, isMelee: true };
    const sz = tAt(u.col, u.row).z, tz = tAt(tgt.col, tgt.row).z, opt = Math.round((u.weapon.opt_range || 7) * RANGE_MULT);
    const tgtT = tAt(tgt.col, tgt.row);
    const isFilt = String(u.species || "").toLowerCase().includes("filter");
    const fogPen = isFilt ? 0 : Math.floor((tgtT.fog || 0) * 0.7);
    const darkPen = Math.floor((tgtT.dark || 0) * 0.5);
    const _dz = sz - tz;
    const _elevMod = _dz > 0 ? Math.min(10, Math.round(_dz * 1.5)) : Math.max(-8, Math.round(_dz * 1.5));
    const _pU = getPoseDef(u), _pT = getPoseDef(tgt);
    const _flAim = u.weapon?.flaw?.aimPen || 0;
    const _uCrushBoost = (getCrushDist(u) <= 2 && ["bold", "brawler", "zealot"].includes(u.personality)) ? 3 : 0;
    const _tCrushDef = (getCrushDist(tgt) <= 2 && !["bold", "brawler", "zealot"].includes(tgt.personality)) ? 2 : 0;
    const _cov = coverBonus(tgt.col, tgt.row, u.col, u.row);
    const _exposedPen = (_cov === 0 && (tgt.poseHeight || 6) >= 5) ? 2 : 0;
    const _scaredPen = tgt.scaredStacks || 0;
    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + _pU.aim + _uCrushBoost + (curWeather?.aimMod || 0) - fogPen - darkPen + _elevMod - 2 - _flAim - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.25 : 0));
    const _rimCov = (tz >= sz + 2) ? 2 : 0;
    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff - _exposedPen - _scaredPen + _pT.ac + _tCrushDef + _rimCov + _cov);
    return { pct: clamp(Math.round(((21 - (dc - mod)) / 20) * 100), 5, 95), dc, mod, dist: d, isMelee: false };
  }
  function getReach(u, mrOver) {
    const mr = mrOver || u.moveRange;
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === mr) return reachCache;
    const dist = new Float32Array(cols * rows).fill(999);
    const prev = new Int32Array(cols * rows).fill(-1);
    const list = [];
    dist[u.row * cols + u.col] = 0; const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0]; const ci = cur.row * cols + cur.col;
      if (cur.c > dist[ci]) continue;
      list.push(cur); const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row), occ = unitAt(nb.col, nb.row);
        if (isBlockedTile(nt) || (occ && (occ.hp > 0 || occ.downed > 0))) continue;
        const dz = nt.z - ct.z;
        const onLadder = (ct.kind === 11 || ct.ladder || nt.kind === 11 || nt.ladder);
        const onTree = (ct.kind === 12 || ct.treeTrunk || nt.kind === 12 || nt.treeTrunk);
        const onRamp = (ct.kind === 5 || nt.kind === 5);
        const maxUp = onLadder ? 6 : (onTree ? 3 : (onRamp ? 3 : 2));
        if (dz > maxUp) continue;
        const baseCost = onLadder ? 1.35 : (nt.moveCost || 1);
        const zPen = onLadder ? 0 : (dz >= 2 ? 1.6 : dz > 0 ? 0.55 : 0);
        const nc = cur.c + baseCost + zPen, ni = nb.row * cols + nb.col;
        if (nc <= mr && nc < dist[ni]) { dist[ni] = nc; prev[ni] = ci; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr, dist, prev, list }; return reachCache;
  }
  function getWalkPath(reach, tc, tr) {
    if (!reach || !reach.prev || !inB(tc, tr)) return [];
    const path = [];
    let idx = tr * cols + tc;
    let guard = 0;
    while (idx >= 0 && guard < 48) {
      guard++;
      const c = idx % cols, r = (idx / cols) | 0;
      const p = hexCenterWorld(c, r, tAt(c, r).z);
      path.push({ col: c, row: r, x: p.cx, y: p.cy });
      const pIdx = reach.prev[idx];
      if (pIdx === -1 || pIdx === idx) break;
      idx = pIdx;
    }
    path.reverse();
    return path;
  }

  function simRecWeapon(name, field, amt) {
    const _sc = simActive || liveSim;
    if (!_sc || !name || NON_WEAPON_LABELS.has(name)) return;
    const w = _sc.stats.weapons[name] || (_sc.stats.weapons[name] = { name, shots: 0, hits: 0, strays: 0, kills: 0, dmg: 0 });
    w[field] += amt || 1;
  }
  function simRecStat(field, amt) {
    const _sc = simActive || liveSim;
    if (!_sc) return;
    _sc.row[field] = (_sc.row[field] || 0) + (amt || 1);
    if (_sc.stats && _sc.stats.totals) _sc.stats.totals[field] = (_sc.stats.totals[field] || 0) + (amt || 1);
  }
  function simRecGrenade(name, field, amt) {
    const _sc = simActive || liveSim;
    if (!_sc) return;
    const g = _sc.stats.grenades[name] || (_sc.stats.grenades[name] = { name, uses: 0, dmg: 0, hits: 0, kills: 0 });
    g[field] += amt || 1;
  }

  function dropUnitLoadoutToHex(u) {
    if (!u || u.isFeral) return;
    const t = tAt(u.col, u.row);
    if (!t) return;
    t.droppedLoot = t.droppedLoot || [];
    if (u.weapon && (u.weapon.damage || 0) > 2) t.droppedLoot.push(cloneObj(u.weapon));
    if (u.melee) t.droppedLoot.push(cloneObj(u.melee));
    if (u.nade && u.nadeUses > 0) t.droppedLoot.push(cloneObj(u.nade));
    for (let i = 0; i < 3; i++) if (u.items && u.items[i] && u.itemUses[i] > 0) t.droppedLoot.push(cloneObj(u.items[i]));
  }
  function checkCorpseLoot(looter) {
    if (!looter || looter.hp <= 0) return;
    if (looter.jamTurns > 0 && units.some((c) => c.side !== looter.side && c.hp <= 0 && hexDist(looter.col, looter.row, c.col, c.row) <= 1)) {
      looter.jamTurns = 0;
      addFloat(looter.col, looter.row, "LOOT UNJAMMED!", "#52ff96");
      pushFeed(`${looter.name} cleared weapon jam stripping a fallen foe!`, "#52ff96");
    }
    if (!looter.isFeral && W && W.scoreWeaponForUnit) {
      for (const nb of [{ col: looter.col, row: looter.row }].concat(hexNeighbors(looter.col, looter.row))) {
        const dt = tAt(nb.col, nb.row);
        if (!dt || !dt.droppedLoot || !dt.droppedLoot.length) continue;
        for (let di = dt.droppedLoot.length - 1; di >= 0; di--) {
          const item = dt.droppedLoot[di];
          if (item.role === "sniper" || item.role === "gun") {
            if (W.scoreWeaponForUnit(item, looter) > W.scoreWeaponForUnit(looter.weapon, looter) + 3) {
              const old = looter.weapon; looter.weapon = item; dt.droppedLoot.splice(di, 1);
              if (old) dt.droppedLoot.push(old);
              looter.jamTurns = 0;
              simRecStat("upcycles", 1);
              addFloat(looter.col, looter.row, `UPCYCLED ${N.shortItemLabel(item.display_name)}!`, "#d9ff3b");
              pushFeed(`${looter.name} swapped to ${item.display_name}${item.flaw ? ` (${item.flaw.label})` : ""}!`, "#d9ff3b");
            }
          } else if ((item.role === "heal" || item.role === "vice") && looter.items.includes(null)) {
            const es = looter.items.indexOf(null);
            looter.items[es] = item; looter.itemUses[es] = 1; dt.droppedLoot.splice(di, 1);
            simRecStat("upcycles", 1);
          }
        }
      }
    }
    for (const c of units) {
      if (c.side === looter.side || c.looted || c.hp > 0) continue;
      if (hexDist(looter.col, looter.row, c.col, c.row) <= 1) {
        c.looted = true; c.downed = 0; c.hp = 0; looter._simLoots = (looter._simLoots || 0) + 1;
        const _rLt = simActive || liveSim; if (_rLt) { _rLt.row.loots++; _rLt.stats.totals.loots++; }
        grantSquadXp(looter.side, 45, looter, 'loot'); beep(640, 0.09, "triangle");
        if (c.isFeral) {
          const drop = c.lootDrop || { id: "res_raw_meat", display_name: "Raw Meat", role: "resource", value: 18, icon: "/assets/wiki/raw_mammalmeat_resource.webp" };
          if (!simActive && mode === "crawl" && crawl) crawl.stash.push(cloneObj(drop));
          addFloat(c.col, c.row, `LOOT ${drop.display_name}`, "#c5b66e"); pushFeed(`${looter.name} skinned ${c.name} (+${drop.display_name})`, "#c5b66e");
        } else {
          looter.ammo = looter.maxAmmo;
          if (!simActive && mode === "crawl" && crawl) {
            const v = 8 + ((Math.random() * 14) | 0); crawl.creds += v;
            if (Math.random() < 0.45) crawl.stash.push({ id: "res_dogtag", display_name: `${c.name} Dogtag`, role: "resource", value: 16, icon: "/assets/wiki/vredit.webp" });
            pushFeed(`${looter.name} took ${c.name}'s tags (+${v} V)`, "#d9ff3b");
          } else pushFeed(`${looter.name} took ${c.name}'s tags (ammo full)`, "#d9ff3b");
          addFloat(c.col, c.row, "LOOTED", "#d9ff3b");
        }
      }
    }
  }

  function damageTileProp(c, r, dmg) {
    const t = tAt(c, r); if (!t) return false;
    if (t.kind === 9 && t.propUid) {
      const pr = mapProps.find((x) => x.uid === t.propUid && !x.destroyed); if (!pr) return false;
      pr.hp -= dmg;
      if (FX && !simActive) FX.emitImpactMess({ wx: hexCenterWorld(c, r, t.z).cx, wy: hexCenterWorld(c, r, t.z).cy, dmgType: arguments[3] || "Bullet", dmg, targetKind: "car", isKill: pr.hp <= 0, isLow: gfxTier >= 2 || manualLow, terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty });
      if (pr.hp <= 0) {
        pr.destroyed = true;
        pr.cells.forEach((cl) => { const ct = tAt(cl.col, cl.row); ct.kind = 8; ct.propUid = null; ct.scorch = true; rebakePatch(cl.col, cl.row); });
        invalidateReach(); addFloat(c, r, `${pr.name.toUpperCase()} BOOM!`, "#d9ff3b");
        const _rCb = simActive || liveSim; if (_rCb) { _rCb.row.carBooms = (_rCb.row.carBooms || 0) + 1; _rCb.stats.totals.carBooms = (_rCb.stats.totals.carBooms || 0) + 1; }
        if (pr.explodesAtZero) detonateBarrel(c, r, 1);
      } else addFloat(c, r, `WRECK -${dmg}`, "#c5b66e");
      markDirty(); return true;
    }
    if (t.kind !== 2 && t.kind !== 3 && t.kind !== 10) return false;
    const _rPr = simActive || liveSim; if (_rPr) { _rPr.row.propsHit = (_rPr.row.propsHit || 0) + 1; _rPr.stats.totals.propsHit = (_rPr.stats.totals.propsHit || 0) + 1; }
    const p = hexCenterWorld(c, r, t.z), dt = arguments[3] || "Physical";
    const tKind = t.kind === 10 ? "tree" : t.spKey === "coil" ? "coil" : t.kind === 3 ? "drum" : "crate";
    if (t.kind === 10 && (dt === "Fire" || dt === "Burn")) { t.hz = 1; t.hzTurns = 4; }
    t.coverHp -= dmg;
    const dead = t.coverHp <= 0;
    if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType: dt, dmg, targetKind: tKind, isKill: dead, isLow: gfxTier >= 2 || manualLow, terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty });
    else addSparks(p.cx, p.cy, "#c5b66e", 7);
    if (dead) {
      const wasB = t.kind === 3, wasCoil = t.spKey === "coil", wasTree = t.kind === 10;
      t.coverHp = 0; t.scorch = true; t.ov = "";
      if (wasCoil) {
        // Vaster Radio Coil drops a battery loot cache (+ammo / +item) & zaps adjacent!
        t.kind = 6; t.spKey = SP ? "packB" : "";
        addFloat(c, r, "COIL ZAP! +BATTERY", "#21cbc2");
        for (const nb of hexNeighbors(c, r)) { const nv = unitAt(nb.col, nb.row); if (nv) damageUnit(nv, 9, "Radio Coil", "Electric Zap", "#21cbc2", null, "Electric"); }
      } else {
        t.kind = 8; t.spKey = (!wasTree && SP) ? SP.pickForRole(biomeId, "rubble") : "";
        if (wasB) detonateBarrel(c, r, 0);
        else addFloat(c, r, wasTree ? "FELLED!" : "SHATTER!", "#c5b66e");
      }
      rebuildStaticProps(); rebakePatch(c, r); invalidateReach();
    } else addFloat(c, r, `CRACK -${dmg}`, "#c5b66e");
    return true;
  }
  function applyFallDamage(tgt, dropZ, srcName) {
    if (!tgt || dropZ < 1) return;
    if (dropZ === 1) {
      damageUnit(tgt, 2, srcName || "Gravity", "Fall 1z", "#ff9b3b", null, "Physical");
      return;
    }
    let passed = 0, failed = 0, totalDmg = 0;
    for (let zi = 1; zi <= dropZ; zi++) {
      const dc = 11 + Math.floor(zi * 0.4);
      const roll = d20() + (tgt.con || 5);
      if (roll >= dc) { passed++; totalDmg += (Math.random() < 0.4 ? 1 : 0); }
      else { failed++; totalDmg += (3 + ((Math.random() * 3) | 0)); }
    }
    totalDmg = Math.max(failed > 0 ? failed * 2 : 1, totalDmg);
    const _rFl = simActive || liveSim; if (_rFl) { _rFl.row.falls++; _rFl.stats.totals.falls++; }
    addFloat(tgt.col, tgt.row, `FALL ${dropZ}Z -${totalDmg}`, "#ff9b3b");
    pushFeed(`${tgt.name} fell ${dropZ} Z-lvls! (CON ${passed}/${dropZ} ok -> -${totalDmg} dmg)`, "#ff9b3b");
    damageUnit(tgt, totalDmg, srcName || "Gravity", `Fall ${dropZ}z`, "#ff9b3b", null, "Physical");
  }
  function applyKnockback(tgt, sc, sr) {
    if (!tgt || tgt.hp <= 0) return;
    const pusher = unitAt(sc, sr);
    const sa = hexCenterWorld(sc, sr, 0), ta = hexCenterWorld(tgt.col, tgt.row, 0), dx = ta.cx - sa.cx, dy = ta.cy - sa.cy;
    const stepFrom = (cc, cr) => {
      let best = null, bd = -999;
      for (const nb of hexNeighbors(cc, cr)) {
        const nt = tAt(nb.col, nb.row);
        if (isBlockedTile(nt) || unitAt(nb.col, nb.row) || nt.z > tAt(cc, cr).z + 1) continue;
        const np = hexCenterWorld(nb.col, nb.row, 0), dt = (np.cx - ta.cx) * dx + (np.cy - ta.cy) * dy;
        if (dt > bd) { bd = dt; best = nb; }
      }
      return best;
    };
    const startZ = tAt(tgt.col, tgt.row).z;
    let dest = stepFrom(tgt.col, tgt.row);
    if (!dest) return;
    // Double-shove chance when target stands near a steep drop (>=2 Z-levels)!
    let didDouble = false;
    if (tAt(dest.col, dest.row).z >= startZ - 1) {
      const dropNb = stepFrom(dest.col, dest.row);
      if (dropNb && (tAt(dest.col, dest.row).z - tAt(dropNb.col, dropNb.row).z) >= 2) {
        const strEdge = (pusher && (pusher.str || 5) >= (tgt.str || 5) + 2) ? 0.65 : 0.45;
        if (Math.random() < strEdge) { dest = dropNb; didDouble = true; }
      }
    }
    const drop = startZ - tAt(dest.col, dest.row).z;
    tgt.col = dest.col; tgt.row = dest.row; invalidateReach();
    if (didDouble) { addFloat(tgt.col, tgt.row, "DOUBLE SHOVE!", "#d82d22"); pushFeed(`${pusher ? pusher.name : "Blast"} double-shoved ${tgt.name} off the ledge!`, "#d82d22"); }
    if (drop >= 1) applyFallDamage(tgt, drop, "Gravity");
    else addFloat(tgt.col, tgt.row, "SHOVED!", "#ff9b3b");
    if (tAt(tgt.col, tgt.row).kind === 4) damageUnit(tgt, 4, "Acid Pool", "Burn", "#52ff96");
  }
  function applyScaredSave(tgt, statType, dc, causeTxt, oppStr) {
    if (!tgt || tgt.hp <= 0) return false;
    const roll = d20() + (tgt[statType] || 5);
    const cmp = (typeof oppStr === "number") ? (d20() + oppStr) : dc;
    if (roll < cmp) {
      tgt.scaredStacks = Math.min(5, (tgt.scaredStacks || 0) + 1);
      simRecStat("scared", 1);
      tgt.scared = 2;
      addFloat(tgt.col, tgt.row, `SCARED -${tgt.scaredStacks}AC`, "#ff9b3b");
      pushFeed(`${tgt.name} is SCARED by ${causeTxt} (-${tgt.scaredStacks} AC, 2t)!`, "#ff9b3b");
      if (CH && !simActive) CH.maybeSpeak(tgt, "scared", {}, turn, pushFeed, addFloat);
      return true;
    }
    return false;
  }
  function damageUnit(u, rawDmg, srcName, wepName, col, srcUnit, explicitType) {
    if (!u || (u.hp <= 0 && u.downed <= 0)) return;
    const p = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    const dmgType = explicitType || (FX ? FX.inferDmgType(wepName, srcUnit) : "Physical");
    const res = clamp((u.resists && u.resists[dmgType]) || 0, 0, 0.95);
    const dmg = res > 0 ? Math.max(1, Math.round(rawDmg * (1 - res))) : rawDmg;
    if (u.downed > 0) {
      u.downed = 0; u.hp = 0; dropUnitLoadoutToHex(u); invalidateReach();
      if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType, dmg, targetKind: "unit", species: u.species, isKill: true, isLow: gfxTier >= 2 || manualLow, terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty });
      pushFeed(`${srcName} finished off ${u.name}!`, "#d82d22"); return;
    }
    u.hp = Math.max(0, u.hp - dmg);
    if (dmg > 0) { dmgThisRound = true; stagnationRounds = 0; }
    const attacker = srcUnit || units.find((x) => x.name === srcName);
    if (dmg >= 4 && u.hp > 0 && u.adrenalTurns <= 0) triggerAdrenal(u, "", srcName);
    if (dmg > 0) {
      // Allied blood witnessed in sightline! 2x trigger probability for empathetic personalities
      units.forEach((ally) => {
        if (ally === u || ally.side !== u.side || ally.hp <= 0) return;
        const emp = W.getEmpathyMult ? W.getEmpathyMult(ally.personality) : 1.0;
        if (ally.crushId === u.id) {
          triggerAdrenal(ally, "fight", u.name);
          if (CH && !simActive) CH.maybeSpeak(ally, u.hp === 0 ? "crush_kill" : "crush_hurt", { crushName: u.name }, turn, pushFeed, addFloat);
        } else if (hexDist(ally.col, ally.row, u.col, u.row) <= 14 && hasLoS(ally.col, ally.row, u.col, u.row) && Math.random() < (0.28 * emp)) {
          triggerAdrenal(ally, emp > 1 ? "fight" : "", u.name);
          if (CH && !simActive) CH.maybeSpeak(ally, "ally_bleed", { allyName: u.name }, turn, pushFeed, addFloat);
        }
      });
    }
    if (attacker && attacker.side !== u.side) { attacker.dealtDmgThisTurn = true; attacker._simDmg = (attacker._simDmg || 0) + dmg; grantSquadXp(attacker.side, 25, attacker, 'hit'); if (CH && !simActive) { const _crNear = attacker.crushName && getCrushDist(attacker) <= 2; CH.maybeSpeak(attacker, _crNear && Math.random() < 0.45 ? "crush_coop" : "hit", { dmgType, crushName: attacker.crushName }, turn, pushFeed, addFloat); } }
    addSparks(p.cx, p.cy - 10, col || "#d82d22", 8); addFloat(u.col, u.row, `-${dmg}`, "#ff5e52");
    if (u.hp === 0) {
      if ((u.revivesUsed || 0) >= 2) {
        u.downed = 0; u.hp = 0; dropUnitLoadoutToHex(u); invalidateReach();
        if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType, dmg, targetKind: "unit", species: u.species, isKill: true, isLow: gfxTier >= 2 || manualLow, terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty });
        shake = Math.max(shake, 6); beep(95, 0.25, "sawtooth");
        addFloat(u.col, u.row, "FATAL! 2/2 REV", "#d82d22");
        pushFeed(`${srcName} (${wepName}) KILLED ${u.name}! (2/2 revives spent)`, "#d82d22");
        if (attacker) { attacker.kills = (attacker.kills || 0) + 1; grantSquadXp(attacker.side, 80, attacker, "kill"); }
        markDirty(); return;
      }
      u.downed = 3; shake = Math.max(shake, 5); beep(110, 0.2, "sawtooth"); pushFeed(`${srcName} (${wepName}) DOWNED ${u.name}!`, "#d82d22");
      if (attacker) {
        attacker.kills = (attacker.kills || 0) + 1; attacker._simDowns = (attacker._simDowns || 0) + 1;
        grantSquadXp(attacker.side, 80, attacker, 'kill');
        const isNade = COLOR_NADES.some((cn) => cn.name === wepName);
        if (isNade) simRecGrenade(wepName, "kills", 1); else simRecWeapon(wepName, "kills", 1);
        if (!simActive && mode === "crawl" && attacker.side === 0 && crawl?.goal?.id === "violent") pushFeed(W.violentAffirmation(1, false), "#d82d22");
      }
    } else { beep(210, 0.07, "square"); pushFeed(`${srcName} hit ${u.name} -${dmg} (${wepName})`, col || "#d9ff3b"); }
    markDirty();
  }
  function detonateBarrel(cc, cr, depth) {
    if (depth > 3) return;
    const _rBm = simActive || liveSim; if (_rBm) { _rBm.row.booms++; _rBm.stats.totals.booms++; }
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z); shake = Math.max(shake, 10); beep(75, 0.25, "sawtooth");
    addSparks(p.cx, p.cy - 8, "#d9ff3b", 18); addFloat(cc, cr, "BOOM!", "#d9ff3b");
    addFogAt(cc, cr, 4, 2);
    for (const h of [{ col: cc, row: cr }].concat(hexNeighbors(cc, cr))) {
      const t = tAt(h.col, h.row); t.hz = 1; t.hzTurns = 4; t.scorch = true;
      if (t.kind === 3) { t.kind = 8; t.coverHp = 0; rebakePatch(h.col, h.row); detonateBarrel(h.col, h.row, depth + 1); }
      else if (t.kind === 2) { t.kind = 8; t.coverHp = 0; t.ov = ""; }
      const v = unitAt(h.col, h.row); if (v) { damageUnit(v, 16, "Fuel Barrel", "Blast", "#ff7744"); applyScaredSave(v, "dex", 13, "explosion"); if (h.col !== cc || h.row !== cr) applyKnockback(v, cc, cr); }
    }
    rebakePatch(cc, cr); invalidateReach();
  }
  function doBark(u, broadcast) {
    if (!u.isFeral || u.barkUsed) return;
    u.barkUsed = true; u._simBarks = (u._simBarks || 0) + 1;
    const rad = 7 + (u.level >= 4 ? 1 : 0); beep(155, 0.22, "sawtooth"); addRing(u.col, u.row, rad * COL_STEP, u.colHex);
    let hits = 0;
    for (const f of units) if (f.side !== u.side && f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= rad) {
      f.acDebuff = Math.min(4, (f.acDebuff || 0) + u.barkPower); f.aimDebuff = Math.min(2, (f.aimDebuff || 0) + 1);
      addFloat(f.col, f.row, `-${u.barkPower} AC`, "#ff9b3b"); hits++;
    }
    addFloat(u.col, u.row, `${u.vocal}!`, u.colHex); pushFeed(`${u.name} lets out a ${u.vocal}! (${hits} rattled)`, u.colHex);
    if (hits > 0) grantXp(u, 10);
    if (broadcast) sendNet({ t: "nade", id: u.id, cx: u.col, cy: u.row });
    refreshMaybe(); markDirty();
  }
  function detonateNade(u, cc, cr, nade, broadcast) {
    if (u.isFeral) { doBark(u, broadcast); return; }
    if (!nade || u.nadeUses <= 0 || !u.canMoveOrNade || (u.nadeCooldown || 0) > 0) {
      if ((u.nadeCooldown || 0) > 0) addFloat(u.col, u.row, "ARM TIRED", "#ff9b3b");
      return;
    }
    if (nade.color === "blue" && tAt(cc, cr).wall) { addFloat(cc, cr, "WALL!", "#d82d22"); return; }
    u.canMoveOrNade = false; u.nadeUses--; u.nadeCooldown = 2; simRecGrenade(nade.name, "uses", 1);
    if (!simActive) {
      fireTracer(u.col, u.row, cc, cr, nade.hex, () => resolveNadeImpact(u, cc, cr, nade, broadcast), "firebomb", true);
      return;
    }
    resolveNadeImpact(u, cc, cr, nade, broadcast);
  }
  function resolveNadeImpact(u, cc, cr, nade, broadcast) {
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    if (FX && !simActive) FX.emitBurstRing(p.cx, p.cy, nade.color, gfxTier >= 2 || manualLow);
    addFogAt(cc, cr, nade.color === "yellow" ? 4 : 3, 2);
    shake = Math.max(shake, nade.color === "green" ? 4 : 8);
    beep(nade.color === "blue" ? 640 : 85, 0.22, nade.color === "blue" ? "sine" : "sawtooth"); addSparks(p.cx, p.cy - 6, nade.hex, 16);
    if (nade.color === "blue") {
      const orig = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z); addSparks(orig.cx, orig.cy - 10, "#21cbc2", 14);
      const t = tAt(cc, cr); if (t.kind === 2 || t.kind === 3 || t.kind === 9 || t.kind === 10) damageTileProp(cc, cr, 14);
      const v = unitAt(cc, cr); if (v && v.id !== u.id) { damageUnit(v, 10, u.name, nade.name, "#21cbc2", u); simRecGrenade(nade.name, "dmg", 10); simRecGrenade(nade.name, "hits", 1); }
      let land = (!isBlockedTile(t) && (!unitAt(cc, cr) || unitAt(cc, cr).hp <= 0)) ? { col: cc, row: cr } : hexNeighbors(cc, cr).find((n) => !isBlockedTile(tAt(n.col, n.row)) && !unitAt(n.col, n.row));
      if (land) { u.col = land.col; u.row = land.row; u.drawX = p.cx; u.drawY = p.cy; if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(land.col, land.row, 1, 0); recalcLightingAndFog(false); if (CH && !simActive && u.hp <= u.maxHp * 0.55) CH.maybeSpeak(u, "flee_loot", {}, turn, pushFeed, addFloat);
    checkCorpseLoot(u); }
      u.aimBuff += 1; addFloat(u.col, u.row, "BLINK +1 AIM", "#21cbc2"); addRing(u.col, u.row, 48, "#21cbc2"); focusTile(u.col, u.row);
    } else if (nade.color === "green") {
      for (const h of [{ col: cc, row: cr }].concat(hexNeighbors(cc, cr))) {
        const t = tAt(h.col, h.row); if (!t.wall) { t.hz = 3; t.hzTurns = 4; t.hzSide = u.side; }
        const v = unitAt(h.col, h.row); if (v && v.side !== u.side) { damageUnit(v, nade.dmg, u.name, nade.name, nade.hex, u); simRecGrenade(nade.name, "dmg", nade.dmg); simRecGrenade(nade.name, "hits", 1); }
      }
      addFloat(cc, cr, "VINE TRAP 4T", "#52ff96");
    } else {
      let dealt = 0;
      for (const h of [{ col: cc, row: cr }].concat(hexNeighbors(cc, cr))) {
        const t = tAt(h.col, h.row);
        if (nade.color === "yellow") { t.hz = 1; t.hzTurns = 4; t.scorch = true; }
        if (nade.color === "black") { t.hz = 2; t.hzTurns = 4; }
        if (t.kind === 2 || t.kind === 3 || t.kind === 9 || t.kind === 10) damageTileProp(h.col, h.row, 20);
        const v = unitAt(h.col, h.row);
        if (v && v.side !== u.side) {
          applyScaredSave(v, "dex", 13, nade.name);
          damageUnit(v, nade.dmg, u.name, nade.name, nade.hex, u); dealt += nade.dmg; simRecGrenade(nade.name, "dmg", nade.dmg); simRecGrenade(nade.name, "hits", 1);
          if (nade.color === "black") v.poison = 3; if (h.col !== cc || h.row !== cr) applyKnockback(v, cc, cr);
        }
      }
      if (nade.color === "red" && dealt > 0) { const hl = Math.ceil(dealt * 0.5); u.hp = Math.min(u.maxHp, u.hp + hl); addFloat(u.col, u.row, `+${hl} BLOOD`, "#ff5e52"); }
      addFloat(cc, cr, nade.name.toUpperCase(), nade.hex);
    }
    rebakePatch(cc, cr); invalidateReach();
    if (tutStep === 2) setTutStep(3);
    if (broadcast) sendNet({ t: "nade", id: u.id, cx: cc, cy: cr });
    checkWin(); refreshMaybe();
  }
  function doMove(u, tc, tr, broadcast, isDash) {
    const _origC = u.col, _origR = u.row;
    const _useWalkAnim = !simActive && !window.RPT_POTATO_MODE && gfxTier < 3 && (u.col !== tc || u.row !== tr);
    let _walkPts = [];
    if (_useWalkAnim) {
      const _r = (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row) ? reachCache : getReach(u, Math.max(u.moveRange, hexDist(u.col, u.row, tc, tr) + 2));
      _walkPts = getWalkPath(_r, tc, tr);
    }
    u.col = tc; u.row = tr;
    if (_useWalkAnim && _walkPts.length >= 2) {
      u.walkPath = _walkPts;
      u.walkSeg = 0;
      u.walkT = 0;
      u.walkSpeed = isDash ? 0.24 : 0.14;
      u.drawX = _walkPts[0].x;
      u.drawY = _walkPts[0].y;
      const _stepMs = Math.max(45, Math.round((isDash ? 95 : 145) / Math.max(0.25, timeScale)));
      u._walkEndMs = performance.now() + (_walkPts.length - 1) * _stepMs;
      markDirty();
    } else {
      u.walkPath = null;
      u._walkEndMs = 0;
    }
    const _walkedHexes = Math.max(1, _walkPts.length ? (_walkPts.length - 1) : hexDist(_origC, _origR, tc, tr));
    u.movedLastTurn = true;
    if (!u.isFeral && !isDash && (u.pose || "standing") === "standing" && (u.legCrippled || 0) === 0) {
      u.pose = "running"; u.poseHeight = 7;
      addFloat(u.col, u.row, "RUNNING!", "#21cbc2");
    }
    if ((u.pose === "running" || u.isFeral) && _walkedHexes >= 4) {
      u.chargeBonus = 1;
      if ((u.scaredStacks || 0) > 0) { u.scaredStacks--; if (u.scaredStacks === 0) u.scared = 0; addFloat(u.col, u.row, "SHOOK FEAR!", "#52ff96"); }
    }
    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }
    beep(isDash ? 390 : 310, 0.05, "triangle"); invalidateReach();
    const t = tAt(tc, tr);
    if (t.kind === 4) damageUnit(u, 4, "Acid Pool", "Burn", "#52ff96");
    if (t.hz === 1) damageUnit(u, 4, "Fire", "Burn", "#d9ff3b");
    if (t.hz === 2) { u.poison = Math.max(u.poison, 2); addFloat(tc, tr, "POISONED", "#8c44cc"); }
    if (t.z - (u.prevZ || t.z) >= 2 || t.kind === 11 || t.kind === 12) simRecStat("climbs", 1);
    if (t.kind === 13 && !t.doorOpen) toggleDoorAt(tc, tr, u, true);
    if (t.ziplineTo && !isBlockedTile(tAt(t.ziplineTo.col, t.ziplineTo.row)) && !unitAt(t.ziplineTo.col, t.ziplineTo.row)) {
      u.col = t.ziplineTo.col; u.row = t.ziplineTo.row; invalidateReach();
      addFloat(u.col, u.row, "ZIPLINE!", "#d9ff3b"); pushFeed(`${u.name} zipped across the bog!`, "#d9ff3b");
      simRecStat("zips", 1);
      grantSquadXp(u.side, 20, u, "zipline");
    }
    if (t.kind === 6) { t.kind = 0; t.spKey = ""; u.ammo = u.maxAmmo; if (!u.isFeral && u.nade) u.nadeUses++; for (let i = 0; i < 3; i++) if (u.items[i]) u.itemUses[i]++; rebakePatch(tc, tr); if (!simActive && mode === "crawl" && crawl) crawl.creds += 18; pushFeed(`${u.name} looted cache!`, "#d9ff3b"); beep(620, 0.1, "sine"); }
    /* move fog & light */
    if (curWeather && (curWeather.isWet || curWeather.isSnow)) addFogAt(tc, tr, 1, 0);
    recalcLightingAndFog(false);
    checkCorpseLoot(u);
    checkOverwatchTriggers(u);
    if (tutStep === 0) setTutStep(1);
    focusTile(tc, tr); if (broadcast) sendNet({ t: "move", id: u.id, x: tc, y: tr });
    checkWin(); refreshMaybe(); markDirty();
  }
  function fireTracer(sc, sr, tc, tr, col, onImpact, projKind, arc) {
    if (simActive) { onImpact(); return; }
    const _sh = unitAt(sc, sr);
    const _delay = (_sh && _sh._walkEndMs && _sh._walkEndMs > performance.now()) ? Math.min(1400, _sh._walkEndMs - performance.now()) : 0;
    const _spawn = () => {
      const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);
    if (FX && projKind !== "firebomb" && gfxTier < 2) FX.emitSmokePuff(a.cx, a.cy - 12, gfxTier >= 2 || manualLow);
      tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || "#d9ff3b", p: 0, speed: arc ? 0.085 : 0.12, proj: projKind || "rifle", arc: !!arc, tick: 0, onImpact });
      markDirty();
    };
    if (_delay > 40) { const _mid = matchId; setTimeout(() => { if (_mid === matchId) _spawn(); }, _delay); } else _spawn();
  }
  function doAttack(u, tc, tr, broadcast, forcedRoll) {
    if (!u.canAttack) return;
    const tgt = unitAt(tc, tr), d = hexDist(u.col, u.row, tc, tr);
    if (d <= 1 && tgt && tgt.side !== u.side) {
      const m = activeMelee(u); u.canAttack = false; simRecWeapon(m.display_name, "shots", 1); simRecWeapon(m.display_name, "hits", 1); simRecWeapon(m.display_name, "dmg", m.damage);
      if (simActive || liveSim) { const _r = simActive || liveSim; _r.row.shots++; _r.row.hits++; }
      damageUnit(tgt, m.damage + (u.dmgBonus || 0) + (u.chargeBonus || 0), u.name, m.display_name, u.colHex, u);
      applyScaredSave(tgt, "str", 0, `${u.name}'s melee`, u.str || 5);
      if (m.knockback) applyKnockback(tgt, u.col, u.row);
      if (tutStep === 1) setTutStep(2); if (broadcast) sendNet({ t: "atk", id: u.id, tx: tc, ty: tr, roll: 20 });
      checkWin(); refreshMaybe(); return;
    }
    if (u.isFeral || !u.weapon) {
      const dr = Math.max(5, Math.round(u.baseMove * 0.65));
      if (u.isFeral && getReach(u, dr).dist[tr * cols + tc] <= dr && !tgt && !isBlockedTile(tAt(tc, tr))) {
        doMove(u, tc, tr, broadcast, true);
        const adjFoe = units.find((f) => f.side !== u.side && f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1);
        if (adjFoe) {
          const ld = Math.max(6, Math.round(u.naturalAtk.damage * 0.85));
          simRecWeapon(u.naturalAtk.display_name, "shots", 1); simRecWeapon(u.naturalAtk.display_name, "hits", 1); simRecWeapon(u.naturalAtk.display_name, "dmg", ld);
          damageUnit(adjFoe, ld, u.name, u.naturalAtk.display_name, u.colHex, u);
        }
      }
      return;
    }
    if (d > calcEffMaxRange(u, tAt(tc, tr).z) || !hasLoS(u.col, u.row, tc, tr)) return;
    u.canAttack = false; if (u.ammo > 0) u.ammo--;
    emitCombatSound(u.col, u.row, 14, u.side);
    beep(470, 0.06, "sawtooth"); shake = Math.max(shake, u.weapon.knockback ? 5 : 2.5);
    const rolled = typeof forcedRoll === "number" ? forcedRoll : d20();
    const _isHook = u.weapon && (/breaching_hook|climbing_leash/i.test(String(u.weapon.id || "")) || /breaching hook|climbing leash/i.test(String(u.weapon.display_name || "")));
    if (d > 1 && !_isHook && (u.jamTurns || 0) > 0) { addFloat(u.col, u.row, "GUN JAMMED!", "#ff9b3b"); return; }
    const _badWx = !!(curWeather && (curWeather.isWet || curWeather.isSnow || curWeather.id === "sandstorm"));
    const _jamChance = (_badWx ? 0.08 : 0.02) + (u.weapon?.flaw?.jamAdd || 0);
    if (d > 1 && !_isHook && Math.random() < _jamChance) {
      u.jamTurns = 1 + ((Math.random() * 4) | 0);
      u.canAttack = false;
      simRecStat("jams", 1);
      addFloat(u.col, u.row, `JAMMED! (${u.jamTurns}T)`, "#ff9b3b");
      pushFeed(`${u.name}'s ${u.weapon.display_name} JAMMED (${u.jamTurns} turns)! Loot a body or use melee/nade.`, "#ff9b3b");
      checkWin(); refreshMaybe(); return;
    }
    if (tgt && tgt.side !== u.side && coverBonus(tgt.col, tgt.row, u.col, u.row) === 0) applyScaredSave(tgt, "con", 10 + Math.floor((u.skill || 4) * 0.5), "open fire");
    const _rS = liveSim;
    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";
    const cProf = getWeaponConeProfile(u.weapon);
    const _sCnt = cProf.halfDeg > 0 ? cProf.pellets : 1;
    if (_rS) _rS.row.shots += _sCnt;
    simRecWeapon(u.weapon.display_name, "shots", _sCnt);

    if (_isHook && d <= Math.min(10, calcEffMaxRange(u, tAt(tc, tr).z)) && hasLoS(u.col, u.row, tc, tr)) {
      u.canAttack = false; simRecWeapon(u.weapon.display_name, "shots", 1);
      if (tgt && tgt.side !== u.side) {
        const hDmg = Math.max(6, Math.round(u.weapon.damage * 0.7) + Math.floor((u.str || 5) * 0.4));
        if (_rS) _rS.row.hits++;
        simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", hDmg);
        fireTracer(u.col, u.row, tc, tr, "#21cbc2", () => {
          damageUnit(tgt, hDmg, u.name, u.weapon.display_name, "#21cbc2", u, "Physical");
          const atkS = d20() + (u.str || 5), defS = d20() + (tgt.str || 5);
          if (atkS > defS && tgt.hp > 0) {
            const line = hexLine(tgt.col, tgt.row, u.col, u.row);
            const steps = Math.min(4, 2 + Math.floor((atkS - defS) / 4));
            let spot = { col: tgt.col, row: tgt.row }, sZ = tAt(tgt.col, tgt.row).z;
            for (let si = 1; si <= steps && si < line.length - 1; si++) {
              if (isBlockedTile(tAt(line[si].col, line[si].row)) || unitAt(line[si].col, line[si].row)) break;
              spot = line[si];
            }
            if (spot.col !== tgt.col || spot.row !== tgt.row) {
              tgt.col = spot.col; tgt.row = spot.row; invalidateReach();
              simRecStat("hooks", 1);
              addFloat(tgt.col, tgt.row, `DRAG ${atkS}/${defS}`, "#21cbc2");
              const dzF = sZ - tAt(tgt.col, tgt.row).z;
              if (dzF >= 1) applyFallDamage(tgt, dzF, "Gravity");
              if (CH && !simActive) CH.maybeSpeak(u, "hook_pull", {}, turn, pushFeed, addFloat);
            }
          } else {
            addFloat(tgt.col, tgt.row, `BRACED ${defS}/${atkS}`, "#c5b66e");
          }
          checkWin(); refreshMaybe();
        }, "hook");
        return;
      } else if (!tgt && !isBlockedTile(tAt(tc, tr))) {
        // Grapple onto ANY elevated or distant walkable hex with ZERO climb check!
        fireTracer(u.col, u.row, tc, tr, "#21cbc2", () => {
          u.col = tc; u.row = tr; invalidateReach(); simRecStat("hooks", 1);
          addFloat(tc, tr, "HOOK ZIP!", "#21cbc2"); pushFeed(`${u.name} grappled to Z${tAt(tc, tr).z} (no check)!`, "#21cbc2");
          grantSquadXp(u.side, 20, u, "hook");
          if (CH && !simActive) CH.maybeSpeak(u, "climb_ok", {}, turn, pushFeed, addFloat);
          checkWin(); refreshMaybe();
        }, "hook");
        return;
      }
    }
    if (cProf.halfDeg > 0) {
      const maxR = Math.min(cProf.mode === "shotgun" ? 8 : 14, calcEffMaxRange(u, tAt(tc, tr).z));
      const coneHexes = getHexesInCone(u.col, u.row, tc, tr, cProf.halfDeg, maxR);
      const hitPool = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row), ct = tAt(ch.col, ch.row); return cu || ct.kind === 2 || ct.kind === 3 || ct.kind === 9 || ct.kind === 10; });
      const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.55 : 0.48)));
      for (let pi = 0; pi < cProf.pellets; pi++) {
        const rollP = typeof forcedRoll === "number" ? forcedRoll : d20();
        const lowFumble = rollP <= 4;
        const _enemyCone = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row); return cu && cu.side !== u.side; });
        let dest = (_enemyCone.length && !lowFumble && Math.random() < 0.78) ? pick(_enemyCone) : (coneHexes.length ? pick(hitPool.length && !lowFumble ? hitPool : coneHexes) : { col: tc, row: tr });
        if (lowFumble) {
          const ffAlly = coneHexes.find((ch) => { const au = unitAt(ch.col, ch.row); return au && au.side === u.side && au.id !== u.id; });
          const nearCar = coneHexes.find((ch) => tAt(ch.col, ch.row).kind === 9 || tAt(ch.col, ch.row).kind === 3);
          if (ffAlly) dest = ffAlly; else if (nearCar) dest = nearCar;
        }
        fireTracer(u.col, u.row, dest.col, dest.row, lowFumble ? "#ff9b3b" : u.colHex, () => {
          const vic = unitAt(dest.col, dest.row);
          if (vic && vic.id !== u.id && (rollP + u.skill >= 10 || lowFumble)) {
            if (_rS) _rS.row.hits++;
            simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", pelDmg);
            damageUnit(vic, pelDmg, u.name, u.weapon.display_name, vic.side === u.side ? "#ff9b3b" : u.colHex, u, "Bullet");
            if (vic.side === u.side) { addFloat(dest.col, dest.row, "FRIENDLY!", "#ff9b3b"); if (CH && !simActive) CH.maybeSpeak(u, "ff", {}, turn, pushFeed, addFloat); }
            if (u.weapon.knockback && Math.random() < 0.45) applyKnockback(vic, u.col, u.row);
          } else if (damageTileProp(dest.col, dest.row, pelDmg, "Bullet")) {
            if (lowFumble) addFloat(dest.col, dest.row, "RICOCHET!", "#c5b66e");
          }
          checkWin(); refreshMaybe();
        }, pk);
      }
    } else if (!tgt) {
      fireTracer(u.col, u.row, tc, tr, u.colHex, () => { if (!damageTileProp(tc, tr, u.weapon.damage, "Bullet")) { const p = hexCenterWorld(tc, tr, tAt(tc, tr).z); addSparks(p.cx, p.cy - 4, "#ccc", 5); } checkWin(); refreshMaybe(); }, pk);
    } else if (tgt.side !== u.side) {
      const o = calcShotOdds(u, tgt);
      if (rolled + o.mod >= o.dc && rolled > 4) {
        if (_rS) _rS.row.hits++;
        simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", u.weapon.damage);
        const _part = rollBodyPart(u._aiCallPart || (u.side === activeSide && isHumanTurn() ? calledBodyPart : "auto"), u, tgt, o);
        u._aiCallPart = null;
        if (_part === "miss") {
          fireTracer(u.col, u.row, tc, tr, "#aaa", () => { addFloat(tc, tr, "CALLED MISS", "#f2ede2"); checkWin(); refreshMaybe(); }, pk);
        } else {
          const _mor = getMoraleBonus(u, o.pct);
          let _totD = Math.max(2, (u.weapon.damage + (u.dmgBonus || 0) + _mor.dmg));
          fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
            _totD = applyBodyPartEffect(_part, tgt, u, _totD);
            damageUnit(tgt, _totD, u.name, u.weapon.display_name, u.colHex, u, "Bullet");
            if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
            checkWin(); refreshMaybe();
          }, pk);
        }
      } else {
        let stray = null;
        if (rolled <= 4) {
          const nearAlly = units.find((a) => a.side === u.side && a.id !== u.id && a.hp > 0 && hexDist(tgt.col, tgt.row, a.col, a.row) <= 2);
          const nearObs = hexNeighbors(tgt.col, tgt.row).find((h) => tAt(h.col, h.row).kind === 9 || tAt(h.col, h.row).kind === 3);
          stray = nearAlly ? { col: nearAlly.col, row: nearAlly.row } : nearObs;
        }
        if (!stray) {
          const line = hexLine(u.col, u.row, tc, tr);
          stray = (line.length >= 4 && (rolled % 2 === 0)) ? line[clamp(1 + (rolled % (line.length - 2)), 1, line.length - 2)] : (hexNeighbors(tc, tr)[rolled % hexNeighbors(tc, tr).length] || { col: tc, row: tr });
        }
        fireTracer(u.col, u.row, stray.col, stray.row, "#ff9b3b", () => {
          const by = unitAt(stray.col, stray.row);
          if (by && by.id !== u.id) {
            if (_rS) { _rS.row.strays++; _rS.stats.totals.strays++; }
            simRecWeapon(u.weapon.display_name, "strays", 1);
            const sd = Math.max(5, Math.round(u.weapon.damage * 0.7)); simRecWeapon(u.weapon.display_name, "dmg", sd);
            damageUnit(by, sd, u.name, "Stray Shot", "#ff9b3b", u, "Bullet");
            addFloat(stray.col, stray.row, by.side === u.side ? "FRIENDLY!" : "STRAY!", "#ff9b3b");
          } else if (damageTileProp(stray.col, stray.row, u.weapon.damage, "Bullet")) pushFeed(`${u.name} missed and smashed cover!`, "#c5b66e");
          else { const p = hexCenterWorld(stray.col, stray.row, tAt(stray.col, stray.row).z); addSparks(p.cx, p.cy - 4, "#aaa", 6); tAt(stray.col, stray.row).scorch = true; rebakePatch(stray.col, stray.row); pushFeed(`${u.name} missed ${tgt.name} (${o.pct}%)`, "#999"); addFloat(tc, tr, "MISS", "#f2ede2"); if (CH && !simActive) CH.maybeSpeak(u, "miss", { fog: tAt(tc, tr).fog, dark: tAt(tc, tr).dark }, turn, pushFeed, addFloat); }
          checkWin(); refreshMaybe();
        }, pk);
      }
    }
    if (u.ammo === 0) u.ammo = u.maxAmmo;
    if (tutStep === 1) setTutStep(2);
    if (broadcast) sendNet({ t: "atk", id: u.id, tx: tc, ty: tr, roll: rolled });
    focusTile(tc, tr); refreshMaybe();
  }
  function doItemOrRevive(u, tc, tr, broadcast) {
    if (!u.canItem) return;
    const adj = unitAt(tc, tr), idx = (u.items[selItemIdx] && u.itemUses[selItemIdx] > 0) ? selItemIdx : u.itemUses.findIndex((cnt, i) => u.items[i] && cnt > 0);
    if (adj && adj.side === u.side && adj.downed > 0 && !adj.looted && (adj.revivesUsed || 0) < 2 && hexDist(u.col, u.row, tc, tr) <= 1) {
      if (idx >= 0) u.itemUses[idx]--; u.canItem = false; adj.downed = 0; adj.revivesUsed = (adj.revivesUsed || 0) + 1; adj.hp = (idx >= 0 && u.items[idx].role === "heal") ? 10 : 5;
      u._simRevives = (u._simRevives || 0) + 1; grantSquadXp(u.side, 50, u, 'revive'); beep(540, 0.12, "sine"); pushFeed(`${u.name} revived ${adj.name}!`, "#52ff96"); if (CH && !simActive) CH.maybeSpeak(u, (u.crushId === adj.id || adj.crushId === u.id) ? "crush_save" : "revive", { allyName: adj.name, crushName: adj.name }, turn, pushFeed, addFloat); addFloat(adj.col, adj.row, `UP +${adj.hp} (${adj.revivesUsed}/2)`, "#52ff96");
    } else if (idx >= 0) {
      const it = u.items[idx]; u.canItem = false; u.itemUses[idx]--; beep(540, 0.12, "sine");
      if (it.role === "heal") { u.hp = Math.min(u.maxHp, u.hp + 12); u.poison = 0; pushFeed(`${u.name} used ${it.display_name} (+12 HP)`, "#52ff96"); addFloat(u.col, u.row, "+12 HP", "#52ff96"); }
      else { u.aimBuff += 3; u.moveRange += 3; invalidateReach(); pushFeed(`${u.name} popped ${it.display_name} (+15% Aim, +3 Move)`, "#21cbc2"); addFloat(u.col, u.row, "SURGE!", "#21cbc2"); }
    } else return;
    if (tutStep === 3) setTutStep(-1); if (broadcast) sendNet({ t: "itm", id: u.id, tx: tc, ty: tr }); refreshMaybe(); markDirty();
  }

  // Turn timer (MP) + hazards
  function startMpTimer() {
    if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    const pill = document.getElementById("mp-timer-pill");
    if (simActive || mode !== "net" || !mpTurnTimerSec || gameOver) { pill.classList.remove("show"); return; }
    mpTurnEnd = performance.now() + mpTurnTimerSec * 1000; pill.classList.add("show");
    mpTimerInterval = setInterval(() => {
      if (gameOver || mode !== "net") { clearInterval(mpTimerInterval); pill.classList.remove("show"); return; }
      const rem = Math.max(0, Math.ceil((mpTurnEnd - performance.now()) / 1000));
      pill.textContent = `TIMER ${rem}s`; pill.classList.toggle("low", rem <= 10);
      if (rem === 0 && activeSide === mySlot) { pushFeed("Time up! Turn ended.", "#d82d22"); endTurn(true); }
    }, 250);
  }
  function stopAllBackgroundLoops(keepAutoCrawl) {
    clearTimers();
    if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    if (!keepAutoCrawl) autoCrawl = false;
    liveSim = null;
  }
  function purgeUnusedCaches() {
    if (!BOOT || BOOT.allowPreload) return;
    const keep = new Set();
    if (tiles && tiles.length) {
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i].base) keep.add(window.RPT_ASSET_URL(tiles[i].base));
        if (tiles[i].ov) keep.add(window.RPT_ASSET_URL(tiles[i].ov));
      }
    }
    if (units && units.length) {
      for (let i = 0; i < units.length; i++) {
        if (units[i].sprite) keep.add(window.RPT_ASSET_URL(units[i].sprite));
        if (units[i].facIcon) keep.add(window.RPT_ASSET_URL(units[i].facIcon));
      }
    }
    Object.keys(IMG_CACHE).forEach((k) => { if (!keep.has(k)) { freeImgObj(IMG_CACHE[k]); delete IMG_CACHE[k]; } });
    Object.keys(STAMP_CACHE).forEach((k) => { if (!keep.has(k)) delete STAMP_CACHE[k]; });
    if (FX && FX.clearCache) FX.clearCache();
    if (SP && SP.clearCache) SP.clearCache();
  }
  function clearTimers() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (screenLoopTimer) { clearTimeout(screenLoopTimer); screenLoopTimer = null; }
    aiThinkEnd = 0; if (!simActive) document.getElementById("think-pill")?.classList.remove("show");
  }
  function tickHazardsRound() {
    const ignite = [], dirty = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = tAt(c, r); if (t.hz > 0 && t.hzTurns > 0 && --t.hzTurns === 0) { t.hz = 0; dirty.push([c, r]); continue; }
      if (t.hz === 1 && t.kind === 10) damageTileProp(c, r, 10, "Fire");
      if (t.hz === 1 && Math.random() < 0.08) { const dry = hexNeighbors(c, r).filter((n) => { const nt = tAt(n.col, n.row); return nt.hz === 0 && !nt.wall && nt.kind !== 7 && nt.kind !== 4 && nt.ov; }); if (dry.length) ignite.push(pick(dry)); }
    }
    ignite.forEach((n) => { const nt = tAt(n.col, n.row); nt.hz = 1; nt.hzTurns = 4; nt.scorch = true; dirty.push([n.col, n.row]); });
    dirty.forEach(([c, r]) => rebakePatch(c, r));
  }
  function endTurn(broadcast) {
    if (gameOver) return;
    clearTimers(); invalidateReach();
    activeSide = (activeSide + 1) % nFactions;
    squadComms[activeSide] = makeCommBucket();
    if (activeSide === 0) {
      turn++;
      if (turn > 2 && !dmgThisRound) {
        stagnationRounds++;
        if (stagnationRounds >= 2) {
          pushFeed(`STAGNANT ROUND (${stagnationRounds}t no blood) - campers lose focus!`, "#ff9b3b");
        }
      }
      dmgThisRound = false;
      tickHazardsRound(); recalcLightingAndFog(true); if (CH && !simActive && units.length) { const sp = units.find((x) => x.hp > 0); if (sp) CH.maybeSpeak(sp, "round", { weather: curWeather, dark: tAt(sp.col, sp.row)?.dark }, turn, pushFeed, addFloat); } }
    units.filter((u) => u.side === activeSide).forEach((u) => {
      if (u.downed > 0) { if (--u.downed === 0) { dropUnitLoadoutToHex(u); pushFeed(`${u.name} bled out!`, "#d82d22"); } return; }
      if (u.hp <= 0) return;
      const t = tAt(u.col, u.row);
      if (u.poison > 0) { u.poison--; damageUnit(u, 3, "Sump Tar", "Poison", "#8c44cc"); }
      if (t.hz === 1) damageUnit(u, 4, "Fire", "Burn", "#d9ff3b");
      if (t.hz === 3) {
        if (u.side === t.hzSide) { u.hp = Math.min(u.maxHp, u.hp + 3); u.acBuff = Math.max(u.acBuff, 2); addFloat(u.col, u.row, "+3 VINE", "#52ff96"); }
        else { damageUnit(u, 3, "Vine Trap", "Thorns", "#52ff96"); u.acDebuff = Math.max(u.acDebuff, 2); u.aimDebuff = Math.max(u.aimDebuff, 2); }
      }
      u.overwatch = false;
      if ((u.owCooldown || 0) > 0) u.owCooldown--;
      if ((u.nadeCooldown || 0) > 0) u.nadeCooldown--;
      if (turn > 1 && !u.movedThisTurn && !u.dealtDmgThisTurn) {
        u.campTurns = (u.campTurns || 0) + 1;
        if (u.campTurns >= 3) {
          u.aimDebuff = Math.min(4, (u.aimDebuff || 0) + 1);
          addFloat(u.col, u.row, "STAGNANT! -AIM", "#ff9b3b");
        }
      } else {
        u.campTurns = 0;
      }
      u.dealtDmgThisTurn = false;
      u.canMoveOrNade = true; u.canAttack = true; u.canItem = true; u.barkUsed = false;
      if (u.jamTurns > 0) { u.jamTurns--; if (u.jamTurns === 0) addFloat(u.col, u.row, 'UNJAMMED!', '#52ff96'); }
      if (u.legCrippled > 0) u.legCrippled--;
      if (u.armCrippled > 0) u.armCrippled--;
      const _legMult = (u.legCrippled > 0) ? 0.5 : 1;
      if (_legMult < 1 && u.pose === "running") { u.pose = "standing"; u.poseHeight = 6; }
      if (!u.movedLastTurn && u.pose === "running" && u.facId !== "modredites") { u.pose = "standing"; u.poseHeight = 6; }
      let _mom = 0;
      if ((u.pose === "running" || (u.isFeral && u.movedLastTurn)) && _legMult === 1) {
        _mom = 1 + ((Math.random() * Math.max(2, u.dex || 5)) | 0);
        addFloat(u.col, u.row, `MOMENTUM +${_mom}`, "#21cbc2");
      }
      u.momentumBonus = _mom;
      u.chargeBonus = 0;
      u.movedLastTurn = false;
      // Thermal affinity (-100 Cold Lover <-> +100 Fire Lover)
      const _tp = u.thermalPref || 0;
      let _thermMove = 0;
      const _isSnowWx = !!(curWeather && (curWeather.isSnow || curWeather.id === "blizzard" || curWeather.id === "sleet" || biomeId === "frozen"));
      if (_isSnowWx) {
        if (_tp <= -20) { _thermMove = Math.max(1, Math.round(Math.abs(_tp) / 30)); addFloat(u.col, u.row, `FROST BOOST +${_thermMove}`, "#89d4ff"); }
        else if (_tp >= 25) { _thermMove = -Math.max(1, Math.round(_tp / 35)); addFloat(u.col, u.row, `COLD SLOW ${_thermMove}`, "#ff9b3b"); }
      }
      const _nearFire = hexNeighbors(u.col, u.row).concat([{ col: u.col, row: u.row }]).some((h) => tAt(h.col, h.row)?.hz === 1);
      if (_nearFire) {
        if (_tp >= 25) { u.aimBuff = Math.min(5, (u.aimBuff || 0) + 1); addFloat(u.col, u.row, "WARMTH +AIM", "#ff9b3b"); }
        else if (_tp <= -25) {
          applyScaredSave(u, "con", 10 + Math.round(Math.abs(_tp) / 20), "flames");
          triggerAdrenal(u, "flight", "");
          if (CH && !simActive) CH.maybeSpeak(u, "flame_panic", {}, turn, pushFeed, addFloat);
        }
      }
      u.movedThisTurn = false;
      u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult * _legMult) + _mom + _thermMove);
      if (u.scared > 0 && --u.scared === 0) u.scaredStacks = 0;
      if (u.adrenalTurns > 0 && --u.adrenalTurns === 0) u.adrenalMode = "";
      u.acBuff = Math.max(0, u.acBuff - 2); u.acDebuff = Math.max(0, u.acDebuff - 1); u.aimDebuff = Math.max(0, u.aimDebuff - 1);
    });
    const first = units.find((u) => u.side === activeSide && u.hp > 0);
    selId = first ? first.id : null; selItemIdx = 0; if (first) focusTile(first.col, first.row);
    if (broadcast) sendNet({ t: "end" });
    checkWin(); refreshMaybe(); markDirty(); startMpTimer();
    if (!simActive && !gameOver && (isSpectating() || ((mode === "solo" || mode === "tut" || mode === "crawl") && activeSide > 0))) queueNextAiUnit(0);
  }

  function queueNextAiUnit(idx) {
    if (gameOver || simActive) return;
    const myMatch = matchId;
    if (units.some((x) => x.walkPath && x.walkPath.length >= 2)) {
      setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx); }, 90);
      return;
    }
    const aiUnits = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (idx >= aiUnits.length) { endTurn(false); return; }
    const u = aiUnits[idx]; selId = u.id; focusTile(u.col, u.row);
    aiRoll = d6();
    const BASE_THINK_MS = [0, 200, 600, 1100, 1600, 2300, 3000];
    const lagMult = gfxTier >= 3 ? 3.0 : gfxTier === 2 ? 2.2 : gfxTier === 1 ? 1.5 : 1.0;
    const waitMs = tsWait(Math.round((isSpectating() ? BASE_THINK_MS[aiRoll] : (180 + aiRoll * 90)) * lagMult), 70);
    aiThinkEnd = performance.now() + waitMs;
    if (isSpectating()) document.getElementById("bot-msg").textContent = `${u.name} rolling d6=${aiRoll} (${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"})...`;
    refreshUI(); markDirty();
    aiTimer = setTimeout(() => {
      if (matchId !== myMatch || gameOver) return;
      aiThinkEnd = 0; document.getElementById("think-pill")?.classList.remove("show");
      try { executeAiUnit(u, aiRoll); }
      catch (err) { dbgLog("ERR", `AI error (${u.name}): ${err.message}`, err.stack || ""); }
      const _wRem = (u._walkEndMs && u._walkEndMs > performance.now()) ? Math.min(1800, u._walkEndMs - performance.now() + 90) : 0;
      aiTimer = setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx + 1); }, Math.max(_wRem, tsWait(isSpectating() ? 780 : 300, 60)));
    }, waitMs);
  }

  function executeAiUnit(u, iqRoll) {
    if (!u || u.hp <= 0 || gameOver) return;
    const foes = units.filter((f) => f.side !== u.side && f.hp > 0); if (!foes.length) return;
    const comm = getComm(u.side);
    const nearAllies = units.filter((a) => a.side === u.side && a.id !== u.id && a.hp > 0 && hexDist(u.col, u.row, a.col, a.row) <= 7);
    const talkRatio = nearAllies.reduce((s, a) => s + clamp(1 - hexDist(u.col, u.row, a.col, a.row) / 9, 0.2, 1), 0);
    const hpPct = u.hp / Math.max(1, u.maxHp);
    const gId = (u.side === 0 && crawl?.goal?.id) || "";
    const smart = iqRoll >= 4 || talkRatio >= 1.2;
    const mildNoise = iqRoll <= 2;

    foes.sort((a, b) => hexDist(u.col, u.row, a.col, a.row) - hexDist(u.col, u.row, b.col, b.row));
    let tgt = foes[0];
    const focused = comm.focusId ? foes.find((f) => f.id === comm.focusId) : null;
    if (focused && (talkRatio >= 0.4 || smart)) tgt = focused;
    else if (smart) tgt = foes.slice().sort((a, b) => (a.hp - b.hp) * 1.4 + (hexDist(u.col, u.row, a.col, a.row) - hexDist(u.col, u.row, b.col, b.row)))[0];
    comm.focusId = tgt.id;

    const dTgtEarly = hexDist(u.col, u.row, tgt.col, tgt.row);
    const _isModOrViolent = (u.facId === "modredites" || gId === "violent");
    if (_isModOrViolent && !u.isFeral && dTgtEarly > 3) {
      if (u.pose === "crouching" || u.pose === "prone" || u.pose === "crawling") {
        u.pose = "running"; u.poseHeight = 7;
        u.moveRange = Math.max(u.moveRange, u.baseMove + 2);
        invalidateReach();
      }
      if (u.adrenalTurns <= 0 && nearAllies.length > 0 && Math.random() < 0.55) {
        triggerAdrenal(u, "fight", nearAllies[0].name);
        if (CH && !simActive) CH.maybeSpeak(u, "rage_charge", { allyName: nearAllies[0].name }, turn, pushFeed, addFloat);
      }
    }
    const healThreshold = gId === "violent" ? 0.45 : gId === "survive" ? 0.68 : 0.56;
    const healIdx = u.items.findIndex((x, i) => x && x.role === "heal" && u.itemUses[i] > 0);
    const viceIdx = u.items.findIndex((x, i) => x && x.role === "vice" && u.itemUses[i] > 0);
    if (hpPct <= healThreshold && u.canItem && healIdx >= 0) {
      selItemIdx = healIdx; doItemOrRevive(u, u.col, u.row, false);
    } else if (u.canItem && viceIdx >= 0 && dTgtEarly <= 14 && Math.random() < 0.45) {
      selItemIdx = viceIdx; doItemOrRevive(u, u.col, u.row, false);
    }

    const reach = getReach(u);
    // 2. Priority ally revive
    const downedAllies = units.filter((a) => a.side === u.side && a.downed > 0 && !a.looted && (a.revivesUsed || 0) < 2 && (!comm.reviveClaims[a.id] || comm.reviveClaims[a.id] === u.id));
    downedAllies.sort((a, b) => a.downed - b.downed);
    if (downedAllies.length && u.canItem && u.canMoveOrNade) {
      const da = downedAllies[0];
      const rSpot = hexNeighbors(da.col, da.row).find((n) => reach.dist[n.row * cols + n.col] <= u.moveRange);
      if (rSpot) {
        comm.reviveClaims[da.id] = u.id;
        if (rSpot.col !== u.col || rSpot.row !== u.row) doMove(u, rSpot.col, rSpot.row, false);
        doItemOrRevive(u, da.col, da.row, false);
        if (!simActive && nearAllies.length && Math.random() < 0.45) addFloat(u.col, u.row, "GOT YOU!", "#52ff96");
      } else if (!u.isFeral && u.nade?.color === "blue" && u.nadeUses > 0 && hexDist(u.col, u.row, da.col, da.row) <= 12) {
        const land = hexNeighbors(da.col, da.row).find((n) => !isBlockedTile(tAt(n.col, n.row)));
        if (land) { comm.reviveClaims[da.id] = u.id; detonateNade(u, land.col, land.row, u.nade, false); doItemOrRevive(u, da.col, da.row, false); }
      }
    }

    const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);
    // 3. Feral branch
    if (u.isFeral) {
      if (!u.barkUsed && dTgt <= 7) doBark(u, false);
      if (u.canMoveOrNade && reach.list.length) {
        const lootHex = reach.list.find((nd) => tAt(nd.col, nd.row).kind === 6 && hexDist(nd.col, nd.row, tgt.col, tgt.row) <= dTgt + 2);
        let best = lootHex || null, bd = 999;
        if (!best) for (const nd of reach.list) { const df = hexDist(nd.col, nd.row, tgt.col, tgt.row); if (df < bd) { bd = df; best = nd; } }
        if (best && (best.col !== u.col || best.row !== u.row)) doMove(u, best.col, best.row, false, false);
      }
      if (u.canAttack && (u.jamTurns || 0) === 0) {
        const adj = foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1);
        if (adj) doAttack(u, adj.col, adj.row, false);
        else { const dr = Math.max(5, Math.round(u.baseMove * 0.65)), dashR = getReach(u, dr); let db = null, dd = hexDist(u.col, u.row, tgt.col, tgt.row); for (const nd of dashR.list) { const df = hexDist(nd.col, nd.row, tgt.col, tgt.row); if (df < dd) { dd = df; db = nd; } } if (db) doMove(u, db.col, db.row, false, true); }
      }
      return;
    }

    // 4. Tactical grenade foreplay before moving/shooting
    if (u.canMoveOrNade && u.nade && u.nadeUses > 0 && (u.nadeCooldown || 0) === 0 && dTgt <= 12) {
      const nc = u.nade.color;
      const clusterHit = foes.some((f) => f.id !== tgt.id && hexDist(f.col, f.row, tgt.col, tgt.row) <= 1);
      const tgtCover = coverBonus(tgt.col, tgt.row, u.col, u.row) > 0;
      const nearExpl = hexNeighbors(tgt.col, tgt.row).some((h) => tAt(h.col, h.row).kind === 3 || tAt(h.col, h.row).kind === 9);
      let throwSpot = null;
      if (nc === "green") {
        const hurtAlly = nearAllies.find((a) => a.hp / Math.max(1, a.maxHp) < 0.72 && hexDist(u.col, u.row, a.col, a.row) <= 12);
        if (hurtAlly && dTgt <= 14) throwSpot = { col: hurtAlly.col, row: hurtAlly.row };
        else if (clusterHit || Math.random() < 0.55) throwSpot = { col: tgt.col, row: tgt.row };
      } else if (nc === "blue" && !tAt(tgt.col, tgt.row).wall) {
        if (tgt.hp <= 12 || dTgt <= 8 || Math.random() < 0.45) throwSpot = { col: tgt.col, row: tgt.row };
      } else if (clusterHit || tgtCover || nearExpl || Math.random() < (mildNoise ? 0.55 : 0.42)) {
        throwSpot = { col: tgt.col, row: tgt.row };
      }
      if (throwSpot && !(nc === "blue" && tAt(throwSpot.col, throwSpot.row).wall)) {
        comm.nadeSpots.push(throwSpot);
        detonateNade(u, throwSpot.col, throwSpot.row, u.nade, false);
        if (!simActive && nearAllies.length && Math.random() < 0.4) addFloat(u.col, u.row, "FRAG OUT!", u.nade.hex);
      }
    }

    // 5. Smart Move: never lose approach tiles on big 54x38 maps! Combine closest approach + tactical features + cover samples.
    if (u.canMoveOrNade && reach.list.length) {
      const goalSpot = (lastSoundPos && !hasLoS(u.col, u.row, tgt.col, tgt.row) && hexDist(u.col, u.row, tgt.col, tgt.row) > 22) ? lastSoundPos : tgt;
      let pool = reach.list;
      if (pool.length > 64) {
        const byDist = pool.slice().sort((a, b) => hexDist(a.col, a.row, goalSpot.col, goalSpot.row) - hexDist(b.col, b.row, goalSpot.col, goalSpot.row));
        const feats = pool.filter((nd) => { const tt = tAt(nd.col, nd.row); return tt.ladder || tt.kind === 11 || tt.ziplineTo || tt.kind === 13 || tt.bridge || tt.kind === 6; });
        const picked = byDist.slice(0, 24).concat(feats.slice(0, 16));
        for (let ri = 0; ri < 24; ri++) picked.push(pick(pool));
        pool = picked;
      }
      const cap = smart ? pool.length : Math.min(42, pool.length);
      let bc = u.col, br = u.row, best = -9999;
      for (let i = 0; i < cap; i++) {
        const nd = pool[i], t = tAt(nd.col, nd.row);
        let sc = W.scoreCombatTile({
          t: { z: t.z, kind: t.kind, hz: t.hz, sameSide: t.hzSide === u.side },
          distToFoe: hexDist(nd.col, nd.row, tgt.col, tgt.row),
          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
          foeNearDrop: hexNeighbors(tgt.col, tgt.row).some((h) => tAt(tgt.col, tgt.row).z - tAt(h.col, h.row).z >= 2),
          isLadder: !!(t.ladder || t.kind === 11),
          isBridge: !!t.bridge,
          targetZ: tAt(tgt.col, tgt.row).z,
          stagnation: stagnationRounds,
          campTurns: u.campTurns || 0,
          isCurTile: (nd.col === u.col && nd.row === u.row),
          isDoor: (t.kind === 13 || !!t.door),
          isZipline: !!t.ziplineTo,
          isJammed: (u.jamTurns || 0) > 0,
          thermalPref: u.thermalPref || 0,
          nearFire: hexNeighbors(nd.col, nd.row).some((h) => tAt(h.col, h.row)?.hz === 1),
          isRunning: u.pose === "running",
          isModredite: (u.facId === "modredites"),
          moveSteps: hexDist(u.col, u.row, nd.col, nd.row),
          hasLootDrop: !!(t.droppedLoot && t.droppedLoot.length),
          threatened: foes.some((f) => f.hp > 0 && hexDist(nd.col, nd.row, f.col, f.row) <= calcEffMaxRange(f, t.z) && hasLoS(f.col, f.row, nd.col, nd.row)),
          adrenalMode: u.adrenalMode || "",
          crushDist: u.crushId ? (() => { const cu = units.find((x) => x.id === u.crushId && x.hp > 0); return cu ? hexDist(nd.col, nd.row, cu.col, cu.row) : 99; })() : 99,
          distToSound: lastSoundPos ? hexDist(nd.col, nd.row, lastSoundPos.col, lastSoundPos.row) : null,
        });
        if (t.kind === 6) sc += 26;
        if (nearAllies.length && hexDist(nd.col, nd.row, nearAllies[0].col, nearAllies[0].row) <= 4) sc += 2.5;
        if (comm.nadeSpots.some((ns) => hexDist(nd.col, nd.row, ns.col, ns.row) <= 1)) sc -= 18;
        if (mildNoise) sc += (Math.random() - 0.5) * 3.5;
        if (sc > best) { best = sc; bc = nd.col; br = nd.row; }
      }
      if (bc !== u.col || br !== u.row) { W.recordChoice(combatLoop, `${u.id}:${bc},${br}`); doMove(u, bc, br, false); }
    }

    // 6. Focus-fire or blow barrels/cars beside foes
    // AI hook grapple up onto high perches (no climb check!)
    if (smart && u.canAttack && u.weapon && /breaching_hook|climbing_leash/i.test(String(u.weapon.id || u.weapon.display_name || "")) && tAt(u.col, u.row).z <= 2) {
      const highSpot = tiles.find((ht) => !isBlockedTile(ht) && ht.z >= tAt(u.col, u.row).z + 3 && hexDist(u.col, u.row, ht.col, ht.row) <= 9 && !unitAt(ht.col, ht.row) && hasLoS(u.col, u.row, ht.col, ht.row));
      if (highSpot) { doAttack(u, highSpot.col, highSpot.row, false); return; }
    }
    const _ledgeFoe = (smart && u.canAttack) ? foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1 && hexNeighbors(f.col, f.row).some((h) => tAt(f.col, f.row).z - tAt(h.col, h.row).z >= 2)) : null;
    if (_ledgeFoe) { doAttack(u, _ledgeFoe.col, _ledgeFoe.row, false); return; }
    if (smart && u.canAttack) {
      const boom = hexNeighbors(tgt.col, tgt.row).find((h) => { const ht = tAt(h.col, h.row); return (ht.kind === 3 || ht.kind === 9) && hexDist(u.col, u.row, h.col, h.row) <= calcEffMaxRange(u, ht.z) && hasLoS(u.col, u.row, h.col, h.row); });
      if (boom) { doAttack(u, boom.col, boom.row, false); return; }
    }
    if (u.canAttack) {
      const acp = getWeaponConeProfile(u.weapon);
      if (acp.halfDeg > 0 && u.weapon) {
        let bestSpot = null, bestCScore = -999;
        for (const f of foes) {
          if (f.hp <= 0 || hexDist(u.col, u.row, f.col, f.row) > Math.min(acp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(u, tAt(f.col, f.row).z))) continue;
          const wedge = getHexesInCone(u.col, u.row, f.col, f.row, acp.halfDeg, acp.mode === "shotgun" ? 8 : 14);
          let cSc = 0;
          for (const wh of wedge) {
            const wu = unitAt(wh.col, wh.row), wt = tAt(wh.col, wh.row);
            if (wu && wu.hp > 0) cSc += (wu.side !== u.side ? 10 : -14);
            if (wt.kind === 9 || wt.kind === 3) cSc += 5;
          }
          if (cSc > bestCScore) { bestCScore = cSc; bestSpot = f; }
        }
        if (bestSpot && bestCScore > 0) { doAttack(u, bestSpot.col, bestSpot.row, false); return; }
      }
      const shot = (tgt.hp > 0 && hexDist(u.col, u.row, tgt.col, tgt.row) <= calcEffMaxRange(u, tAt(tgt.col, tgt.row).z) && hasLoS(u.col, u.row, tgt.col, tgt.row))
        ? tgt
        : foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= calcEffMaxRange(u, tAt(f.col, f.row).z) && hasLoS(u.col, u.row, f.col, f.row));
      const _canAiOw = !!(u.hasOverwatch && (u.owCooldown || 0) === 0 && u.canAttack && u.weapon && stagnationRounds === 0 && (u.movedThisTurn || dTgt <= 10));
      if (shot) {
        if (smart && _canAiOw && tAt(u.col, u.row).z >= tAt(shot.col, shot.row).z + 2 && Math.random() < 0.35) {
          enterOverwatch(u);
        } else doAttack(u, shot.col, shot.row, false);
      } else if (_canAiOw) {
        enterOverwatch(u);
      }
    }
    // Smart AI stance selection
    if (!u.isFeral && u.hp > 0) {
      const _oldP = u.pose;
      const myZ = tAt(u.col, u.row).z, fZ = tAt(tgt.col, tgt.row).z, curD = hexDist(u.col, u.row, tgt.col, tgt.row);
      const _keepRun = (u.pose === "running" && (curD > calcEffMaxRange(u, fZ) || u.facId === "modredites"));
      if (hpPct < 0.30 && u.facId !== "modredites") { u.pose = "crawling"; u.poseHeight = 1; }
      else if (u.weapon?.role === "sniper" && myZ >= fZ + 2 && hasLoS(u.col, u.row, tgt.col, tgt.row)) { u.pose = "prone"; u.poseHeight = 2; }
      else if (_keepRun) { u.pose = "running"; u.poseHeight = 7; }
      else if (hpPct < 0.60 || (coverBonus(u.col, u.row, tgt.col, tgt.row) > 0 && curD <= calcEffMaxRange(u, fZ))) { u.pose = "crouching"; u.poseHeight = 4; }
      else { u.pose = "standing"; u.poseHeight = 6; }
      if (u.pose !== _oldP) simRecStat("poses", 1);
    }
  }

  function checkWin() {
    if (gameOver) return;
    const aliveSides = new Set(units.filter((u) => u.hp > 0).map((u) => u.side));
    if (aliveSides.size > 1) return;
    gameOver = true; if (simActive) return;
    clearTimers(); if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    const winSide = Array.from(aliveSides)[0], winner = units.find((u) => u.side === winSide);
    const msg = winner ? `${winner.facName} holds the Cone!` : "Mutual wipeout!";
    pushFeed(msg, "#d9ff3b");
    if (mode === "screen") { document.getElementById("bot-msg").textContent = `${msg} Next skirmish in 4s...`; screenLoopTimer = setTimeout(() => { if (mode === "screen") startScreensaver(); }, tsWait(4200, 500)); return; }
    if (mode === "crawl" && autoCrawl) {
      if (winSide === 0 && crawl?.goal?.id === "violent") pushFeed(W.violentAffirmation(1, true), "#d82d22");
      document.getElementById("bot-msg").textContent = `${msg} Auto-Runner returning to map...`;
      screenLoopTimer = setTimeout(() => { if (autoCrawl) finishCrawlBattle(winSide === 0); }, tsWait(2800, 400));
      return;
    }
    const bar = document.getElementById("post-battle-bar"), btn = document.getElementById("pb-btn");
    document.getElementById("pb-text").textContent = msg;
    if (mode === "crawl") { btn.textContent = winSide === 0 ? "Collect Loot & Return" : "Limp Back to Map"; btn.onclick = () => finishCrawlBattle(winSide === 0); }
    else { btn.textContent = "Back to Menu"; btn.onclick = () => { bar.classList.remove("show"); openMenu("play"); }; }
    bar.classList.add("show");
  }
  const refreshMaybe = () => { if (!simActive) refreshUI(); };

  function setTutStep(step) {
    tutStep = step; const nm = getActiveUnit()?.name || "your unit";
    const msgs = [`Tutorial 1/4: Click a teal hex to move ${nm}.`, `Tutorial 2/4: Click a red foe to shoot, or step beside them for melee.`, `Tutorial 3/4: Press [2] Grenade (or Bark for beasts).`, `Tutorial 4/4: Press [3] Item, then E to end turn.`];
    document.getElementById("btn-skip-tut").style.display = step >= 0 ? "inline-block" : "none";
    if (step >= 0) document.getElementById("bot-msg").textContent = msgs[step];
  }

  function computeBestSnapTarget(sel) {
    if (!autoSnapTarget || !sel || sel.isFeral || !sel.weapon || !isHumanTurn()) { snappedTarget = null; return null; }
    let best = null, bestSc = -999;
    for (let i = 0; i < units.length; i++) {
      const f = units[i];
      if (f.side === sel.side || f.hp <= 0) continue;
      const d = hexDist(sel.col, sel.row, f.col, f.row);
      if (d > calcEffMaxRange(sel, tAt(f.col, f.row).z) || !hasLoS(sel.col, sel.row, f.col, f.row)) continue;
      const o = calcShotOdds(sel, f);
      const sc = o.pct - d * 2 + (f.hp <= sel.weapon.damage ? 20 : 0);
      if (sc > bestSc) { bestSc = sc; best = { col: f.col, row: f.row, pct: o.pct }; }
    }
    snappedTarget = best;
    return best;
  }
  function buildItemTipBody(it) {
    if (!it) return "Empty slot.";
    if (it.color) return `${it.desc || "Tactical grenade."} (1-turn arm cooldown).`;
    const parts = [];
    if (it.damage) parts.push(`DMG ${it.damage}`);
    if (it.role === "sniper" || it.role === "gun") parts.push(`Range ${getWeaponClassRange(it)}`);
    else if (it.range && it.range > 1) parts.push(`Range ${it.range}`);
    if (it.knockback) parts.push("Knockback");
    if (it.flaw) parts.push(`Flaw: ${it.flaw.label}`);
    if (it.description) parts.push(it.description);
    return parts.join(" | ") || "Field equipment.";
  }
  function buildCanvasHoverTip() {
    if (!hover || !tiles.length || !inB(hover.col, hover.row)) return null;
    const t = tAt(hover.col, hover.row);
    const u = unitAt(hover.col, hover.row);
    if (u) {
      const pDef = getPoseDef(u);
      const tp = u.thermalPref || 0;
      const thTxt = Math.abs(tp) >= 20 ? (tp > 0 ? `Pyro +${tp}` : `Frost ${tp}`) : "Thermal 0";
      const crTxt = u.crushName ? ` | Crush: ${u.crushName.split(" ")[0]}` : "";
      const wTxt = u.isFeral ? (u.naturalAtk?.display_name || "Feral") : `${u.weapon ? u.weapon.display_name : "Unarmed"}${u.weapon?.flaw ? " [" + u.weapon.flaw.label + "]" : ""}`;
      return {
        title: `${u.name} (${u.facName})`,
        tag: `LV ${u.level || 1}`,
        body: `${u.species}, ${u.personality}. HP ${u.hp}/${u.maxHp}, AC ${u.ac}, ${pDef.label} ${pDef.height}/7, REV ${u.revivesUsed || 0}/2, ${thTxt}${crTxt}. Gear: ${wTxt}.`
      };
    }
    const mp = TILE_PROPS[t.mat] || TILE_PROPS.concrete;
    const names = ["Ground", "Wall", "Vaster Crate (+4/+5 AC)", "Explosive Drum", "Acid Pool", "Ramp", "Loot Cache", "Deep Water", "Rubble", "Wrecked Car (2x2 Boom)", "Tall Tree", "Steel Ladder (6Z fast)", "Climbable Tree Trunk", "Door (blocks LoS shut, OW on open)"];
    const lbl = t.bridge ? "Skywalk Bridge" : (t.ziplineTo ? "Zipline Anchor" : (names[t.kind] || mp.label));
    const dropTxt = (t.droppedLoot && t.droppedLoot.length) ? ` Loot on hex: ${t.droppedLoot.map((x) => x.display_name || x.name).join(", ")}.` : "";
    return {
      title: `${lbl} (${hover.col},${hover.row})`,
      tag: `Z${t.z}`,
      body: `Material: ${mp.label} (Move Cost ${t.moveCost || 1}${t.puddle ? ", Wet Puddle" : ""}). Fog ${t.fog || 0}/7, Dark ${t.dark || 0}/7. Fire smoke factor: +${mp.fireFog} fog.${dropTxt}`
    };
  }
  function refreshUI() {
    if (simActive) return;
    const sel = getActiveUnit(), human = isHumanTurn();
    document.getElementById("turn-banner").textContent = `TURN ${turn} · ${isSpectating() ? "SPECTATE AI" : `FACTION ${activeSide + 1}`}${mode === "net" ? ` (P${mySlot + 1})` : ""}`;
    document.getElementById("btn-possess").classList.toggle("show", !gameOver && isSpectating());
    document.getElementById("btn-end").disabled = !human;
    const _owBtn = document.getElementById("btn-overwatch"); if (_owBtn && sel) { const _owCd = sel.owCooldown || 0; const okOw = human && !sel.isFeral && !!sel.hasOverwatch && sel.canAttack && _owCd === 0; _owBtn.disabled = !okOw; _owBtn.textContent = sel.overwatch ? "[O] OW ARMED" : _owCd > 0 ? `[O] OW CD:${_owCd}` : sel.hasOverwatch ? "[O] Overwatch" : "[O] OW (LV 3+)"; _owBtn.classList.toggle("ow-on", !!sel.overwatch); }
    const _snBtn = document.getElementById("btn-snap-toggle"); if (_snBtn) { _snBtn.classList.toggle("is-on", autoSnapTarget); _snBtn.textContent = autoSnapTarget ? "SNAP: ON" : "SNAP: OFF"; }
    const tp = document.getElementById("time-pill"); if (tp) { tp.style.display = "inline-block"; tp.textContent = `${String(gameHour).padStart(2, "0")}:00 ${gameHour >= 20 || gameHour <= 5 ? "NIGHT" : gameHour <= 7 || gameHour >= 17 ? "DUSK" : "DAY"}`; }
    const wp = document.getElementById("weather-pill");
    if (wp && curWeather) { wp.style.display = "inline-block"; wp.textContent = `${curWeather.label.toUpperCase()} · ${curWeather.pressure} ${curWeather.mb}mb`; }
    // Fallout-Shelter Mobile Bottom Dock sync
    const sdName = document.getElementById("sd-name"), sdHp = document.getElementById("sd-hp"), sdImg = document.getElementById("sd-img");
    if (sel && sdName) {
      sdName.textContent = sel.name; sdHp.textContent = `${sel.hp}/${sel.maxHp}`;
      sdImg.src = sel.sprite || ""; sdImg.style.display = sel.sprite ? "block" : "none";
      const sdRos = document.getElementById("sd-roster");
      if (sdRos) {
        sdRos.innerHTML = units.filter((u) => u.side === activeSide && u.hp > 0).map((u) => {
          const ap = (u.canMoveOrNade ? 1 : 0) + (u.canAttack ? 1 : 0) + (u.canItem ? 1 : 0);
          return `<button type="button" class="sd-pip-btn${u.id === selId ? " sel" : ""}${ap === 0 ? " spent" : ""}" data-sdu="${u.id}">${u.sprite ? `<img src="${esc(u.sprite)}" alt="" />` : ""}${ap > 0 ? `<span class="sd-ap-dot"></span>` : ""}</button>`;
        }).join("");
        sdRos.querySelectorAll("[data-sdu]").forEach((b) => { b.onclick = () => { selId = b.dataset.sdu; selItemIdx = 0; invalidateReach(); const uu = getActiveUnit(); if (uu) focusTile(uu.col, uu.row); refreshUI(); markDirty(); }; });
      }
      const noAp = !sel.canMoveOrNade && !sel.canAttack && !sel.canItem;
      const moreAp = units.some((u) => u.side === activeSide && u.id !== sel.id && u.hp > 0 && (u.canMoveOrNade || u.canAttack || u.canItem));
      const mTab = document.getElementById("mob-tab");
      if (mTab) { mTab.classList.toggle("pulse", human && noAp && moreAp); mTab.textContent = (human && noAp && !moreAp) ? "DONE" : "NEXT"; }
      const sAtk = document.getElementById("sd-atk"), sNad = document.getElementById("sd-nade"), sItm = document.getElementById("sd-itm"), sEnd = document.getElementById("mob-end");
      if (sAtk) { sAtk.disabled = document.getElementById("btn-atk").disabled; sAtk.textContent = sel.isFeral ? "BITE" : "ATK"; sAtk.classList.toggle("on", actionMode === "primary"); }
      if (sNad) { sNad.disabled = document.getElementById("btn-nade").disabled; sNad.textContent = sel.isFeral ? sel.vocal.slice(0, 4) : "NADE"; sNad.classList.toggle("on", actionMode === "nade"); }
      if (sItm) { sItm.disabled = document.getElementById("btn-itm").disabled; sItm.classList.toggle("on", actionMode === "item"); }
      if (sEnd) sEnd.disabled = !human;
    }


    const nudge = document.getElementById("tab-nudge");
    if (human && sel && !sel.canMoveOrNade && !sel.canAttack && !sel.canItem) {
      const more = units.some((u) => u.side === activeSide && u.id !== sel.id && u.hp > 0 && (u.canMoveOrNade || u.canAttack || u.canItem));
      nudge.textContent = more ? `0 actions left on ${sel.name} - press TAB for next squadmate` : `Squad spent - press E to End Turn`;
      nudge.classList.add("show");
    } else nudge.classList.remove("show");

    if (sel) {
      const imgEl = document.getElementById("act-img"); imgEl.src = sel.sprite || ""; imgEl.style.display = sel.sprite ? "block" : "none";
      document.getElementById("act-name").textContent = sel.name;
      document.getElementById("act-sub").textContent = `${sel.species} · LV ${sel.level || 1}${sel.isBoss ? " BOSS" : ""} · ${sel.personality}`;
      const facEl = document.getElementById("act-fac"); const _fidTip = N && N.normalizeFacId ? N.normalizeFacId(sel.facId) : sel.facId; facEl.setAttribute("data-tip", "fac_" + _fidTip); const _afIcon = sel.facIcon || getFacIcon(sel.facId); facEl.innerHTML = `${_afIcon ? `<img class="fac-badge-xs" src="${esc(_afIcon)}" alt="" />` : ""}${esc(sel.facName)}`; facEl.style.background = sel.colHex;
      document.getElementById("act-hp-fill").style.width = `${clamp((sel.hp / sel.maxHp) * 100, 0, 100)}%`;
      document.getElementById("act-hp-txt").textContent = `HP ${sel.hp}/${sel.maxHp}`;
      document.getElementById("act-elev").textContent = `Z${tAt(sel.col, sel.row).z}`;
      document.getElementById("act-xp").textContent = `${sel.xp || 0}/${xpNeededForNextLevel(sel.level || 1)} XP`;
      const _pDef = getPoseDef(sel); document.getElementById("act-stats").innerHTML = `<span class="st-tag" data-tip="stat_str">STR ${sel.str}</span><span class="st-tag" data-tip="stat_dex">DEX ${sel.dex}</span><span class="st-tag" data-tip="stat_con">CON ${sel.con}</span><span class="st-tag" data-tip="stat_ac">AC ${Math.max(4, sel.ac + sel.acBuff - sel.acDebuff + _pDef.ac)}</span>${sel.isFeral ? "" : `<button type="button" id="btn-pose-chip" data-tip="pose_${_pDef.id}" class="pose-chip${_pDef.height <= 2 ? " is-prone" : _pDef.height <= 4 ? " is-low" : ""}" title="Cycle pose [P]">${_pDef.label} ${_pDef.height}/7</button>`}`; const _tPref = sel.thermalPref || 0; if (Math.abs(_tPref) >= 20) { const _tpEl = document.createElement("span"); _tpEl.className = "st-tag"; _tpEl.style.background = _tPref > 0 ? "#ff9b3b" : "#89d4ff"; _tpEl.textContent = _tPref > 0 ? `PYRO +${_tPref}` : `FROST ${_tPref}`; _tpEl.setAttribute("data-tip", _tPref > 0 ? "therm_pyro" : "therm_frost"); document.getElementById("act-stats").appendChild(_tpEl); }
      document.getElementById("btn-pose-chip")?.addEventListener("click", () => { if (isHumanTurn()) cycleUnitPose(sel); });
      const tags = [];
      if (sel.aimBuff > 0) tags.push(`<span class="st-tag good" data-tip="st_aim_up">+${sel.aimBuff * 5}% AIM</span>`);
      if (sel.aimDebuff > 0) tags.push(`<span class="st-tag bad" data-tip="st_aim_dn">-${sel.aimDebuff * 5}% AIM</span>`);
      if (sel.acBuff > 0) tags.push(`<span class="st-tag good" data-tip="st_ac_up">+${sel.acBuff} AC</span>`);
      if (sel.acDebuff > 0) tags.push(`<span class="st-tag bad" data-tip="st_ac_dn">-${sel.acDebuff} AC</span>`);
      if (sel.poison > 0) tags.push(`<span class="st-tag bad" data-tip="st_poison">POISON ${sel.poison}T</span>`);
      if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad" data-tip="st_scared">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);
      if (sel.jamTurns > 0) tags.push(`<span class="st-tag bad" data-tip="st_jam">JAMMED (${sel.jamTurns}T)</span>`);
      if (sel.legCrippled > 0) tags.push(`<span class="st-tag bad" data-tip="st_leg">LEG CRIPPLE</span>`);
      if (sel.armCrippled > 0) tags.push(`<span class="st-tag bad" data-tip="st_arm">ARM NO-NADE</span>`);
      tags.push(`<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}" data-tip="stat_rev">REV ${sel.revivesUsed || 0}/2</span>`);
      if (sel.crushName) { const _cd = getCrushDist(sel); tags.push(`<span class="st-tag${_cd <= 2 ? " good" : ""}" data-tip="st_crush">&lt;3 ${esc(sel.crushName.split(" ")[0])}${_cd <= 2 ? " (+)" : ""}</span>`); }
      if (sel.adrenalTurns > 0) tags.push(`<span class="st-tag good" data-tip="${sel.adrenalMode === "fight" ? "st_fight" : "st_flight"}">${sel.adrenalMode === "fight" ? "FIGHT" : "FLIGHT"} SURGE</span>`);
      if (sel.dmgBonus > 0) tags.push(`<span class="st-tag good" data-tip="st_dmg">+${sel.dmgBonus} DMG</span>`);
      if (sel.resists) Object.entries(sel.resists).forEach(([rk, rv]) => { if (rv > 0) tags.push(`<span class="st-tag" data-tip="res_${rk.toLowerCase().slice(0, 4)}">${rk.slice(0, 4).toUpperCase()} ${Math.round(rv * 100)}%</span>`); });
      document.getElementById("act-status").innerHTML = tags.join("");
      const gl = (it, x) => `<div class="gear-line" data-tip-title="${esc(it?.display_name || "Unarmed")}" data-tip-tag="${esc(it?.role || "GEAR")}" data-tip-body="${esc(buildItemTipBody(it))}">${it?.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<span>${esc(it?.display_name || "Unarmed")} ${x || ""}</span></div>`;
      if (sel.isFeral) {
        document.getElementById("act-gear").innerHTML = gl(sel.naturalAtk, `(${sel.naturalAtk.damage} dmg)`) + `<div class="gear-line"><span>${esc(sel.vocal)}: -${sel.barkPower} AC (7 hex)</span></div>`;
        document.getElementById("act-items-bar").innerHTML = "";
      } else {
        document.getElementById("act-gear").innerHTML = gl(sel.weapon, sel.weapon ? `(${sel.ammo}/${sel.maxAmmo})${sel.weapon.flaw ? ` [${sel.weapon.flaw.label}]` : ""}` : "") + gl(sel.melee, sel.melee ? `(${sel.melee.damage + (sel.dmgBonus || 0)} dmg)` : "");
        document.getElementById("act-items-bar").innerHTML = sel.items.map((it, idx) => {
          const ok = it && sel.itemUses[idx] > 0;
          return `<button type="button" class="itm-slot${idx === selItemIdx ? " sel" : ""}" data-islot="${idx}" data-tip-title="${esc(it ? (it.display_name || it.name) : "Empty Slot")}" data-tip-tag="${esc(it ? (it.role || "ITEM") : "")}" data-tip-body="${esc(buildItemTipBody(it))}" ${!ok ? "disabled" : ""}>${it?.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<span>${esc(it ? N.shortItemLabel(it.display_name) : "Empty")}</span></button>`;
        }).join("");
        document.querySelectorAll("[data-islot]").forEach((b) => { b.onclick = () => { selItemIdx = Number(b.dataset.islot); setActionMode("item"); refreshUI(); }; });
      }
      document.getElementById("act-ap-label").textContent = `${(sel.canMoveOrNade ? 1 : 0) + (sel.canAttack ? 1 : 0) + (sel.canItem ? 1 : 0)} LEFT`;
      const bAtk = document.getElementById("btn-atk"), bNad = document.getElementById("btn-nade"), bItm = document.getElementById("btn-itm");
      bAtk.textContent = sel.isFeral ? "[1] Bite / Dash" : "[1] Shoot / Hit"; bAtk.disabled = !human || !sel.canAttack;
      if (sel.isFeral) { bNad.textContent = sel.barkUsed ? `[2] ${sel.vocal} (USED)` : `[2] ${sel.vocal}`; bNad.style.background = sel.colHex; bNad.style.color = "#080807"; bNad.disabled = !human || sel.barkUsed; }
      else { const _nCd = sel.nadeCooldown || 0; bNad.textContent = (!sel.nade || sel.nadeUses <= 0) ? "[2] No Nade" : _nCd > 0 ? `[2] ${sel.nade.name} (CD:${_nCd})` : `[2] ${sel.nade.name} (${sel.nadeUses})`; bNad.style.background = (sel.nade && sel.nadeUses > 0 && _nCd === 0) ? sel.nade.hex : ""; bNad.style.color = (sel.nade && (sel.nade.color === "red" || sel.nade.color === "black") && _nCd === 0) ? "#fff" : "#080807"; bNad.disabled = !human || !sel.canMoveOrNade || !sel.nade || sel.nadeUses <= 0 || _nCd > 0;
      bNad.setAttribute("data-tip", sel.nade ? ("nade_" + sel.nade.color) : "act_nade"); }
      const hasAny = sel.items.some((it, i) => it && sel.itemUses[i] > 0), adjDown = units.some((a) => a.side === sel.side && a.downed > 0 && !a.looted && hexDist(sel.col, sel.row, a.col, a.row) <= 1);
      bItm.textContent = adjDown ? "[3] Revive Pal" : (hasAny ? "[3] Use Item" : "[3] No Items"); bItm.disabled = !human || !sel.canItem || (!hasAny && !adjDown);
    }
    document.getElementById("pip-mov").className = `pip${sel && sel.canMoveOrNade ? " on" : ""}`;
    document.getElementById("pip-atk").className = `pip${sel && sel.canAttack ? " on" : ""}`;
    document.getElementById("pip-itm").className = `pip${sel && sel.canItem ? " on" : ""}`;
    document.getElementById("alive-count").textContent = `${units.filter((u) => u.hp > 0).length} UP`;
    document.getElementById("roster").innerHTML = units.map((u) => {
      const dead = u.hp <= 0 && u.downed <= 0, ic = u.sprite ? `<img src="${esc(u.sprite)}" alt="" />` : `<div style="width:32px;height:32px;background:${u.colHex};"></div>`;
      return `<div data-tip="roster_unit" class="unit-row${u.id === selId ? " sel" : ""}${u.downed > 0 ? " down" : ""}${dead ? " dead" : ""}" data-uid="${u.id}">${ic}<div style="min-width:0;flex:1;"><div style="color:${u.colHex};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${(u.facIcon || getFacIcon(u.facId)) ? `<img class="fac-badge-xs" src="${esc(u.facIcon || getFacIcon(u.facId))}" alt="" />` : ""}${u.id === selId ? "> " : ""}${esc(u.name)}${u.looted ? " [X]" : ""}</div><div style="font-size:9px;color:#ccc;">${dead ? (u.looted ? "LOOTED" : "DEAD") : u.downed > 0 ? `DOWN (${u.downed}t)` : `HP ${u.hp}/${u.maxHp} · LV${u.level || 1}`}</div></div></div>`;
    }).join("");
    document.querySelectorAll("[data-uid]").forEach((r) => { r.onclick = () => { const u = units.find((x) => x.id === r.dataset.uid); if (u && (u.hp > 0 || u.downed > 0)) { if (u.side === activeSide && u.hp > 0) { selId = u.id; selItemIdx = 0; invalidateReach(); } focusTile(u.col, u.row); refreshUI(); markDirty(); } }; });
    document.getElementById("m-resume").style.display = tiles.length && !gameOver ? "inline-block" : "none";
    document.getElementById("btn-world-toggle").style.display = (crawl && mode === "crawl") ? "inline-block" : "none";
  }

  // Render + Passive FPS Auto-Scaler
  function resizeCanvas() {
    const st = cv.parentElement; if (!st) return;
    const _dprBase = gfxTier >= 3 ? 0.85 : (gfxTier >= 2 || manualLow) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    dpr = BOOT ? Math.min(BOOT.dprCap, _dprBase) : _dprBase;
    viewW = Math.max(320, st.clientWidth); viewH = Math.max(240, st.clientHeight);
    cv.width = Math.round(viewW * dpr); cv.height = Math.round(viewH * dpr); markDirty();
  }
  let _potatoSuggested = false;
function updateFps(tNow) {
    fpsFrames++; if (tNow - fpsTimer < 1000) return;
    fpsAvg = Math.round(fpsAvg * 0.4 + fpsFrames * 0.6); fpsFrames = 0; fpsTimer = tNow;
    const isPotato = !!window.RPT_POTATO_MODE || gfxTier >= 3;
    if (!isPotato && tNow > fpsBootGrace && fpsAvg < 16) {
      lowStreak++;
      if (lowStreak >= 5 && !_potatoSuggested) {
        _potatoSuggested = true;
        pushFeed("Low FPS detected. Click FPS badge to reload in Potato 64px mode.", "#d9ff3b");
      }
    } else if (fpsAvg > 28) {
      lowStreak = 0;
    }
    const pill = document.getElementById("btn-fps");
    if (!pill) return;
    const tag = isPotato ? "POTATO" : (gfxModePref || (gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "FULL")).toUpperCase();
    pill.textContent = `FPS ${fpsAvg} ${tag}`;
    pill.classList.toggle("low", isPotato || gfxTier >= 2);
  }
  function drawUnit(u, tNow) {
    const pos = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    let mv = false, hopY = 0;
    if (window.RPT_POTATO_MODE || gfxTier >= 3) {
      u.walkPath = null; u.drawX = pos.cx; u.drawY = pos.cy;
    } else if (u.walkPath && u.walkPath.length >= 2) {
      mv = true;
      const a = u.walkPath[u.walkSeg], b = u.walkPath[u.walkSeg + 1];
      const _wDt = u._walkLastMs ? Math.min(80, Math.max(8, tNow - u._walkLastMs)) : 16; u._walkLastMs = tNow; u.walkT += (_wDt / 135) * Math.min(2.6, timeScale);
      if (u.walkT >= 1) {
        u.walkSeg++; u.walkT = 0;
        if (u.walkSeg >= u.walkPath.length - 1) {
          u.walkPath = null; u.drawX = pos.cx; u.drawY = pos.cy; mv = false;
        }
      }
      if (u.walkPath) {
        const p0 = u.walkPath[u.walkSeg], p1 = u.walkPath[u.walkSeg + 1];
        u.drawX = p0.x + (p1.x - p0.x) * u.walkT;
        u.drawY = p0.y + (p1.y - p0.y) * u.walkT;
        hopY = -Math.round(Math.sin(u.walkT * Math.PI) * 4);
      }
    } else {
      const dx = pos.cx - u.drawX, dy = pos.cy - u.drawY;
      mv = Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4;
      if (mv) { const _mvSp = Math.min(0.92, (gfxTier >= 2 ? 0.5 : 0.28) * timeScale); u.drawX += dx * _mvSp; u.drawY += dy * _mvSp; }
      else { u.drawX = pos.cx; u.drawY = pos.cy; }
    }

    const isSel = u.id === selId && u.hp > 0;
    const isAllySide = (!isSpectating() && mode !== "hotseat") ? (u.side === 0) : (u.side === activeSide);
    const bob = (isSel && gfxTier === 0 && !manualLow && !mv) ? Math.round(Math.sin(tNow * 0.007) * 2) : 0;
    const x = Math.round(u.drawX), y = Math.round(u.drawY);

    // Distinct Friend / Foe / Selected hex floor rings!
    hexPath(ctx, x, y, isSel ? RX - 1.5 : RX - 3.5, isSel ? RY - 1 : RY - 2.5);
    if (isSel) { ctx.fillStyle = "rgba(217,255,59,0.34)"; ctx.fill(); }
    else if (u.hp > 0) { ctx.fillStyle = isAllySide ? "rgba(33,203,194,0.14)" : "rgba(216,45,34,0.16)"; ctx.fill(); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : isAllySide ? (u.side === activeSide ? "#21cbc2" : u.colHex) : "#d82d22";
    ctx.lineWidth = isSel ? 3 : isAllySide ? 2 : 1.8;
    ctx.stroke();
    if (isSel) {
      hexPath(ctx, x, y, RX - 4.5, RY - 4);
      ctx.strokeStyle = "#080807"; ctx.lineWidth = 1.4; ctx.stroke();
    }

    const _pH = (u.poseHeight || 6); const sz = isSel ? 30 : 25, _poseDrop = _pH <= 2 ? 7 : _pH <= 4 ? 3 : 0, sy = y - sz + 7 + bob + hopY + _poseDrop;
    ctx.fillStyle = u.looted ? "#262626" : u.downed > 0 ? "#4a0b0b" : "#080807";
    ctx.fillRect(Math.round(x - sz / 2 - 2), Math.round(sy - 2), sz + 4, sz + 4);
    const im = getImg(u.sprite, false); ctx.imageSmoothingEnabled = false;
    if (im && im.complete && im.naturalWidth > 0) { if (u.looted) ctx.globalAlpha = 0.45; ctx.drawImage(im, Math.round(x - sz / 2), Math.round(sy), sz, sz); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = u.colHex; ctx.fillRect(Math.round(x - sz / 2), Math.round(sy), sz, sz); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.colHex; ctx.lineWidth = isSel ? 2.4 : 1.6;
    ctx.strokeRect(Math.round(x - sz / 2 - 1.5), Math.round(sy - 1.5), sz + 3, sz + 3);

    // Real 32x32 Faction UI Badge pinned cleanly on portrait top-left corner!
    const fUrl = u.facIcon || getFacIcon(u.facId);
    if (fUrl) {
      const fim = getImg(fUrl, false);
      if (fim && fim.complete && fim.naturalWidth > 0) {
        const bSz = isSel ? 13 : 11;
        const bx = Math.round(x - sz / 2 - 4), by = Math.round(sy - 4);
        ctx.fillStyle = "#080807"; ctx.fillRect(bx - 1, by - 1, bSz + 2, bSz + 2);
        ctx.drawImage(fim, bx, by, bSz, bSz);
      }
    }
    if (u.overwatch && u.hp > 0) { ctx.fillStyle = "#21cbc2"; ctx.fillRect(Math.round(x + sz / 2 - 12), Math.round(sy - 4), 15, 9); ctx.fillStyle = "#080807"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.fillText("OW", Math.round(x + sz / 2 - 4), Math.round(sy + 3)); ctx.textAlign = "left"; }
    if (u.looted) { ctx.strokeStyle = "#d82d22"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, sy + 2); ctx.lineTo(x + 10, sy + sz - 2); ctx.stroke(); }
    else if (u.downed > 0) { ctx.fillStyle = "#d82d22"; ctx.fillRect(x - 14, sy - 10, 28, 8); ctx.fillStyle = "#fff"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.fillText(`DN${u.downed}`, x, sy - 3); ctx.textAlign = "left"; }
    else if (u.hp > 0) { ctx.fillStyle = "#080807"; ctx.fillRect(x - 13, sy - 6, 26, 4); ctx.fillStyle = u.hp > u.maxHp * 0.45 ? "#52ff96" : "#d82d22"; ctx.fillRect(x - 12, sy - 5, Math.max(2, (24 * u.hp) / u.maxHp), 2); [u.canMoveOrNade, u.canAttack, u.canItem].forEach((ok, i) => { ctx.fillStyle = ok ? "#d9ff3b" : "#3a3a35"; ctx.fillRect(x - 8 + i * 6, y + 8, 4, 3); }); }
    if (isSel) { const ay = sy - 15 + ((gfxTier === 0 && !manualLow) ? Math.sin(tNow * 0.01) * 2.5 : 0); ctx.fillStyle = "#d9ff3b"; ctx.strokeStyle = "#080807"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, ay + 8); ctx.lineTo(x - 6, ay); ctx.lineTo(x + 6, ay); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    return mv;
  }

  function draw(tNow) {
    requestAnimationFrame(draw); updateFps(tNow); const _tdF0 = performance.now(); const _tdBud = TD ? TD.getBudgets() : { floats: 12, particles: 24, rings: 10, animTiles: 24, uiMs: 120 };
    const bootMinMs = (BOOT && BOOT.maxFps) ? Math.floor(1000 / BOOT.maxFps) : 0;
    const _tierMs = gfxTier >= 3 ? 80 : (gfxTier >= 2 || manualLow) ? 48 : gfxTier === 1 ? 28 : 0;
    const minInt = Math.max(bootMinMs, _tierMs);
    if (minInt && tNow - lastTickMs < minInt) return; lastTickMs = tNow;
    const panning = keys["arrowup"] || keys["arrowdown"] || keys["arrowleft"] || keys["arrowright"];
    if (panning) { const sp = 11 / zoom; if (keys["arrowup"]) targetCamY -= sp; if (keys["arrowdown"]) targetCamY += sp; if (keys["arrowleft"]) targetCamX -= sp; if (keys["arrowright"]) targetCamX += sp; needsDraw = true; }
    if (Math.abs(targetCamX - camX) > 0.4 || Math.abs(targetCamY - camY) > 0.4) { camX += (targetCamX - camX) * 0.18; camY += (targetCamY - camY) * 0.18; needsDraw = true; }
    if (aiThinkEnd > 0 && (!TD || TD.canRunEvery("think_pill", _tdBud.uiMs, tNow))) { const pill = document.getElementById("think-pill"); if (pill) { pill.textContent = `d6=${aiRoll} ${aiRoll <= 2 ? "IMPULSIVE" : aiRoll <= 4 ? "STEADY" : "SMART"} ${Math.max(0, (aiThinkEnd - performance.now()) / 1000).toFixed(1)}s`; pill.classList.add("show"); } }
    const _anyWalk = (!window.RPT_POTATO_MODE && gfxTier < 3) && units.some((u) => u.walkPath && u.walkPath.length >= 2);
    const activeAnim = _anyWalk || tracers.length || particles.length || floats.length || rings.length || (FX && FX.hasActiveFx()) || shake > 0.2 || (gfxTier === 0 && !manualLow && selId !== null);
    const needChoppyTick = (animTiles.length > 0 && gfxTier < 3) || ((curWeather?.isWet || curWeather?.isSnow) && gfxTier < 2 && !manualLow);
    if (!needsDraw && !activeAnim && (!needChoppyTick || tNow - lastFrameMs < 180)) return; lastFrameMs = tNow; needsDraw = false;
    const bio = BIOMES[biomeId] || BIOMES.shaft;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = bio.bg; ctx.fillRect(0, 0, viewW, viewH);
    if (!tiles.length) { ctx.restore(); return; }
    let sxO = 0, syO = 0; if (shake > 0.2) { sxO = (Math.random() - 0.5) * shake; syO = (Math.random() - 0.5) * shake; shake *= 0.84; } else shake = 0;
    const snapX = Math.round(camX * zoom) / zoom, snapY = Math.round(camY * zoom) / zoom;
    ctx.translate(Math.round(viewW * 0.5 + sxO), Math.round(viewH * 0.5 + syO)); ctx.scale(zoom, zoom); ctx.translate(-snapX, -snapY);
    const halfVW = (viewW * 0.5) / zoom + 48, halfVH = (viewH * 0.5) / zoom + 48;
    const minWX = snapX - halfVW, maxWX = snapX + halfVW, minWY = snapY - halfVH, maxWY = snapY + halfVH;
    const sx0 = clamp(Math.floor(minWX + terrainPadX), 0, terrainCv.width);
    const sy0 = clamp(Math.floor(minWY + terrainPadY), 0, terrainCv.height);
    const sx1 = clamp(Math.ceil(maxWX + terrainPadX), 0, terrainCv.width);
    const sy1 = clamp(Math.ceil(maxWY + terrainPadY), 0, terrainCv.height);
    if (sx1 > sx0 && sy1 > sy0) {
      ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);
      if (gfxTier < 3 && (!BOOT || BOOT.allowDecalCanvas)) ctx.drawImage(decalCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);
      /* atmo beneath units */
      if (TD) TD.begin("atmo");
      if (atmoCv.width > 1 && atmoCv.height > 1) ctx.drawImage(atmoCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);
      if (TD) TD.end("atmo");
    // Draw taut overhead Zipline cables + newbie-friendly Floor Stencil labels
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const zt = tAt(c, r);
      if (!zt.ziplineTo) continue;
      if (zt.ziplineTo.col < c || (zt.ziplineTo.col === c && zt.ziplineTo.row < r)) continue;
      const p0 = hexCenterWorld(c, r, zt.z), z2 = tAt(zt.ziplineTo.col, zt.ziplineTo.row);
      const p1 = hexCenterWorld(zt.ziplineTo.col, zt.ziplineTo.row, z2.z);
      ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2; ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(p0.cx, p0.cy - 10); ctx.lineTo(p1.cx, p1.cy - 10); ctx.stroke(); ctx.setLineDash([]);
    }
    }
    const sel = getActiveUnit(), canAct = isHumanTurn() && sel && sel.side === activeSide;
    if (canAct && sel.canMoveOrNade && actionMode === "primary") {
      const reach = getReach(sel); ctx.fillStyle = "rgba(33,203,194,0.28)"; ctx.strokeStyle = "rgba(33,203,194,0.75)"; ctx.lineWidth = 1.2;
      for (let i = 1; i < reach.list.length; i++) { const nd = reach.list[i], p = hexCenterWorld(nd.col, nd.row, tAt(nd.col, nd.row).z); hexPath(ctx, p.cx, p.cy, RX - 1.5, RY - 1); ctx.fill(); ctx.stroke(); }
    }
    if (hover && !inB(hover.col, hover.row)) hover = null;
    if (hover) { const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z); hexPath(ctx, hp.cx, hp.cy, RX - 1, RY - 1); ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2.2; ctx.stroke(); }
    const drawItems = units.filter((u) => u.hp > 0 || u.downed > 0 || u.looted).map((u) => ({ kind: "unit", sortY: (tAt(u.col, u.row)?.wy || u.drawY) + 1, u }));
    if (FX && !simActive && gfxTier < 3) {
      const lowM = gfxTier >= 2 || manualLow;
      const _atStep = (gfxTier >= 2 && animTiles.length > _tdBud.animTiles) ? Math.max(1, Math.floor(animTiles.length / _tdBud.animTiles)) : 1;
      for (let i = (gfxTier >= 2 ? (Math.floor(tNow / 180) % _atStep) : 0); i < animTiles.length; i += _atStep) {
        const at = animTiles[i];
        if (at.p.cx < minWX - 40 || at.p.cx > maxWX + 40 || at.p.cy < minWY - 50 || at.p.cy > maxWY + 40) continue;
        if (at.tt.hz === 1) FX.drawAnimatedFireAt(ctx, at.p.cx, at.p.cy, tNow, at.seed, !lowM);
        else if (at.tt.kind === 4 || at.tt.hz === 2) FX.drawAnimatedAcidAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (at.tt.spKey === "coil") FX.drawCoilZapAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (!lowM && at.tt.kind === 8 && at.tt.scorch) FX.drawAnimatedSmokeAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
      }
      if (!lowM) {
        for (const pr of mapProps) {
          if (pr.destroyed || pr.hp >= pr.maxHp) continue;
          const pt = hexCenterWorld(pr.anchorCol, pr.anchorRow, tAt(pr.anchorCol, pr.anchorRow).z);
          FX.drawAnimatedSmokeAt(ctx, pt.cx + 15, pt.cy - 6, tNow, 7);
        }
      }
    }
    if (SP && !simActive) {
      for (let i = 0; i < staticPropList.length; i++) {
        const sp = staticPropList[i];
        if (sp.p.cx < minWX - 60 || sp.p.cx > maxWX + 60 || sp.p.cy < minWY - 90 || sp.p.cy > maxWY + 60) continue;
        if (gfxTier >= 3 && sp.tt.kind === 0 && sp.tt.spKey !== "crate" && sp.tt.spKey !== "oildrum" && sp.tt.spKey !== "coil") continue;
        drawItems.push({ kind: "sprop", col: sp.col, row: sp.row, sortY: sp.tt.kind === 8 || sp.tt.spKey === "grasses" ? sp.p.baseCy - 18 : sp.p.baseCy, tt: sp.tt, p: sp.p });
      }
    }
    if (P && !simActive) {
      for (const pr of mapProps) {
        if (pr.destroyed) continue;
        const pts = pr.cells.map((cl) => hexCenterWorld(cl.col, cl.row, tAt(cl.col, cl.row).z));
        drawItems.push({ kind: "prop", sortY: Math.max(...pts.map((p) => p.cy)) - 2, pr, pts });
      }
    }
    drawItems.sort((a, b) => a.sortY - b.sortY);
    let anyMv = false;
    for (const di of drawItems) {
      if (di.kind === "unit") { if (drawUnit(di.u, tNow)) anyMv = true; }
      else if (di.kind === "sprop") {
        const def = SP.PROPS[di.tt.spKey], st = SP.getVariantStamp(di.tt.spKey, biomeId, di.tt.spVar);
        if (def && st) {
          const dw = DRAW_W * def.scale, dh = dw * (st.height / Math.max(1, st.width)), anchorY = def.tallCard ? (di.p.cy + 8 - dh) : (di.p.cy - dh * 0.65 + (def.yOff || 0));
          const _bu0 = def.tallCard ? unitAt(di.col, di.row) : null; const _bu1 = def.tallCard ? unitAt(di.col, di.row - 1) : null; const behind = !!((_bu0 && _bu0.hp > 0) || (_bu1 && _bu1.hp > 0));
          if (behind) ctx.globalAlpha = 0.36;
          ctx.drawImage(st, Math.round(di.p.cx - dw * 0.5), Math.round(anchorY), Math.round(dw), Math.round(dh));
          if (behind) ctx.globalAlpha = 1;
        }
      } else {
        const st = P.getPropStamp(di.pr, [0.55, 0.65, 0.75]), cx = di.pts.reduce((a, p) => a + p.cx, 0) / di.pts.length, cy = di.pts.reduce((a, p) => a + p.cy, 0) / di.pts.length;
        if (st) { const def = P.PROP_DEFS[di.pr.defId], dw = DRAW_W * 2.05 * (def?.drawScale || 1), dh = dw * (st.height / Math.max(1, st.width)); ctx.drawImage(st, cx - dw * 0.5, cy - dh * 0.58 + (def?.yOffset || 0), dw, dh); }
        else { ctx.fillStyle = "#5a2a24"; ctx.fillRect(cx - 28, cy - 18, 56, 36); }
      }
    }
    if (anyMv) needsDraw = true;

    if (canAct && autoSnapTarget && actionMode === "primary" && sel.canAttack) {
      const _sn = computeBestSnapTarget(sel);
      if (_sn && (!hover || !unitAt(hover.col, hover.row) || unitAt(hover.col, hover.row).side === activeSide)) {
        const sp = hexCenterWorld(sel.col, sel.row, tAt(sel.col, sel.row).z);
        const np = hexCenterWorld(_sn.col, _sn.row, tAt(_sn.col, _sn.row).z);
        ctx.strokeStyle = "rgba(33,203,194,0.85)"; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(sp.cx, sp.cy - 10); ctx.lineTo(np.cx, np.cy - 10); ctx.stroke(); ctx.setLineDash([]);
        hexPath(ctx, np.cx, np.cy, RX - 1, RY - 1); ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#080807"; ctx.fillRect(Math.round(np.cx - 32), Math.round(np.cy - 48), 64, 13);
        ctx.fillStyle = "#21cbc2"; ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.fillText(`SNAP ${_sn.pct}%`, Math.round(np.cx), Math.round(np.cy - 39)); ctx.textAlign = "left";
      }
    }
    if (canAct && hover) {
      const hp = hexCenterWorld(hover.col, hover.row, tAt(hover.col, hover.row).z);
      if (actionMode === "nade" && !sel.isFeral && sel.nade) {
        const dN = hexDist(sel.col, sel.row, hover.col, hover.row), bad = dN > 12 || (sel.nade.color === "blue" && tAt(hover.col, hover.row).wall);
        const ring = sel.nade.color === "blue" ? [{ col: hover.col, row: hover.row }] : [{ col: hover.col, row: hover.row }].concat(hexNeighbors(hover.col, hover.row));
        for (const rh of ring) { const rp = hexCenterWorld(rh.col, rh.row, tAt(rh.col, rh.row).z); hexPath(ctx, rp.cx, rp.cy, RX - 1, RY - 1); ctx.fillStyle = bad ? "rgba(216,45,34,0.28)" : "rgba(217,255,59,0.2)"; ctx.fill(); ctx.strokeStyle = bad ? "#d82d22" : sel.nade.hex; ctx.lineWidth = 1.8; ctx.stroke(); }
        if (bad) { ctx.fillStyle = "#080807"; ctx.fillRect(hp.cx - 34, hp.cy - 28, 68, 13); ctx.fillStyle = "#ff5e52"; ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.fillText(dN > 12 ? "TOO FAR" : "BLOCKED", hp.cx, hp.cy - 19); ctx.textAlign = "left"; }
      } else if (!sel.isFeral && sel.weapon) {
        const cp = getWeaponConeProfile(sel.weapon);
        if (cp.halfDeg > 0 && (hover.col !== sel.col || hover.row !== sel.row)) {
          const maxR = Math.min(cp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(sel, tAt(hover.col, hover.row).z));
          const wedge = getHexesInCone(sel.col, sel.row, hover.col, hover.row, cp.halfDeg, maxR);
          for (const wh of wedge) {
            const wp = hexCenterWorld(wh.col, wh.row, tAt(wh.col, wh.row).z), wu = unitAt(wh.col, wh.row);
            hexPath(ctx, wp.cx, wp.cy, RX - 1.5, RY - 1);
            ctx.fillStyle = (wu && wu.side === sel.side) ? "rgba(255,155,59,0.28)" : "rgba(216,45,34,0.20)"; ctx.fill();
            ctx.strokeStyle = (wu && wu.side === sel.side) ? "#ff9b3b" : "#d82d22"; ctx.lineWidth = 1.2; ctx.stroke();
          }
        }
        const tgt = unitAt(hover.col, hover.row);
        if (tgt && tgt.side !== activeSide && tgt.hp > 0 && hasLoS(sel.col, sel.row, tgt.col, tgt.row)) {
          const sp = hexCenterWorld(sel.col, sel.row, tAt(sel.col, sel.row).z), o = calcShotOdds(sel, tgt), inR = o.dist <= calcEffMaxRange(sel, tAt(tgt.col, tgt.row).z);
          ctx.strokeStyle = inR ? "#d82d22" : "#777"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(sp.cx, sp.cy - 10); ctx.lineTo(hp.cx, hp.cy - 10); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "#080807"; ctx.fillRect(hp.cx - 38, hp.cy - 52, 76, 15); ctx.strokeStyle = inR ? "#d9ff3b" : "#888"; ctx.lineWidth = 1.2; ctx.strokeRect(hp.cx - 38, hp.cy - 52, 76, 15);
          ctx.fillStyle = inR ? "#d9ff3b" : "#aaa"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center"; ctx.fillText(!inR ? "OUT RANGE" : o.isMelee ? "MELEE 100%" : `AIM ${o.pct}%`, hp.cx, hp.cy - 41); ctx.textAlign = "left";
        }
      }
    }
    if (TD) TD.begin("fx");
    if (TD) {
      TD.runBatch("rings", rings, _tdBud.rings, (rg, idx, sc) => {
        rg.r += (rg.maxR - rg.r) * Math.min(0.9, 0.22 * sc); rg.life -= sc;
        if (rg.life <= 0) rings.splice(idx, 1);
      });
    } else {
      for (let i = rings.length - 1; i >= 0; i--) { const rg = rings[i]; rg.r += (rg.maxR - rg.r) * 0.22; rg.life--; if (rg.life <= 0) rings.splice(i, 1); }
    }
    for (let i = 0; i < rings.length; i++) { const rg = rings[i]; ctx.strokeStyle = rg.col; ctx.globalAlpha = Math.max(0.1, rg.life / 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(Math.round(rg.x), Math.round(rg.y), rg.r, rg.r * 0.65, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed * Math.min(2.6, timeScale); tr.tick = (tr.tick || 0) + 1; if (FX && tr.tick % 2 === 0 && gfxTier < 2) FX.emitSmokePuff(tr.x0 + (tr.x1 - tr.x0) * tr.p, tr.y0 + (tr.y1 - tr.y0) * tr.p, gfxTier >= 2 || manualLow); const t0 = clamp(tr.p - 0.35, 0, 1), t1 = clamp(tr.p, 0, 1); if (tr.proj === "hook") { ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(tr.x0, tr.y0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); ctx.fillStyle = "#c5b66e"; ctx.fillRect(tr.x0 + (tr.x1 - tr.x0) * t1 - 3, tr.y0 + (tr.y1 - tr.y0) * t1 - 3, 6, 6); } else if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) { ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * t0, tr.y0 + (tr.y1 - tr.y0) * t0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); } if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); } }
    if (FX && !simActive && gfxTier < 3) FX.stepAndDrawFx(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);
    if (TD && _tdBud.particles > 0) {
      TD.runBatch("particles", particles, _tdBud.particles, (pt, idx, sc) => { pt.x += pt.vx * sc; pt.y += pt.vy * sc; pt.vy += 0.14 * sc; pt.life -= sc; if (pt.life <= 0) particles.splice(idx, 1); });
    } else if (_tdBud.particles === 0) { particles.length = 0; }
    for (let i = 0; i < particles.length; i++) { const pt = particles[i]; ctx.fillStyle = pt.col; ctx.fillRect(Math.round(pt.x - 1.5), Math.round(pt.y - 1.5), 3, 3); }
    // Batched floating text boxes (Sand Sword pattern: only update 3-4/frame, draw all cached positions!)
    if (TD) {
      TD.runBatch("floats", floats, _tdBud.floats, (f, idx, sc) => { f.y -= 0.42 * sc * timeScale; f.life -= sc * timeScale; if (f.life <= 0) floats.splice(idx, 1); });
    } else {
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.y -= 0.4; f.life--; if (f.life <= 0) floats.splice(i, 1); }
    }
    if (floats.length) {
      ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i], fx = Math.round(f.x), fy = Math.round(f.y);
        ctx.fillStyle = "#080807"; ctx.fillText(f.txt, fx + 1, fy + 1);
        ctx.fillStyle = f.col; ctx.fillText(f.txt, fx, fy);
      }
      ctx.textAlign = "left";
    }
    if (TD) TD.end("fx");
    ctx.restore();
    if (WX && !simActive && tiles.length) WX.drawFogHazeOverlay(ctx, viewW, viewH, curWeather, tNow);
    if (TD) TD.endFrame(performance.now() - _tdF0, (msg) => dbgLog("PERF", msg));
    if (FX && !simActive && tiles.length) FX.drawWeatherScreen(ctx, tNow, (curWeather?.isSnow ? "frozen" : curWeather?.isWet ? "marsh" : biomeId), viewW, viewH, gfxTier >= 2 || manualLow);
  }

  function clickHex(col, row) {
    if (!isHumanTurn()) return;
    const u = unitAt(col, row), sel = getActiveUnit();
    if (u && u.side === activeSide && u.hp > 0 && actionMode === "primary") { selId = u.id; selItemIdx = 0; invalidateReach(); focusTile(u.col, u.row); refreshUI(); markDirty(); return; }
    if (!sel || sel.side !== activeSide) return;
    if (actionMode === "item") { doItemOrRevive(sel, col, row, mode === "net"); setActionMode("primary"); return; }
    if (actionMode === "nade") { if (sel.isFeral) doBark(sel, mode === "net"); else if (sel.canMoveOrNade && sel.nade && sel.nadeUses > 0 && hexDist(sel.col, sel.row, col, row) <= 12) detonateNade(sel, col, row, sel.nade, mode === "net"); setActionMode("primary"); return; }
    if (u && u.side === activeSide && u.downed > 0 && !u.looted && hexDist(sel.col, sel.row, col, row) <= 1) { doItemOrRevive(sel, col, row, mode === "net"); return; }
    const t = tAt(col, row); if (t.kind === 13 && hexDist(sel.col, sel.row, col, row) <= 1 && !u && t.doorOpen) { toggleDoorAt(col, row, sel, false); return; }
    if ((u && u.side !== activeSide && (u.hp > 0 || u.downed > 0)) || t.kind === 2 || t.kind === 3 || t.kind === 9 || t.kind === 10) { doAttack(sel, col, row, mode === "net"); return; }
    if (sel.canMoveOrNade && getReach(sel).dist[row * cols + col] <= sel.moveRange) doMove(sel, col, row, mode === "net", false);
    else if (sel.isFeral && sel.canAttack) doAttack(sel, col, row, mode === "net");
  }
  function enterOverwatch(u) {
    if (!u || u.hp <= 0 || u.isFeral || !u.hasOverwatch || !u.canAttack || (u.owCooldown || 0) > 0) return;
    u.overwatch = true; u.owCooldown = 4; u.canAttack = false; u.canMoveOrNade = false;
    if ((u.pose || "standing") === "standing") { u.pose = "crouching"; u.poseHeight = 4; }
    addFloat(u.col, u.row, "OVERWATCH!", "#21cbc2");
    pushFeed(`${u.name} locks down on OVERWATCH (${POSE_DEFS[u.pose].label}).`, "#21cbc2");
    refreshMaybe(); markDirty();
  }
  function toggleDoorAt(c, r, actor, forceOpen) {
    if (!inB(c, r)) return false;
    const dt = tAt(c, r);
    if (!dt || (dt.kind !== 13 && !dt.door)) return false;
    if (forceOpen && dt.doorOpen) return false;
    dt.doorOpen = forceOpen ? true : !dt.doorOpen;
    if (dt.doorOpen) simRecStat("doors", 1);
    rebakePatch(c, r);
    recalcLightingAndFog(false);
    addFloat(c, r, dt.doorOpen ? "DOOR OPEN!" : "DOOR SHUT", "#dfd07d");
    pushFeed(`${actor ? actor.name : "Unit"} ${dt.doorOpen ? "opened" : "closed"} the door.`, "#dfd07d");
    if (CH && !simActive && dt.doorOpen && actor) CH.maybeSpeak(actor, "door_open", {}, turn, pushFeed, addFloat);
    if (dt.doorOpen && actor) checkOverwatchTriggers(actor);
    markDirty();
    return true;
  }
  function checkOverwatchTriggers(mover) {
    if (!mover || mover.hp <= 0) return;
    for (let i = 0; i < units.length; i++) {
      const ow = units[i];
      if (!ow.overwatch || ow.hp <= 0 || ow.side === mover.side || ow.isFeral || !ow.weapon) continue;
      const d = hexDist(ow.col, ow.row, mover.col, mover.row);
      if (d <= calcEffMaxRange(ow, tAt(mover.col, mover.row).z) && hasLoS(ow.col, ow.row, mover.col, mover.row)) {
        ow.overwatch = false;
        ow.canAttack = true;
        addFloat(ow.col, ow.row, "SNAP SHOT!", "#21cbc2");
        simRecStat("owShots", 1);
        pushFeed(`${ow.name} fires OVERWATCH reaction at ${mover.name}!`, "#21cbc2");
        doAttack(ow, mover.col, mover.row, false);
        grantSquadXp(ow.side, 35, ow, "overwatch");
        if (mover.hp <= 0) break;
      }
    }
  }
  function cycleUnitPose(u) {
    if (!u || u.hp <= 0 || u.isFeral) return;
    if (!u.canItem && !u.canAttack && !u.canMoveOrNade) {
      addFloat(u.col, u.row, "NO ACTIONS LEFT", "#d82d22");
      return;
    }
    // Wildcard action cost: spends 1 remaining action (Item -> Attack -> Move) so you can still move/act in new pose!
    if (u.canItem) u.canItem = false;
    else if (u.canAttack) u.canAttack = false;
    else u.canMoveOrNade = false;
    const idx = POSE_ORDER.indexOf(u.pose || "standing");
    const next = POSE_ORDER[(idx + 1) % POSE_ORDER.length];
    u.pose = next;
    u.poseHeight = POSE_DEFS[next].height;
    u.moveRange = Math.max(2, Math.round(u.baseMove * POSE_DEFS[next].moveMult));
    invalidateReach();
    addFloat(u.col, u.row, `${POSE_DEFS[next].label} ${u.poseHeight}/7`, "#dfd07d");
    pushFeed(`${u.name} shifted to ${POSE_DEFS[next].label} (${u.poseHeight}/7, spent 1 action).`, "#dfd07d");
    refreshUI(); markDirty();
  }
  const setActionMode = (am) => { const sel = getActiveUnit(); if (am === "nade" && sel && sel.isFeral && !sel.barkUsed) { doBark(sel, mode === "net"); return; } actionMode = am; document.querySelectorAll("[data-act]").forEach((b) => b.classList.toggle("on", b.dataset.act === am)); markDirty(); };
  function updateHoverMsg() {
    if (tutStep >= 0 || !hover || isSpectating() || !tiles.length) return;
    const t = tAt(hover.col, hover.row), names = ["Ground", "Wall", "Crate Cover", "Fuel Barrel", "Acid Pool", "Ramp", "Loot Cache", "Water", "Rubble", "Wrecked Car", "Tree"];
    let msg = `(${hover.col},${hover.row}) ${names[t.kind] || "Ground"} · Z${t.z} · Fog ${t.fog || 0}/7 · Dark ${t.dark || 0}/7${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · TAR" : t.hz === 3 ? " · VINE" : ""}`;
    const sel = getActiveUnit(), tgt = unitAt(hover.col, hover.row);
    if (sel && tgt && tgt.side !== activeSide && tgt.hp > 0) { const o = calcShotOdds(sel, tgt), inR = sel.isFeral ? o.dist <= 1 : o.dist <= calcEffMaxRange(sel, t.z); msg += inR ? (o.isMelee ? " · Melee 100%" : ` · Aim ${o.pct}% (${o.dist} hex)`) : ` · Out of range (${o.dist} hex)`; }
    document.getElementById("bot-msg").textContent = msg;
  }

  // Pan & Pinch-Zoom
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });
  cv.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
  cv.addEventListener("pointerdown", (e) => {
    if (e.button === 1) e.preventDefault();
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2) { const pts = Array.from(activePtrs.values()); pinchDist0 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1; isDragging = true; return; }
    dragBtn = e.button; isDragging = false; lastPtr = downPtr = { x: e.clientX, y: e.clientY };
    if (spaceHeld || dragBtn === 1 || dragBtn === 2) cv.classList.add("panning");
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointermove", (e) => {
    if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2) {
      const pts = Array.from(activePtrs.values());
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (lastPtr.twoMid) { targetCamX -= (mid.x - lastPtr.twoMid.x) / zoom; targetCamY -= (mid.y - lastPtr.twoMid.y) / zoom; camX = targetCamX; camY = targetCamY; }
      lastPtr.twoMid = mid;
      setZoom(zoom * (d / pinchDist0)); pinchDist0 = d; return;
    }
    lastPtr.twoMid = null;
    const r = cv.getBoundingClientRect();
    if (activePtrs.size === 1 && (spaceHeld || dragBtn === 1 || dragBtn === 2 || Math.hypot(e.clientX - downPtr.x, e.clientY - downPtr.y) > 7)) {
      isDragging = true; cv.classList.add("panning");
      targetCamX -= (e.clientX - lastPtr.x) / zoom; targetCamY -= (e.clientY - lastPtr.y) / zoom; camX = targetCamX; camY = targetCamY; markDirty();
    }
    lastPtr = { x: e.clientX, y: e.clientY };
    const nh = pickHexAtScreen(e.clientX - r.left, e.clientY - r.top);
    if ((nh?.col !== hover?.col) || (nh?.row !== hover?.row)) { hover = nh; updateHoverMsg(); if (TT && !isDragging) TT.scheduleCanvasTip(e.clientX, e.clientY, buildCanvasHoverTip); markDirty(); } else if (TT && isDragging) TT.hideTip();
  });
  const endPtr = (e) => {
    activePtrs.delete(e.pointerId);
    if (!activePtrs.size) {
      if (!isDragging && dragBtn === 0 && !spaceHeld) { const r = cv.getBoundingClientRect(); hover = pickHexAtScreen(e.clientX - r.left, e.clientY - r.top); if (hover) clickHex(hover.col, hover.row); }
      dragBtn = -1; isDragging = false; cv.classList.remove("panning");
    }
  };
  cv.addEventListener("pointerup", endPtr); cv.addEventListener("pointercancel", endPtr);
  cv.addEventListener("pointerleave", () => { if (TT) TT.hideTip(); });
  cv.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY > 0 ? 0.9 : 1.1)); }, { passive: false });

  // Double-Confirm Possess Squad
  function openPossessPrompt() { const u = getActiveUnit(); document.getElementById("pos1-msg").textContent = `Take manual control of ${u ? u.facName : (crawl?.facName || "this squad")}?`; document.getElementById("possess-ov-1").classList.remove("hidden"); }
  function executePossession() {
    clearTimers(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    autoCrawl = false; if (mode === "screen") mode = "solo";
    document.getElementById("possess-ov-1").classList.add("hidden"); document.getElementById("possess-ov-2").classList.add("hidden");
    document.getElementById("wc-btn-auto").textContent = "Auto: OFF"; document.getElementById("wc-btn-possess").style.display = "none";
    const f = units.find((u) => u.side === activeSide && u.hp > 0); if (f) { selId = f.id; focusTile(f.col, f.row); }
    pushFeed("Squad possessed! You are in command.", "#21cbc2"); dbgLog("INFO", "Player possessed active AI squad");
    refreshUI(); if (crawl) refreshWorldUI(); markDirty();
  }

  // Server browser
  const defaultRelayUrl = () => (location.protocol === "https:" || location.hostname.endsWith("gritandpigment.com")) ? "wss://lobby.gritandpigment.com" : `ws://${location.hostname || "localhost"}:8916`;
  const sendNet = (obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  const sendSyncState = () => sendNet({ t: "sync", biomeId, sizeIdx, cols, rows, nFactions, turn, activeSide, selId, gameOver, mpTurnTimerSec, tiles, units });
  function renderServerTable() {
    const tb = document.getElementById("srv-list"), openOnly = document.getElementById("srv-filter-open").value === "open", hidePw = document.getElementById("srv-hide-pw").checked;
    const rd = cachedRooms.filter((r) => (!openOnly || r.players < r.max_players) && (!hidePw || !r.has_pw));
    tb.innerHTML = rd.length ? rd.map((r) => { const full = r.players >= r.max_players; return `<tr><td>${r.has_pw ? "LOCK" : "OPEN"}</td><td><strong>${esc(r.name)}</strong></td><td style="color:var(--ochre);">${esc(r.code)}</td><td>${r.players} / ${r.max_players}</td><td style="color:${full ? "#d82d22" : "#52ff96"};">${full ? "FULL" : "JOINABLE"}</td><td><button class="act" data-jcode="${esc(r.code)}" data-pw="${r.has_pw ? 1 : 0}" ${full ? "disabled" : ""} type="button">Join</button></td></tr>`; }).join("") : '<tr><td colspan="6" style="color:#888;text-align:center;padding:18px;">No open rooms yet. Host one!</td></tr>';
    tb.querySelectorAll("[data-jcode]").forEach((b) => { b.onclick = () => { const pw = b.dataset.pw === "1" ? (prompt("Room Password:") || "") : ""; ensureWs(() => ws.send(JSON.stringify({ t: "join", code: b.dataset.jcode, password: pw }))); }; });
  }
  function ensureWs(cb) {
    const url = document.getElementById("ws-url").value.trim();
    if (ws && ws.readyState === 1) { cb(); return; } if (ws) ws.close();
    document.getElementById("net-stat").textContent = "Connecting...";
    try { ws = new WebSocket(url); } catch (_) { document.getElementById("net-stat").textContent = "Invalid relay address"; return; }
    ws.onopen = () => { document.getElementById("net-stat").textContent = "Connected to relay"; cb(); };
    ws.onerror = () => { document.getElementById("net-stat").textContent = "Relay offline (check Pi server)"; };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === "rooms") { cachedRooms = m.rooms || []; renderServerTable(); document.getElementById("net-stat").textContent = `${cachedRooms.length} room(s) listed`; }
      if (m.t === "room") { mySlot = m.slot; nFactions = m.max_players; mode = "net"; closeAllOverlays(); if (mySlot === 0) { mpTurnTimerSec = Number(document.getElementById("host-timer").value) || 0; startMatch("net", document.getElementById("host-biome").value, Number(document.getElementById("host-size").value), nFactions); } }
      if (m.t === "peer_join") { pushFeed(`${m.peer} joined! Syncing...`, "#d9ff3b"); if (mySlot === 0) sendSyncState(); }
      if (m.t === "sync") { biomeId = m.biomeId || "shaft"; sizeIdx = m.sizeIdx || 0; cols = m.cols; rows = m.rows; tiles = m.tiles; units = m.units; mpTurnTimerSec = Number(m.mpTurnTimerSec) || 0; tiles.forEach((t) => { getImg(t.base, true); if (t.ov) getImg(t.ov, true); }); units.forEach((u) => getImg(u.sprite, false)); terrainCv.width = Math.ceil(cols * COL_STEP + terrainPadX * 2); terrainCv.height = Math.ceil(rows * ROW_STEP + terrainPadY * 2); bakeAllTerrain(); invalidateReach(); nFactions = m.nFactions; turn = m.turn; activeSide = m.activeSide; selId = m.selId; gameOver = m.gameOver; closeAllOverlays(); const f = getActiveUnit(); if (f) focusTile(f.col, f.row); pushFeed("Map synced from host.", "#21cbc2"); refreshUI(); markDirty(); startMpTimer(); }
      if (m.t === "move") { const u = units.find((x) => x.id === m.id); if (u) doMove(u, m.x, m.y, false, false); }
      if (m.t === "atk") { const u = units.find((x) => x.id === m.id); if (u) doAttack(u, m.tx, m.ty, false, m.roll); }
      if (m.t === "nade") { const u = units.find((x) => x.id === m.id); if (u) detonateNade(u, m.cx, m.cy, u.nade, false); }
      if (m.t === "itm") { const u = units.find((x) => x.id === m.id); if (u) doItemOrRevive(u, m.tx, m.ty, false); }
      if (m.t === "end") endTurn(false);
      if (m.t === "err") document.getElementById("net-stat").textContent = m.msg;
    };
  }

  // World Crawl + Auto-Runner Continuum
  const WC_COLS = 18, WC_ROWS = 12, WC_RX = 34, WC_RY = 24, WC_COL_STEP = WC_RX * 1.5 - 0.5, WC_ROW_STEP = WC_RY * 2 - 0.5;
  const NODE_NAMES = ["Sector 04", "Rust Basin", "Orcott Lock", "Cold Mile", "Slag Dock", "Highrise 12", "Salt Flat", "Ash Camp", "Pipe Junction", "Sump Gate", "Dune Spire", "Frost Bridge", "Cinder Yard", "Bile Canal", "Sunken Sub", "Plowshare Cut", "Tin Roost", "Ochre Spire", "Boiler Pit", "Kiln Row"];
  const saveCrawl = () => { if (!crawl) return; try { localStorage.setItem(WORLD_SAVE_KEY, JSON.stringify(crawl)); updateCrawlSaveInfo(); } catch (_) {} };
  const loadCrawl = () => { try { const r = localStorage.getItem(WORLD_SAVE_KEY); return r ? JSON.parse(r) : null; } catch (_) { return null; } };
  const wcTile = (c, r) => crawl.tiles[r * WC_COLS + c];
  function ensureCrawlStructs(c) {
    if (!c) return;
    if (N.normalizeFacId && c.facId) { c.facId = N.normalizeFacId(c.facId); const _fo = FACTIONS.find((x) => x.id === c.facId); if (_fo) { c.facName = _fo.name; c.facCol = _fo.col; } }
    if (!Array.isArray(c.stash)) c.stash = [];
    if (!Array.isArray(c.worldLog)) c.worldLog = [];
    if (!c.goal) c.goal = W.rollSquadGoal(c.facId, c.party);
    if (ST) ST.initSettlements(c, FACTIONS);
    if (WB) WB.initWarbands(c, FACTIONS, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
    if (TR) TR.initClaims(c, WC_COLS, WC_ROWS, neighborsIn);
    if (WX) WX.initOverworldWeather(c, WC_COLS, WC_ROWS);
  }
  function updateCrawlSaveInfo() { const s = loadCrawl(); document.getElementById("wc-cont").disabled = !(s && s.party?.length); document.getElementById("wc-save-info").textContent = s?.party?.length ? `Saved: Day ${s.day}, ${s.party.length} fighters, ${s.creds} V, Goal: ${s.goal?.label || "Survive"}.` : "No local crawl save yet."; }

  function newCrawl(facId, startAuto) {
    const fac = FACTIONS.find((f) => f.id === facId) || FACTIONS[0], pool = N.cleanRosterPool(ROSTER, fac.id), usedN = new Set();
    const _ncUsed = new Set(); const party = [0, 1, 2].map((i) => { const sp = N.pickFactionSprite ? N.pickFactionSprite(ROSTER, fac.id, { isLeader: i === 0, usedSet: _ncUsed }) : pool[i % pool.length]; _ncUsed.add(sp.img || sp.file); return buildMemberProfile(fac.id, sp, 1, 105, usedN); });
    const wTiles = [];
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const bioKey = r <= 2 ? "frozen" : r >= WC_ROWS - 3 ? "silt" : (c % 5 === 0 ? "cargo" : Math.random() < 0.32 ? "marsh" : "shaft");
      const roll = Math.random(); let nodeType = "wild", name = "", danger = (r === 0 || r === WC_ROWS - 1) ? 2 : 1, ov = "";
      if (roll < 0.09) { nodeType = "highrise"; name = "Highrise " + pick(NODE_NAMES); danger = 0; ov = hexFromCat("city"); }
      else if (roll < 0.16) { nodeType = "outpost"; name = "Outpost " + (c + r * 3); danger = 0; ov = hexFromCat(bioKey === "frozen" ? "rural_cold" : "rural_warm"); }
      else if (roll < 0.21) { nodeType = "dock"; name = "Dock " + (c + 1); danger = 0; ov = hexFromCat("dock"); }
      else if (roll < 0.36) { nodeType = "ruin"; name = pick(["Sunken Sub", "Plowshare Cut", "Cinder Yard", "Bile Sump", "Collapsed Shaft", "Old Overpass", "Broken Silo"]); danger = 2; ov = hexFromCat("crater"); }
      else if (bioKey === "marsh" && Math.random() < 0.5) ov = hexFromCat("forest_overlay");
      const base = hexFromCat(bioKey === "frozen" ? "snow" : bioKey === "silt" ? "sand_tan" : bioKey === "marsh" ? "grass_dark" : bioKey === "cargo" ? "rock_gray" : "rock_graybrown");
      if (!window.RPT_POTATO_MODE) { getImg(base, false); if (ov) getImg(ov, false); }
      wTiles.push({ col: c, row: r, biome: bioKey, nodeType, name, danger, base, ov, visited: false, cleared: false });
    }
    const st = wTiles[5 * WC_COLS + 2]; st.nodeType = "highrise"; st.name = "Start Highrise"; st.danger = 0; st.ov = hexFromCat("city"); st.visited = true;
    const goal = W.rollSquadGoal(fac.id, party);
    worldLoop = W.createLoopTracker(10);
    crawl = { facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8, fuel: 16, food: 16, creds: 140, battlesFought: 0, insideSettlement: true, joinedFaction: null, pos: { col: 2, row: 5 }, tiles: wTiles, party, stash: [pickBudgetItem(["heal", "vice"], 35), cloneObj(pick(COLOR_NADES))], worldLog: [] };
    ensureCrawlStructs(crawl);
    logWorld(`Started campaign: ${fac.name}, Goal=${goal.label} (d4=${goal.die}), Crew=[${party.map((p) => `${p.name}(${p.species})`).join(", ")}]`);
    autoCrawl = !!startAuto; saveCrawl(); openWorldMap();
  }
  function openWorldMap() {
    clearTimers(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    mode = "crawl"; if (terrainCv) { terrainCv.width = 1; terrainCv.height = 1; } if (decalCv) { decalCv.width = 1; decalCv.height = 1; } if (atmoCv) { atmoCv.width = 1; atmoCv.height = 1; } closeAllOverlays(); wcCamX = crawl.pos.col * WC_COL_STEP; wcCamY = crawl.pos.row * WC_ROW_STEP + ((crawl.pos.col & 1) ? WC_ROW_STEP * 0.5 : 0); document.getElementById("world-ov").classList.remove("hidden");
    refreshWorldUI(); setTimeout(drawWorldMap, 30);
    if (autoCrawl) scheduleAutoCrawlStep();
  }
  function scheduleAutoCrawlStep() {
    if (!autoCrawl || !crawl || document.getElementById("world-ov").classList.contains("hidden")) return;
    autoCrawlTimer = setTimeout(() => {
      if (!autoCrawl || !crawl || document.getElementById("world-ov").classList.contains("hidden")) return;
      try {
        const cur = wcTile(crawl.pos.col, crawl.pos.row);
        const nbs = neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => wcTile(n.col, n.row));
        const dec = W.decideOverworldAction(crawl, nbs, cur, itemVal, worldLoop);
        document.getElementById("wc-msg").textContent = `[AI ${crawl.goal?.label || "Survive"}] ${dec.reason}`;
        logWorld(`[${crawl.goal?.label || "Survive"}] ${dec.reason}`);

        if (dec.type === "raid_village") {
          const stR = crawl.settlements?.[`${cur.col},${cur.row}`];
          if (stR) {
            const _rl = (ST && ST.applyRaidLoot) ? ST.applyRaidLoot(stR, crawl.facId === "modredites" ? 1.25 : 1.0) : { lootV: 24, partyFood: 2, partyFuel: 1, lootScrap: 1, rawFoodTaken: 10 };
            const lootV = _rl.lootV, lootF = _rl.partyFood;
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += _rl.partyFuel;
            if (TR) TR.addClaim(cur, crawl.facId, 28);
            logWorld(`RAIDED ${stR.name}: +${lootV} V, +${lootF} Food (militia ${stR.militia}, food ${stR.foodStock})`);
            pushFeed(`${crawl.facName} RAIDED ${stR.name}! (+${lootV}V, +${lootF} Food)`, "#ff5c1a");
            document.getElementById("wc-msg").textContent = `[RAID] Looted ${stR.name} (+${lootV}V, +${lootF} Food)`;
            if (Math.random() < 0.65) { launchCrawlBattle(cur); return; }
          }
        } else if (dec.type === "sell_scrap") {
          let sold = 0, gain = 0;
          crawl.stash = crawl.stash.filter((it) => { if (it.role === "resource") { sold++; gain += Math.max(8, Math.round(itemVal(it) * 0.65)); return false; } return true; });
          crawl.creds += gain; document.getElementById("wc-msg").textContent = `[AI ${crawl.goal.label}] Sold ${sold} scrap (+${gain} V)`;
        } else if (dec.type === "auto_equip") {
          for (let i = crawl.stash.length - 1; i >= 0; i--) {
            const it = crawl.stash[i], mem = crawl.party.find((p) => !p.isFeral); if (!mem || it.role === "resource") continue;
            if ((it.role === "sniper" || it.role === "gun") && itemVal(it) > itemVal(mem.weapon)) { const old = mem.weapon; mem.weapon = it; crawl.stash.splice(i, 1); if (old) crawl.stash.push(old); }
            else if ((it.role === "heal" || it.role === "vice") && mem.items.includes(null)) { mem.items[mem.items.indexOf(null)] = it; crawl.stash.splice(i, 1); }
          }
        } else if (dec.type === "invest" && ST) {
          const r = ST.investOrUpgrade(crawl, cur, dec.impId); logWorld(r.msg); document.getElementById("wc-msg").textContent = `[AI ${crawl.goal.label}] ${r.msg}`;
        } else if (dec.type === "collect_here" && ST) {
          const r = ST.collectAtSettlement(crawl, cur); if (r.v || r.food || r.gifts) { logWorld(r.msg); document.getElementById("wc-msg").textContent = r.msg; }
        } else if (dec.type === "join_faction" && WB && !crawl.joinedFaction) {
          crawl.joinedFaction = dec.facId;
          const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
          const rwb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
          logWorld(`Joined ${dec.facId}; rival warband ${rwb.leaderName}'s ${rwb.gangName || "band"} dispatched!`);
        } else if (dec.type === "garrison_heal" && ST) {
          const r = ST.stationUnit(crawl, cur, dec.idx); if (r.ok) logWorld(r.msg);
        } else if (dec.type === "pull_garrison" && ST) {
          const r = ST.withdrawUnit(crawl, cur, dec.idx); if (r.ok) logWorld(r.msg);
        } else if (dec.type === "defend_siege" || dec.type === "hunt_warband") {
          const st = crawl.settlements?.[`${cur.col},${cur.row}`];
          const wb = dec.wbId ? crawl.warbands.find((w) => w.id === dec.wbId) : (st?.siege ? crawl.warbands.find((w) => w.id === st.siege.wbId) : null);
          if (wb && !wb.defeated) { startGauntletWave(wb, 0, cur.biome, !!crawl.insideSettlement); return; }
        } else if (dec.type === "rest" && crawl.food >= 2) {
          const pd = crawl.day; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
          crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); });
          if (crawl.day > pd) tickConquestDay();
        } else if (dec.type === "buy_sup" && crawl.creds >= 18) { crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; }
        else if (dec.type === "recruit" && crawl.party.length < 6 && crawl.creds >= 35) { const pool = N.cleanRosterPool(ROSTER, crawl.facId); const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, {}) : pick(pool), 1, 100, new Set(crawl.party.map((x) => x.name))); crawl.creds -= 35; crawl.party.push(pr); }
        else if (dec.type === "trade_feral" && crawl.creds >= 35) {
          const fi = crawl.party.findIndex((p) => p.isFeral);
          if (fi >= 0) { const old = crawl.party[fi]; if (old.lootDrop) crawl.stash.push(cloneObj(old.lootDrop)); const hums = N.cleanRosterPool(ROSTER, crawl.facId).filter((s) => !N.resolveSpriteMeta(s).isFeral); const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, { noFeral: true }) : pick(hums), 1, 105, new Set(crawl.party.map((x) => x.name))); crawl.creds -= 35; crawl.party[fi] = pr; document.getElementById("wc-msg").textContent = `[AI Lustful] Traded out ${old.name} for ${pr.name}!`; }
        } else if (dec.type === "buy_gear" && crawl.creds >= 48) { const g = pickBudgetItem(["sniper", "gun"], Math.min(130, crawl.creds)); crawl.creds -= clamp(Math.round(itemVal(g) * 0.8), 18, 95); crawl.stash.push(g); }
        else if (dec.type === "enter_skirmish") { launchCrawlBattle(cur); return; }
        else if (dec.type === "travel") { travelWcTo(dec.col, dec.row, true); return; }
        saveCrawl(); refreshWorldUI(); drawWorldMap();
      } catch (err) {
        dbgLog("ERR", `AutoCrawl step error: ${err.message}`, err.stack || "");
      }
      scheduleAutoCrawlStep();
    }, tsWait(1250, 140));
  }
  function refreshWorldUI() {
    if (!crawl) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row), safe = ["highrise", "outpost", "dock"].includes(cur.nodeType);
    document.getElementById("wc-goal-pill").textContent = `Goal: ${crawl.goal?.label || "Survive"} (d4=${crawl.goal?.die || 4})`;
    document.getElementById("wc-day").textContent = `Day ${crawl.day} ${String(crawl.hour).padStart(2, "0")}:00`;
    document.getElementById("wc-fuel").textContent = `Fuel ${crawl.fuel}`; document.getElementById("wc-food").textContent = `Food ${crawl.food}`;
    document.getElementById("wc-creds").textContent = `${crawl.creds} V`; document.getElementById("wc-biome").textContent = BIOMES[cur.biome].name;
    const inPill = document.getElementById("wc-inside-pill"); if (inPill) inPill.textContent = crawl.insideSettlement ? "INSIDE WALLS" : "OUTSIDE";
    const wPill = document.getElementById("wc-weather-pill"); if (wPill && WX) { const ws = WX.getState(crawl.weather?.node, cur.biome); wPill.textContent = `${ws.label} ${ws.mb}mb`; }
    const fPill = document.getElementById("wc-fac-pill"); if (fPill) fPill.textContent = crawl.joinedFaction ? (FACTIONS.find((f) => f.id === crawl.joinedFaction)?.name || crawl.joinedFaction) : "Independent";
    const wBtn = document.getElementById("wc-btn-walls"); if (wBtn) wBtn.textContent = crawl.insideSettlement ? "Exit Walls" : "Step Inside Walls";
    document.getElementById("wc-btn-auto").textContent = autoCrawl ? "Auto: ON" : "Auto: OFF";
    document.getElementById("wc-btn-possess").style.display = autoCrawl ? "inline-block" : "none";
    document.getElementById("wc-node-name").textContent = cur.name || (cur.cleared ? "Cleared Ground" : BIOMES[cur.biome].name);
    document.getElementById("wc-node-tag").textContent = safe ? "SAFE" : cur.cleared ? "CLEAR" : cur.nodeType === "ruin" ? "HOT" : "WILD";
    document.getElementById("wc-node-info").textContent = safe ? "Safe stop. Trade from stash, recruit up to 6, adjust loadouts, invest, rest, or take a contract." : cur.cleared ? "Picked clean. Click a glowing neighbor hex." : cur.nodeType === "ruin" ? "Ruined sprawl. High ambush odds, heavier loot." : "Open stretch. Click a neighbor hex or sweep here.";
    document.getElementById("wc-btn-shop").disabled = !safe; document.getElementById("wc-btn-recruit").disabled = !safe || crawl.party.length >= 6 || crawl.creds < 35;
    document.getElementById("wc-btn-buy-sup").disabled = !safe || crawl.creds < 18; document.getElementById("wc-btn-rest").disabled = crawl.food < 2;
    document.getElementById("wc-btn-enter").textContent = safe ? "Take Contract Skirmish" : "Sweep This Hex";
    if (TR && document.getElementById("wc-claims-box")) document.getElementById("wc-claims-box").textContent = "Claims: " + TR.formatClaimsText(crawl, wcHover ? wcTile(wcHover.col, wcHover.row) : cur, FACTIONS);
    document.getElementById("wc-party-count").textContent = `${crawl.party.length}/6`;
    document.getElementById("wc-party").innerHTML = crawl.party.map((p) => `<div class="unit-row" style="cursor:default;">${p.sprite ? `<img src="${esc(p.sprite)}" alt="" />` : ""}<div style="min-width:0;flex:1;"><div style="color:${crawl.facCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</div><div style="font-size:9px;color:#ccc;">${esc(p.species)} LV${p.level || 1} · HP ${p.hp}/${p.maxHp}</div></div></div>`).join("");
  }
  function drawWorldMap() {
    if (!crawl || document.getElementById("world-ov").classList.contains("hidden")) return;
    const rect = wcCv.parentElement.getBoundingClientRect(), wDpr = BOOT ? Math.min(BOOT.dprCap, window.devicePixelRatio || 1) : Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(300, rect.width - (window.innerWidth > 860 ? 278 : 0)), h = Math.max(220, window.innerWidth > 860 ? rect.height : rect.height - 220);
    if (wcCv.width !== Math.round(w * wDpr) || wcCv.height !== Math.round(h * wDpr)) { wcCv.width = Math.round(w * wDpr); wcCv.height = Math.round(h * wDpr); }
    wcCtx.setTransform(wDpr, 0, 0, wDpr, 0, 0); wcCtx.imageSmoothingEnabled = false; wcCtx.fillStyle = "#121310"; wcCtx.fillRect(0, 0, w, h);
    const gW = WC_COLS * WC_COL_STEP + WC_RX, gH = WC_ROWS * WC_ROW_STEP + WC_RY;
    const baseSc = Math.min((w - 24) / gW, (h - 24) / gH);
    wcScale = baseSc * wcZoom;
    const pCx = crawl.pos.col * WC_COL_STEP, pCy = crawl.pos.row * WC_ROW_STEP + ((crawl.pos.col & 1) ? WC_ROW_STEP * 0.5 : 0);
    if (!wcPanning && wcCamX === 0 && wcCamY === 0) { wcCamX = pCx; wcCamY = pCy; }
    wcOffX = w * 0.5 - wcCamX * wcScale; wcOffY = h * 0.5 - wcCamY * wcScale;
    const adj = new Set(neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => `${n.col},${n.row}`));
    wcCtx.save(); wcCtx.translate(wcOffX, wcOffY); wcCtx.scale(wcScale, wcScale);
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const t = wcTile(c, r), cx = c * WC_COL_STEP, cy = r * WC_ROW_STEP + ((c & 1) ? WC_ROW_STEP * 0.5 : 0), im = getImg(t.base, false);
      if (im && im.complete && im.naturalWidth > 0) wcCtx.drawImage(im, cx - WC_RX, cy - WC_RY, WC_RX * 2, WC_RY * 2);
      else { hexPath(wcCtx, cx, cy, WC_RX, WC_RY); wcCtx.fillStyle = t.biome === "frozen" ? "#6c8799" : t.biome === "silt" ? "#a67d46" : t.biome === "marsh" ? "#3c5434" : "#4f4a3c"; wcCtx.fill(); wcCtx.strokeStyle = "#080807"; wcCtx.lineWidth = 1.5; wcCtx.stroke(); }
      if (t.ov) { const oi = getImg(t.ov, false); if (oi && oi.complete && oi.naturalWidth > 0) wcCtx.drawImage(oi, cx - WC_RX, cy - WC_RY, WC_RX * 2, WC_RY * 2); }
      if (t.cleared) { hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.fillStyle = "rgba(8,8,7,0.38)"; wcCtx.fill(); }
      if (adj.has(`${c},${r}`)) { hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.strokeStyle = "rgba(33,203,194,0.85)"; wcCtx.lineWidth = 2.5; wcCtx.stroke(); }
      if (wcHover && wcHover.col === c && wcHover.row === r) { hexPath(wcCtx, cx, cy, WC_RX - 1, WC_RY - 1); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 3; wcCtx.stroke(); }
      wcCtx.textAlign = "center";
      if (["highrise", "outpost", "dock"].includes(t.nodeType)) { wcCtx.fillStyle = t.nodeType === "highrise" ? "#d9ff3b" : "#21cbc2"; wcCtx.strokeStyle = "#080807"; wcCtx.lineWidth = 2; wcCtx.fillRect(cx - 10, cy - 10, 20, 12); wcCtx.strokeRect(cx - 10, cy - 10, 20, 12); wcCtx.fillStyle = "#080807"; wcCtx.font = "bold 8px monospace"; wcCtx.fillText(t.nodeType === "highrise" ? "HR" : t.nodeType === "dock" ? "DK" : "OP", cx, cy - 1); if (t.name && wcZoom >= 1.25) { wcCtx.fillStyle = "#080807"; wcCtx.fillText(t.name.slice(0, 12), cx + 1, cy + 16); wcCtx.fillStyle = "#f2ede2"; wcCtx.fillText(t.name.slice(0, 12), cx, cy + 15); } }
      else if (t.nodeType === "ruin" && !t.cleared) { wcCtx.fillStyle = "#ff9b3b"; wcCtx.font = "bold 10px monospace"; wcCtx.fillText("!", cx, cy + 3); }
      wcCtx.textAlign = "left";
      if (c === crawl.pos.col && r === crawl.pos.row) { hexPath(wcCtx, cx, cy, WC_RX - 2, WC_RY - 2); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 4; wcCtx.stroke(); const li = crawl.party[0] ? getImg(crawl.party[0].sprite, false) : null; if (li && li.complete && li.naturalWidth > 0) { wcCtx.drawImage(li, cx - 16, cy - 22, 32, 32); wcCtx.strokeStyle = "#d9ff3b"; wcCtx.lineWidth = 2; wcCtx.strokeRect(cx - 16, cy - 22, 32, 32); } }
    }
    if (TR) { TR.drawTerritoryOverlay(wcCtx, crawl, FACTIONS, WC_COLS, WC_ROWS, WC_RX, WC_RY, WC_COL_STEP, WC_ROW_STEP, hexPath, getImg); TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS); }
    if (WX) WX.drawOverworldPressure(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg);
    wcCtx.restore();
  }
  function pickWcHex(sx, sy) {
    const wx = (sx - wcOffX) / wcScale, wy = (sy - wcOffY) / wcScale;
    for (let r = WC_ROWS - 1; r >= 0; r--) for (let c = WC_COLS - 1; c >= 0; c--) if (pointInHex(wx, wy, c * WC_COL_STEP, r * WC_ROW_STEP + ((c & 1) ? WC_ROW_STEP * 0.5 : 0), WC_RX, WC_RY)) return { col: c, row: r };
    return null;
  }
  function travelWcTo(col, row, fromAuto) {
    if (!crawl || hexDist(crawl.pos.col, crawl.pos.row, col, row) !== 1) return;
    crawl.pos = { col, row }; crawl.hour += 3; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
    const prevDay = crawl.day; crawl.insideSettlement = false;
    if (crawl.fuel > 0) crawl.fuel--;
    else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(1, p.hp - 2); }); document.getElementById("wc-msg").textContent = "Out of fuel! Hiking on rations (-2 HP)."; }
    else {
      const deadNames = [];
      crawl.party = crawl.party.filter((p) => { p.hp -= 5; if (p.hp <= 0) { deadNames.push(p.name); return false; } return true; });
      if (deadNames.length) { logWorld(`Starved to death: ${deadNames.join(", ")}`); pushFeed(`Starved to death: ${deadNames.join(", ")}`, "#d82d22"); }
      if (!crawl.party.length) { saveCrawl(); triggerGameOver("Your entire squad starved to death in the wasteland."); return; }
      document.getElementById("wc-msg").textContent = `STARVING! -5 HP${deadNames.length ? ` (${deadNames.length} died)` : ""}`;
    }
    if (crawl.day > prevDay) tickConquestDay();
    const t = wcTile(col, row); t.visited = true; saveCrawl(); refreshWorldUI(); drawWorldMap();
    if (!["highrise", "outpost", "dock"].includes(t.nodeType) && !t.cleared) {
      if (Math.random() < (t.nodeType === "ruin" ? 0.7 : 0.38)) { if (fromAuto) launchCrawlBattle(t); else promptBattleLaunch(t); return; }
      const f = 6 + ((Math.random() * 10) | 0); crawl.creds += f; document.getElementById("wc-msg").textContent = `Quiet stretch. Salvaged ${f} V.`; saveCrawl(); refreshWorldUI();
    }
    if (fromAuto) scheduleAutoCrawlStep();
  }
  function promptBattleLaunch(tile) {
    pendingLaunchTile = tile;
    if ((crawl.battlesFought || 0) >= 1) {
      document.getElementById("pb-confirm-title").textContent = tile.name || "Encounter Ahead";
      document.getElementById("pb-confirm-info").textContent = `Dropping into ${BIOMES[tile.biome].name}. Want to adjust your squad loadouts before starting?`;
      document.getElementById("prebattle-ov").classList.remove("hidden");
    } else launchCrawlBattle(tile);
  }
  function launchCrawlBattle(tile) {
    const safe = ["highrise", "outpost", "dock"].includes(tile.nodeType);
    const totalVal = partyLoadoutValue(crawl.party), avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
    const avgBudget = clamp(Math.round(totalVal / Math.max(1, crawl.party.length)), 90, 220), roll = Math.random();
    let eCount = 3, nf = 2, label = "Patrol";
    if (roll < 0.14) { eCount = 1; label = "Lone Veteran"; } else if (roll < 0.30) { eCount = 2; label = "Hit Pair"; } else if (roll < 0.50) { eCount = clamp(crawl.party.length + 1, 4, 6); label = "Pack Swarm"; } else if (roll < 0.72) { nf = 3; eCount = 3; label = "3-Way Crossfire"; } else eCount = clamp(crawl.party.length, 3, 5);
    pendingEncounter = { col: tile.col, row: tile.row, reward: (safe ? 38 : tile.nodeType === "ruin" ? 48 : 30) + Math.round((avgBudget - 95) * 0.2), eCount, avgLv, avgBudget, label };
    crawl.battlesFought = (crawl.battlesFought || 0) + 1; closeAllOverlays();
    startMatch("crawl", tile.biome, tile.nodeType === "highrise" ? 1 : (Math.random() < 0.5 ? 0 : 1), nf, crawl.party, pendingEncounter);
  }
  function finishCrawlBattle(won) {
    document.getElementById("post-battle-bar").classList.remove("show"); if (!crawl) { openMenu("world"); return; }
    const nextP = [];
    for (let i = 0; i < crawl.party.length; i++) {
      const orig = crawl.party[i], u = units.find((x) => x.side === 0 && x.partyIdx === i);
      if (!u) { nextP.push(orig); continue; }
      if (u.hp > 0 || (u.downed > 0 && !u.looted && won)) { if (won) grantXp(u, 30); orig.hp = u.hp > 0 ? Math.min(u.maxHp, u.hp + (won ? 4 : 0)) : 6; orig.maxHp = u.maxHp; orig.level = u.level; orig.xp = u.xp; orig.str = u.str; orig.dex = u.dex; orig.con = u.con; orig.skill = u.skill; orig.baseMove = u.baseMove; orig.ac = u.ac; orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo; orig.resists = cloneObj(u.resists); if (u.isFeral) { orig.naturalAtk = u.naturalAtk; orig.barkPower = u.barkPower; } orig.kills = u.kills || 0; orig.revivesUsed = u.revivesUsed || 0; nextP.push(orig); }
    }
    if (!nextP.length || (!won && activeGauntlet)) {
      crawl.party = []; saveCrawl(); triggerGameOver(activeGauntlet ? "Your squad was broken inside a warband gauntlet." : "Every fighter died in combat. No mercy respawn."); return;
    }
    if (activeGauntlet && won) {
      if (activeGauntlet.waveIdx + 1 < activeGauntlet.wb.squads.length) {
        activeGauntlet.waveIdx++; const wave = activeGauntlet.wb.squads[activeGauntlet.waveIdx]; crawl.party = nextP;
        pushFeed(`Gauntlet Wave ${activeGauntlet.waveIdx + 1}/${activeGauntlet.wb.squads.length}: ${wave.label} (NO REST!)`, "#d82d22");
        startGauntletWave(activeGauntlet.wb, activeGauntlet.waveIdx, activeGauntlet.biome, activeGauntlet.inside); return;
      }
      activeGauntlet.wb.defeated = true;
      const st = crawl.settlements?.[`${activeGauntlet.wb.col},${activeGauntlet.wb.row}`]; if (st && st.siege?.wbId === activeGauntlet.wb.id) st.siege = null;
      crawl.creds += 95; logWorld(`Defeated ${activeGauntlet.wb.leaderName}'s ${activeGauntlet.wb.gangName || "warband"} (+95 V)`);
      document.getElementById("wc-msg").textContent = `Defeated ${activeGauntlet.wb.leaderName}'s warband! (+95 V bounty)`; activeGauntlet = null;
    }
    crawl.party = nextP;
    let flagTile = null;
    if (won && pendingEncounter) {
      const wt = wcTile(pendingEncounter.col, pendingEncounter.row);
      wt.cleared = true; crawl.creds += pendingEncounter.reward; crawl.food += 2; crawl.fuel += 1;
      if (TR) TR.addClaim(wt, crawl.joinedFaction || crawl.facId, 65);
      document.getElementById("wc-msg").textContent = `Cleared! +${pendingEncounter.reward} V, +2 Food, +1 Fuel.`;
      if (!autoCrawl && wt.nodeType !== "highrise" && wt.nodeType !== "outpost" && wt.nodeType !== "dock" && crawl.party.length >= 2) flagTile = wt;
    }
    pendingEncounter = null; saveCrawl(); openWorldMap();
    if (flagTile && TR) openPlantFlagModal(flagTile);
  }


  // Trader & Loadout Modals
  function openShop() {
    if (!crawl) return;
    shopStock = [...Array(4)].map(() => pickBudgetItem(["sniper", "gun"], 160)).concat([...Array(2)].map(() => pickBudgetItem(["melee"], 90)), [cloneObj(pick(COLOR_NADES))], [...Array(2)].map(() => pickBudgetItem(["heal", "vice"], 60)));
    document.getElementById("shop-ov").classList.remove("hidden"); renderShop();
  }
  function renderShop() {
    document.getElementById("shop-creds").textContent = `${crawl.creds} V`;
    document.getElementById("shop-buy").innerHTML = shopStock.map((it, i) => {
      const cost = clamp(Math.round(itemVal(it) * 0.8), 10, 120);
      return `<div class="shop-row" data-tip-title="${esc(it.display_name || it.name)}" data-tip-body="${esc(buildItemTipBody(it))}">${it.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<div style="flex:1;min-width:0;"><strong>${esc(it.display_name || it.name)}</strong><div style="font-size:9px;color:#bbb;">${esc(it.color ? "grenade" : it.role)}${it.damage ? ` · ${it.damage} dmg` : ""}</div></div><button class="act" data-buy="${i}" data-cost="${cost}" ${crawl.creds < cost ? "disabled" : ""} type="button">${cost} V</button></div>`;
    }).join("") || '<div style="color:#888;padding:8px;">Sold out!</div>';
    document.querySelectorAll("[data-buy]").forEach((b) => { b.onclick = () => { const i = Number(b.dataset.buy), cost = Number(b.dataset.cost), it = shopStock[i]; if (!it || crawl.creds < cost) return; crawl.creds -= cost; crawl.stash.push(cloneObj(it)); shopStock.splice(i, 1); beep(520, 0.08, "sine"); saveCrawl(); refreshWorldUI(); renderShop(); if (it.role !== "resource") { document.getElementById("be-msg").textContent = `You bought ${it.display_name || it.name}. Equip it in Squad Loadout now?`; document.getElementById("buy-equip-ov").classList.remove("hidden"); } }; });
    document.getElementById("shop-stash-sell").innerHTML = crawl.stash.map((it, i) => { const val = Math.max(5, Math.round(itemVal(it) * 0.5)); return `<div class="shop-row">${it.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<div style="flex:1;min-width:0;"><strong>${esc(it.display_name || it.name)}</strong><div style="font-size:9px;color:#bbb;">${esc(it.color ? "grenade" : it.role)}</div></div><button data-sell="${i}" data-val="${val}" type="button">Sell +${val} V</button></div>`; }).join("") || '<div style="color:#888;padding:8px;">Stash empty. Unequip gear in Loadout to sell.</div>';
    document.querySelectorAll("[data-sell]").forEach((b) => { b.onclick = () => { const i = Number(b.dataset.sell); crawl.creds += Number(b.dataset.val); crawl.stash.splice(i, 1); saveCrawl(); refreshWorldUI(); renderShop(); }; });
  }
  function openLoadout(forBattle) { loReturnBattle = !!forBattle; loSelIdx = clamp(loSelIdx, 0, crawl.party.length - 1); document.getElementById("lo-done").style.display = loReturnBattle ? "inline-block" : "none"; document.getElementById("loadout-ov").classList.remove("hidden"); renderLoadout(); }
  function renderLoadout() {
    const p = crawl.party[loSelIdx];
    document.getElementById("lo-unit-list").innerHTML = crawl.party.map((m, i) => `<div class="unit-row${i === loSelIdx ? " sel" : ""}" data-lou="${i}">${m.sprite ? `<img src="${esc(m.sprite)}" alt="" />` : ""}<div style="min-width:0;"><div>${esc(m.name)}</div><div style="font-size:9px;color:#bbb;">${esc(m.species)} LV${m.level || 1}</div></div></div>`).join("");
    document.querySelectorAll("[data-lou]").forEach((el) => { el.onclick = () => { loSelIdx = Number(el.dataset.lou); renderLoadout(); }; });
    if (p.isFeral) { document.getElementById("lo-detail").innerHTML = `<p style="font-size:10px;color:#c5b66e;line-height:1.5;">${esc(p.name)} is a feral ${esc(p.species)} - natural ${esc(p.naturalAtk.display_name)} (${p.naturalAtk.damage} dmg), Dash move, and ${esc(p.vocal)} (-${p.barkPower} AC).</p>`; document.getElementById("lo-stash").innerHTML = '<div style="color:#888;padding:8px;">Pick a sentient unit to swap gear.</div>'; return; }
    const row = (lbl, item, k, sub) => `<div class="lo-slot-row"><span><strong>${lbl}:</strong> ${esc(item ? (item.display_name || item.name) : "Empty")}</span>${item ? `<button type="button" data-unq="${k}" data-sub="${sub ?? ""}">Unequip</button>` : ""}</div>`;
    document.getElementById("lo-detail").innerHTML = row("Gun", p.weapon, "weapon") + row("Melee", p.melee, "melee") + row("Grenade", p.nade, "nade") + row("Item 1", p.items[0], "item", 0) + row("Item 2", p.items[1], "item", 1) + row("Item 3", p.items[2], "item", 2);
    document.querySelectorAll("[data-unq]").forEach((b) => { b.onclick = () => { const k = b.dataset.unq, s = Number(b.dataset.sub); if (k === "item") { if (p.items[s]) { crawl.stash.push(p.items[s]); p.items[s] = null; } } else if (p[k]) { crawl.stash.push(p[k]); p[k] = null; } saveCrawl(); renderLoadout(); }; });
    document.getElementById("lo-stash").innerHTML = crawl.stash.map((it, i) => { const ok = it.role !== "resource"; return `<div class="shop-row">${it.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<div style="flex:1;min-width:0;"><strong>${esc(it.display_name || it.name)}</strong><div style="font-size:9px;color:#bbb;">${esc(it.color ? "grenade" : it.role)}</div></div><button class="act" data-eq="${i}" ${!ok ? "disabled" : ""} type="button">${ok ? "Equip" : "Scrap"}</button></div>`; }).join("") || '<div style="color:#888;padding:8px;">Stash empty.</div>';
    document.querySelectorAll("[data-eq]").forEach((b) => { b.onclick = () => { const i = Number(b.dataset.eq), it = crawl.stash[i]; if (!it) return; let old = null; if (it.color) { old = p.nade; p.nade = it; } else if (it.role === "sniper" || it.role === "gun") { old = p.weapon; p.weapon = it; } else if (it.role === "melee") { old = p.melee; p.melee = it; } else if (it.role === "heal" || it.role === "vice") { const e = p.items.indexOf(null); if (e >= 0) p.items[e] = it; else { old = p.items[0]; p.items[0] = it; } } else return; crawl.stash.splice(i, 1); if (old) crawl.stash.push(old); beep(480, 0.06, "sine"); saveCrawl(); renderLoadout(); }; });
  }

  function closeAllOverlays() {
    ["menu-ov", "world-ov", "shop-ov", "buy-equip-ov", "loadout-ov", "prebattle-ov", "possess-ov-1", "possess-ov-2", "sim-ov", "hub-ov", "gameover-ov", "flag-ov"].forEach((id) => document.getElementById(id)?.classList.add("hidden"));
    document.getElementById("post-battle-bar")?.classList.remove("show");
  }
  function openMenu(tabName) {
    stopAllBackgroundLoops(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; } if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    closeAllOverlays(); document.getElementById("menu-ov").classList.remove("hidden");
    if (tabName) { document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName)); document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`)); }
    updateCrawlSaveInfo(); refreshUI();
  }
  function startMatch(newMode, bId, sIdx, nf, customParty, encCfg) {
    const _keepAuto = (newMode === "crawl") && autoCrawl;
    matchId++; stopAllBackgroundLoops(_keepAuto); purgeUnusedCaches(); squadComms = {}; combatLoop = W.createLoopTracker(8);
    mode = newMode; tracers = []; particles = []; floats = []; rings = []; if (FX) FX.clearFx();
    gameOver = false; turn = 1; activeSide = 0; lastSoundPos = null; stagnationRounds = 0; dmgThisRound = false; selItemIdx = 0; actionMode = "primary";
    nFactions = mode === "tut" ? 2 : clamp(Number(nf) || 2, 2, 4); buildMap(bId, sIdx);
    const cid = (mode === "crawl" && crawl) ? crawl.facId : document.getElementById("sel-fac").value;
    const baseFac = FACTIONS.find((f) => f.id === cid) || FACTIONS[0], ordered = [baseFac].concat(FACTIONS.filter((f) => f.id !== baseFac.id).sort(() => Math.random() - 0.5)).slice(0, nFactions);
    const _ssTags = [];
    units = ordered.flatMap((f, idx) => {
      if (idx === 0 && customParty) return spawnSquad(idx, f, customParty);
      if (mode === "crawl" && encCfg) return spawnSquad(idx, f, null, encCfg.eCount, encCfg.avgLv, encCfg.avgBudget);
      if (mode === "screen") {
        const r = Math.random();
        let cnt = 3, lv = 1, bud = 105, lbl = "Crew";
        if (r < 0.18) { cnt = 4; lv = 1 + ((Math.random() * 2) | 0); bud = 90; lbl = "Rookies"; }
        else if (r < 0.40) { cnt = 3; lv = 2 + ((Math.random() * 4) | 0); bud = 125; lbl = "Squad"; }
        else if (r < 0.62) { cnt = 3; lv = 5 + ((Math.random() * 4) | 0); bud = 165; lbl = "Vets"; }
        else if (r < 0.80) { cnt = 2; lv = 8 + ((Math.random() * 4) | 0); bud = 200; lbl = "Legends"; }
        else { cnt = 1; lv = 11 + ((Math.random() * 4) | 0); bud = 240; lbl = "Boss"; }
        _ssTags.push(`${f.name.split(" ")[0]} LV${lv} ${lbl}`);
        return spawnSquad(idx, f, null, cnt, lv, bud);
      }
      return spawnSquad(idx, f, null, 3, 1, 105);
    });
    assignSquadCrushes(units);
    selId = units[0]?.id || null; setZoom(MAP_SIZES[sizeIdx].zoom); closeAllOverlays();
    document.getElementById("kill-feed").innerHTML = ""; pushFeed(`${encCfg?.label ? `${encCfg.label}: ` : ""}${ordered.map((f) => f.name).join(" vs ")} - ${BIOMES[biomeId].name}`, "#21cbc2");
    setTutStep(mode === "tut" ? 0 : -1);
    if (units[0]) { const p = hexCenterWorld(units[0].col, units[0].row, tAt(units[0].col, units[0].row).z); camX = targetCamX = p.cx; camY = targetCamY = p.cy; }
    refreshUI(); markDirty(); startMpTimer();
    if (isSpectating()) { dbgLog("INFO", `AI mode active (mode=${mode}, autoCrawl=${autoCrawl})`); queueNextAiUnit(0); }
    if (mode === "net" && mySlot === 0) sendSyncState();
  }
  const startScreensaver = () => startMatch("screen", pick(Object.keys(BIOMES)), (BOOT && BOOT.capTier >= 2) ? 0 : (Math.random() < 0.5 ? 1 : (Math.random() < 0.7 ? 0 : 2)), (BOOT && BOOT.capTier >= 2) ? (2 + ((Math.random() * 2) | 0)) : (2 + ((Math.random() * 3) | 0)), null, null);

  // Conquest, Garrison, Sieges, Game Over, Plant Flag
  function clearGoTimer() { if (goAutoTimer) { clearTimeout(goAutoTimer); goAutoTimer = null; } }
  function triggerGameOver(msg) {
    clearTimers(); clearGoTimer(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    logWorld(`GAME OVER: ${msg}`);
    if (autoCrawl) {
      document.getElementById("wc-msg").textContent = `${msg} Rolling fresh AI squad in 3s...`;
      pushFeed("Auto-Runner wiped - rolling new squad...", "#d82d22");
      closeAllOverlays(); document.getElementById("world-ov").classList.remove("hidden");
      autoCrawlTimer = setTimeout(() => { if (autoCrawl) newCrawl(pick(FACTIONS).id, true); }, 3200);
      return;
    }
    closeAllOverlays();
    document.getElementById("go-msg").textContent = `${msg} Returning to Screensaver in 60s if idle.`;
    document.getElementById("gameover-ov").classList.remove("hidden");
    goAutoTimer = setTimeout(() => { if (!document.getElementById("gameover-ov").classList.contains("hidden")) { pushFeed("Idle on Game Over 60s - running Screensaver.", "#c5b66e"); startScreensaver(); } }, 60000);
  }
  function tickConquestDay() {
    if (!crawl) return;
    const logs = [];
    if (WX) {
      const curBio = wcTile(crawl.pos.col, crawl.pos.row)?.biome || "shaft";
      const ws = WX.stepOverworldWeather(crawl, WC_COLS, WC_ROWS, curBio);
      logs.push(`Weather front: ${ws.label} (${ws.pressure} ${ws.mb}mb)`);
    }
    if (ST) logs.push(...ST.processDailyPayouts(crawl, pickBudgetItem));
    if (ST && WB) {
      logs.push(...ST.stepSettlementDiplomacy(crawl, FACTIONS, (fObj, sc, sr) => {
        const wb = WB.createWarband(fObj, sc, sr, 2, 1, 105, false, N, buildMemberProfile, ROSTER);
        crawl.warbands.push(wb); return wb;
      }));
    }
    if (WB) logs.push(...WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn));
    if (ST) logs.push(...ST.tickSieges(crawl, (st) => {
      const dead = [];
      crawl.party = crawl.party.filter((p) => { p.hp -= 5; if (p.hp <= 0) { dead.push(p.name); return false; } return true; });
      if (dead.length) logs.push(`Starved inside besieged ${st.name}: ${dead.join(", ")}`);
      if (!crawl.party.length) triggerGameOver(`Your squad starved to death trapped inside besieged ${st.name}.`);
    }));
    if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);
    if (logs.length) document.getElementById("wc-msg").textContent = logs[0];
    logs.forEach((l) => logWorld(l)); logs.slice(0, 2).forEach((l) => pushFeed(l, "#c5b66e"));
  }
  function startGauntletWave(wb, waveIdx, bio, inside) {
    const wave = wb.squads[waveIdx]; activeGauntlet = { wb, waveIdx, biome: bio, inside }; pendingEncounter = null; closeAllOverlays();
    startMatch("crawl", bio, inside ? 0 : 1, 2, crawl.party, null);
    const fObj = { id: wb.facId, name: wb.facName, col: wb.facCol };
    units = units.filter((u) => u.side === 0).concat(spawnSquad(1, fObj, wave.members));
    selId = units[0]?.id || null;
    pushFeed(`Gauntlet ${waveIdx + 1}/${wb.squads.length}: ${wave.label}${inside ? " (INSIDE WALLS)" : " (OUTSIDE)"}`, "#d82d22");
    refreshUI(); markDirty(); if (isSpectating()) queueNextAiUnit(0);
  }
  function ensureInsideSettlement(label, onEntered) {
    if (!crawl) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row);
    const isHub = ["highrise", "outpost", "dock"].includes(cur.nodeType);
    if (!isHub || crawl.insideSettlement) { onEntered(); return; }
    const st = crawl.settlements?.[`${cur.col},${cur.row}`];
    if (st && st.siege) {
      document.getElementById("wc-msg").textContent = `${st.name} is under siege! Break the siege outside the walls first.`;
      pushFeed(`Gates barred at ${st.name} - siege active outside!`, "#d82d22");
      return;
    }
    if (st && crawl.joinedFaction && crawl.joinedFaction !== st.ownerFacId) {
      pendingLaunchTile = cur;
      document.getElementById("pb-confirm-title").textContent = `Hostile Gate @ ${st.name}`;
      document.getElementById("pb-confirm-info").textContent = `${st.ownerFacName} guards bar you from ${label}. Fight your way inside the walls?`;
      document.getElementById("prebattle-ov").classList.remove("hidden");
      return;
    }
    crawl.insideSettlement = true;
    logWorld(`Entered ${st?.name || "settlement"} walls (${label})`);
    saveCrawl(); refreshWorldUI();
    onEntered();
  }
  function openHubModal() {
    if (!crawl || !ST) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row), st = crawl.settlements?.[`${cur.col},${cur.row}`];
    if (!st) { document.getElementById("wc-msg").textContent = "Step onto a Highrise, Outpost, or Dock first."; return; }
    document.getElementById("hub-title").textContent = `${st.name} (${st.nodeType})`;
    if (ST && ST.ensureHubStocks) ST.ensureHubStocks(st);
    const _hIcon = getFacIcon(st.ownerFacId);
    const _hStat = ST && ST.getStockStatus ? ST.getStockStatus(st) : "STEADY";
    const _hCont = ST && ST.isSettlementContested && ST.isSettlementContested(crawl, st);
    document.getElementById("hub-owner").innerHTML = `${_hIcon ? `<img class="fac-badge-xs" src="${esc(_hIcon)}" alt="" />` : ""}Held by ${esc(st.ownerFacName)}${crawl.joinedFaction === st.ownerFacId ? " (ALLY 0% TAX)" : " (30% TAX)"} | ${_hStat}${_hCont ? " | CONTESTED" : ""}`;
    let _stkBar = document.getElementById("hub-stock-strip");
    if (!_stkBar) {
      _stkBar = document.createElement("div"); _stkBar.id = "hub-stock-strip"; _stkBar.className = "hub-stock-strip";
      const _sg = document.getElementById("hub-siege-box"); if (_sg && _sg.parentNode) _sg.parentNode.insertBefore(_stkBar, _sg);
    }
    _stkBar.innerHTML = `<span class="hub-stock-pill${st.vStock < 25 ? " low" : st.vStock >= 120 ? " rich" : ""}">Vredits ${st.vStock ?? 0}/${st.maxV ?? 150}</span><span class="hub-stock-pill${st.foodStock < 20 ? " low" : st.foodStock >= 75 ? " rich" : ""}">Food ${st.foodStock ?? 0}/${st.maxFood ?? 100}</span><span class="hub-stock-pill${st.fuelStock < 8 ? " low" : ""}">Fuel ${st.fuelStock ?? 0}/${st.maxFuel ?? 50}</span><span class="hub-stock-pill">Scrap ${st.scrapStock ?? 0}/${st.maxScrap ?? 60}</span><span class="hub-stock-pill">Militia ${st.militia ?? 0}</span>`;
    const jfBtn = document.getElementById("hub-join-fac");
    jfBtn.disabled = crawl.joinedFaction === st.ownerFacId;
    jfBtn.textContent = crawl.joinedFaction === st.ownerFacId ? "Allied" : `Join ${st.ownerFacName}`;
    jfBtn.onclick = () => {
      crawl.joinedFaction = st.ownerFacId;
      const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
      const wb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
      logWorld(`Joined ${st.ownerFacName}; rival ${wb.leaderName}'s ${wb.gangName || "warband"} marched!`);
      pushFeed(`Joined ${st.ownerFacName}! Rival ${wb.leaderName}'s warband marched!`, "#d82d22");
      saveCrawl(); refreshWorldUI(); openHubModal();
    };
    const sgBox = document.getElementById("hub-siege-box");
    if (st.siege) {
      sgBox.style.display = "block";
      sgBox.innerHTML = `<strong style="color:var(--vermilion);">UNDER SIEGE by ${esc(st.siege.attackerName)} (${esc(st.siege.facName)}) - ${st.siege.daysLeft}d left</strong> <button id="hub-break-siege" class="warn" type="button" style="margin-left:8px;">Fight ${crawl.insideSettlement ? "Inside Walls" : "Outside Walls"}</button>`;
      document.getElementById("hub-break-siege").onclick = () => { const wb = (crawl.warbands || []).find((w) => w.id === st.siege.wbId); if (wb) startGauntletWave(wb, 0, cur.biome, !!crawl.insideSettlement); };
    } else sgBox.style.display = "none";
    document.getElementById("hub-collect").onclick = () => { const r = ST.collectAtSettlement(crawl, cur); document.getElementById("wc-msg").textContent = r.msg; logWorld(r.msg); saveCrawl(); refreshWorldUI(); openHubModal(); };
    document.getElementById("hub-invest-list").innerHTML = ST.allowedTypesFor(st.nodeType).map((def) => {
      const owned = st.improvement?.id === def.id, locked = st.improvement && !owned, nextT = owned ? st.improvement.tier + 1 : 1, tDef = nextT <= 3 ? def.tiers[nextT - 1] : null;
      return `<div class="shop-row"><div style="flex:1;"><strong>${esc(def.name)}${owned ? ` (T${st.improvement.tier})` : ""}</strong><div style="font-size:9px;color:#bbb;">${esc(def.desc)}</div></div><button class="act" data-inv="${def.id}" ${locked || !tDef || crawl.creds < tDef.cost ? "disabled" : ""} type="button">${tDef ? `T${nextT} (${tDef.cost}V)` : "MAX"}</button></div>`;
    }).join("");
    document.querySelectorAll("[data-inv]").forEach((b) => { b.onclick = () => { const r = ST.investOrUpgrade(crawl, cur, b.dataset.inv); document.getElementById("wc-msg").textContent = r.msg; logWorld(r.msg); saveCrawl(); refreshWorldUI(); openHubModal(); }; });
    document.getElementById("hub-gar-list").innerHTML = st.garrison.map((g, i) => `<div class="shop-row"><div style="flex:1;"><strong>${esc(g.name)}</strong> (${g.hp}/${g.maxHp} HP)</div><button data-pull="${i}" ${crawl.party.length >= 6 ? "disabled" : ""} type="button">Pull Out</button></div>`).join("") || '<div style="color:#888;font-size:9px;">No wardens stationed.</div>';
    document.querySelectorAll("[data-pull]").forEach((b) => { b.onclick = () => { const r = ST.withdrawUnit(crawl, cur, Number(b.dataset.pull)); document.getElementById("wc-msg").textContent = r.msg; logWorld(r.msg); saveCrawl(); refreshWorldUI(); openHubModal(); }; });
    document.getElementById("hub-party-list").innerHTML = crawl.party.map((p, i) => `<div class="shop-row"><div style="flex:1;"><strong>${esc(p.name)}</strong> (${p.hp}/${p.maxHp} HP)</div><button data-park="${i}" ${crawl.party.length <= 1 || st.garrison.length >= 4 ? "disabled" : ""} type="button">Station</button></div>`).join("");
    document.querySelectorAll("[data-park]").forEach((b) => { b.onclick = () => { const r = ST.stationUnit(crawl, cur, Number(b.dataset.park)); document.getElementById("wc-msg").textContent = r.msg; logWorld(r.msg); saveCrawl(); refreshWorldUI(); openHubModal(); }; });
    document.getElementById("hub-ov").classList.remove("hidden");
  }
  function openPlantFlagModal(tile) {
    _flagTargetTile = tile;
    document.getElementById("flag-name").value = TR.generateOutpostName();
    document.getElementById("flag-warden").innerHTML = crawl.party.map((p, i) => `<option value="${i}">${esc(p.name)} (${esc(p.species)}, LV ${p.level || 1})</option>`).join("");
    document.getElementById("flag-ov").classList.remove("hidden");
  }


  // Event Wiring
  const facHtml = FACTIONS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
  document.getElementById("sel-fac").innerHTML = facHtml; document.getElementById("wc-fac").innerHTML = facHtml;
  document.getElementById("ws-url").value = defaultRelayUrl();
  document.querySelectorAll(".tab-btn").forEach((btn) => { btn.onclick = () => { document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn)); document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${btn.dataset.tab}`)); if (btn.dataset.tab === "world") updateCrawlSaveInfo(); }; });

      const _tsBtn = document.getElementById("btn-timescale");
  if (_tsBtn) {
    _tsBtn.textContent = `${timeScale}x`;
    _tsBtn.onclick = () => {
      const opts = [0.5, 1, 2, 3];
      timeScale = opts[(opts.indexOf(timeScale) + 1) % opts.length];
      _tsBtn.textContent = `${timeScale}x`;
      try { localStorage.setItem("gp_rpt_timescale", String(timeScale)); } catch (_) {}
      pushFeed(`Time scale set to ${timeScale}x`, "#21cbc2");
    };
  }
  document.getElementById("btn-fps").onclick = () => {
    const order = ["full", "mid", "pi", "potato"];
    const curId = (window.RPT_BOOT_PROFILE && window.RPT_BOOT_PROFILE.id) || gfxModePref || "full";
    const nextId = order[(order.indexOf(curId) + 1) % order.length];
    if (window.RPTBoot && window.RPTBoot.lockAndReload) {
      window.RPTBoot.lockAndReload(nextId);
    } else {
      try {
        localStorage.setItem("gp_rpt_cap", nextId);
        localStorage.setItem("gp_rpt_potato", nextId === "potato" ? "1" : "0");
        localStorage.setItem("gp_rpt_low", (nextId === "potato" || nextId === "pi") ? "1" : "0");
      } catch (_) {}
      window.location.replace(window.location.pathname);
    }
  };
  document.getElementById("btn-menu").onclick = () => openMenu();
  document.getElementById("m-resume").onclick = () => { closeAllOverlays(); markDirty(); if (isSpectating()) queueNextAiUnit(0); };
  document.getElementById("btn-world-toggle").onclick = () => openWorldMap();
  document.getElementById("btn-possess").onclick = openPossessPrompt;
  document.getElementById("wc-btn-possess").onclick = openPossessPrompt;
  document.getElementById("pos1-no").onclick = () => document.getElementById("possess-ov-1").classList.add("hidden");
  document.getElementById("pos1-yes").onclick = () => { document.getElementById("possess-ov-1").classList.add("hidden"); document.getElementById("possess-ov-2").classList.remove("hidden"); };
  document.getElementById("pos2-no").onclick = () => document.getElementById("possess-ov-2").classList.add("hidden");
  document.getElementById("pos2-yes").onclick = executePossession;
  document.getElementById("btn-side-toggle").onclick = () => document.getElementById("side-panel").classList.toggle("open");
  function setZCap(val) {
    viewZCap = val >= maxMapZ ? 99 : Math.max(0, val);
    const zl = document.getElementById("btn-z-label");
    if (zl) { zl.textContent = viewZCap >= 99 ? "Z:ALL" : `Z<=${viewZCap}`; zl.classList.toggle("is-sliced", viewZCap < 99); }
    bakeAllTerrain(); bakeAtmosphere(); markDirty();
  }
  document.getElementById("btn-z-down")?.addEventListener("click", () => setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) - 2));
  document.getElementById("btn-z-up")?.addEventListener("click", () => setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) + 2));
  document.getElementById("btn-z-label")?.addEventListener("click", () => setZCap(99));
  document.getElementById("btn-overwatch")?.addEventListener("click", () => { if (isHumanTurn()) enterOverwatch(getActiveUnit()); });
  const _PART_ORDER = ["auto", "head", "hand", "legs", "arm"];
  document.getElementById("btn-aim-part")?.addEventListener("click", () => { calledBodyPart = _PART_ORDER[(_PART_ORDER.indexOf(calledBodyPart) + 1) % _PART_ORDER.length]; const ab = document.getElementById("btn-aim-part"); if (ab) ab.textContent = `AIM: ${calledBodyPart.toUpperCase()}`; });
  document.getElementById("btn-snap-toggle")?.addEventListener("click", (ev) => {
    autoSnapTarget = !autoSnapTarget;
    ev.currentTarget.textContent = autoSnapTarget ? "SNAP: ON" : "SNAP: OFF";
    ev.currentTarget.classList.toggle("is-on", autoSnapTarget);
    markDirty();
  });
  document.getElementById("btn-cam-center").onclick = () => { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); };
  document.getElementById("btn-zoom-in").onclick = () => setZoom(zoom * 1.18);
  document.getElementById("btn-zoom-out").onclick = () => setZoom(zoom * 0.85);
  document.getElementById("btn-zoom-reset").onclick = () => setZoom(1.0);
  document.getElementById("btn-skip-tut").onclick = () => { mode = "solo"; setTutStep(-1); };

  document.getElementById("m-solo").onclick = () => startMatch("solo", document.getElementById("sel-biome").value, document.getElementById("sel-size").value, document.getElementById("sel-nf").value);
  document.getElementById("m-hotseat").onclick = () => startMatch("hotseat", document.getElementById("sel-biome").value, document.getElementById("sel-size").value, document.getElementById("sel-nf").value);
  document.getElementById("m-screen").onclick = startScreensaver;
  document.getElementById("m-tut").onclick = () => startMatch("tut", "shaft", 0, 2);

  document.getElementById("wc-new").onclick = () => newCrawl(document.getElementById("wc-fac").value, false);
  document.getElementById("wc-auto-new").onclick = () => { autoCrawl = true; newCrawl(document.getElementById("wc-fac").value, true); };
  document.getElementById("btn-sim-autorun").onclick = () => { autoCrawl = true; newCrawl(pick(FACTIONS).id, true); };
  document.getElementById("wc-cont").onclick = () => { const s = loadCrawl(); if (s) { crawl = s; autoCrawl = false; ensureCrawlStructs(crawl); crawl.tiles.forEach((t) => { getImg(t.base, false); if (t.ov) getImg(t.ov, false); }); openWorldMap(); } };
  document.getElementById("wc-btn-auto").onclick = () => { autoCrawl = !autoCrawl; if (!autoCrawl && autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; } refreshWorldUI(); if (autoCrawl) scheduleAutoCrawlStep(); };
  document.getElementById("wc-btn-menu").onclick = () => openMenu("world");
  document.getElementById("wc-btn-save").onclick = () => { saveCrawl(); document.getElementById("wc-msg").textContent = "Crawl saved in this browser."; };
  document.getElementById("wc-btn-enter").onclick = () => { if (crawl) promptBattleLaunch(wcTile(crawl.pos.col, crawl.pos.row)); };
  document.getElementById("wc-btn-loadout").onclick = () => openLoadout(false);
  document.getElementById("wc-btn-shop").onclick = () => ensureInsideSettlement("Trade", openShop);
  document.getElementById("wc-btn-hub")?.addEventListener("click", () => ensureInsideSettlement("Fief Hub", openHubModal));
  document.getElementById("hub-close")?.addEventListener("click", () => document.getElementById("hub-ov").classList.add("hidden"));
  document.getElementById("wc-btn-walls")?.addEventListener("click", () => {
    if (!crawl) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row);
    if (!["highrise", "outpost", "dock"].includes(cur.nodeType)) { document.getElementById("wc-msg").textContent = "No walls on wild hexes."; return; }
    crawl.insideSettlement = !crawl.insideSettlement;
    saveCrawl(); refreshWorldUI();
  });
  document.getElementById("wc-btn-recruit").onclick = () => ensureInsideSettlement("Recruit", () => { if (!crawl || crawl.party.length >= 6 || crawl.creds < 35) return; const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, { isLeader: false }) : pick(N.cleanRosterPool(ROSTER, crawl.facId)), 1, 100, new Set(crawl.party.map((x) => x.name))); crawl.creds -= 35; crawl.party.push(pr); beep(580, 0.1, "sine"); logWorld(`Recruited ${pr.name} (${pr.species})`); document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); });
  document.getElementById("wc-btn-buy-sup").onclick = () => ensureInsideSettlement("Buy Supplies", () => { if (!crawl || crawl.creds < 18) return; const _curSt = crawl.settlements?.[`${crawl.pos.col},${crawl.pos.row}`]; if (_curSt && ST && ST.ensureHubStocks) { ST.ensureHubStocks(_curSt); if (_curSt.foodStock < 4 && _curSt.fuelStock < 2) { document.getElementById("wc-msg").textContent = `${_curSt.name} is depleted! Move to another hub.`; return; } const fBuy = Math.min(4, _curSt.foodStock); const fuBuy = Math.min(4, _curSt.fuelStock); _curSt.foodStock -= fBuy; _curSt.fuelStock -= fuBuy; crawl.creds -= 18; crawl.fuel += fuBuy; crawl.food += fBuy; } else { crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; } beep(490, 0.08, "sine"); logWorld("Bought +4 Fuel / +4 Food (-18 V)"); document.getElementById("wc-msg").textContent = "Bought +4 Fuel and +4 Food."; saveCrawl(); refreshWorldUI(); });
  document.getElementById("wc-btn-rest").onclick = () => { if (!crawl || crawl.food < 2) return; const pd = crawl.day; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; } crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); }); if (crawl.day > pd) tickConquestDay(); logWorld("Rested 8h (+10 HP each)"); document.getElementById("wc-msg").textContent = "Rested 8h (+10 HP each)."; saveCrawl(); refreshWorldUI(); };

  document.getElementById("wc-btn-log")?.addEventListener("click", () => {
    if (!crawl || !CS) return;
    const md = CS.formatSingleWorldLog(crawl); lastSimMd = md;
    document.getElementById("sim-md").value = md; document.getElementById("sim-copy").disabled = false; document.getElementById("sim-download").disabled = false;
    document.getElementById("sim-progress-fill").style.width = "100%"; document.getElementById("sim-status").textContent = "World Log ready! Copied to clipboard - or click Download .md.";
    S.copyMarkdown(md, (ok) => { document.getElementById("wc-msg").textContent = ok ? "Copied World Log Markdown!" : "Opened World Log viewer (copy manually)."; });
    document.getElementById("sim-ov").classList.remove("hidden");
  });
  document.getElementById("wc-btn-export")?.addEventListener("click", () => { if (crawl) S.downloadMarkdown(JSON.stringify(crawl, null, 2), `radiopunk-world-day${crawl.day}.json`); });
  document.getElementById("wc-btn-import")?.addEventListener("click", () => document.getElementById("wc-import-file").click());
  document.getElementById("wc-import-file")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const rd = new FileReader(); rd.onload = () => { try { crawl = JSON.parse(rd.result); ensureCrawlStructs(crawl); saveCrawl(); openWorldMap(); } catch (_) { dbgLog("ERR", "Invalid world JSON import"); alert("Invalid world JSON."); } };
    rd.readAsText(f);
  });
  document.getElementById("go-new")?.addEventListener("click", () => { clearGoTimer(); newCrawl(document.getElementById("wc-fac").value, false); });
  document.getElementById("go-load")?.addEventListener("click", () => { clearGoTimer(); const s = loadCrawl(); if (s && s.party?.length) { crawl = s; ensureCrawlStructs(crawl); openWorldMap(); } else openMenu("world"); });

  document.getElementById("flag-skip")?.addEventListener("click", () => { document.getElementById("flag-ov").classList.add("hidden"); _flagTargetTile = null; });
  document.getElementById("flag-plant")?.addEventListener("click", () => {
    if (!_flagTargetTile || !crawl || !TR) return;
    const fObj = FACTIONS.find((f) => f.id === (crawl.joinedFaction || crawl.facId)) || FACTIONS[0];
    const r = TR.foundSettlementFromHex(crawl, _flagTargetTile, document.getElementById("flag-name").value, Number(document.getElementById("flag-warden").value) || 0, fObj);
    document.getElementById("flag-ov").classList.add("hidden");
    if (r.ok) { logWorld(r.msg); pushFeed(r.msg, "#d9ff3b"); document.getElementById("wc-msg").textContent = r.msg; saveCrawl(); refreshWorldUI(); drawWorldMap(); }
    _flagTargetTile = null;
  });

  document.getElementById("shop-close").onclick = () => document.getElementById("shop-ov").classList.add("hidden");
  document.getElementById("be-stash").onclick = () => document.getElementById("buy-equip-ov").classList.add("hidden");
  document.getElementById("be-equip").onclick = () => { document.getElementById("buy-equip-ov").classList.add("hidden"); document.getElementById("shop-ov").classList.add("hidden"); openLoadout(false); };
  document.getElementById("lo-close").onclick = () => document.getElementById("loadout-ov").classList.add("hidden");
  document.getElementById("lo-done").onclick = () => { document.getElementById("loadout-ov").classList.add("hidden"); if (pendingLaunchTile) { launchCrawlBattle(pendingLaunchTile); pendingLaunchTile = null; } };
  document.getElementById("pb-btn-edit").onclick = () => { document.getElementById("prebattle-ov").classList.add("hidden"); openLoadout(true); };
  document.getElementById("pb-btn-go").onclick = () => { document.getElementById("prebattle-ov").classList.add("hidden"); if (pendingLaunchTile) { launchCrawlBattle(pendingLaunchTile); pendingLaunchTile = null; } };
  document.getElementById("pb-btn-cancel").onclick = () => document.getElementById("prebattle-ov").classList.add("hidden");

  document.getElementById("btn-run-sim-live")?.addEventListener("click", () => {
    const stats = {
      battles: [], factions: {}, weapons: {}, grenades: {}, mvps: [], elapsedMs: 0,
      kinds: { sentient: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 }, feral: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 } },
      totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0, doors: 0, owShots: 0, scared: 0, adrenal: 0, hooks: 0, climbs: 0, zips: 0, poses: 0, crushCoop: 0, trades: 0 },
    };
    const t0 = performance.now(); let battleNum = 0;
    function nextLive() {
      battleNum++;
      if (battleNum > 10) {
        stats.elapsedMs = Math.round(performance.now() - t0); liveSim = null;
        lastSimMd = S.buildMarkdown(stats); document.getElementById("sim-md").value = lastSimMd;
        document.getElementById("sim-copy").disabled = false; document.getElementById("sim-download").disabled = false;
        document.getElementById("sim-progress-fill").style.width = "100%";
        document.getElementById("sim-status").textContent = "Live 10x complete! Copy Markdown or click Download .md.";
        document.getElementById("sim-ov").classList.remove("hidden"); return;
      }
      const b = pick(Object.keys(BIOMES)), sz = Math.random() < 0.65 ? 0 : 1, nf = 2 + ((Math.random() * 2) | 0);
      document.getElementById("sel-fac").value = pick(FACTIONS).id;
      startMatch("screen", b, sz, nf, null, null); clearTimers();
      liveSim = { stats, battleNum, row: { num: battleNum, biome: BIOMES[b].name, size: `${cols}x${rows}`, factions: Array.from(new Set(units.map((u) => u.facName.split(" ")[0]))).join(" vs "), winner: "Draw", turns: 0, alive: 0, total: units.length, shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 } };
      pushFeed(`LIVE 10x [${battleNum}/10]: ${liveSim.row.factions} - ${BIOMES[b].name}`, "#21cbc2");
      function stepFast() {
        if (!liveSim || liveSim.battleNum !== battleNum) return;
        try {
          if (tracers.length > 0) { setTimeout(stepFast, 55); return; }
          if (gameOver || turn > 40) {
            const alive = units.filter((u) => u.hp > 0);
            liveSim.row.turns = turn; liveSim.row.alive = alive.length; liveSim.row.winner = alive.length ? alive[0].facName : "Draw";
            stats.battles.push(liveSim.row);
            for (const fn of new Set(units.map((u) => u.facName))) { const f = stats.factions[fn] || (stats.factions[fn] = { name: fn, matches: 0, wins: 0, turnsSum: 0, kills: 0, downs: 0, deaths: 0 }); f.matches++; f.turnsSum += turn; if (fn === liveSim.row.winner) f.wins++; }
            for (const u of units) {
              const ft = stats.factions[u.facName]; if (ft) { ft.kills += u.kills || 0; ft.downs += u._simDowns || 0; if (u.hp <= 0) ft.deaths++; }
              const k = stats.kinds[u.isFeral ? "feral" : "sentient"]; k.units++; if (u.hp > 0) k.survived++; k.kills += u.kills || 0; k.barks += u._simBarks || 0; k.dashes += u._simDashes || 0; k.dmg += u._simDmg || 0;
              stats.mvps.push({ name: u.name, species: u.species, fac: u.facName, battle: battleNum, kills: u.kills || 0, dmg: u._simDmg || 0, revives: u._simRevives || 0, loots: u._simLoots || 0, alive: u.hp > 0 });
            }
            setTimeout(nextLive, 350); return;
          }
          units.filter((u) => u.side === activeSide && u.hp > 0).forEach((u) => { if (!gameOver) executeAiUnit(u, d6()); });
          endTurn(false); clearTimers(); markDirty(); setTimeout(stepFast, 55);
        } catch (err) {
          dbgLog("ERR", `Live sim #${battleNum} error: ${err.message}`, err.stack || "");
          liveSim = null;
        }
      }
      setTimeout(stepFast, 80);
    }
    nextLive();
  });

  document.getElementById("sim-close").onclick = () => openMenu("sim");
  document.getElementById("sim-copy").onclick = () => S.copyMarkdown(lastSimMd, (ok) => { document.getElementById("sim-status").textContent = ok ? "Copied Markdown to clipboard!" : "Copy failed - select text manually."; });
  document.getElementById("sim-download").onclick = () => S.downloadMarkdown(lastSimMd, "radiopunk-tactics-report.md");

  wcCv.addEventListener("wheel", (e) => { e.preventDefault(); wcZoom = clamp(wcZoom * (e.deltaY > 0 ? 0.88 : 1.14), 0.9, 2.8); drawWorldMap(); }, { passive: false });
  wcCv.addEventListener("pointerdown", (e) => { if (e.button === 1 || e.button === 2) { e.preventDefault(); wcPanning = true; wcLastPtr = { x: e.clientX, y: e.clientY }; } });
  wcCv.addEventListener("pointermove", (e) => { if (wcPanning) { wcCamX -= (e.clientX - wcLastPtr.x) / wcScale; wcCamY -= (e.clientY - wcLastPtr.y) / wcScale; wcLastPtr = { x: e.clientX, y: e.clientY }; drawWorldMap(); return; } const r = wcCv.getBoundingClientRect(); wcHover = pickWcHex(e.clientX - r.left, e.clientY - r.top); if (wcHover && TR && document.getElementById("wc-claims-box")) document.getElementById("wc-claims-box").textContent = "Claims: " + TR.formatClaimsText(crawl, wcTile(wcHover.col, wcHover.row), FACTIONS); drawWorldMap(); });
  wcCv.addEventListener("pointerup", (e) => { if (wcPanning) { wcPanning = false; return; } if (autoCrawl) return; const r = wcCv.getBoundingClientRect(); const h = pickWcHex(e.clientX - r.left, e.clientY - r.top); if (h) travelWcTo(h.col, h.row, false); });

  document.getElementById("btn-relay-toggle").onclick = () => { const b = document.getElementById("relay-box"); b.style.display = b.style.display === "none" ? "block" : "none"; };
  document.getElementById("srv-filter-open").onchange = renderServerTable;
  document.getElementById("srv-hide-pw").onchange = renderServerTable;
  document.getElementById("btn-refresh").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "list" })));
  document.getElementById("btn-host").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "host", name: document.getElementById("host-name").value.trim() || "ConeRoom", password: document.getElementById("host-pw").value, max_players: Number(document.getElementById("host-max").value), public: document.getElementById("host-pub").checked, map_idx: 0 })));
  document.getElementById("btn-join").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "join", code: document.getElementById("join-code").value.trim().toUpperCase(), password: document.getElementById("join-pw").value })));

  document.getElementById("btn-end").onclick = () => { if (isHumanTurn()) endTurn(mode === "net"); };
  document.getElementById("mob-end").onclick = () => { if (isHumanTurn()) endTurn(mode === "net"); };
  document.getElementById("btn-tab").onclick = () => { const mine = units.filter((u) => u.side === activeSide && u.hp > 0); if (!mine.length) return; const n = mine[(mine.findIndex((u) => u.id === selId) + 1) % mine.length]; selId = n.id; selItemIdx = 0; invalidateReach(); focusTile(n.col, n.row); refreshUI(); markDirty(); };
  document.getElementById("mob-tab").onclick = () => {
    const mine = units.filter((u) => u.side === activeSide && u.hp > 0); if (!mine.length) return;
    const curI = mine.findIndex((u) => u.id === selId);
    const ready = mine.find((u, idx) => idx !== curI && (u.canMoveOrNade || u.canAttack || u.canItem));
    const n = ready || mine[(curI + 1) % mine.length];
    selId = n.id; selItemIdx = 0; invalidateReach(); focusTile(n.col, n.row); refreshUI(); markDirty();
  };
  document.getElementById("sd-unit-btn")?.addEventListener("click", () => document.getElementById("side-panel").classList.toggle("open"));
  document.getElementById("sd-atk")?.addEventListener("click", () => setActionMode("primary"));
  document.getElementById("sd-nade")?.addEventListener("click", () => setActionMode("nade"));
  document.getElementById("sd-itm")?.addEventListener("click", () => setActionMode("item"));
  document.querySelectorAll("[data-act]").forEach((b) => { b.onclick = () => setActionMode(b.dataset.act); });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase(); keys[k] = true;
    const anyOv = ["menu-ov", "world-ov", "shop-ov", "buy-equip-ov", "loadout-ov", "prebattle-ov", "possess-ov-1", "possess-ov-2", "sim-ov", "hub-ov", "gameover-ov", "flag-ov", "dbg-ov"].some((id) => { const el = document.getElementById(id); return el && !el.classList.contains("hidden"); });
    if (e.key === "Escape") {
      if (anyOv) { if (!document.getElementById("menu-ov").classList.contains("hidden")) return; ["shop-ov", "loadout-ov", "buy-equip-ov", "prebattle-ov", "possess-ov-1", "possess-ov-2", "hub-ov", "flag-ov", "dbg-ov"].forEach((id) => document.getElementById(id)?.classList.add("hidden")); }
      else if (mode === "screen") openMenu("play"); else openMenu(); return;
    }
    if (anyOv) return;
    if (e.code === "Space") { e.preventDefault(); spaceHeld = true; cv.classList.add("pan-ready"); return; }
    if (k === "e" && isHumanTurn()) endTurn(mode === "net");
    if (e.key === "Tab") { e.preventDefault(); document.getElementById("btn-tab").click(); }
    if (k === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }
    if (k === "[") setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) - 2);
    if (k === "]") setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) + 2);
    if (k === "o" && isHumanTurn()) enterOverwatch(getActiveUnit());
    if (k === "p" && isHumanTurn()) cycleUnitPose(getActiveUnit());
    if (k === "b") document.getElementById("btn-aim-part")?.click();
    if (e.key === "+" || e.key === "=") setZoom(zoom * 1.18);
    if (e.key === "-") setZoom(zoom * 0.85);
    if (e.key === "0") setZoom(1.0);
    if (e.key === "1" && !document.getElementById("btn-atk").disabled) setActionMode("primary");
    if (e.key === "2" && !document.getElementById("btn-nade").disabled) setActionMode("nade");
    if (e.key === "3" && !document.getElementById("btn-itm").disabled) setActionMode("item");
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; if (e.code === "Space") { spaceHeld = false; cv.classList.remove("pan-ready", "panning"); } });
  window.addEventListener("resize", () => { resizeCanvas(); drawWorldMap(); });

  // 3-minute AFK Screensaver hijack
  let lastUserInputMs = performance.now();
  const markUserActive = () => { lastUserInputMs = performance.now(); };
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach((ev) => window.addEventListener(ev, markUserActive, { passive: true }));
  setInterval(() => {
    if (BOOT && !BOOT.allowAfkScreensaver) return;
    if (simActive || liveSim || mode === "net" || mode === "screen" || (mode === "crawl" && autoCrawl)) return;
    if (!document.getElementById("sim-ov")?.classList.contains("hidden") || !document.getElementById("dbg-ov")?.classList.contains("hidden")) return;
    if (performance.now() - lastUserInputMs >= 180000) { lastUserInputMs = performance.now(); clearGoTimer(); pushFeed("AFK 3m detected - running Screensaver AI battle.", "#c5b66e"); startScreensaver(); }
  }, 5000);

  // Boot
  resizeCanvas(); if (!IS_LOW_SPEC) buildMap("shaft", 0); else { const ss = document.getElementById("sel-size"); if (ss) ss.value = "0"; const hs = document.getElementById("host-size"); if (hs) hs.value = "0"; }
  focusTile(Math.floor(cols * 0.5), Math.floor(rows * 0.5)); camX = targetCamX; camY = targetCamY;
  updateCrawlSaveInfo(); dbgLog("INFO", "Radiopunk Tactics booted cleanly.");
  requestAnimationFrame(draw);

  if (P && (!BOOT || (BOOT.allowPreload && BOOT.allowWebGL))) P.preloadPropAssets(() => { markDirty(); });

  // ---------- 10-DAY (OR UNTIL FAILURE) CAMPAIGN AUTORUNNER & MASTER LOG ----------
  function runOneHeadlessCampaign(num, maxSteps, targetDays) {
    const goalDays = Math.max(1, Number(targetDays) || 10);
    const snapAll = {
      crawl, cols, rows, biomeId, sizeIdx, tiles, units, nFactions, turn, activeSide,
      selId, gameOver, mode, matchId, reachCache, mapProps, activeGauntlet, pendingEncounter, curWeather, gameHour
    };
    const stats = {
      battles: [], factions: {}, weapons: {}, grenades: {}, mvps: [], elapsedMs: 0,
      kinds: {
        sentient: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
        feral:    { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
      },
      totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0, hooks: 0, climbs: 0, frosts: 0, trades: 0 },
    };

    const fac = pick(FACTIONS), pool = N.cleanRosterPool(ROSTER, fac.id), usedN = new Set();
    const party = [0, 1, 2].map((i) => buildMemberProfile(fac.id, pool[i % pool.length], 1, 105, usedN));
    const wTiles = [];
    for (let r = 0; r < WC_ROWS; r++) for (let c = 0; c < WC_COLS; c++) {
      const bioKey = r <= 2 ? "frozen" : r >= WC_ROWS - 3 ? "silt" : (c % 5 === 0 ? "cargo" : Math.random() < 0.32 ? "marsh" : "shaft");
      const roll = Math.random(); let nodeType = "wild", name = "", danger = (r === 0 || r === WC_ROWS - 1) ? 2 : 1;
      if (roll < 0.11) { nodeType = "highrise"; name = "Highrise " + pick(NODE_NAMES); danger = 0; }
      else if (roll < 0.20) { nodeType = "outpost"; name = "Outpost " + (c + r * 3); danger = 0; }
      else if (roll < 0.26) { nodeType = "dock"; name = "Dock " + (c + 1); danger = 0; }
      else if (roll < 0.40) { nodeType = "ruin"; name = pick(["Sunken Sub", "Plowshare Cut", "Cinder Yard", "Bile Sump", "Old Overpass"]); danger = 2; }
      wTiles.push({ col: c, row: r, biome: bioKey, nodeType, name, danger, base: "", ov: "", visited: false, cleared: false });
    }
    const st0 = wTiles[5 * WC_COLS + 2]; st0.nodeType = "highrise"; st0.name = "Start Highrise"; st0.danger = 0; st0.visited = true;
    const goal = W.rollSquadGoal(fac.id, party);
    crawl = {
      facId: fac.id, facName: fac.name, facCol: fac.col, goal, day: 1, hour: 8,
      fuel: 16, food: 16, creds: 120, battlesFought: 0, insideSettlement: true, joinedFaction: null,
      pos: { col: 2, row: 5 }, tiles: wTiles, party,
      stash: [pickBudgetItem(["heal", "vice"], 45), pickBudgetItem(["gun", "melee"], 90), cloneObj(pick(COLOR_NADES))],
      worldLog: []
    };
    ensureCrawlStructs(crawl);

    const charHist = {};
    const snapMember = (m) => {
      if (!charHist[m.name]) {
        charHist[m.name] = {
          name: m.name, species: m.species, personality: m.personality,
          startLv: m.level || 1, endLv: m.level || 1,
          endHp: m.hp, endMaxHp: m.maxHp, str: m.str, dex: m.dex, con: m.con,
          startGun: m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed"),
          endGun: m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed"),
          resistsTxt: "", kills: m.kills || 0, status: "ACTIVE"
        };
      }
      const ch = charHist[m.name];
      ch.endLv = m.level || 1; ch.endHp = m.hp; ch.endMaxHp = m.maxHp;
      ch.str = m.str; ch.dex = m.dex; ch.con = m.con;
      ch.endGun = m.isFeral ? (m.naturalAtk?.display_name || "Natural") : (m.weapon?.display_name || "Unarmed");
      ch.kills = m.kills || 0;
      const rs = Object.entries(m.resists || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k.slice(0, 4)} ${Math.round(v * 100)}%`);
      ch.resistsTxt = rs.join(", ");
    };
    party.forEach(snapMember);

    const highlights = [];
    const weathersSeen = new Set();
    let battleNum = 0, steps = 0, wins = 0, losses = 0, wbBeaten = 0, invests = 0, siegesBroken = 0, outpostsFounded = 0;
    let scrapSold = 0, gearBought = 0, supBought = 0, gearSwaps = 0, trades = 0, invUses = 0, levelUps = 0;
    let peakCreds = crawl.creds, outcome = `SURVIVED ${goalDays} DAYS`;

    const loop = W.createLoopTracker(10);
    logWorld(`Start: ${fac.name}, Goal=${goal.label} (d4=${goal.die}), Crew=[${party.map((p) => `${p.name}/${p.species}/LV${p.level}`).join(", ")}]`);

    function smartEquipAndTradeParty() {
      const sents = crawl.party.filter((p) => !p.isFeral);
      if (!sents.length) return;
      for (let i = crawl.stash.length - 1; i >= 0; i--) {
        const it = crawl.stash[i];
        if (!it || it.role === "resource") continue;
        if (it.color) {
          const target = sents.find((m) => !m.nade);
          if (target) { target.nade = it; crawl.stash.splice(i, 1); gearSwaps++; highlights.push(`[D${crawl.day}] Equipped ${it.name} -> ${target.name}`); continue; }
        } else if (it.role === "sniper" || it.role === "gun") {
          const bestUp = sents.slice().sort((a, b) => itemVal(a.weapon) - itemVal(b.weapon))[0];
          if (bestUp && itemVal(it) > itemVal(bestUp.weapon)) {
            const old = bestUp.weapon; bestUp.weapon = it; crawl.stash.splice(i, 1);
            if (old) crawl.stash.push(old);
            gearSwaps++; highlights.push(`[D${crawl.day}] Upgraded gun: ${bestUp.name} took ${it.display_name} (dropped ${old ? old.display_name : "none"})`);
          }
        } else if (it.role === "melee") {
          const bestUp = sents.slice().sort((a, b) => itemVal(a.melee) - itemVal(b.melee))[0];
          if (bestUp && itemVal(it) > itemVal(bestUp.melee)) {
            const old = bestUp.melee; bestUp.melee = it; crawl.stash.splice(i, 1);
            if (old) crawl.stash.push(old);
            gearSwaps++; highlights.push(`[D${crawl.day}] Upgraded melee: ${bestUp.name} took ${it.display_name}`);
          }
        } else if (it.role === "heal" || it.role === "vice") {
          const needer = sents.slice().sort((a, b) => a.items.filter(Boolean).length - b.items.filter(Boolean).length)[0];
          const emptyIdx = needer ? needer.items.indexOf(null) : -1;
          if (emptyIdx >= 0) {
            needer.items[emptyIdx] = it; crawl.stash.splice(i, 1);
            trades++; highlights.push(`[D${crawl.day}] Issued ${it.display_name} -> ${needer.name} slot ${emptyIdx + 1}`);
          }
        }
      }
      // Party-to-party heal balancing: healthy stacked units hand extras to empty hurt buddies
      for (const giver of sents) {
        for (let si = 0; si < 3; si++) {
          const gIt = giver.items[si];
          if (!gIt || gIt.role !== "heal") continue;
          const gHeals = giver.items.filter((x) => x && x.role === "heal").length;
          if (gHeals < 2) break;
          const rec = sents.find((r) => r !== giver && !r.items.some((x) => x && x.role === "heal") && r.items.includes(null));
          if (!rec) break;
          rec.items[rec.items.indexOf(null)] = gIt;
          giver.items[si] = null;
          trades++; highlights.push(`[D${crawl.day}] Trade: ${giver.name} gave ${gIt.display_name} -> ${rec.name}`);
        }
      }
    }

    function simDayTick() {
      if (WX) {
        const ws = WX.stepOverworldWeather(crawl, WC_COLS, WC_ROWS, wcTile(crawl.pos.col, crawl.pos.row)?.biome || "shaft");
        weathersSeen.add(ws.label);
        logWorld(`Weather front: ${ws.label} (${ws.pressure} ${ws.mb}mb)`);
      }
      if (ST) ST.processDailyPayouts(crawl, pickBudgetItem).forEach((l) => logWorld(l));
      if (ST && WB) {
        ST.stepSettlementDiplomacy(crawl, FACTIONS, (fObj, sc, sr) => {
          const wb = WB.createWarband(fObj, sc, sr, 2, 1, 105, false, N, buildMemberProfile, ROSTER);
          crawl.warbands.push(wb); return wb;
        }).forEach((l) => logWorld(l));
      }
      if (WB) WB.stepWarbands(crawl, WC_COLS, WC_ROWS, neighborsIn).forEach((l) => logWorld(l));
      if (ST) ST.tickSieges(crawl, (st) => {
        const dead = [];
        crawl.party = crawl.party.filter((p) => {
          p.hp -= 5;
          if (p.hp <= 0) { dead.push(p.name); if (charHist[p.name]) charHist[p.name].status = `STARVED Day ${crawl.day} (${st.name})`; return false; }
          return true;
        });
        if (dead.length) { logWorld(`Starved in ${st.name}: ${dead.join(", ")}`); highlights.push(`[D${crawl.day}] Starved in siege: ${dead.join(", ")}`); }
      }).forEach((l) => logWorld(l));
      if (TR) TR.spreadClaims(crawl, WC_COLS, WC_ROWS, neighborsIn);
    }

    function runRealSkirmish(bio, enemyList, eCount, avgLv, avgBudget, label) {
      battleNum++;
      const row = {
        num: battleNum, day: crawl.day, biome: BIOMES[bio]?.name || bio, size: "36x26",
        factions: "", winner: "Draw", turns: 0, alive: 0, total: 0,
        shots: 0, hits: 0, strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0,
        hooks: 0, climbs: 0, frosts: 0, trades: 0
      };
      simActive = { stats, row };
      buildMap(bio, 0);
      if (curWeather?.label) weathersSeen.add(curWeather.label);
      nFactions = 2; turn = 1; activeSide = 0; gameOver = false;
      const foeFac = pick(FACTIONS.filter((f) => f.id !== crawl.facId));
      units = spawnSquad(0, fac, crawl.party).concat(enemyList ? spawnSquad(1, foeFac, enemyList) : spawnSquad(1, foeFac, null, eCount, avgLv, avgBudget));
      row.total = units.length;
      row.factions = `${fac.name.split(" ")[0]} vs ${foeFac.name.split(" ")[0]}${label ? " (" + label + ")" : ""}`;

      while (!gameOver && turn <= 35) {
        const actors = units.filter((u) => u.side === activeSide && u.hp > 0);
        for (const u of actors) { if (gameOver) break; executeAiUnit(u, d6()); }
        endTurn(false);
      }

      const alive = units.filter((u) => u.hp > 0);
      row.turns = turn; row.alive = alive.length;
      row.winner = alive.some((u) => u.side === 0) ? fac.name : (alive.length ? foeFac.name : "Draw");
      stats.battles.push(row);

      for (const fn of new Set(units.map((u) => u.facName))) {
        const ft = stats.factions[fn] || (stats.factions[fn] = { name: fn, matches: 0, wins: 0, turnsSum: 0, kills: 0, downs: 0, deaths: 0 });
        ft.matches++; ft.turnsSum += turn;
        if (fn === row.winner) ft.wins++;
      }
      for (const u of units) {
        const ft = stats.factions[u.facName];
        if (ft) { ft.kills += u.kills || 0; ft.downs += u._simDowns || 0; if (u.hp <= 0) ft.deaths++; }
        const kk = stats.kinds[u.isFeral ? "feral" : "sentient"];
        kk.units++; if (u.hp > 0) kk.survived++; kk.kills += u.kills || 0;
        kk.barks += u._simBarks || 0; kk.dashes += u._simDashes || 0; kk.dmg += u._simDmg || 0;
        stats.mvps.push({ name: u.name, species: u.species, fac: u.facName, battle: battleNum, kills: u.kills || 0, dmg: u._simDmg || 0, revives: u._simRevives || 0, loots: u._simLoots || 0, alive: u.hp > 0 });
      }
      trades += row.trades || 0;

      const won = alive.some((u) => u.side === 0);
      const nextP = [];
      for (let i = 0; i < crawl.party.length; i++) {
        const orig = crawl.party[i], u = units.find((x) => x.side === 0 && x.partyIdx === i);
        if (!u) continue;
        // Count spent consumables
        const usedHere = (u.items || []).reduce((acc, it, idx) => acc + (it && u.itemUses[idx] === 0 ? 1 : 0), 0);
        invUses += usedHere;
        if (u.hp > 0 || (u.downed > 0 && !u.looted && won)) {
          const prevLv = orig.level || 1;
          if (won) grantXp(u, 30);
          orig.hp = u.hp > 0 ? Math.min(orig.maxHp, u.hp + (won ? 4 : 0)) : 6;
          orig.maxHp = u.maxHp; orig.level = u.level; orig.xp = u.xp;
          orig.str = u.str; orig.dex = u.dex; orig.con = u.con;
          orig.skill = u.skill; orig.baseMove = u.baseMove; orig.ac = u.ac;
          orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo;
          orig.resists = cloneObj(u.resists); orig.kills = u.kills || 0; orig.revivesUsed = u.revivesUsed || 0;
          orig.items = u.items.map((it, idx) => (it && u.itemUses[idx] > 0 ? cloneObj(it) : null));
          if (u.isFeral) { orig.naturalAtk = u.naturalAtk; orig.barkPower = u.barkPower; }
          if ((orig.level || 1) > prevLv) {
            levelUps += ((orig.level || 1) - prevLv);
            highlights.push(`[D${crawl.day}] LEVEL UP: ${orig.name} LV${prevLv}->LV${orig.level} (HP ${orig.maxHp}, STR ${orig.str}/DEX ${orig.dex}/CON ${orig.con})`);
          }
          snapMember(orig);
          nextP.push(orig);
        } else {
          snapMember(orig);
          if (charHist[orig.name]) charHist[orig.name].status = `KIA Day ${crawl.day} (Battle #${battleNum})`;
          highlights.push(`[D${crawl.day}] KIA: ${orig.name} fell in Battle #${battleNum} (${row.biome})`);
        }
      }
      crawl.party = nextP;
      simActive = null;
      return won;
    }

    while (steps < maxSteps && crawl.day <= goalDays && crawl.party.length > 0) {
      steps++;
      if (crawl.creds > peakCreds) peakCreds = crawl.creds;
      smartEquipAndTradeParty();

      const cur = wcTile(crawl.pos.col, crawl.pos.row);
      const nbs = neighborsIn(crawl.pos.col, crawl.pos.row, WC_COLS, WC_ROWS).map((n) => wcTile(n.col, n.row));
      const dec = W.decideOverworldAction(crawl, nbs, cur, itemVal, loop);

      if (dec.type === "raid_village") {
        const stR = crawl.settlements?.[`${cur.col},${cur.row}`];
        if (stR) {
          const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
          const avgB = clamp(Math.round(partyLoadoutValue(crawl.party) / Math.max(1, crawl.party.length)), 95, 220);
          const won = stR.militia < 15 ? true : runRealSkirmish(cur.biome, null, clamp(crawl.party.length, 2, 5), avgLv, avgB, `Raid ${stR.name}`);
          if (won) {
            wins++;
            const _rs = (ST && ST.applyRaidLoot) ? ST.applyRaidLoot(stR, crawl.facId === "modredites" ? 1.25 : 1.0) : { lootV: 30, partyFood: 2, partyFuel: 1, lootScrap: 2, rawFoodTaken: 12 };
            const lootV = _rs.lootV, lootF = _rs.partyFood;
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += _rs.partyFuel;
            if (TR) TR.addClaim(cur, crawl.facId, 38);
            logWorld(`RAIDED & LOOTED ${stR.name} (+${lootV} V, +${lootF} Food, +1 Fuel; town food ${stR.foodStock})`);
            highlights.push(`[D${crawl.day}] Sacked ${stR.name} (+${lootV} V, +${lootF} Food)`);
            if (stR.militia <= 0 && stR.ownerFacId !== crawl.facId) {
              stR.ownerFacId = crawl.facId; stR.ownerFacName = crawl.facName; stR.militia = 32;
              logWorld(`CONQUERED ${stR.name} for ${crawl.facName}!`);
              highlights.push(`[D${crawl.day}] CONQUERED ${stR.name} for ${crawl.facName}`);
            }
          } else {
            losses++; outcome = `REPELLED/WIPED RAIDING ${stR.name} (Day ${crawl.day})`;
            logWorld(`Wiped raiding ${stR.name}`); break;
          }
        }
      } else if (dec.type === "sell_scrap") {
        let gain = 0, cnt = 0;
        crawl.stash = crawl.stash.filter((it) => { if (it.role === "resource") { cnt++; gain += Math.max(8, Math.round(itemVal(it) * 0.65)); return false; } return true; });
        scrapSold += cnt; crawl.creds += gain; logWorld(`Sold ${cnt} scrap (+${gain} V)`);
      } else if (dec.type === "auto_equip") {
        smartEquipAndTradeParty();
      } else if (dec.type === "rest" && crawl.food >= 2) {
        const pd = crawl.day; crawl.food -= 2; crawl.hour += 8; while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        crawl.party.forEach((p) => { p.hp = Math.min(p.maxHp, p.hp + 10); snapMember(p); });
        if (crawl.day > pd) simDayTick();
        logWorld(`Rested 8h at ${cur.name || cur.biome} (+10 HP each)`);
      } else if (dec.type === "buy_sup" && crawl.creds >= 18) {
        crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; supBought++; logWorld("Bought +4 Fuel / +4 Food (-18 V)");
      } else if (dec.type === "buy_gear" && crawl.creds >= 48) {
        const g = pickBudgetItem(["sniper", "gun", "melee", "heal"], Math.min(145, crawl.creds));
        const cost = clamp(Math.round(itemVal(g) * 0.8), 18, 95);
        if (crawl.creds >= cost) { crawl.creds -= cost; crawl.stash.push(g); gearBought++; logWorld(`Bought ${g.display_name} (-${cost} V)`); highlights.push(`[D${crawl.day}] Purchased ${g.display_name} (-${cost} V)`); }
      } else if (dec.type === "recruit" && crawl.party.length < 6 && crawl.creds >= 35) {
        const pr = buildMemberProfile(crawl.facId, pick(pool), Math.max(1, Math.min(3, Math.floor(crawl.day / 4) + 1)), 105, new Set(crawl.party.map((x) => x.name)));
        crawl.creds -= 35; crawl.party.push(pr); snapMember(pr);
        logWorld(`Recruited ${pr.name} (${pr.species}, LV${pr.level})`);
      } else if (dec.type === "trade_feral" && crawl.creds >= 35) {
        const fi = crawl.party.findIndex((p) => p.isFeral);
        if (fi >= 0) {
          const old = crawl.party[fi]; if (old.lootDrop) crawl.stash.push(cloneObj(old.lootDrop));
          const hums = pool.filter((s) => !N.resolveSpriteMeta(s).isFeral);
          const pr = buildMemberProfile(crawl.facId, pick(hums.length ? hums : pool), 1, 105, new Set(crawl.party.map((x) => x.name)));
          crawl.creds -= 35; crawl.party[fi] = pr; if (charHist[old.name]) charHist[old.name].status = `TRADED Day ${crawl.day}`;
          snapMember(pr); trades++; logWorld(`Swapped feral ${old.name} for ${pr.name}`);
        }
      } else if (dec.type === "invest" && ST) {
        const r = ST.investOrUpgrade(crawl, cur, dec.impId);
        if (r.ok) { invests++; logWorld(r.msg); highlights.push(`[D${crawl.day}] ${r.msg}`); }
      } else if (dec.type === "collect_here" && ST) {
        const r = ST.collectAtSettlement(crawl, cur); if (r.v || r.food || r.gifts) logWorld(r.msg);
      } else if (dec.type === "join_faction" && WB && !crawl.joinedFaction) {
        crawl.joinedFaction = dec.facId;
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const rwb = WB.spawnRivalWarbandForPlayer(crawl, crawl.joinedFaction, FACTIONS, partyLoadoutValue(crawl.party), avgLv, WC_COLS, WC_ROWS, N, buildMemberProfile, ROSTER);
        logWorld(`Joined ${dec.facId}; rival ${rwb.leaderName}'s ${rwb.gangName} dispatched`);
      } else if (dec.type === "garrison_heal" && ST) {
        const u = crawl.party[dec.idx];
        const r = ST.stationUnit(crawl, cur, dec.idx);
        if (r.ok && u) { if (charHist[u.name]) charHist[u.name].status = `GARRISON (${cur.name})`; logWorld(r.msg); }
      } else if (dec.type === "pull_garrison" && ST) {
        const st = crawl.settlements?.[`${cur.col},${cur.row}`];
        const u = st?.garrison?.[dec.idx];
        const r = ST.withdrawUnit(crawl, cur, dec.idx);
        if (r.ok && u) { if (charHist[u.name]) charHist[u.name].status = "ACTIVE"; snapMember(u); logWorld(r.msg); }
      } else if (dec.type === "defend_siege" || dec.type === "hunt_warband") {
        const st = crawl.settlements?.[`${cur.col},${cur.row}`];
        const wb = dec.wbId ? crawl.warbands.find((w) => w.id === dec.wbId) : (st?.siege ? crawl.warbands.find((w) => w.id === st.siege.wbId) : null);
        if (wb && !wb.defeated) {
          let beatAll = true;
          for (let wi = 0; wi < wb.squads.length; wi++) {
            const wWon = runRealSkirmish(cur.biome, wb.squads[wi].members, 0, 1, 105, `Wave ${wi + 1}`);
            if (!wWon || !crawl.party.length) { beatAll = false; break; }
          }
          if (beatAll) {
            wins++; wbBeaten++; wb.defeated = true; crawl.creds += 95;
            if (st && st.siege?.wbId === wb.id) { st.siege = null; siegesBroken++; }
            logWorld(`Broke warband ${wb.leaderName}'s ${wb.gangName} (+95 V)`);
          } else {
            losses++; outcome = `WIPED BY WARBAND (${wb.leaderName})`; logWorld(`Wiped by ${wb.leaderName}'s warband`); break;
          }
        }
      } else if (dec.type === "enter_skirmish") {
        const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
        const avgB = clamp(Math.round(partyLoadoutValue(crawl.party) / Math.max(1, crawl.party.length)), 90, 220);
        const eCnt = Math.random() < 0.16 ? 1 : clamp(crawl.party.length, 2, 5);
        const won = runRealSkirmish(cur.biome, null, eCnt, avgLv, avgB, "");
        if (won) {
          wins++; cur.cleared = true; crawl.creds += 38; crawl.food += 2; crawl.fuel += 1;
          if (TR) TR.addClaim(cur, crawl.joinedFaction || crawl.facId, 60);
          logWorld(`Won skirmish at ${cur.name || cur.biome} (+38 V, +2 Food, +1 Fuel)`);
          if (cur.nodeType === "wild" && crawl.party.length >= 4 && Math.random() < 0.25 && TR) {
            const fObj = FACTIONS.find((f) => f.id === (crawl.joinedFaction || crawl.facId)) || FACTIONS[0];
            const wf = crawl.party[crawl.party.length - 1];
            const fr = TR.foundSettlementFromHex(crawl, cur, "", crawl.party.length - 1, fObj);
            if (fr.ok) { outpostsFounded++; if (charHist[wf.name]) charHist[wf.name].status = `WARDEN (${fr.name})`; logWorld(fr.msg); highlights.push(`[D${crawl.day}] ${fr.msg}`); }
          }
        } else {
          losses++; outcome = `WIPED IN COMBAT (Day ${crawl.day})`; logWorld(`Squad wiped at ${cur.name || cur.biome}`); break;
        }
      } else if (dec.type === "travel") {
        const pd = crawl.day; crawl.pos = { col: dec.col, row: dec.row }; crawl.hour += 3;
        while (crawl.hour >= 24) { crawl.hour -= 24; crawl.day++; }
        if (crawl.fuel > 0) crawl.fuel--;
        else if (crawl.food > 0) { crawl.food--; crawl.party.forEach((p) => { p.hp = Math.max(1, p.hp - 2); }); }
        else {
          const dead = [];
          crawl.party = crawl.party.filter((p) => {
            p.hp -= 5;
            if (p.hp <= 0) { dead.push(p.name); if (charHist[p.name]) charHist[p.name].status = `STARVED Day ${crawl.day}`; return false; }
            return true;
          });
          if (dead.length) logWorld(`Starved on the road: ${dead.join(", ")}`);
          if (!crawl.party.length) { outcome = "STARVED"; logWorld("Entire squad starved to death."); break; }
        }
        if (crawl.day > pd) simDayTick();
        wcTile(dec.col, dec.row).visited = true;
      }
    }

    if (crawl.party.length === 0 && outcome.startsWith("SURVIVED")) outcome = `WIPED (Day ${crawl.day})`;

    const investList = Object.values(crawl.settlements || {})
      .filter((s) => s.improvement)
      .map((s) => `${s.name}: ${s.improvement.id} T${s.improvement.tier}`);

    const res = {
      num, targetDays: goalDays, facName: fac.name, goal: goal.label, goalDie: goal.die, outcome,
      days: Math.min(crawl.day, goalDays + 1), steps, wins, losses, wbBeaten, invests, siegesBroken, outpostsFounded,
      endCrew: crawl.party.length, endCreds: crawl.creds, peakCreds, endFuel: crawl.fuel, endFood: crawl.food,
      scrapSold, gearBought, supBought, gearSwaps, trades, invUses, levelUps,
      joinedFaction: crawl.joinedFaction,
      alliedHubs: Object.values(crawl.settlements || {}).filter((s) => s.ownerFacId === crawl.joinedFaction).length,
      investList, weathersSeen: Array.from(weathersSeen),
      rosterAudit: Object.values(charHist),
      highlights, stats,
      log: crawl.worldLog.slice(),
    };

    // Restore live game state completely untouched!
    simActive = null; crawl = snapAll.crawl; cols = snapAll.cols; rows = snapAll.rows; biomeId = snapAll.biomeId; sizeIdx = snapAll.sizeIdx;
    tiles = snapAll.tiles; units = snapAll.units; nFactions = snapAll.nFactions; turn = snapAll.turn; activeSide = snapAll.activeSide;
    selId = snapAll.selId; gameOver = snapAll.gameOver; mode = snapAll.mode; matchId = snapAll.matchId; reachCache = snapAll.reachCache;
    mapProps = snapAll.mapProps; activeGauntlet = snapAll.activeGauntlet; pendingEncounter = snapAll.pendingEncounter;
    curWeather = snapAll.curWeather; gameHour = snapAll.gameHour;
    return res;
  }

  document.getElementById("btn-run-camp-master")?.addEventListener("click", () => {
    if (!CS || !CS.runSingleMaster) return;
    const days = Number(document.getElementById("sim-camp-days")?.value) || 10;
    closeAllOverlays();
    document.getElementById("sim-ov").classList.remove("hidden");
    document.getElementById("sim-copy").disabled = true;
    document.getElementById("sim-download").disabled = true;
    document.getElementById("sim-md").value = "";
    document.getElementById("sim-progress-fill").style.width = "35%";
    document.getElementById("sim-status").textContent = `Running ${days}-day (or until failure) campaign with full fights, rolls, trades & level-ups...`;
    CS.runSingleMaster(days, { runOneHeadlessCampaign }, (md, r) => {
      lastSimMd = md;
      document.getElementById("sim-md").value = md;
      document.getElementById("sim-copy").disabled = false;
      document.getElementById("sim-download").disabled = false;
      document.getElementById("sim-progress-fill").style.width = "100%";
      document.getElementById("sim-status").textContent = `Master Log ready! ${r.facName} (${r.goal}) -> ${r.outcome} | ${r.wins}W/${r.losses}L | ${r.levelUps} lvl-ups | ${r.trades} trades.`;
    });
  });

  if (!BOOT || BOOT.allowPreload) {
    if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });
    if (FX) FX.preload(IS_LOW_SPEC);
  } else {
    dbgLog("INFO", `Lazy boot active (${BOOT.label}): skipped eager preloads & WebGL.`);
  }
  if (BOOT && BOOT.maxMapSizeIdx === 0) {
    ["sel-size", "host-size"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = "0";
      Array.from(el.options).forEach((o) => { if (Number(o.value) > 0) o.disabled = true; });
    });
  }
  if (BOOT && !BOOT.allowAutorun) {
    ["m-screen", "btn-run-sim-live", "btn-sim-autorun", "wc-auto-new"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.disabled = true; el.title = "Disabled under current RAM cap."; }
    });
  }

  Promise.allSettled([
    fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : FALLBACK_ITEMS)),
    fetch("/games/radiopunk-tactics/data/roster_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})),
    fetch("/games/radiopunk-tactics/data/hextiles_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
  ]).then(([ir, rr, hr]) => {
    if (ir.status === "fulfilled" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value.filter((x) => x.id !== "blaster_rifle").map((x) => x.id === "broken_bow" ? Object.assign({}, x, { damage: 10, range: 9, opt_range: 5, value: 92 }) : x.id === "driftwood_bow" ? Object.assign({}, x, { value: 85 }) : x);
    if (rr.status === "fulfilled" && rr.value) ROSTER = rr.value;
    if (hr.status === "fulfilled" && hr.value?.categories) { HEX_CATS = sanitizeHexCats(hr.value.categories); if (!units.length && !IS_LOW_SPEC) buildMap("shaft", 0); }
    dbgLog("INFO", `Loaded manifests: ${ITEMS.length} items, ${Object.keys(ROSTER).length} roster factions, ${Object.keys(HEX_CATS).length} hex groups.`);
  });
})();