#!/usr/bin/env python3
"""tools/patch_part1_tactics_canon_rolls.py
Part 1 Radiopunk Tactics upgrades:
  1. Canon fix: removes Void Hunter (2330 AD) blaster_rifle from Radiopunk Tactics & inject_scraped_items.py.
  2. Fixes shortItemLabel ("Peanut Butter Jar" -> "PB Jar", etc.).
  3. Fixes desktop FPS false-PI lock (boot grace + stricter streak threshold) & clamps camera inside map bounds.
  4. Screensaver level/tier variance (rookie packs, street crews, veterans, boss solo/duos, mixed squads).
  5. Tall sniper perches & monolith walls (Z3/Z4) + Contested DEX climb checks (+ wet/snow slip risk).
  6. Contested CON cold weather / frostbite checks (warmed by nearby fires!).
  7. Weapon differentiation: Breaching Hook contested STR drag (and ledge grapple), Chemthrower hazard cone, Burst vs Cone vs Single.
  8. Mid-battle 3-slot heal/gear trading + heal adjacent wounded allies.
  9. Upgrades ai_weights.js to value tall perches, cold warmth, and hook pulls.
 10. Scrubs em dashes and emojis from Radiopunk Tactics UI text.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"
NAM = DIR / "js" / "names.js"
IDX = DIR / "index.html"
INJ = ROOT / "tools" / "inject_scraped_items.py"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p1.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak]  {b.relative_to(ROOT).as_posix()}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} -> anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_names() -> None:
    bak(NAM)
    t = NAM.read_text(encoding="utf-8")
    old_fn = """  function shortItemLabel(name) {
    const clean = String(name || "").trim();
    if (!clean) return "Empty";
    const parts = clean.split(/\\s+/);
    if (parts.length === 1) return parts[0].slice(0, 10);
    if (parts[0].toLowerCase() === "raw" && parts.length >= 2) return `Raw ${parts[parts.length - 1]}`.slice(0, 12);
    if (parts[0].length + parts[1].length <= 10) return `${parts[0]} ${parts[1]}`;
    return parts[parts.length - 1].slice(0, 11);
  }"""
    new_fn = """  function shortItemLabel(name) {
    const clean = String(name || "").trim();
    if (!clean) return "Empty";
    const low = clean.toLowerCase();
    const MAP = [
      ["peanut butter", "PB Jar"],
      ["health kit", "Med Kit"],
      ["painkiller", "Painkill"],
      ["atlantis menthol", "Menthols"],
      ["mint luft", "Menthols"],
      ["petrichor red", "Petrichor"],
      ["ruby pins", "Petrichor"],
      ["crimson serum", "Red Serum"],
      ["blue phosphor", "Blue Serum"],
      ["golden adrenal", "Gold Serum"],
      ["green serum", "Grn Serum"],
      ["black serum", "Blk Serum"],
      ["sardines", "Sardines"],
      ["spinach", "Spinach"],
      ["cheesecake", "Cake"],
      ["waterskin", "Water"],
      ["fermented apple", "Ferm Apple"],
      ["golden apple", "Gold Apple"],
      ["seaman crackers", "Crackers"],
      ["timebomb cocktail", "Timebomb"],
      ["dirty martini", "Martini"],
      ["fire hooch", "Hooch"],
      ["imported beer", "Beer"],
      ["strong brandy", "Brandy"],
      ["wine flask", "Wine"],
      ["sage pate", "MRE Pate"],
      ["radio meat", "RadioMeat"],
      ["daal bowl", "Daal Bowl"]
    ];
    for (let i = 0; i < MAP.length; i++) {
      if (low.indexOf(MAP[i][0]) !== -1) return MAP[i][1];
    }
    const parts = clean.split(/\\s+/);
    if (parts.length === 1) return parts[0].slice(0, 10);
    if (parts[0].toLowerCase() === "raw" && parts.length >= 2) return `Raw ${parts[parts.length - 1]}`.slice(0, 12);
    if (parts[0].length + parts[1].length <= 10) return `${parts[0]} ${parts[1]}`;
    return parts[0].slice(0, 10);
  }"""
    t = patch(t, '["peanut butter", "PB Jar"]', old_fn, new_fn, "names: fix shortItemLabel (PB Jar, Med Kit, etc.)")
    NAM.write_text(t, encoding="utf-8")


def patch_ai_weights() -> None:
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")
    old_fn = """  function scoreCombatTile(params) {
    const { t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount } = params;
    const hp = typeof hpPct === "number" ? hpPct : 1;
    if (impulsive) return -distToFoe + Math.random() * 8 - (repeatCount || 0) * 12;
    let rangePref = optRange;
    if (personality === "brawler") rangePref = Math.max(1, optRange - 4);
    if (personality === "sniper" || (goalId === "survive" && hp < 0.7)) rangePref = optRange + 2;
    let sc = -Math.abs(distToFoe - rangePref) * 1.15 + t.z * (smart ? 3.2 : 1.1) + cover * (smart ? 3.1 : 1.35);
    if (t.kind === 6) sc += (goalId === "greedy" || personality === "scavenger") ? 18 : 8;
    if (t.hz === 1 || t.kind === 4) sc -= smart ? 44 : 16;
    if (t.hz === 2) sc -= smart ? 30 : 12;
    if (t.hz === 3) sc += t.sameSide ? 8 : -16;
    if (hasLoS) sc += (smart ? 7 : 3) + (goalId === "survive" && hp >= 0.65 ? 5 : 0);
    if (goalId === "violent") sc += hp < 0.42 ? (cover * 2.4 + Math.min(8, distToFoe) * 0.45) : Math.max(0, 12 - distToFoe) * 0.55;
    else if (personality === "bold") sc += Math.max(0, 12 - distToFoe) * 0.5;
    if ((goalId === "survive" && hp < 0.65) || personality === "cautious") sc += Math.min(10, distToFoe) * 0.35 + cover * 1.5;
    return sc - (repeatCount || 0) * 14 + Math.random() * (smart ? 0.5 : 2.6);
  }"""
    new_fn = """  function scoreCombatTile(params) {
    const {
      t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount,
      dex, con, isCold, nearWarmth, hasHook, hasSniper, climbRisk
    } = params;
    const hp = typeof hpPct === "number" ? hpPct : 1;
    const uDex = typeof dex === "number" ? dex : 5;
    const uCon = typeof con === "number" ? con : 5;
    if (impulsive) return -distToFoe + Math.random() * 8 - (repeatCount || 0) * 12;

    let rangePref = optRange;
    if (personality === "brawler") rangePref = Math.max(1, optRange - 4);
    if (personality === "sniper" || hasSniper || (goalId === "survive" && hp < 0.7)) rangePref = optRange + 2;

    // High-ground bonus scales harder on Z3-Z4 sniper perches!
    const zWeight = (hasSniper || personality === "sniper") ? (smart ? 6.0 : 3.2) : (smart ? 3.8 : 1.6);
    const perchBonus = t.z >= 3 ? (hasSniper ? 14 : (smart ? 7 : 3)) : 0;
    let sc = -Math.abs(distToFoe - rangePref) * 1.15 + (t.z * zWeight) + perchBonus + (cover * (smart ? 3.1 : 1.35));

    // Climb risk vs DEX awareness: agile climbers love ledges, heavy low-DEX avoid risky wet jumps!
    if (climbRisk && climbRisk > 0) {
      const climbEdge = uDex - climbRisk;
      sc += climbEdge >= 1 ? 4 : (climbEdge * (smart ? 4.5 : 1.8));
    }

    // Cold weather warmth awareness: low-CON units seek fire proximity!
    if (isCold) {
      if (nearWarmth && t.hz !== 1) sc += (uCon <= 5 ? 16 : 9) * (goalId === "survive" ? 1.4 : 1.0);
      else if (!nearWarmth && uCon <= 4) sc -= 4;
    }

    // Breaching Hook users favor elevated edges so pulls cause fall damage!
    if (hasHook && t.z >= 2 && hasLoS) sc += 10;

    if (t.kind === 6) sc += (goalId === "greedy" || personality === "scavenger") ? 18 : 8;
    if (t.hz === 1 || t.kind === 4) sc -= smart ? 44 : 16;
    if (t.hz === 2) sc -= smart ? 30 : 12;
    if (t.hz === 3) sc += t.sameSide ? 8 : -16;
    if (hasLoS) sc += (smart ? 7 : 3) + (goalId === "survive" && hp >= 0.65 ? 5 : 0);
    if (goalId === "violent") sc += hp < 0.42 ? (cover * 2.4 + Math.min(8, distToFoe) * 0.45) : Math.max(0, 12 - distToFoe) * 0.55;
    else if (personality === "bold") sc += Math.max(0, 12 - distToFoe) * 0.5;
    if ((goalId === "survive" && hp < 0.65) || personality === "cautious") sc += Math.min(10, distToFoe) * 0.35 + cover * 1.5;
    return sc - (repeatCount || 0) * 14 + Math.random() * (smart ? 0.5 : 2.6);
  }"""
    t = patch(t, "climbRisk", old_fn, new_fn, "ai_weights: add tall perch, climb DEX, cold warmth & hook scoring")
    AIW.write_text(t, encoding="utf-8")


def patch_injector() -> None:
    if not INJ.exists():
        print("[note] inject_scraped_items.py missing; skipping.")
        return
    bak(INJ)
    t = INJ.read_text(encoding="utf-8")
    t = patch(
        t,
        '"blaster_rifle",',
        '    "expended_brass_rifle_cartridge",\n}',
        '    "expended_brass_rifle_cartridge",\n    "blaster_rifle",\n}',
        "inject_scraped_items: exclude Void Hunter 2330 AD blaster_rifle from Radiopunk Tactics",
    )
    t = patch(
        t,
        'if "breaching_hook" in low or "climbing_leash" in low:',
        '    if any(w in low for w in ("eel54", "eel_54", "dmr", "g_rifle", "blaster_rifle", "bolt", "carbine", "bow")):',
        '    if "breaching_hook" in low or "climbing_leash" in low:\n        return {"role": "gun", "ap_cost": 1, "range": 10, "opt_range": 6, "damage": 9, "splash": 0, "knockback": 0, "status": "hook"}\n    if any(w in low for w in ("eel54", "eel_54", "dmr", "g_rifle", "bolt", "carbine", "bow")):',
        "inject_scraped_items: classify breaching hook & climbing leash as hook guns, remove blaster_rifle",
    )
    INJ.write_text(t, encoding="utf-8")


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    orig = t
    t = t.replace("&mdash;", "-").replace("\u2014", "-").replace("\u2013", "-")
    if t != orig:
        IDX.write_text(t, encoding="utf-8")
        print("[ok]   tactics index.html: scrubbed em/en dashes")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Remove emoji warning sign from LOG/ERR badge
    t = patch(t, "`[!] ERR (${debugErrCount})`", "`⚠ ERR (${debugErrCount})`", "`[!] ERR (${debugErrCount})`", "js: replace warning emoji with ASCII [!]")

    # 2. Extra vertical headroom for tall Z3/Z4 perches
    t = patch(t, "terrainPadY = 116;", "const terrainPadX = 64, terrainPadY = 96;", "const terrainPadX = 64, terrainPadY = 116;", "js: bump terrainPadY for Z3/Z4 perches")

    # 3. Exclude Void Hunter blaster_rifle from live Tactics item pool & tag hook helper
    t = patch(
        t,
        "const BANNED_TACTICS_ITEMS =",
        "const NON_WEAPON_LABELS = new Set(",
        'const BANNED_TACTICS_ITEMS = new Set(["blaster_rifle"]);\n  const isHookWeapon = (w) => !!w && (/breaching_hook|climbing_leash/i.test(String(w.id || "")) || /breaching hook|climbing leash/i.test(String(w.display_name || "")));\n  const isChemWeapon = (w) => !!w && (/chemthrower/i.test(String(w.id || "")) || /chemthrower/i.test(String(w.display_name || "")));\n  const NON_WEAPON_LABELS = new Set(',
        "js: canon ban blaster_rifle (2330 AD Void Hunter) + hook/chem helpers",
    )
    t = patch(
        t,
        "!BANNED_TACTICS_ITEMS.has(x.id)",
        'if (ir.status === "fulfilled" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value;',
        'if (ir.status === "fulfilled" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value.filter((x) => !BANNED_TACTICS_ITEMS.has(x.id));',
        "js: filter blaster_rifle when loading items_db.json",
    )

    # 4. Fix desktop FPS false-PI lock (grace period during decode + stricter streak!)
    t = patch(
        t,
        "let fpsBootGrace =",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), gfxTier = IS_LOW_SPEC ? 2 : 0, manualLow = IS_LOW_SPEC, lowStreak = 0, highStreak = 0;",
        "let fpsAvg = IS_LOW_SPEC ? 30 : 60, fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 4500, gfxTier = IS_LOW_SPEC ? 2 : 0, manualLow = IS_LOW_SPEC, lowStreak = 0, highStreak = 0;",
        "js: add FPS boot grace window",
    )
    old_fps = """  function updateFps(tNow) {
    fpsFrames++; if (tNow - fpsTimer < 1000) return;
    fpsAvg = Math.round(fpsAvg * 0.4 + fpsFrames * 0.6); fpsFrames = 0; fpsTimer = tNow;
    if (!manualLow) {
      if (fpsAvg < 22) { lowStreak++; highStreak = 0; if (lowStreak >= 3 && gfxTier < 3) { gfxTier++; lowStreak = 0; window.RPT_LOW_SPEC = gfxTier >= 2; resizeCanvas(); markDirty(); } }
      else if (fpsAvg > 38) { highStreak++; lowStreak = 0; if (highStreak >= 4 && gfxTier > 0) { gfxTier--; highStreak = 0; resizeCanvas(); } }
    }
    const pill = document.getElementById("btn-fps"), tag = manualLow ? "LOW" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";
    pill.textContent = `FPS ${fpsAvg}${tag ? ` ${tag}` : ""}`; pill.classList.toggle("low", manualLow || gfxTier > 0);
  }"""
    new_fps = """  function updateFps(tNow) {
    fpsFrames++; if (tNow - fpsTimer < 1000) return;
    fpsAvg = Math.round(fpsAvg * 0.4 + fpsFrames * 0.6); fpsFrames = 0; fpsTimer = tNow;
    if (!manualLow && tNow > fpsBootGrace) {
      if (fpsAvg < 18) {
        lowStreak++; highStreak = 0;
        if (lowStreak >= 5 && gfxTier < 3) { gfxTier++; lowStreak = 0; resizeCanvas(); markDirty(); }
      } else if (fpsAvg > 34) {
        highStreak++; lowStreak = 0;
        if (highStreak >= 3 && gfxTier > 0) { gfxTier--; highStreak = 0; resizeCanvas(); markDirty(); }
      }
    }
    const pill = document.getElementById("btn-fps"), tag = manualLow ? "LOW" : gfxTier === 3 ? "POTATO" : gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "";
    pill.textContent = `FPS ${fpsAvg}${tag ? ` ${tag}` : ""}`; pill.classList.toggle("low", manualLow || gfxTier > 0);
  }"""
    t = patch(t, "tNow > fpsBootGrace", old_fps, new_fps, "js: prevent desktop auto-lock into PI mode during load stutter")

    # 5. Tall sniper perches (Z3/Z4) & monolith walls
    old_tower = """  function stampTower(cx, cy, highTex, wallTex) {
    setTile(cx, cy, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
    const nbs = hexNeighbors(cx, cy), ri = (Math.random() * nbs.length) | 0;
    nbs.forEach((n, i) => {
      if (i === ri) setTile(n.col, n.row, { z: 1, kind: 5, wall: false, base: highTex, ov: hexFromCat("dirt_road") });
      else if (i % 2 === 0) setTile(n.col, n.row, { z: 2, kind: 2, coverHp: 16, wall: false, base: highTex, ov: "" });
      else setTile(n.col, n.row, { z: 2, kind: 0, wall: false, base: highTex, ov: "" });
    });
    if (Math.random() < 0.7) setTile(cx, cy, { kind: 6 });
    const back = nbs[(ri + 3) % nbs.length]; if (back && tAt(back.col, back.row).kind !== 6) setTile(back.col, back.row, { z: 3, kind: 1, wall: true, base: wallTex });
  }"""
    new_tower = """  function stampTower(cx, cy, highTex, wallTex) {
    const tall = Math.random() < 0.55;
    const peakZ = tall ? (Math.random() < 0.5 ? 4 : 3) : 2;
    const rimZ = Math.max(2, peakZ - 1);
    setTile(cx, cy, { z: peakZ, kind: 0, wall: false, base: highTex, ov: "" });
    const nbs = hexNeighbors(cx, cy), ri = (Math.random() * nbs.length) | 0;
    nbs.forEach((n, i) => {
      if (i === ri) setTile(n.col, n.row, { z: Math.max(1, rimZ - 1), kind: 5, wall: false, base: highTex, ov: hexFromCat("dirt_road") });
      else if (i === ((ri + 1) % nbs.length) && tall) setTile(n.col, n.row, { z: Math.max(1, rimZ - 1), kind: 0, wall: false, base: highTex, ov: "" });
      else if (i % 2 === 0) setTile(n.col, n.row, { z: rimZ, kind: 2, coverHp: 16, wall: false, base: highTex, ov: "" });
      else setTile(n.col, n.row, { z: rimZ, kind: 0, wall: false, base: highTex, ov: "" });
    });
    if (Math.random() < 0.72) setTile(cx, cy, { kind: 6 });
    const back = nbs[(ri + 3) % nbs.length];
    if (back && tAt(back.col, back.row).kind !== 6) {
      setTile(back.col, back.row, { z: Math.min(4, peakZ + 1), kind: 1, wall: true, base: wallTex });
    }
  }"""
    t = patch(t, "const peakZ = tall ?", old_tower, new_tower, "js: tall Z3/Z4 sniper perch towers")

    t = patch(
        t,
        "const wallZ = Math.random() < 0.28 ? 3 : 1;",
        'else setTile(c, r, { kind: 1, wall: true, z: 1, base: wallTex, ov: "" });',
        'else { const wallZ = Math.random() < 0.28 ? 3 : 1; setTile(c, r, { kind: 1, wall: true, z: wallZ, base: wallTex, ov: "" }); }',
        "js: taller Z3 monolith wall segments",
    )

    # 6. Species/personality STR, DEX, CON variance + safe gear picking
    t = patch(
        t,
        "function speciesStatMods(meta)",
        "  function buildMemberProfile(facId, sp, level, budget, usedNames) {",
        """  function speciesStatMods(meta) {
    const sp = String(meta?.species || "").toLowerCase();
    if (/(bearkin|minotaur|trollgre|orc|walrus)/.test(sp)) return { str: 2, dex: -1, con: 2 };
    if (/(pigfolk|mutant|undead)/.test(sp)) return { str: 1, dex: 0, con: 1 };
    if (/(saurian|dark elf|sun elf|nomad|macawkin|runner|houndkin|sealkin)/.test(sp)) return { str: -1, dex: 2, con: 0 };
    if (/(filter)/.test(sp)) return { str: 0, dex: 0, con: 2 };
    return { str: 0, dex: 0, con: 0 };
  }
  function buildMemberProfile(facId, sp, level, budget, usedNames) {""",
        "js: species STR/DEX/CON modifiers for contested rolls",
    )
    t = patch(
        t,
        "const sm = speciesStatMods(meta);",
        "      resists: initSpeciesResists(meta), level: Math.min(12, lv), xp: 0, str: 5 + Math.floor(lv / 3), dex: 5 + Math.floor(lv / 3), con: 5 + Math.floor(lv / 3),",
        "      resists: initSpeciesResists(meta), level: Math.min(12, lv), xp: 0, str: Math.max(2, 5 + speciesStatMods(meta).str + Math.floor(lv / 3)), dex: Math.max(2, 5 + speciesStatMods(meta).dex + Math.floor(lv / 3)), con: Math.max(2, 5 + speciesStatMods(meta).con + Math.floor(lv / 3)),",
        "js: apply species STR/DEX/CON stats to sentient units",
    )

    # 7. Distinct weapon profiles: cone (shotgun), chemcone (chemthrower), burst (SMG/MG/carbine), hook (breaching hook), single
    old_cone = """  function getWeaponConeProfile(w) {
    if (!w) return { halfDeg: 0, pellets: 1, mode: "single" };
    const nm = String(w.display_name || "").toLowerCase();
    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 34, pellets: 5, mode: "shotgun" };
    if (/smg|mg|carbine|blaster|auto/.test(nm)) return { halfDeg: 17, pellets: 4, mode: "auto" };
    return { halfDeg: 0, pellets: 1, mode: "single" };
  }"""
    new_cone = """  function getWeaponConeProfile(w) {
    if (!w) return { halfDeg: 0, pellets: 1, mode: "single", rangeCap: 99 };
    const nm = String(w.display_name || "").toLowerCase();
    if (isHookWeapon(w)) return { halfDeg: 0, pellets: 1, mode: "hook", rangeCap: 10 };
    if (isChemWeapon(w)) return { halfDeg: 28, pellets: 4, mode: "chemcone", rangeCap: 7 };
    if (/shotgun|boomstick|auto_5/.test(nm)) return { halfDeg: 34, pellets: 5, mode: "shotgun", rangeCap: 9 };
    if (/mg 15|mg_15/.test(nm)) return { halfDeg: 15, pellets: 5, mode: "burst", rangeCap: 15 };
    if (/smg|carbine|auto pistol|auto/.test(nm)) return { halfDeg: 11, pellets: 3, mode: "burst", rangeCap: 13 };
    return { halfDeg: 0, pellets: 1, mode: "single", rangeCap: 99 };
  }"""
    t = patch(t, 'mode: "chemcone"', old_cone, new_cone, "js: expand weapon profiles (cone, chemcone, burst, hook, single)")

    # 8. Stronger tactical high-ground range, aim & ledge cover bonuses (Z3/Z4 perches!)
    t = patch(
        t,
        "const dzAdv = Math.max(0, tAt(u.col, u.row).z - tz);",
        "const calcEffMaxRange = (u, tz) => u.isFeral ? 1 : Math.min(curWeather?.visCap || 99, Math.round(((u.weapon?.range || 1) * RANGE_MULT)) + Math.max(0, tAt(u.col, u.row).z - tz) * 3);",
        "const calcEffMaxRange = (u, tz) => { if (u.isFeral) return 1; const sz = tAt(u.col, u.row).z; const dzAdv = Math.max(0, sz - tz); return Math.min(curWeather?.visCap || 99, Math.round(((u.weapon?.range || 1) * RANGE_MULT)) + dzAdv * 4 + (sz >= 3 ? 2 : 0)); };",
        "js: stronger tactical range reward for elevated Z3/Z4 perches",
    )
    t = patch(
        t,
        "const perchAim = sz >= 3 ? 2 : 0;",
        "const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) - fogPen - darkPen + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));\n    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff + coverBonus(tgt.col, tgt.row, u.col, u.row));",
        "const perchAim = sz >= 3 ? 2 : 0;\n    const perchCover = (tz >= 3 && tz > sz) ? 2 : 0;\n    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) - fogPen - darkPen + (sz - tz) * 2 + perchAim - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));\n    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff + perchCover + coverBonus(tgt.col, tgt.row, u.col, u.row));",
        "js: Z3/Z4 sniper perch aim + ledge cover bonus",
    )

    # 9. Allow climbing taller ledges (dz <= 2, or dz <= 3 w/ ramp or high DEX) + Contested DEX climb roll!
    old_climb_reach = """        const dz = nt.z - ct.z; if (dz > ((ct.kind === 5 || nt.kind === 5) ? 2 : 1)) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;"""
    new_climb_reach = """        const dz = nt.z - ct.z;
        const maxDz = (ct.kind === 5 || nt.kind === 5 || u.dex >= 7 || u.isFeral) ? 3 : 2;
        if (dz > maxDz) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz >= 2 ? 2.5 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;"""
    t = patch(t, "const maxDz =", old_climb_reach, new_climb_reach, "js: reach permits scaling taller Z3/Z4 ledges at higher move cost")

    old_domove_head = """  function doMove(u, tc, tr, broadcast, isDash) {
    u.col = tc; u.row = tr;
    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"""
    new_domove_head = """  function doMove(u, tc, tr, broadcast, isDash) {
    const oldT = tAt(u.col, u.row), destT = tAt(tc, tr);
    const climbDz = (destT && oldT) ? (destT.z - oldT.z) : 0;
    const slick = !!(curWeather && (curWeather.isWet || curWeather.isSnow));
    if (climbDz >= 2 || (climbDz === 1 && slick && oldT.kind !== 5 && destT.kind !== 5 && Math.random() < 0.35)) {
      const rampCut = (oldT.kind === 5 || destT.kind === 5) ? 4 : 0;
      const climbDc = 9 + (climbDz * 2) + (slick ? 2 : 0) - rampCut;
      const climbRoll = d20() + (u.dex || 5) + (u.isFeral ? 2 : 0);
      if (climbRoll < climbDc) {
        if (isDash) u.canAttack = false; else { u.canMoveOrNade = false; u.movedThisTurn = true; }
        const slipDmg = Math.max(2, climbDz * 2);
        addFloat(u.col, u.row, `SLIP! D${climbRoll}/${climbDc}`, "#ff9b3b");
        pushFeed(`${u.name} slipped climbing Z${destT.z} (DEX ${climbRoll} vs DC ${climbDc})!`, "#ff9b3b");
        damageUnit(u, slipDmg, "Gravity", "Fall", "#ff9b3b", null, "Physical");
        if (CH && !simActive) CH.maybeSpeak(u, "climb_slip", {}, turn, pushFeed, addFloat);
        checkWin(); refreshMaybe(); markDirty(); return;
      }
      addFloat(tc, tr, `CLIMB! ${climbRoll}/${climbDc}`, "#52ff96");
      grantXp(u, 5);
      if (CH && !simActive) CH.maybeSpeak(u, "climb_ok", {}, turn, pushFeed, addFloat);
    }
    u.col = tc; u.row = tr;
    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"""
    t = patch(t, "const climbDc =", old_domove_head, new_domove_head, "js: contested DEX climb checks (+ wet/snow slip risk)")

    # 10. Contested STR Breaching Hook drag (and grapple onto empty tall walls) + Chemthrower hazard cone!
    old_cone_block = """    if (cProf.halfDeg > 0) {
      const maxR = Math.min(cProf.mode === "shotgun" ? 8 : 14, calcEffMaxRange(u, tAt(tc, tr).z));
      const coneHexes = getHexesInCone(u.col, u.row, tc, tr, cProf.halfDeg, maxR);
      const hitPool = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row), ct = tAt(ch.col, ch.row); return cu || ct.kind === 2 || ct.kind === 3 || ct.kind === 9 || ct.kind === 10; });
      const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.42 : 0.48)));"""
    new_cone_block = """    if (cProf.mode === "hook") {
      // Breaching Hook: drags enemy toward shooter on contested STR roll, OR grapples shooter onto tall ledge!
      const hMax = Math.min(cProf.rangeCap, calcEffMaxRange(u, tAt(tc, tr).z));
      if (d > hMax) return;
      fireTracer(u.col, u.row, tc, tr, "#21cbc2", () => {
        if (tgt && tgt.side !== u.side) {
          const hitDmg = Math.max(5, Math.round(u.weapon.damage * 0.7) + Math.floor((u.str || 5) * 0.4));
          simRecWeapon(u.weapon.display_name, "hits", 1); simRecWeapon(u.weapon.display_name, "dmg", hitDmg);
          damageUnit(tgt, hitDmg, u.name, u.weapon.display_name, "#21cbc2", u, "Physical");
          const atkStr = d20() + (u.str || 5);
          const defStr = d20() + (tgt.str || 5) + (tAt(tgt.col, tgt.row).kind === 9 ? 2 : 0);
          if (atkStr > defStr && tgt.hp > 0) {
            const pullSteps = Math.min(4, 2 + Math.floor((atkStr - defStr) / 4));
            const line = hexLine(tgt.col, tgt.row, u.col, u.row);
            let bestSpot = { col: tgt.col, row: tgt.row };
            const startZ = tAt(tgt.col, tgt.row).z;
            for (let si = 1; si <= pullSteps && si < line.length - 1; si++) {
              const cand = line[si];
              if (isBlockedTile(tAt(cand.col, cand.row)) || unitAt(cand.col, cand.row)) break;
              bestSpot = cand;
            }
            if (bestSpot.col !== tgt.col || bestSpot.row !== tgt.row) {
              tgt.col = bestSpot.col; tgt.row = bestSpot.row; invalidateReach();
              const dropZ = startZ - tAt(tgt.col, tgt.row).z;
              addFloat(tgt.col, tgt.row, `DRAG ${atkStr}/${defStr}`, "#21cbc2");
              pushFeed(`${u.name} dragged ${tgt.name} (STR ${atkStr} vs ${defStr})!`, "#21cbc2");
              if (dropZ >= 1) damageUnit(tgt, dropZ * 4, "Gravity", `Fall ${dropZ}z`, "#ff9b3b", null, "Physical");
              if (CH && !simActive) CH.maybeSpeak(u, "hook_pull", {}, turn, pushFeed, addFloat);
            }
          } else {
            addFloat(tgt.col, tgt.row, `BRACED ${defStr}/${atkStr}`, "#c5b66e");
            pushFeed(`${tgt.name} resisted ${u.name}'s hook (STR ${defStr} vs ${atkStr}).`, "#c5b66e");
            if (CH && !simActive) CH.maybeSpeak(u, "hook_resist", {}, turn, pushFeed, addFloat);
          }
        } else if (!tgt && !isBlockedTile(tAt(tc, tr)) && tAt(tc, tr).z >= tAt(u.col, u.row).z + 1) {
          const gRoll = d20() + (u.dex || 5);
          if (gRoll >= 11) {
            u.col = tc; u.row = tr; invalidateReach();
            addFloat(tc, tr, `GRAPPLE! ${gRoll}`, "#21cbc2");
            pushFeed(`${u.name} grappled onto Z${tAt(tc, tr).z}!`, "#21cbc2");
            if (CH && !simActive) CH.maybeSpeak(u, "climb_ok", {}, turn, pushFeed, addFloat);
          } else {
            addFloat(u.col, u.row, `MISS HOOK ${gRoll}`, "#ff9b3b");
            if (CH && !simActive) CH.maybeSpeak(u, "climb_slip", {}, turn, pushFeed, addFloat);
          }
        }
        checkWin(); refreshMaybe();
      }, "hook");
    } else if (cProf.halfDeg > 0) {
      const maxR = Math.min(cProf.rangeCap || (cProf.mode === "shotgun" ? 8 : 14), calcEffMaxRange(u, tAt(tc, tr).z));
      const coneHexes = getHexesInCone(u.col, u.row, tc, tr, cProf.halfDeg, maxR);
      const hitPool = coneHexes.filter((ch) => { const cu = unitAt(ch.col, ch.row), ct = tAt(ch.col, ch.row); return cu || ct.kind === 2 || ct.kind === 3 || ct.kind === 9 || ct.kind === 10; });
      const pelDmg = Math.max(4, Math.round((u.weapon.damage + (u.dmgBonus || 0)) * (cProf.mode === "shotgun" ? 0.42 : cProf.mode === "chemcone" ? 0.46 : 0.48)));"""
    t = patch(t, 'if (cProf.mode === "hook")', old_cone_block, new_cone_block, "js: Breaching Hook contested STR drag + ledge grapple")

    # Mark chemcone hazard pools on impact
    t = patch(
        t,
        'if (cProf.mode === "chemcone")',
        '          } else if (damageTileProp(dest.col, dest.row, pelDmg, "Bullet")) {',
        '          } else if (damageTileProp(dest.col, dest.row, pelDmg, cProf.mode === "chemcone" ? "Acid" : "Bullet")) {\n          } else if (cProf.mode === "chemcone") {\n            const ht = tAt(dest.col, dest.row); if (ht && !ht.wall) { ht.hz = 2; ht.hzTurns = 3; rebakePatch(dest.col, dest.row); }',
        "js: Chemthrower leaves acid hazard tiles across cone",
    )
    t = patch(
        t,
        'damageUnit(vic, pelDmg, u.name, u.weapon.display_name, vic.side === u.side ? "#ff9b3b" : u.colHex, u, cProf.mode === "chemcone" ? "Acid" : "Bullet");',
        'damageUnit(vic, pelDmg, u.name, u.weapon.display_name, vic.side === u.side ? "#ff9b3b" : u.colHex, u, "Bullet");',
        'damageUnit(vic, pelDmg, u.name, u.weapon.display_name, vic.side === u.side ? "#ff9b3b" : u.colHex, u, cProf.mode === "chemcone" ? "Acid" : "Bullet");',
        "js: Chemthrower deals Acid damage type",
    )

    # Draw steel cable line for breaching hook tracers
    t = patch(
        t,
        'tr.proj === "hook"',
        "if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) {",
        'if (tr.proj === "hook") { ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(tr.x0, tr.y0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); ctx.fillStyle = "#c5b66e"; ctx.fillRect(tr.x0 + (tr.x1 - tr.x0) * t1 - 3, tr.y0 + (tr.y1 - tr.y0) * t1 - 3, 6, 6); } else if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) {',
        "js: draw breaching hook cable tracer",
    )

    # Show cone hover preview for chemcone/burst/shotgun using rangeCap
    t = patch(
        t,
        "Math.min(cp.rangeCap ||",
        'const maxR = Math.min(cp.mode === "shotgun" ? 8 : 14, calcEffMaxRange(sel, tAt(hover.col, hover.row).z));',
        'const maxR = Math.min(cp.rangeCap || (cp.mode === "shotgun" ? 8 : 14), calcEffMaxRange(sel, tAt(hover.col, hover.row).z));',
        "js: hover cone preview uses weapon rangeCap",
    )

    # 11. Allow healing adjacent wounded (not just downed!) allies inside doItemOrRevive
    old_itm_rev = """    if (adj && adj.side === u.side && adj.downed > 0 && !adj.looted && hexDist(u.col, u.row, tc, tr) <= 1) {"""
    new_itm_rev = """    if (adj && adj.side === u.side && adj.id !== u.id && adj.hp > 0 && adj.hp < adj.maxHp && idx >= 0 && u.items[idx].role === "heal" && hexDist(u.col, u.row, tc, tr) <= 1) {
      const it = u.items[idx]; u.itemUses[idx]--; u.canItem = false;
      adj.hp = Math.min(adj.maxHp, adj.hp + 12); adj.poison = 0;
      beep(540, 0.12, "sine"); pushFeed(`${u.name} patched ${adj.name} (+12 HP)`, "#52ff96");
      addFloat(adj.col, adj.row, "+12 HP", "#52ff96");
      if (CH && !simActive) CH.maybeSpeak(u, "trade", {}, turn, pushFeed, addFloat);
    } else if (adj && adj.side === u.side && adj.downed > 0 && !adj.looted && hexDist(u.col, u.row, tc, tr) <= 1) {"""
    t = patch(t, "patched ${adj.name}", old_itm_rev, new_itm_rev, "js: allow healing adjacent wounded allies directly")

    # 12. Cold weather contested CON roll vs frostbite damage inside endTurn
    old_end_poison = '      if (u.poison > 0) { u.poison--; damageUnit(u, 3, "Sump Tar", "Poison", "#8c44cc"); }'
    new_end_poison = '''      if (u.poison > 0) { u.poison--; damageUnit(u, 3, "Sump Tar", "Poison", "#8c44cc"); }
      if (curWeather && (curWeather.isSnow || curWeather.id === "blizzard" || curWeather.id === "sleet" || biomeId === "frozen")) {
        const nearFire = hexNeighbors(u.col, u.row).concat([{ col: u.col, row: u.row }]).some((h) => tAt(h.col, h.row)?.hz === 1);
        if (!nearFire) {
          const coldDc = curWeather.id === "blizzard" ? 16 : (curWeather.id === "sleet" || curWeather.id === "heavy snow") ? 13 : 11;
          const coldBonus = Math.round((u.resists?.Cold || 0) * 10);
          const conRoll = d20() + (u.con || 5) + coldBonus;
          if (conRoll < coldDc) {
            const fDmg = curWeather.id === "blizzard" ? 5 : 3;
            u.aimDebuff = Math.min(3, (u.aimDebuff || 0) + 1);
            addFloat(u.col, u.row, `FROST ${conRoll}/${coldDc}`, "#89d4ff");
            damageUnit(u, fDmg, "Frostbite", "Cold", "#89d4ff", null, "Cold");
            if (CH && !simActive) CH.maybeSpeak(u, "frost_fail", {}, turn, pushFeed, addFloat);
          } else if (Math.random() < 0.2 && CH && !simActive) {
            CH.maybeSpeak(u, "frost_save", {}, turn, pushFeed, addFloat);
          }
        }
      }'''
    t = patch(t, "FROST ${conRoll}/${coldDc}", old_end_poison, new_end_poison, "js: cold weather contested CON roll vs frostbite (fire warms!)")

    # 13. Mid-battle AI item trading + upgraded scoreCombatTile params!
    old_ai_move = """        let sc = W.scoreCombatTile({
          t: { z: t.z, kind: t.kind, hz: t.hz, sameSide: t.hzSide === u.side },
          distToFoe: hexDist(nd.col, nd.row, tgt.col, tgt.row),
          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
        });"""
    new_ai_move = """        const _isCold = !!(curWeather && (curWeather.isSnow || curWeather.id === "blizzard" || curWeather.id === "sleet" || biomeId === "frozen"));
        const _nearFire = _isCold && hexNeighbors(nd.col, nd.row).some((h) => tAt(h.col, h.row)?.hz === 1);
        const _dzUp = Math.max(0, t.z - tAt(u.col, u.row).z);
        const _cRisk = _dzUp >= 2 ? (9 + _dzUp * 2 + (curWeather?.isWet || curWeather?.isSnow ? 2 : 0) - 10) : 0;
        let sc = W.scoreCombatTile({
          t: { z: t.z, kind: t.kind, hz: t.hz, sameSide: t.hzSide === u.side },
          distToFoe: hexDist(nd.col, nd.row, tgt.col, tgt.row),
          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
          dex: u.dex, con: u.con, isCold: _isCold, nearWarmth: _nearFire,
          hasHook: isHookWeapon(u.weapon),
          hasSniper: u.weapon?.role === "sniper",
          climbRisk: _cRisk
        });"""
    t = patch(t, "climbRisk: _cRisk", old_ai_move, new_ai_move, "js: pass elevation/climb/cold/hook telemetry into AI weights")

    # Add mid-battle spare heal trading to needy adjacent allies inside executeAiUnit
    t = patch(
        t,
        "const spareHeal =",
        "    if (hpPct <= healThreshold && u.canItem && healIdx >= 0) {",
        """    // Pass spare heal kit to a hurt adjacent ally with zero heals!
    const spareHeal = u.items.findIndex((x, i) => x && x.role === "heal" && u.itemUses[i] > 0);
    if (hpPct > 0.72 && spareHeal >= 0 && u.canItem) {
      const needy = nearAllies.find((a) => !a.isFeral && a.hp / Math.max(1, a.maxHp) < 0.65 && hexDist(u.col, u.row, a.col, a.row) <= 1 && !a.items.some((it, ii) => it && it.role === "heal" && a.itemUses[ii] > 0));
      if (needy) {
        const eSlot = needy.items.indexOf(null);
        if (eSlot >= 0 && u.items.filter((x, i) => x && x.role === "heal" && u.itemUses[i] > 0).length >= 2) {
          needy.items[eSlot] = u.items[spareHeal]; needy.itemUses[eSlot] = u.itemUses[spareHeal];
          u.items[spareHeal] = null; u.itemUses[spareHeal] = 0;
          pushFeed(`${u.name} passed ${needy.items[eSlot].display_name} to ${needy.name}`, "#52ff96");
          if (CH && !simActive) CH.maybeSpeak(u, "trade", {}, turn, pushFeed, addFloat);
        } else {
          selItemIdx = spareHeal; doItemOrRevive(u, needy.col, needy.row, false);
        }
      }
    }
    if (hpPct <= healThreshold && u.canItem && healIdx >= 0) {""",
        "js: AI passes spare heals / patches adjacent wounded allies",
    )

    # 14. Screensaver level variance (rookies, crews, vets, solo bosses, mixed squads!)
    old_spawn_match = """    units = ordered.flatMap((f, idx) => (idx === 0 && customParty) ? spawnSquad(idx, f, customParty) : (mode === "crawl" && encCfg) ? spawnSquad(idx, f, null, encCfg.eCount, encCfg.avgLv, encCfg.avgBudget) : spawnSquad(idx, f, null, 3, 1, 105));"""
    new_spawn_match = """    const screenTierTags = [];
    units = ordered.flatMap((f, idx) => {
      if (idx === 0 && customParty) return spawnSquad(idx, f, customParty);
      if (mode === "crawl" && encCfg) return spawnSquad(idx, f, null, encCfg.eCount, encCfg.avgLv, encCfg.avgBudget);
      if (mode === "screen") {
        const roll = Math.random();
        let cnt = 3, lv = 1, bud = 100, tag = "Crew";
        if (roll < 0.20) { cnt = 4; lv = 1 + ((Math.random() * 2) | 0); bud = 88; tag = "Rookie Pack"; }
        else if (roll < 0.42) { cnt = 3; lv = 2 + ((Math.random() * 3) | 0); bud = 122; tag = "Street Squad"; }
        else if (roll < 0.65) { cnt = 2; lv = 4 + ((Math.random() * 4) | 0); bud = 165; tag = "Veterans"; }
        else if (roll < 0.80) { cnt = 1; lv = 7 + ((Math.random() * 4) | 0); bud = 215; tag = "Boss Solo"; }
        else { cnt = 3; lv = 1 + ((Math.random() * 6) | 0); bud = 145; tag = "Mixed"; }
        screenTierTags.push(`${f.name.split(" ")[0]} LV${lv} ${tag}`);
        return spawnSquad(idx, f, null, cnt, lv, bud);
      }
      return spawnSquad(idx, f, null, 3, 1, 105);
    });"""
    t = patch(t, "const screenTierTags =", old_spawn_match, new_spawn_match, "js: Screensaver multi-tier level variance (LV 1 to 10)")
    t = patch(
        t,
        "screenTierTags.length ?",
        'pushFeed(`${encCfg?.label ? `${encCfg.label}: ` : ""}${ordered.map((f) => f.name).join(" vs ")} — ${BIOMES[biomeId].name}`, "#21cbc2");',
        'pushFeed(`${encCfg?.label ? `${encCfg.label}: ` : ""}${screenTierTags.length ? screenTierTags.join(" vs ") : ordered.map((f) => f.name).join(" vs ")} - ${BIOMES[biomeId].name}`, "#21cbc2");',
        "js: display Screensaver squad tiers in kill feed (no em dash)",
    )

    # 15. Soft camera clamp inside map bounds (fixes black void on left/edges!)
    old_cam_lerp = """    if (Math.abs(targetCamX - camX) > 0.4 || Math.abs(targetCamY - camY) > 0.4) { camX += (targetCamX - camX) * 0.18; camY += (targetCamY - camY) * 0.18; needsDraw = true; }"""
    new_cam_lerp = """    if (tiles.length) {
      const maxWXMap = (cols - 1) * COL_STEP, maxWYMap = (rows - 1) * ROW_STEP;
      const halfSpanX = Math.min((viewW * 0.42) / zoom, maxWXMap * 0.48);
      const halfSpanY = Math.min((viewH * 0.42) / zoom, maxWYMap * 0.48);
      targetCamX = clamp(targetCamX, halfSpanX, Math.max(halfSpanX, maxWXMap - halfSpanX));
      targetCamY = clamp(targetCamY, halfSpanY - 24, Math.max(halfSpanY, maxWYMap - halfSpanY + 24));
    }
    if (Math.abs(targetCamX - camX) > 0.4 || Math.abs(targetCamY - camY) > 0.4) { camX += (targetCamX - camX) * 0.18; camY += (targetCamY - camY) * 0.18; needsDraw = true; }"""
    t = patch(t, "const halfSpanX =", old_cam_lerp, new_cam_lerp, "js: clamp camera inside hex map bounds")

    # 16. Scrub em/en dashes in visible JS pushFeed/bot-msg template literals
    t = t.replace("\u2014", "-").replace("\u2013", "-")

    JS.write_text(t, encoding="utf-8")

    # Quick syntax verification
    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS] node --check tactics.js -> ZERO SYNTAX ERRORS")
        else:
            print(f"[FAIL] node --check tactics.js:\n{res.stderr}")
    except FileNotFoundError:
        print("[note] node not installed; skipped node --check.")


if __name__ == "__main__":
    patch_names()
    patch_ai_weights()
    patch_injector()
    patch_index()
    patch_tactics()
    print("\nDONE! Run 'python tools/inject_scraped_items.py' if you want items_db.json regenerated cleanly without blaster_rifle, then Ctrl+Shift+R!")