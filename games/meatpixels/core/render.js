/**
 * MEAT PIXELS - core/render.js
 * The render loop: background parallax, ghost overlay,
 * atmospheric temperature tinting, pixel drawing.
 * Depends on: data/constants.js, core/engine.js
 */

function renderLoop() {
  if (!engine.isPaused) {
    for (let k = 0; k < 2; k++) updatePhysics();
  }

  if (engine.pixels && engine.ctx) {
    for (let i = 0; i < engine.grid.length; i++) {
      let p = i * 4, type = engine.grid[i];

      // --- EMPTY / BACKGROUND ---
      if (type === EMPTY) {
        let r = 5, g = 2, b = 2, a = 255;

        if (config.showGhost && engine.ghostData) {
          r = engine.ghostData[p]     * 0.2;
          g = engine.ghostData[p + 1] * 0.2;
          b = engine.ghostData[p + 2] * 0.2;
        } else if (config.showGhost && engine.bgLayers.length > 0 && engine.bgLayers[0].grid.length > 0) {
          let x = i % engine.COLS, y = Math.floor(i / engine.COLS);
          let pFacs = [1.0, 0.6, 0.3], drawn = false;
          for (let li = 2; li >= 0; li--) {
            let lyr = engine.bgLayers[li], px = pFacs[li];
            let sX = Math.floor(Math.sin(engine.windPhase * (0.5 + px * 0.2) + y * (0.05 + px * 0.01)) * 8 * (1 + Math.abs(engine.globalWind)) * px);
            let sY = Math.floor(Math.cos(engine.windPhase * (1.0 + px * 0.2) + x * (0.05 + px * 0.01)) * 5 * px);
            let bX = (x + sX + engine.COLS) % engine.COLS, bY = (y + sY + engine.ROWS) % engine.ROWS;
            let bI = bY * engine.COLS + bX;
            if (lyr.grid[bI] !== EMPTY) { r = lyr.colorR[bI]; g = lyr.colorG[bI]; b = lyr.colorB[bI]; drawn = true; break; }
          }
          if (drawn) a = 255 * 0.75;
        }

        // Atmospheric tinting
        let tDiff = engine.averageTemp - AMBIENT_TEMP;
        if (tDiff > 10) {
          let hI = Math.min(1, (tDiff - 10) / 200) * 0.4;
          r = r * (1 - hI) + 255 * hI; g = g * (1 - hI) + 50 * hI; b = b * (1 - hI) + 50 * hI;
        } else if (tDiff < -10) {
          let cI = Math.min(1, (-tDiff - 10) / 100) * 0.4;
          r = r * (1 - cI) + 50 * cI; g = g * (1 - cI) + 50 * cI; b = b * (1 - cI) + 255 * cI;
        }
        engine.pixels[p] = r; engine.pixels[p + 1] = g; engine.pixels[p + 2] = b; engine.pixels[p + 3] = a;
        continue;
      }

      // --- SOLID / ACTIVE PIXELS ---
      let r = engine.colorR[i], g = engine.colorG[i], b = engine.colorB[i];
      if (type === FIRE) {
        engine.pixels[p] = r; engine.pixels[p + 1] = g; engine.pixels[p + 2] = b; engine.pixels[p + 3] = 255; continue;
      }

      // Heat glow
      if (engine.temp[i] > 150 && type !== FIRE && type !== SPARK) {
        let gl = Math.min(255, (engine.temp[i] - 150) * 0.8);
        r = Math.min(255, r + gl); g = Math.min(255, g + gl * 0.4);
      }
      // Cold tint
      if (engine.temp[i] < 0) {
        let cl = Math.min(255, -engine.temp[i] * 0.5);
        b = Math.min(255, b + cl); r = Math.max(0, r - cl * 0.2);
      }

      // Special states
      if      (hasTag(type, TAGS.CONDUCTIVE) && engine.data[i] > 0) { r = 100 + engine.data[i] * 15; g = 200 + engine.data[i] * 5; b = 255; }
      else if (type === AUTOMATON && engine.data[i] > 10)            { r = 255; g = 50; b = 50; }
      else if (type === ZOMBIE && (engine.frame + (i * 31 ^ (i >> 4))) % 150 < 2) { r = 255; g = 0; b = 0; }

      engine.pixels[p] = r; engine.pixels[p + 1] = g; engine.pixels[p + 2] = b; engine.pixels[p + 3] = 255;

      // Transparency overrides
      if (type === STEAM || type === GAS || type === PLASMA || type === DARK_PLASMA) engine.pixels[p + 3] = 180;
      if (type === SPARK)                 engine.pixels[p + 3] = 120 + Math.random() * 50;
      if (type === GLASS || type === CRYSTAL || type === ICE) engine.pixels[p + 3] = 200;
    }
    engine.ctx.putImageData(engine.imageData, 0, 0);
  }
  engine.animFrameId = requestAnimationFrame(renderLoop);
}
