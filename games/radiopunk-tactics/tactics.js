// games/radiopunk-tactics/tactics.js — TBAE Grid Skirmish + Full State Sync over Anon WebSocket Rooms
(function () {
  const COLS = 16, ROWS = 12, SZ = 48;
  const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
  const FALLBACK_ITEMS = [
    { id: "eel_54_dmr", display_name: "Eel-54 DMR", role: "sniper", range: 9, damage: 15, ap_cost: 2, splash: 0, knockback: 0, icon: "" },
    { id: "radiosmg", display_name: "RadioSMG", role: "gun", range: 6, damage: 11, ap_cost: 2, splash: 0, knockback: 0, icon: "" },
    { id: "pump_shotgun", display_name: "Pump Shotgun", role: "gun", range: 5, damage: 13, ap_cost: 2, splash: 0, knockback: 1, icon: "" },
    { id: "fire_grenade", display_name: "Fire Grenade", role: "splash", range: 6, damage: 16, ap_cost: 2, splash: 1, knockback: 1, icon: "" },
    { id: "black_serum", display_name: "Black Serum", role: "syringe", range: 1, damage: 0, ap_cost: 1, splash: 0, knockback: 0, vice_spike: 2, vice_crash: 1, icon: "" },
    { id: "mint_luft_cigs", display_name: "Mint Lufts", role: "vice", range: 0, damage: 0, ap_cost: 1, splash: 0, knockback: 0, vice_spike: 2, vice_crash: 1, icon: "" },
    { id: "cabbage", display_name: "Courtyard Cabbage", role: "heal", range: 1, damage: 0, ap_cost: 1, splash: 0, knockback: 0, icon: "" },
  ];

  let ITEMS = FALLBACK_ITEMS;
  let grid = [], elev = [], coverHp = [], units = [], turn = 1, activeSide = 0, selId = null, actionMode = "primary";
  let hover = { x: 4, y: 4 }, mode = "solo", mapIdx = 0, floats = [], gameOver = false;
  let ws = null, mySlot = 0;

  function d20() { return 1 + ((Math.random() * 20) | 0); }
  function log(msg, col) {
    const el = document.getElementById("log");
    el.insertAdjacentHTML("afterbegin", `<div style="color:${col || "#d4cebe"}">&gt; ${msg}</div>`);
  }
  function addFloat(gx, gy, txt, col) { floats.push({ x: gx * SZ + 24, y: gy * SZ + 14, txt, col, life: 44 }); }

  function pickByRole(roles) {
    const pool = ITEMS.filter((it) => roles.includes(it.role));
    return pool.length ? pool[(Math.random() * pool.length) | 0] : ITEMS[0];
  }

  function buildMap(idx) {
    grid = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    elev = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    coverHp = Array.from({ length: ROWS }, () => new Int16Array(COLS));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (idx === 0) {
        if (x >= 6 && x <= 9 && y >= 4 && y <= 7) grid[y][x] = 4;
        if ((x === 3 || x === 12) && (y === 2 || y === 9)) { grid[y][x] = 1; elev[y][x] = 1; }
        if ((x === 5 || x === 10) && (y === 3 || y === 8)) { grid[y][x] = 3; coverHp[y][x] = 10; }
        if ((x === 4 || x === 11) && (y === 5 || y === 6)) { grid[y][x] = 2; coverHp[y][x] = 20; }
        if (x <= 1 || x >= 14) elev[y][x] = 1;
        if ((x === 2 || x === 13) && (y === 2 || y === 9)) grid[y][x] = 5;
      } else if (idx === 1) {
        if (y >= 4 && y <= 7 && x >= 3 && x <= 12) elev[y][x] = 1;
        if ((x === 3 || x === 12) && (y === 5 || y === 6)) grid[y][x] = 5;
        if (y === 2 || y === 9) if (x % 3 === 0) { grid[y][x] = 2; coverHp[y][x] = 20; }
        if (x === 7 && (y === 5 || y === 6)) { grid[y][x] = 3; coverHp[y][x] = 10; }
      } else {
        if ((x === 4 || x === 11) && y >= 2 && y <= 9 && y !== 5 && y !== 6) { grid[y][x] = 2; coverHp[y][x] = 24; }
        if ((x === 7 || x === 8) && (y === 3 || y === 8)) { grid[y][x] = 1; }
        if (x === 6 && y === 5) { grid[y][x] = 3; coverHp[y][x] = 10; }
      }
    }
    for (let k = 0; k < 4; k++) {
      const rx = 4 + ((Math.random() * 8) | 0), ry = 1 + ((Math.random() * 10) | 0);
      if (grid[ry][rx] === 0) grid[ry][rx] = 6;
    }
  }

  function makeSquad(side) {
    const defs = side === 0
      ? [["FIRSTMAN", "Snipe", "#21cbc2", ["sniper"]], ["SCAV", "Heavy", "#d9ff3b", ["gun"]], ["SCAV", "Medic", "#52ff96", ["melee", "gun"]]]
      : [["VASTER", "Troop", "#d82d22", ["gun"]], ["PHARMA", "Chem", "#ff7744", ["sniper", "gun"]], ["VASTER", "Hound", "#ff2e93", ["melee"]]];
    return defs.map((d, i) => ({
      id: `${side}-${i}`, side, name: `${d[0]}-${i + 1}`, role: d[1], col: d[2],
      x: side === 0 ? 1 : COLS - 2, y: 2 + i * 3,
      hp: 26, maxHp: 26, ac: 11 + (i === 1 ? 2 : 0), skill: 3, ap: 4, maxAp: 4,
      weapon: pickByRole(d[3]), splash: pickByRole(["splash"]), vice: pickByRole(["syringe", "vice"]), heal: pickByRole(["heal"]),
      surge: 0, crash: 0, splashUses: 2, viceUses: 2, healUses: 2,
    }));
  }

  function unitAt(x, y) { return units.find((u) => u.hp > 0 && u.x === x && u.y === y); }
  function inB(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }
  function hasLoS(x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    let cx = x0, cy = y0;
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
      if (!inB(nx, ny)) continue;
      if ((grid[ny][nx] === 1 || grid[ny][nx] === 2) && (Math.sign(sx - tx) === dx || Math.sign(sy - ty) === dy)) cov = Math.max(cov, 2);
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
        const step = Math.abs(elev[ny][nx] - elev[cy][cx]) > 0 && grid[cy][cx] !== 5 && grid[ny][nx] !== 5 ? 2 : 1;
        const nc = c + step;
        if (nc <= u.ap && nc < dist[ny][nx]) { dist[ny][nx] = nc; q.push([nx, ny, nc]); }
      }
    }
    return dist;
  }

  function explode(cx, cy, dmg, rad) {
    addFloat(cx, cy, "BOOM!", "#d9ff3b");
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (!inB(nx, ny)) continue;
      if (grid[ny][nx] === 2 || grid[ny][nx] === 3) {
        coverHp[ny][nx] = 0;
        const wasBarrel = grid[ny][nx] === 3;
        grid[ny][nx] = 0;
        if (wasBarrel) explode(nx, ny, 18, 1);
      }
      const u = unitAt(nx, ny);
      if (u) { u.hp = Math.max(0, u.hp - dmg); addFloat(nx, ny, `-${dmg}`, "#d82d22"); }
    }
  }

  function doMove(u, tx, ty, cost, broadcast) {
    u.x = tx; u.y = ty; u.ap -= cost;
    if (grid[ty][tx] === 4) { u.hp = Math.max(0, u.hp - 4); addFloat(tx, ty, "-4 SLUDGE", "#52ff96"); }
    if (grid[ty][tx] === 6) {
      grid[ty][tx] = 0;
      const loot = pickByRole(["sniper", "gun", "splash", "syringe"]);
      if (loot.role === "splash") u.splashUses++;
      else if (loot.role === "syringe" || loot.role === "vice") u.viceUses++;
      else u.weapon = loot;
      log(`${u.name} looted ${loot.display_name}!`, "#d9ff3b");
      addFloat(tx, ty, `+${loot.display_name}`, "#d9ff3b");
    }
    if (broadcast) sendNet({ t: "move", id: u.id, x: tx, y: ty, cost, weapon: u.weapon });
    checkWin(); renderRoster();
  }

  function doAttack(u, tx, ty, actType, broadcast, forcedRoll) {
    let rollUsed = forcedRoll;
    if (actType === "vice") {
      if (u.ap < 1 || u.viceUses <= 0) return;
      u.ap -= 1; u.viceUses--; u.surge = 2; u.ap += 2;
      log(`${u.name} pops ${u.vice.display_name}: +2 AP surge (crash next turn)!`, "#21cbc2");
      addFloat(u.x, u.y, "+2 AP SURGE", "#21cbc2");
    } else if (actType === "heal") {
      if (u.ap < 1 || u.healUses <= 0) return;
      u.ap -= 1; u.healUses--; u.crash = 0; u.hp = Math.min(u.maxHp, u.hp + 10);
      log(`${u.name} eats ${u.heal.display_name}: +10 HP & crash purged.`, "#52ff96");
      addFloat(u.x, u.y, "+10 HP", "#52ff96");
    } else if (actType === "splash") {
      const it = u.splash;
      if (u.ap < 2 || u.splashUses <= 0 || Math.abs(tx - u.x) + Math.abs(ty - u.y) > it.range) return;
      u.ap -= 2; u.splashUses--;
      explode(tx, ty, it.damage, 1);
      log(`${u.name} lobs ${it.display_name} at (${tx},${ty})!`, "#ff7744");
    } else {
      const it = u.weapon, d = Math.abs(tx - u.x) + Math.abs(ty - u.y);
      if (u.ap < it.ap_cost || d > it.range || !hasLoS(u.x, u.y, tx, ty)) return;
      u.ap -= it.ap_cost;
      const targetU = unitAt(tx, ty);
      if (!targetU) {
        if (grid[ty][tx] === 2 || grid[ty][tx] === 3) {
          coverHp[ty][tx] -= it.damage;
          addFloat(tx, ty, `-${it.damage}`, "#c5b66e");
          if (coverHp[ty][tx] <= 0) { const barrel = grid[ty][tx] === 3; grid[ty][tx] = 0; if (barrel) explode(tx, ty, 18, 1); }
        }
      } else {
        const mod = u.skill + (elev[u.y][u.x] > elev[ty][tx] ? 2 : 0) - (u.crash > 0 ? 3 : 0);
        const dc = targetU.ac + coverBonus(tx, ty, u.x, u.y);
        rollUsed = typeof forcedRoll === "number" ? forcedRoll : d20();
        const tot = rollUsed + mod;
        if (tot >= dc) {
          targetU.hp = Math.max(0, targetU.hp - it.damage);
          log(`${u.name} [${rollUsed}${mod >= 0 ? "+" : ""}${mod}=${tot} vs AC${dc}] HITS ${targetU.name} -${it.damage}!`, "#d9ff3b");
          addFloat(tx, ty, `-${it.damage}!`, "#d82d22");
          if (it.knockback > 0 && targetU.hp > 0) {
            const kx = targetU.x + Math.sign(tx - u.x), ky = targetU.y + Math.sign(ty - u.y);
            if (inB(kx, ky) && grid[ky][kx] === 0 && !unitAt(kx, ky)) { targetU.x = kx; targetU.y = ky; }
          }
        } else {
          log(`${u.name} [${rollUsed}${mod >= 0 ? "+" : ""}${mod}=${tot} vs AC${dc}] misses ${targetU.name}.`, "#888");
          addFloat(tx, ty, "MISS", "#f2ede2");
        }
      }
    }
    if (broadcast) sendNet({ t: "act", id: u.id, tx, ty, actType, roll: rollUsed });
    checkWin(); renderRoster();
  }

  function updateBanner() {
    const tag = mode === "net" ? ` (YOU P${mySlot + 1})` : "";
    document.getElementById("turn-banner").textContent = `TURN ${turn} // ${activeSide === 0 ? "P1 SCAVS" : (mode === "solo" ? "AI VASTER" : "P2 VASTER")}${tag}`;
  }

  function endTurn(broadcast) {
    if (gameOver) return;
    activeSide = 1 - activeSide;
    if (activeSide === 0) turn++;
    units.filter((u) => u.side === activeSide && u.hp > 0).forEach((u) => {
      if (u.surge > 0) { u.surge--; if (u.surge === 0) { u.crash = 1; log(`${u.name} hits VICE CRASH (-1 AP, -3 Hit)!`, "#ff2e93"); } }
      else if (u.crash > 0) u.crash--;
      u.ap = Math.max(1, u.maxAp - (u.crash > 0 ? 1 : 0));
    });
    const first = units.find((u) => u.side === activeSide && u.hp > 0);
    selId = first ? first.id : null;
    updateBanner();
    if (broadcast) sendNet({ t: "end" });
    renderRoster();
    if (mode === "solo" && activeSide === 1) setTimeout(runAiTurn, 280);
  }

  function runAiTurn() {
    const aiUnits = units.filter((u) => u.side === 1 && u.hp > 0);
    let idx = 0;
    function stepNext() {
      if (gameOver || activeSide !== 1) return;
      if (idx >= aiUnits.length) { endTurn(false); return; }
      const u = aiUnits[idx++];
      const foes = units.filter((f) => f.side === 0 && f.hp > 0);
      if (!foes.length) { endTurn(false); return; }
      foes.sort((a, b) => (Math.abs(a.x - u.x) + Math.abs(a.y - u.y)) - (Math.abs(b.x - u.x) + Math.abs(b.y - u.y)));
      const tgt = foes[0], dist = calcReach(u);
      let bx = u.x, by = u.y, bestScore = 999;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (dist[y][x] <= u.ap) {
          const sc = Math.abs(x - tgt.x) + Math.abs(y - tgt.y) - (coverBonus(x, y, tgt.x, tgt.y) * 0.5);
          if (sc < bestScore) { bestScore = sc; bx = x; by = y; }
        }
      }
      if (bx !== u.x || by !== u.y) doMove(u, bx, by, dist[by][bx], false);
      if (u.ap >= u.weapon.ap_cost && Math.abs(tgt.x - u.x) + Math.abs(tgt.y - u.y) <= u.weapon.range && hasLoS(u.x, u.y, tgt.x, tgt.y)) {
        doAttack(u, tgt.x, tgt.y, "primary", false);
      }
      setTimeout(stepNext, 260);
    }
    stepNext();
  }

  function checkWin() {
    const p1 = units.some((u) => u.side === 0 && u.hp > 0), p2 = units.some((u) => u.side === 1 && u.hp > 0);
    if (!p1 || !p2) {
      gameOver = true;
      const msg = p1 ? "P1 SCAVS HOLD THE STRATA!" : "VASTER SECURES THE CONE!";
      log(msg, "#d9ff3b");
      document.getElementById("turn-banner").textContent = msg;
    }
  }

  function renderRoster() {
    document.getElementById("roster").innerHTML = units.filter((u) => u.hp > 0).map((u) => {
      const ic = u.weapon.icon ? `<img src="${u.weapon.icon}" alt="" />` : `<div style="width:28px;height:28px;background:${u.col};border:1px solid #000;"></div>`;
      return `<div class="unit-row${u.id === selId ? " sel" : ""}" data-uid="${u.id}">${ic}<div style="flex:1;"><div>${u.name} (${u.role})</div><div style="color:#aaa;">HP ${u.hp}/${u.maxHp} &middot; AP ${u.ap} &middot; ${u.weapon.display_name}</div></div></div>`;
    }).join("");
    document.querySelectorAll("[data-uid]").forEach((r) => r.onclick = () => {
      const u = units.find((x) => x.id === r.dataset.uid);
      if (u && u.side === activeSide) selId = u.id;
      renderRoster();
    });
  }

  function sendNet(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
  function sendSyncState() {
    sendNet({
      t: "sync", mapIdx, turn, activeSide, selId, gameOver, units,
      grid: grid.map((r) => Array.from(r)),
      elev: elev.map((r) => Array.from(r)),
      coverHp: coverHp.map((r) => Array.from(r)),
    });
  }

  function connectWs(kind, code) {
    const url = document.getElementById("ws-url").value.trim();
    if (ws) ws.close();
    ws = new WebSocket(url);
    ws.onopen = () => { ws.send(JSON.stringify({ t: kind, code })); document.getElementById("net-stat").textContent = "LINKED"; };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === "room") {
        mySlot = m.slot;
        document.getElementById("net-stat").textContent = `ROOM ${m.code} (P${mySlot + 1})`;
        log(`Joined room ${m.code} as P${mySlot + 1}`, "#21cbc2");
        updateBanner();
      }
      if (m.t === "peer_join") { log(`${m.peer} entered the cone! Syncing map...`, "#d9ff3b"); if (mySlot === 0) sendSyncState(); }
      if (m.t === "sync") {
        mapIdx = m.mapIdx; document.getElementById("sel-map").value = String(mapIdx);
        grid = m.grid.map((r) => Uint8Array.from(r));
        elev = m.elev.map((r) => Uint8Array.from(r));
        coverHp = m.coverHp.map((r) => Int16Array.from(r));
        units = m.units; turn = m.turn; activeSide = m.activeSide; selId = m.selId; gameOver = m.gameOver;
        log("Synced arena & squads from Host!", "#21cbc2");
        updateBanner(); renderRoster();
      }
      if (m.t === "move") { const u = units.find((x) => x.id === m.id); if (u) { if (m.weapon) u.weapon = m.weapon; doMove(u, m.x, m.y, m.cost, false); } }
      if (m.t === "act") { const u = units.find((x) => x.id === m.id); if (u) doAttack(u, m.tx, m.ty, m.actType, false, m.roll); }
      if (m.t === "end") endTurn(false);
      if (m.t === "err") log(m.msg, "#d82d22");
    };
  }

  function startMatch() {
    mapIdx = Number(document.getElementById("sel-map").value);
    mode = document.getElementById("sel-mode").value;
    gameOver = false; turn = 1; activeSide = 0; floats = [];
    buildMap(mapIdx);
    units = makeSquad(0).concat(makeSquad(1));
    selId = units[0].id;
    document.getElementById("log").innerHTML = "";
    log("Match deployed. Select a unit, click teal tiles to move, or aim at foes!", "#21cbc2");
    updateBanner(); renderRoster();
    if (mode === "net" && mySlot === 0) sendSyncState();
  }

  function draw() {
    ctx.fillStyle = "#0a0c0c"; ctx.fillRect(0, 0, cv.width, cv.height);
    const sel = units.find((u) => u.id === selId && u.hp > 0);
    const canAct = sel && sel.side === activeSide && !gameOver && (mode !== "net" || activeSide === mySlot);
    const reach = canAct ? calcReach(sel) : null;

    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = x * SZ, py = y * SZ, g = grid[y][x], ev = elev[y][x];
      ctx.fillStyle = ev > 0 ? "#2b302b" : "#181c18";
      ctx.fillRect(px, py, SZ - 1, SZ - 1);
      if (g === 1) { ctx.fillStyle = "#0b0b0a"; ctx.fillRect(px, py, SZ, SZ); ctx.strokeStyle = "#4b5458"; ctx.strokeRect(px + 2, py + 2, SZ - 4, SZ - 4); }
      if (g === 2) { ctx.fillStyle = "#7a5b32"; ctx.fillRect(px + 6, py + 6, SZ - 12, SZ - 12); }
      if (g === 3) { ctx.fillStyle = "#b8281c"; ctx.fillRect(px + 10, py + 8, SZ - 20, SZ - 16); ctx.fillStyle = "#d9ff3b"; ctx.fillRect(px + 14, py + 20, SZ - 28, 6); }
      if (g === 4) { ctx.fillStyle = "#194d23"; ctx.fillRect(px + 2, py + 2, SZ - 4, SZ - 4); }
      if (g === 5) { ctx.fillStyle = "#5a6658"; ctx.fillRect(px + 4, py + 4, SZ - 8, SZ - 8); ctx.fillStyle = "#c5b66e"; ctx.fillText("RAMP", px + 8, py + 28); }
      if (g === 6) { ctx.fillStyle = "#c5b66e"; ctx.fillRect(px + 12, py + 12, SZ - 24, SZ - 24); }
      if (reach && reach[y][x] <= sel.ap && !(x === sel.x && y === sel.y)) {
        ctx.fillStyle = "rgba(33,203,194,0.22)"; ctx.fillRect(px + 2, py + 2, SZ - 4, SZ - 4);
      }
      if (x === hover.x && y === hover.y) { ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, SZ - 4, SZ - 4); ctx.lineWidth = 1; }
    }

    units.forEach((u) => {
      if (u.hp <= 0) return;
      const cx = u.x * SZ + SZ / 2, cy = u.y * SZ + SZ / 2;
      ctx.fillStyle = "#080807"; ctx.fillRect(cx - 15, cy - 15, 30, 30);
      ctx.fillStyle = u.col; ctx.fillRect(cx - 12, cy - 12, 24, 24);
      if (u.id === selId) { ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 3; ctx.strokeRect(cx - 16, cy - 16, 32, 32); ctx.lineWidth = 1; }
      ctx.fillStyle = "#080807"; ctx.fillRect(cx - 14, cy - 22, 28, 5);
      ctx.fillStyle = u.hp > 10 ? "#52ff96" : "#d82d22"; ctx.fillRect(cx - 14, cy - 22, Math.max(2, (28 * u.hp) / u.maxHp), 5);
    });

    if (canAct) {
      const tgt = unitAt(hover.x, hover.y);
      if (actionMode === "splash") {
        ctx.strokeStyle = "#ff7744"; ctx.strokeRect((hover.x - 1) * SZ, (hover.y - 1) * SZ, SZ * 3, SZ * 3);
      } else if (tgt && tgt.side !== activeSide && hasLoS(sel.x, sel.y, tgt.x, tgt.y)) {
        const dc = tgt.ac + coverBonus(tgt.x, tgt.y, sel.x, sel.y);
        const mod = sel.skill + (elev[sel.y][sel.x] > elev[tgt.y][tgt.x] ? 2 : 0) - (sel.crash > 0 ? 3 : 0);
        const pct = Math.max(5, Math.min(95, Math.round(((21 - (dc - mod)) / 20) * 100)));
        ctx.strokeStyle = "#d82d22"; ctx.beginPath(); ctx.moveTo(sel.x * SZ + 24, sel.y * SZ + 24); ctx.lineTo(tgt.x * SZ + 24, tgt.y * SZ + 24); ctx.stroke();
        ctx.fillStyle = "#080807"; ctx.fillRect(tgt.x * SZ, tgt.y * SZ - 18, 48, 14);
        ctx.fillStyle = "#d9ff3b"; ctx.fillText(`${pct}%`, tgt.x * SZ + 8, tgt.y * SZ - 7);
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
    if (gameOver || (mode === "solo" && activeSide === 1) || (mode === "net" && activeSide !== mySlot)) return;
    const u = unitAt(gx, gy), sel = units.find((x) => x.id === selId && x.hp > 0);
    if (u && u.side === activeSide && actionMode === "primary") { selId = u.id; renderRoster(); return; }
    if (!sel || sel.side !== activeSide) return;
    if (actionMode === "vice" || actionMode === "heal") { doAttack(sel, gx, gy, actionMode, mode === "net"); actionMode = "primary"; return; }
    if (actionMode === "splash") { doAttack(sel, gx, gy, "splash", mode === "net"); actionMode = "primary"; return; }
    if ((u && u.side !== activeSide) || grid[gy][gx] === 2 || grid[gy][gx] === 3) { doAttack(sel, gx, gy, "primary", mode === "net"); return; }
    const dist = calcReach(sel);
    if (dist[gy][gx] <= sel.ap) doMove(sel, gx, gy, dist[gy][gx], mode === "net");
  }

  cv.addEventListener("mousemove", (e) => {
    const r = cv.getBoundingClientRect();
    hover.x = Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - r.left) / r.width) * COLS)));
    hover.y = Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - r.top) / r.height) * ROWS)));
  });
  cv.addEventListener("click", () => clickTile(hover.x, hover.y));
  document.getElementById("btn-new").onclick = startMatch;
  document.getElementById("btn-end").onclick = () => { if (mode !== "net" || activeSide === mySlot) endTurn(mode === "net"); };
  document.getElementById("btn-tab").onclick = () => {
    const mine = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (!mine.length) return;
    const i = mine.findIndex((u) => u.id === selId);
    selId = mine[(i + 1) % mine.length].id; renderRoster();
  };
  document.querySelectorAll("[data-act]").forEach((b) => b.onclick = () => {
    actionMode = b.dataset.act;
    document.querySelectorAll("[data-act]").forEach((x) => x.classList.toggle("on", x === b));
    const sel = units.find((x) => x.id === selId && x.hp > 0);
    if (sel && (actionMode === "vice" || actionMode === "heal") && (mode !== "net" || activeSide === mySlot)) {
      doAttack(sel, sel.x, sel.y, actionMode, mode === "net"); actionMode = "primary";
    }
  });
  document.getElementById("sel-mode").onchange = (e) => {
    document.getElementById("lobby-ui").style.display = e.target.value === "net" ? "inline-flex" : "none";
    startMatch();
  };
  document.getElementById("btn-host").onclick = () => connectWs("host", "");
  document.getElementById("btn-join").onclick = () => connectWs("join", document.getElementById("room-code").value);
  window.addEventListener("keydown", (e) => {
    if (e.key === " ") { e.preventDefault(); document.getElementById("btn-end").click(); }
    if (e.key === "Tab") { e.preventDefault(); document.getElementById("btn-tab").click(); }
    if (["1", "2", "3", "4"].includes(e.key)) document.querySelectorAll("[data-act]")[Number(e.key) - 1]?.click();
  });

  fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : FALLBACK_ITEMS))
    .then((d) => { if (Array.isArray(d) && d.length) ITEMS = d; })
    .catch(() => {})
    .finally(() => { startMatch(); draw(); });
})();