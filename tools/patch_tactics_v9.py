#!/usr/bin/env python3
"""tools/patch_tactics_v9_cones_gates_portraits.py — Live-only cleanup, D&D barrel-outward cones,
friendly fire/ricochet, AI coil/loot ammo resupply, 0-3 items, sane level caps, portrait warbands & inside-wall gates."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v9.bak")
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


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    t = patch(
        t,
        "Watch 10 Live Matches</button>",
        """            <div class="box form-grid">
              <div class="box-head"><span>10-BATTLE SIMULATOR</span></div>
              <p style="font-size:10px;line-height:1.5;color:#d6d0c1;">
                Runs 10 real battles headless in true turn order using your current items, hex terrain, stray bullets, feral barks, and grenades. Outputs full Markdown spreadsheets you can copy or download when finished.
              </p>
              <button id="btn-run-sim" class="act" type="button">Run 10-Battle Sim (High Speed)</button>
              <button id="btn-run-sim-live" style="background:var(--cyan);" type="button">Watch 10 Fast Live Matches</button>
              <button id="btn-run-world-sim" style="background:var(--ochre);" type="button">Run 10-Campaign World Sim</button>
              <p style="font-size:9px;color:#999;">Never auto-downloads. Opens the report window with Copy &amp; Download .md buttons.</p>
            </div>""",
        """            <div class="box form-grid">
              <div class="box-head"><span>LIVE 10-MATCH RUNNER</span></div>
              <p style="font-size:10px;line-height:1.5;color:#d6d0c1;">
                Watches 10 real live visual matches play out using your current items, hex terrain, weapon cones, friendly fire, coils, and grenades. Outputs Markdown stats when finished.
              </p>
              <button id="btn-run-sim-live" class="act" type="button">Watch 10 Live Matches</button>
              <p style="font-size:9px;color:#999;">Live battles only. Opens the report window with Copy &amp; Download .md buttons.</p>
            </div>""",
        "index: remove headless sim buttons, keep live-only runner",
    )
    t = patch(t, "<h1>Live 10-Match Report</h1>", "<h1>10-Battle Sim Report</h1>", "<h1>Live 10-Match Report</h1>", "index: rename sim modal header")
    IDX.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Replace buildMemberProfile item slots (0-3 items cleanly!) & cap level to 12
    t = patch(
        t,
        "const itSlots = [null, null, null];",
        """    const maxB = budget || (100 + (lv - 1) * 35);
    const w = pickBudgetItem(["sniper", "gun"], Math.max(45, Math.round(maxB * 0.58)));
    const m = pickBudgetItem(["melee"], Math.max(20, Math.round(maxB * 0.25)));
    const n = cloneObj(pick(COLOR_NADES));
    const it0 = pickBudgetItem(["heal", "vice"], Math.max(20, maxB - itemVal(w) - itemVal(m)));
    return {
      name: N.generateCharacterName(meta, { weapon: w, melee: m, nade: n }, usedNames), species: meta.species, isFeral: false, personality: pers, sprite: sp.img || "",
      resists: initSpeciesResists(meta), level: lv, xp: 0, str: 5, dex: 5, con: 5, hp: 28 + (lv - 1) * 3, maxHp: 28 + (lv - 1) * 3, skill: 4 + Math.floor((lv - 1) / 2), baseMove: 8,
      weapon: w, melee: m, nade: n, items: [it0, null, null], kills: 0,
    };""",
        """    const maxB = budget || (100 + (lv - 1) * 30);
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
        "js: roll 0-3 items cleanly & sane level budget",
    )

    # 2. Fix runaway LV 35 +55 dmg bug: MAX_LEVEL=12, scaling XP curve, capped dmgBonus (+6 max!)
    old_xp_start = "  function grantXp(u, amt) {"
    old_xp_end = "  // LoS, cover, reach cache, odds"
    ix0, ix1 = t.find(old_xp_start), t.find(old_xp_end)
    if ix0 != -1 and ix1 != -1 and "MAX_LEVEL = 12" not in t:
        new_xp = """  function grantXp(u, amt) {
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

"""
        t = t[:ix0] + new_xp + t[ix1:]
        print("[ok]   js: sane LV 12 cap, scaled XP curve & capped +6 dmgBonus")
    else:
        print("[skip/warn] js: grantXp level cap")

    # 3. D&D Barrel-Outward Weapon Cones + Cone Geometry + Hover Telegraph + Low-Roll Friendly Fire / Car Ricochet!
    cone_helpers = """  function getWeaponConeProfile(w) {
    if (!w) return { halfDeg: 0, pellets: 1, mode: "single" };
    const nm = String(w.display_name || "").toLowerCase();
    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 34, pellets: 5, mode: "shotgun" };
    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 17, pellets: 4, mode: "auto" };
    return { halfDeg: 0, pellets: 1, mode: "single" };
  }
  function getHexesInCone(sc, sr, tc, tr, halfDeg, maxR) {
    if (sc === tc && sr === tr) return [];
    const sp = hexCenterWorld(sc, sr, 0), tp = hexCenterWorld(tc, tr, 0);
    const dir = Math.atan2(tp.cy - sp.cy, tp.cx - sp.cx);
    const maxRad = (halfDeg * Math.PI) / 180;
    const out = [];
    for (let r = clamp(sr - maxR, 0, rows - 1); r <= clamp(sr + maxR, 0, rows - 1); r++) {
      for (let c = clamp(sc - maxR, 0, cols - 1); c <= clamp(sc + maxR, 0, cols - 1); c++) {
        if (c === sc && r === sr) continue;
        const d = hexDist(sc, sr, c, r);
        if (d < 1 || d > maxR) continue;
        const cp = hexCenterWorld(c, r, 0);
        let diff = Math.atan2(cp.cy - sp.cy, cp.cx - sp.cx) - dir;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= maxRad && hasLoS(sc, sr, c, r)) out.push({ col: c, row: r, dist: d });
      }
    }
    return out;
  }
"""
    t = patch(t, "function getWeaponConeProfile(", "function hasLoS(c0, r0, c1, r1) {", cone_helpers + "  function hasLoS(c0, r0, c1, r1) {", "js: D&D barrel-outward weapon cone helpers")

    # Cone telegraph overlay on hover inside draw()
    old_hover_aim = "      } else if (!sel.isFeral && sel.weapon) {"
    new_hover_aim = """      } else if (!sel.isFeral && sel.weapon) {
        const cp = getWeaponConeProfile(sel.weapon);
        if (cp.halfDeg > 0 && (hover.col !== sel.col || hover.row !== sel.row)) {
          const maxR = Math.min(cp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(sel, tAt(hover.col, hover.row).z));
          const wedge = getHexesInCone(sel.col, sel.row, hover.col, hover.row, cp.halfDeg, maxR);
          for (const wh of wedge) {
            const wp = hexCenterWorld(wh.col, wh.row, tAt(wh.col, wh.row).z), wu = unitAt(wh.col, wh.row);
            hexPath(ctx, wp.cx, wp.cy, RX - 1.5, RY - 1);
            ctx.fillStyle = (wu && wu.side === sel.side) ? "rgba(255,155,59,0.28)" : "rgba(216,45,34,0.20)";
            ctx.fill();
            ctx.strokeStyle = (wu && wu.side === sel.side) ? "#ff9b3b" : "#d82d22";
            ctx.lineWidth = 1.2; ctx.stroke();
          }
        }"""
    t = patch(t, "const cp = getWeaponConeProfile(sel.weapon);", old_hover_aim, new_hover_aim, "js: draw barrel-outward cone wedge on hover")

    # Replace ranged doAttack section to fire real shotgun/SMG cones + low-roll friendly fire/car ricochet!
    old_ranged = '''    const _rS = simActive || liveSim; if (_rS) _rS.row.shots++;
    simRecWeapon(u.weapon.display_name, "shots", 1);
    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";
    if (!tgt) {
      fireTracer(u.col, u.row, tc, tr, u.colHex, () => { if (!damageTileProp(tc, tr, u.weapon.damage)) { const p = hexCenterWorld(tc, tr, tAt(tc, tr).z); addSparks(p.cx, p.cy - 4, "#ccc", 5); } checkWin(); refreshMaybe(); }, pk);
    } else if (tgt.side !== u.side) {
      const o = calcShotOdds(u, tgt);
      if (rolled + o.mod >= o.dc) {
        const _rH = simActive || liveSim; if (_rH) _rH.row.hits++;
        simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", u.weapon.damage);
        fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
          damageUnit(tgt, u.weapon.damage + (u.dmgBonus || 0), u.name, u.weapon.display_name, u.colHex, u);
          if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
          if (u.ammo === 0) u.ammo = u.maxAmmo;
          checkWin(); refreshMaybe();
        }, pk);
      } else {
        const line = hexLine(u.col, u.row, tc, tr);
        const stray = (line.length >= 4 && (rolled % 2 === 0)) ? line[clamp(1 + (rolled % (line.length - 2)), 1, line.length - 2)] : (hexNeighbors(tc, tr)[rolled % hexNeighbors(tc, tr).length] || { col: tc, row: tr });
        fireTracer(u.col, u.row, stray.col, stray.row, "#ff9b3b", () => {
          const by = unitAt(stray.col, stray.row);
          if (by && by.id !== u.id) {
            const _rSt = simActive || liveSim; if (_rSt) { _rSt.row.strays++; _rSt.stats.totals.strays++; }
            simRecWeapon(u.weapon.display_name, "strays", 1);
            const sd = Math.max(5, Math.round(u.weapon.damage * 0.7)); simRecWeapon(u.weapon.display_name, "dmg", sd);
            damageUnit(by, sd, u.name, "Stray Shot", "#ff9b3b", u); addFloat(stray.col, stray.row, "STRAY!", "#ff9b3b");
          } else if (damageTileProp(stray.col, stray.row, u.weapon.damage)) pushFeed(`${u.name} missed and smashed cover!`, "#c5b66e");
          else { const p = hexCenterWorld(stray.col, stray.row, tAt(stray.col, stray.row).z); addSparks(p.cx, p.cy - 4, "#aaa", 6); tAt(stray.col, stray.row).scorch = true; rebakePatch(stray.col, stray.row); pushFeed(`${u.name} missed ${tgt.name} (${o.pct}%)`, "#999"); addFloat(tc, tr, "MISS", "#f2ede2"); }
          if (u.ammo === 0) u.ammo = u.maxAmmo;
          checkWin(); refreshMaybe();
        }, pk);
      }
    }'''
    new_ranged = '''    const _rS = liveSim; if (_rS) _rS.row.shots++;
    simRecWeapon(u.weapon.display_name, "shots", 1);
    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";
    const cProf = getWeaponConeProfile(u.weapon);

    if (cProf.halfDeg > 0) {
      // Shotgun wide cone / Auto tight spray volley fanning outward from barrel!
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
        // Low roll (<= 4) deflects preferentially into nearby allies (friendly fire!) or nearby cars/barrels!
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
    if (u.ammo === 0) u.ammo = u.maxAmmo;'''
    t = patch(t, "cProf.halfDeg > 0", old_ranged, new_ranged, "js: D&D cones, shotgun pellets, auto volleys & low-roll friendly fire/car ricochets")

    # 4. AI uses ALL 3 items (vices too!), grabs loot caches mid-battle, & shoots Radio Coils when ammo <= 2!
    t = patch(
        t,
        "const viceIdx = u.items.findIndex",
        "    // 1. Heal when wounded\n    const healThreshold = gId === \"violent\" ? 0.45 : gId === \"survive\" ? 0.68 : 0.56;\n    if (hpPct <= healThreshold && u.canItem && u.items.some((x, i) => x && x.role === \"heal\" && u.itemUses[i] > 0)) {\n      doItemOrRevive(u, u.col, u.row, false);\n    }",
        """    // 1. Heal when wounded OR pop Vice surge from any of the 3 item slots!
    const healThreshold = gId === "violent" ? 0.45 : gId === "survive" ? 0.68 : 0.56;
    const healIdx = u.items.findIndex((x, i) => x && x.role === "heal" && u.itemUses[i] > 0);
    const viceIdx = u.items.findIndex((x, i) => x && x.role === "vice" && u.itemUses[i] > 0);
    if (hpPct <= healThreshold && u.canItem && healIdx >= 0) {
      selItemIdx = healIdx; doItemOrRevive(u, u.col, u.row, false);
    } else if (u.canItem && viceIdx >= 0 && dTgt <= 14 && Math.random() < 0.45) {
      selItemIdx = viceIdx; doItemOrRevive(u, u.col, u.row, false);
    }""",
        "js: AI uses heals + vices across all 3 item slots",
    )
    t = patch(
        t,
        'if (t.kind === 6) sc += (u.ammo <= 2 ? 48 : 30);',
        "if (t.kind === 6) sc += 26;",
        "if (t.kind === 6) sc += (u.ammo <= 2 ? 48 : 30);",
        "js: AI prioritizes loot caches mid-battle especially when low ammo",
    )
    t = patch(
        t,
        'spKey === "coil"',
        "    // 6. Focus-fire or blow barrels/cars beside foes",
        """    // 6. Shoot Radio Coils for battery ammo when low on ammo, OR blow barrels/cars beside foes!
    if (u.canAttack && !u.isFeral && u.ammo <= 2) {
      const coil = staticPropList.find((sp) => sp.tt.spKey === "coil" && sp.tt.kind === 3 && hexDist(u.col, u.row, sp.col, sp.row) <= calcEffMaxRange(u, sp.tt.z) && hasLoS(u.col, u.row, sp.col, sp.row));
      if (coil) { doAttack(u, coil.col, coil.row, false); return; }
    }
    // Focus-fire or blow barrels/cars beside foes""",
        "js: AI shoots Radio Coils when low on ammo to grab battery loot",
    )
    # Move dTgt declaration slightly above step 1 so viceIdx check can reference it!
    t = patch(
        t,
        "const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);\n    // 1. Heal",
        "    // 1. Heal",
        "    const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);\n    // 1. Heal",
        "js: hoist dTgt before vice check",
    )
    t = patch(t, "/* dTgt hoisted */", "    const dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);\n    // 3. Feral branch", "    /* dTgt hoisted */\n    // 3. Feral branch", "js: remove duplicate dTgt")

    # 5. Render warband leader portraits & settlement rulers on Overworld Map!
    t = patch(
        t,
        "TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS)",
        "TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP);",
        "TR.drawWarbandsOnMap(wcCtx, crawl, WC_COL_STEP, WC_ROW_STEP, getImg, FACTIONS);",
        "js: pass portrait loader to Overworld warband/ruler renderer",
    )

    # 6. Inside / Outside Settlement Gate Enforcement (Recruit, Shop, Hub, Rest, Buy Supplies require inside walls!)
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
      // Hostile faction gate guard! Fight outside walls to storm in and perform action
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
    t = patch(t, "function ensureInsideSettlement(", "  function openHubModal() {", gate_fn + "  function openHubModal() {", "js: inside-walls gate resolution helper")
    t = patch(t, 'ensureInsideSettlement("Trade"', 'document.getElementById("wc-btn-shop").onclick = openShop;', 'document.getElementById("wc-btn-shop").onclick = () => ensureInsideSettlement("Trade", openShop);', "js: shop requires inside walls")
    t = patch(t, 'ensureInsideSettlement("Fief Hub"', 'document.getElementById("wc-btn-hub")?.addEventListener("click", openHubModal);', 'document.getElementById("wc-btn-hub")?.addEventListener("click", () => ensureInsideSettlement("Fief Hub", openHubModal));', "js: hub modal requires inside walls")
    t = patch(t, 'ensureInsideSettlement("Recruit"', 'document.getElementById("wc-btn-recruit").onclick = () => {', 'document.getElementById("wc-btn-recruit").onclick = () => ensureInsideSettlement("Recruit", () => {', "js: recruit requires inside walls (open)")
    t = patch(t, "refreshWorldUI(); drawWorldMap(); });", 'document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); };', 'document.getElementById("wc-msg").textContent = `Recruited ${pr.name} (${pr.species})!`; saveCrawl(); refreshWorldUI(); drawWorldMap(); });', "js: recruit requires inside walls (close)")
    t = patch(t, "crawl.insideSettlement = true;\n      wt.cleared = true;", "const wt = wcTile(pendingEncounter.col, pendingEncounter.row);\n      wt.cleared = true;", "const wt = wcTile(pendingEncounter.col, pendingEncounter.row);\n      if ([\"highrise\", \"outpost\", \"dock\"].includes(wt.nodeType)) crawl.insideSettlement = true;\n      wt.cleared = true;", "js: winning hub gate battle enters inside walls")

    # 7. Strip headless sim code cleanly (Live Only!)
    h0 = t.find("  // Headless 10-Battle Simulator (strict try/finally state isolation!)")
    h1 = t.find("  // Trader & Loadout Modals")
    if h0 != -1 and h1 != -1:
        t = t[:h0] + t[h1:]
        print("[ok]   js: removed headless 10-battle sim runner")
    c0 = t.find("  // Headless 10-Campaign World Sim (strict try/finally state isolation!)")
    c1 = t.find("  // Event Wiring")
    if c0 != -1 and c1 != -1:
        t = t[:c0] + t[c1:]
        print("[ok]   js: removed headless 10-campaign sim runner")
    t = patch(t, "/* live-only sim buttons */", '  document.getElementById("btn-run-sim").onclick = launchSimModal;', "  /* live-only sim buttons */", "js: removed btn-run-sim click hook")
    btn_ws0 = t.find('  document.getElementById("btn-run-world-sim")?.addEventListener')
    btn_ws1 = t.find('  document.getElementById("btn-run-sim-live")?.addEventListener')
    if btn_ws0 != -1 and btn_ws1 != -1:
        t = t[:btn_ws0] + t[btn_ws1:]
        print("[ok]   js: removed btn-run-world-sim click hook")

    # 8. Clamp Overworld camera inside map bounds for smaller Pi screens
    t = patch(
        t,
        "wcCamX = clamp(wcCamX",
        "wcOffX = w * 0.5 - wcCamX * wcScale; wcOffY = h * 0.5 - wcCamY * wcScale;",
        "wcCamX = clamp(wcCamX, 0, gW); wcCamY = clamp(wcCamY, 0, gH);\n    wcOffX = w * 0.5 - wcCamX * wcScale; wcOffY = h * 0.5 - wcCamY * wcScale;",
        "js: clamp Overworld camera cleanly for Pi screens",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    manifest = scan_fx_manifest()
    write_fx_gore(manifest)
    patch_index()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows & pull on Pi — pure live matches, barrel cones, friendly fire, coil resupply, 0-3 items, portrait warbands & inside-wall gates!")