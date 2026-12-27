// games/radiopunk-tactics/tactics.js — Crash-Safe Grid Loop, N-Faction TBAE, 5-Color Grenades & Audio Foley
(function () {
  const COLS = 16, ROWS = 12, SZ = 48;
  const cv = document.getElementById("cv"), ctx = cv.getContext("2d");

  const FACTIONS = [
    { id: "firstman", name: "Firstman Remnant", col: "#21cbc2" },
    { id: "scavs",    name: "Sea of Scavs",     col: "#d9ff3b" },
    { id: "vaster",   name: "Vaster Enforcers", col: "#d82d22" },
    { id: "mutants",  name: "Highrise Mutants", col: "#52ff96" },
    { id: "saurians", name: "Saurians & Kin",   col: "#ff9b3b" },
  ];

  const COLOR_NADES = [
    { id: "red_nade", name: "Crimson Blood Nade", color: "red",    hex: "#d82d22", dmg: 12, desc: "3x3 Blood blast + heals thrower 50%" },
    { id: "yel_nade", name: "Adrenal Fire Bomb",  color: "yellow", hex: "#d9ff3b", dmg: 16, desc: "3x3 Fire blast + burns tiles" },
    { id: "blu_nade", name: "Psionic Blue Nade",  color: "blue",   hex: "#21cbc2", dmg: 10, desc: "3x3 Psi blast + breaks cover & +15% aim" },
    { id: "grn_nade", name: "Ironskin Green Nade",color: "green",  hex: "#52ff96", dmg: 11, desc: "3x3 Bio blast + allies gain +4 AC" },
    { id: "blk_nade", name: "Sump Tar Black Nade",color: "black",  hex: "#8c44cc", dmg: 14, desc: "3x3 Deadly Sump Tar + poisons foes" },
  ];

  const FALLBACK_ITEMS = [
    { id: "eel_54_dmr", display_name: "Eel-54 DMR", role: "sniper", range: 14, damage: 15, knockback: 0, icon: "/assets/wiki/carbine.webp" },
    { id: "radiosmg", display_name: "RadioSMG", role: "gun", range: 10, damage: 11, knockback: 0, icon: "/assets/wiki/radiosmg.webp" },
    { id: "pump_shotgun", display_name: "Pump Shotgun", role: "gun", range: 8, damage: 13, knockback: 1, icon: "/assets/wiki/pumpshotgun.webp" },
    { id: "lead_pipe", display_name: "Lead Pipe", role: "melee", range: 1, damage: 11, knockback: 1, icon: "/assets/wiki/lead_pipe.webp" },
    { id: "mint_luft_cigs", display_name: "Mint Lufts", role: "vice", desc: "+15% Hit & +2 Move", icon: "/assets/wiki/mintlufts.webp" },
    { id: "health_kit", display_name: "Health Kit", role: "heal", desc: "Heal +10 HP or Revive ally", icon: "/assets/wiki/healthkit.webp" },
  ];

  let ITEMS = FALLBACK_ITEMS, ROSTER = {}, IMG_CACHE = {}, ac = null;
  let grid = [], elev = [], hazard = [], coverHp = [], units = [], nFactions = 2;
  let turn = 1, activeSide = 0, selId = null, actionMode = "primary", hover = { x: 4, y: 4 };
  let mode = "solo", mapIdx = 0, floats = [], gameOver = false, ws = null, mySlot = 0, tutStep = -1;

  function beep(freq, dur, type) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (dur || 0.1));
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (dur || 0.1));
    } catch (_) {}
  }

  function d20() { return 1 + ((Math.random() * 20) | 0); }
  function getSprite(src) {
    if (!src) return null;
    if (!IMG_CACHE[src]) { const im = new Image(); im.src = src; IMG_CACHE[src] = im; }
    return IMG_CACHE[src];
  }
  function pushFeed(txt, col) {
    const kf = document.getElementById("kill-feed");
    const div = document.createElement("div");
    div.className = "kf-line"; div.style.borderLeftColor = col || "#d9ff3b"; div.textContent = txt;
    kf.prepend(div);
    while (kf.children.length > 2) kf.lastChild.remove();
  }
  function addFloat(gx, gy, txt, col) { floats.push({ x: gx * SZ + 24, y: gy * SZ + 14, txt, col, life: 48 }); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function pickItem(roles) { const p = ITEMS.filter((x) => roles.includes(x.role)); return p.length ? pick(p) : ITEMS[0]; }

  function buildMap(idx) {
    grid = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    elev = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    hazard = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    coverHp = Array.from({ length: ROWS }, () => new Int16Array(COLS));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (idx === 0) {
        if (x >= 6 && x <= 9 && y >= 5 && y <= 6) grid[y][x] = 4;
        if ((x === 3 || x === 12) && (y === 2 || y === 9)) { grid[y][x] = 1; elev[y][x] = 1; }
        if ((x === 5 || x === 10) && (y === 3 || y === 8)) { grid[y][x] = 3; coverHp[y][x] = 10; }
        if ((x === 4 || x === 11) && (y === 5 || y === 6)) { grid[y][x] = 2; coverHp[y][x] = 20; }
        if (x <= 1 || x >= 14) elev[y][x] = 1;
        if ((x === 2 || x === 13) && (y === 2 || y === 9)) grid[y][x] = 5;
      } else if (idx === 1) {
        if (y >= 4 && y <= 7 && x >= 3 && x <= 12) elev[y][x] = 1;
        if ((x === 3 || x === 12) && (y === 5 || y === 6)) grid[y][x] = 5;
        if ((y === 2 || y === 9) && x % 3 === 0) { grid[y][x] = 2; coverHp[y][x] = 20; }
        if (x === 7 && (y === 5 || y === 6)) { grid[y][x] = 3; coverHp[y][x] = 10; }
      } else {
        if ((x === 4 || x === 11) && y >= 2 && y <= 9 && y !== 5 && y !== 6) { grid[y][x] = 2; coverHp[y][x] = 24; }
        if ((x === 7 || x === 8) && (y === 3 || y === 8)) { grid[y][x] = 1; }
        if (x === 6 && y === 5) { grid[y][x] = 3; coverHp[y][x] = 10; }
      }
    }
    for (let k = 0; k < 5; k++) {
      const rx = 4 + ((Math.random() * 8) | 0), ry = 1 + ((Math.random() * 10) | 0);
      if (grid[ry][rx] === 0) grid[ry][rx] = 6;
    }
  }

  function spawnSquad(side, facObj) {
    const pool = (ROSTER[facObj.id] && ROSTER[facObj.id].length) ? ROSTER[facObj.id] : [{ name: facObj.name, img: "" }];
    const corners = [[1, 2], [COLS - 2, 2], [1, ROWS - 5], [COLS - 2, ROWS - 5]];
    const [sx, sy] = corners[side % 4];
    const used = new Set();
    return [0, 1, 2].map((i) => {
      let sp = pick(pool);
      for (let t = 0; t < 8 && used.has(sp.img); t++) sp = pick(pool);
      used.add(sp.img);
      getSprite(sp.img);
      return {
        id: `${side}-${i}`, side, facName: facObj.name, col: facObj.col,
        name: sp.name, sprite: sp.img,
        x: sx, y: Math.min(ROWS - 2, sy + i * 2),
        hp: 26, maxHp: 26, downed: 0, ac: 11, skill: 4, moveRange: 5,
        movedThisTurn: false, canMoveOrNade: true, canAttack: true, canItem: true,
        weapon: pickItem(["sniper", "gun"]), melee: pickItem(["melee"]),
        nade: pick(COLOR_NADES), item: pickItem(["heal", "vice"]),
        ammo: 6, maxAmmo: 6, nadeUses: 1, itemUses: 2,
        aimBuff: 0, acBuff: 0, poison: 0,
      };
    });
  }

  function unitAt(x, y) { return units.find((u) => (u.hp > 0 || u.downed > 0) && u.x === x && u.y === y); }
  function inB(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }
  function hasLoS(x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy, cx = x0, cy = y0;
    while (cx !== x1 || cy !== y1) {
      if ((cx !== x0 || cy !== y0) && grid[cy][cx] === 1) return false;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; cx += sx; }
      if (e2 < dx) { err += dx; cy += sy; }
    }
    return true;
  }
  function coverBonus(tx, ty, sx, sy) {
    let cov = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = tx + dx, ny = ty + dy;
      if (inB(nx, ny) && (grid[ny][nx] === 1 || grid[ny][nx] === 2) && (Math.sign(sx - tx) === dx || Math.sign(sy - ty) === dy)) cov = Math.max(cov, 2);
    }
    return cov;
  }
  function calcReach(u) {
    const dist = Array.from({ length: ROWS }, () => new Int8Array(COLS).fill(99));
    const q = [[u.x, u.y, 0]];
    dist[u.y][u.x] = 0;
    while (q.length) {
      const [cx, cy, c] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!inB(nx, ny) || grid[ny][nx] === 1 || grid[ny][nx] === 2 || grid[ny][nx] === 3 || unitAt(nx, ny)) continue;
        const nc = c + 1;
        if (nc <= u.moveRange && nc < dist[ny][nx]) { dist[ny][nx] = nc; q.push([nx, ny, nc]); }
      }
    }
    return dist;
  }

  function damageUnit(u, dmg, srcName, wepName, col) {
    if (u.downed > 0) { u.downed = 0; u.hp = 0; pushFeed(`${srcName} finished off ${u.name}!`, "#d82d22"); return; }
    u.hp = Math.max(0, u.hp - dmg);
    addFloat(u.x, u.y, `-${dmg}!`, "#d82d22");
    if (u.hp === 0) { u.downed = 3; beep(110, 0.25, "sawtooth"); pushFeed(`${srcName} [${wepName}] DOWNED ${u.name}! (Revivable 3t)`, "#d82d22"); }
    else { beep(190, 0.08, "square"); pushFeed(`${srcName} [${wepName}] hit ${u.name} -${dmg}`, col || "#d9ff3b"); }
  }

  function detonateNade(u, cx, cy, nade, broadcast) {
    u.canMoveOrNade = false; u.nadeUses--; beep(85, 0.28, "sawtooth");
    let totalDealt = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (!inB(nx, ny)) continue;
      if (grid[ny][nx] === 2 || grid[ny][nx] === 3) {
        const barrel = grid[ny][nx] === 3; grid[ny][nx] = 0;
        if (barrel) detonateBarrel(nx, ny);
      }
      if (nade.color === "yellow") hazard[ny][nx] = 1;
      if (nade.color === "black") hazard[ny][nx] = 2;
      const t = unitAt(nx, ny);
      if (t) {
        if (nade.color === "green" && t.side === u.side) { t.acBuff = Math.max(t.acBuff, 4); addFloat(nx, ny, "+4 AC", "#52ff96"); }
        else if (t.side !== u.side) { damageUnit(t, nade.dmg, u.name, nade.name, nade.hex); totalDealt += nade.dmg; if (nade.color === "black") t.poison = 3; }
      }
    }
    if (nade.color === "red" && totalDealt > 0) { const h = Math.ceil(totalDealt * 0.5); u.hp = Math.min(u.maxHp, u.hp + h); addFloat(u.x, u.y, `+${h} BLOOD`, "#d82d22"); }
    if (nade.color === "blue") { u.aimBuff += 3; addFloat(u.x, u.y, "PSI +15%", "#21cbc2"); }
    addFloat(cx, cy, nade.name.toUpperCase(), nade.hex);
    if (tutStep === 2) setTutStep(3);
    if (broadcast) sendNet({ t: "nade", id: u.id, cx, cy });
    checkWin(); refreshUI();
  }

  function detonateBarrel(cx, cy) {
    addFloat(cx, cy, "BARREL BOOM!", "#d9ff3b"); beep(75, 0.3, "sawtooth");
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (!inB(nx, ny)) continue;
      hazard[ny][nx] = 1;
      const t = unitAt(nx, ny);
      if (t) damageUnit(t, 16, "Fuel Barrel", "Blast", "#ff7744");
    }
  }

  function doMove(u, tx, ty, broadcast) {
    u.x = tx; u.y = ty; u.canMoveOrNade = false; u.movedThisTurn = true; beep(320, 0.05, "triangle");
    if (grid[ty][tx] === 4) damageUnit(u, 4, "Sludge Pit", "Hazard", "#52ff96");
    if (grid[ty][tx] === 6) {
      grid[ty][tx] = 0; u.ammo = u.maxAmmo; u.nadeUses++; u.itemUses++;
      pushFeed(`${u.name} looted cache (+Ammo/+Nade/+Item)!`, "#d9ff3b"); beep(620, 0.12, "sine");
    }
    if (tutStep === 0) setTutStep(1);
    if (broadcast) sendNet({ t: "move", id: u.id, x: tx, y: ty });
    checkWin(); refreshUI();
  }

  function doAttack(u, tx, ty, broadcast, forcedRoll) {
    if (!u.canAttack) return;
    const tgt = unitAt(tx, ty), d = Math.abs(tx - u.x) + Math.abs(ty - u.y);
    if (d <= 1 && tgt && tgt.side !== u.side) {
      u.canAttack = false;
      damageUnit(tgt, u.melee.damage, u.name, u.melee.display_name, u.col);
      if (tutStep === 1) setTutStep(2);
      if (broadcast) sendNet({ t: "atk", id: u.id, tx, ty, roll: 20 });
      checkWin(); refreshUI(); return;
    }
    if (d > u.weapon.range || !hasLoS(u.x, u.y, tx, ty)) return;
    u.canAttack = false;
    if (u.ammo > 0) u.ammo--;
    beep(480, 0.06, "sawtooth");
    if (!tgt) {
      if (grid[ty][tx] === 2 || grid[ty][tx] === 3) {
        const wasB = grid[ty][tx] === 3; grid[ty][tx] = 0; addFloat(tx, ty, "SMASH!", "#c5b66e");
        if (wasB) detonateBarrel(tx, ty);
      }
    } else if (tgt.side !== u.side) {
      const mod = u.skill + u.aimBuff + (elev[u.y][u.x] > elev[ty][tx] ? 2 : 0) - (u.movedThisTurn ? 3 : 0);
      const dc = tgt.ac + tgt.acBuff + coverBonus(tx, ty, u.x, u.y);
      const r = typeof forcedRoll === "number" ? forcedRoll : d20();
      if (r + mod >= dc) damageUnit(tgt, u.weapon.damage, u.name, u.weapon.display_name, u.col);
      else { pushFeed(`${u.name} [${u.weapon.display_name}] missed ${tgt.name} (sparks cover)`, "#888"); addFloat(tx, ty, "MISS", "#f2ede2"); }
      if (u.ammo === 0) { u.ammo = u.maxAmmo; pushFeed(`${u.name} swapped fresh mag.`, "#21cbc2"); }
    }
    if (tutStep === 1) setTutStep(2);
    if (broadcast) sendNet({ t: "atk", id: u.id, tx, ty, roll: forcedRoll || 15 });
    checkWin(); refreshUI();
  }

  function doItemOrRevive(u, tx, ty, broadcast) {
    if (!u.canItem || u.itemUses <= 0) return;
    const adj = unitAt(tx, ty);
    beep(540, 0.14, "sine");
    if (adj && adj.side === u.side && adj.downed > 0 && Math.abs(tx - u.x) + Math.abs(ty - u.y) <= 1) {
      u.canItem = false; u.itemUses--; adj.downed = 0; adj.hp = u.item.role === "heal" ? 8 : 1;
      pushFeed(`${u.name} REVIVED ${adj.name} (${adj.hp} HP)!`, "#52ff96"); addFloat(adj.x, adj.y, `REVIVED +${adj.hp}`, "#52ff96");
    } else {
      u.canItem = false; u.itemUses--;
      if (u.item.role === "heal") { u.hp = Math.min(u.maxHp, u.hp + 10); u.poison = 0; pushFeed(`${u.name} used ${u.item.display_name} (+10 HP).`, "#52ff96"); addFloat(u.x, u.y, "+10 HP", "#52ff96"); }
      else { u.aimBuff += 3; u.moveRange += 2; pushFeed(`${u.name} popped ${u.item.display_name} (+15% Aim, +2 Move)!`, "#21cbc2"); addFloat(u.x, u.y, "VICE SURGE!", "#21cbc2"); }
    }
    if (tutStep === 3) setTutStep(-1);
    if (broadcast) sendNet({ t: "itm", id: u.id, tx, ty });
    refreshUI();
  }

  function endTurn(broadcast) {
    if (gameOver) return;
    activeSide = (activeSide + 1) % nFactions;
    if (activeSide === 0) turn++;
    units.filter((u) => u.side === activeSide).forEach((u) => {
      if (u.downed > 0) { if (--u.downed === 0) pushFeed(`${u.name} bled out!`, "#d82d22"); return; }
      if (u.hp <= 0) return;
      if (u.poison > 0) { u.poison--; damageUnit(u, 3, "Sump Tar", "Poison", "#8c44cc"); }
      if (hazard[u.y][u.x] === 1) damageUnit(u, 4, "Fire", "Burn", "#d9ff3b");
      u.canMoveOrNade = true; u.canAttack = true; u.canItem = true; u.movedThisTurn = false;
      u.moveRange = 5; u.acBuff = Math.max(0, u.acBuff - 2);
    });
    const first = units.find((u) => u.side === activeSide && u.hp > 0);
    selId = first ? first.id : null;
    if (broadcast) sendNet({ t: "end" });
    checkWin(); refreshUI();
    if (!gameOver && (mode === "solo" || mode === "tut") && activeSide > 0) setTimeout(runAiTurn, 280);
  }

  function runAiTurn() {
    const aiUnits = units.filter((u) => u.side === activeSide && u.hp > 0);
    let idx = 0;
    function step() {
      if (gameOver) return;
      if (idx >= aiUnits.length) { endTurn(false); return; }
      const u = aiUnits[idx++];
      const downedAlly = units.find((a) => a.side === u.side && a.downed > 0);
      const foes = units.filter((f) => f.side !== u.side && f.hp > 0);
      if (!foes.length) { endTurn(false); return; }
      foes.sort((a, b) => (Math.abs(a.x - u.x) + Math.abs(a.y - u.y)) - (Math.abs(b.x - u.x) + Math.abs(b.y - u.y)));
      const tgt = foes[0];
      if (u.hp <= 10 && u.canItem && u.itemUses > 0 && u.item.role === "heal") doItemOrRevive(u, u.x, u.y, false);
      if (downedAlly && u.canMoveOrNade) {
        const dist = calcReach(u);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ax = downedAlly.x + dx, ay = downedAlly.y + dy;
          if (inB(ax, ay) && dist[ay][ax] <= u.moveRange) { doMove(u, ax, ay, false); doItemOrRevive(u, downedAlly.x, downedAlly.y, false); break; }
        }
      }
      if (u.canMoveOrNade && u.nadeUses > 0 && Math.abs(tgt.x - u.x) + Math.abs(tgt.y - u.y) <= 7 && Math.random() < 0.45) {
        detonateNade(u, tgt.x, tgt.y, u.nade, false);
      } else if (u.canMoveOrNade) {
        const dist = calcReach(u); let bx = u.x, by = u.y, best = 999;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (dist[y][x] <= u.moveRange) {
          const sc = Math.abs(Math.abs(x - tgt.x) + Math.abs(y - tgt.y) - 4) - coverBonus(x, y, tgt.x, tgt.y);
          if (sc < best) { best = sc; bx = x; by = y; }
        }
        if (bx !== u.x || by !== u.y) doMove(u, bx, by, false);
      }
      if (u.canAttack && Math.abs(tgt.x - u.x) + Math.abs(tgt.y - u.y) <= u.weapon.range && hasLoS(u.x, u.y, tgt.x, tgt.y)) {
        doAttack(u, tgt.x, tgt.y, false);
      }
      setTimeout(step, 260);
    }
    step();
  }

  function checkWin() {
    const aliveSides = new Set(units.filter((u) => u.hp > 0).map((u) => u.side));
    if (aliveSides.size <= 1) {
      gameOver = true;
      const w = units.find((u) => u.side === Array.from(aliveSides)[0]);
      pushFeed(w ? `${w.facName.toUpperCase()} HOLDS THE CONE!` : "MUTUAL ANNIHILATION!", "#d9ff3b");
    }
  }

  function setTutStep(step) {
    tutStep = step;
    const sel = units.find((u) => u.id === selId && u.hp > 0);
    const uname = sel ? sel.name : "your unit";
    const msgs = [
      `TUTORIAL 1/4: Click any TEAL tile to move ${uname} (moving keeps full range, just -15% aim!).`,
      `TUTORIAL 2/4: Click a RED enemy to shoot (or stand next to one for 100% Melee)!`,
      `TUTORIAL 3/4: Click [2] Color Grenade, then click near an enemy to drop your 3x3 blast!`,
      `TUTORIAL 4/4: Click [3] Use Item to heal/buff (or revive a DOWNED ally), then press SPACE to End Turn!`
    ];
    document.getElementById("btn-skip-tut").style.display = step >= 0 ? "inline-block" : "none";
    document.getElementById("bot-msg").textContent = step >= 0 ? msgs[step] : "Hover tiles to inspect cover, elevation, and VATS hit %.";
  }

  function refreshUI() {
    const sel = units.find((u) => u.id === selId && u.hp > 0);
    document.getElementById("turn-banner").textContent = `TURN ${turn} // FACTION ${activeSide + 1}${mode === "net" ? ` (YOU P${mySlot + 1})` : ""}`;
    document.getElementById("pip-mov").className = `pip${sel && sel.canMoveOrNade ? " on" : ""}`;
    document.getElementById("pip-atk").className = `pip${sel && sel.canAttack ? " on" : ""}`;
    document.getElementById("pip-itm").className = `pip${sel && sel.canItem ? " on" : ""}`;
    const nBtn = document.getElementById("btn-nade");
    if (sel) { nBtn.textContent = `[2] ${sel.nade.name} (${sel.nadeUses})`; nBtn.style.background = sel.nade.hex; nBtn.style.color = sel.nade.color === "red" || sel.nade.color === "black" ? "#fff" : "#080807"; }
    document.getElementById("inv-strip").innerHTML = sel
      ? `<b>${sel.name}</b> (${sel.hp}/${sel.maxHp} HP)<br>Gun: ${sel.weapon.display_name} (${sel.ammo}/${sel.maxAmmo})<br>Melee: ${sel.melee.display_name}<br>Item: ${sel.item.display_name} (${sel.itemUses}) &mdash; ${sel.item.desc || "Buff/Heal"}`
      : "Select a unit.";

    document.getElementById("roster").innerHTML = units.filter((u) => u.hp > 0 || u.downed > 0).map((u) => {
      const ic = u.sprite ? `<img src="${u.sprite}" alt="" />` : `<div style="width:32px;height:32px;background:${u.col};"></div>`;
      const st = u.downed > 0 ? `DOWNED (${u.downed}t)` : `HP ${u.hp}/${u.maxHp} &middot; ${u.weapon.display_name}`;
      return `<div class="unit-row${u.id === selId ? " sel" : ""}${u.downed > 0 ? " down" : ""}" data-uid="${u.id}">${ic}<div><div style="color:${u.col}">${u.name}</div><div style="font-size:10px;color:#ccc;">${st}</div></div></div>`;
    }).join("");
    document.querySelectorAll("[data-uid]").forEach((r) => r.onclick = () => {
      const u = units.find((x) => x.id === r.dataset.uid);
      if (u && u.hp > 0 && u.side === activeSide) { selId = u.id; refreshUI(); }
    });
    if (tutStep >= 0) setTutStep(tutStep);
  }

  function sendNet(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
  function sendSyncState() {
    sendNet({ t: "sync", mapIdx, nFactions, turn, activeSide, selId, gameOver, units,
      grid: grid.map((r) => Array.from(r)), elev: elev.map((r) => Array.from(r)),
      hazard: hazard.map((r) => Array.from(r)), coverHp: coverHp.map((r) => Array.from(r)) });
  }

  function ensureWs(cb) {
    const url = document.getElementById("ws-url").value.trim();
    if (ws && ws.readyState === 1) { cb(); return; }
    if (ws) ws.close();
    ws = new WebSocket(url);
    ws.onopen = () => { document.getElementById("net-stat").textContent = "CONNECTED TO PI RELAY"; cb(); };
    ws.onerror = () => { document.getElementById("net-stat").textContent = "Relay offline (check ws://IP:8916)"; };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === "rooms") {
        const list = document.getElementById("srv-list");
        list.innerHTML = m.rooms.length ? m.rooms.map((r) => `<div class="srv-row"><span>${r.has_pw ? "🔒" : "🌐"} <b>${r.name}</b> [${r.code}] (${r.players}/${r.max_players})</span><button class="act" data-jcode="${r.code}" data-pw="${r.has_pw ? 1 : 0}" type="button">Join</button></div>`).join("") : "<div style='color:#888;'>No open public rooms yet. Host one!</div>";
        list.querySelectorAll("[data-jcode]").forEach((b) => b.onclick = () => {
          const pw = b.dataset.pw === "1" ? (prompt("Room Password:") || "") : "";
          ensureWs(() => ws.send(JSON.stringify({ t: "join", code: b.dataset.jcode, password: pw })));
        });
      }
      if (m.t === "room") {
        mySlot = m.slot; nFactions = m.max_players; mode = "net";
        document.getElementById("net-stat").textContent = `IN ROOM ${m.code} (YOU P${mySlot + 1})`;
        document.getElementById("menu-ov").style.display = "none";
        if (mySlot === 0) startMatch("net");
      }
      if (m.t === "peer_join") { pushFeed(`${m.peer} joined! Syncing...`, "#d9ff3b"); if (mySlot === 0) sendSyncState(); }
      if (m.t === "sync") {
        mapIdx = m.mapIdx; nFactions = m.nFactions; grid = m.grid.map((r) => Uint8Array.from(r));
        elev = m.elev.map((r) => Uint8Array.from(r)); hazard = m.hazard.map((r) => Uint8Array.from(r));
        coverHp = m.coverHp.map((r) => Int16Array.from(r)); units = m.units;
        units.forEach((u) => getSprite(u.sprite));
        turn = m.turn; activeSide = m.activeSide; selId = m.selId; gameOver = m.gameOver;
        document.getElementById("menu-ov").style.display = "none";
        pushFeed("Synced arena & squads from Host!", "#21cbc2"); refreshUI();
      }
      if (m.t === "move") { const u = units.find((x) => x.id === m.id); if (u) doMove(u, m.x, m.y, false); }
      if (m.t === "atk") { const u = units.find((x) => x.id === m.id); if (u) doAttack(u, m.tx, m.ty, false, m.roll); }
      if (m.t === "nade") { const u = units.find((x) => x.id === m.id); if (u) detonateNade(u, m.cx, m.cy, u.nade, false); }
      if (m.t === "itm") { const u = units.find((x) => x.id === m.id); if (u) doItemOrRevive(u, m.tx, m.ty, false); }
      if (m.t === "end") endTurn(false);
      if (m.t === "err") document.getElementById("net-stat").textContent = m.msg;
    };
  }

  function startMatch(newMode) {
    mode = newMode; mapIdx = Number(document.getElementById("sel-map").value);
    nFactions = mode === "tut" ? 2 : Number(document.getElementById("sel-nf").value);
    gameOver = false; turn = 1; activeSide = 0; floats = [];
    buildMap(mapIdx);
    const chosenId = document.getElementById("sel-fac").value;
    const ordered = [FACTIONS.find((f) => f.id === chosenId)].concat(FACTIONS.filter((f) => f.id !== chosenId)).slice(0, nFactions);
    units = ordered.flatMap((f, idx) => spawnSquad(idx, f));
    selId = units[0].id;
    document.getElementById("kill-feed").innerHTML = "";
    document.getElementById("menu-ov").style.display = "none";
    setTutStep(mode === "tut" ? 0 : -1);
    pushFeed(`${ordered.map((f) => f.name).join(" vs ")} — DEPLOYED!`, "#21cbc2");
    refreshUI();
    if (mode === "net" && mySlot === 0) sendSyncState();
  }

  function draw() {
    ctx.fillStyle = "#0a0c0c"; ctx.fillRect(0, 0, cv.width, cv.height);
    if (!grid.length) { requestAnimationFrame(draw); return; }
    const sel = units.find((u) => u.id === selId && u.hp > 0);
    const canAct = sel && sel.side === activeSide && !gameOver && (mode !== "net" || activeSide === mySlot);
    const reach = (canAct && sel.canMoveOrNade && actionMode === "primary") ? calcReach(sel) : null;

    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = x * SZ, py = y * SZ, g = grid[y][x], ev = elev[y][x], hz = hazard[y][x];
      ctx.fillStyle = ev > 0 ? "#2c312c" : "#181c18";
      ctx.fillRect(px, py, SZ - 1, SZ - 1);
      if (hz === 1) { ctx.fillStyle = "rgba(217,255,59,0.28)"; ctx.fillRect(px, py, SZ, SZ); }
      if (hz === 2) { ctx.fillStyle = "rgba(140,68,204,0.34)"; ctx.fillRect(px, py, SZ, SZ); }
      if (g === 1) { ctx.fillStyle = "#0b0b0a"; ctx.fillRect(px, py, SZ, SZ); ctx.strokeStyle = "#4b5458"; ctx.strokeRect(px + 2, py + 2, SZ - 4, SZ - 4); }
      if (g === 2) { ctx.fillStyle = "#7a5b32"; ctx.fillRect(px + 6, py + 6, SZ - 12, SZ - 12); ctx.fillStyle = "#c5b66e"; ctx.fillText("COV", px + 11, py + 28); }
      if (g === 3) { ctx.fillStyle = "#b8281c"; ctx.fillRect(px + 10, py + 8, SZ - 20, SZ - 16); ctx.fillStyle = "#d9ff3b"; ctx.fillText("BOOM", px + 9, py + 28); }
      if (g === 4) { ctx.fillStyle = "#194d23"; ctx.fillRect(px + 2, py + 2, SZ - 4, SZ - 4); ctx.fillStyle = "#52ff96"; ctx.fillText("ACID", px + 9, py + 28); }
      if (g === 5) { ctx.fillStyle = "#5a6658"; ctx.fillRect(px + 4, py + 4, SZ - 8, SZ - 8); ctx.fillStyle = "#c5b66e"; ctx.fillText("RAMP", px + 8, py + 28); }
      if (g === 6) { ctx.fillStyle = "#c5b66e"; ctx.fillRect(px + 10, py + 10, SZ - 20, SZ - 20); ctx.fillStyle = "#080807"; ctx.fillText("LOOT", px + 10, py + 28); }
      if (reach && reach[y][x] <= sel.moveRange && !(x === sel.x && y === sel.y)) {
        ctx.fillStyle = "rgba(33,203,194,0.22)"; ctx.fillRect(px + 2, py + 2, SZ - 4, SZ - 4);
      }
      if (x === hover.x && y === hover.y) { ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, SZ - 4, SZ - 4); ctx.lineWidth = 1; }
    }

    units.forEach((u) => {
      if (u.hp <= 0 && u.downed <= 0) return;
      const px = u.x * SZ, py = u.y * SZ, img = getSprite(u.sprite);
      ctx.fillStyle = u.downed > 0 ? "#3a0a0a" : "#080807"; ctx.fillRect(px + 4, py + 6, SZ - 8, SZ - 10);
      if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, px + 6, py + 8, SZ - 12, SZ - 14);
      else { ctx.fillStyle = u.col; ctx.fillRect(px + 8, py + 10, SZ - 16, SZ - 18); }
      ctx.strokeStyle = u.id === selId ? "#d9ff3b" : u.col; ctx.lineWidth = u.id === selId ? 3 : 2;
      ctx.strokeRect(px + 4, py + 6, SZ - 8, SZ - 10); ctx.lineWidth = 1;
      if (u.downed > 0) { ctx.fillStyle = "#d82d22"; ctx.fillText("DOWN", px + 8, py + 28); }
      else {
        ctx.fillStyle = "#080807"; ctx.fillRect(px + 6, py + 1, SZ - 12, 4);
        ctx.fillStyle = u.hp > 10 ? "#52ff96" : "#d82d22"; ctx.fillRect(px + 6, py + 1, Math.max(2, ((SZ - 12) * u.hp) / u.maxHp), 4);
        [u.canMoveOrNade, u.canAttack, u.canItem].forEach((ok, idx) => {
          ctx.fillStyle = ok ? "#d9ff3b" : "#333"; ctx.fillRect(px + 6 + idx * 7, py + SZ - 6, 5, 4);
        });
      }
    });

    if (canAct) {
      const tgt = unitAt(hover.x, hover.y);
      if (actionMode === "nade") {
        ctx.strokeStyle = sel.nade.hex; ctx.lineWidth = 2; ctx.strokeRect((hover.x - 1) * SZ, (hover.y - 1) * SZ, SZ * 3, SZ * 3); ctx.lineWidth = 1;
      } else if (tgt && tgt.side !== activeSide && tgt.hp > 0 && hasLoS(sel.x, sel.y, tgt.x, tgt.y)) {
        const dc = tgt.ac + tgt.acBuff + coverBonus(tgt.x, tgt.y, sel.x, sel.y);
        const mod = sel.skill + sel.aimBuff + (elev[sel.y][sel.x] > elev[tgt.y][tgt.x] ? 2 : 0) - (sel.movedThisTurn ? 3 : 0);
        const d = Math.abs(tgt.x - sel.x) + Math.abs(tgt.y - sel.y);
        const pct = d <= 1 ? 100 : Math.max(10, Math.min(95, Math.round(((21 - (dc - mod)) / 20) * 100)));
        ctx.strokeStyle = "#d82d22"; ctx.beginPath(); ctx.moveTo(sel.x * SZ + 24, sel.y * SZ + 24); ctx.lineTo(tgt.x * SZ + 24, tgt.y * SZ + 24); ctx.stroke();
        ctx.fillStyle = "#080807"; ctx.fillRect(tgt.x * SZ, tgt.y * SZ - 18, 62, 15);
        ctx.fillStyle = "#d9ff3b"; ctx.fillText(d <= 1 ? "MELEE 100%" : `VATS ${pct}%`, tgt.x * SZ + 4, tgt.y * SZ - 7);
      }
    }

    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.y -= 0.4; f.life--;
      ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y);
      if (f.life <= 0) floats.splice(i, 1);
    }
    requestAnimationFrame(draw);
  }

  function clickTile(gx, gy) {
    if (gameOver || ((mode === "solo" || mode === "tut") && activeSide > 0) || (mode === "net" && activeSide !== mySlot)) return;
    const u = unitAt(gx, gy), sel = units.find((x) => x.id === selId && x.hp > 0);
    if (u && u.side === activeSide && u.hp > 0 && actionMode === "primary") { selId = u.id; refreshUI(); return; }
    if (!sel || sel.side !== activeSide) return;
    if (actionMode === "item") { doItemOrRevive(sel, gx, gy, mode === "net"); actionMode = "primary"; return; }
    if (actionMode === "nade") {
      if (sel.canMoveOrNade && sel.nadeUses > 0 && Math.abs(gx - sel.x) + Math.abs(gy - sel.y) <= 8) detonateNade(sel, gx, gy, sel.nade, mode === "net");
      actionMode = "primary"; return;
    }
    if (u && u.side === activeSide && u.downed > 0 && Math.abs(gx - sel.x) + Math.abs(gy - sel.y) <= 1) { doItemOrRevive(sel, gx, gy, mode === "net"); return; }
    if ((u && u.side !== activeSide) || grid[gy][gx] === 2 || grid[gy][gx] === 3) { doAttack(sel, gx, gy, mode === "net"); return; }
    if (sel.canMoveOrNade) { const dist = calcReach(sel); if (dist[gy][gx] <= sel.moveRange) doMove(sel, gx, gy, mode === "net"); }
  }

  document.getElementById("sel-fac").innerHTML = FACTIONS.map((f) => `<option value="${f.id}">${f.name}</option>`).join("");
  cv.addEventListener("mousemove", (e) => {
    const r = cv.getBoundingClientRect();
    hover.x = Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - r.left) / r.width) * COLS)));
    hover.y = Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - r.top) / r.height) * ROWS)));
    if (tutStep < 0 && grid.length) {
      const names = ["Floor", "Wall", "Crate Cover", "Explosive Barrel", "Acid Sludge", "Ramp", "Loot Cache"];
      document.getElementById("bot-msg").textContent = `Tile (${hover.x},${hover.y}): ${names[grid[hover.y][hover.x]] || "Floor"} | Elev ${elev[hover.y][hover.x]}`;
    }
  });
  cv.addEventListener("click", () => clickTile(hover.x, hover.y));
  document.getElementById("btn-menu").onclick = () => { setTutStep(-1); document.getElementById("menu-ov").style.display = "flex"; };
  document.getElementById("btn-skip-tut").onclick = () => { mode = "solo"; setTutStep(-1); };
  document.getElementById("m-solo").onclick = () => startMatch("solo");
  document.getElementById("m-hotseat").onclick = () => startMatch("hotseat");
  document.getElementById("m-tut").onclick = () => startMatch("tut");
  document.getElementById("btn-refresh").onclick = () => ensureWs(() => ws.send(JSON.stringify({ t: "list" })));
  document.getElementById("btn-host").onclick = () => ensureWs(() => ws.send(JSON.stringify({
    t: "host", name: document.getElementById("host-name").value, password: document.getElementById("host-pw").value,
    max_players: document.getElementById("host-max").value, public: document.getElementById("host-pub").checked, map_idx: document.getElementById("sel-map").value
  })));
  document.getElementById("btn-join").onclick = () => ensureWs(() => ws.send(JSON.stringify({
    t: "join", code: document.getElementById("join-code").value, password: document.getElementById("join-pw").value
  })));
  document.getElementById("btn-end").onclick = () => { if (mode !== "net" || activeSide === mySlot) endTurn(mode === "net"); };
  document.getElementById("btn-tab").onclick = () => {
    const mine = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (!mine.length) return;
    selId = mine[(mine.findIndex((u) => u.id === selId) + 1) % mine.length].id; refreshUI();
  };
  document.querySelectorAll("[data-act]").forEach((b) => b.onclick = () => {
    actionMode = b.dataset.act;
    document.querySelectorAll("[data-act]").forEach((x) => x.classList.toggle("on", x === b));
  });
  window.addEventListener("keydown", (e) => {
    if (document.getElementById("menu-ov").style.display !== "none") return;
    if (e.key === " ") { e.preventDefault(); document.getElementById("btn-end").click(); }
    if (e.key === "Tab") { e.preventDefault(); document.getElementById("btn-tab").click(); }
    if (["1", "2", "3"].includes(e.key)) document.querySelectorAll("[data-act]")[Number(e.key) - 1]?.click();
  });

  buildMap(0);
  draw();
  Promise.allSettled([
    fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : FALLBACK_ITEMS)),
    fetch("/games/radiopunk-tactics/data/roster_db.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})),
  ]).then(([ir, rr]) => {
    if (ir.status === "fulfilled" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value;
    if (rr.status === "fulfilled" && rr.value) ROSTER = rr.value;
  });
})();