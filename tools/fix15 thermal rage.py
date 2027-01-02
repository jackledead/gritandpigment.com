#!/usr/bin/env python3
"""tools/patch_part15_running_thermal_rage.py
Part 15 Running Momentum, Thermal Affinity (-100 Cold <-> +100 Fire) & Modredite/Violent Rage Charge:
  1. Adds `running` pose (height 7/7): auto-activates on move while standing, rolls +1d[DEX] momentum hexes
     each turn, rewards moving 4+ hexes by clearing 1 SCARED stack & adding +1 Charge bonus. Ferals get +1d[DEX] pack momentum.
  2. Adds single sliding-scale `thermalPref` (-100 Cold Lover to +100 Fire Lover) displayed on unit card:
     - Cold Lovers (<0): gain +1..+4 snow momentum, dread/flee fire (CON check vs SCARED + Adrenal Flight panic near flames).
     - Fire Lovers (>0): +1 Aim near flames, slowed -1..-3 hexes in snow/frozen weather.
  3. Modredite & Violent squads talk each other up (`rage_charge`), drop out of defensive crouches, gain Adrenal Fight,
     and aggressively sprint forward to smother enemies.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
CH = DIR / "js" / "chatter.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p15.bak")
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


def patch_chatter() -> None:
    if not CH.exists():
        return
    bak(CH)
    t = CH.read_text(encoding="utf-8")
    add = """    door_open: [
      "Door's open, watch the threshold!", "Breaching!", "Clear the doorway!",
      "Popping the latch, guns up!", "Look sharp on the other side!", "In we go!"
    ],
    rage_charge: [
      "NO WAITING! CHARGE IN AND SMOTHER 'EM!",
      "STOP HIDING! UP ON YOUR FEET AND RUSH WITH ME!",
      "LET'S TAKE THEIR BREATH! PUSH FORWARD!",
      "RUN 'EM DOWN BEFORE THEY RELOAD!",
      "BLOOD ON THE FLOOR, {ALLY}! MOVE YOUR BOOTS!"
    ],
    flame_panic: [
      "TOO HOT! GET THAT FIRE AWAY FROM ME!",
      "HEAT'S COOKING MY LUNGS, BACK OFF!",
      "I HATE FLAMES! SCRAMBLING OUT!"
    ]"""
    t = patch(
        t,
        "rage_charge: [",
        """    door_open: [
      "Door's open, watch the threshold!", "Breaching!", "Clear the doorway!",
      "Popping the latch, guns up!", "Look sharp on the other side!", "In we go!"
    ]""",
        add,
        "chatter: add rage_charge & flame_panic callouts",
    )
    CH.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Add `running` to POSE_DEFS & POSE_ORDER
    t = patch(
        t,
        'running:   { id: "running",',
        '  const POSE_DEFS = {\n    standing:  { id: "standing",  label: "STAND", height: 6, ac: 0, aim: 0,  moveMult: 1.00 },',
        '  const POSE_DEFS = {\n    running:   { id: "running",   label: "RUN",   height: 7, ac: 0, aim: -1, moveMult: 1.00 },\n    standing:  { id: "standing",  label: "STAND", height: 6, ac: 0, aim: 0,  moveMult: 1.00 },',
        "tactics: add running pose (height 7/7) to POSE_DEFS",
    )
    t = patch(
        t,
        '"running", "standing"',
        'const POSE_ORDER = ["standing", "crouching", "prone", "crawling"];',
        'const POSE_ORDER = ["running", "standing", "crouching", "prone", "crawling"];',
        "tactics: add running to POSE_ORDER",
    )

    # 2. Roll thermalPref (-100..+100) on unit & profile + store momentumRoll/chargeBonus
    thermal_helper = """  function rollThermalPref(facId, meta, wep, nade) {
    const f = N && N.normalizeFacId ? N.normalizeFacId(facId) : String(facId || "").toLowerCase();
    const sp = String(meta?.species || "").toLowerCase();
    let base = Math.round((Math.random() - 0.5) * 140);
    if (f === "frozen" || /(frost|walrus|seal|blubber|nord)/.test(sp)) base -= 45;
    if (f === "modredites" || /(saurian|nomad)/.test(sp)) base += 35;
    if (nade?.color === "yellow" || /chemthrower/i.test(wep?.id || "")) base += 28;
    return clamp(base, -100, 100);
  }
"""
    t = patch(t, "function rollThermalPref(", "  function buildMemberProfile(", thermal_helper + "  function buildMemberProfile(", "tactics: add rollThermalPref(-100..+100) helper")

    t = patch(
        t,
        "thermalPref: rollThermalPref(facId, meta,",
        "gender: meta.gender || \"Neutral\",",
        "thermalPref: rollThermalPref(facId, meta, w, n), gender: meta.gender || \"Neutral\",",
        "tactics: roll thermalPref on sentient profiles",
    )
    t = patch(
        t,
        "thermalPref: typeof prof.thermalPref",
        "adrenalMode: \"\", adrenalTurns: 0,",
        "adrenalMode: \"\", adrenalTurns: 0, thermalPref: typeof prof.thermalPref === \"number\" ? prof.thermalPref : rollThermalPref(facObj.id, { species: prof.species }, prof.weapon, prof.nade), momentumBonus: 0, chargeBonus: 0, movedLastTurn: false,",
        "tactics: attach thermalPref, momentumBonus & chargeBonus onto units",
    )

    # Display PYRO / FROST & RUN momentum chip on unit card (#act-stats)
    t = patch(
        t,
        "const _tPref = sel.thermalPref || 0;",
        'document.getElementById("btn-pose-chip")?.addEventListener',
        'const _tPref = sel.thermalPref || 0; if (Math.abs(_tPref) >= 20) { const _tpEl = document.createElement("span"); _tpEl.className = "st-tag"; _tpEl.style.background = _tPref > 0 ? "#ff9b3b" : "#89d4ff"; _tpEl.textContent = _tPref > 0 ? `PYRO +${_tPref}` : `FROST ${_tPref}`; document.getElementById("act-stats").appendChild(_tpEl); }\n      document.getElementById("btn-pose-chip")?.addEventListener',
        "tactics: display PYRO / FROST thermal affinity chip on character sheet",
    )

    # 3. Auto-activate `running` pose when standing unit moves + reward 4+ hex momentum runs!
    old_move_done = "    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"
    new_move_done = """    const _walkedHexes = Math.max(1, _walkPts.length ? (_walkPts.length - 1) : hexDist(u.col, u.row, tc, tr));
    u.movedLastTurn = true;
    if (!u.isFeral && !isDash && (u.pose || "standing") === "standing" && (u.legCrippled || 0) === 0) {
      u.pose = "running"; u.poseHeight = 7;
      addFloat(u.col, u.row, "RUNNING!", "#21cbc2");
    }
    if ((u.pose === "running" || u.isFeral) && _walkedHexes >= 4) {
      u.chargeBonus = 1;
      if ((u.scaredStacks || 0) > 0) { u.scaredStacks--; if (u.scaredStacks === 0) u.scared = 0; addFloat(u.col, u.row, "SHOOK FEAR!", "#52ff96"); }
    }
    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"""
    t = patch(t, 'u.pose = "running"; u.poseHeight = 7;', old_move_done, new_move_done, "tactics: auto-enter Running pose after moving + reward 4+ hex runs")

    # Save start-of-move origin so hexDist calculates true distance walked (fix u.col already overwritten!)
    t = patch(
        t,
        "const _origC = u.col, _origR = u.row;",
        "    const _useWalkAnim =",
        "    const _origC = u.col, _origR = u.row;\n    const _useWalkAnim =",
        "tactics: capture move origin for walked distance check",
    )
    t = patch(
        t,
        "hexDist(_origC, _origR, tc, tr)",
        "hexDist(u.col, u.row, tc, tr))",
        "hexDist(_origC, _origR, tc, tr))",
        "tactics: measure exact origin-to-destination distance for momentum reward",
    )

    # 4. At turn start inside endTurn: roll +1d[DEX] Momentum for Running units & Ferals + Thermal snow/fire effects!
    old_turn_move = "      const _legMult = (u.legCrippled > 0) ? 0.5 : 1;\n      u.movedThisTurn = false; u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult * _legMult));"
    new_turn_move = """      const _legMult = (u.legCrippled > 0) ? 0.5 : 1;
      if (_legMult < 1 && u.pose === "running") { u.pose = "standing"; u.poseHeight = 6; }
      if (!u.movedLastTurn && u.pose === "running" && u.facId !== "modredites") { u.pose = "standing"; u.poseHeight = 6; }
      let _mom = 0;
      if ((u.pose === "running" || (u.isFeral && u.movedLastTurn)) && _legMult === 1) {
        _mom = 1 + ((Math.random() * Math.max(2, u.dex || 5)) | 0);
        addFloat(u.col, u.row, `MOMENTUM +${_mom}`, "#21cbc2");
      }
      u.momentumBonus = _mom;
      u.chargeBonus = 0;
      u.movedLastTurn = false;
      // Thermal affinity (-100 Cold Lover <-> +100 Fire Lover)
      const _tp = u.thermalPref || 0;
      let _thermMove = 0;
      const _isSnowWx = !!(curWeather && (curWeather.isSnow || curWeather.id === "blizzard" || curWeather.id === "sleet" || biomeId === "frozen"));
      if (_isSnowWx) {
        if (_tp <= -20) { _thermMove = Math.max(1, Math.round(Math.abs(_tp) / 30)); addFloat(u.col, u.row, `FROST BOOST +${_thermMove}`, "#89d4ff"); }
        else if (_tp >= 25) { _thermMove = -Math.max(1, Math.round(_tp / 35)); addFloat(u.col, u.row, `COLD SLOW ${_thermMove}`, "#ff9b3b"); }
      }
      const _nearFire = hexNeighbors(u.col, u.row).concat([{ col: u.col, row: u.row }]).some((h) => tAt(h.col, h.row)?.hz === 1);
      if (_nearFire) {
        if (_tp >= 25) { u.aimBuff = Math.min(5, (u.aimBuff || 0) + 1); addFloat(u.col, u.row, "WARMTH +AIM", "#ff9b3b"); }
        else if (_tp <= -25) {
          applyScaredSave(u, "con", 10 + Math.round(Math.abs(_tp) / 20), "flames");
          triggerAdrenal(u, "flight", "");
          if (CH && !simActive) CH.maybeSpeak(u, "flame_panic", {}, turn, pushFeed, addFloat);
        }
      }
      u.movedThisTurn = false;
      u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult * _legMult) + _mom + _thermMove);"""
    t = patch(t, "u.momentumBonus = _mom;", old_turn_move, new_turn_move, "tactics: +1d[DEX] Running momentum & Thermal (-100..+100) snow/fire mechanics")

    # Apply chargeBonus (+1 melee/close dmg) & fire-lover morale!
    t = patch(
        t,
        "+ (u.chargeBonus || 0)",
        "damageUnit(tgt, m.damage + (u.dmgBonus || 0), u.name,",
        "damageUnit(tgt, m.damage + (u.dmgBonus || 0) + (u.chargeBonus || 0), u.name,",
        "tactics: apply +1 running charge bonus to melee impact",
    )

    # 5. Modredites & Violent squads talk each other up, kick into Running/Adrenal Fight & charge to smother!
    mod_rage = """    const _isModOrViolent = (u.facId === "modredites" || gId === "violent");
    if (_isModOrViolent && !u.isFeral && dTgtEarly > 3) {
      if (u.pose === "crouching" || u.pose === "prone" || u.pose === "crawling") {
        u.pose = "running"; u.poseHeight = 7;
        u.moveRange = Math.max(u.moveRange, u.baseMove + 2);
        invalidateReach();
      }
      if (u.adrenalTurns <= 0 && nearAllies.length > 0 && Math.random() < 0.55) {
        triggerAdrenal(u, "fight", nearAllies[0].name);
        if (CH && !simActive) CH.maybeSpeak(u, "rage_charge", { allyName: nearAllies[0].name }, turn, pushFeed, addFloat);
      }
    }
"""
    t = patch(t, "const _isModOrViolent =", "    const healThreshold =", mod_rage + "    const healThreshold =", "tactics: Modredites & Violent squads hype each other & charge into Running pose")

    # Feed thermalPref, nearFire, isRunning, isModredite & moveSteps into scoreCombatTile!
    t = patch(
        t,
        "thermalPref: u.thermalPref || 0,",
        "          isJammed: (u.jamTurns || 0) > 0,",
        "          isJammed: (u.jamTurns || 0) > 0,\n          thermalPref: u.thermalPref || 0,\n          nearFire: hexNeighbors(nd.col, nd.row).some((h) => tAt(h.col, h.row)?.hz === 1),\n          isRunning: u.pose === \"running\",\n          isModredite: (u.facId === \"modredites\"),\n          moveSteps: hexDist(u.col, u.row, nd.col, nd.row),",
        "tactics: feed thermalPref, nearFire, isRunning, isModredite & moveSteps to AI weights",
    )

    # Keep AI in `running` while closing long gaps instead of dropping straight into crouch mid-street!
    old_ai_pose = """    if (!u.isFeral && u.hp > 0) {
      const _oldP = u.pose;
      const myZ = tAt(u.col, u.row).z, fZ = tAt(tgt.col, tgt.row).z;
      if (hpPct < 0.34) { u.pose = "crawling"; u.poseHeight = 1; }
      else if (u.weapon?.role === "sniper" && myZ >= fZ + 2 && hasLoS(u.col, u.row, tgt.col, tgt.row)) { u.pose = "prone"; u.poseHeight = 2; }
      else if (hpPct < 0.68 || coverBonus(u.col, u.row, tgt.col, tgt.row) > 0) { u.pose = "crouching"; u.poseHeight = 4; }
      else { u.pose = "standing"; u.poseHeight = 6; }
      if (u.pose !== _oldP) simRecStat("poses", 1);
    }"""
    new_ai_pose = """    if (!u.isFeral && u.hp > 0) {
      const _oldP = u.pose;
      const myZ = tAt(u.col, u.row).z, fZ = tAt(tgt.col, tgt.row).z, curD = hexDist(u.col, u.row, tgt.col, tgt.row);
      const _keepRun = (u.pose === "running" && (curD > calcEffMaxRange(u, fZ) || u.facId === "modredites"));
      if (hpPct < 0.30 && u.facId !== "modredites") { u.pose = "crawling"; u.poseHeight = 1; }
      else if (u.weapon?.role === "sniper" && myZ >= fZ + 2 && hasLoS(u.col, u.row, tgt.col, tgt.row)) { u.pose = "prone"; u.poseHeight = 2; }
      else if (_keepRun) { u.pose = "running"; u.poseHeight = 7; }
      else if (hpPct < 0.60 || (coverBonus(u.col, u.row, tgt.col, tgt.row) > 0 && curD <= calcEffMaxRange(u, fZ))) { u.pose = "crouching"; u.poseHeight = 4; }
      else { u.pose = "standing"; u.poseHeight = 6; }
      if (u.pose !== _oldP) simRecStat("poses", 1);
    }"""
    t = patch(t, "const _keepRun =", old_ai_pose, new_ai_pose, "tactics: keep AI in Running pose until arriving in firefight range")

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, DIR / "js" / "ai_weights.js", CH):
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
    patch_chatter()
    patch_tactics()
    print("\nDONE! Refresh (Ctrl+Shift+R) and run Watch 10 Live Matches — watch Modredites scream & sprint in with +1d[DEX] momentum!")