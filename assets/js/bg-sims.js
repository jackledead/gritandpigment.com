// assets/js/bg-sims.js — RPD d20 Scav Sim, Epoch Pond BGs & Pocket-Dimension Button Ecosystems
window.GP_SIMS = (function () {
  const FACTIONS = [
    { name: "FIRSTMAN", color: "#21cbc2", hostileTo: ["VASTER", "PHARMA"] },
    { name: "SCAVS",    color: "#d9ff3b", hostileTo: ["VASTER"] },
    { name: "VASTER",   color: "#ff3b30", hostileTo: ["FIRSTMAN", "SCAVS"] },
    { name: "PHARMA",   color: "#52ff96", hostileTo: ["FIRSTMAN"] },
  ];
  const MUTATIONS = ["Chitin", "IR-Eyes", "Spurs", "2-Heads", "Bile", "Static", "ColdSkin"];
  const GEAR = ["12G Pump", "Pipe", "Vredit", "Webley", "P-H5", "Serum"];
  function d(n) { return 1 + ((Math.random() * n) | 0); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  function createRpdScavSim(canvas, opts) {
    opts = opts || {};
    const W = 320, H = 180;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const grid = new Uint8Array(W * H);
    let scavs = [], logs = [], timer = null, nextScavId = 1, squadNum = 0;

    function buildCone() {
      grid.fill(0);
      for (let y = 14; y < H; y++) {
        const t = (y - 14) / (H - 14);
        const halfOpen = Math.max(24, Math.floor((W * 0.46) * (1 - t * 0.78)));
        const lw = (W / 2 - halfOpen) | 0, rw = (W / 2 + halfOpen) | 0;
        for (let x = 0; x < W; x++) if (x <= lw || x >= rw) grid[y * W + x] = 1;
        if (y <= 17) for (let x = lw + 1; x < rw; x++) if (Math.abs(x - W / 2) > 26) grid[y * W + x] = 3;
      }
      for (let fy = 36; fy < H - 14; fy += 20) {
        for (let x = 0; x < W; x++) if (grid[fy * W + x] === 0) grid[fy * W + x] = 2;
        const shafts = 3 + ((Math.random() * 3) | 0);
        for (let s = 0; s < shafts; s++) {
          const sx = (W * 0.2 + Math.random() * W * 0.6) | 0, sw = 8 + ((Math.random() * 9) | 0);
          for (let dx = -sw; dx <= sw; dx++) {
            const px = sx + dx;
            if (px > 0 && px < W && grid[fy * W + px] === 2) grid[fy * W + px] = 0;
          }
        }
      }
    }

    function spawnSquad1d8() {
      squadNum++;
      const count = d(8);
      for (let i = 0; i < count; i++) {
        const fac = pick(FACTIONS);
        scavs.push({
          id: nextScavId++, name: fac.name.slice(0, 3) + "-" + nextScavId, fac,
          x: (W / 2 + (Math.random() - 0.5) * 44) | 0, y: 6 + ((Math.random() * 6) | 0),
          dir: Math.random() < 0.5 ? -1 : 1, hp: 8 + d(10), maxHp: 18, ac: 10 + d(6),
          skill: 1 + ((Math.random() * 4) | 0), mut: pick(MUTATIONS), gear: pick(GEAR),
          cd: 0, fallDist: 0, strafeT: 15 + ((Math.random() * 40) | 0),
        });
      }
    }

    function pushLog(x, y, text, color) { logs.push({ x, y, text, color, life: 42 }); if (logs.length > 18) logs.shift(); }
    function isSolid(x, y) { if (x < 0 || x >= W || y >= H) return true; if (y < 0) return false; const c = grid[y * W + x]; return c === 1 || c === 2 || c === 3; }

    function step() {
      if (document.hidden && !opts.alwaysRun) return;
      if (scavs.length < 4) spawnSquad1d8();
      for (let i = scavs.length - 1; i >= 0; i--) {
        const s = scavs[i];
        if (s.cd > 0) s.cd--;
        if (!isSolid(s.x, s.y + 1)) {
          s.y += 1; s.fallDist++;
          if (Math.random() < 0.25 && !isSolid(s.x + s.dir, s.y)) s.x += s.dir;
        } else {
          if (s.fallDist >= 18) {
            const roll = d(20);
            if (roll + s.skill >= 11) pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC11 LAND`, "#21cbc2");
            else { s.hp -= 2; pushLog(s.x, s.y - 6, `${roll}+${s.skill} FALL -2`, "#ff3b30"); }
          }
          s.fallDist = 0;
          if (--s.strafeT <= 0) { s.dir = Math.random() < 0.5 ? -1 : 1; s.strafeT = 20 + ((Math.random() * 50) | 0); }
          if (!isSolid(s.x + s.dir, s.y)) s.x += s.dir; else s.dir *= -1;
        }
        if (s.y >= H - 4) { pushLog(s.x, H - 10, `${s.name} DEEP`, "#d9ff3b"); scavs.splice(i, 1); continue; }
        if (s.cd <= 0) {
          for (let j = scavs.length - 1; j >= 0; j--) {
            if (i === j) continue;
            const o = scavs[j];
            if (Math.abs(o.x - s.x) > 7 || Math.abs(o.y - s.y) > 4) continue;
            const hostile = s.fac.hostileTo.includes(o.fac.name) || o.fac.hostileTo.includes(s.fac.name);
            const roll = d(20), tot = roll + s.skill;
            if (hostile) {
              if (tot >= o.ac) { o.hp -= 2 + d(4); pushLog(o.x, o.y - 6, `${roll}+${s.skill} AC${o.ac} HIT!`, "#ff3b30"); }
              else pushLog(o.x, o.y - 6, `${roll}+${s.skill} AC${o.ac} MISS`, "#d4cebe");
            } else {
              if (tot >= 12) { o.hp = Math.min(o.maxHp, o.hp + 2); pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC12 +2HP`, "#21cbc2"); }
              else pushLog(s.x, s.y - 6, `${roll}+${s.skill} DC12 NO`, "#888");
            }
            s.cd = 28; break;
          }
        }
        if (s.hp <= 0) { if (s.x > 0 && s.x < W && s.y > 0 && s.y < H) grid[s.y * W + s.x] = 4; pushLog(s.x, s.y - 4, `${s.name} RIP`, "#d82d22"); scavs.splice(i, 1); }
      }
      ctx.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = grid[y * W + x];
        if (!c) continue;
        ctx.fillStyle = c === 1 ? "rgba(8,10,12,0.72)" : c === 2 ? "#525e63" : c === 3 ? "#dce6ea" : "#8c1814";
        ctx.fillRect(x, y, 1, 1);
      }
      scavs.forEach((s) => {
        ctx.fillStyle = "#080807"; ctx.fillRect(s.x - 1, s.y - 3, 4, 4);
        ctx.fillStyle = s.fac.color; ctx.fillRect(s.x, s.y - 2, 2, 3);
        ctx.fillStyle = "#fff"; ctx.fillRect(s.dir > 0 ? s.x + 1 : s.x, s.y - 2, 1, 1);
      });
      ctx.font = "7px Silkscreen, monospace"; ctx.textAlign = "center";
      for (let k = logs.length - 1; k >= 0; k--) {
        const lg = logs[k]; lg.life--; lg.y -= 0.14;
        if (lg.life <= 0) { logs.splice(k, 1); continue; }
        ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillText(lg.text, (lg.x | 0) + 1, (lg.y | 0) + 1);
        ctx.fillStyle = lg.color; ctx.fillText(lg.text, lg.x | 0, lg.y | 0);
      }
      if (typeof opts.onTick === "function") opts.onTick({ scavs, logs, squadNum });
    }
    buildCone(); spawnSquad1d8();
    timer = setInterval(step, 50);
    return { spawnSquad: spawnSquad1d8, regen: () => { scavs = []; logs = []; buildCone(); spawnSquad1d8(); }, stop: () => { if (timer) { clearInterval(timer); timer = null; } } };
  }

  function createPondSim(canvas) {
    const W = 200, H = 112, WATER_Y = 16;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const cls = document.body.className || "", path = window.location.pathname || "/";
    let fishCol = "#ff6b52", crabCol = "#c8b896", plantCol = "#2ca84a", nutCol = "#ffe04a", birdCol = "#ffffff";
    if (cls.includes("room-sand") || path.includes("sand-sword")) { fishCol = "#38d9ff"; crabCol = "#d89b3b"; plantCol = "#34b856"; nutCol = "#ffd866"; }
    else if (cls.includes("room-apathy") || path.includes("the-apathy")) { fishCol = "#ff3b4e"; crabCol = "#96b898"; plantCol = "#34945e"; nutCol = "#e63c4b"; }
    else if (cls.includes("room-lore") || path.includes("/lore")) { fishCol = "#d9ff3b"; crabCol = "#21cbc2"; plantCol = "#a84ce6"; nutCol = "#21cbc2"; }

    const kelp = Array.from({ length: 18 }, () => ({ x: (Math.random() * W) | 0, h: 6 + ((Math.random() * 18) | 0) }));
    const nuts = Array.from({ length: 45 }, () => ({ x: Math.random() * W, y: WATER_Y + Math.random() * (H - WATER_Y - 4) }));
    const fish = Array.from({ length: 12 }, () => ({ x: Math.random() * W, y: WATER_Y + 8 + Math.random() * (H - WATER_Y - 16), vx: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.7), vy: 0, r: 2 + ((Math.random() * 3) | 0), wob: Math.random() * 6.28 }));
    const crabs = Array.from({ length: 6 }, () => ({ x: Math.random() * W, vx: (Math.random() < 0.5 ? -1 : 1) * 0.25 }));
    const birds = Array.from({ length: 2 }, () => ({ x: Math.random() * W, y: 4 + Math.random() * 8, vx: (Math.random() < 0.5 ? -1 : 1) * 0.75 }));
    let t = 0;

    const timer = setInterval(() => {
      if (document.hidden || document.body.dataset.layout === "sea") return;
      t += 0.1; ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(24,52,42,0.28)"; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
      ctx.fillStyle = "rgba(33,203,194,0.45)"; ctx.fillRect(0, WATER_Y, W, 1);
      ctx.fillStyle = plantCol;
      kelp.forEach((k) => { for (let i = 0; i < k.h; i++) ctx.fillRect((k.x + Math.sin(t * 0.6 + i * 0.35)) | 0, H - 1 - i, 1, 1); });
      ctx.fillStyle = nutCol;
      nuts.forEach((n) => { n.y += 0.12; if (n.y >= H - 2) { n.y = WATER_Y + 2; n.x = Math.random() * W; } ctx.fillRect(n.x | 0, n.y | 0, 2, 2); });
      ctx.fillStyle = fishCol;
      fish.forEach((f) => {
        f.wob += 0.16; f.vy = Math.sin(f.wob) * 0.28; f.x += f.vx; f.y += f.vy;
        if (f.x < 4 || f.x > W - 4) f.vx *= -1;
        f.y = Math.max(WATER_Y + 4, Math.min(H - 6, f.y));
        ctx.fillRect((f.x - f.r) | 0, (f.y - 1) | 0, f.r * 2 + 1, 3);
        ctx.fillRect((f.x + (f.vx > 0 ? -f.r - 1 : f.r + 1)) | 0, (f.y - 2) | 0, 1, 5);
      });
      ctx.fillStyle = crabCol;
      crabs.forEach((c) => { c.x += c.vx; if (c.x < 4 || c.x > W - 4) c.vx *= -1; ctx.fillRect((c.x - 2) | 0, H - 3, 5, 2); ctx.fillRect((c.x - 1) | 0, H - 4, 3, 1); });
      ctx.fillStyle = birdCol;
      birds.forEach((b) => { b.x += b.vx; if (b.x < 0) b.x = W; if (b.x > W) b.x = 0; const by = (b.y + Math.sin(t + b.x * 0.1) * 1.5) | 0; ctx.fillRect((b.x - 2) | 0, by, 5, 1); ctx.fillRect((b.x - 2) | 0, by - 1, 1, 1); ctx.fillRect((b.x + 2) | 0, by - 1, 1, 1); });
    }, 45);
    return { stop: () => clearInterval(timer) };
  }

  function initPocketButtons() {
    const els = Array.from(document.querySelectorAll("[data-pocket]"));
    if (!els.length) return;
    const pockets = els.map((el) => {
      el.classList.add("pocket-btn");
      const c = document.createElement("canvas");
      c.className = "pocket-canvas"; c.width = 72; c.height = 26;
      el.insertBefore(c, el.firstChild);
      const kind = el.dataset.pocket;
      const dots = Array.from({ length: 7 }, () => ({ x: Math.random() * 72, y: Math.random() * 26, vx: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.8), vy: (Math.random() - 0.5) * 0.5, hue: (Math.random() * 360) | 0 }));
      return { ctx: c.getContext("2d"), kind, dots, t: Math.random() * 10, hover: false, el };
    });
    pockets.forEach((p) => {
      p.el.addEventListener("mouseenter", () => { p.hover = true; });
      p.el.addEventListener("mouseleave", () => { p.hover = false; });
    });

    setInterval(() => {
      if (document.hidden || document.body.dataset.layout === "sea") return;
      pockets.forEach((p) => {
        const ctx = p.ctx, sp = p.hover ? 2.0 : 1.0;
        p.t += 0.14 * sp;
        ctx.fillStyle = "rgba(8, 10, 10, 0.35)";
        ctx.fillRect(0, 0, 72, 26);

        if (p.kind === "pond") {
          ctx.fillStyle = "#195f28";
          for (let kx = 6; kx < 68; kx += 12) ctx.fillRect((kx + Math.sin(p.t + kx)) | 0, 19, 1, 7);
          ctx.fillStyle = "#00ffaa";
          p.dots.forEach((d) => { d.x = (d.x + d.vx * sp + 72) % 72; d.y = 6 + ((d.y + Math.sin(p.t + d.x * 0.2) * 0.3 + 16) % 16); ctx.fillRect(d.x | 0, d.y | 0, 3, 2); });
        } else if (p.kind === "scav") {
          ctx.fillStyle = "#525e63"; ctx.fillRect(0, 12, 28, 1); ctx.fillRect(42, 12, 30, 1); ctx.fillRect(10, 22, 52, 1);
          p.dots.forEach((d, idx) => { d.x = (d.x + d.vx * sp + 72) % 72; d.y = (d.y + 0.35 * sp) % 25; ctx.fillStyle = idx % 2 ? "#21cbc2" : "#d9ff3b"; ctx.fillRect(d.x | 0, d.y | 0, 2, 3); });
        } else if (p.kind === "meat") {
          p.dots.forEach((d, idx) => { d.x = (d.x + d.vx * 0.7 * sp + 72) % 72; d.y = (d.y + d.vy * sp + 26) % 26; ctx.fillStyle = idx % 3 === 0 ? "#ff2a4b" : idx % 3 === 1 ? "#ffd07d" : "#70e040"; ctx.fillRect(d.x | 0, d.y | 0, 3, 3); });
        } else if (p.kind === "mecha") {
          ctx.fillStyle = "#8a6838"; ctx.fillRect(0, 22, 72, 4);
          p.dots.forEach((d, idx) => { d.x = (d.x + Math.abs(d.vx) * 1.8 * sp) % 72; ctx.fillStyle = idx === 0 ? "#21cbc2" : "#ffee33"; ctx.fillRect(d.x | 0, idx === 0 ? 18 : (12 + (idx % 3) * 3), idx === 0 ? 4 : 3, idx === 0 ? 4 : 1); });
        } else {
          p.dots.forEach((d) => {
            d.x += d.vx * sp; d.y += d.vy * sp; d.hue = (d.hue + 4) % 360;
            if (d.x < 3 || d.x > 69) d.vx *= -1;
            if (d.y < 3 || d.y > 23) d.vy *= -1;
            ctx.strokeStyle = `hsl(${d.hue},100%,65%)`;
            ctx.beginPath(); ctx.moveTo(d.x, d.y - 4); ctx.lineTo(d.x + 4, d.y + 3); ctx.lineTo(d.x - 4, d.y + 3); ctx.closePath(); ctx.stroke();
          });
        }
      });
    }, 68);
  }

  let activeBg = null;
  function startPageBg() {
    if (activeBg) return;
    const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
    if (isTouch || window.innerWidth < 900 || window.location.pathname.startsWith("/sims/")) return;
    const c = document.createElement("canvas");
    c.id = "bg-sim-canvas";
    document.body.insertBefore(c, document.body.firstChild);
    const isRpd = document.body.className.includes("room-rpd") || window.location.pathname.includes("radiopunk");
    activeBg = isRpd ? createRpdScavSim(c) : createPondSim(c);
  }
  function stopPageBg() { if (activeBg) { activeBg.stop(); activeBg = null; } const el = document.getElementById("bg-sim-canvas"); if (el) el.remove(); }

  document.addEventListener("DOMContentLoaded", () => {
    const on = (() => { try { return localStorage.getItem("gp_pond_bg") !== "off"; } catch (_) { return true; } })();
    if (on && document.body.dataset.layout !== "sea") startPageBg();
    initPocketButtons();
    window.addEventListener("gp-pond-toggle", (e) => { if (e.detail) startPageBg(); else stopPageBg(); });
  });

  return { createRpdScavSim, createPondSim };
})();
