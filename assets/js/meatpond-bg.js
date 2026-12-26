// assets/js/meatpond-bg.js — Lightweight Desktop Ambient Meat Pond Ecosystem per Page
(function () {
  const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  if (isTouch || window.innerWidth < 900) return;

  const W = 160, H = 90, WATER_Y = 12;
  const VOID = 0, WATER = 1, ICE = 2, PLANT = 3, NUT = 4, SPARK = 5, FISH = 6, CRAB = 7, BIRD = 8, TRAIL = 9;

  function getEcosystem() {
    const cls = document.body.className || "";
    const path = window.location.pathname || "/";
    if (cls.includes("room-rpd") || path.includes("radiopunk")) {
      return { // Epoch IV: Frozen permafrost ice sheet + iron sparks + deep pale/cyan fish
        water: 0x2a141008, iceRows: 4, birdCount: 0,
        plantCol: 0xff708a58, nutCol: 0xff5a6674, sparkCol: 0xffdcc864,
        fishCol: 0xffd2e6d0, crabCol: 0xff8c8274, birdCol: 0xffc8c8c8, trailCol: 0xffb44628, iceCol: 0xffd2c4b0
      };
    }
    if (cls.includes("room-sand") || path.includes("sand-sword")) {
      return { // Epoch I: Oasis kelp, golden silt dunes, bronze fish & bottom crabs
        water: 0x241c240e, iceRows: 0, birdCount: 2,
        plantCol: 0xff247a38, nutCol: 0xff5ad0e6, sparkCol: 0xff3b9bd8,
        fishCol: 0xff34a8d8, crabCol: 0xff24529a, birdCol: 0xffc8e2ee, trailCol: 0xff42b88a, iceCol: 0xffb9afa0
      };
    }
    if (cls.includes("room-apathy") || path.includes("the-apathy")) {
      return { // Epoch III: Moldy green water, crimson meat/blood bits, spore gas
        water: 0x2e122214, iceRows: 0, birdCount: 1,
        plantCol: 0xff2a6e3e, nutCol: 0xff1e169c, sparkCol: 0xff64c828,
        fishCol: 0xff4a88e0, crabCol: 0xff78a5b4, birdCol: 0xffa8b098, trailCol: 0xff22108c, iceCol: 0xffb9afa0
      };
    }
    if (cls.includes("room-lore") || path.includes("/lore")) {
      return { // Timeline Shag: Neural nerve & sparks drifting across pond
        water: 0x28101218, iceRows: 0, birdCount: 1,
        plantCol: 0xff78466e, nutCol: 0xff28a2c8, sparkCol: 0xff3bfff0,
        fishCol: 0xffc2cb21, crabCol: 0xff6e8ea0, birdCol: 0xffe4dcd0, trailCol: 0xffa042d8, iceCol: 0xffb9afa0
      };
    }
    // Default / Home / Games / Feed: Classic Meat Pond mixed ecology
    return {
      water: 0x260d2214, iceRows: 0, birdCount: 2,
      plantCol: 0xff1e5f28, nutCol: 0xff285aa0, sparkCol: 0xff3b9bd8,
      fishCol: 0xff4e78d4, crabCol: 0xff829eb0, birdCol: 0xffe0d6c2, trailCol: 0xff1e189c, iceCol: 0xffb9afa0
    };
  }

  let canvas = null, ctx = null, img = null, buf = null, timer = null;
  const grid = new Uint8Array(W * H);
  let eco = getEcosystem();
  let fish = [], crabs = [], birds = [], t = 0;

  function rng(a, b) { return a + Math.random() * (b - a); }

  function seedWorld() {
    eco = getEcosystem();
    grid.fill(VOID);
    for (let y = WATER_Y; y < H; y++) {
      for (let x = 0; x < W; x++) grid[y * W + x] = WATER;
    }
    if (eco.iceRows > 0) {
      for (let y = WATER_Y; y < WATER_Y + eco.iceRows; y++) {
        for (let x = 0; x < W; x++) grid[y * W + x] = ICE;
      }
    }
    // Seed bottom kelp stalks & nutrients
    for (let i = 0; i < 16; i++) {
      const kx = (Math.random() * (W - 6) + 3) | 0;
      const kh = (Math.random() * 14 + 4) | 0;
      for (let k = 0; k < kh; k++) grid[(H - 1 - k) * W + kx] = PLANT;
    }
    for (let i = 0; i < 65; i++) {
      const nx = (Math.random() * W) | 0;
      const ny = (WATER_Y + eco.iceRows + 2 + Math.random() * (H - WATER_Y - eco.iceRows - 3)) | 0;
      grid[ny * W + nx] = NUT;
    }

    fish = Array.from({ length: 9 }, () => ({
      x: rng(8, W - 8), y: rng(WATER_Y + eco.iceRows + 6, H - 8),
      vx: (Math.random() < 0.5 ? -1 : 1) * rng(0.35, 0.85), vy: rng(-0.15, 0.15),
      r: (rng(2, 4.5)) | 0, wob: rng(0, 6.28)
    }));
    crabs = Array.from({ length: 5 }, () => ({
      x: rng(6, W - 6), y: H - 2, vx: (Math.random() < 0.5 ? -1 : 1) * rng(0.15, 0.35)
    }));
    birds = Array.from({ length: eco.birdCount }, () => ({
      x: rng(5, W - 5), y: rng(2, WATER_Y - 3), vx: (Math.random() < 0.5 ? -1 : 1) * rng(0.5, 1.0), vy: 0
    }));
  }

  function step() {
    if (document.hidden || document.body.dataset.layout === "sea") return;
    t += 0.08;

    // Gentle physics pass on sparse nutrients & sparks
    for (let y = H - 2; y >= 1; y--) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x, c = grid[i];
        if (c === NUT && grid[i + W] === WATER && Math.random() < 0.35) {
          grid[i + W] = NUT; grid[i] = WATER;
        } else if (c === TRAIL) {
          if (Math.random() < 0.06) grid[i] = WATER;
          else if (grid[i - W] === WATER && Math.random() < 0.25) { grid[i - W] = TRAIL; grid[i] = WATER; }
        } else if (c === SPARK) {
          if (Math.random() < 0.12) grid[i] = WATER;
          else if (grid[i - W] === WATER) { grid[i - W] = SPARK; grid[i] = WATER; }
        }
      }
    }

    // Periodic nutrient / spark rain
    if (Math.random() < 0.28) {
      const rx = (Math.random() * (W - 2) + 1) | 0;
      const ry = (WATER_Y + eco.iceRows + 1) | 0;
      if (grid[ry * W + rx] === WATER) grid[ry * W + rx] = Math.random() < 0.7 ? NUT : SPARK;
    }

    // Update fish
    fish.forEach((f) => {
      f.wob += 0.18;
      f.vy += Math.sin(f.wob) * 0.04;
      f.vx += (Math.random() - 0.5) * 0.06;
      const spd = Math.hypot(f.vx, f.vy);
      if (spd > 0.95) { f.vx = (f.vx / spd) * 0.95; f.vy = (f.vy / spd) * 0.95; }
      f.x += f.vx; f.y += f.vy;
      if (f.x < 4 || f.x > W - 4) f.vx *= -1;
      if (f.y < WATER_Y + eco.iceRows + 3) f.vy += 0.12;
      if (f.y > H - 5) f.vy -= 0.12;
      f.x = Math.max(3, Math.min(W - 3, f.x));
      f.y = Math.max(WATER_Y + eco.iceRows + 2, Math.min(H - 4, f.y));

      // Eat nearby nutrients and occasionally drop trail
      const ix = f.x | 0, iy = f.y | 0;
      if (grid[iy * W + ix] === NUT) {
        grid[iy * W + ix] = TRAIL;
      }
    });

    // Update crabs
    crabs.forEach((c) => {
      c.x += c.vx;
      if (c.x < 4 || c.x > W - 4) c.vx *= -1;
      if (Math.random() < 0.01) c.vx *= -1;
    });

    // Update birds
    birds.forEach((b) => {
      b.x += b.vx;
      b.y += Math.sin(t + b.x * 0.1) * 0.25;
      if (b.x < 2) b.x = W - 3;
      if (b.x > W - 2) b.x = 3;
      b.y = Math.max(2, Math.min(WATER_Y - 2, b.y));
    });

    // Render base grid
    for (let i = 0; i < grid.length; i++) {
      const c = grid[i];
      if (c === VOID) buf[i] = 0x00000000;
      else if (c === WATER) buf[i] = eco.water;
      else if (c === ICE) buf[i] = eco.iceCol;
      else if (c === PLANT) buf[i] = eco.plantCol;
      else if (c === NUT) buf[i] = eco.nutCol;
      else if (c === SPARK) buf[i] = eco.sparkCol;
      else if (c === TRAIL) buf[i] = eco.trailCol;
      else buf[i] = eco.water;
    }

    // Stamp fish
    fish.forEach((f) => {
      const cx = f.x | 0, cy = f.y | 0, r = f.r;
      for (let dy = -r + 1; dy <= r - 1; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy * 2 <= r * r) {
            const px = cx + dx, py = cy + dy;
            if (px >= 0 && px < W && py >= WATER_Y && py < H) buf[py * W + px] = eco.fishCol;
          }
        }
      }
    });

    // Stamp crabs
    crabs.forEach((c) => {
      const cx = c.x | 0, cy = c.y | 0;
      for (let dx = -2; dx <= 2; dx++) {
        const px = cx + dx;
        if (px >= 0 && px < W) {
          buf[cy * W + px] = eco.crabCol;
          if (Math.abs(dx) <= 1) buf[(cy - 1) * W + px] = eco.crabCol;
        }
      }
    });

    // Stamp birds
    birds.forEach((b) => {
      const bx = b.x | 0, by = b.y | 0;
      for (let dx = -2; dx <= 2; dx++) {
        const px = bx + dx, py = by + (Math.abs(dx) === 2 ? -1 : 0);
        if (px >= 0 && px < W && py >= 0 && py < WATER_Y) buf[py * W + px] = eco.birdCol;
      }
    });

    ctx.putImageData(img, 0, 0);
  }

  function start() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.id = "meatpond-bg-canvas";
    canvas.width = W; canvas.height = H;
    document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext("2d");
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    seedWorld();
    timer = setInterval(step, 44);
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (canvas) { canvas.remove(); canvas = null; }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const enabled = (() => { try { return localStorage.getItem("gp_pond_bg") !== "off"; } catch (_) { return true; } })();
    if (enabled && document.body.dataset.layout !== "sea") start();
    window.addEventListener("gp-pond-toggle", (e) => { if (e.detail) start(); else stop(); });
  });
})();
