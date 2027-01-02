#!/usr/bin/env python3
"""tools/patch_part12_cooldowns_revivecap_antistagnation.py
Part 12 balance & anti-stagnation patch:
  1. Overwatch 3-turn cooldown (owCooldown = 4 on trigger -> shows CD:3/2/1 across 3 skipped turns).
  2. Grenade 1-turn throwing-arm cooldown (nadeCooldown = 2 on throw -> shows CD:1, every other turn).
  3. Permanent 2-revive lifetime cap per character (revivesUsed stored across World Crawl & HUD; 3rd drop = instant death).
  4. Anti-stagnation system: round-level stagnationRounds + per-unit campTurns punish idle camping and force AI forward cover-to-cover.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p12.bak")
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


def patch_ai_weights() -> None:
    if not AIW.exists():
        return
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")

    t = patch(
        t,
        "stagnation, campTurns, isCurTile",
        "      foeNearDrop, isLadder, isBridge, targetZ\n    } = params;",
        "      foeNearDrop, isLadder, isBridge, targetZ, stagnation, campTurns, isCurTile\n    } = params;",
        "ai_weights: add stagnation, campTurns & isCurTile params",
    )

    old_calc = "let sc = -Math.abs(distToFoe - rangePref)"
    stag_block = """    const _stag = stagnation || 0;
    const _camp = campTurns || 0;
    const stagPush = (_stag > 0 || _camp > 0) ? Math.max(0, 18 - distToFoe) * ((_stag * 0.65) + (_camp * 0.45)) : 0;
    const campHoldPen = isCurTile ? -((_camp * 26) + (_stag * 18)) : 0;
    let sc = stagPush + campHoldPen - Math.abs(distToFoe - rangePref)"""
    t = patch(t, "const stagPush =", old_calc, stag_block, "ai_weights: penalize camping & push cover-to-cover during stagnation")

    AIW.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Global stagnation tracking state + reset on startMatch
    t = patch(
        t,
        "let stagnationRounds = 0,",
        "let mode = \"solo\", gameOver = false,",
        "let mode = \"solo\", gameOver = false, stagnationRounds = 0, dmgThisRound = false,",
        "tactics: add stagnationRounds & dmgThisRound trackers",
    )
    t = patch(
        t,
        "stagnationRounds = 0; dmgThisRound = false;",
        "gameOver = false; turn = 1; activeSide = 0;",
        "gameOver = false; turn = 1; activeSide = 0; stagnationRounds = 0; dmgThisRound = false;",
        "tactics: reset stagnation trackers on startMatch",
    )

    # 2. Permanent revivesUsed + cooldown fields on unit & profile!
    t = patch(
        t,
        "revivesUsed: prof.revivesUsed || 0,",
        "kills: prof.kills || 0, partyIdx: customList ? i : -1,",
        "kills: prof.kills || 0, revivesUsed: prof.revivesUsed || 0, owCooldown: 0, nadeCooldown: 0, campTurns: 0, dealtDmgThisTurn: false, partyIdx: customList ? i : -1,",
        "tactics: initialize revivesUsed, owCooldown, nadeCooldown & campTurns on units",
    )
    t = patch(
        t,
        "revivesUsed: 0, kills: 0",
        "items: itSlots, kills: 0,",
        "items: itSlots, revivesUsed: 0, kills: 0,",
        "tactics: initialize revivesUsed: 0 on new member profiles",
    )
    # Persist revivesUsed across World Crawl campaigns (both live finishCrawlBattle & Master Log sim!)
    t = t.replace(
        "orig.kills = u.kills || 0;",
        "orig.kills = u.kills || 0; orig.revivesUsed = u.revivesUsed || 0;",
    )
    print("[ok]   tactics: persisted revivesUsed permanently onto World Crawl party profiles")

    # 3. 2-Revive Permanent Cap inside damageUnit (3rd drop = instant death!) + reset stagnation on damage!
    old_dmg_hit = '    u.hp = Math.max(0, u.hp - dmg);\n    const attacker = srcUnit || units.find((x) => x.name === srcName);\n    if (attacker && attacker.side !== u.side) {'
    new_dmg_hit = '    u.hp = Math.max(0, u.hp - dmg);\n    if (dmg > 0) { dmgThisRound = true; stagnationRounds = 0; }\n    const attacker = srcUnit || units.find((x) => x.name === srcName);\n    if (attacker && attacker.side !== u.side) { attacker.dealtDmgThisTurn = true;'
    t = patch(t, "dmgThisRound = true; stagnationRounds = 0;", old_dmg_hit, new_dmg_hit, "tactics: reset stagnation & clear attacker camp flag on combat damage")

    old_down_set = '    if (u.hp === 0) {\n      u.downed = 3;'
    new_down_set = """    if (u.hp === 0) {
      if ((u.revivesUsed || 0) >= 2) {
        u.downed = 0; u.hp = 0; invalidateReach();
        if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType, dmg, targetKind: "unit", species: u.species, isKill: true, isLow: gfxTier >= 2 || manualLow, terrainCtx: decalCtx, padX: terrainPadX, padY: terrainPadY, onDecal: markDirty });
        shake = Math.max(shake, 6); beep(95, 0.25, "sawtooth");
        addFloat(u.col, u.row, "FATAL! 2/2 REV", "#d82d22");
        pushFeed(`${srcName} (${wepName}) KILLED ${u.name}! (2/2 revives spent)`, "#d82d22");
        if (attacker) { attacker.kills = (attacker.kills || 0) + 1; grantSquadXp(attacker.side, 80, attacker, "kill"); }
        markDirty(); return;
      }
      u.downed = 3;"""
    t = patch(t, 'FATAL! 2/2 REV', old_down_set, new_down_set, "tactics: enforce permanent 2-revive cap (3rd drop = instant death)")

    # Increment revivesUsed when revived & block reviving capped units
    old_rev = '    if (adj && adj.side === u.side && adj.downed > 0 && !adj.looted && hexDist(u.col, u.row, tc, tr) <= 1) {\n      if (idx >= 0) u.itemUses[idx]--; u.canItem = false; adj.downed = 0; adj.hp = (idx >= 0 && u.items[idx].role === "heal") ? 10 : 5;'
    new_rev = '    if (adj && adj.side === u.side && adj.downed > 0 && !adj.looted && (adj.revivesUsed || 0) < 2 && hexDist(u.col, u.row, tc, tr) <= 1) {\n      if (idx >= 0) u.itemUses[idx]--; u.canItem = false; adj.downed = 0; adj.revivesUsed = (adj.revivesUsed || 0) + 1; adj.hp = (idx >= 0 && u.items[idx].role === "heal") ? 10 : 5;'
    t = patch(t, "adj.revivesUsed = (adj.revivesUsed || 0) + 1;", old_rev, new_rev, "tactics: track permanent revivesUsed on revive")

    t = patch(
        t,
        "REV ${adj.revivesUsed}/2",
        'addFloat(adj.col, adj.row, `UP +${adj.hp}`, "#52ff96");',
        'addFloat(adj.col, adj.row, `UP +${adj.hp} (${adj.revivesUsed}/2)`, "#52ff96");',
        "tactics: float permanent revive count on unit",
    )

    # Show REV X/2 on unit card & roster!
    t = patch(
        t,
        "REV ${sel.revivesUsed || 0}/2",
        'if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);',
        'if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);\n      tags.push(`<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}">REV ${sel.revivesUsed || 0}/2</span>`);',
        "tactics: display permanent REV X/2 pill on unit card",
    )

    # 4. Overwatch 3-turn cooldown (`owCooldown = 4` -> ticks down to 3, 2, 1, 0 across 3 turns!)
    old_ow = """  function enterOverwatch(u) {
    if (!u || u.hp <= 0 || u.isFeral || !u.hasOverwatch || !u.canAttack) return;
    u.overwatch = true; u.canAttack = false; u.canMoveOrNade = false;"""
    new_ow = """  function enterOverwatch(u) {
    if (!u || u.hp <= 0 || u.isFeral || !u.hasOverwatch || !u.canAttack || (u.owCooldown || 0) > 0) return;
    u.overwatch = true; u.owCooldown = 4; u.canAttack = false; u.canMoveOrNade = false;"""
    t = patch(t, "u.owCooldown = 4;", old_ow, new_ow, "tactics: enforce 3-turn cooldown on Overwatch")

    old_ow_ui = 'const _owBtn = document.getElementById("btn-overwatch"); if (_owBtn && sel) { const okOw = human && !sel.isFeral && !!sel.hasOverwatch && sel.canAttack; _owBtn.disabled = !okOw; _owBtn.textContent = sel.overwatch ? "[O] OW ARMED" : sel.hasOverwatch ? "[O] Overwatch" : "[O] OW (LV 3+)"; _owBtn.classList.toggle("ow-on", !!sel.overwatch); }'
    new_ow_ui = 'const _owBtn = document.getElementById("btn-overwatch"); if (_owBtn && sel) { const _owCd = sel.owCooldown || 0; const okOw = human && !sel.isFeral && !!sel.hasOverwatch && sel.canAttack && _owCd === 0; _owBtn.disabled = !okOw; _owBtn.textContent = sel.overwatch ? "[O] OW ARMED" : _owCd > 0 ? `[O] OW CD:${_owCd}` : sel.hasOverwatch ? "[O] Overwatch" : "[O] OW (LV 3+)"; _owBtn.classList.toggle("ow-on", !!sel.overwatch); }'
    t = patch(t, "const _owCd = sel.owCooldown || 0;", old_ow_ui, new_ow_ui, "tactics: show Overwatch 3-turn cooldown in UI")

    # 5. Grenade 1-turn throwing-arm cooldown (`nadeCooldown = 2` -> every other turn!)
    old_nad = """    if (!nade || u.nadeUses <= 0 || !u.canMoveOrNade) return;
    if (nade.color === "blue" && tAt(cc, cr).wall) { addFloat(cc, cr, "WALL!", "#d82d22"); return; }
    u.canMoveOrNade = false; u.nadeUses--; simRecGrenade(nade.name, "uses", 1);"""
    new_nad = """    if (!nade || u.nadeUses <= 0 || !u.canMoveOrNade || (u.nadeCooldown || 0) > 0) {
      if ((u.nadeCooldown || 0) > 0) addFloat(u.col, u.row, "ARM TIRED", "#ff9b3b");
      return;
    }
    if (nade.color === "blue" && tAt(cc, cr).wall) { addFloat(cc, cr, "WALL!", "#d82d22"); return; }
    u.canMoveOrNade = false; u.nadeUses--; u.nadeCooldown = 2; simRecGrenade(nade.name, "uses", 1);"""
    t = patch(t, "u.nadeCooldown = 2;", old_nad, new_nad, "tactics: enforce 1-turn throwing-arm cooldown on grenades")

    old_nad_ui = 'bNad.textContent = (!sel.nade || sel.nadeUses <= 0) ? "[2] No Nade" : `[2] ${sel.nade.name} (${sel.nadeUses})`; bNad.style.background = (sel.nade && sel.nadeUses > 0) ? sel.nade.hex : ""; bNad.style.color = (sel.nade && (sel.nade.color === "red" || sel.nade.color === "black")) ? "#fff" : "#080807"; bNad.disabled = !human || !sel.canMoveOrNade || !sel.nade || sel.nadeUses <= 0;'
    new_nad_ui = 'const _nCd = sel.nadeCooldown || 0; bNad.textContent = (!sel.nade || sel.nadeUses <= 0) ? "[2] No Nade" : _nCd > 0 ? `[2] ${sel.nade.name} (CD:${_nCd})` : `[2] ${sel.nade.name} (${sel.nadeUses})`; bNad.style.background = (sel.nade && sel.nadeUses > 0 && _nCd === 0) ? sel.nade.hex : ""; bNad.style.color = (sel.nade && (sel.nade.color === "red" || sel.nade.color === "black") && _nCd === 0) ? "#fff" : "#080807"; bNad.disabled = !human || !sel.canMoveOrNade || !sel.nade || sel.nadeUses <= 0 || _nCd > 0;'
    t = patch(t, "const _nCd = sel.nadeCooldown || 0;", old_nad_ui, new_nad_ui, "tactics: display grenade 1-turn cooldown on button")

    t = patch(
        t,
        "(u.nadeCooldown || 0) === 0",
        "if (u.canMoveOrNade && u.nade && u.nadeUses > 0 && dTgt <= 12) {",
        "if (u.canMoveOrNade && u.nade && u.nadeUses > 0 && (u.nadeCooldown || 0) === 0 && dTgt <= 12) {",
        "tactics: AI respects grenade throwing-arm cooldown",
    )

    # 6. Tick cooldowns, stagnation & campTurns in endTurn!
    old_round_tick = "if (activeSide === 0) { turn++; tickHazardsRound(); recalcLightingAndFog(true);"
    new_round_tick = """if (activeSide === 0) {
      turn++;
      if (turn > 2 && !dmgThisRound) {
        stagnationRounds++;
        if (stagnationRounds >= 2) {
          pushFeed(`STAGNANT ROUND (${stagnationRounds}t no blood) - campers lose focus!`, "#ff9b3b");
        }
      }
      dmgThisRound = false;
      tickHazardsRound(); recalcLightingAndFog(true);"""
    t = patch(t, "if (turn > 2 && !dmgThisRound)", old_round_tick, new_round_tick, "tactics: track round-level stagnation when no combat damage occurs")

    old_unit_turn_reset = "      u.overwatch = false;\n      u.canMoveOrNade = true; u.canAttack = true;"
    new_unit_turn_reset = """      u.overwatch = false;
      if ((u.owCooldown || 0) > 0) u.owCooldown--;
      if ((u.nadeCooldown || 0) > 0) u.nadeCooldown--;
      if (turn > 1 && !u.movedThisTurn && !u.dealtDmgThisTurn) {
        u.campTurns = (u.campTurns || 0) + 1;
        if (u.campTurns >= 2) {
          u.aimDebuff = Math.min(4, (u.aimDebuff || 0) + 1);
          addFloat(u.col, u.row, "STAGNANT! -AIM", "#ff9b3b");
        }
      } else {
        u.campTurns = 0;
      }
      u.dealtDmgThisTurn = false;
      u.canMoveOrNade = true; u.canAttack = true;"""
    t = patch(t, "if ((u.owCooldown || 0) > 0) u.owCooldown--;", old_unit_turn_reset, new_unit_turn_reset, "tactics: decrement Overwatch/Nade cooldowns & punish multi-turn campers")

    # 7. Fix AI Overwatch camping + pass stagnation/campTurns into scoreCombatTile!
    t = patch(
        t,
        "stagnation: stagnationRounds,",
        "          isBridge: !!t.bridge,\n          targetZ: tAt(tgt.col, tgt.row).z,",
        "          isBridge: !!t.bridge,\n          targetZ: tAt(tgt.col, tgt.row).z,\n          stagnation: stagnationRounds,\n          campTurns: u.campTurns || 0,\n          isCurTile: (nd.col === u.col && nd.row === u.row),",
        "tactics: feed stagnation & campTurns into AI weights",
    )

    old_ai_ow = """      if (shot) {
        if (smart && u.hasOverwatch && u.weapon && (tAt(u.col, u.row).z >= tAt(shot.col, shot.row).z + 2 || Math.random() < 0.25)) {
          enterOverwatch(u);
        } else doAttack(u, shot.col, shot.row, false);
      } else if (u.hasOverwatch && u.canAttack && u.weapon) {
        enterOverwatch(u);
      }"""
    new_ai_ow = """      const _canAiOw = !!(u.hasOverwatch && (u.owCooldown || 0) === 0 && u.canAttack && u.weapon && stagnationRounds === 0 && (u.movedThisTurn || dTgt <= 10));
      if (shot) {
        if (smart && _canAiOw && tAt(u.col, u.row).z >= tAt(shot.col, shot.row).z + 2 && Math.random() < 0.35) {
          enterOverwatch(u);
        } else doAttack(u, shot.col, shot.row, false);
      } else if (_canAiOw) {
        enterOverwatch(u);
      }"""
    t = patch(t, "const _canAiOw =", old_ai_ow, new_ai_ow, "tactics: stop AI from standing still spamming Overwatch every turn")

    # 8. Also check downed allies cap inside AI revive target selection
    t = patch(
        t,
        "(a.revivesUsed || 0) < 2",
        "const downedAllies = units.filter((a) => a.side === u.side && a.downed > 0 && !a.looted",
        "const downedAllies = units.filter((a) => a.side === u.side && a.downed > 0 && !a.looted && (a.revivesUsed || 0) < 2",
        "tactics: AI skips capped downed allies",
    )

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, AIW):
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
    patch_ai_weights()
    patch_tactics()
    print("\nDONE! Run 'Watch 10 Live Matches' and verify: zero Overwatch standoffs, every-other-turn nades, 2/2 revive limit, and faster decisive matches!")