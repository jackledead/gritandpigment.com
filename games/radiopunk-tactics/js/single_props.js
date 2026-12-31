// games/radiopunk-tactics/js/single_props.js
// Full-color 1-tile destructibles, tall 2.5D card trees & 6 biome-themed ink-preserving variants per prop
(function () {
  const BASE = "/games/radiopunk-tactics/assets/props/single_tile/";
  const enc = (name) => BASE + encodeURIComponent(name);

  // Exact filenames from games/radiopunk-tactics/assets/props/single_tile/
  const PROPS = {
    bush:      { file: "bush_00a.png",                           role: "foliage",   hp: 10, scale: 1.05, yOff: -4 },
    cactusA:   { file: "cactus00a (Custom).png",                 role: "foliage",   hp: 12, scale: 1.10, yOff: -6 },
    cactusB:   { file: "cactus01b (Custom).png",                 role: "foliage",   hp: 10, scale: 1.05, yOff: -5 },
    deadbush:  { file: "deadbush00a (Custom).png",               role: "foliage",   hp: 8,  scale: 1.08, yOff: -6 },
    grasses:   { file: "grasses00a (Custom).png",                role: "grass",     hp: 4,  scale: 0.95, yOff: -2 },
    treeGreen: { file: "treeMedium 01a ColorizedA (Custom).png", role: "tree",      hp: 26, scale: 2.05, yOff: -18, tallCard: true },
    treeDead:  { file: "dead tree 01a (Custom).png",             role: "tree",      hp: 22, scale: 1.95, yOff: -16, tallCard: true },
    crate:     { file: "vaster_crate_00a.png",                   role: "cover",     hp: 18, scale: 1.08, yOff: -4 },
    terminal:  { file: "computer00a.png",                        role: "cover",     hp: 16, scale: 1.08, yOff: -5 },
    vaseA:     { file: "vase1 (Custom).png",                     role: "breakable", hp: 10, scale: 0.95, yOff: -3 },
    vaseB:     { file: "vase2 (Custom).png",                     role: "breakable", hp: 10, scale: 0.95, yOff: -3 },
    shards:    { file: "PotteryShards_01a (Custom).png",         role: "rubble",    hp: 0,  scale: 0.95, yOff: 0 },
    oildrum:   { file: "oildrum00a.png",                         role: "explosive", hp: 10, scale: 1.05, yOff: -6, explodes: true },
    coil:      { file: "coildestructible1a.png",                 role: "explosive", hp: 12, scale: 1.15, yOff: -8, explodes: true },
    vendor:    { file: "carbine and health vendor.png",          role: "loot",      hp: 24, scale: 1.25, yOff: -9 },
    packA:     { file: "scav backpack.png",                      role: "loot",      hp: 0,  scale: 0.95, yOff: -3 },
    packB:     { file: "smg or chem backpack 1a.png",            role: "loot",      hp: 0,  scale: 0.98, yOff: -4 },
    trashbin:  { file: "trashbin00a.png",                        role: "loot",      hp: 10, scale: 1.02, yOff: -5 },
  };

  // Biome-weighted pools (representative props, never overly literal)
  // Crates, drums, radio coils, backpacks, vendors & terminals dominate; vases only rare ruin flavor in silt
  const BIOME_POOLS = {
    shaft: {
      cover:     ["crate", "crate", "crate", "terminal"],
      explosive: ["oildrum", "oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin", "vendor"],
      tree:      ["treeDead"],
      foliage:   ["deadbush", "grasses"],
      rubble:    ["shards"],
    },
    frozen: {
      cover:     ["crate", "crate", "terminal"],
      explosive: ["coil", "oildrum"],
      loot:      ["packA", "packB", "vendor"],
      tree:      ["treeDead", "treeGreen"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    silt: {
      cover:     ["crate", "crate", "terminal", "vaseA"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "vendor", "trashbin"],
      tree:      ["treeDead"],
      foliage:   ["cactusA", "cactusB", "deadbush", "grasses"],
      rubble:    ["shards"],
    },
    cargo: {
      cover:     ["crate", "crate", "crate", "terminal"],
      explosive: ["oildrum", "coil", "coil"],
      loot:      ["vendor", "packB", "trashbin", "packA"],
      tree:      ["treeDead"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    marsh: {
      cover:     ["crate", "crate", "terminal"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin"],
      tree:      ["treeGreen", "treeGreen", "treeDead"],
      foliage:   ["bush", "grasses", "deadbush"],
      rubble:    ["shards"],
    },
  };

  // 6 distinct biome-theme RGB tint multipliers per prop (variant 0..5)
  const BIOME_TINTS = {
    shaft:  [[1.00,0.96,0.90],[0.78,0.82,0.72],[0.92,0.74,0.62],[0.80,0.70,0.86],[0.68,0.70,0.74],[1.05,0.88,0.64]],
    frozen: [[0.84,0.94,1.08],[0.72,0.84,0.96],[0.92,0.96,1.02],[0.68,0.86,0.88],[0.78,0.80,0.94],[0.64,0.72,0.82]],
    silt:   [[1.08,0.94,0.72],[1.04,0.78,0.58],[0.94,0.86,0.64],[0.84,0.86,0.62],[0.96,0.70,0.54],[0.82,0.74,0.62]],
    cargo:  [[0.88,0.92,0.86],[1.06,0.94,0.62],[0.72,0.92,0.90],[1.04,0.72,0.68],[0.80,0.82,0.86],[1.00,0.98,0.92]],
    marsh:  [[0.88,1.06,0.76],[0.92,0.88,0.64],[0.72,0.98,0.84],[1.02,0.92,0.58],[0.84,0.76,0.92],[0.76,0.86,0.66]],
  };

  const imgCache = {};
  const variantCache = {};
  let onLoadCb = null;

  function loadAll(cb, lazyKey) {
    if (cb) onLoadCb = cb;
    if (window.RPT_LOW_SPEC && !lazyKey) return;
    for (const def of Object.values(PROPS)) {
      const url = enc(def.file);
      if (imgCache[url]) continue;
      const im = new Image();
      im.onload = () => { if (onLoadCb) onLoadCb(); };
      im.src = url;
      imgCache[url] = im;
    }
  }

  // Ink-preserving theme tint stamp cache (6 variants per prop per biome; zero per-frame GPU burn!)
  function getVariantStamp(propKey, biomeId, variantIdx) {
    const def = PROPS[propKey];
    if (!def) return null;
    const bio = BIOME_TINTS[biomeId] ? biomeId : "shaft";
    const maxV = window.RPT_LOW_SPEC ? 2 : 6;
    const vi = ((variantIdx || 0) % maxV + maxV) % maxV;
    const key = `${propKey}|${bio}|${vi}`;
    if (variantCache[key]) return variantCache[key];

    const url = enc(def.file);
    const im = imgCache[url];
    if (!im || !im.complete || im.naturalWidth === 0) {
      if (!im) loadAll();
      return null;
    }

    const w = im.naturalWidth, h = im.naturalHeight;
    // Cap offscreen stamp size for fast Pi performance while keeping crisp art
    const maxDim = window.RPT_LOW_SPEC ? (def.tallCard ? 76 : 44) : (def.tallCard ? 128 : 72);
    const sc = Math.min(1, maxDim / Math.max(w, h));
    const sw = Math.max(8, Math.round(w * sc)), sh = Math.max(8, Math.round(h * sc));

    const cv = document.createElement("canvas");
    cv.width = sw; cv.height = sh;
    const cx = cv.getContext("2d");
    cx.drawImage(im, 0, 0, sw, sh);

    if (!window.RPT_LOW_SPEC) {
    try {
      const id = cx.getImageData(0, 0, sw, sh);
      const d = id.data;
      const [tr, tg, tb] = BIOME_TINTS[bio][vi];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 16) continue;
        const luma = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        // Preserve bold hand-drawn black ink outlines untouched
        if (luma < 0.10) continue;
        d[i]     = Math.min(255, Math.round(d[i] * tr));
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * tg));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * tb));
      }
      cx.putImageData(id, 0, 0);
    } catch (_) {
      // Fallback: leave untinted crisp sprite if canvas pixel read blocked
    }
    } /* end low-spec tint guard */

    variantCache[key] = cv;
    return cv;
  }

  function pickForRole(biomeId, role) {
    const pool = (BIOME_POOLS[biomeId] || BIOME_POOLS.shaft)[role] || ["crate"];
    return pool[(Math.random() * pool.length) | 0];
  }

  window.RPTSingleProps = {
    PROPS,
    BIOME_POOLS,
    BIOME_TINTS,
    loadAll,
    getVariantStamp,
    pickForRole,
  };
})();