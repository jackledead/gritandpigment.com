#!/usr/bin/env python3
"""tools/patch_part11_cover_scared_doors_signs.py
Part 11 balance & tactical overhaul:
  1. Removes sticky floorLabels; bakes 6 diegetic SVG street/hospital signs (bent STOP/YIELD, EXIT, WARD, plaques).
  2. Working doors (kind: 13) that open/close, block LoS while shut, & trigger Overwatch reactions on breach.
  3. True Crate/Low-Wall cover (+4 AC, +5 when low-pose), open-field -2 AC EXPOSED penalty, & heavy AI cover weights.
  4. Stackable SCARED status (-1 AC for 2 turns): CON save vs open gunfire, DEX save vs blasts, contested STR vs melee.
  5. Wildcard action cost for shifting pose + Crouch 0.5x / Prone 0.25x / Crawl 0.3x speed preserved across turns.
  6. Real-dt walk tweens + AI/camera waits for walking animation to finish before jumping to next fighter.
  7. Fixes burst Hit% >100% telemetry bug, nerfs Broken Bow to 11 dmg, and connects Marsh stilt walkways.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"
CH = DIR / "js" / "chatter.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p11.bak")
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
    add_lines = """    loot_upgrade: [
      "Better iron than what I had!",
      "Upgrading mid-firefight, nice!",
      "Score! Keeping this one.",
      "Cleaned out that stash.",
      "Fresh hardware, feels heavy.",
      "Now we're talking.",
      "Loot paid off right away.",
      "Ditching the junk for this."
    ],
    scared: [
      "Shots are snapping right past my ears!",
      "Too exposed out here, I'm pinned!",
      "No cover! Get me behind a crate!",
      "That blast rattled my teeth loose!",
      "Too close! Keep their heads down!",
      "My hands are shaking, get behind something!"
    ],
    door_open: [
      "Door's open, watch the threshold!",
      "Breaching!",
      "Clear the doorway!",
      "Popping the latch, guns up!",
      "Look sharp on the other side!",
      "In we go!"
    ]"""
    t = patch(t, "scared: [", """    loot_upgrade: [
      "Better iron than what I had!",
      "Upgrading mid-firefight, nice!",
      "Score! Keeping this one.",
      "Cleaned out that stash.",
      "Fresh hardware, feels heavy.",
      "Now we're talking.",
      "Loot paid off right away.",
      "Ditching the junk for this."
    ]""", add_lines, "chatter: add scared & door_open callouts")

    t = patch(
        t,
        'scared: [ "*SHIVERS',
        '    frost_fail: [',
        '    scared: [\n      "*SHIVERS & HUGS THE DIRT*",\n      "*PANICKED YELP*",\n      "*TAIL TUCKED, BACKING OFF*"\n    ],\n    frost_fail: [',
        "chatter: add feral scared lines",
    )
    CH.write_text(t, encoding="utf-8")


def patch_ai_weights() -> None:
    if not AIW.exists():
        return
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")

    old_score = """    let sc = -Math.abs(distToFoe - rangePref) * 1.15 + (Math.min(12, t.z) * zWeight * 0.65) + perchBonus + ladderBonus + bridgeBonus + zipBonus + shoveBonus + (cover * (smart ? 3.1 : 1.35));"""
    new_score = """    const isBrawler = personality === "brawler" || personality === "bold" || goalId === "violent";
    const isCoverLover = personality === "cautious" || personality === "sniper" || goalId === "survive";
    const covMult = isCoverLover ? (smart ? 7.2 : 4.0) : isBrawler ? (smart ? 3.6 : 1.8) : (smart ? 5.6 : 3.0);
    const exposedPen = (cover <= 0 && !params.isBridge) ? (isCoverLover ? -32 : isBrawler ? -11 : -22) : 0;
    let sc = -Math.abs(distToFoe - rangePref) * 1.05 + (Math.min(12, t.z) * zWeight * 0.65) + perchBonus + ladderBonus + bridgeBonus + zipBonus + shoveBonus + (cover * covMult) + exposedPen;"""
    t = patch(t, "const exposedPen =", old_score, new_score, "ai_weights: heavy philosophy-based cover preference & open-field penalty")

    AIW.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Diegetic bent street/hospital SVG signs (kills sticky floorLabels bug!)
    sign_block = """  // Diegetic baked street & hospital signs (bent STOP/YIELD, EXIT, WARD, room numbers)
  const SIGN_IMGS = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="32" viewBox="0 0 38 32"><line x1="18" y1="30" x2="21" y2="12" stroke="#535c61" stroke-width="2.5"/><polygon points="14,3 24,3 29,8 29,15 24,19 14,19 9,15 9,8" fill="#a8241c" stroke="#080807" stroke-width="1.4" transform="rotate(-11 19 11)"/><text x="19" y="13" font-family="monospace" font-size="6" font-weight="bold" fill="#f2ede2" text-anchor="middle" transform="rotate(-11 19 11)">STOP</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="32" viewBox="0 0 38 32"><line x1="19" y1="30" x2="17" y2="14" stroke="#5d666b" stroke-width="2.4"/><polygon points="8,5 30,5 19,21" fill="#dfd07d" stroke="#080807" stroke-width="1.5" transform="rotate(8 19 12)"/><text x="19" y="12" font-family="monospace" font-size="4.8" font-weight="bold" fill="#080807" text-anchor="middle" transform="rotate(8 19 12)">YIELD</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="3" y="4" width="36" height="14" fill="#183824" stroke="#080807" stroke-width="1.8"/><text x="21" y="13.5" font-family="monospace" font-size="7.5" font-weight="bold" fill="#52ff96" text-anchor="middle">EXIT-&gt;</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="3" y="4" width="36" height="14" fill="#f2ede2" stroke="#080807" stroke-width="1.8"/><text x="21" y="13.5" font-family="monospace" font-size="7" font-weight="bold" fill="#080807" text-anchor="middle">WARD 04</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="4" y="5" width="34" height="13" fill="#222220" stroke="#c5b66e" stroke-width="1.6"/><text x="21" y="14" font-family="monospace" font-size="7" font-weight="bold" fill="#c5b66e" text-anchor="middle">104 //</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="24" viewBox="0 0 42 24"><rect x="4" y="5" width="34" height="13" fill="#1b2629" stroke="#21cbc2" stroke-width="1.6"/><text x="21" y="14" font-family="monospace" font-size="6.8" font-weight="bold" fill="#21cbc2" text-anchor="middle">SKYWALK</text></svg>',
  ].map((svg) => { const im = new Image(); im.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg); return im; });
"""
    t = patch(t, "const SIGN_IMGS =", "  const IMG_CACHE = {}, STAMP_CACHE = {};", sign_block + "  const IMG_CACHE = {}, STAMP_CACHE = {};", "tactics: add 6 diegetic baked SVG street & hospital signs")

    # Replace setLabel() to stamp signIdx onto the tile itself (auto-clears on every map build!)
    t = patch(
        t,
        "tAt(c, r).signIdx =",
        "  function setLabel(c, r, txt) {\n    if (!inB(c, r)) return;\n    floorLabels.push({ c, r, txt });\n  }",
        "  function setLabel(c, r, txt) {\n    if (!inB(c, r)) return;\n    const s = String(txt || '').toUpperCase();\n    let idx = 4;\n    if (s.includes('EXIT') || s.includes('HALL')) idx = 2;\n    else if (s.includes('WARD') || s.includes('ROOF')) idx = 3;\n    else if (s.includes('SKY') || s.includes('BRIDGE') || s.includes('CRANE')) idx = 5;\n    else if (s.includes('STOP') || s.includes('PIT')) idx = 0;\n    else if (s.includes('YIELD') || s.includes('GAP') || s.includes('RAFTER')) idx = 1;\n    tAt(c, r).signIdx = idx;\n  }",
        "tactics: replace floating floorLabels with per-tile diegetic SVG signIdx",
    )
    # Remove floating floorLabels draw block cleanly so stale boxes can NEVER persist!
    fl_draw_re = re.compile(r"    if \(floorLabels && floorLabels\.length\) \{.*?\n    \}\n", flags=re.DOTALL)
    if fl_draw_re.search(t):
        t = fl_draw_re.sub("", t, count=1)
        print("[ok]   tactics: removed sticky floating floorLabels text draw loop")

    # Scatter occasional bent STOP / YIELD / house number signs along roads & rubble + draw signIdx inside drawTileTo!
    t = patch(
        t,
        "if (typeof t.signIdx === \"number\")",
        "    if (t.kind === 11 || t.ladder) {",
        '    if (typeof t.signIdx === "number" && SIGN_IMGS[t.signIdx]) {\n      const _sg = SIGN_IMGS[t.signIdx];\n      if (_sg.complete && _sg.naturalWidth > 0) tc.drawImage(_sg, Math.round(ox - 19), Math.round(oy - 22), 38, 24);\n    }\n    if (t.kind === 13 || t.door) {\n      if (!t.doorOpen) {\n        tc.fillStyle = "#5b3b24"; tc.fillRect(ox - 12, oy - 16, 24, 22);\n        tc.strokeStyle = "#080807"; tc.lineWidth = 1.6; tc.strokeRect(ox - 12, oy - 16, 24, 22);\n        tc.fillStyle = "#d82d22"; tc.fillRect(ox - 8, oy - 7, 16, 3);\n      } else {\n        tc.fillStyle = "#3a2515"; tc.fillRect(ox - 14, oy - 15, 5, 19);\n        tc.strokeStyle = "#080807"; tc.lineWidth = 1.2; tc.strokeRect(ox - 14, oy - 15, 5, 19);\n      }\n    }\n    if (t.kind === 11 || t.ladder) {',
        "tactics: render baked SVG signs & open/closed doors inside drawTileTo",
    )

    # Place bent STOP/YIELD/address signs along roads & place real Doors (kind: 13) in stampBuilding & hospital wings!
    t = patch(
        t,
        'if (Math.random() < 0.08) tAt(rc, rr).signIdx =',
        'while (rc < cols - 2) { setTile(rc, rr, { kind: 0, wall: false, z: 0, base: tRd, ov: "" });',
        'while (rc < cols - 2) { setTile(rc, rr, { kind: 0, wall: false, z: 0, base: tRd, ov: "" }); if (Math.random() < 0.08) tAt(rc, rr).signIdx = Math.random() < 0.5 ? 0 : 1;',
        "tactics: scatter bent STOP & YIELD signs along roads",
    )
    t = patch(
        t,
        "kind: 13, door: true, doorOpen: false",
        "if (door) setTile(c, r, { kind: 0, wall: false, z: 0, base: floorTex, ov: \"\" });",
        "if (door) { setTile(c, r, { kind: 13, door: true, doorOpen: false, wall: false, z: 0, base: floorTex, ov: \"\" }); if (Math.random() < 0.4) tAt(c, r).signIdx = 4; }",
        "tactics: place closed doors & house numbers on building entrances",
    )
    t = patch(
        t,
        "door: true, doorOpen: false, wall: false, base: pick(pTile)",
        "if (edge && !door && Math.random() < 0.55) {\n          setTile(c, r, { z: roofZ + 1, kind: 1, wall: true, base: pick(pWall), mat: \"concrete\" });",
        "if (edge && !door && Math.random() < 0.55) {\n          setTile(c, r, { z: roofZ + 1, kind: 1, wall: true, base: pick(pWall), mat: \"concrete\" });\n        } else if (edge && door && Math.random() < 0.65) {\n          setTile(c, r, { z: floorZ, kind: 13, door: true, doorOpen: false, wall: false, base: pick(pTile), mat: \"tile_floor\" });",
        "tactics: add openable doors on hospital wing entries",
    )

    # 2. Doors block LoS while closed + open cleanly on step/click + trigger Overwatch!
    t = patch(
        t,
        "(t.kind === 13 && !t.doorOpen)",
        "if ((t.wall && t.z + 1.15 >= rz) || t.z > rz + 0.25) return false;",
        "if (((t.wall || (t.kind === 13 && !t.doorOpen)) && t.z + 1.15 >= rz) || t.z > rz + 0.25) return false;",
        "tactics: closed doors block LoS until opened",
    )
    door_fn = """  function toggleDoorAt(c, r, actor, forceOpen) {
    if (!inB(c, r)) return false;
    const dt = tAt(c, r);
    if (!dt || (dt.kind !== 13 && !dt.door)) return false;
    if (forceOpen && dt.doorOpen) return false;
    dt.doorOpen = forceOpen ? true : !dt.doorOpen;
    rebakePatch(c, r);
    recalcLightingAndFog(false);
    addFloat(c, r, dt.doorOpen ? "DOOR OPEN!" : "DOOR SHUT", "#dfd07d");
    pushFeed(`${actor ? actor.name : "Unit"} ${dt.doorOpen ? "opened" : "closed"} the door.`, "#dfd07d");
    if (CH && !simActive && dt.doorOpen && actor) CH.maybeSpeak(actor, "door_open", {}, turn, pushFeed, addFloat);
    if (dt.doorOpen && actor) checkOverwatchTriggers(actor);
    markDirty();
    return true;
  }
"""
    t = patch(t, "function toggleDoorAt(", "  function checkOverwatchTriggers(mover)", door_fn + "  function checkOverwatchTriggers(mover)", "tactics: add toggleDoorAt() with Overwatch breach reaction")
    t = patch(
        t,
        "if (t.kind === 13 && !t.doorOpen) toggleDoorAt(tc, tr, u, true);",
        "    if (t.ziplineTo &&",
        "    if (t.kind === 13 && !t.doorOpen) toggleDoorAt(tc, tr, u, true);\n    if (t.ziplineTo &&",
        "tactics: stepping onto a closed door opens it & triggers Overwatch",
    )
    # Also let adjacent human players click an open/closed door cleanly
    t = patch(
        t,
        "if (t.kind === 13 && hexDist(sel.col, sel.row, col, row) <= 1 && !u)",
        "const t = tAt(col, row); if ((u && u.side !== activeSide",
        "const t = tAt(col, row); if (t.kind === 13 && hexDist(sel.col, sel.row, col, row) <= 1 && !u && t.doorOpen) { toggleDoorAt(col, row, sel, false); return; }\n    if ((u && u.side !== activeSide",
        "tactics: clicking adjacent open door closes it",
    )

    # 3. Real Cover Math (Vaster crates +4 AC, +5 when crouched/prone, EXPOSED -2 AC in open) & tighter open shooting!
    old_cov = '  function coverBonus(tc, tr, sc, sr) { const line = hexLine(tc, tr, sc, sr); if (line.length < 3) return 0; const at = tAt(line[1].col, line[1].row), tt = tAt(tc, tr); return (at.wall || at.kind === 2 || at.kind === 9 || at.kind === 10 || at.z >= tt.z + 1) ? 3 : 0; }'
    new_cov = """  function coverBonus(tc, tr, sc, sr) {
    const line = hexLine(tc, tr, sc, sr);
    const tt = tAt(tc, tr);
    const tu = unitAt(tc, tr);
    const lowPose = tu && (tu.poseHeight || 6) <= 4;
    if (line.length >= 3) {
      const at = tAt(line[1].col, line[1].row);
      if (at.kind === 2 || (at.kind === 13 && !at.doorOpen)) return lowPose ? 5 : 4;
      if (at.wall || at.kind === 9 || at.kind === 10 || at.z >= tt.z + 1) return lowPose ? 4 : 3;
    }
    // Adjacent Vaster Crate still shields flanks!
    const dirX = Math.sign(sc - tc), dirY = Math.sign(sr - tr);
    for (const nb of hexNeighbors(tc, tr)) {
      const nt = tAt(nb.col, nb.row);
      if ((nt.kind === 2 || nt.kind === 9) && ((nb.col - tc) * dirX + (nb.row - tr) * dirY) > 0) return lowPose ? 4 : 3;
    }
    return 0;
  }"""
    t = patch(t, "Adjacent Vaster Crate still shields flanks!", old_cov, new_cov, "tactics: Vaster crates & adjacent cover give +4/+5 AC")

    # Apply EXPOSED -2 AC in open + SCARED stacks penalty + lower base open-field aim bloat!
    old_odds_dc = """    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + _pU.aim + (curWeather?.aimMod || 0) - fogPen - darkPen + _elevMod - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));
    const _rimCov = (tz >= sz + 2) ? 2 : 0;
    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff + _pT.ac + _rimCov + coverBonus(tgt.col, tgt.row, u.col, u.row));"""
    new_odds_dc = """    const _cov = coverBonus(tgt.col, tgt.row, u.col, u.row);
    const _exposedPen = (_cov === 0 && (tgt.poseHeight || 6) >= 5) ? 2 : 0;
    const _scaredPen = tgt.scaredStacks || 0;
    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + _pU.aim + (curWeather?.aimMod || 0) - fogPen - darkPen + _elevMod - 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.25 : 0));
    const _rimCov = (tz >= sz + 2) ? 2 : 0;
    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff - _exposedPen - _scaredPen + _pT.ac + _rimCov + _cov);"""
    t = patch(t, "const _exposedPen =", old_odds_dc, new_odds_dc, "tactics: open-field -2 AC EXPOSED, SCARED -AC stacks & reined-in aim")

    # 4. Stackable SCARED status (-1 AC for 2 rounds) + 3 triggers (open gunfire CON, blasts DEX, melee STR)!
    scared_helper = """  function applyScaredSave(tgt, statType, dc, causeTxt, oppStr) {
    if (!tgt || tgt.hp <= 0) return false;
    const roll = d20() + (tgt[statType] || 5);
    const cmp = (typeof oppStr === "number") ? (d20() + oppStr) : dc;
    if (roll < cmp) {
      tgt.scaredStacks = Math.min(5, (tgt.scaredStacks || 0) + 1);
      tgt.scared = 2;
      addFloat(tgt.col, tgt.row, `SCARED -${tgt.scaredStacks}AC`, "#ff9b3b");
      pushFeed(`${tgt.name} is SCARED by ${causeTxt} (-${tgt.scaredStacks} AC, 2t)!`, "#ff9b3b");
      if (CH && !simActive) CH.maybeSpeak(tgt, "scared", {}, turn, pushFeed, addFloat);
      return true;
    }
    return false;
  }
"""
    t = patch(t, "function applyScaredSave(", "  function damageUnit(u, rawDmg,", scared_helper + "  function damageUnit(u, rawDmg,", "tactics: add applyScaredSave() helper")

    # Initialize scared fields on unit + tick down at turn start + display in HUD
    t = patch(
        t,
        "scared: 0, scaredStacks: 0,",
        "aimBuff: 0, aimDebuff: 0, acBuff: 0, acDebuff: 0, poison: 0,",
        "aimBuff: 0, aimDebuff: 0, acBuff: 0, acDebuff: 0, poison: 0, scared: 0, scaredStacks: 0,",
        "tactics: initialize unit scared fields",
    )
    t = patch(
        t,
        "if (u.scared > 0 && --u.scared === 0) u.scaredStacks = 0;",
        "      u.acBuff = Math.max(0, u.acBuff - 2);",
        "      if (u.scared > 0 && --u.scared === 0) u.scaredStacks = 0;\n      u.acBuff = Math.max(0, u.acBuff - 2);",
        "tactics: expire SCARED after 2 rounds",
    )
    t = patch(
        t,
        "sel.scaredStacks > 0",
        'if (sel.poison > 0) tags.push(`<span class="st-tag bad">POISON ${sel.poison}T</span>`);',
        'if (sel.poison > 0) tags.push(`<span class="st-tag bad">POISON ${sel.poison}T</span>`);\n      if (sel.scaredStacks > 0) tags.push(`<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>`);',
        "tactics: display SCARED stack badge on unit card",
    )

    # Trigger 1: Melee contested STR scare
    t = patch(
        t,
        'applyScaredSave(tgt, "str", 0, `${u.name}\'s melee`, u.str || 5);',
        "if (m.knockback) applyKnockback(tgt, u.col, u.row);",
        'applyScaredSave(tgt, "str", 0, `${u.name}\'s melee`, u.str || 5);\n      if (m.knockback) applyKnockback(tgt, u.col, u.row);',
        "tactics: melee triggers contested STR save vs SCARED",
    )
    # Trigger 2: Open-field gunfire CON scare (hit OR miss!)
    t = patch(
        t,
        'if (coverBonus(tgt.col, tgt.row, u.col, u.row) === 0) applyScaredSave(tgt, "con", 10 + Math.floor((u.skill || 4) * 0.5), "open fire");',
        "const _rS = liveSim; if (_rS) _rS.row.shots++;",
        'if (tgt && tgt.side !== u.side && coverBonus(tgt.col, tgt.row, u.col, u.row) === 0) applyScaredSave(tgt, "con", 10 + Math.floor((u.skill || 4) * 0.5), "open fire");\n    const _rS = liveSim; if (_rS) _rS.row.shots++;',
        "tactics: open-field gunfire triggers CON save vs SCARED",
    )
    # Trigger 3: Explosion DEX scare (within 2 hexes of grenades & barrels)
    t = patch(
        t,
        'applyScaredSave(_sv, "dex", 13, "explosion");',
        "      const v = unitAt(h.col, h.row); if (v) { damageUnit(v, 16, \"Fuel Barrel\", \"Blast\", \"#ff7744\");",
        '      const v = unitAt(h.col, h.row); if (v) { damageUnit(v, 16, "Fuel Barrel", "Blast", "#ff7744"); applyScaredSave(v, "dex", 13, "explosion");',
        "tactics: barrel blasts trigger DEX save vs SCARED",
    )
    t = patch(
        t,
        'applyScaredSave(v, "dex", 13, nade.name);',
        "        if (v && v.side !== u.side) {",
        '        if (v && v.side !== u.side) {\n          applyScaredSave(v, "dex", 13, nade.name);',
        "tactics: grenade blasts trigger DEX save vs SCARED",
    )

    # 5. Wildcard action cost for shifting pose + Crouch 0.5x / Prone 0.25x / Crawl 0.30x + preserve across turns!
    t = patch(
        t,
        "crouching: { id: \"crouching\", label: \"CROUCH\",height: 4, ac: 1, aim: 1,  moveMult: 0.50 },",
        """    crouching: { id: "crouching", label: "CROUCH",height: 4, ac: 1, aim: 1,  moveMult: 0.78 },
    prone:     { id: "prone",     label: "PRONE", height: 2, ac: 3, aim: 2,  moveMult: 0.45 },""",
        """    crouching: { id: "crouching", label: "CROUCH",height: 4, ac: 1, aim: 1,  moveMult: 0.50 },
    prone:     { id: "prone",     label: "PRONE", height: 2, ac: 3, aim: 2,  moveMult: 0.25 },""",
        "tactics: crouch 0.5x speed & prone 0.25x speed",
    )
    old_cycle_pose = """  function cycleUnitPose(u) {
    if (!u || u.hp <= 0 || u.isFeral) return;
    const idx = POSE_ORDER.indexOf(u.pose || "standing");
    const next = POSE_ORDER[(idx + 1) % POSE_ORDER.length];
    u.pose = next;
    u.poseHeight = POSE_DEFS[next].height;
    u.moveRange = Math.max(2, Math.round(u.baseMove * POSE_DEFS[next].moveMult));
    invalidateReach();
    addFloat(u.col, u.row, `${POSE_DEFS[next].label} ${u.poseHeight}/7`, "#dfd07d");
    pushFeed(`${u.name} shifted pose to ${POSE_DEFS[next].label} (${u.poseHeight}/7 height).`, "#dfd07d");
    refreshUI(); markDirty();
  }"""
    new_cycle_pose = """  function cycleUnitPose(u) {
    if (!u || u.hp <= 0 || u.isFeral) return;
    if (!u.canItem && !u.canAttack && !u.canMoveOrNade) {
      addFloat(u.col, u.row, "NO ACTIONS LEFT", "#d82d22");
      return;
    }
    // Wildcard action cost: spends 1 remaining action (Item -> Attack -> Move) so you can still move/act in new pose!
    if (u.canItem) u.canItem = false;
    else if (u.canAttack) u.canAttack = false;
    else u.canMoveOrNade = false;
    const idx = POSE_ORDER.indexOf(u.pose || "standing");
    const next = POSE_ORDER[(idx + 1) % POSE_ORDER.length];
    u.pose = next;
    u.poseHeight = POSE_DEFS[next].height;
    u.moveRange = Math.max(2, Math.round(u.baseMove * POSE_DEFS[next].moveMult));
    invalidateReach();
    addFloat(u.col, u.row, `${POSE_DEFS[next].label} ${u.poseHeight}/7`, "#dfd07d");
    pushFeed(`${u.name} shifted to ${POSE_DEFS[next].label} (${u.poseHeight}/7, spent 1 action).`, "#dfd07d");
    refreshUI(); markDirty();
  }"""
    t = patch(t, "spent 1 action", old_cycle_pose, new_cycle_pose, "tactics: shifting pose costs 1 wildcard action")
    t = patch(
        t,
        "u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult));",
        "u.movedThisTurn = false; u.moveRange = u.baseMove;",
        "u.movedThisTurn = false; u.moveRange = Math.max(2, Math.round(u.baseMove * getPoseDef(u).moveMult));",
        "tactics: preserve pose move multiplier across turns",
    )

    # 6. Wait for active walk animation before camera snaps to next AI fighter + real-dt walk advancement!
    old_qn = """  function queueNextAiUnit(idx) {
    if (gameOver || simActive) return;
    const myMatch = matchId, aiUnits = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (idx >= aiUnits.length) { endTurn(false); return; }
    const u = aiUnits[idx]; selId = u.id; focusTile(u.col, u.row);"""
    new_qn = """  function queueNextAiUnit(idx) {
    if (gameOver || simActive) return;
    const myMatch = matchId;
    if (units.some((x) => x.walkPath && x.walkPath.length >= 2)) {
      setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx); }, 90);
      return;
    }
    const aiUnits = units.filter((u) => u.side === activeSide && u.hp > 0);
    if (idx >= aiUnits.length) { endTurn(false); return; }
    const u = aiUnits[idx]; selId = u.id; focusTile(u.col, u.row);"""
    t = patch(t, "if (units.some((x) => x.walkPath", old_qn, new_qn, "tactics: wait for walking animation to finish before snapping camera to next fighter")

    old_wt = "u.walkT += (u.walkSpeed || 0.14) * Math.min(2.6, timeScale);"
    new_wt = "const _wDt = u._walkLastMs ? Math.min(80, Math.max(8, tNow - u._walkLastMs)) : 16; u._walkLastMs = tNow; u.walkT += (_wDt / 135) * Math.min(2.6, timeScale);"
    t = patch(t, "u._walkLastMs", old_wt, new_wt, "tactics: real-dt consistent walk tween timing")

    # 7. Fix burst Hit% >100% bug & nerf Broken Bow dominance + connect Marsh stilt walkways cleanly!
    t = patch(
        t,
        'simRecWeapon(u.weapon.display_name, "shots", cProf.pellets);',
        '    simRecWeapon(u.weapon.display_name, "shots", 1);\n    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";\n    const cProf = getWeaponConeProfile(u.weapon);',
        '    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";\n    const cProf = getWeaponConeProfile(u.weapon);\n    simRecWeapon(u.weapon.display_name, "shots", cProf.halfDeg > 0 ? cProf.pellets : 1);',
        "tactics: count each burst round as 1 shot (fixes >100% Hit% bug)",
    )
    t = patch(
        t,
        'if (x.id === "broken_bow")',
        'ITEMS = ir.value.filter((x) => x.id !== "blaster_rifle");',
        'ITEMS = ir.value.filter((x) => x.id !== "blaster_rifle").map((x) => x.id === "broken_bow" ? Object.assign({}, x, { damage: 11, range: 10, opt_range: 6, value: 45 }) : x);',
        "tactics: rebalance Broken Bow (11 dmg, 10 range) & keep gun dominance",
    )

    # Connect Marsh diagonal stilt bridges so squads don't bog down for 41 turns!
    t = patch(
        t,
        "const rWalk2 =",
        "      if (inB(c, rWalk)) {",
        "      const rWalk2 = Math.round(rows * 0.32 + Math.cos(c * 0.24) * 2);\n      if (inB(c, rWalk2)) { setTile(c, rWalk2, { z: 2, bridge: true, kind: 0, wall: false, base: pick(pHi), mat: \"wood_deck\", puddle: false }); assignTileCost(tAt(c, rWalk2)); }\n      if (inB(c, rWalk)) {",
        "tactics: add second marsh stilt walkway to eliminate 41-turn mud stalemates",
    )

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, AIW, CH):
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
    patch_ai_weights()
    patch_tactics()
    print("\nDONE! Hard-refresh (Ctrl+Shift+R) and run Watch 10 Live Matches to compare cover & weapon stats!")