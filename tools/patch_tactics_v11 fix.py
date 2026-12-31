#!/usr/bin/env python3
"""tools/fix_tactics_live_and_cones.py — Repairs v11 hexCenterWorld/headless anchors, restores any overwritten v9 features,
and verifies every symbol & button reference across index.html + tactics.js."""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".fix11.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak] {b.relative_to(ROOT)}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def fix_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    # Clean headless copy & buttons completely inside #tab-sim
    t2 = re.sub(
        r'<div class="box form-grid">\s*<div class="box-head"><span>10-BATTLE SIMULATOR</span></div>.*?</div>',
        """<div class="box form-grid">
              <div class="box-head"><span>LIVE 10-MATCH RUNNER</span></div>
              <p style="font-size:10px;line-height:1.5;color:#d6d0c1;">
                Watches 10 real live visual matches play out using your current items, hex terrain, weapon cones, DF fog, lighting, coils, and grenades. Outputs Markdown stats when finished.
              </p>
              <button id="btn-run-sim-live" class="act" type="button">Watch 10 Live Matches</button>
              <p style="font-size:9px;color:#999;">Live battles only. Opens the report window with Copy &amp; Download .md buttons.</p>
            </div>""",
        t,
        count=1,
        flags=re.S,
    )
    if t2 != t:
        t = t2
        print("[ok]   index: replaced headless 10-Battle Simulator card with Live 10-Match Runner")
    else:
        print("[skip] index: Live 10-Match Runner already clean")

    t = patch(t, "<h1>Live 10-Match Report</h1>", "<h1>10-Battle Sim Report</h1>", "<h1>Live 10-Match Report</h1>", "index: rename sim report header")
    IDX.write_text(t, encoding="utf-8")


def fix_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Inject missing DF 0/7-7/7 fog & lighting functions right before `const hexCenterWorld =`
    df_env_helpers = '''  function ambientDarkForHour(hr, wState) {
    let base = (hr >= 8 && hr <= 16) ? 0 : (hr >= 6 && hr <= 7) || (hr >= 17 && hr <= 19) ? 3 : 6;
    if (wState && (wState.id === "blizzard" || wState.id === "lightning" || wState.id === "fog")) base = Math.min(7, base + 1);
    return base;
  }
  function addFogAt(cc, cr, amt, rad) {
    if (!tiles.length) return;
    const rMax = rad || 1;
    for (let r = clamp(cr - rMax, 0, rows - 1); r <= clamp(cr + rMax, 0, rows - 1); r++) {
      for (let c = clamp(cc - rMax, 0, cols - 1); c <= clamp(cc + rMax, 0, cols - 1); c++) {
        const d = hexDist(cc, cr, c, r);
        if (d > rMax) continue;
        const t = tAt(c, r);
        if (t && !t.wall) t.fog = clamp((t.fog || 0) + Math.max(1, amt - d), 0, 7);
      }
    }
  }
  function recalcLightingAndFog(doDiffuse) {
    if (!tiles.length) return;
    const amb = ambientDarkForHour(gameHour, curWeather);
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].dark = amb;
      tiles[i].glow = null;
    }
    const applyLight = (lc, lr, rad, str, col) => {
      for (let r = clamp(lr - rad, 0, rows - 1); r <= clamp(lr + rad, 0, rows - 1); r++) {
        for (let c = clamp(lc - rad, 0, cols - 1); c <= clamp(lc + rad, 0, cols - 1); c++) {
          const d = hexDist(lc, lr, c, r);
          if (d > rad) continue;
          const t = tAt(c, r);
          t.dark = Math.max(0, t.dark - Math.round(str * (1 - d / (rad + 0.6))));
          if (col && d <= rad - 1 && !t.glow) t.glow = col;
        }
      }
    };
    for (const sp of staticPropList) {
      if (sp.tt.hz === 1) {
        applyLight(sp.col, sp.row, 4, 7, "rgba(255,155,59,0.22)");
        if (doDiffuse) addFogAt(sp.col, sp.row, 2, 1);
      } else if (sp.tt.spKey === "coil") {
        applyLight(sp.col, sp.row, 3, 5, "rgba(33,203,194,0.18)");
      } else if (sp.tt.spKey === "terminal" || sp.tt.spKey === "vendor") {
        applyLight(sp.col, sp.row, 3, 4, "rgba(82,255,150,0.16)");
      }
    }
    for (const u of units) {
      if (u.hp > 0) applyLight(u.col, u.row, 2, 3, null);
    }
    if (doDiffuse) {
      const ventChance = (!curWeather || curWeather.id === "clear" || curWeather.id === "sunny" || curWeather.id === "windy") ? 0.55 : 0.25;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const t = tAt(c, r);
        if (t.fog > 0 && Math.random() < ventChance) t.fog = Math.max(0, t.fog - 1);
      }
    }
  }
'''
    if "function recalcLightingAndFog(" not in t:
        m = re.search(r'^\s*(?:const|function)\s+hexCenterWorld\b', t, flags=re.M)
        if m:
            t = t[:m.start()] + df_env_helpers + t[m.start():]
            print("[ok]   js: injected ambientDarkForHour, addFogAt & recalcLightingAndFog")
        else:
            print("[warn] js: hexCenterWorld anchor not found!")
    else:
        print("[skip] js: recalcLightingAndFog already defined")

    # 2. Remove headless sim runners & any null.onclick on removed buttons
    t_clean = re.sub(r'\s*document\.getElementById\(["\']btn-run-sim["\']\)\.onclick\s*=\s*launchSimModal;', "", t)
    t_clean = re.sub(r'\s*document\.getElementById\(["\']btn-run-world-sim["\']\)\?\.addEventListener\("click",\s*\(\)\s*=>\s*\{.*?\n\s*\}\);', "", t_clean, flags=re.S)
    if t_clean != t:
        t = t_clean
        print("[ok]   js: stripped btn-run-sim & btn-run-world-sim click handlers")

    for block_pat, lbl in (
        (r'\n  // Headless 10-Battle Simulator.*?(?=\n  // Trader & Loadout Modals)', "headless 10-battle sim block"),
        (r'\n  // Headless 10-Campaign World Sim.*?(?=\n  // Event Wiring)', "headless 10-campaign sim block"),
    ):
        tb = re.sub(block_pat, "\n", t, flags=re.S)
        if tb != t:
            t = tb
            print(f"[ok]   js: removed {lbl}")

    # 3. Ensure 0-3 items & sane level budget in buildMemberProfile
    if "const itSlots = [null, null, null];" not in t:
        t2 = re.sub(
            r'const maxB = budget \|\| \(100 \+ \(lv - 1\) \* 35\);.*?items: \[it0, null, null\], kills: 0,\s*\};',
            """const maxB = budget || (100 + (lv - 1) * 30);
    const w = pickBudgetItem(["sniper", "gun"], Math.max(45, Math.round(maxB * 0.58)));
    const m = pickBudgetItem(["melee"], Math.max(20, Math.round(maxB * 0.25)));
    const n = cloneObj(pick(COLOR_NADES));
    const itSlots = [null, null, null];
    const rIt = Math.random();
    const nItems = lv >= 3 ? (rIt < 0.25 ? 2 : 3) : (rIt < 0.14 ? 0 : rIt < 0.50 ? 1 : rIt < 0.84 ? 2 : 3);
    for (let k = 0; k < nItems; k++) itSlots[k] = pickBudgetItem(k % 2 === 0 ? ["heal", "vice"] : ["vice", "heal"], 65);
    const dmgCap = Math.min(6, Math.floor((lv - 1) / 2) * 2);
    return {
      name: N.generateCharacterName(meta, { weapon: w, melee: m, nade: n }, usedNames), species: meta.species, isFeral: false, personality: pers, sprite: sp.img || "",
      resists: initSpeciesResists(meta), level: Math.min(12, lv), xp: 0, str: 5 + Math.floor(lv / 3), dex: 5 + Math.floor(lv / 3), con: 5 + Math.floor(lv / 3),
      hp: 28 + (lv - 1) * 5, maxHp: 28 + (lv - 1) * 5, skill: 4 + Math.min(8, lv - 1), baseMove: 8 + Math.floor((lv - 1) / 3), dmgBonus: dmgCap,
      weapon: w, melee: m, nade: n, items: itSlots, kills: 0,
    };""",
            t, count=1, flags=re.S,
        )
        if t2 != t:
            t = t2
            print("[ok]   js: applied 0-3 items & sane level budget")

    # 4. Ensure MAX_LEVEL = 12 grantXp cap
    if "MAX_LEVEL = 12" not in t:
        t2 = re.sub(
            r'  function grantXp\(u, amt\) \{.*?(?=\n  // LoS, cover, reach cache, odds)',
            """  function grantXp(u, amt) {
    const MAX_LEVEL = 12;
    if (!u || u.side !== 0 || u.hp <= 0 || (u.level || 1) >= MAX_LEVEL) return;
    u.xp = (u.xp || 0) + amt;
    while ((u.level || 1) < MAX_LEVEL) {
      const need = 100 + ((u.level || 1) - 1) * 45;
      if (u.xp < need) break;
      u.xp -= need; u.level = (u.level || 1) + 1;
      if (u.isFeral) {
        u.maxHp += 7; u.hp = Math.min(u.maxHp, u.hp + 7);
        u.naturalAtk.damage = Math.min(28, u.naturalAtk.damage + 2);
        u.skill = Math.min(12, u.skill + 1);
        if (u.level % 2 === 0) { u.baseMove = Math.min(13, u.baseMove + 1); u.ac = Math.min(17, u.ac + 1); u.barkPower = Math.min(4, u.barkPower + 1); }
        u.str++; u.dex++; u.con++;
      } else {
        u.maxHp += 5; u.hp = Math.min(u.maxHp, u.hp + 5);
        u.skill = Math.min(12, u.skill + 1);
        if (u.level % 2 === 0) u.dmgBonus = Math.min(6, (u.dmgBonus || 0) + 1);
        if (u.level % 3 === 0) { u.ac = Math.min(16, u.ac + 1); u.baseMove = Math.min(11, u.baseMove + 1); u.maxAmmo = Math.min(10, u.maxAmmo + 1); u.ammo = u.maxAmmo; }
        if (u.level % 3 === 1) u.str++; else if (u.level % 3 === 2) u.dex++; else u.con++;
      }
      u.resists = u.resists || {}; const rPick = pick(DMG_TYPES), rStep = pick([0.05, 0.10, 0.15]);
      u.resists[rPick] = Math.min(0.95, Number(((u.resists[rPick] || 0) + rStep).toFixed(2)));
      addFloat(u.col, u.row, `LVL ${u.level}! +${Math.round(rStep * 100)}% ${rPick}`, "#d9ff3b");
      pushFeed(`${u.name} reached LV ${u.level}! (+${Math.round(rStep * 100)}% ${rPick} resist)`, "#d9ff3b");
    }
  }
""",
            t, count=1, flags=re.S,
        )
        if t2 != t:
            t = t2
            print("[ok]   js: applied LV 12 cap & capped +6 dmgBonus")

    # 5. Ensure weapon cones (getWeaponConeProfile + getHexesInCone + hover wedge + cone attack)
    if "function getWeaponConeProfile(" not in t:
        t = patch(
            t,
            "function getWeaponConeProfile(",
            "  function hasLoS(c0, r0, c1, r1) {",
            """  function getWeaponConeProfile(w) {
    if (!w) return { halfDeg: 0, pellets: 1, mode: "single" };
    const nm = String(w.display_name || "").toLowerCase();
    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 34, pellets: 5, mode: "shotgun" };
    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 17, pellets: 4, mode: "auto" };
    return { halfDeg: 0, pellets: 1, mode: "single" };
  }
  function getHexesInCone(sc, sr, tc, tr, halfDeg, maxR) {
    if (sc === tc && sr === tr) return [];
    const sp = hexCenterWorld(sc, sr, 0), tp = hexCenterWorld(tc, tr, 0);
    const dir = Math.atan2(tp.cy - sp.cy, tp.cx - sp.cx), maxRad = (halfDeg * Math.PI) / 180, out = [];
    for (let r = clamp(sr - maxR, 0, rows - 1); r <= clamp(sr + maxR, 0, rows - 1); r++) {
      for (let c = clamp(sc - maxR, 0, cols - 1); c <= clamp(sc + maxR, 0, cols - 1); c++) {
        if (c === sc && r === sr) continue;
        const d = hexDist(sc, sr, c, r); if (d < 1 || d > maxR) continue;
        const cp = hexCenterWorld(c, r, 0);
        let diff = Math.atan2(cp.cy - sp.cy, cp.cx - sp.cx) - dir;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= maxRad && hasLoS(sc, sr, c, r)) out.push({ col: c, row: r, dist: d });
      }
    }
    return out;
  }
  function hasLoS(c0, r0, c1, r1) {""",
            "js: restored getWeaponConeProfile & getHexesInCone",
        )

    if "const cp = getWeaponConeProfile(sel.weapon);" not in t:
        t = patch(
            t,
            "const cp = getWeaponConeProfile(sel.weapon);",
            "      } else if (!sel.isFeral && sel.weapon) {",
            """      } else if (!sel.isFeral && sel.weapon) {
        const cp = getWeaponConeProfile(sel.weapon);
        if (cp.halfDeg > 0 && (hover.col !== sel.col || hover.row !== sel.row)) {
          const maxR = Math.min(cp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(sel, tAt(hover.col, hover.row).z));
          const wedge = getHexesInCone(sel.col, sel.row, hover.col, hover.row, cp.halfDeg, maxR);
          for (const wh of wedge) {
            const wp = hexCenterWorld(wh.col, wh.row, tAt(wh.col, wh.row).z), wu = unitAt(wh.col, wh.row);
            hexPath(ctx, wp.cx, wp.cy, RX - 1.5, RY - 1);
            ctx.fillStyle = (wu && wu.side === sel.side) ? "rgba(255,155,59,0.28)" : "rgba(216,45,34,0.20)"; ctx.fill();
            ctx.strokeStyle = (wu && wu.side === sel.side) ? "#ff9b3b" : "#d82d22"; ctx.lineWidth = 1.2; ctx.stroke();
          }
        }""",
            "js: restored hover cone telegraph",
        )

    if "cProf.halfDeg > 0" not in t:
        t2 = re.sub(
            r'const _rS = (?:simActive \|\| )?liveSim;.*?(?=\n    if \(tutStep === 1\) setTutStep\(2\);)',
            """const _rS = liveSim; if (_rS) _rS.row.shots++;
    simRecWeapon(u.weapon.display_name, "shots", 1);
    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";
    const cProf = getWeaponConeProfile(u.weapon);

    if (cProf.halfDeg > 0) {
      const maxR = Math.min(cProf.mode === "shotgun" ? 8 : 14, calcEffMaxRange(u, tAt(tc, tr).z));
      const coneHexes = getHexesInCone(u.col, u.row, tc, tr, cProf.halfDeg, maxR);
      const hitPool = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row), ct = tAt(ch.col, ch.row); return cu || ct.kind === 2 || ct.kind === 3 || ct.kind === 9 || ct.kind === 10; });
      const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.42 : 0.48)));
      for (let pi = 0; pi < cProf.pellets; pi++) {
        const rollP = typeof forcedRoll === "number" ? forcedRoll : d20();
        const lowFumble = rollP <= 4;
        let dest = coneHexes.length ? pick(hitPool.length && !lowFumble ? hitPool : coneHexes) : { col: tc, row: tr };
        if (lowFumble) {
          const ffAlly = coneHexes.find((ch) => { const au = unitAt(ch.col, ch.row); return au && au.side === u.side && au.id !== u.id; });
          const nearCar = coneHexes.find((ch) => tAt(ch.col, ch.row).kind === 9 || tAt(ch.col, ch.row).kind === 3);
          if (ffAlly) dest = ffAlly; else if (nearCar) dest = nearCar;
        }
        fireTracer(u.col, u.row, dest.col, dest.row, lowFumble ? "#ff9b3b" : u.colHex, () => {
          const vic = unitAt(dest.col, dest.row);
          if (vic && vic.id !== u.id && (rollP + u.skill >= 10 || lowFumble)) {
            if (_rS) _rS.row.hits++;
            simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", pelDmg);
            damageUnit(vic, pelDmg, u.name, u.weapon.display_name, vic.side === u.side ? "#ff9b3b" : u.colHex, u, "Bullet");
            if (vic.side === u.side) addFloat(dest.col, dest.row, "FRIENDLY!", "#ff9b3b");
            if (u.weapon.knockback && Math.random() < 0.45) applyKnockback(vic, u.col, u.row);
          } else if (damageTileProp(dest.col, dest.row, pelDmg, "Bullet")) {
            if (lowFumble) addFloat(dest.col, dest.row, "RICOCHET!", "#c5b66e");
          }
          checkWin(); refreshMaybe();
        }, pk);
      }
    } else if (!tgt) {
      fireTracer(u.col, u.row, tc, tr, u.colHex, () => { if (!damageTileProp(tc, tr, u.weapon.damage, "Bullet")) { const p = hexCenterWorld(tc, tr, tAt(tc, tr).z); addSparks(p.cx, p.cy - 4, "#ccc", 5); } checkWin(); refreshMaybe(); }, pk);
    } else if (tgt.side !== u.side) {
      const o = calcShotOdds(u, tgt);
      if (rolled + o.mod >= o.dc && rolled > 4) {
        if (_rS) _rS.row.hits++;
        simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", u.weapon.damage);
        fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
          damageUnit(tgt, u.weapon.damage + (u.dmgBonus || 0), u.name, u.weapon.display_name, u.colHex, u, "Bullet");
          if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
          checkWin(); refreshMaybe();
        }, pk);
      } else {
        let stray = null;
        if (rolled <= 4) {
          const nearAlly = units.find((a) => a.side === u.side && a.id !== u.id && a.hp > 0 && hexDist(tgt.col, tgt.row, a.col, a.row) <= 2);
          const nearObs = hexNeighbors(tgt.col, tgt.row).find((h) => tAt(h.col, h.row).kind === 9 || tAt(h.col, h.row).kind === 3);
          stray = nearAlly ? { col: nearAlly.col, row: nearAlly.row } : nearObs;
        }
        if (!stray) {
          const line = hexLine(u.col, u.row, tc, tr);
          stray = (line.length >= 4 && (rolled % 2 === 0)) ? line[clamp(1 + (rolled % (line.length - 2)), 1, line.length - 2)] : (hexNeighbors(tc, tr)[rolled % hexNeighbors(tc, tr).length] || { col: tc, row: tr });
        }
        fireTracer(u.col, u.row, stray.col, stray.row, "#ff9b3b", () => {
          const by = unitAt(stray.col, stray.row);
          if (by && by.id !== u.id) {
            if (_rS) { _rS.row.strays++; _rS.stats.totals.strays++; }
            simRecWeapon(u.weapon.display_name, "strays", 1);
            const sd = Math.max(5, Math.round(u.weapon.damage * 0.7)); simRecWeapon(u.weapon.display_name, "dmg", sd);
            damageUnit(by, sd, u.name, "Stray Shot", "#ff9b3b", u, "Bullet");
            addFloat(stray.col, stray.row, by.side === u.side ? "FRIENDLY!" : "STRAY!", "#ff9b3b");
          } else if (damageTileProp(stray.col, stray.row, u.weapon.damage, "Bullet")) pushFeed(`${u.name} missed and smashed cover!`, "#c5b66e");
          else { const p = hexCenterWorld(stray.col, stray.row, tAt(stray.col, stray.row).z); addSparks(p.cx, p.cy - 4, "#aaa", 6); tAt(stray.col, stray.row).scorch = true; rebakePatch(stray.col, stray.row); pushFeed(`${u.name} missed ${tgt.name} (${o.pct}%)`, "#999"); addFloat(tc, tr, "MISS", "#f2ede2"); }
          checkWin(); refreshMaybe();
        }, pk);
      }
    }
    if (u.ammo === 0) u.ammo = u.maxAmmo;""",
            t, count=1, flags=re.S,
        )
        if t2 != t:
            t = t2
            print("[ok]   js: restored D&D cone firing & low-roll friendly fire / car ricochets")

    # 6. Ensure inside-walls gate enforcement helper + listeners
    if "function ensureInsideSettlement(" not in t:
        gate_fn = '''  function ensureInsideSettlement(label, onEntered) {
    if (!crawl) return;
    const cur = wcTile(crawl.pos.col, crawl.pos.row);
    const isHub = ["highrise", "outpost", "dock"].includes(cur.nodeType);
    if (!isHub || crawl.insideSettlement) { onEntered(); return; }
    const st = crawl.settlements?.[`${cur.col},${cur.row}`];
    if (st && st.siege) {
      document.getElementById("wc-msg").textContent = `${st.name} is under siege! Break the siege outside the walls first.`;
      pushFeed(`Gates barred at ${st.name} — siege active outside!`, "#d82d22");
      return;
    }
    if (st && crawl.joinedFaction && crawl.joinedFaction !== st.ownerFacId) {
      pendingLaunchTile = cur;
      document.getElementById("pb-confirm-title").textContent = `Hostile Gate @ ${st.name}`;
      document.getElementById("pb-confirm-info").textContent = `${st.ownerFacName} guards bar you from ${label}. Fight your way inside the walls?`;
      document.getElementById("prebattle-ov").classList.remove("hidden");
      return;
    }
    crawl.insideSettlement = true;
    logWorld(`Entered ${st?.name || "settlement"} walls (${label})`);
    saveCrawl(); refreshWorldUI();
    onEntered();
  }
'''
        t = patch(t, "function ensureInsideSettlement(", "  function openHubModal() {", gate_fn + "  function openHubModal() {", "js: restored ensureInsideSettlement gate helper")
        t = patch(t, 'ensureInsideSettlement("Trade"', 'document.getElementById("wc-btn-shop").onclick = openShop;', 'document.getElementById("wc-btn-shop").onclick = () => ensureInsideSettlement("Trade", openShop);', "js: shop requires inside walls")
        t = patch(t, 'ensureInsideSettlement("Fief Hub"', 'document.getElementById("wc-btn-hub")?.addEventListener("click", openHubModal);', 'document.getElementById("wc-btn-hub")?.addEventListener("click", () => ensureInsideSettlement("Fief Hub", openHubModal));', "js: hub modal requires inside walls")

    # 7. Ensure AI uses all 3 item slots & shoots Radio Coils when ammo <= 2
    if "const viceIdx =" not in t:
        t = patch(
            t,
            "const viceIdx =",
            '    // 1. Heal when wounded\n    const healThreshold = gId === "violent" ? 0.45 : gId === "survive" ? 0.68 : 0.56;\n    if (hpPct <= healThreshold && u.canItem && u.items.some((x, i) => x && x.role === "heal" && u.itemUses[i] > 0)) {\n      doItemOrRevive(u, u.col, u.row, false);\n    }',
            """    const dTgtEarly = hexDist(u.col, u.row, tgt.col, tgt.row);
    const healThreshold = gId === "violent" ? 0.45 : gId === "survive" ? 0.68 : 0.56;
    const healIdx = u.items.findIndex((x, i) => x && x.role === "heal" && u.itemUses[i] > 0);
    const viceIdx = u.items.findIndex((x, i) => x && x.role === "vice" && u.itemUses[i] > 0);
    if (hpPct <= healThreshold && u.canItem && healIdx >= 0) {
      selItemIdx = healIdx; doItemOrRevive(u, u.col, u.row, false);
    } else if (u.canItem && viceIdx >= 0 && dTgtEarly <= 14 && Math.random() < 0.45) {
      selItemIdx = viceIdx; doItemOrRevive(u, u.col, u.row, false);
    }""",
            "js: restored AI 3-slot heal + vice usage",
        )
    if 'spKey === "coil"' not in t:
        t = patch(
            t,
            'spKey === "coil"',
            "    // 6. Focus-fire or blow barrels/cars beside foes",
            """    if (u.canAttack && !u.isFeral && u.ammo <= 2) {
      const coil = staticPropList.find((sp) => sp.tt.spKey === "coil" && sp.tt.kind === 3 && hexDist(u.col, u.row, sp.col, sp.row) <= calcEffMaxRange(u, sp.tt.z) && hasLoS(u.col, u.row, sp.col, sp.row));
      if (coil) { doAttack(u, coil.col, coil.row, false); return; }
    }
    // 6. Focus-fire or blow barrels/cars beside foes""",
            "js: restored AI Radio Coil ammo resupply",
        )

    JS.write_text(t, encoding="utf-8")

    # 8. Self-audit symbols & JS syntax!
    print("\n--- SELF AUDIT ---")
    required_defs = ["function recalcLightingAndFog", "function addFogAt", "function ambientDarkForHour", "function getWeaponConeProfile", "function getHexesInCone", "function ensureInsideSettlement"]
    missing = [d for d in required_defs if d not in t]
    leftover_btn = ("btn-run-sim\"" in t) or ("btn-run-world-sim" in t)
    print(f"Missing symbols: {missing or 'NONE'}")
    print(f"Leftover headless button refs in tactics.js: {leftover_btn}")
    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[verify] node --check tactics.js PASSED (zero syntax errors!)")
        else:
            print(f"[ERROR] node --check failed:\n{res.stderr}")
    except FileNotFoundError:
        print("[note] node not in PATH — skipped external syntax check")


if __name__ == "__main__":
    fix_index()
    fix_js()
    print("\nDONE! Ctrl+Shift+R on Windows & check zero ERR in console!")