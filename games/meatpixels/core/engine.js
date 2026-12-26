/**
 * MEAT PIXELS - core/engine.js
 * Engine state object, initialization, grid helpers, explode, swap.
 * Depends on: data/constants.js
 */

let config = { scale: 4, showGhost: true };

let engine = {
  COLS: 0, ROWS: 0, W: 0, H: 0, chunkCols: 0, chunkRows: 0,
  grid: null, colorR: null, colorG: null, colorB: null,
  data: null, temp: null, pressure: null, velX: null, velY: null,
  rowX: null, chunkWake: null, bgLayers: [], ghostData: null,
  imageData: null, pixels: null, ctx: null, canvas: null,

  isDrawing: false, lastDrawPos: { x: -1, y: -1 }, animFrameId: 0,
  weatherIdx: 0, weatherTick: 0, windPhase: 0, globalWind: 0, frame: 0,
  averageTemp: AMBIENT_TEMP, heatVentCenter: { x: 0.5, y: 0.6 },

  brush: { element: MEAT, size: 5, density: 0.7 },
  isPaused: false, mode: 'empty'
};

function toggleConfigGhost() {
  config.showGhost = !config.showGhost;
  document.getElementById('ghostBox').textContent = config.showGhost ? 'X' : '';
}

// --- GRID ACCESSORS ---
engine.get = (x, y) =>
  (x >= 0 && x < engine.COLS && y >= 0 && y < engine.ROWS)
    ? engine.grid[y * engine.COLS + x]
    : BOUNDARY;

engine.inBounds = (x, y) => (x >= 0 && x < engine.COLS && y >= 0 && y < engine.ROWS);

engine.wakeChunk = (x, y) => {
  let cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    let nx = cx + i, ny = cy + j;
    if (nx >= 0 && ny >= 0 && nx < engine.chunkCols && ny < engine.chunkRows)
      engine.chunkWake[ny * engine.chunkCols + nx] = 5;
  }
};

engine.setIndex = (i, type, r, g, b) => {
  let oldType = engine.grid[i];
  if (oldType === XENO && type !== XENO) {
    let x = i % engine.COLS, y = Math.floor(i / engine.COLS);
    for (let k = 0; k < 3; k++) {
      let d = PDIFFS[Math.floor(Math.random() * PDIFFS.length)];
      if (hasTag(engine.get(x + d[0], y + d[1]), TAGS.PASSABLE)) engine.set(x + d[0], y + d[1], ACID);
    }
  }

  let x = i % engine.COLS, y = Math.floor(i / engine.COLS);
  engine.wakeChunk(x, y);
  engine.grid[i] = type;

  if (type === EMPTY) {
    engine.data[i] = 0; engine.velX[i] = 0; engine.velY[i] = 0;
    engine.temp[i] = AMBIENT_TEMP; engine.pressure[i] = 0;
    engine.colorR[i] = 0; engine.colorG[i] = 0; engine.colorB[i] = 0;
  } else {
    if (r !== undefined) {
      engine.colorR[i] = r; engine.colorG[i] = g; engine.colorB[i] = b;
    } else {
      let el = ELEMENTS[type] || ELEMENTS[EMPTY];
      let base = el.color, accent = el.accentColor || base;
      let mix = Math.random(), v = (Math.random() - 0.5) * 20;
      engine.colorR[i] = Math.max(0, Math.min(255, (base[0] * mix + accent[0] * (1 - mix)) + v));
      engine.colorG[i] = Math.max(0, Math.min(255, (base[1] * mix + accent[1] * (1 - mix)) + v));
      engine.colorB[i] = Math.max(0, Math.min(255, (base[2] * mix + accent[2] * (1 - mix)) + v));
    }
    engine.velX[i] = 0; engine.velY[i] = 0;
    if      (type === FIRE)    { engine.data[i] = 80 + Math.random() * 50; engine.temp[i] = 800; }
    else if (type === STEAM || type === GAS) engine.temp[i] = 150;
    else if (type === SPARK)   { engine.data[i] = 20; engine.temp[i] = 1000; }
    else if (type === LAVA)    engine.temp[i] = 1500;
    else if (type === GLACITE) engine.temp[i] = -200;
    else if (type === ICE || type === FROST_BURN || type === FROZEN_ZOMBIE || type === FROZEN_PLANT) engine.temp[i] = -50;
    else if (type === BULLET)  { engine.velX[i] = (Math.random() < 0.5 ? 1 : -1) * 25; engine.velY[i] = (Math.random() - 0.5) * 4; engine.pressure[i] = 10; }
    else if (type === TROOPER || type === ZOMBIE || type === AUTOMATON) engine.data[i] = Math.random() < 0.5 ? 1 : 2;
    else if (type === COLONY)  engine.data[i] = 50 + Math.random() * 50;
    else { engine.data[i] = 0; engine.temp[i] = AMBIENT_TEMP; engine.pressure[i] = 0; }
  }
};

engine.set = (x, y, type, r, g, b) => {
  if (engine.inBounds(x, y)) engine.setIndex(y * engine.COLS + x, type, r, g, b);
};

engine.swap = (x1, y1, x2, y2) => {
  if (!engine.inBounds(x1, y1) || !engine.inBounds(x2, y2)) return;
  let i1 = y1 * engine.COLS + x1, i2 = y2 * engine.COLS + x2;
  let g = engine.grid, cR = engine.colorR, cG = engine.colorG, cB = engine.colorB,
      d = engine.data, t = engine.temp, p = engine.pressure, vx = engine.velX, vy = engine.velY;
  let tmp;
  tmp = g[i1];  g[i1]  = g[i2];  g[i2]  = tmp;
  tmp = cR[i1]; cR[i1] = cR[i2]; cR[i2] = tmp;
  tmp = cG[i1]; cG[i1] = cG[i2]; cG[i2] = tmp;
  tmp = cB[i1]; cB[i1] = cB[i2]; cB[i2] = tmp;
  tmp = d[i1];  d[i1]  = d[i2];  d[i2]  = tmp;
  tmp = t[i1];  t[i1]  = t[i2];  t[i2]  = tmp;
  tmp = p[i1];  p[i1]  = p[i2];  p[i2]  = tmp;
  tmp = vx[i1]; vx[i1] = vx[i2]; vx[i2] = tmp;
  tmp = vy[i1]; vy[i1] = vy[i2]; vy[i2] = tmp;
  engine.wakeChunk(x1, y1); engine.wakeChunk(x2, y2);
};

engine.explode = (cx, cy, radius, power, heat) => {
  let rSq = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    let distSq = dx * dx + dy * dy;
    if (distSq <= rSq) {
      let tx = cx + dx, ty = cy + dy;
      if (engine.inBounds(tx, ty)) {
        let ti = ty * engine.COLS + tx, intensity = 1 - distSq / rSq;
        engine.temp[ti]     = Math.min(engine.temp[ti] + heat * intensity, 2500);
        engine.pressure[ti] = Math.min(engine.pressure[ti] + power * intensity, 500);
        if (distSq > 0) {
          let distApp = Math.max(1, Math.abs(dx) + Math.abs(dy));
          engine.velX[ti] += (dx / distApp) * power * intensity * 0.2;
          engine.velY[ti] += (dy / distApp) * power * intensity * 0.2;
        }
        engine.wakeChunk(tx, ty);
        if (engine.grid[ti] === EMPTY && Math.random() < intensity * 0.6) engine.set(tx, ty, FIRE);
      }
    }
  }
};

function countNeighborType(x, y, targetType, radius) {
  let count = 0;
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (engine.get(x + dx, y + dy) === targetType) count++;
    }
  return count;
}

// --- ENGINE INIT ---
function initEngine(mode) {
  engine.mode = mode;
  engine.canvas = document.getElementById('simCanvas');
  engine.ctx    = engine.canvas.getContext('2d', { willReadFrequently: true });

  let w = window.innerWidth, h = window.innerHeight, s = config.scale;
  engine.COLS = Math.floor(w / s);
  engine.ROWS = Math.floor((h - 44 - 110) / s);
  engine.W    = engine.COLS * s;
  engine.H    = engine.ROWS * s;

  engine.canvas.width        = engine.COLS;
  engine.canvas.height       = engine.ROWS;
  engine.canvas.style.width  = engine.W + 'px';
  engine.canvas.style.height = engine.H + 'px';

  engine.chunkCols = Math.ceil(engine.COLS / CHUNK_SIZE);
  engine.chunkRows = Math.ceil(engine.ROWS / CHUNK_SIZE);

  let size = engine.COLS * engine.ROWS;
  engine.grid      = new Uint8Array(size);
  engine.colorR    = new Uint8Array(size);
  engine.colorG    = new Uint8Array(size);
  engine.colorB    = new Uint8Array(size);
  engine.data      = new Uint8Array(size);
  engine.temp      = new Float32Array(size);
  engine.pressure  = new Float32Array(size);
  engine.velX      = new Float32Array(size);
  engine.velY      = new Float32Array(size);

  engine.rowX = new Uint16Array(engine.COLS);
  for (let k = 0; k < engine.COLS; k++) engine.rowX[k] = k;

  engine.chunkWake = new Uint8Array(engine.chunkCols * engine.chunkRows);
  engine.chunkWake.fill(5);

  engine.bgLayers = Array(3).fill(null).map(() => ({
    grid: new Uint8Array(size),
    colorR: new Uint8Array(size),
    colorG: new Uint8Array(size),
    colorB: new Uint8Array(size)
  }));

  engine.imageData = engine.ctx.createImageData(engine.COLS, engine.ROWS);
  engine.pixels    = engine.imageData.data;
  engine.ghostData = null;

  engine.clearCanvas = () => {
    for (let i = 0; i < size; i++) engine.setIndex(i, EMPTY);
  };

  engine.clearCanvas();
  buildPaletteUI();

  if (mode !== 'photo' || !config.showGhost) generateFleshTunnel();

  if (mode === 'biology') {
    for (let i = 0; i < 15; i++) drawCircle(Math.floor(Math.random() * engine.COLS), Math.floor(Math.random() * (engine.ROWS / 2) + engine.ROWS / 2), 10, MEAT, 1.0);
    for (let i = 0; i < 10; i++) drawCircle(Math.floor(Math.random() * engine.COLS), 10, 5, WATER, 1.0);
  } else if (mode === 'war') {
    for (let i = 0; i < 10; i++) engine.set(Math.random() * engine.COLS, engine.ROWS - 10, AUTOMATON);
    for (let i = 0; i < 10; i++) engine.set(Math.random() * engine.COLS, engine.ROWS - 10, COLONY);
    for (let i = 0; i < 20; i++) drawCircle(Math.floor(Math.random() * engine.COLS), 20, 5, ZOMBIE, 1.0);
  }

  if (engine.animFrameId) cancelAnimationFrame(engine.animFrameId);
  engine.animFrameId = requestAnimationFrame(renderLoop);
}
