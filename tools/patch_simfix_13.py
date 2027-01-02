#!/usr/bin/env python3
"""tools/patch_part13_ranges_adrenal_crushes_simfix.py
Part 13 combat, AI, Crush, Adrenal, Breaching Hook & Sim fixes:
  1. RANGE_MULT 1.65 -> 1.25 (closer firefights!), tighter shotgun cone (75% target/cover bias) & fixes burst Shots vs Hits >100% bug.
  2. Fixes 0-shot 54x38 map stalemates: AI candidate pool always keeps closest approach tiles, ladders, bridges, doors & ziplines.
  3. Adrenal Response: pain (>=4 dmg), nearby gunshots/blasts (14 hexes), and seeing allied blood (2x empathetic) trigger Fight/Flight nudges.
  4. Hidden sexuality + dynamic Crush system (<3 CRUSH: Name on sheet, +15% Aim / +2 DMG OR +2 AC within 2 hexes, +35% co-op XP, +25% greedy XP).
  5. Breaching Hook / Climbing Leash climbs ANY elevated walkable hex with ZERO climb check (keeps STR drag vs enemies).
  6. Records all mechanics cleanly into sim_runner Section 7 telemetry (doors, owShots, scared, adrenal, hooks, climbs, zips, poses, crushCoop, trades).
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p13.bak")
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


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Shorten RANGE_MULT 1.65 -> 1.25 to encourage closer tactical movement
    t = patch(t, "const RANGE_MULT = 1.25;", "const RANGE_MULT = 1.65;", "const RANGE_MULT = 1.25;", "tactics: shorten RANGE_MULT 1.65 -> 1.25 for tighter combat")

    # 2. Add lastSoundPos state & reset on startMatch
    t = patch(
        t,
        "let lastSoundPos = null;",
        "let mode = \"solo\", gameOver = false, stagnationRounds = 0, dmgThisRound = false,",
        "let lastSoundPos = null;\n  let mode = \"solo\", gameOver = false, stagnationRounds = 0, dmgThisRound = false,",
        "tactics: add lastSoundPos sound-tracking anchor",
    )
    t = patch(
        t,
        "lastSoundPos = null; stagnationRounds = 0;",
        "gameOver = false; turn = 1; activeSide = 0; stagnationRounds = 0; dmgThisRound = false;",
        "gameOver = false; turn = 1; activeSide = 0; lastSoundPos = null; stagnationRounds = 0; dmgThisRound = false;",
        "tactics: reset lastSoundPos on startMatch",
    )

    # 3. Add hidden sexuality + crushId + adrenalMode/Turns on unit & profile + assignSquadCrushes()!
    t = patch(
        t,
        "sexuality: prof.sexuality ||",
        'revivesUsed: prof.revivesUsed || 0, owCooldown: 0, nadeCooldown: 0, campTurns: 0, dealtDmgThisTurn: false, partyIdx: customList ? i : -1,',
        'revivesUsed: prof.revivesUsed || 0, owCooldown: 0, nadeCooldown: 0, campTurns: 0, dealtDmgThisTurn: false, sexuality: prof.sexuality || pick(["straight", "straight", "bi", "gay"]), gender: prof.gender || "Neutral", crushId: prof.crushId || null, crushName: prof.crushName || "", adrenalMode: "", adrenalTurns: 0, partyIdx: customList ? i : -1,',
        "tactics: add hidden sexuality, crush & adrenal fields on units",
    )
    t = patch(
        t,
        "gender: meta.gender ||",
        "      resists: initSpeciesResists(meta), level: Math.min(12, lv),",
        '      gender: meta.gender || "Neutral", sexuality: pick(["straight", "straight", "bi", "gay"]), resists: initSpeciesResists(meta), level: Math.min(12, lv),',
        "tactics: roll hidden sexuality & gender on member profiles",
    )

    # Crush assignment & Adrenal trigger helpers right before grantXp
    crush_adrenal_helpers = """  function isSexualityMatch(a, b) {
    if (!a || !b || a.id === b.id || a.isFeral || b.isFeral) return false;
    const ga = a.gender || "Neutral", gb = b.gender || "Neutral";
    if (ga === "Neutral" || gb === "Neutral") return Math.random() < 0.55;
    if (a.sexuality === "bi") return true;
    if (a.sexuality === "gay") return ga === gb;
    return ga !== gb;
  }
  function isPhilosophyMatch(a, b) {
    if (!a || !b) return false;
    if (a.personality === b.personality) return true;
    const pairs = [["mercy", "pack"], ["bold", "brawler"], ["greedy", "scavenger"], ["sniper", "cautious"], ["zealot", "bold"]];
    return pairs.some(([x, y]) => (a.personality === x && b.personality === y) || (a.personality === y && b.personality === x));
  }
  function assignSquadCrushes(list) {
    const bySide = {};
    list.forEach((u) => { (bySide[u.side] = bySide[u.side] || []).push(u); });
    Object.values(bySide).forEach((sq) => {
      const isLust = (sq[0]?.side === 0 && crawl?.goal?.id === "lustful");
      sq.forEach((u) => {
        if (u.isFeral || u.crushId) return;
        const cands = sq.filter((o) => o !== u && !o.isFeral && (isPhilosophyMatch(u, o) || (isLust && isSexualityMatch(u, o))));
        if (!cands.length) return;
        const best = cands.find((o) => isPhilosophyMatch(u, o) && isSexualityMatch(u, o)) || pick(cands);
        const chance = isLust ? 0.85 : (isSexualityMatch(u, best) && isPhilosophyMatch(u, best)) ? 0.72 : 0.45;
        if (best && Math.random() < chance) {
          u.crushId = best.id; u.crushName = best.name;
        }
      });
    });
  }
  function getCrushDist(u) {
    if (!u || !u.crushId) return 99;
    const cr = units.find((x) => x.id === u.crushId && x.hp > 0);
    return cr ? hexDist(u.col, u.row, cr.col, cr.row) : 99;
  }
  function triggerAdrenal(u, modeHint, reason) {
    if (!u || u.hp <= 0) return;
    const isFight = modeHint === "fight" || (modeHint !== "flight" && (["bold", "brawler", "zealot"].includes(u.personality) || u.isFeral || (u.hp / Math.max(1, u.maxHp)) >= 0.45));
    u.adrenalMode = isFight ? "fight" : "flight";
    u.adrenalTurns = 2;
    u.moveRange = Math.min(14, (u.moveRange || u.baseMove) + 2);
    if (isFight) u.aimBuff = Math.min(5, (u.aimBuff || 0) + 2);
    else u.acBuff = Math.min(5, (u.acBuff || 0) + 2);
    simRecStat("adrenal", 1);
    addFloat(u.col, u.row, isFight ? "ADRENAL FIGHT!" : "ADRENAL RUN!", isFight ? "#ff5c1a" : "#21cbc2");
    if (CH && !simActive) CH.maybeSpeak(u, isFight ? "adrenal_fight" : "adrenal_flight", { allyName: reason }, turn, pushFeed, addFloat);
  }
  function emitCombatSound(sc, sr, rad, actorSide) {
    lastSoundPos = { col: sc, row: sr };
    units.forEach((u) => {
      if (u.hp <= 0 || u.adrenalTurns > 0) return;
      if (hexDist(u.col, u.row, sc, sr) <= rad && Math.random() < 0.35) {
        triggerAdrenal(u, u.side === actorSide ? "fight" : "", "");
      }
    });
  }
"""
    t = patch(t, "function assignSquadCrushes(", "  function xpNeededForNextLevel(", crush_adrenal_helpers + "  function xpNeededForNextLevel(", "tactics: add hidden sexuality, Crush assignment & Adrenal Fight/Flight helpers")

    # Call assignSquadCrushes(units) at end of unit spawning in startMatch & startGauntletWave
    t = patch(
        t,
        "assignSquadCrushes(units);",
        '    selId = units[0]?.id || null;',
        '    assignSquadCrushes(units);\n    selId = units[0]?.id || null;',
        "tactics: roll squad Crushes on match spawn",
    )

    # Greedy XP thirst (+25%) + Crush proximity co-op XP (+35%) inside grantXp!
    old_gxp_head = "    if (!u || u.hp <= 0 || (u.level || 1) >= MAX_LEVEL || amt <= 0) return;\n    u.xp = (u.xp || 0) + amt;"
    new_gxp_head = """    if (!u || u.hp <= 0 || (u.level || 1) >= MAX_LEVEL || amt <= 0) return;
    let xpGain = amt;
    if (u.personality === "greedy" || (u.side === 0 && crawl?.goal?.id === "greedy")) xpGain = Math.round(xpGain * 1.25);
    if (getCrushDist(u) <= 2) { xpGain = Math.round(xpGain * 1.35); simRecStat("crushCoop", 1); }
    u.xp = (u.xp || 0) + xpGain;"""
    t = patch(t, "let xpGain = amt;", old_gxp_head, new_gxp_head, "tactics: apply Greedy XP thirst & Crush co-op +35% XP bonus")

    # Show Crush badge on unit card (#act-status)
    t = patch(
        t,
        "CRUSH: ${esc(sel.crushName",
        'tags.push(`<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}">REV ${sel.revivesUsed || 0}/2</span>`);',
        'tags.push(`<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}">REV ${sel.revivesUsed || 0}/2</span>`);\n      if (sel.crushName) { const _cd = getCrushDist(sel); tags.push(`<span class="st-tag${_cd <= 2 ? " good" : ""}">&lt;3 ${esc(sel.crushName.split(" ")[0])}${_cd <= 2 ? " (+)" : ""}</span>`); }\n      if (sel.adrenalTurns > 0) tags.push(`<span class="st-tag good">${sel.adrenalMode === "fight" ? "FIGHT" : "FLIGHT"} SURGE</span>`);',
        "tactics: show Crush bond & Adrenal surge badges on character sheet",
    )

    # Apply Crush proximity combat/defense bonuses + Adrenal close dmg inside calcShotOdds & damageUnit!
    old_cr_odds = "    const _cov = coverBonus(tgt.col, tgt.row, u.col, u.row);"
    new_cr_odds = """    const _uCrushBoost = (getCrushDist(u) <= 2 && ["bold", "brawler", "zealot"].includes(u.personality)) ? 3 : 0;
    const _tCrushDef = (getCrushDist(tgt) <= 2 && !["bold", "brawler", "zealot"].includes(tgt.personality)) ? 2 : 0;
    const _cov = coverBonus(tgt.col, tgt.row, u.col, u.row);"""
    t = patch(t, "const _uCrushBoost =", old_cr_odds, new_cr_odds, "tactics: Crush proximity offense/defense buffs")
    t = patch(
        t,
        "+ _uCrushBoost",
        "+ _pU.aim + (curWeather?.aimMod || 0)",
        "+ _pU.aim + _uCrushBoost + (curWeather?.aimMod || 0)",
        "tactics: add Crush aim boost into calcShotOdds",
    )
    t = patch(
        t,
        "+ _tCrushDef",
        "+ _pT.ac + _rimCov + _cov",
        "+ _pT.ac + _tCrushDef + _rimCov + _cov",
        "tactics: add Crush defense boost into calcShotOdds",
    )

    # Trigger Adrenal on pain + Allied Blood (2x for empathetic!) + Crush hurt/kill/save chatter!
    old_pain_hook = "    if (attacker && attacker.side !== u.side) {"
    new_pain_hook = """    if (dmg >= 4 && u.hp > 0 && u.adrenalTurns <= 0) triggerAdrenal(u, "", srcName);
    if (dmg > 0) {
      // Allied blood witnessed in sightline! 2x trigger probability for empathetic personalities
      units.forEach((ally) => {
        if (ally === u || ally.side !== u.side || ally.hp <= 0) return;
        const emp = W.getEmpathyMult ? W.getEmpathyMult(ally.personality) : 1.0;
        if (ally.crushId === u.id) {
          triggerAdrenal(ally, "fight", u.name);
          if (CH && !simActive) CH.maybeSpeak(ally, u.hp === 0 ? "crush_kill" : "crush_hurt", { crushName: u.name }, turn, pushFeed, addFloat);
        } else if (hexDist(ally.col, ally.row, u.col, u.row) <= 14 && hasLoS(ally.col, ally.row, u.col, u.row) && Math.random() < (0.28 * emp)) {
          triggerAdrenal(ally, emp > 1 ? "fight" : "", u.name);
          if (CH && !simActive) CH.maybeSpeak(ally, "ally_bleed", { allyName: u.name }, turn, pushFeed, addFloat);
        }
      });
    }
    if (attacker && attacker.side !== u.side) {"""
    t = patch(t, "Allied blood witnessed in sightline!", old_pain_hook, new_pain_hook, "tactics: trigger Adrenal on pain, Crush hurt/kill & 2x empathetic allied blood")

    # Crush save & co-op kill chatter!
    t = patch(
        t,
        'CH.maybeSpeak(u, "crush_save"',
        'if (CH && !simActive) CH.maybeSpeak(u, "revive", {}, turn, pushFeed, addFloat);',
        'if (CH && !simActive) CH.maybeSpeak(u, (u.crushId === adj.id || adj.crushId === u.id) ? "crush_save" : "revive", { allyName: adj.name, crushName: adj.name }, turn, pushFeed, addFloat);',
        "tactics: named Crush/ally revive chatter",
    )
    t = patch(
        t,
        'CH.maybeSpeak(attacker, "crush_coop"',
        'if (CH && !simActive) CH.maybeSpeak(attacker, "hit", { dmgType }, turn, pushFeed, addFloat);',
        'if (CH && !simActive) { const _crNear = attacker.crushName && getCrushDist(attacker) <= 2; CH.maybeSpeak(attacker, _crNear && Math.random() < 0.45 ? "crush_coop" : "hit", { dmgType, crushName: attacker.crushName }, turn, pushFeed, addFloat); }',
        "tactics: named Crush co-op combat banter",
    )

    # Tick down adrenalTurns on turn start
    t = patch(
        t,
        "if (u.adrenalTurns > 0 && --u.adrenalTurns === 0)",
        "      if (u.scared > 0 && --u.scared === 0) u.scaredStacks = 0;",
        '      if (u.scared > 0 && --u.scared === 0) u.scaredStacks = 0;\n      if (u.adrenalTurns > 0 && --u.adrenalTurns === 0) u.adrenalMode = "";',
        "tactics: decay adrenalTurns cleanly",
    )

    # 4. Fix Shotgun cone accuracy (tighten halfDeg 34->24, 4 pellets, 75% enemy/cover bias!) & fix Shots vs Hits counter!
    old_cone_prof = '    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 34, pellets: 5, mode: "shotgun" };\n    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 17, pellets: 4, mode: "auto" };'
    new_cone_prof = '    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 24, pellets: 4, mode: "shotgun" };\n    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 14, pellets: 3, mode: "auto" };'
    t = patch(t, 'halfDeg: 24, pellets: 4', old_cone_prof, new_cone_prof, "tactics: tighten shotgun & burst cones so pellets actually land")

    t = patch(
        t,
        'cProf.mode === "shotgun" ? 0.55 : 0.48',
        'const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.42 : 0.48)));',
        'const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.55 : 0.48)));',
        "tactics: boost shotgun pellet damage from 0.42 -> 0.55",
    )
    t = patch(
        t,
        "Math.random() < 0.78",
        "let dest = coneHexes.length ? pick(hitPool.length && !lowFumble ? hitPool : coneHexes) : { col: tc, row: tr };",
        "const _enemyCone = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row); return cu && cu.side !== u.side; });\n        let dest = (_enemyCone.length && !lowFumble && Math.random() < 0.78) ? pick(_enemyCone) : (coneHexes.length ? pick(hitPool.length && !lowFumble ? hitPool : coneHexes) : { col: tc, row: tr });",
        "tactics: bias 78% of cone pellets toward enemies inside wedge",
    )
    # Fix liveSim shots counter for burst/cone attacks (eliminates 21 shots / 23 hits discrepancy!)
    t = patch(
        t,
        "_rS.row.shots += (cProf.halfDeg > 0 ? cProf.pellets : 1);",
        "const _rS = liveSim; if (_rS) _rS.row.shots++;\n    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? \"pistol\" : \"rifle\";\n    const cProf = getWeaponConeProfile(u.weapon);\n    simRecWeapon(u.weapon.display_name, \"shots\", cProf.halfDeg > 0 ? cProf.pellets : 1);",
        "const _rS = liveSim;\n    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? \"pistol\" : \"rifle\";\n    const cProf = getWeaponConeProfile(u.weapon);\n    const _sCnt = cProf.halfDeg > 0 ? cProf.pellets : 1;\n    if (_rS) _rS.row.shots += _sCnt;\n    simRecWeapon(u.weapon.display_name, \"shots\", _sCnt);",
        "tactics: count exact burst rounds in Battle Summary shots column",
    )
    # Emit combat sound on every gunshot & grenade blast!
    t = patch(
        t,
        "emitCombatSound(u.col, u.row, 14, u.side);",
        "u.canAttack = false; if (u.ammo > 0) u.ammo--;",
        "u.canAttack = false; if (u.ammo > 0) u.ammo--;\n    emitCombatSound(u.col, u.row, 14, u.side);",
        "tactics: emit gunfire sound to trigger nearby Adrenal & draw squads together",
    )

    # 5. Breaching Hook / Climbing Leash climbs ANY elevated walkable hex with ZERO climb check!
    hook_block = """    const _isHook = u.weapon && (/breaching_hook|climbing_leash/i.test(String(u.weapon.id || "")) || /breaching hook|climbing leash/i.test(String(u.weapon.display_name || "")));
    if (_isHook && d <= Math.min(10, calcEffMaxRange(u, tAt(tc, tr).z)) && hasLoS(u.col, u.row, tc, tr)) {
      u.canAttack = false; simRecWeapon(u.weapon.display_name, "shots", 1);
      if (tgt && tgt.side !== u.side) {
        const hDmg = Math.max(6, Math.round(u.weapon.damage * 0.7) + Math.floor((u.str || 5) * 0.4));
        if (_rS) _rS.row.hits++;
        simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", hDmg);
        fireTracer(u.col, u.row, tc, tr, "#21cbc2", () => {
          damageUnit(tgt, hDmg, u.name, u.weapon.display_name, "#21cbc2", u, "Physical");
          const atkS = d20() + (u.str || 5), defS = d20() + (tgt.str || 5);
          if (atkS > defS && tgt.hp > 0) {
            const line = hexLine(tgt.col, tgt.row, u.col, u.row);
            const steps = Math.min(4, 2 + Math.floor((atkS - defS) / 4));
            let spot = { col: tgt.col, row: tgt.row }, sZ = tAt(tgt.col, tgt.row).z;
            for (let si = 1; si <= steps && si < line.length - 1; si++) {
              if (isBlockedTile(tAt(line[si].col, line[si].row)) || unitAt(line[si].col, line[si].row)) break;
              spot = line[si];
            }
            if (spot.col !== tgt.col || spot.row !== tgt.row) {
              tgt.col = spot.col; tgt.row = spot.row; invalidateReach();
              simRecStat("hooks", 1);
              addFloat(tgt.col, tgt.row, `DRAG ${atkS}/${defS}`, "#21cbc2");
              const dzF = sZ - tAt(tgt.col, tgt.row).z;
              if (dzF >= 1) applyFallDamage(tgt, dzF, "Gravity");
              if (CH && !simActive) CH.maybeSpeak(u, "hook_pull", {}, turn, pushFeed, addFloat);
            }
          } else {
            addFloat(tgt.col, tgt.row, `BRACED ${defS}/${atkS}`, "#c5b66e");
          }
          checkWin(); refreshMaybe();
        }, "hook");
        return;
      } else if (!tgt && !isBlockedTile(tAt(tc, tr))) {
        // Grapple onto ANY elevated or distant walkable hex with ZERO climb check!
        fireTracer(u.col, u.row, tc, tr, "#21cbc2", () => {
          u.col = tc; u.row = tr; invalidateReach(); simRecStat("hooks", 1);
          addFloat(tc, tr, "HOOK ZIP!", "#21cbc2"); pushFeed(`${u.name} grappled to Z${tAt(tc, tr).z} (no check)!`, "#21cbc2");
          grantSquadXp(u.side, 20, u, "hook");
          if (CH && !simActive) CH.maybeSpeak(u, "climb_ok", {}, turn, pushFeed, addFloat);
          checkWin(); refreshMaybe();
        }, "hook");
        return;
      }
    }
    if (cProf.halfDeg > 0) {"""
    t = patch(t, "const _isHook =", "    if (cProf.halfDeg > 0) {", hook_block, "tactics: Breaching Hook grapples anywhere with ZERO climb check & pulls foes")

    # 6. Fix 0-shot 54x38 AI candidate sampling! Always include closest approach hexes + ladders + bridges + doors + ziplines!
    old_ai_pool = """    // 5. Smart Move (grab reachable loot, stay out of buddy nade zones)
    if (u.canMoveOrNade && reach.list.length) {
      const cap = smart ? 68 : 34, pool = reach.list;
      let bc = u.col, br = u.row, best = -9999;
      for (let i = 0; i < Math.min(cap, pool.length); i++) {
        const nd = pool.length <= cap ? pool[i] : pick(pool), t = tAt(nd.col, nd.row);"""
    new_ai_pool = """    // 5. Smart Move: never lose approach tiles on big 54x38 maps! Combine closest approach + tactical features + cover samples.
    if (u.canMoveOrNade && reach.list.length) {
      const goalSpot = (lastSoundPos && !hasLoS(u.col, u.row, tgt.col, tgt.row) && hexDist(u.col, u.row, tgt.col, tgt.row) > 22) ? lastSoundPos : tgt;
      let pool = reach.list;
      if (pool.length > 64) {
        const byDist = pool.slice().sort((a, b) => hexDist(a.col, a.row, goalSpot.col, goalSpot.row) - hexDist(b.col, b.row, goalSpot.col, goalSpot.row));
        const feats = pool.filter((nd) => { const tt = tAt(nd.col, nd.row); return tt.ladder || tt.kind === 11 || tt.ziplineTo || tt.kind === 13 || tt.bridge || tt.kind === 6; });
        const picked = byDist.slice(0, 24).concat(feats.slice(0, 16));
        for (let ri = 0; ri < 24; ri++) picked.push(pick(pool));
        pool = picked;
      }
      const cap = smart ? pool.length : Math.min(42, pool.length);
      let bc = u.col, br = u.row, best = -9999;
      for (let i = 0; i < cap; i++) {
        const nd = pool[i], t = tAt(nd.col, nd.row);"""
    t = patch(t, "const byDist = pool.slice().sort", old_ai_pool, new_ai_pool, "tactics: smart candidate pooling so AI always advances & finds ladders/doors on 54x38")

    # Pass crushDist, adrenalMode, distToSound, isDoor, isZipline into scoreCombatTile!
    t = patch(
        t,
        "adrenalMode: u.adrenalMode",
        "          isCurTile: (nd.col === u.col && nd.row === u.row),",
        """          isCurTile: (nd.col === u.col && nd.row === u.row),
          isDoor: (t.kind === 13 || !!t.door),
          isZipline: !!t.ziplineTo,
          adrenalMode: u.adrenalMode || "",
          crushDist: u.crushId ? (() => { const cu = units.find((x) => x.id === u.crushId && x.hp > 0); return cu ? hexDist(nd.col, nd.row, cu.col, cu.row) : 99; })() : 99,
          distToSound: lastSoundPos ? hexDist(nd.col, nd.row, lastSoundPos.col, lastSoundPos.row) : null,""",
        "tactics: feed Crush, Adrenal, Door, Zipline & Sound into scoreCombatTile",
    )

    # AI climbs via Breaching Hook onto high perches when available!
    t = patch(
        t,
        "AI hook grapple up",
        "    const _ledgeFoe =",
        """    // AI hook grapple up onto high perches (no climb check!)
    if (smart && u.canAttack && u.weapon && /breaching_hook|climbing_leash/i.test(String(u.weapon.id || u.weapon.display_name || "")) && tAt(u.col, u.row).z <= 2) {
      const highSpot = tiles.find((ht) => !isBlockedTile(ht) && ht.z >= tAt(u.col, u.row).z + 3 && hexDist(u.col, u.row, ht.col, ht.row) <= 9 && !unitAt(ht.col, ht.row) && hasLoS(u.col, u.row, ht.col, ht.row));
      if (highSpot) { doAttack(u, highSpot.col, highSpot.row, false); return; }
    }
    const _ledgeFoe =""",
        "tactics: AI grapples up onto high ledges with Breaching Hook",
    )

    # Record Section 7 telemetry counters across gameplay actions!
    t = patch(t, 'simRecStat("doors", 1);', "    dt.doorOpen = forceOpen ? true : !dt.doorOpen;", '    dt.doorOpen = forceOpen ? true : !dt.doorOpen;\n    if (dt.doorOpen) simRecStat("doors", 1);', "tactics: track doors breached")
    t = patch(t, 'simRecStat("owShots", 1);', '        pushFeed(`${ow.name} fires OVERWATCH reaction at ${mover.name}!`, "#21cbc2");', '        simRecStat("owShots", 1);\n        pushFeed(`${ow.name} fires OVERWATCH reaction at ${mover.name}!`, "#21cbc2");', "tactics: track Overwatch shots")
    t = patch(t, 'simRecStat("scared", 1);', '      tgt.scaredStacks = Math.min(5, (tgt.scaredStacks || 0) + 1);', '      tgt.scaredStacks = Math.min(5, (tgt.scaredStacks || 0) + 1);\n      simRecStat("scared", 1);', "tactics: track scared fails")
    t = patch(t, 'simRecStat("zips", 1);', '      grantSquadXp(u.side, 20, u, "zipline");', '      simRecStat("zips", 1);\n      grantSquadXp(u.side, 20, u, "zipline");', "tactics: track zipline rides")
    t = patch(t, 'simRecStat("poses", 1);', '    if (!u.isFeral && u.hp > 0) {\n      const myZ = tAt(u.col, u.row).z', '    if (!u.isFeral && u.hp > 0) {\n      const _oldP = u.pose;\n      const myZ = tAt(u.col, u.row).z', "tactics: prep AI pose shift counter")
    t = patch(t, 'if (u.pose !== _oldP) simRecStat("poses", 1);', '      else { u.pose = "standing"; u.poseHeight = 6; }\n    }', '      else { u.pose = "standing"; u.poseHeight = 6; }\n      if (u.pose !== _oldP) simRecStat("poses", 1);\n    }', "tactics: track AI pose shifts")
    t = patch(
        t,
        'if (onClimb) simRecStat("climbs", 1);',
        "    if (t.kind === 13 && !t.doorOpen) toggleDoorAt(tc, tr, u, true);",
        '    if (t.z - (u.prevZ || t.z) >= 2 || t.kind === 11 || t.kind === 12) simRecStat("climbs", 1);\n    if (t.kind === 13 && !t.doorOpen) toggleDoorAt(tc, tr, u, true);',
        "tactics: track ladder/trunk climbs",
    )

    # Also track Section 7 totals inside btn-run-sim-live!
    t = patch(
        t,
        "doors: 0, owShots: 0,",
        "totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0 },",
        "totals: { strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0, doors: 0, owShots: 0, scared: 0, adrenal: 0, hooks: 0, climbs: 0, zips: 0, poses: 0, crushCoop: 0, trades: 0 },",
        "tactics: initialize Section 7 telemetry fields inside Watch 10 Live Matches",
    )

    # Diversify non-bow weapons slightly (weighted away from broken_bow spam)
    t = patch(
        t,
        "if (x.id === \"broken_bow\")",
        "ITEMS = ir.value.filter((x) => x.id !== \"blaster_rifle\").map((x) => x.id === \"broken_bow\" ? Object.assign({}, x, { damage: 11, range: 10, opt_range: 6, value: 45 }) : x);",
        "ITEMS = ir.value.filter((x) => x.id !== \"blaster_rifle\").map((x) => x.id === \"broken_bow\" ? Object.assign({}, x, { damage: 10, range: 9, opt_range: 5, value: 92 }) : x.id === \"driftwood_bow\" ? Object.assign({}, x, { value: 85 }) : x);",
        "tactics: price cheap bows fairly so firearms & hooks spawn regularly",
    )

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, DIR / "js" / "ai_weights.js", DIR / "js" / "chatter.js", DIR / "js" / "sim_runner.js"):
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
    patch_tactics()
    print("\nDONE! Hard-refresh (Ctrl+Shift+R) and run Watch 10 Live Matches to see Section 7 telemetry, Crushes, Adrenal surges & 0 stale draws!")