#!/usr/bin/env python3
"""tools/patch_part14_bodyparts_jams_flaws_morale_loot.py
Part 14 Combat Juice, Body Parts, Hindrances, Jams, Lore Loadouts & Stagnation Fix:
  1. Adds Called Shot button ([B]) + Body-Part Hit table (6/10 Chest, 1/10 Head, 1/10 Hand, 1/10 Legs, 1/10 Arm).
  2. Morale Bonus Damage (+1d6 great, +1d4 good, +1d4-2 shaken) driven by Adrenal, Crushes, Allies & Odds.
  3. Real class-based weapon ranges (Pistols/Bows short, Shotguns/SMGs medium, Rifles/DMRs long) + Pose range penalties (-2 Crouch, -3 Prone, cancelled on High Ground!).
  4. Feral beasts stand at height 3/7 for LoS/cover.
  5. Bad-weather Gun Jams (1d4 turns, cleared by looting bodies or swapping guns) + Weapon Hindrances (flaws).
  6. Faction-themed starting weapons/gear using real items_db.json items.
  7. Real Corpse Weapon Drops (gun, melee, nade) + Mid-fight Upcycling & AI hindrance swaps.
  8. Fixes spawn stagnation & float overlap (staggers nearby floating text cleanly).
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p14.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak]  {b.relative_to(ROOT).as_posix()}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} -> anchor not found")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    t = patch(
        t,
        'id="btn-aim-part"',
        '<button id="btn-snap-toggle" type="button" title="Toggle auto target-snap highlight">SNAP: ON</button>',
        '<button id="btn-snap-toggle" type="button" title="Toggle auto target-snap highlight">SNAP: ON</button>\n          <button id="btn-aim-part" type="button" title="Called Shot body part [B]">AIM: BODY</button>',
        "index: add [B] Called Shot body-part selector button",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. State: calledBodyPart, FACTION_GEAR, WEAPON_FLAWS + stagger addFloat() so lines never stack over each other!
    t = patch(
        t,
        'let calledBodyPart = "auto";',
        "let viewZCap = 99,",
        'let calledBodyPart = "auto";\n  let viewZCap = 99,',
        "tactics: add calledBodyPart state",
    )
    old_float = 'function addFloat(col, row, txt, color) { if (simActive) return; const p = hexCenterWorld(col, row, inB(col, row) ? tAt(col, row).z : 0); floats.push({ x: p.cx, y: p.cy - 20, txt, col: color || "#f2ede2", life: 52 }); markDirty(); }'
    new_float = """function addFloat(col, row, txt, color) {
    if (simActive) return;
    const p = hexCenterWorld(col, row, inB(col, row) ? tAt(col, row).z : 0);
    let fy = p.cy - 20;
    while (floats.some((f) => Math.abs(f.x - p.cx) < 34 && Math.abs(f.y - fy) < 11)) fy -= 11;
    floats.push({ x: p.cx, y: fy, txt, col: color || "#f2ede2", life: 52 });
    markDirty();
  }"""
    t = patch(t, "Math.abs(f.y - fy) < 11", old_float, new_float, "tactics: stagger floating text vertically so labels never overlap")

    # 2. Weapon Class Ranges, Hindrances, Faction Loadouts & Morale + Body Part + Jam helpers!
    helpers = """  const WEAPON_FLAWS = [
    { id: "aim", label: "-2 Aim",       aimPen: 2 },
    { id: "dmg", label: "-2 Dmg",       dmgPen: 2 },
    { id: "mag", label: "-2 Mag",       magPen: 2 },
    { id: "jam", label: "+12% Jam",     jamAdd: 0.12 },
    { id: "ff",  label: "+10% Scatter", ffAdd: 0.10 },
  ];
  function assignWeaponFlaw(w, forceClean) {
    if (!w || w.flaw || forceClean) return w;
    if (Math.random() < 0.78) {
      w.flaw = cloneObj(pick(WEAPON_FLAWS));
      if (w.flaw.dmgPen) w.damage = Math.max(4, (w.damage || 10) - w.flaw.dmgPen);
    }
    return w;
  }
  const FACTION_LOADOUT_PREFS = {
    modredites: { guns: ["mg_15", "boomstick", "pump_shotgun", "vaster_auto_pistol"], melees: ["machete", "warhammer", "rusted_sword", "claw_hammer"] },
    scavs:      { guns: ["radiosmg", "pipe_pistol_loaded", "pump_shotgun", "vaster_police_pistol"], melees: ["shuriken", "lead_pipe", "utility_knife", "shovel"] },
    vaster:     { guns: ["vaster_swat_breaching_hook", "vaster_carbine_model_30", "vaster_police_pistol", "eel54_dmr"], melees: ["flamberge", "steel_bastard_sword", "knife"] },
    firstman:   { guns: ["webley_revolver", "pump_shotgun", "g_rifle", "vaster_carbine_model_30"], melees: ["fine_steel_axe", "shovel", "lead_pipe"] },
    lurkers:    { guns: ["vaster_chemthrower", "pipe_pistol_loaded", "radiosmg", "webley_revolver"], melees: ["rusted_sword", "cyberskull", "knife", "machete"] },
    frozen:     { guns: ["nomad_horn_bow", "wooden_bow", "boomstick", "vaster_carbine_model_30"], melees: ["throwing_axe", "bronze_spear", "iron_akinakes", "knife"] },
  };
  function pickFactionWeapon(facId, roles, maxV) {
    const prefs = FACTION_LOADOUT_PREFS[N && N.normalizeFacId ? N.normalizeFacId(facId) : facId];
    if (prefs) {
      const ids = roles.includes("melee") ? prefs.melees : prefs.guns;
      const match = ITEMS.filter((x) => ids.includes(x.id) && itemVal(x) <= Math.max(maxV, 160));
      if (match.length && Math.random() < 0.72) return assignWeaponFlaw(cloneObj(pick(match)));
    }
    return assignWeaponFlaw(pickBudgetItem(roles, maxV));
  }
  function getWeaponClassRange(w) {
    if (!w) return 1;
    const id = String(w.id || "").toLowerCase(), nm = String(w.display_name || "").toLowerCase();
    if (/breaching_hook|climbing_leash/.test(id) || /breaching hook|climbing leash/.test(nm)) return 9;
    if (/shotgun|boomstick/.test(id + nm)) return /pump|boomstick/.test(id + nm) ? 6 : 7;
    if (/broken_bow|driftwood_bow/.test(id)) return 7;
    if (/wooden_bow/.test(id)) return 9;
    if (/nomad_horn_bow/.test(id)) return 11;
    if (/pistol|revolver/.test(id + nm)) return 8;
    if (/radiosmg|mg_15|smg/.test(id + nm)) return 11;
    if (/chemthrower/.test(id + nm)) return 6;
    if (/eel54|g_rifle|carbine/.test(id + nm)) return /eel54|g_rifle/.test(id + nm) ? 17 : 14;
    if (w.role === "melee") return Math.min(4, w.range || 1);
    return clamp(w.range || 10, 6, 16);
  }
  function getMoraleBonus(u, pct) {
    let sc = 0;
    if (u.adrenalMode === "fight") sc += 2;
    if (getCrushDist(u) <= 2) sc += 2;
    if (units.some((a) => a !== u && a.side === u.side && a.hp > 0 && hexDist(u.col, u.row, a.col, a.row) <= 5)) sc += 1;
    if ((pct || 50) >= 70) sc += 1;
    if (["bold", "brawler", "zealot"].includes(u.personality)) sc += 1;
    sc -= (u.scaredStacks || 0) * 2;
    if (u.hp / Math.max(1, u.maxHp) < 0.40) sc -= 2;
    if (sc >= 4) return { dmg: 1 + ((Math.random() * 6) | 0), tag: "GREAT" };
    if (sc >= 1) return { dmg: 1 + ((Math.random() * 4) | 0), tag: "GOOD" };
    return { dmg: ((1 + ((Math.random() * 4) | 0)) - 2), tag: "SHAKEN" };
  }
  function rollBodyPart(called, shooter, tgt, odds) {
    const useCalled = called && called !== "auto";
    if (useCalled) {
      const callDc = 12 + Math.floor((odds?.dist || 4) / 2) + Math.max(0, (tgt.ac || 11) - 10);
      const dexRoll = d20() + (shooter.dex || 5);
      if (dexRoll >= callDc) return called;
      return Math.random() < 0.45 ? "chest" : "miss";
    }
    const r = 1 + ((Math.random() * 10) | 0);
    if (r <= 6) return "chest";
    if (r === 7) return "head";
    if (r === 8) return "hand";
    if (r === 9) return "legs";
    return "arm";
  }
  function applyBodyPartEffect(part, tgt, shooter, baseDmg) {
    let finalDmg = baseDmg;
    if (part === "head") {
      finalDmg = Math.round(baseDmg * 1.65);
      simRecStat("headshots", 1);
      addFloat(tgt.col, tgt.row, "HEADSHOT!", "#d82d22");
      applyScaredSave(tgt, "con", 14, "headshot");
    } else if (part === "hand") {
      simRecStat("cripples", 1);
      if (!tgt.isFeral && tgt.weapon) {
        const wLoss = 1 + ((Math.random() * 8) | 0);
        tgt.weapon.damage = Math.max(0, (tgt.weapon.damage || 8) - wLoss);
        if (tgt.weapon.damage <= 2) {
          addFloat(tgt.col, tgt.row, `${tgt.weapon.display_name} BROKE!`, "#ff9b3b");
          pushFeed(`${shooter.name} shot ${tgt.name}'s hand - ${tgt.weapon.display_name} shattered!`, "#ff9b3b");
          tgt.weapon = null;
        } else {
          addFloat(tgt.col, tgt.row, `HAND! -${wLoss} WEP`, "#ff9b3b");
        }
      } else { addFloat(tgt.col, tgt.row, "HAND HIT!", "#ff9b3b"); }
    } else if (part === "legs") {
      simRecStat("cripples", 1);
      tgt.legCrippled = 2;
      tgt.moveRange = Math.max(2, Math.floor(tgt.moveRange * 0.5));
      addFloat(tgt.col, tgt.row, "LEG CRIPPLED!", "#ff9b3b");
    } else if (part === "arm") {
      simRecStat("cripples", 1);
      tgt.armCrippled = 2;
      tgt.aimDebuff = Math.min(5, (tgt.aimDebuff || 0) + 2);
      addFloat(tgt.col, tgt.row, "ARM! NO NADE", "#ff9b3b");
    }
    return finalDmg;
  }
"""
    t = patch(t, "function getWeaponClassRange(", "  function assignSquadCrushes(", helpers + "  function assignSquadCrushes(", "tactics: add Weapon Flaws, Faction Loadouts, Class Ranges, Morale Dice & Body Part table")

    # 3. Use pickFactionWeapon inside buildMemberProfile & stop gun dmg inflation on level-up!
    t = patch(
        t,
        "const w = pickFactionWeapon(facId,",
        '    const w = pickBudgetItem(["sniper", "gun"], Math.max(45, Math.round(maxB * 0.58)));\n    const m = pickBudgetItem(["melee"], Math.max(20, Math.round(maxB * 0.25)));',
        '    const w = pickFactionWeapon(facId, ["sniper", "gun"], Math.max(55, Math.round(maxB * 0.65)));\n    const m = pickFactionWeapon(facId, ["melee"], Math.max(25, Math.round(maxB * 0.35)));',
        "tactics: equip faction-themed starting weapons & flaws",
    )
    t = patch(
        t,
        "jamTurns: 0, legCrippled: 0, armCrippled: 0,",
        "scared: 0, scaredStacks: 0,",
        "scared: 0, scaredStacks: 0, jamTurns: 0, legCrippled: 0, armCrippled: 0,",
        "tactics: initialize jamTurns, legCrippled & armCrippled on units",
    )
    # Remove flat gun dmg scaling on level-up (keep melee/stat-based & encourage upcycling!)
    t = patch(
        t,
        "/* weapon dmg stays fixed; upcycle gear */",
        "if (u.level % 2 === 0) u.dmgBonus = Math.min(7, (u.dmgBonus || 0) + 1);",
        "/* weapon dmg stays fixed; upcycle gear */\n        if (u.level % 4 === 0) u.dmgBonus = Math.min(3, (u.dmgBonus || 0) + 1);",
        "tactics: curb level dmg bloat to encourage weapon upcycling",
    )

    # Set feral beast poseHeight = 3 (3/7 tall) in spawnSquad!
    t = patch(
        t,
        'pose: "standing", poseHeight: prof.isFeral ? 3 : 6,',
        'pose: "standing", poseHeight: 6,',
        'pose: "standing", poseHeight: prof.isFeral ? 3 : 6,',
        "tactics: feral beasts occupy 3/7 height for LoS",
    )

    # 4. Pose Range Penalties (-2 Crouch, -3 Prone, cancelled on High Ground!) inside calcEffMaxRange!
    old_eff_r = 'const calcEffMaxRange = (u, tz) => u.isFeral ? 1 : Math.min(curWeather?.visCap || 99, Math.round(((u.weapon?.range || 1) * RANGE_MULT)) + Math.max(0, tAt(u.col, u.row).z - tz) * 3);'
    new_eff_r = """const calcEffMaxRange = (u, tz) => {
    if (u.isFeral || !u.weapon) return 1;
    const sz = tAt(u.col, u.row).z;
    const baseR = getWeaponClassRange(u.weapon);
    const highGround = sz >= (tz + 2);
    const pPen = highGround ? 0 : ((u.pose === "prone" || u.pose === "crawling") ? -3 : u.pose === "crouching" ? -2 : 0);
    const elevBonus = Math.max(0, sz - tz) * 2;
    return Math.max(2, Math.min(curWeather?.visCap || 99, baseR + pPen + elevBonus));
  };"""
    t = patch(t, "const pPen = highGround ?", old_eff_r, new_eff_r, "tactics: class-based weapon ranges + crouch(-2)/prone(-3) w/ high-ground override")

    # Apply weapon flaw aim pen + mag penalty on spawn + legCrippled/armCrippled/jamTurns ticks!
    t = patch(
        t,
        "const _flAim = u.weapon?.flaw?.aimPen || 0;",
        "const _uCrushBoost =",
        "const _flAim = u.weapon?.flaw?.aimPen || 0;\n    const _uCrushBoost =",
        "tactics: read weapon flaw aim penalty in calcShotOdds",
    )
    t = patch(
        t,
        "- _flAim - _exposedPen",
        "- 2 - (u.movedThisTurn ? 3 : 0)",
        "- 2 - _flAim - (u.movedThisTurn ? 3 : 0)",
        "tactics: subtract weapon flaw aimPen in calcShotOdds",
    )
    t = patch(
        t,
        "const _legMult = (u.legCrippled > 0) ? 0.5 : 1;",
        "u.movedThisTurn = false; u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult));",
        "if (u.jamTurns > 0) { u.jamTurns--; if (u.jamTurns === 0) addFloat(u.col, u.row, 'UNJAMMED!', '#52ff96'); }\n      if (u.legCrippled > 0) u.legCrippled--;\n      if (u.armCrippled > 0) u.armCrippled--;\n      const _legMult = (u.legCrippled > 0) ? 0.5 : 1;\n      u.movedThisTurn = false; u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult * _legMult));",
        "tactics: tick jamTurns, legCrippled & armCrippled each turn",
    )
    # Block grenades when arm is crippled!
    t = patch(
        t,
        "if (u.armCrippled > 0)",
        'if (!nade || u.nadeUses <= 0 || !u.canMoveOrNade || (u.nadeCooldown || 0) > 0) {',
        'if (u.armCrippled > 0) { addFloat(u.col, u.row, "ARM CRIPPLED!", "#d82d22"); return; }\n    if (!nade || u.nadeUses <= 0 || !u.canMoveOrNade || (u.nadeCooldown || 0) > 0) {',
        "tactics: arm cripple prevents grenade throws",
    )
    # Show JAM / LEG / ARM pills on unit card + disable Shoot button when jammed!
    t = patch(
        t,
        "if (sel.jamTurns > 0)",
        'if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);',
        'if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);\n      if (sel.jamTurns > 0) tags.push(`<span class="st-tag bad">JAMMED (${sel.jamTurns}T)</span>`);\n      if (sel.legCrippled > 0) tags.push(`<span class="st-tag bad">LEG CRIPPLE</span>`);\n      if (sel.armCrippled > 0) tags.push(`<span class="st-tag bad">ARM NO-NADE</span>`);',
        "tactics: show JAM / LEG / ARM badges on unit card",
    )
    t = patch(
        t,
        'sel.weapon?.flaw ? ` [${sel.weapon.flaw.label}]` : ""',
        'gl(sel.weapon, sel.weapon ? `(${sel.ammo}/${sel.maxAmmo})` : "")',
        'gl(sel.weapon, sel.weapon ? `(${sel.ammo}/${sel.maxAmmo})${sel.weapon.flaw ? ` [${sel.weapon.flaw.label}]` : ""}` : "")',
        "tactics: display weapon hindrance flaw on unit card",
    )

    # 5. Gun Jams in bad weather + Morale Dice + Body Part Hit + Corpse Actual Weapon Drops + Upcycling!
    jam_check = """    const _badWx = !!(curWeather && (curWeather.isWet || curWeather.isSnow || curWeather.id === "sandstorm"));
    const _jamChance = (_badWx ? 0.08 : 0.02) + (u.weapon?.flaw?.jamAdd || 0);
    if (d > 1 && !_isHook && Math.random() < _jamChance) {
      u.jamTurns = 1 + ((Math.random() * 4) | 0);
      u.canAttack = false;
      simRecStat("jams", 1);
      addFloat(u.col, u.row, `JAMMED! (${u.jamTurns}T)`, "#ff9b3b");
      pushFeed(`${u.name}'s ${u.weapon.display_name} JAMMED (${u.jamTurns} turns)! Loot a body or use melee/nade.`, "#ff9b3b");
      checkWin(); refreshMaybe(); return;
    }"""
    t = patch(t, "u.jamTurns = 1 + ((Math.random() * 4)", '    if (tgt && tgt.side !== u.side && coverBonus(tgt.col, tgt.row, u.col, u.row) === 0)', jam_check + '\n    if (tgt && tgt.side !== u.side && coverBonus(tgt.col, tgt.row, u.col, u.row) === 0)', "tactics: bad-weather 1d4 gun jams")

    # Apply Morale bonus + Body Part Hit on single-shot & cone attacks!
    old_single_hit = """        fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
          damageUnit(tgt, u.weapon.damage + (u.dmgBonus || 0), u.name, u.weapon.display_name, u.colHex, u, "Bullet");
          if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
          checkWin(); refreshMaybe();
        }, pk);"""
    new_single_hit = """        const _part = rollBodyPart(u._aiCallPart || (u.side === activeSide && isHumanTurn() ? calledBodyPart : "auto"), u, tgt, o);
        u._aiCallPart = null;
        if (_part === "miss") {
          fireTracer(u.col, u.row, tc, tr, "#aaa", () => { addFloat(tc, tr, "CALLED MISS", "#f2ede2"); checkWin(); refreshMaybe(); }, pk);
        } else {
          const _mor = getMoraleBonus(u, o.pct);
          let _totD = Math.max(2, (u.weapon.damage + (u.dmgBonus || 0) + _mor.dmg));
          fireTracer(u.col, u.row, tc, tr, u.colHex, () => {
            _totD = applyBodyPartEffect(_part, tgt, u, _totD);
            damageUnit(tgt, _totD, u.name, u.weapon.display_name, u.colHex, u, "Bullet");
            if (u.weapon.knockback) applyKnockback(tgt, u.col, u.row);
            checkWin(); refreshMaybe();
          }, pk);
        }"""
    t = patch(t, "const _part = rollBodyPart(", old_single_hit, new_single_hit, "tactics: apply Morale Dice & Body Part table to gunshots")

    # Corpse Actual Weapon Drops on death + Upcycling & Jam Clear inside checkCorpseLoot!
    drop_loot_hook = """  function dropUnitLoadoutToHex(u) {
    if (!u || u.isFeral) return;
    const t = tAt(u.col, u.row);
    if (!t) return;
    t.droppedLoot = t.droppedLoot || [];
    if (u.weapon && (u.weapon.damage || 0) > 2) t.droppedLoot.push(cloneObj(u.weapon));
    if (u.melee) t.droppedLoot.push(cloneObj(u.melee));
    if (u.nade && u.nadeUses > 0) t.droppedLoot.push(cloneObj(u.nade));
    for (let i = 0; i < 3; i++) if (u.items && u.items[i] && u.itemUses[i] > 0) t.droppedLoot.push(cloneObj(u.items[i]));
  }
"""
    t = patch(t, "function dropUnitLoadoutToHex(", "  function checkCorpseLoot(looter) {", drop_loot_hook + "  function checkCorpseLoot(looter) {", "tactics: drop actual equipped weapons/items when units die")

    t = patch(
        t,
        "dropUnitLoadoutToHex(u); invalidateReach();",
        "u.downed = 0; u.hp = 0; invalidateReach();",
        "u.downed = 0; u.hp = 0; dropUnitLoadoutToHex(u); invalidateReach();",
        "tactics: drop corpse inventory on execution / 2-revive death",
    )
    t = patch(
        t,
        "dropUnitLoadoutToHex(u);\n        shake = Math.max(shake, 6);",
        "u.downed = 0; u.hp = 0; invalidateReach();",
        "u.downed = 0; u.hp = 0; dropUnitLoadoutToHex(u); invalidateReach();",
        "tactics: drop corpse inventory on fatal 2/2 cap",
    )

    # Clear jam + Upcycle better/flawless weapons from nearby corpse drops inside checkCorpseLoot!
    upcycle_loot = """    if (!looter || looter.hp <= 0) return;
    if (looter.jamTurns > 0 && units.some((c) => c.side !== looter.side && c.hp <= 0 && hexDist(looter.col, looter.row, c.col, c.row) <= 1)) {
      looter.jamTurns = 0;
      addFloat(looter.col, looter.row, "LOOT UNJAMMED!", "#52ff96");
      pushFeed(`${looter.name} cleared weapon jam stripping a fallen foe!`, "#52ff96");
    }
    if (!looter.isFeral && W && W.scoreWeaponForUnit) {
      for (const nb of [{ col: looter.col, row: looter.row }].concat(hexNeighbors(looter.col, looter.row))) {
        const dt = tAt(nb.col, nb.row);
        if (!dt || !dt.droppedLoot || !dt.droppedLoot.length) continue;
        for (let di = dt.droppedLoot.length - 1; di >= 0; di--) {
          const item = dt.droppedLoot[di];
          if (item.role === "sniper" || item.role === "gun") {
            if (W.scoreWeaponForUnit(item, looter) > W.scoreWeaponForUnit(looter.weapon, looter) + 3) {
              const old = looter.weapon; looter.weapon = item; dt.droppedLoot.splice(di, 1);
              if (old) dt.droppedLoot.push(old);
              looter.jamTurns = 0;
              simRecStat("upcycles", 1);
              addFloat(looter.col, looter.row, `UPCYCLED ${N.shortItemLabel(item.display_name)}!`, "#d9ff3b");
              pushFeed(`${looter.name} swapped to ${item.display_name}${item.flaw ? ` (${item.flaw.label})` : ""}!`, "#d9ff3b");
            }
          } else if ((item.role === "heal" || item.role === "vice") && looter.items.includes(null)) {
            const es = looter.items.indexOf(null);
            looter.items[es] = item; looter.itemUses[es] = 1; dt.droppedLoot.splice(di, 1);
            simRecStat("upcycles", 1);
          }
        }
      }
    }"""
    t = patch(t, "LOOT UNJAMMED!", "  function checkCorpseLoot(looter) {\n    if (!looter || (!simActive && looter.side !== 0 && mode === \"crawl\")) return;", "  function checkCorpseLoot(looter) {\n" + upcycle_loot, "tactics: corpse loot unjams weapons & upcycles superior/clean guns mid-fight")

    # Also auto-drop gear when a downed unit bleeds out at start of turn
    t = patch(
        t,
        "dropUnitLoadoutToHex(u); pushFeed(`${u.name} bled out!`",
        'if (--u.downed === 0) pushFeed(`${u.name} bled out!`, "#d82d22");',
        'if (--u.downed === 0) { dropUnitLoadoutToHex(u); pushFeed(`${u.name} bled out!`, "#d82d22"); }',
        "tactics: bleedout drops unit gear onto hex",
    )

    # 6. Feed `threatened`, `isJammed`, `hasLootDrop` into scoreCombatTile & wire [B] Called Shot button!
    t = patch(
        t,
        "threatened:",
        "          isZipline: !!t.ziplineTo,",
        "          isZipline: !!t.ziplineTo,\n          isJammed: (u.jamTurns || 0) > 0,\n          hasLootDrop: !!(t.droppedLoot && t.droppedLoot.length),\n          threatened: foes.some((f) => f.hp > 0 && hexDist(nd.col, nd.row, f.col, f.row) <= calcEffMaxRange(f, t.z) && hasLoS(f.col, f.row, nd.col, nd.row)),",
        "tactics: feed threatened, isJammed & hasLootDrop into AI weights",
    )
    t = patch(
        t,
        'id="btn-aim-part"',
        'document.getElementById("btn-snap-toggle")?.addEventListener',
        'const _PART_ORDER = ["auto", "head", "hand", "legs", "arm"];\n  document.getElementById("btn-aim-part")?.addEventListener("click", () => { calledBodyPart = _PART_ORDER[(_PART_ORDER.indexOf(calledBodyPart) + 1) % _PART_ORDER.length]; const ab = document.getElementById("btn-aim-part"); if (ab) ab.textContent = `AIM: ${calledBodyPart.toUpperCase()}`; });\n  document.getElementById("btn-snap-toggle")?.addEventListener',
        "tactics: wire [B] Called Shot body-part cycler",
    )
    t = patch(
        t,
        'if (k === "b")',
        'if (k === "p" && isHumanTurn()) cycleUnitPose(getActiveUnit());',
        'if (k === "p" && isHumanTurn()) cycleUnitPose(getActiveUnit());\n    if (k === "b") document.getElementById("btn-aim-part")?.click();',
        "tactics: bind [B] hotkey to Called Shot body part",
    )

    # Relax stagnant camp punishment slightly so marching units aren't nagged on turn 2
    t = patch(
        t,
        "if (u.campTurns >= 3)",
        "if (u.campTurns >= 2) {",
        "if (u.campTurns >= 3) {",
        "tactics: raise per-unit camp penalty threshold 2 -> 3 turns",
    )

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, DIR / "js" / "ai_weights.js", DIR / "js" / "sim_runner.js"):
        if not fp.exists():
            continue
        try:
            res = subprocess.run(["node", "--check", str(fp)], capture_output=True, text=True, timeout=10)
            if res.returncode == 0:
                print(f"[PASS] node --check {fp.name} -> ZERO ERRORS")
            else:
                print(f"[FAIL] node --check {fp.name}:\n{res.stderr}")
        except FileNotFoundError:
            pass


if __name__ == "__main__":
    patch_index()
    patch_tactics()
    print("\nDONE! Run Watch 10 Live Matches and watch zero 0-shot draws, real Upcycles/Jams/Headshots/Cripples & readable comic floats!")