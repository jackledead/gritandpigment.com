/**
 * MEAT PIXELS - core/physics.js  [v24: THE MEAT GROWS AND EATS]
 * The entire simulation update loop: weather, heat, pressure,
 * phase changes, unit AI, falling physics, chemistry.
 * Depends on: data/constants.js, core/engine.js
 *
 * v24 CHANGES:
 *  - Colony bombs now arc toward the nearest threat within 30px (not random)
 *  - Trooper converts nearby meat→colony when standing on solid and no enemies
 *  - Colony grows using meat (eats meat to expand); contact with seed→plant slowly
 *  - Colony+plant produces bonus troopers faster
 *  - Neural: fractal Game-of-Life-style pattern + sparks in empty space under conditions
 *  - Crystal+Neural: crystal amplifies neural signals, grows toward neural
 *  - Metal+Neural: metal conducts neural pulses, neural can crystallize metal under load
 *  - Automaton: nerfed (halved move chance, shorter aggro range), produced by Neural+Crystal+Spark
 *  - Bone+Neural+Spark automaton recipe removed (now Neural-only)
 */

function updatePhysics() {
  if (engine.COLS === 0) return;

  // --- WEATHER ---
  engine.weatherTick++;
  engine.windPhase += 0.02;
  let wt = WEATHER_TYPES[engine.weatherIdx];
  engine.globalWind = Math.sin(engine.windPhase) * (wt.id === 'acid' ? 2.0 : 0.4);

  if (wt.elem !== null && engine.weatherTick % 2 === 0) {
    let drops = Math.floor(engine.COLS * 0.02);
    for (let d = 0; d < drops; d++) {
      let rx = Math.floor(Math.random() * engine.COLS);
      if (engine.get(rx, 0) === EMPTY) engine.set(rx, 0, wt.elem);
    }
  }

  // --- AVERAGE TEMP (every 10 frames) ---
  engine.frame++;
  if (engine.frame % 10 === 0) {
    let tTemp = 0, cCount = 0;
    for (let i = 0; i < engine.grid.length; i++) {
      if (engine.grid[i] !== EMPTY) { tTemp += engine.temp[i]; cCount++; }
    }
    engine.averageTemp = cCount > 0 ? tTemp / cCount : AMBIENT_TEMP;
    document.getElementById('tempInfo').textContent = Math.round(engine.averageTemp) + '°C';
  }

  // --- MAIN CELL LOOP (bottom to top, shuffled columns) ---
  for (let y = engine.ROWS - 1; y >= 0; y--) {
    let rowX = engine.rowX;
    for (let i = engine.COLS - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      let t = rowX[i]; rowX[i] = rowX[j]; rowX[j] = t;
    }

    for (let i_x = 0; i_x < rowX.length; i_x++) {
      let x = rowX[i_x];
      let chunkX = Math.floor(x / CHUNK_SIZE), chunkY = Math.floor(y / CHUNK_SIZE);
      if (engine.chunkWake[chunkY * engine.chunkCols + chunkX] === 0) continue;

      let i = y * engine.COLS + x;
      let type = engine.grid[i];

      // --- EMPTY CELL COOL-DOWN ---
      if (type === EMPTY) {
        if (engine.temp[i] !== AMBIENT_TEMP) engine.temp[i] += (AMBIENT_TEMP - engine.temp[i]) * 0.05;
        if (engine.pressure[i] > 0) engine.pressure[i] = Math.max(0, engine.pressure[i] - 1);
        continue;
      }

      // --- HEAT DISSIPATION ---
      let dissip = 0.005;
      let dVent = Math.sqrt((x / engine.COLS - engine.heatVentCenter.x) ** 2 + (y / engine.ROWS - engine.heatVentCenter.y) ** 2);
      dissip += Math.max(0, 0.5 - dVent) * 0.1;
      if (y < engine.ROWS * 0.1 && x > engine.COLS * 0.3 && x < engine.COLS * 0.7) dissip += 0.05;
      if (engine.temp[i] !== AMBIENT_TEMP) engine.temp[i] += (AMBIENT_TEMP - engine.temp[i]) * dissip;
      if (engine.pressure[i] > 0) engine.pressure[i] = Math.max(0, engine.pressure[i] - 1);

      let moved = false;

      // --- PRESSURE SHOCKWAVES ---
      if (hasTag(type, TAGS.GAS) && countNeighborType(x, y, EMPTY, 1) === 0)
        engine.pressure[i] = Math.min(engine.pressure[i] + 0.5, 500);
      if (engine.pressure[i] > 1) {
        for (let tries = 0; tries < 2; tries++) {
          let pDir = PDIFFS[Math.floor(Math.random() * PDIFFS.length)];
          let px = x + pDir[0], py = y + pDir[1];
          if (engine.inBounds(px, py)) {
            let pi = py * engine.COLS + px;
            let pDiff = (engine.pressure[i] - engine.pressure[pi]) * 0.5;
            if (pDiff > 2) {
              engine.pressure[i] -= pDiff; engine.pressure[pi] += pDiff; engine.wakeChunk(px, py);
              let pType = engine.grid[pi];
              if (pType !== EMPTY && pDiff > HARDNESS[pType]) {
                if (hasTag(pType, TAGS.ORGANIC))  engine.set(px, py, BLOOD);
                else if (hasTag(pType, TAGS.BRITTLE)) engine.set(px, py, SAND);
                else if (pType !== METAL && pType !== BOUNDARY) engine.set(px, py, EMPTY);
                engine.pressure[pi] -= HARDNESS[pType] * 0.5;
              }
            }
          }
        }
      }

      // --- HEAT DIFFUSION ---
      let rNeigh = RDIRS[Math.floor(Math.random() * 4)];
      let nx = x + rNeigh[0], ny = y + rNeigh[1];
      if (engine.inBounds(nx, ny)) {
        let ni = ny * engine.COLS + nx;
        let diff = (engine.temp[i] - engine.temp[ni]) * 0.15;
        engine.temp[i] -= diff; engine.temp[ni] += diff;
        if (Math.abs(diff) > 1) engine.wakeChunk(nx, ny);
      }

      // --- PHASE CHANGES ---
      let cTemp = engine.temp[i], pChange = false;
      if (cTemp > 2500) {
        if (type === CORRUPT || type === MYCELIUM || type === XENO || type === DARK_PLASMA) {
          if (type !== DARK_PLASMA) engine.set(x, y, DARK_PLASMA);
        } else if (type !== BOUNDARY && type !== PLASMA) engine.set(x, y, PLASMA);
        pChange = true;
      } else if (cTemp > 1200 && hasTag(type, TAGS.MELTABLE)) {
        if (type !== LAVA) engine.set(x, y, LAVA); pChange = true;
      } else if (cTemp > 450 && hasTag(type, TAGS.ORGANIC) && !hasTag(type, TAGS.UNIT)) {
        if (type !== FIRE) engine.set(x, y, FIRE); pChange = true;
      } else if (cTemp > 250 && type === WATER) {
        if (type !== STEAM) engine.set(x, y, STEAM); pChange = true;
      } else if (type === STEAM && cTemp < 90) {
        if (cTemp < 10 || Math.random() < 0.01) { engine.set(x, y, WATER); pChange = true; }
      } else if (cTemp < -100 && type === STEAM) {
        if (type !== ICE) engine.set(x, y, ICE); pChange = true;
      } else if (cTemp < 0 && (type === WATER || type === BLOOD)) {
        if (type !== ICE) engine.set(x, y, ICE); pChange = true;
      } else if (cTemp < -20) {
        if      (type === ZOMBIE) { engine.set(x, y, FROZEN_ZOMBIE); pChange = true; }
        else if (type === PLANT)  { engine.set(x, y, FROZEN_PLANT);  pChange = true; }
        else if (type === MEAT)   { engine.set(x, y, FROST_BURN);    pChange = true; }
      } else if (cTemp > 5) {
        if      (type === ICE)           { engine.set(x, y, WATER);  pChange = true; }
        else if (type === FROZEN_ZOMBIE) { engine.set(x, y, ZOMBIE); pChange = true; }
        else if (type === FROZEN_PLANT)  { engine.set(x, y, PLANT);  pChange = true; }
        else if (type === FROST_BURN)    { engine.set(x, y, MEAT);   pChange = true; }
      }

      if (engine.pressure[i] > 200 && !pChange) {
        if      (type === CARBON)             { engine.set(x, y, CRYSTAL); pChange = true; }
        else if (hasTag(type, TAGS.PLANT))    { engine.set(x, y, SLUDGE);  pChange = true; }
      }
      if (pChange) continue;

      // --- CONWAY PLANTS ---
      if (type === PLANT) {
        let nbP = countNeighborType(x, y, PLANT, 1);
        if ((nbP > 4 || nbP < 2) && Math.random() < 0.005) { engine.set(x, y, SEED); continue; }
        if (nbP >= 2 && nbP <= 4 && Math.random() < 0.01) {
          let sDir = PDIFFS[Math.floor(Math.random() * PDIFFS.length)];
          if (engine.get(x + sDir[0], y + sDir[1]) === EMPTY) engine.set(x + sDir[0], y + sDir[1], PLANT);
        }
        if (nbP <= 2 && engine.get(x, y + 1) === EMPTY && Math.random() < 0.001) engine.set(x, y + 1, SEED);
      }

      // --- PLASMA DECAY ---
      if (type === PLASMA || type === DARK_PLASMA) {
        engine.velY[i] -= 0.5;
        if (engine.data[i] === 0) engine.data[i] = 40 + Math.random() * 20;
        engine.data[i]--;
        if (engine.data[i] <= 1) { engine.set(x, y, EMPTY); continue; }
        for (let d of RDIRS) {
          let px = x + d[0], py = y + d[1], rT = engine.get(px, py);
          if (rT !== BOUNDARY && rT !== EMPTY) {
            engine.temp[py * engine.COLS + px] += 200; engine.wakeChunk(px, py);
            if (type === DARK_PLASMA && hasTag(rT, TAGS.ORGANIC) && Math.random() < 0.2) engine.set(px, py, CORRUPT);
          }
        }
      }

      // --- BOMB / GAS DETONATION / GLACITE ---
      if (type === BOMB && engine.data[i] === 0 && (cTemp > 150 || engine.get(nx, ny) === FIRE)) {
        engine.explode(x, y, 7, 150, 1000); engine.set(x, y, FIRE); continue;
      }
      if (hasTag(type, TAGS.EXPLOSIVE) && hasTag(type, TAGS.GAS) && (cTemp > 200 || engine.get(nx, ny) === FIRE)) {
        engine.explode(x, y, 4, 60, 1000); engine.set(x, y, FIRE); continue;
      }
      if (type === GLACITE && cTemp > 100) { engine.set(x, y, PLANT); continue; }

      // --- UNIT AI ---
      if (hasTag(type, TAGS.UNIT)) {
        if (type !== XENO) {
          let below = engine.get(x, y + 1);
          if (hasTag(below, TAGS.LIQUID) || hasTag(below, TAGS.GAS)) {
            engine.swap(x, y, x, y + 1); moved = true;
          } else {
            let uDir = engine.data[i] % 2 === 1 ? 1 : -1;
            if (type === TROOPER) {
              let enF = false;
              for (let sc = 1; sc < 20; sc++) {
                let st = engine.get(x + uDir * sc, y);
                if (hasTag(st, TAGS.HOSTILE)) {
                  if (hasTag(engine.get(x + uDir, y), TAGS.PASSABLE)) {
                    engine.set(x + uDir, y, BULLET);
                    let bI = y * engine.COLS + (x + uDir);
                    engine.velX[bI] = uDir * 25; engine.velY[bI] = (Math.random() - 0.5) * 2;
                  }
                  enF = true; break;
                }
                if (!hasTag(st, TAGS.PASSABLE) && st !== COLONY) break;
              }
              if (!enF) {
                // Trooper+meat on solid ground → become colony
                let onSolid = !hasTag(engine.get(x, y + 1), TAGS.PASSABLE);
                if (countNeighborType(x, y, MEAT, 2) > 0 && onSolid && Math.random() < 0.01) {
                  engine.set(x, y, COLONY); moved = true;
                } else {
                  if (Math.random() < 0.01 && engine.get(x + uDir, y - 1) === EMPTY) engine.set(x + uDir, y - 1, CARBON);
                  let nH = engine.get(x + uDir, y), nV = engine.get(x + uDir, y - 1);
                  if (hasTag(nH, TAGS.PASSABLE) || nH === COLONY)      engine.swap(x, y, x + uDir, y);
                  else if (hasTag(nV, TAGS.PASSABLE) || nV === COLONY)  engine.swap(x, y, x + uDir, y - 1);
                  else engine.data[i] = uDir === 1 ? 2 : 1;
                }
              }
            } else if (type === ZOMBIE) {
              let nH = engine.get(x + uDir, y);
              if (hasTag(nH, TAGS.PASSABLE) || nH === SLUDGE) engine.swap(x, y, x + uDir, y);
              else engine.data[i] = uDir === 1 ? 2 : 1;
            } else if (type === AUTOMATON) {
              // NERFED: automaton is slower and shorter-ranged
              let isA = engine.data[i] > 50;
              if (isA) {
                engine.data[i]--;
                // Reduced spark production (was 0.2 → 0.05)
                if (engine.get(x, y - 1) === EMPTY && Math.random() < 0.05) engine.set(x, y - 1, SPARK);
                if (engine.data[i] <= 50) engine.data[i] = (engine.data[i] % 50 === 0) ? 2 : engine.data[i] % 50;
              }
              // Move only 50% of the time (was always)
              if (Math.random() < 0.5) {
                if      (hasTag(engine.get(x + uDir, y),     TAGS.PASSABLE)) engine.swap(x, y, x + uDir, y);
                else if (hasTag(engine.get(x + uDir, y - 1), TAGS.PASSABLE) && Math.random() < 0.3) engine.swap(x, y, x + uDir, y - 1);
                else engine.data[i] = (uDir === 1 ? 2 : 1) + (engine.data[i] > 50 ? 50 : 0);
              }
            }
            moved = true;
          }
        }
        if (moved) continue;
      }

      // --- XENO AI ---
      if (type === XENO) {
        let down = engine.get(x, y + 1);
        let onGround = !hasTag(down, TAGS.PASSABLE) && down !== XENO && down !== MYCELIUM;
        if (!onGround && down !== XENO && down !== MYCELIUM && down !== BOUNDARY) {
          if (hasTag(down, TAGS.PASSABLE)) { engine.swap(x, y, x, y + 1); moved = true; }
          else {
            let xd = Math.random() < 0.5 ? 1 : -1, dDiag = engine.get(x + xd, y + 1);
            if (hasTag(dDiag, TAGS.PASSABLE) && dDiag !== XENO && dDiag !== MYCELIUM) {
              engine.swap(x, y, x + xd, y + 1); moved = true;
            }
          }
        }
        if (moved) continue;

        let tX = -1, tY = -1;
        for (let sy = -8; sy <= 8; sy++) {
          for (let sx = -8; sx <= 8; sx++) {
            if (sx === 0 && sy === 0) continue;
            let cx = x + sx, cy = y + sy, cT = engine.get(cx, cy);
            if (hasTag(cT, TAGS.FACTION_MILITARY) || hasTag(cT, TAGS.FACTION_MACHINE)) { tX = cx; tY = cy; break; }
          }
          if (tX !== -1) break;
        }

        let pMoves = [];
        for (let md of PDIFFS) {
          let nxM = x + md[0], nyM = y + md[1];
          if (!engine.inBounds(nxM, nyM)) continue;
          let ntM = engine.get(nxM, nyM);
          if (hasTag(ntM, TAGS.PASSABLE) || hasTag(ntM, TAGS.FOOD_SOURCE) ||
              hasTag(ntM, TAGS.FACTION_MILITARY) || hasTag(ntM, TAGS.FACTION_MACHINE) ||
              ntM === MYCELIUM || !hasTag(ntM, TAGS.SOLID)) {
            pMoves.push({ x: nxM, y: nyM, type: ntM });
          }
        }

        let fMove = null;
        if (pMoves.length > 0) {
          let aMove = pMoves.find(m => hasTag(m.type, TAGS.FACTION_MILITARY) || hasTag(m.type, TAGS.FACTION_MACHINE));
          if (aMove) fMove = aMove;
          else if (tX !== -1) {
            let bD = Infinity;
            for (let m of pMoves) {
              let dSq = (m.x - tX) ** 2 + (m.y - tY) ** 2;
              if (dSq < bD) { bD = dSq; fMove = m; }
            }
          } else {
            let fdMove = pMoves.find(m => hasTag(m.type, TAGS.FOOD_SOURCE));
            if (fdMove) fMove = fdMove;
            else {
              let bM = null, mMD = -1;
              for (let m of pMoves) {
                let mND = Infinity;
                for (let ny = -3; ny <= 3; ny++) for (let nx = -3; nx <= 3; nx++) {
                  if (engine.get(m.x + nx, m.y + ny) === XENO) { let dSq = nx * nx + ny * ny; if (dSq < mND) mND = dSq; }
                }
                if (mND > mMD) { mMD = mND; bM = m; }
              }
              fMove = bM || pMoves[Math.floor(Math.random() * pMoves.length)];
            }
          }
        }
        if (fMove) {
          if (hasTag(fMove.type, TAGS.FACTION_MILITARY) || hasTag(fMove.type, TAGS.FACTION_MACHINE)) {
            engine.set(fMove.x, fMove.y, MYCELIUM); moved = true;
          } else if (hasTag(fMove.type, TAGS.PASSABLE)) {
            engine.swap(x, y, fMove.x, fMove.y); moved = true;
          }
        }
        if (moved) continue;
      }

      // --- FALLING / SLIDING PHYSICS ---
      if (hasTag(type, TAGS.POWDER)) {
        let fd = Math.random() < 0.5 ? 1 : -1, dn = engine.get(x, y + 1);
        if (hasTag(dn, TAGS.LIQUID) || hasTag(dn, TAGS.GAS)) { engine.swap(x, y, x, y + 1); moved = true; }
        else {
          let ddn = engine.get(x + fd, y + 1);
          if (hasTag(ddn, TAGS.LIQUID) || hasTag(ddn, TAGS.GAS)) { engine.swap(x, y, x + fd, y + 1); moved = true; }
          else {
            let odn = engine.get(x - fd, y + 1);
            if (hasTag(odn, TAGS.LIQUID) || hasTag(odn, TAGS.GAS)) { engine.swap(x, y, x - fd, y + 1); moved = true; }
          }
        }
      } else if (hasTag(type, TAGS.LIQUID)) {
        let fd = Math.random() < 0.5 ? 1 : -1, dn = engine.get(x, y + 1);
        if (hasTag(dn, TAGS.GAS)) { engine.swap(x, y, x, y + 1); moved = true; }
        else {
          let ddn = engine.get(x + fd, y + 1);
          if (hasTag(ddn, TAGS.GAS)) { engine.swap(x, y, x + fd, y + 1); moved = true; }
          else {
            let odn = engine.get(x - fd, y + 1);
            if (hasTag(odn, TAGS.GAS)) { engine.swap(x, y, x - fd, y + 1); moved = true; }
            else {
              let sn = engine.get(x + fd, y);
              if (hasTag(sn, TAGS.GAS)) { engine.swap(x, y, x + fd, y); moved = true; }
            }
          }
        }
      } else if (type === ICE) {
        let dn = engine.get(x, y + 1);
        if (dn !== BOUNDARY && DENSITY[type] > DENSITY[dn]) { engine.swap(x, y, x, y + 1); moved = true; }
      } else if (!hasTag(type, TAGS.SOLID)) {
        if (hasTag(type, TAGS.GAS)) {
          engine.velY[i] -= 0.12;
          engine.velX[i] += engine.globalWind * Math.random() * 0.5;
        }
        let stps = Math.ceil(Math.max(Math.abs(engine.velX[i]), Math.abs(engine.velY[i])));
        if (stps > 0) {
          let sdx = engine.velX[i] / stps, sdy = engine.velY[i] / stps, cx = x, cy = y;
          for (let s = 0; s < stps; s++) {
            let nX = Math.round(cx + sdx), nY = Math.round(cy + sdy);
            if (nX === Math.round(cx) && nY === Math.round(cy)) { cx += sdx; cy += sdy; continue; }
            let nT = engine.get(nX, nY);

            if (type === BULLET && !hasTag(nT, TAGS.PASSABLE)) {
              if      (hasTag(nT, TAGS.ORGANIC))   { engine.set(nX, nY, BLOOD); engine.explode(nX, nY, 1, 20, 0); }
              else if (hasTag(nT, TAGS.BRITTLE))    engine.set(nX, nY, SAND);
              else if (nT === CRYSTAL)              engine.set(nX, nY, SPARK);
              else if (hasTag(nT, TAGS.EXPLOSIVE))  engine.set(nX, nY, FIRE);
              else if (!hasTag(nT, TAGS.SOLID) && nT !== BOUNDARY) engine.set(nX, nY, EMPTY);
              engine.set(Math.round(cx), Math.round(cy), EMPTY); moved = true; break;
            }

            if ((hasTag(type, TAGS.GAS) && hasTag(nT, TAGS.PASSABLE)) ||
                (nT !== EMPTY && (hasTag(nT, TAGS.GAS) || hasTag(nT, TAGS.LIQUID)) &&
                 (DENSITY[type] <= DENSITY[nT] || (type === ICE && nT === WATER)))) {
              engine.swap(Math.round(cx), Math.round(cy), nX, nY);
              cx += sdx; cy += sdy; moved = true;
            } else { engine.velX[i] *= 0.1; engine.velY[i] *= 0.1; break; }
          }
        }
        engine.velX[i] *= 0.9;
      }

      if (moved) continue;

      // --- CHEMISTRY & INTERACTIONS ---
      for (let d of RDIRS) {
        let cnx = x + d[0], cny = y + d[1], crT = engine.get(cnx, cny), acted = false;
        if (crT === BOUNDARY) continue;

        if      (type === DARK_PLASMA && crT === CRYSTAL)                       { engine.set(x, y, NEURAL); engine.set(cnx, cny, SPARK); acted = true; }
        else if (type === DARK_PLASMA && (crT === TROOPER || crT === AUTOMATON)) { engine.set(cnx, cny, CORRUPT); engine.set(x, y, EMPTY); acted = true; }
        else if (type === ICE && crT === CARBON)                                 { engine.set(x, y, GAS); engine.set(cnx, cny, EMPTY); acted = true; }
        else if (type === GLACITE && crT === MEAT)                               { engine.set(cnx, cny, FROST_BURN); acted = true; }
        else if (type === BOMB) {
          if (engine.data[i] > 0) {
            engine.data[i]--;
            if (engine.data[i] <= 1) { engine.explode(x, y, 7, 150, 800); engine.set(x, y, FIRE); acted = true; }
          }
        }
        else if (type === FIRE) {
          if (engine.data[i] <= 1) {
            let r = Math.random();
            engine.set(x, y, r < 0.1 ? STEAM : (r < 0.15 ? CARBON : EMPTY));
            acted = true;
          }
          else if (hasTag(crT, TAGS.FLAMMABLE) && Math.random() < 0.04) engine.set(cnx, cny, FIRE);
          else if (crT === SLUDGE)                      { engine.set(cnx, cny, ACID); engine.set(x, y, GAS); acted = true; }
          else if (hasTag(crT, TAGS.BRITTLE) && Math.random() < 0.02) { engine.set(cnx, cny, LAVA); acted = true; }
          else if (hasTag(crT, TAGS.ORGANIC) && Math.random() < 0.01) {
            engine.explode(cnx, cny, 1, 10, 50); engine.set(cnx, cny, CARBON);
            if (engine.get(x, y - 1) === EMPTY) engine.set(x, y - 1, STEAM);
          }
        }
        else if (type === SPARK) {
          if (engine.data[i] <= 1) { engine.set(x, y, EMPTY); acted = true; }
          else if (hasTag(crT, TAGS.CONDUCTIVE)) {
            let ci = cny * engine.COLS + cnx;
            if (engine.data[ci] === 0) engine.data[ci] = 20;
          }
          else if (crT === EMPTY && Math.random() < 0.3) { engine.set(x, y, EMPTY); acted = true; }
          else if (crT === CRYSTAL && Math.random() < 0.5) { engine.data[i] = 0; engine.pressure[i] += 10; engine.temp[i] += 100; acted = true; }
        }
        else if (type === ACID) {
          if      (crT === BONE || hasTag(crT, TAGS.BRITTLE))                              { engine.set(x, y, WATER); engine.set(cnx, cny, WATER); acted = true; }
          else if (hasTag(crT, TAGS.CONDUCTIVE))                                           { engine.set(cnx, cny, SLUDGE); engine.set(x, y, Math.random() < 0.2 ? SPARK : GAS); acted = true; }
          else if (hasTag(crT, TAGS.ORGANIC) && !hasTag(crT, TAGS.FACTION_MYCELIUM))      { engine.set(cnx, cny, BLOOD); engine.set(x, y, SLUDGE); acted = true; }
          else if (crT === MYCELIUM)                                                        { engine.set(cnx, cny, SLUDGE); engine.set(x, y, GAS); acted = true; }
          else if (crT === ICE)                                                             { engine.set(cnx, cny, SLUDGE); acted = true; }
          else if (crT === CRYSTAL)                                                         { engine.set(cnx, cny, SAND); acted = true; }
        }
        else if (type === LAVA) {
          if      (crT === WATER || crT === BLOOD)  { engine.explode(x, y, 2, 40, 200); engine.set(x, y, SAND); engine.set(cnx, cny, STEAM); acted = true; }
          else if (crT === GLACITE)                 { engine.explode(cnx, cny, 8, 200, 100); engine.set(cnx, cny, METAL); engine.set(x, y, CRYSTAL); acted = true; }
          else if (crT === BONE)                    { engine.set(cnx, cny, SLUDGE); acted = true; }
        }
        else if (type === SEED) {
          let bSo = (engine.get(x, y + 1) === PLANT || engine.get(x, y + 1) === CARBON || engine.get(x, y + 1) === SAND);
          let nFe = (crT === WATER || crT === BLOOD || crT === PLANT || crT === CARBON || crT === SAND);
          if ((bSo || nFe) && Math.random() < 0.05) { engine.set(x, y, PLANT); acted = true; }
        }
        else if (type === ZOMBIE) {
          if      (crT === PLANT || crT === MYCELIUM) { engine.set(cnx, cny, EMPTY); engine.set(x, y, BLOOD); acted = true; }
          else if (crT === MEAT)                       { engine.set(cnx, cny, ZOMBIE); acted = true; }
          else if (crT === CORRUPT)                    { engine.set(x, y, CORRUPT); acted = true; }
        }
        else if (type === CORRUPT) {
          if      (crT === BONE)                         { engine.set(cnx, cny, ZOMBIE); acted = true; }
          else if (crT === WATER)                        { engine.set(cnx, cny, SLUDGE); acted = true; }
          else if (crT === METAL)                        { engine.set(cnx, cny, AUTOMATON); acted = true; }
          else if (crT === MEAT || crT === PLANT || crT === SEED) { engine.set(cnx, cny, CORRUPT); acted = true; }
          else if (crT === NEURAL)                       { engine.set(cnx, cny, MYCELIUM); acted = true; }
        }
        else if (type === MEAT) {
          if (engine.data[i] === 99) {
            if (engine.velX[i] === 0 && engine.velY[i] === 0) {
              engine.velX[i] = (Math.random() - 0.5) * 2; engine.velY[i] = (Math.random() - 0.5) * 2;
            }
            engine.velX[i] += (Math.random() - 0.5) * 0.5; engine.velY[i] += (Math.random() - 0.5) * 0.5;
            engine.velX[i] = Math.max(-2, Math.min(engine.velX[i], 2));
            engine.velY[i] = Math.max(-2, Math.min(engine.velY[i], 2));
            let nxF = x + Math.sign(engine.velX[i]), nyF = y + Math.sign(engine.velY[i]);
            if (engine.get(nxF, nyF) === WATER) { engine.swap(x, y, nxF, nyF); moved = true; }
            else { engine.velX[i] *= -1; engine.velY[i] *= -1; }
            if (moved) continue;
          }
          if (crT === BLOOD && Math.random() < 0.005) { engine.set(cnx, cny, MEAT); acted = true; }
        }
        else if (type === STEAM && crT === GLACITE)                                { engine.set(x, y, ICE); acted = true; }
        // CRYSTAL-NEURAL interactions: crystal boosts neural signal propagation
        else if (type === CRYSTAL && crT === NEURAL && Math.random() < 0.05) {
          // Crystal resonates with neural — amplifies the signal
          let ni = cny * engine.COLS + cnx;
          if (engine.data[ni] === 0) engine.data[ni] = 20;
          acted = true;
        }
        else if (type === CRYSTAL && (crT === WATER || crT === BLOOD) && Math.random() < 0.01) { engine.set(cnx, cny, CRYSTAL); acted = true; }
        // METAL-NEURAL: metal conducts neural pulses; heavy neural load crystalizes metal
        else if (type === METAL && crT === NEURAL) {
          let ni = cny * engine.COLS + cnx;
          if (engine.data[ni] > 0 && engine.data[i] === 0) {
            engine.data[i] = 20; // conduct the pulse
          }
          // Neural overload on metal under high pressure → crystallization
          if (engine.pressure[i] > 80 && engine.data[i] > 15 && Math.random() < 0.01) {
            engine.set(x, y, CRYSTAL); acted = true;
          }
        }
        else if (type === NEURAL) {
          if ((crT === MEAT || crT === BLOOD) && Math.random() < 0.01)             { engine.set(cnx, cny, NEURAL); acted = true; }
          if ((crT === ACID  || crT === BLOOD) && Math.random() < 0.05)             { engine.data[i] = 20; acted = true; }
          // Neural + crystal = amplified spark emission
          if (crT === CRYSTAL && engine.data[i] > 10 && Math.random() < 0.03) {
            let spX = x + (Math.random() < 0.5 ? -1 : 1), spY = y - 1;
            if (engine.get(spX, spY) === EMPTY) { engine.set(spX, spY, SPARK); acted = true; }
          }
          // Neural + metal: pass charge into adjacent metal
          if (crT === METAL && engine.data[i] > 15 && Math.random() < 0.2) {
            let mi = cny * engine.COLS + cnx;
            if (engine.data[mi] === 0) { engine.data[mi] = 20; acted = true; }
          }
        }
        else if (type === MYCELIUM) {
          if (Math.random() < 0.0005 && countNeighborType(x, y, MYCELIUM, 2) > 5) {
            let spD = RDIRS[Math.floor(Math.random() * 4)];
            if (engine.get(x + spD[0], y + spD[1]) === EMPTY) engine.set(x + spD[0], y + spD[1], XENO);
          }
          if      (crT === SAND  && Math.random() < 0.02) { engine.set(cnx, cny, SLUDGE); acted = true; }
          else if (crT === WATER && Math.random() < 0.05) { engine.set(cnx, cny, SLUDGE); acted = true; }
          else if ((hasTag(crT, TAGS.FOOD_SOURCE) || crT === SLUDGE) && Math.random() < 0.01) { engine.set(cnx, cny, MYCELIUM); acted = true; }
        }
        // BONE+NEURAL+SPARK no longer makes automaton (recipe moved to neural)
        else if (type === BONE) {
          // Bone + neural still has synergy: crystallizes under neural influence over time
          if (crT === NEURAL && Math.random() < 0.0002) { engine.set(x, y, CRYSTAL); acted = true; }
        }
        else if (type === WATER && Math.random() < 0.0001 && countNeighborType(x, y, WATER, 3) > 15) { engine.set(x, y, MEAT); engine.data[i] = 99; acted = true; }
        else if (type === CARBON && crT === MYCELIUM && Math.random() < 0.1) { engine.set(x, y, GAS); acted = true; }

        if (acted) break;
      }

      // --- FINAL TWEAKS ---
      let fT = engine.grid[i];
      if (fT === FIRE) {
        engine.data[i]--;
        let lR = engine.data[i] / 130;
        engine.colorR[i] = 255;
        engine.colorG[i] = Math.min(255, 255 * lR * 1.5);
        engine.colorB[i] = Math.min(255, 200 * lR * 0.5);
      }
      if (fT === SPARK) engine.data[i]--;

      if (hasTag(fT, TAGS.CONDUCTIVE) && engine.data[i] > 0) {
        engine.data[i]--;
        if (engine.data[i] >= 19) {
          for (let dr of RDIRS) {
            let zx = x + dr[0], zy = y + dr[1], zT = engine.get(zx, zy), zi = zy * engine.COLS + zx;
            if      (hasTag(zT, TAGS.CONDUCTIVE) && engine.data[zi] === 0) engine.data[zi] = 20;
            // Nerfed: automaton no longer supercharged by conductors as readily
            else if (zT === AUTOMATON && engine.data[zi] < 5)              engine.data[zi] += 20;
            else if (zT === EMPTY && Math.random() < 0.05)                 engine.set(zx, zy, SPARK);
          }
        }
      } else if (fT === MEAT && Math.random() < 0.0001 && countNeighborType(x, y, MEAT, 1) > 6) {
        engine.set(x, y, BONE);
      } else if (fT === BONE && Math.random() < 0.002 && countNeighborType(x, y, MEAT, 3) >= 7) {
        let bd = PDIFFS[Math.floor(Math.random() * PDIFFS.length)];
        for (let si = 1; si <= 4; si++) {
          let sx = x + bd[0] * si, sy = y + bd[1] * si;
          if (hasTag(engine.get(sx, sy), TAGS.PASSABLE)) engine.set(sx, sy, BONE); else break;
        }

      // =====================================================================
      // COLONY v24: eats meat to grow, seed→plant slowly, plant→faster trooper
      // bomb launch arcs precisely toward nearest threat within 30px
      // =====================================================================
      } else if (fT === COLONY) {
        // Grow into adjacent meat (consume it)
        if (Math.random() < 0.008) {
          let sd = RDIRS[Math.floor(Math.random() * 4)];
          let nx2 = x + sd[0], ny2 = y + sd[1], neighbor = engine.get(nx2, ny2);
          if (neighbor === MEAT) {
            engine.set(nx2, ny2, COLONY); // expand into meat
          }
        }
        // Seed contact → slowly convert to plant
        for (let dr of RDIRS) {
          let sx2 = x + dr[0], sy2 = y + dr[1];
          if (engine.get(sx2, sy2) === SEED && Math.random() < 0.005) {
            engine.set(sx2, sy2, PLANT);
          }
        }

        // Grow energy; plant neighbors accelerate growth
        let plantBonus = countNeighborType(x, y, PLANT, 1) > 0 ? 2 : 1;
        if (Math.random() < 0.05) engine.data[i] = Math.min(255, engine.data[i] + plantBonus);

        // Spawn trooper when fully charged; plant nearby → faster trooper production
        let spawnThreshold = countNeighborType(x, y, PLANT, 2) > 0 ? 70 : 100;
        if (engine.data[i] > spawnThreshold && hasTag(engine.get(x, y - 1), TAGS.PASSABLE)) {
          engine.set(x, y - 1, TROOPER);
          engine.data[i] = 50 + Math.random() * 50;
        }

        // SMART BOMB: scan 30px radius for nearest threat, arc toward it
        if (Math.random() < 0.005) {
          let tX = -1, tY = -1, bDist = Infinity;
          for (let sy = -30; sy <= 30; sy++) {
            for (let sx = -30; sx <= 30; sx++) {
              let dSq = sx * sx + sy * sy;
              if (dSq > 900) continue;
              let cx2 = x + sx, cy2 = y + sy;
              if (!engine.inBounds(cx2, cy2)) continue;
              if (hasTag(engine.get(cx2, cy2), TAGS.HOSTILE) && dSq < bDist) {
                bDist = dSq; tX = cx2; tY = cy2;
              }
            }
          }
          // Only launch if a threat was found AND there's empty space above
          if (tX !== -1 && engine.get(x, y - 1) === EMPTY) {
            engine.set(x, y - 1, BOMB);
            let bi = (y - 1) * engine.COLS + x;
            let dst = Math.max(1, Math.sqrt(bDist));
            // Arc velocity: aim horizontally at target, arc height proportional to distance
            let ag = Math.atan2(tY - y, tX - x);
            let spd = Math.min(dst * 0.25, 12); // cap speed so it doesn't overshoot
            engine.velX[bi] = Math.cos(ag) * spd;
            // Upward kick + gravity correction so bomb arcs over obstacles
            engine.velY[bi] = Math.sin(ag) * spd - dst * 0.08;
            // Fuse: enough time to reach the target (distance / speed in frames)
            engine.data[bi] = Math.ceil(dst / Math.max(spd, 1) * 6) + 20;
          }
        }

      // =====================================================================
      // NEURAL v24: fractal Game-of-Life pattern + spark emission
      // =====================================================================
      } else if (fT === NEURAL) {
        // Game-of-Life style fractal spread:
        // Born if exactly 3 neural neighbors; survives with 2-4; dies otherwise
        let nbN = countNeighborType(x, y, NEURAL, 1);
        // Overpopulation → BONE (calcification)
        if (nbN > 5 && Math.random() < 0.002) {
          engine.set(x, y, BONE);
        }
        // Neural growth into empty space under correct conditions (2–3 neighbors)
        else if (nbN >= 2 && nbN <= 3 && Math.random() < 0.005) {
          let nd = PDIFFS[Math.floor(Math.random() * PDIFFS.length)];
          if (engine.get(x + nd[0], y + nd[1]) === EMPTY) engine.set(x + nd[0], y + nd[1], NEURAL);
        }
        // Lonely neural (0-1 neighbors) slowly dies
        else if (nbN <= 1 && Math.random() < 0.001) {
          engine.set(x, y, EMPTY);
        }

        // Spontaneous spark emission into empty space when charged
        if (engine.data[i] > 10) {
          for (let dr of RDIRS) {
            let spx = x + dr[0], spy = y + dr[1];
            if (engine.get(spx, spy) === EMPTY && Math.random() < 0.08) {
              engine.set(spx, spy, SPARK);
              break;
            }
          }
        }

        // AUTOMATON PRODUCTION: Neural + Crystal + Spark in adjacent cells
        // This is now the only way automatons are created organically
        let hasAdjacentCrystal = false, hasAdjacentSpark = false;
        for (let dr of RDIRS) {
          let at = engine.get(x + dr[0], y + dr[1]);
          if (at === CRYSTAL) hasAdjacentCrystal = true;
          if (at === SPARK)   hasAdjacentSpark = true;
        }
        if (hasAdjacentCrystal && hasAdjacentSpark && Math.random() < 0.002) {
          // Find an empty cell nearby to place the automaton
          for (let dr of PDIFFS) {
            let ax = x + dr[0], ay = y + dr[1];
            if (engine.get(ax, ay) === EMPTY) {
              engine.set(ax, ay, AUTOMATON);
              break;
            }
          }
        }

      } else if (fT === GLACITE) {
        for (let dr of RDIRS) {
          let ni = (y + dr[1]) * engine.COLS + (x + dr[0]);
          if (engine.inBounds(x + dr[0], y + dr[1])) engine.temp[ni] = Math.max(-273, engine.temp[ni] - 50);
        }
      } else if (hasTag(fT, TAGS.GAS)) {
        if      (y <= 1 && Math.random() < 0.1) engine.set(x, y, EMPTY);
        else if (fT === CARBON && Math.random() < 0.02) engine.set(x, y, EMPTY);
        else if (fT === STEAM && engine.temp[i] < 80 && Math.random() < 0.005) engine.set(x, y, WATER);
      }
    }
  }
}
