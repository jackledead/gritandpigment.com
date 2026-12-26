/**
 * MEAT PIXELS - ui/input.js
 * Drawing tools (circle/line brushes) and all mouse/touch event bindings.
 * Depends on: data/constants.js, core/engine.js
 */

function drawCircle(cx, cy, radius, type, density) {
  if (radius === 0) { if (Math.random() < density) engine.set(cx, cy, type); return; }
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++)
      if (x * x + y * y <= radius * radius && Math.random() < density)
        engine.set(cx + x, cy + y, type);
}

function drawLine(x0, y0, x1, y1, type, radius, density) {
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
  while (true) {
    drawCircle(x0, y0, radius, type, density);
    if (x0 === x1 && y0 === y1) break;
    let e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 <  dx) { err += dx; y0 += sy; }
  }
}

function handleInteraction(clientX, clientY, isStart) {
  if (engine.isPaused && engine.mode === 'photo') return;
  let rect = engine.canvas.getBoundingClientRect();
  let gx = Math.floor((clientX - rect.left)  / config.scale);
  let gy = Math.floor((clientY - rect.top)   / config.scale);

  if (isStart) {
    engine.lastDrawPos = { x: gx, y: gy };
    drawCircle(gx, gy, engine.brush.size, engine.brush.element, engine.brush.density);
  } else {
    let { x, y } = engine.lastDrawPos;
    if (x !== -1) drawLine(x, y, gx, gy, engine.brush.element, engine.brush.size, engine.brush.density);
    engine.lastDrawPos = { x: gx, y: gy };
  }
}

// --- MOUSE ---
window.addEventListener('mousedown', e => {
  if (e.target === engine.canvas) { engine.isDrawing = true; handleInteraction(e.clientX, e.clientY, true); }
});
window.addEventListener('mousemove', e => {
  if (e.target === engine.canvas) {
    let rect = engine.canvas.getBoundingClientRect();
    let gx = Math.floor((e.clientX - rect.left) / config.scale);
    let gy = Math.floor((e.clientY - rect.top)  / config.scale);
    if (engine.inBounds(gx, gy)) {
      let t = engine.get(gx, gy);
      document.getElementById('hoverInfo').textContent =
        `${ELEMENTS[t] ? ELEMENTS[t].name : 'BOUNDARY'}[${gx}, ${gy}]`;
    }
  }
  if (engine.isDrawing) handleInteraction(e.clientX, e.clientY, false);
});
window.addEventListener('mouseup', () => {
  engine.isDrawing = false; engine.lastDrawPos = { x: -1, y: -1 };
});

// --- TOUCH ---
engine.canvas.addEventListener('touchstart', e => {
  e.preventDefault(); engine.isDrawing = true;
  handleInteraction(e.touches[0].clientX, e.touches[0].clientY, true);
}, { passive: false });

engine.canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  if (engine.isDrawing) handleInteraction(e.touches[0].clientX, e.touches[0].clientY, false);
}, { passive: false });

engine.canvas.addEventListener('touchend', e => {
  e.preventDefault(); engine.isDrawing = false; engine.lastDrawPos = { x: -1, y: -1 };
});
