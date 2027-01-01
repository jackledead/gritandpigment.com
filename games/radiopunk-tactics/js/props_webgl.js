// games/radiopunk-tactics/js/props_webgl.js
// Reusable multi-hex prop/obstacle pipeline + WebGL 1.0 / GLSL ES 1.00 PBR shader (Raspberry Pi 3 safe)
(function () {
  const TEX_DIR = "/games/radiopunk-tactics/assets/textures/";
  const PBR_PATHS = {
    diffuse:  TEX_DIR + "tex_1798071581008_512px_diffuse.png",
    height:   TEX_DIR + "tex_1798071581008_512px_height.png",
    metallic: TEX_DIR + "tex_1798071581008_512px_metallic.png",
    normal:   TEX_DIR + "tex_1798071581008_512px_normal.png",
  };

  // Reusable multi-hex prop definitions (add future Radiopunk / Apathy destructibles right here)
  const PROP_DEFS = {
    broken_car_1: {
      id: "broken_car_1",
      name: "Wrecked Sedan",
      baseSprite: "/games/radiopunk-tactics/assets/props/car_1_base.png",
      maskSprite: "/games/radiopunk-tactics/assets/props/car_1_masks.png",
      fallbackSprite: "/games/radiopunk-tactics/assets/props/car_1_combined.png",
      // 2x2 contiguous flat-top odd-q footprint offsets relative to anchor (dc, dr)
      footprintOffsets: [[0, 0], [1, 0], [0, 1], [1, 1]],
      destructible: true,
      hp: 18,
      explodesAtZero: true,
      coverAc: 3,
      drawScale: 1.08,
      yOffset: -6,
    },
  };

  // Seeded paint & metal palettes (applied strictly over grayscale luminance like Krita "Color" blend)
  const PAINT_PALETTES = [
    [0.72, 0.20, 0.16], // oxidized red
    [0.76, 0.62, 0.28], // mustard ochre
    [0.24, 0.44, 0.46], // faded teal
    [0.36, 0.42, 0.28], // surplus olive
    [0.64, 0.60, 0.52], // bleached primer
    [0.28, 0.30, 0.38], // fleet slate
    [0.54, 0.26, 0.42], // bruised plum
  ];
  const METAL_PALETTES = [
    [0.52, 0.53, 0.54], // gray steel
    [0.56, 0.36, 0.22], // rusted bronze/iron
    [0.64, 0.50, 0.30], // aged bronze
    [0.38, 0.40, 0.37], // dark oil metal
  ];

  // Strict GLSL ES 1.00 (WebGL 1.0 / OpenGL ES 2.0) — zero WebGL2 syntax
  const VS_SRC = `
    attribute vec2 aPos;
    attribute vec2 aUv;
    varying vec2 vUv;
    void main() {
      vUv = aUv;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FS_SRC = `
    precision mediump float;
    varying vec2 vUv;

    uniform sampler2D uBase;
    uniform sampler2D uMask;
    uniform sampler2D uDiff;
    uniform sampler2D uHeight;
    uniform sampler2D uMetal;
    uniform sampler2D uNormal;

    uniform vec3 uPaintCol;
    uniform vec3 uMetalCol;
    uniform vec3 uLightDir;
    uniform float uSeed;
    uniform float uRustAmt;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    // Krita-style Color blend approximation keeping base grayscale luminance intact
    vec3 applyValuePreserve(vec3 tint, float luma) {
      return mix(tint * (luma * 1.65), tint + (luma - 0.5) * 0.9, 0.35);
    }

    void main() {
      vec4 basePx = texture2D(uBase, vUv);
      if (basePx.a < 0.02) discard;

      vec4 maskPx = texture2D(uMask, vUv);
      float luma = dot(basePx.rgb, vec3(0.299, 0.587, 0.114));

      // Ignore transparent mask areas (shadows, bg, uncovered zones) AND preserve bold black ink outlines
      if (maskPx.a < 0.05 || luma < 0.08) {
        gl_FragColor = basePx;
        return;
      }

      // Tile 512px PBR maps in object space seeded per car
      vec2 pUv = vUv * 2.2 + vec2(uSeed * 0.37, uSeed * 0.71);
      vec3 pDiff = texture2D(uDiff, pUv).rgb;
      float pHgt = texture2D(uHeight, pUv).r;
      float pMet = texture2D(uMetal, pUv).r;
      vec3 pNrm = normalize(texture2D(uNormal, pUv).rgb * 2.0 - 1.0);

      vec3 L = normalize(uLightDir);
      float ndl = clamp(dot(pNrm, L) * 0.5 + 0.5, 0.25, 1.25);

      float n = vnoise(vUv * 10.0 + uSeed * 7.3) * 0.65 + vnoise(vUv * 23.0 + uSeed * 3.1) * 0.35;
      vec3 outCol = basePx.rgb;

      // Channel dominance check from car_1_masks.png
      float r = maskPx.r, g = maskPx.g, b = maskPx.b;
      if (r >= g && r >= b && r > 0.22) {
        // RED: Car paint + procedural rust patches modulated by diffuse & height
        float rustMask = smoothstep(0.68 - uRustAmt * 0.35, 0.85 - uRustAmt * 0.2, n + (1.0 - pHgt) * 0.25);
        vec3 rustCol = vec3(0.46, 0.21, 0.09) * (0.75 + 0.5 * pDiff);
        vec3 paintTint = mix(uPaintCol * (0.75 + 0.45 * pDiff), rustCol, rustMask);
        outCol = applyValuePreserve(paintTint, luma) * (0.78 + 0.36 * ndl);
        // Subtle clearcoat highlight on unrusted paint
        float coat = pow(max(0.0, ndl), 10.0) * (1.0 - rustMask) * 0.22;
        outCol += vec3(coat);
      } else if (b >= r && b >= g && b > 0.22) {
        // BLUE: Glass / shiny silver metal with crisp angle-based specular sheen
        float sheen = pow(max(0.0, dot(normalize(pNrm + vec3(0.0, 0.0, 0.65)), L)), 14.0);
        float streak = smoothstep(0.45, 0.58, fract(vUv.x * 1.4 - vUv.y * 0.9 + uSeed * 0.15)) * 0.18;
        vec3 glassTint = mix(vec3(0.42, 0.62, 0.72), vec3(0.86, 0.93, 0.98), clamp(pMet * 0.6 + 0.3, 0.0, 1.0));
        outCol = applyValuePreserve(glassTint, luma) * (0.85 + 0.3 * ndl) + vec3(sheen * 0.65 + streak);
      } else if (g >= r && g >= b && g > 0.22) {
        // GREEN: Rusted / gray / bronze metal driven by metallic.png + normal N.L
        float grime = smoothstep(0.3, 0.8, n) * 0.35;
        vec3 metTint = mix(uMetalCol * (0.65 + 0.7 * pMet), vec3(0.34, 0.20, 0.11), grime);
        float spec = pow(max(0.0, ndl), 8.0) * pMet * 0.32;
        outCol = applyValuePreserve(metTint, luma) * (0.70 + 0.52 * ndl) + vec3(spec);
      }

      gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), basePx.a);
    }
  `;

  function seededRand(seed) {
    let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  let glCv = null, gl = null, prog = null, glOk = null;
  let uLocs = {}, quadBuf = null, uvBuf = null;
  const imgCache = {};
  const glTexCache = {};
  const stampCache = {};
  let readyListeners = [];
  let pbrLoaded = false;

  function loadImg(url) {
    const resolved = (window.RPT_ASSET_URL && !String(url).includes("car_1_masks")) ? window.RPT_ASSET_URL(url) : url;
    if (imgCache[resolved]) return imgCache[resolved];
    const entry = { img: new Image(), ok: false, failed: false };
    entry.img.crossOrigin = "anonymous";
    entry.img.onload = () => { entry.ok = true; checkReady(); };
    entry.img.onerror = () => {
      if (!entry.img._fellBack && resolved !== url) { entry.img._fellBack = true; entry.img.src = url; return; }
      entry.failed = true; checkReady();
    };
    entry.img.src = resolved;
    imgCache[resolved] = entry;
    return entry;
  }

  function checkReady() {
    const pbrAll = Object.values(PBR_PATHS).every((u) => imgCache[u] && (imgCache[u].ok || imgCache[u].failed));
    if (pbrAll && !pbrLoaded) {
      pbrLoaded = true;
      const cbs = readyListeners.slice(); readyListeners = [];
      cbs.forEach((fn) => fn());
    }
  }

  function initWebGL() {
    if (glOk !== null) return glOk;
    try {
      glCv = document.createElement("canvas");
      glCv.width = 256; glCv.height = 256;
      gl = glCv.getContext("webgl", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true })
        || glCv.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
      if (!gl) { glOk = false; return false; }

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          console.warn("[props_webgl] shader error:", gl.getShaderInfoLog(sh));
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VS_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
      if (!vs || !fs) { glOk = false; return false; }

      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { glOk = false; return false; }

      quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

      ["uBase", "uMask", "uDiff", "uHeight", "uMetal", "uNormal", "uPaintCol", "uMetalCol", "uLightDir", "uSeed", "uRustAmt"].forEach((k) => {
        uLocs[k] = gl.getUniformLocation(prog, k);
      });
      glOk = true;
      return true;
    } catch (err) {
      console.warn("[props_webgl] WebGL fallback to 2D canvas:", err);
      glOk = false;
      return false;
    }
  }

  function getGlTex(url, isPOTWrap) {
    if (glTexCache[url]) return glTexCache[url];
    const entry = imgCache[url];
    if (!entry || !entry.ok) return null;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    // WebGL 1.0 safe: CLAMP_TO_EDGE + LINEAR for NPOT sprites/masks; REPEAT for 512x512 POT PBR maps
    const wrap = isPOTWrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, isPOTWrap ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, isPOTWrap ? gl.LINEAR : gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, entry.img);
    glTexCache[url] = tex;
    return tex;
  }

  function preloadPropAssets(onDone) {
    if (onDone) readyListeners.push(onDone);
    if (window.RPT_LOW_SPEC) {
      Object.values(PROP_DEFS).forEach((def) => { loadImg(def.fallbackSprite); loadImg(def.baseSprite); });
      pbrLoaded = true;
      const cbs = readyListeners.slice(); readyListeners = [];
      setTimeout(() => cbs.forEach((fn) => fn()), 60);
      return;
    }
    Object.values(PBR_PATHS).forEach(loadImg);
    Object.values(PROP_DEFS).forEach((def) => {
      loadImg(def.baseSprite);
      loadImg(def.maskSprite);
      loadImg(def.fallbackSprite);
    });
    checkReady();
  }

  function getPropStamp(propInst, lightDir) {
    const def = PROP_DEFS[propInst.defId];
    if (!def) return null;
    const lx = (lightDir?.[0] ?? 0.55).toFixed(2);
    const ly = (lightDir?.[1] ?? 0.65).toFixed(2);
    const key = `${def.id}|${propInst.materialSeed}|${lx}|${ly}`;
    if (stampCache[key]) return stampCache[key];

    const baseE = loadImg(def.baseSprite);
    const maskE = loadImg(def.maskSprite);
    const fbE = loadImg(def.fallbackSprite);

    const canGl = !window.RPT_LOW_SPEC && initWebGL() && baseE.ok && maskE.ok &&
      Object.values(PBR_PATHS).every((u) => imgCache[u]?.ok);

    if (canGl) {
      const w = baseE.img.naturalWidth || 128;
      const h = baseE.img.naturalHeight || 96;
      if (glCv.width !== w || glCv.height !== h) { glCv.width = w; glCv.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);

      const posLoc = gl.getAttribLocation(prog, "aPos");
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const uvLoc = gl.getAttribLocation(prog, "aUv");
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.enableVertexAttribArray(uvLoc);
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

      const bind = (unit, url, pot, uName) => {
        const tex = getGlTex(url, pot);
        if (!tex) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(uLocs[uName], unit);
      };
      bind(0, def.baseSprite, false, "uBase");
      bind(1, def.maskSprite, false, "uMask");
      bind(2, PBR_PATHS.diffuse, true, "uDiff");
      bind(3, PBR_PATHS.height, true, "uHeight");
      bind(4, PBR_PATHS.metallic, true, "uMetal");
      bind(5, PBR_PATHS.normal, true, "uNormal");

      const sd = propInst.materialSeed || 1;
      const paint = PAINT_PALETTES[Math.floor(seededRand(sd) * PAINT_PALETTES.length)];
      const metal = METAL_PALETTES[Math.floor(seededRand(sd + 3.1) * METAL_PALETTES.length)];
      const rustAmt = 0.25 + seededRand(sd + 7.7) * 0.7;

      gl.uniform3f(uLocs.uPaintCol, paint[0], paint[1], paint[2]);
      gl.uniform3f(uLocs.uMetalCol, metal[0], metal[1], metal[2]);
      gl.uniform3f(uLocs.uLightDir, lightDir?.[0] ?? 0.55, lightDir?.[1] ?? 0.65, lightDir?.[2] ?? 0.75);
      gl.uniform1f(uLocs.uSeed, sd);
      gl.uniform1f(uLocs.uRustAmt, rustAmt);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const outCv = document.createElement("canvas");
      outCv.width = w; outCv.height = h;
      outCv.getContext("2d").drawImage(glCv, 0, 0);
      stampCache[key] = outCv;
      return outCv;
    }

    // Low-spec / Pi 2D path: use grayscale car_1_base.png multiplied by seeded color (NOT garish car_1_combined.png!)
    const bestFb = (window.RPT_LOW_SPEC && baseE.ok) ? baseE.img : (baseE.ok ? baseE.img : (fbE.ok ? fbE.img : null));
    if (!bestFb) return null;
    const w = bestFb.naturalWidth || 128, h = bestFb.naturalHeight || 96;
    const outCv = document.createElement("canvas");
    outCv.width = w; outCv.height = h;
    const oc = outCv.getContext("2d");
    oc.imageSmoothingEnabled = false;
    oc.drawImage(bestFb, 0, 0, w, h);
    if (baseE.ok) {
      try {
        const id = oc.getImageData(0, 0, w, h), d = id.data;
        const paint = PAINT_PALETTES[Math.floor(seededRand(propInst.materialSeed || 1) * PAINT_PALETTES.length)];
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 24) continue;
          const luma = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          if (luma < 0.09) continue; // Keep bold black ink outlines untouched
          d[i]     = Math.min(255, Math.round(d[i] * (0.45 + paint[0] * 0.9)));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * (0.45 + paint[1] * 0.9)));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * (0.45 + paint[2] * 0.9)));
        }
        oc.putImageData(id, 0, 0);
      } catch (_) {}
    }
    stampCache[key] = outCv;
    return outCv;
  }

  // Footprint helpers for multi-hex collision, placement & painter sorting
  function getFootprintHexes(anchorCol, anchorRow, defId) {
    const def = PROP_DEFS[defId];
    if (!def) return [];
    return def.footprintOffsets.map(([dc, dr]) => ({ col: anchorCol + dc, row: anchorRow + dr }));
  }

  function canPlaceProp(anchorCol, anchorRow, defId, cols, rows, tAtFn, existingProps) {
    const cells = getFootprintHexes(anchorCol, anchorRow, defId);
    if (!cells.length) return false;
    // Keep clear of spawn corners
    for (const { col, row } of cells) {
      if (col < 4 || col >= cols - 4 || row < 4 || row >= rows - 4) return false;
      const inCorner = (col < 8 || col > cols - 9) && (row < 8 || row > rows - 9);
      if (inCorner) return false;
      const t = tAtFn(col, row);
      if (!t || t.wall || t.kind !== 0 || t.z >= 2) return false;
      if (existingProps.some((pr) => !pr.destroyed && pr.cells.some((pc) => pc.col === col && pc.row === row))) return false;
    }
    // Enforce flat ground across the 2x2 footprint so the car sits naturally
    const z0 = tAtFn(cells[0].col, cells[0].row).z;
    if (cells.some((cl) => tAtFn(cl.col, cl.row).z !== z0)) return false;
    return true;
  }

  function placePropsOnMap(count, cols, rows, tAtFn, defId) {
    const id = defId || "broken_car_1";
    const def = PROP_DEFS[id];
    const placed = [];
    let tries = 0;
    while (placed.length < count && tries < 180) {
      tries++;
      const ac = 6 + ((Math.random() * (cols - 12)) | 0);
      const ar = 6 + ((Math.random() * (rows - 12)) | 0);
      if (!canPlaceProp(ac, ar, id, cols, rows, tAtFn, placed)) continue;
      const cells = getFootprintHexes(ac, ar, id);
      const prop = {
        uid: `prop-${placed.length}-${Date.now().toString(36)}`,
        defId: id,
        name: def.name,
        anchorCol: ac,
        anchorRow: ar,
        cells,
        destructible: def.destructible,
        hp: def.hp,
        maxHp: def.hp,
        explodesAtZero: !!def.explodesAtZero,
        destroyed: false,
        materialSeed: 1 + Math.random() * 999,
      };
      // Block movement & grant cover across all 4 footprint hexes
      for (const cl of cells) {
        const t = tAtFn(cl.col, cl.row);
        t.kind = 9; // multi-hex prop footprint
        t.propUid = prop.uid;
        t.coverHp = prop.hp;
      }
      placed.push(prop);
    }
    return placed;
  }

  function clearStampCache() {
    Object.keys(stampCache).forEach((k) => delete stampCache[k]);
  }

  window.RPTProps = {
    PROP_DEFS,
    PBR_PATHS,
    preloadPropAssets,
    getPropStamp,
    getFootprintHexes,
    canPlaceProp,
    placePropsOnMap,
    clearStampCache,
  };
})();