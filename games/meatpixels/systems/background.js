/**
 * MEAT PIXELS - systems/background.js
 * Generates the multi-layered parallax flesh tunnel background.
 * Depends on: data/constants.js, core/engine.js
 */

function generateFleshTunnel() {
  const ORG = [MEAT, BONE, MYCELIUM, PLANT, BLOOD, NEURAL];

  const genLayer = (lI, mR, tF) => {
    let lyr = engine.bgLayers[lI];

    let setBg = (x, y, t) => {
      if (x < 0 || x >= engine.COLS || y < 0 || y >= engine.ROWS) return;
      let i = y * engine.COLS + x;
      lyr.grid[i] = t;
      let el = ELEMENTS[t] || { color: [0, 0, 0] };
      let v = (Math.random() - 0.5) * 45;
      lyr.colorR[i] = Math.min(255, Math.max(0, el.color[0] * tF + v));
      lyr.colorG[i] = Math.min(255, Math.max(0, el.color[1] * tF + v));
      lyr.colorB[i] = Math.min(255, Math.max(0, el.color[2] * tF + v));
    };

    // Fill with meat base
    for (let i = 0; i < engine.COLS * engine.ROWS; i++)
      setBg(i % engine.COLS, Math.floor(i / engine.COLS), MEAT);

    // Carve the tunnel
    let cX = engine.COLS / 2;
    for (let y = 0; y < engine.ROWS; y++) {
      let r = mR * (1 - Math.abs(y / engine.ROWS - 0.5) * 1.5) * Math.sqrt(Math.sin((y / engine.ROWS) * Math.PI));
      let oX = Math.sin(y * 0.1) * 20 + Math.cos(y * 0.03) * 15;
      for (let x = Math.floor(cX - r + oX); x < cX + r + oX; x++) {
        if (Math.random() < 0.95) setBg(x, y, EMPTY);
      }
    }

    // Scatter organic blobs
    for (let i = 0; i < 200; i++) {
      let cx = Math.floor(Math.random() * engine.COLS), cy = Math.floor(Math.random() * engine.ROWS);
      let r = Math.floor(Math.random() * 10) + 2;
      let t = ORG[Math.floor(Math.random() * ORG.length)];
      if (lyr.grid[cy * engine.COLS + cx] !== EMPTY) {
        for (let yy = -r; yy <= r; yy++)
          for (let xx = -r; xx <= r; xx++)
            if (xx * xx + yy * yy <= r * r) setBg(cx + xx, cy + yy, t);
      }
    }

    // Smooth passes
    for (let p = 0; p < 3; p++)
      for (let y = 1; y < engine.ROWS - 1; y++)
        for (let x = 1; x < engine.COLS - 1; x++) {
          let n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++)
              if (lyr.grid[(y + dy) * engine.COLS + (x + dx)] !== EMPTY) n++;
          if (n < 4) setBg(x, y, EMPTY);
        }
  };

  let bas = Math.min(engine.COLS, engine.ROWS);
  genLayer(2, bas / 5.0, 0.4);
  genLayer(1, bas / 3.5, 0.7);
  genLayer(0, bas / 2.5, 1.0);

  engine.heatVentCenter = { x: 0.35 + Math.random() * 0.3, y: 0.5 + Math.random() * 0.2 };
}
