#!/usr/bin/env python3
"""tools/patch_part9_mud_rebar_hospital_poses.py
Part 9 upgrade for Radiopunk Tactics:
  1. Multi-variant noise muddying & soil/soot speckle on hex regions (Pi-safe variant cap).
  2. 6 distinct rebar/wreckage inline SVGs.
  3. New 'hospital' map: H-shaped St. Vaster Ruin, 20 Z-levels (Z0..Z19), 2 overhead skywalk bridges, fast ladders.
  4. Better fog/portrait layering (atmoCv blits beneath unit portraits & selections).
  5. Per-tile material properties (fire->fog, shadow weight, puddles, moveCost variance 0.65..3.2).
  6. Organic cellular-automata acid pool dispersment with frayed edge rims.
  7. Per-Z-level CON falling checks (>=2Z), double-shove off ledges, steep up/down height shooting math.
  8. AI weights aware of ledge shoves, ladders, and steep elevation differentials.
  9. Pose system foundation (standing 6/7, crouching 4/7, prone 2/7, crawling 1/7) wired to [P], HUD & LoS.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"
CSS = DIR / "styles.css"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p9.bak")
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
    for sel_end in [
        '<option value="marsh">Lowland Marsh (Swamp &amp; Woods)</option>',
        '<option value="marsh">Lowland Marsh</option>',
    ]:
        if sel_end in t and 'value="hospital"' not in t.split(sel_end, 1)[1][:120]:
            opt = '\n                  <option value="hospital">St. Vaster Ruin (20-Z Hospital &amp; Skywalks)</option>' if "Swamp" in sel_end else '\n                <option value="hospital">St. Vaster Ruin (20-Z Hospital)</option>'
            t = t.replace(sel_end, sel_end + opt)
            print(f"[ok]   index: added hospital option after {sel_end[:32]}...")
    # Second select may still lack hospital if first replaced only one variant
    if t.count('value="hospital"') == 1 and '<option value="marsh">Lowland Marsh</option>' in t:
        t = t.replace(
            '<option value="marsh">Lowland Marsh</option>',
            '<option value="marsh">Lowland Marsh</option>\n                <option value="hospital">St. Vaster Ruin (20-Z Hospital)</option>',
            1,
        )
        print("[ok]   index: added hospital option to host-biome")
    IDX.write_text(t, encoding="utf-8")


def patch_css() -> None:
    if not CSS.exists():
        return
    bak(CSS)
    t = CSS.read_text(encoding="utf-8")
    if ".pose-chip" not in t:
        t += """
/* Part 9: Unit pose pill (height out of 7) */
.pose-chip {
  font-family: inherit;
  font-size: 8px;
  font-weight: 700;
  padding: 1px 5px;
  border: 1px solid var(--ink);
  background: #dfd07d;
  color: #080807;
  cursor: pointer;
  box-shadow: none;
}
.pose-chip.is-low { background: #21cbc2; }
.pose-chip.is-prone { background: #ff9b3b; }
"""
        CSS.write_text(t, encoding="utf-8")
        print("[ok]   styles.css: added pose-chip badge styling")


def patch_ai_weights() -> None:
    if not AIW.exists():
        return
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")

    old_sig = """    const {
      t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount,
      dex, con, isCold, nearWarmth, hasHook, hasSniper, climbRisk
    } = params;"""
    new_sig = """    const {
      t, distToFoe, optRange, cover, hasLoS, impulsive, smart, personality, goalId, hpPct, repeatCount,
      dex, con, isCold, nearWarmth, hasHook, hasSniper, climbRisk, foeNearDrop, isLadder, isBridge, targetZ
    } = params;"""
    t = patch(t, "foeNearDrop", old_sig, new_sig, "ai_weights: add ledge-shove, ladder, bridge & targetZ params")

    old_zw = """    const zWeight = (hasSniper || personality === "sniper") ? (smart ? 6.0 : 3.2) : (smart ? 3.8 : 1.6);
    const perchBonus = t.z >= 3 ? (hasSniper ? 14 : (smart ? 7 : 3)) : 0;"""
    new_zw = """    const tZ = typeof targetZ === "number" ? targetZ : 0;
    const zAdv = t.z - tZ;
    const zWeight = (hasSniper || personality === "sniper") ? (smart ? 4.4 : 2.6) : (smart ? 2.4 : 1.2);
    const perchBonus = (zAdv >= 4 ? (hasSniper ? 22 : 12) : zAdv >= 2 ? (hasSniper ? 12 : 6) : 0) + (zAdv <= -4 ? -12 : 0);
    const ladderBonus = (isLadder && zAdv < 4) ? (smart ? 9 : 4) : 0;
    const bridgeBonus = (isBridge && hasLoS) ? (smart ? 7 : 3) : 0;
    const shoveBonus = (foeNearDrop && distToFoe <= 4) ? (smart ? 18 : 8) : 0;"""
    t = patch(t, "const shoveBonus =", old_zw, new_zw, "ai_weights: reward height advantage, ladders, bridges & ledge-shove setups")

    t = patch(
        t,
        "+ ladderBonus + bridgeBonus + shoveBonus",
        "let sc = -Math.abs(distToFoe - rangePref) * 1.15 + (t.z * zWeight) + perchBonus + (cover * (smart ? 3.1 : 1.35));",
        "let sc = -Math.abs(distToFoe - rangePref) * 1.15 + (Math.min(12, t.z) * zWeight * 0.65) + perchBonus + ladderBonus + bridgeBonus + shoveBonus + (cover * (smart ? 3.1 : 1.35));",
        "ai_weights: blend new vertical/shove scores into combat tile value",
    )

    # Penalize thick mud/puddle drag lightly when moving
    t = patch(
        t,
        "t.moveCost && t.moveCost >= 1.8",
        "if (t.kind === 6) sc += (goalId === \"greedy\" || personality === \"scavenger\") ? 18 : 8;",
        "if (t.moveCost && t.moveCost >= 1.8) sc -= smart ? 5 : 2;\n    if (t.kind === 6) sc += (goalId === \"greedy\" || personality === \"scavenger\") ? 18 : 8;",
        "ai_weights: lightly avoid deep mud/puddle drag tiles",
    )

    AIW.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Dynamic layerH (5px on 20-Z hospital, 8px elsewhere) + extra terrainPadY headroom!
    t = patch(
        t,
        "let layerH = 8;",
        "const COL_STEP = 31, ROW_STEP = 26, LAYER_H = 8;",
        "const COL_STEP = 31, ROW_STEP = 26, LAYER_H = 8;\n  let layerH = 8;",
        "tactics: add dynamic layerH for 20-Z hospital verticality",
    )
    t = patch(
        t,
        "const terrainPadX = 64, terrainPadY = 152;",
        "const terrainPadX = 64, terrainPadY = 96;",
        "const terrainPadX = 64, terrainPadY = 152;",
        "tactics: raise terrainPadY to 152 for 20-Z tower headroom",
    )

    # 2. Add TILE_PROPS, POSE_DEFS & St. Vaster Ruin (hospital) biome!
    mat_pose_block = """  // Per-tile material properties: move speed drag, fire->fog generation, shadow weight & fuel
  const TILE_PROPS = {
    concrete:     { label: "Concrete",      cost: 0.80, fireFog: 1, shadow: 1.0, fuel: 0.05 },
    tile_floor:   { label: "Hospital Tile", cost: 0.72, fireFog: 1, shadow: 0.8, fuel: 0.05 },
    steel_bridge: { label: "Skywalk Deck",  cost: 0.85, fireFog: 0, shadow: 1.4, fuel: 0.00 },
    gravel:       { label: "Gravel/Rubble", cost: 1.38, fireFog: 2, shadow: 1.1, fuel: 0.10 },
    grass:        { label: "Brush/Grass",   cost: 1.18, fireFog: 4, shadow: 1.3, fuel: 0.35 },
    mud:          { label: "Mud/Sump",      cost: 2.05, fireFog: 5, shadow: 1.2, fuel: 0.05 },
    water:        { label: "Flood Water",   cost: 2.45, fireFog: 5, shadow: 0.9, fuel: 0.00 },
    acid:         { label: "Acid Pool",     cost: 1.95, fireFog: 4, shadow: 1.0, fuel: 0.00 },
    sand:         { label: "Loose Silt",    cost: 1.42, fireFog: 2, shadow: 1.0, fuel: 0.05 },
    snow:         { label: "Packed Snow",   cost: 1.55, fireFog: 3, shadow: 0.9, fuel: 0.00 },
    ladder:       { label: "Steel Ladder",  cost: 1.00, fireFog: 0, shadow: 1.1, fuel: 0.00 },
  };
  // Unit stance / pose foundation (occupies Z-height out of 7 for LoS, cover & future stealth)
  const POSE_DEFS = {
    standing:  { id: "standing",  label: "STAND", height: 6, ac: 0, aim: 0,  moveMult: 1.00 },
    crouching: { id: "crouching", label: "CROUCH",height: 4, ac: 1, aim: 1,  moveMult: 0.78 },
    prone:     { id: "prone",     label: "PRONE", height: 2, ac: 3, aim: 2,  moveMult: 0.45 },
    crawling:  { id: "crawling",  label: "CRAWL", height: 1, ac: 3, aim: -1, moveMult: 0.35 },
  };
  const POSE_ORDER = ["standing", "crouching", "prone", "crawling"];
  const getPoseDef = (u) => POSE_DEFS[(u && u.pose) || "standing"] || POSE_DEFS.standing;
"""
    t = patch(t, "const TILE_PROPS =", "  const BIOMES = {", mat_pose_block + "  const BIOMES = {", "tactics: add TILE_PROPS materials & POSE_DEFS (height out of 7)")

    t = patch(
        t,
        "hospital: {",
        '    marsh:  { name: "Lowland Marsh",',
        '    hospital: { name: "St. Vaster Ruin", bg: "#101314", floorA: "rock_gray", floorB: "cracked", high: "abstract_light", wall: "rock_graybrown", road: "abstract_dark", acid: "water_shallow_green", water: "water_deep", ov: "", sideLo: ["#3e4547","#2b3032","#1b1f21"], sideHi: ["#5a6366","#41494c","#2a3033"] },\n    marsh:  { name: "Lowland Marsh",',
        "tactics: add St. Vaster Ruin (hospital) biome",
    )

    # 3. Expand REBAR_IMGS from 2 to 6 distinct industrial wreckage SVG silhouettes!
    old_rebar = re.compile(r"  const REBAR_IMGS = \[.*?\].map\(\(u\) => \{ const im = new Image\(\); im\.src = u; return im; \}\);", flags=re.DOTALL)
    new_rebar = """  const REBAR_IMGS = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M8 24 L3 10 L7 7 M14 25 L17 5 L22 3 M29 26 L37 11 L41 13" stroke="#7a3e26" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M20 26 L24 12" stroke="#99a1a6" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="12" r="2" fill="#222"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M6 22 L14 8 M31 23 L40 9" stroke="#5d666b" stroke-width="3.2" stroke-linecap="round"/><path d="M12 26 L9 11 M25 26 L29 6 L34 8" stroke="#8a4424" stroke-width="2" fill="none"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M5 26 L10 6 L16 6 L19 26 M25 26 L29 10 L35 12 L38 26" stroke="#6d3a24" stroke-width="2.1" fill="none"/><path d="M7 16 L18 16 M27 18 L37 19" stroke="#4a4f52" stroke-width="1.8"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M10 26 L8 12 L3 6 M18 27 L20 4 M24 27 L28 9 L36 4 M33 25 L39 14" stroke="#8d4628" stroke-width="2.0" fill="none"/><polygon points="10,27 32,27 28,20 14,21" fill="#52544f" stroke="#080807" stroke-width="1"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M4 24 L12 8 L22 14 L30 6 L40 22" stroke="#4b5357" stroke-width="2.4" fill="none"/><path d="M12 8 L12 25 M30 6 L30 25" stroke="#7c4a2e" stroke-width="1.8"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="32" viewBox="0 0 44 32"><path d="M6 26 L6 10 L38 10 L38 26" stroke="#737d82" stroke-width="2.1" fill="none"/><path d="M14 26 L14 10 M22 26 L22 10 M30 26 L30 10" stroke="#535c61" stroke-width="1.5"/><path d="M4 13 L18 7" stroke="#a64f2a" stroke-width="2"/></svg>',
  ].map((svg) => { const im = new Image(); im.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg); return im; });"""
    if old_rebar.search(t):
        t = old_rebar.sub(new_rebar, t, count=1)
        print("[ok]   tactics: expanded REBAR_IMGS to 6 distinct industrial wreckage SVGs")
    else:
        print("[warn] tactics: REBAR_IMGS regex did not match")

    # 4. Update hexCenterWorld, setTile, pickHexAtScreen to use dynamic layerH + deeper Z19 pick scan!
    t = patch(
        t,
        "return { cx, baseCy, cy: baseCy - (z || 0) * layerH };",
        "return { cx, baseCy, cy: baseCy - (z || 0) * LAYER_H };",
        "return { cx, baseCy, cy: baseCy - (z || 0) * layerH };",
        "tactics: hexCenterWorld uses dynamic layerH",
    )
    t = patch(
        t,
        "if (patch.z !== undefined) t.topY = t.wy - t.z * layerH;",
        "if (patch.z !== undefined) t.topY = t.wy - t.z * LAYER_H;",
        "if (patch.z !== undefined) t.topY = t.wy - t.z * layerH;",
        "tactics: setTile uses dynamic layerH",
    )
    t = patch(
        t,
        "rEst + 9, 0, rows - 1",
        "for (let r = clamp(rEst + 6, 0, rows - 1); r >= clamp(rEst - 3, 0, rows - 1); r--)",
        "for (let r = clamp(rEst + 9, 0, rows - 1); r >= clamp(rEst - 4, 0, rows - 1); r--)",
        "tactics: expand pickHexAtScreen vertical scan for Z19 roofs",
    )

    # 5. Helper for capped multi-variant hex pools (rich variety, Pi-safe!) + natural organic acid + Hospital H-ruin builder!
    map_helpers = """  function getHexPool(cat, maxV) {
    const arr = (HEX_CATS[cat] && HEX_CATS[cat].length) ? HEX_CATS[cat] : [];
    if (!arr.length) return [""];
    const cap = (window.RPT_POTATO_MODE || gfxTier >= 2) ? Math.min(3, maxV || 3) : Math.min(6, maxV || 6);
    if (arr.length <= cap) return arr.slice();
    const out = [];
    for (let i = 0; i < cap; i++) out.push(arr[(i * Math.floor(arr.length / cap)) % arr.length]);
    return out;
  }
  function defaultMatForBiome(bId, z, kind) {
    if (kind === 11) return "ladder";
    if (kind === 4) return "acid";
    if (kind === 7) return "water";
    if (bId === "hospital") return z >= 10 ? "tile_floor" : "concrete";
    if (bId === "cargo") return z >= 1 ? "concrete" : "gravel";
    if (bId === "frozen") return z >= 1 ? "snow" : (Math.random() < 0.35 ? "gravel" : "snow");
    if (bId === "silt") return z >= 1 ? "gravel" : "sand";
    if (bId === "marsh") return Math.random() < 0.42 ? "mud" : "grass";
    return Math.random() < 0.45 ? "gravel" : "concrete";
  }
  function assignTileCost(t) {
    const mp = TILE_PROPS[t.mat] || TILE_PROPS.concrete;
    const v = 0.84 + Math.random() * 0.42; // wide per-tile speed variance!
    const pud = t.puddle ? (0.65 + Math.random() * 0.55) : 0;
    t.moveCost = Number(clamp((mp.cost * v) + pud, 0.65, 3.2).toFixed(2));
  }
  function scatterAcidPools(tAc, tAcEdge, count) {
    for (let i = 0; i < count; i++) {
      const sc = 5 + ((Math.random() * (cols - 10)) | 0);
      const sr = 5 + ((Math.random() * (rows - 10)) | 0);
      const blobs = [{ c: sc, r: sr }];
      const targetSize = 5 + ((Math.random() * 9) | 0);
      for (let step = 0; step < targetSize * 3 && blobs.length < targetSize; step++) {
        const seed = pick(blobs);
        const nb = pick(hexNeighbors(seed.c, seed.r));
        if (!nb || nb.c <= 2 || nb.c >= cols - 3 || nb.r <= 2 || nb.r >= rows - 3) continue;
        if (blobs.some((b) => b.c === nb.col && b.r === nb.row)) continue;
        const nt = tAt(nb.col, nb.row);
        if (nt.wall || nt.z >= 3 || nt.bridge) continue;
        if (Math.random() < 0.72) blobs.push({ c: nb.col, r: nb.row });
      }
      blobs.forEach((b) => {
        setTile(b.c, b.r, { kind: 4, wall: false, base: tAc, mat: "acid", puddle: false, acidEdge: false });
        assignTileCost(tAt(b.c, b.r));
      });
      // Frayed organic olive/swamp rim around irregular acid pools
      blobs.forEach((b) => {
        hexNeighbors(b.c, b.r).forEach((n) => {
          const nt = tAt(n.col, n.row);
          if (nt.kind === 0 && !nt.wall && !nt.bridge && Math.random() < 0.58) {
            nt.acidEdge = true; nt.base = tAcEdge || nt.base; nt.puddle = Math.random() < 0.35; assignTileCost(nt);
          }
        });
      });
    }
  }
  function placeLadder(c, r, z, baseTex) {
    if (!inB(c, r)) return;
    setTile(c, r, { kind: 11, ladder: true, wall: false, z, base: baseTex, mat: "ladder", ov: "", puddle: false });
    assignTileCost(tAt(c, r));
  }
  function buildHospitalLayout(pTile, pSteel, pConc, pWall, pAc, pSw) {
    // H-shaped ruined city hospital across Z0..Z19 with 2 overhead skywalk bridges & fast ladder shafts!
    const w0 = Math.max(4, Math.floor(cols * 0.16));
    const w1 = Math.max(w0 + 5, Math.floor(cols * 0.36));
    const e0 = Math.min(cols - 10, Math.floor(cols * 0.64));
    const e1 = Math.min(cols - 5, Math.floor(cols * 0.84));
    const rTop = Math.max(3, Math.floor(rows * 0.14));
    const rBot = Math.min(rows - 4, Math.floor(rows * 0.86));
    const rMid = Math.floor((rTop + rBot) * 0.5);
    const rBrTop = Math.floor(rTop + (rBot - rTop) * 0.27);
    const rBrBot = Math.floor(rTop + (rBot - rTop) * 0.73);

    // West & East Wing multi-tier decks (Z2 entry -> Z6 lower ward -> Z10 mid ward -> Z14 surgical -> Z18-19 roof!)
    const paintWing = (c0, c1) => {
      for (let r = rTop; r <= rBot; r++) {
        const distMid = Math.abs(r - rMid) / Math.max(1, (rBot - rTop) * 0.5);
        let baseZ = distMid > 0.78 ? 6 : distMid > 0.45 ? 10 : distMid > 0.18 ? 14 : 18;
        if (Math.abs(r - rMid) <= 1) baseZ = 19; // tall rooftop HVAC spine!
        for (let c = c0; c <= c1; c++) {
          const edge = (c === c0 || c === c1 || r === rTop || r === rBot);
          const door = (r === rTop + 1 || r === rBot - 1 || r === rMid || r === rBrTop || r === rBrBot);
          if (edge && !door && Math.random() < 0.48) {
            setTile(c, r, { z: Math.min(19, baseZ + 1), kind: 1, wall: true, base: pick(pWall), mat: "concrete" });
          } else {
            const zHere = (c === c0 || c === c1) && r !== rBrTop && r !== rBrBot ? Math.max(2, baseZ - 4) : baseZ;
            const kind = (!edge && Math.random() < 0.12) ? 2 : (!edge && Math.random() < 0.05) ? 3 : (!edge && Math.random() < 0.08) ? 6 : 0;
            setTile(c, r, { z: zHere, kind, wall: false, base: pick(zHere >= 10 ? pTile : pConc), mat: zHere >= 10 ? "tile_floor" : "concrete", coverHp: kind === 2 ? 14 : kind === 3 ? 8 : 0 });
            assignTileCost(tAt(c, r));
          }
        }
      }
      // Multiple ladder shafts inside & outside wings for rapid vertical flanking
      const cm = Math.floor((c0 + c1) * 0.5);
      [[c0 - 1, rTop + 2, 0], [c0, rTop + 2, 6], [c1 + 1, rBot - 2, 0], [c1, rBot - 2, 6],
       [cm, rTop + 4, 6], [cm, rTop + 5, 10], [cm, rBrTop, 14], [cm, rMid - 2, 18],
       [cm, rBot - 4, 6], [cm, rBot - 5, 10], [cm, rBrBot, 10], [cm, rMid + 2, 18]
      ].forEach(([lc, lr, lz]) => placeLadder(lc, lr, lz, pick(pSteel)));
    };
    paintWing(w0, w1);
    paintWing(e0, e1);

    // Central ground-level shattered atrium / ambulance drop-off (Z2) with ins and outs
    for (let r = rMid - 2; r <= rMid + 2; r++) for (let c = w1 + 1; c < e0; c++) {
      const k = Math.random() < 0.12 ? 2 : Math.random() < 0.06 ? 3 : 0;
      setTile(c, r, { z: 2, kind: k, wall: false, base: pick(pConc), mat: "concrete", coverHp: k === 2 ? 12 : k === 3 ? 8 : 0, puddle: Math.random() < 0.25 });
      assignTileCost(tAt(c, r));
    }
    placeLadder(w1 + 1, rMid, 2, pick(pSteel));
    placeLadder(e0 - 1, rMid, 2, pick(pSteel));

    // TWO overhead flanking skywalk bridges (Upper Z14 & Lower Z10)
    const buildSkywalk = (brRow, zLv) => {
      for (let c = w1; c <= e0; c++) {
        for (let dr = 0; dr <= 1; dr++) {
          const r = brRow + dr;
          const cov = (dr === 0 && (c === w1 + 3 || c === e0 - 3)) ? 2 : 0;
          setTile(c, r, { z: zLv, kind: cov, wall: false, bridge: true, base: pick(pSteel), mat: "steel_bridge", coverHp: cov ? 14 : 0, puddle: false });
          assignTileCost(tAt(c, r));
        }
      }
      // Emergency side drop-ladders onto courtyard/alleys from mid-bridge!
      const cMid = Math.floor((w1 + e0) * 0.5);
      placeLadder(cMid, brRow + 1, zLv, pick(pSteel));
      placeLadder(cMid, brRow + 2, 2, pick(pSteel));
      placeLadder(w1 + 1, brRow, zLv, pick(pSteel));
      placeLadder(e0 - 1, brRow, zLv, pick(pSteel));
    };
    buildSkywalk(rBrTop, 14);
    buildSkywalk(rBrBot, 10);

    // Scatter organic acid spill inside courtyard
    scatterAcidPools(pAc, pSw, 2);
  }
"""
    t = patch(t, "function buildHospitalLayout(", "  function buildMap(bId, sIdx) {", map_helpers + "  function buildMap(bId, sIdx) {", "tactics: add mud/pool helpers, organic acid pools, ladders & 20-Z Hospital H-ruin layout")

    # 6. Upgrade buildMap(): set layerH, multi-variant noise muddying, puddles, organic acid, and hospital branch!
    old_bm_head = """    const bio = BIOMES[biomeId];
    const tFA = hexRandFromCat(bio.floorA) || hexFromCat("rock_graybrown"), tFB = hexRandFromCat(bio.floorB) || tFA;
    const tHi = hexRandFromCat(bio.high) || tFB, tWa = hexRandFromCat(bio.wall) || tHi, tRd = hexRandFromCat(bio.road) || tFB;
    const tAc = hexRandFromCat(bio.acid) || tFB, tWt = hexRandFromCat(bio.water) || tAc, tOv = bio.ov ? hexRandFromCat(bio.ov) : "";
    const tRing = "", tDirt = hexFromCat("dirt_road");
    if (!simActive) [tFA, tFB, tHi, tWa, tRd, tAc, tWt, tOv, tRing, tDirt, hexFromCat("fire")].forEach((u) => getImg(u, true));
    const sA = Math.random() * 100, sB = Math.random() * 100;
    const nFn = (c, r, sc, sd) => Math.sin(c * sc + sd) * Math.cos(r * sc * 1.1 - sd * 0.7) + 0.5 * Math.sin((c + r) * sc * 0.6 + sd);
    tiles = new Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n1 = nFn(c, r, 0.23, sA), n2 = nFn(c, r, 0.16, sB);
      let z = n1 > 0.72 ? 1 : 0, kind = 0, base = z === 1 ? tHi : (n1 > 0.15 ? tFA : tFB), ov = "";
      if (z === 0 && n2 < -0.92 && c > 4 && c < cols - 5 && r > 4 && r < rows - 5) { kind = n2 < -1.12 ? 7 : 4; base = kind === 7 ? tWt : tAc; }
      else if (z === 0 && tOv && n2 > 0.78 && Math.random() < 0.35) ov = tOv;
      const baseFog = (curWeather?.id === "blizzard" || curWeather?.id === "fog") ? (n2 > 0 ? 4 : 2) : (curWeather?.isWet || curWeather?.isSnow) ? (n2 > 0.2 ? 2 : 0) : 0;
      const _wx = c * COL_STEP, _wy = r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0);
      tiles[r * cols + c] = { z, base, ov, kind, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null, wx: _wx, wy: _wy, topY: _wy - z * LAYER_H };
    }"""

    new_bm_head = """    layerH = (biomeId === "hospital") ? 5 : 8;
    const bio = BIOMES[biomeId];
    const pFA = getHexPool(bio.floorA, 5), pFB = getHexPool(bio.floorB, 5), pHi = getHexPool(bio.high, 4);
    const pWa = getHexPool(bio.wall, 4), pRd = getHexPool(bio.road, 4);
    const tAc = hexRandFromCat(bio.acid) || pFB[0], tWt = hexRandFromCat(bio.water) || tAc, tOv = bio.ov ? hexRandFromCat(bio.ov) : "";
    const tSw = hexRandFromCat("swamp_warm") || hexRandFromCat("cracked") || pFB[0];
    const tFA = pFA[0], tFB = pFB[0], tHi = pHi[0], tWa = pWa[0], tRd = pRd[0];
    const tRing = "", tDirt = hexFromCat("dirt_road");
    if (!simActive) {
      const seenU = new Set();
      pFA.concat(pFB, pHi, pWa, pRd, [tAc, tWt, tSw, tOv, tDirt, hexFromCat("fire")]).forEach((u) => {
        if (u && !seenU.has(u)) { seenU.add(u); getImg(u, true); }
      });
    }
    const sA = Math.random() * 100, sB = Math.random() * 100, sC = Math.random() * 100;
    const nFn = (c, r, sc, sd) => Math.sin(c * sc + sd) * Math.cos(r * sc * 1.1 - sd * 0.7) + 0.5 * Math.sin((c + r) * sc * 0.6 + sd);
    tiles = new Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n1 = nFn(c, r, 0.23, sA), n2 = nFn(c, r, 0.16, sB), n3 = nFn(c, r, 0.58, sC);
      let z = (biomeId === "hospital") ? 0 : (n1 > 0.72 ? 1 : 0);
      let kind = 0;
      // Realistic noise muddying: blend multiple variants within same-colored regions!
      let pool = z === 1 ? pHi : (n1 > 0.18 ? pFA : (n1 < -0.25 ? pFB : (n3 > 0 ? pFA : pFB)));
      if (biomeId !== "hospital" && Math.abs(n1 - 0.18) < 0.18 && n3 > 0.15) pool = pFB;
      let base = pool[Math.abs(Math.floor((n3 + 2) * 11 + c * 3 + r * 5)) % pool.length] || tFA;
      let ov = "";
      if (biomeId !== "hospital" && z === 0 && n2 < -1.16 && c > 4 && c < cols - 5 && r > 4 && r < rows - 5) { kind = 7; base = tWt; }
      else if (z === 0 && tOv && n2 > 0.72 && Math.random() < 0.36) ov = tOv;
      const mat = defaultMatForBiome(biomeId, z, kind);
      const isPuddle = (z === 0 && kind === 0 && ((curWeather && curWeather.isWet) || biomeId === "marsh" || biomeId === "shaft") && n3 < -0.58 && Math.random() < 0.55);
      const mudSpeck = Math.abs(n3 * 0.6 + n1 * 0.4);
      const baseFog = (curWeather?.id === "blizzard" || curWeather?.id === "fog") ? (n2 > 0 ? 4 : 2) : (curWeather?.isWet || curWeather?.isSnow) ? (n2 > 0.2 ? 2 : 0) : 0;
      const _wx = c * COL_STEP, _wy = r * ROW_STEP + ((c & 1) ? Math.round(ROW_STEP * 0.5) : 0);
      const tt = { z, base, ov, kind, mat, puddle: isPuddle, mudSpeck, moveCost: 1, bridge: false, ladder: false, acidEdge: false, coverHp: 0, hz: 0, hzTurns: 0, wall: false, scorch: false, fog: clamp(baseFog + (z === 0 && n2 > 0.5 ? 2 : 0), 0, 7), dark: 0, glow: null, wx: _wx, wy: _wy, topY: _wy - z * layerH };
      assignTileCost(tt);
      tiles[r * cols + c] = tt;
    }
    if (biomeId === "hospital") {
      buildHospitalLayout(pHi, pRd, pFA, pWa, tAc, tSw);
    } else {
      scatterAcidPools(tAc, tSw, sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5);
    }"""
    t = patch(t, "buildHospitalLayout(pHi", old_bm_head, new_bm_head, "tactics: multi-variant noise muddying, puddles, organic acid & hospital builder")

    # Skip extra random buildings/walls on top of the engineered Hospital layout!
    t = patch(
        t,
        'if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 3',
        "for (let i = 0; i < (sizeIdx === 0 ? 3 : sizeIdx === 1 ? 5 : 8); i++)",
        'if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 3 : sizeIdx === 1 ? 5 : 8); i++)',
        "tactics: preserve clean H-shape on Hospital map",
    )
    t = patch(
        t,
        'if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 4',
        "for (let i = 0; i < (sizeIdx === 0 ? 4 : sizeIdx === 1 ? 7 : 11); i++) stampBendingWall",
        'if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 4 : sizeIdx === 1 ? 7 : 11); i++) stampBendingWall',
        "tactics: keep Hospital courtyard lanes clean",
    )
    t = patch(
        t,
        "if (tt.kind === 11) continue;",
        "        const tt = tAt(c, r); tt.spVar = (Math.random() * 6) | 0;",
        "        const tt = tAt(c, r); tt.spVar = (Math.random() * 6) | 0;\n        if (tt.kind === 11) continue;",
        "tactics: never overwrite ladders with props",
    )

    # 7. Visuals in drawTileTo(): dynamic layerH, mud/soot speckle, bridge grating + trusses, acid rim, ladders, puddle sheen!
    t = patch(
        t,
        "const oy = Math.round(baseY - t.z * layerH);",
        "const ox = terrainPadX + c * COL_STEP, baseY = terrainPadY + r * ROW_STEP + ((c & 1) ? ROW_STEP * 0.5 : 0), oy = baseY - t.z * LAYER_H;",
        "const ox = Math.round(terrainPadX + c * COL_STEP), baseY = Math.round(terrainPadY + r * ROW_STEP + ((c & 1) ? Math.round(ROW_STEP * 0.5) : 0)), oy = Math.round(baseY - t.z * layerH);",
        "tactics: drawTileTo uses dynamic layerH & integer coords",
    )
    t = patch(
        t,
        "const dp = (t.z + 1) * layerH",
        "const dp = (t.z + 1) * LAYER_H + (t.wall ? 5 : 0), sides = t.z >= 2 ? bio.sideHi : bio.sideLo;",
        "const dp = t.bridge ? 9 : ((t.z + 1) * layerH + (t.wall ? 5 : 0)), sides = t.z >= 2 ? bio.sideHi : bio.sideLo;",
        "tactics: crisp floating skywalk underside thickness",
    )
    old_scorch_line = 'if (t.scorch) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(8,8,7,0.4)"; tc.fill(); }'
    new_scorch_line = """if (t.acidEdge && t.kind !== 4) { hexPath(tc, ox, oy, RX - 1.5, RY - 1.5); tc.fillStyle = "rgba(74,108,42,0.34)"; tc.fill(); }
    if (t.mudSpeck && t.mudSpeck > 0.35 && t.kind === 0 && !t.bridge) {
      hexPath(tc, ox, oy, RX - 1.5, RY - 1.5);
      tc.fillStyle = (c + r) % 2 === 0 ? "rgba(32,26,18,0.18)" : "rgba(18,16,14,0.14)";
      tc.fill();
      tc.fillStyle = "rgba(12,10,8,0.32)";
      tc.fillRect(ox + ((c * 7) % 14) - 7, oy + ((r * 5) % 8) - 4, 2, 2);
      tc.fillRect(ox - ((r * 9) % 12) + 3, oy + ((c * 3) % 8) - 3, 2, 1);
    }
    if (t.puddle && t.kind === 0 && !t.bridge) {
      tc.fillStyle = "rgba(22,48,64,0.36)"; tc.beginPath(); tc.ellipse(ox, oy + 2, 10, 5, 0.1, 0, Math.PI * 2); tc.fill();
      tc.strokeStyle = "rgba(155,215,235,0.28)"; tc.lineWidth = 0.8; tc.stroke();
    }
    if (t.bridge) {
      tc.strokeStyle = "rgba(12,16,18,0.55)"; tc.lineWidth = 1.1;
      tc.beginPath(); tc.moveTo(ox - 14, oy - 3); tc.lineTo(ox + 14, oy - 3); tc.moveTo(ox - 16, oy + 3); tc.lineTo(ox + 16, oy + 3); tc.stroke();
      // Skywalk drop support struts underneath deck edge
      tc.strokeStyle = "#181c1e"; tc.lineWidth = 2;
      tc.beginPath(); tc.moveTo(ox - 12, oy + 12); tc.lineTo(ox - 12, oy + 26); tc.moveTo(ox + 12, oy + 12); tc.lineTo(ox + 12, oy + 26); tc.stroke();
    }
    if (t.kind === 11 || t.ladder) {
      tc.fillStyle = "#080807"; tc.fillRect(ox - 7, oy - 12, 14, 22);
      tc.fillStyle = "#d9ff3b"; tc.fillRect(ox - 6, oy - 11, 2, 20); tc.fillRect(ox + 4, oy - 11, 2, 20);
      for (let ryL = -9; ryL <= 7; ryL += 4) tc.fillRect(ox - 5, oy + ryL, 10, 2);
    }
    if (t.scorch) { hexPath(tc, ox, oy, RX - 2, RY - 1.5); tc.fillStyle = "rgba(8,8,7,0.4)"; tc.fill(); }"""
    t = patch(t, "if (t.kind === 11 || t.ladder)", old_scorch_line, new_scorch_line, "tactics: draw organic mud speckle, puddle sheen, skywalk grating, acid rims & ladders")

    # 8. Move atmoCv blit BELOW unit portraits/badges/selections (clean layering & fog visibility!)
    atmo_snip = """    // Single-blit pre-baked DF Fog / Darkness / Glow layer (RocketMan optimization: 1 drawImage vs 936 fills!)
    if (TD) TD.begin("atmo");
    if (sx1 > sx0 && sy1 > sy0 && atmoCv.width > 1 && atmoCv.height > 1) {
      ctx.drawImage(atmoCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);
    }
    if (TD) TD.end("atmo");"""
    decal_anchor = 'if (gfxTier < 3 && (!BOOT || BOOT.allowDecalCanvas)) ctx.drawImage(decalCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);'
    if atmo_snip in t and decal_anchor in t and "/* atmo beneath units */" not in t:
        t = t.replace(atmo_snip, "", 1)
        t = t.replace(
            decal_anchor,
            decal_anchor + '\n      /* atmo beneath units */\n      if (TD) TD.begin("atmo");\n      if (atmoCv.width > 1 && atmoCv.height > 1) ctx.drawImage(atmoCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);\n      if (TD) TD.end("atmo");',
            1,
        )
        print("[ok]   tactics: moved atmoCv fog/darkness BELOW unit portraits & selection rings")
    else:
        print("[skip/warn] tactics: atmoCv layer reorder")

    # 9. Material-driven fog creation when fire/blasts touch tiles!
    t = patch(
        t,
        "const _mpF = TILE_PROPS[t.mat] || TILE_PROPS.concrete;",
        "const t = tAt(c, r);\n        if (t && !t.wall) t.fog = clamp((t.fog || 0) + Math.max(1, amt - d), 0, 7);",
        "const t = tAt(c, r);\n        const _mpF = (t && TILE_PROPS[t.mat]) ? TILE_PROPS[t.mat] : TILE_PROPS.concrete;\n        const _fogBoost = amt >= 3 ? Math.max(0, (_mpF.fireFog || 1) - 1) : 0;\n        if (t && !t.wall) t.fog = clamp((t.fog || 0) + Math.max(1, amt + _fogBoost - d), 0, 7);",
        "tactics: per-tile fire->fog material scaling",
    )

    # 10. Ladders & wide tile moveCost inside getReach() + safe low-ground spawns on Hospital!
    old_reach_step = """        const dz = nt.z - ct.z; if (dz > ((ct.kind === 5 || nt.kind === 5) ? 2 : 1)) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;"""
    new_reach_step = """        const dz = nt.z - ct.z;
        const onLadder = (ct.kind === 11 || ct.ladder || nt.kind === 11 || nt.ladder);
        const onRamp = (ct.kind === 5 || nt.kind === 5);
        const maxUp = onLadder ? 6 : (onRamp ? 3 : 2);
        if (dz > maxUp) continue;
        const baseCost = onLadder ? 1.35 : (nt.moveCost || 1);
        const zPen = onLadder ? 0 : (dz >= 2 ? 1.6 : dz > 0 ? 0.55 : 0);
        const nc = cur.c + baseCost + zPen, ni = nb.row * cols + nb.col;"""
    t = patch(t, "const onLadder =", old_reach_step, new_reach_step, "tactics: ladders climb 6 Z-levels & wide tile moveCost variance")

    t = patch(
        t,
        'if (biomeId === "hospital" && t.z > 6) continue;',
        "if (isBlockedTile(t) || t.kind === 4 || t.kind === 7) continue;",
        'if (isBlockedTile(t) || t.kind === 4 || t.kind === 7) continue;\n      if (biomeId === "hospital" && t.z > 6 && !t.ladder) continue;',
        "tactics: spawn Hospital squads on connected lower levels (no trapped roofs)",
    )

    # 11. Per-Z-level CON falling checks (>=2 Z-levels) + Double-shove off ledges!
    fall_helper = """  function applyFallDamage(tgt, dropZ, srcName) {
    if (!tgt || dropZ < 1) return;
    if (dropZ === 1) {
      damageUnit(tgt, 2, srcName || "Gravity", "Fall 1z", "#ff9b3b", null, "Physical");
      return;
    }
    let passed = 0, failed = 0, totalDmg = 0;
    for (let zi = 1; zi <= dropZ; zi++) {
      const dc = 11 + Math.floor(zi * 0.4);
      const roll = d20() + (tgt.con || 5);
      if (roll >= dc) { passed++; totalDmg += (Math.random() < 0.4 ? 1 : 0); }
      else { failed++; totalDmg += (3 + ((Math.random() * 3) | 0)); }
    }
    totalDmg = Math.max(failed > 0 ? failed * 2 : 1, totalDmg);
    const _rFl = simActive || liveSim; if (_rFl) { _rFl.row.falls++; _rFl.stats.totals.falls++; }
    addFloat(tgt.col, tgt.row, `FALL ${dropZ}Z -${totalDmg}`, "#ff9b3b");
    pushFeed(`${tgt.name} fell ${dropZ} Z-lvls! (CON ${passed}/${dropZ} ok -> -${totalDmg} dmg)`, "#ff9b3b");
    damageUnit(tgt, totalDmg, srcName || "Gravity", `Fall ${dropZ}z`, "#ff9b3b", null, "Physical");
  }
"""
    old_kb = """  function applyKnockback(tgt, sc, sr) {
    if (!tgt || tgt.hp <= 0) return;
    const sa = hexCenterWorld(sc, sr, 0), ta = hexCenterWorld(tgt.col, tgt.row, 0), dx = ta.cx - sa.cx, dy = ta.cy - sa.cy;
    let best = null, bd = -999;
    for (const nb of hexNeighbors(tgt.col, tgt.row)) { const nt = tAt(nb.col, nb.row); if (isBlockedTile(nt) || unitAt(nb.col, nb.row) || nt.z > tAt(tgt.col, tgt.row).z + 1) continue; const np = hexCenterWorld(nb.col, nb.row, 0), dt = (np.cx - ta.cx) * dx + (np.cy - ta.cy) * dy; if (dt > bd) { bd = dt; best = nb; } }
    if (!best) return;
    const drop = tAt(tgt.col, tgt.row).z - tAt(best.col, best.row).z; tgt.col = best.col; tgt.row = best.row; invalidateReach();
    if (drop >= 1) { const _rFl = simActive || liveSim; if (_rFl) { _rFl.row.falls++; _rFl.stats.totals.falls++; } damageUnit(tgt, drop * 4, "Gravity", `Fall ${drop}z`, "#ff9b3b"); }
    else addFloat(tgt.col, tgt.row, "SHOVED!", "#ff9b3b");
    if (tAt(tgt.col, tgt.row).kind === 4) damageUnit(tgt, 4, "Acid Pool", "Burn", "#52ff96");
  }"""
    new_kb = fall_helper + """  function applyKnockback(tgt, sc, sr) {
    if (!tgt || tgt.hp <= 0) return;
    const pusher = unitAt(sc, sr);
    const sa = hexCenterWorld(sc, sr, 0), ta = hexCenterWorld(tgt.col, tgt.row, 0), dx = ta.cx - sa.cx, dy = ta.cy - sa.cy;
    const stepFrom = (cc, cr) => {
      let best = null, bd = -999;
      for (const nb of hexNeighbors(cc, cr)) {
        const nt = tAt(nb.col, nb.row);
        if (isBlockedTile(nt) || unitAt(nb.col, nb.row) || nt.z > tAt(cc, cr).z + 1) continue;
        const np = hexCenterWorld(nb.col, nb.row, 0), dt = (np.cx - ta.cx) * dx + (np.cy - ta.cy) * dy;
        if (dt > bd) { bd = dt; best = nb; }
      }
      return best;
    };
    const startZ = tAt(tgt.col, tgt.row).z;
    let dest = stepFrom(tgt.col, tgt.row);
    if (!dest) return;
    // Double-shove chance when target stands near a steep drop (>=2 Z-levels)!
    let didDouble = false;
    if (tAt(dest.col, dest.row).z >= startZ - 1) {
      const dropNb = stepFrom(dest.col, dest.row);
      if (dropNb && (tAt(dest.col, dest.row).z - tAt(dropNb.col, dropNb.row).z) >= 2) {
        const strEdge = (pusher && (pusher.str || 5) >= (tgt.str || 5) + 2) ? 0.65 : 0.45;
        if (Math.random() < strEdge) { dest = dropNb; didDouble = true; }
      }
    }
    const drop = startZ - tAt(dest.col, dest.row).z;
    tgt.col = dest.col; tgt.row = dest.row; invalidateReach();
    if (didDouble) { addFloat(tgt.col, tgt.row, "DOUBLE SHOVE!", "#d82d22"); pushFeed(`${pusher ? pusher.name : "Blast"} double-shoved ${tgt.name} off the ledge!`, "#d82d22"); }
    if (drop >= 1) applyFallDamage(tgt, drop, "Gravity");
    else addFloat(tgt.col, tgt.row, "SHOVED!", "#ff9b3b");
    if (tAt(tgt.col, tgt.row).kind === 4) damageUnit(tgt, 4, "Acid Pool", "Burn", "#52ff96");
  }"""
    t = patch(t, "function applyFallDamage(", old_kb, new_kb, "tactics: per-Z CON fall checks & double-shove off ledges")

    # 12. Pose height (out of 7) wired to spawnSquad, LoS, coverBonus, ranged odds (steep up/down!), [P], HUD & drawUnit!
    t = patch(
        t,
        'pose: "standing", poseHeight: 6,',
        "movedThisTurn: false, canMoveOrNade: true, canAttack: true, canItem: true,",
        'movedThisTurn: false, canMoveOrNade: true, canAttack: true, canItem: true, pose: "standing", poseHeight: 6,',
        "tactics: initialize unit pose (standing 6/7)",
    )
    old_los = """  function hasLoS(c0, r0, c1, r1) {
    const line = hexLine(c0, r0, c1, r1), z0 = tAt(c0, r0).z + 1.15, z1 = tAt(c1, r1).z + 1.15, n = line.length - 1;
    for (let i = 1; i < n; i++) { const t = tAt(line[i].col, line[i].row), rz = z0 + (z1 - z0) * (i / n); if ((t.wall && t.z + 1.1 >= rz) || t.z > rz + 0.15) return false; }
    return true;
  }"""
    new_los = """  function hasLoS(c0, r0, c1, r1) {
    const su = unitAt(c0, r0), tu = unitAt(c1, r1);
    const sh = ((su && su.poseHeight) || 6) / 6;
    const th = ((tu && tu.poseHeight) || 6) / 6;
    const line = hexLine(c0, r0, c1, r1), z0 = tAt(c0, r0).z + sh * 1.15, z1 = tAt(c1, r1).z + th * 1.15, n = line.length - 1;
    for (let i = 1; i < n; i++) { const t = tAt(line[i].col, line[i].row), rz = z0 + (z1 - z0) * (i / n); if ((t.wall && t.z + 1.15 >= rz) || t.z > rz + 0.25) return false; }
    return true;
  }"""
    t = patch(t, "const sh = ((su && su.poseHeight)", old_los, new_los, "tactics: hasLoS uses unit pose height (1..7)")

    old_odds = """    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + (curWeather?.aimMod || 0) - fogPen - darkPen + (sz - tz) * 2 - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));
    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff + coverBonus(tgt.col, tgt.row, u.col, u.row));"""
    new_odds = """    const _dz = sz - tz;
    const _elevMod = _dz > 0 ? Math.min(10, Math.round(_dz * 1.5)) : Math.max(-8, Math.round(_dz * 1.5));
    const _pU = getPoseDef(u), _pT = getPoseDef(tgt);
    const mod = Math.round(u.skill + u.aimBuff - u.aimDebuff + _pU.aim + (curWeather?.aimMod || 0) - fogPen - darkPen + _elevMod - (u.movedThisTurn ? 3 : 0) - (d > opt ? (d - opt) * 1.15 : 0));
    const _rimCov = (tz >= sz + 2) ? 2 : 0;
    const dc = Math.max(4, tgt.ac + tgt.acBuff - tgt.acDebuff + _pT.ac + _rimCov + coverBonus(tgt.col, tgt.row, u.col, u.row));"""
    t = patch(t, "const _elevMod =", old_odds, new_odds, "tactics: steep height up/down aim & pose AC/aim modifiers")

    # Cycle Pose [P] button + HUD badge inside refreshUI()
    t = patch(
        t,
        "function cycleUnitPose(",
        '  const setActionMode = (am) => {',
        """  function cycleUnitPose(u) {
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
  }
  const setActionMode = (am) => {""",
        "tactics: add cycleUnitPose() (standing/crouching/prone/crawling)",
    )
    t = patch(
        t,
        'id="btn-pose-chip"',
        'document.getElementById("act-stats").innerHTML = `<span class="st-tag">STR ${sel.str}</span><span class="st-tag">DEX ${sel.dex}</span><span class="st-tag">CON ${sel.con}</span><span class="st-tag">AC ${Math.max(4, sel.ac + sel.acBuff - sel.acDebuff)}</span>`;',
        'const _pDef = getPoseDef(sel); document.getElementById("act-stats").innerHTML = `<span class="st-tag">STR ${sel.str}</span><span class="st-tag">DEX ${sel.dex}</span><span class="st-tag">CON ${sel.con}</span><span class="st-tag">AC ${Math.max(4, sel.ac + sel.acBuff - sel.acDebuff + _pDef.ac)}</span>${sel.isFeral ? "" : `<button type="button" id="btn-pose-chip" class="pose-chip${_pDef.height <= 2 ? " is-prone" : _pDef.height <= 4 ? " is-low" : ""}" title="Cycle pose [P]">${_pDef.label} ${_pDef.height}/7</button>`}`; document.getElementById("btn-pose-chip")?.addEventListener("click", () => { if (isHumanTurn()) cycleUnitPose(sel); });',
        "tactics: add clickable Pose chip (height/7) in unit card",
    )
    t = patch(
        t,
        'if (k === "p" && isHumanTurn())',
        'if (k === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }',
        'if (k === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }\n    if (k === "p" && isHumanTurn()) cycleUnitPose(getActiveUnit());',
        "tactics: bind [P] hotkey to cycle pose",
    )

    # Visual flattened portrait height for prone/crawling units in drawUnit()
    t = patch(
        t,
        "const _pH = (u.poseHeight || 6);",
        "const sz = isSel ? 30 : 25, sy = y - sz + 7 + bob + hopY;",
        "const _pH = (u.poseHeight || 6); const sz = isSel ? 30 : 25, _poseDrop = _pH <= 2 ? 7 : _pH <= 4 ? 3 : 0, sy = y - sz + 7 + bob + hopY + _poseDrop;",
        "tactics: visually lower portrait stance for crouch/prone/crawl",
    )

    # Richer hover readout (material, moveCost, bridge/ladder, pose height/7)
    old_hov = 'const t = tAt(hover.col, hover.row), names = ["Ground", "Wall", "Crate Cover", "Fuel Barrel", "Acid Pool", "Ramp", "Loot Cache", "Water", "Rubble", "Wrecked Car", "Tree"];\n    let msg = `(${hover.col},${hover.row}) ${names[t.kind] || "Ground"} · Z${t.z} · Fog ${t.fog || 0}/7 · Dark ${t.dark || 0}/7${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · TAR" : t.hz === 3 ? " · VINE" : ""}`;'
    new_hov = 'const t = tAt(hover.col, hover.row), names = ["Ground", "Wall", "Crate Cover", "Fuel Barrel", "Acid Pool", "Ramp", "Loot Cache", "Water", "Rubble", "Wrecked Car", "Tree", "Steel Ladder"];\n    const _mp = TILE_PROPS[t.mat] || TILE_PROPS.concrete;\n    let msg = `(${hover.col},${hover.row}) ${t.bridge ? "Skywalk" : (names[t.kind] || _mp.label)} · Z${t.z} · Cost ${t.moveCost || 1}${t.puddle ? " · WET" : ""} · Fog ${t.fog || 0}/7 · Dark ${t.dark || 0}/7${t.hz === 1 ? " · FIRE" : t.hz === 2 ? " · TAR" : t.hz === 3 ? " · VINE" : ""}`;'
    t = patch(t, "Steel Ladder", old_hov, new_hov, "tactics: richer hover readout with material, moveCost, skywalk, ladder & puddle")

    # 13. Pass foeNearDrop, isLadder, isBridge, targetZ to AI weights!
    old_ai_call = """          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
        });"""
    new_ai_call = """          optRange: Math.round(((u.weapon?.opt_range) || 7) * RANGE_MULT),
          cover: coverBonus(nd.col, nd.row, tgt.col, tgt.row),
          hasLoS: hasLoS(nd.col, nd.row, tgt.col, tgt.row),
          impulsive: false, smart, personality: u.personality, goalId: gId,
          hpPct, repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),
          foeNearDrop: hexNeighbors(tgt.col, tgt.row).some((h) => tAt(tgt.col, tgt.row).z - tAt(h.col, h.row).z >= 2),
          isLadder: !!(t.ladder || t.kind === 11),
          isBridge: !!t.bridge,
          targetZ: tAt(tgt.col, tgt.row).z,
        });"""
    t = patch(t, "foeNearDrop:", old_ai_call, new_ai_call, "tactics: feed ledge-shove, ladder, bridge & targetZ into AI weights")

    # Prefer melee/shotgun shove attacks when foe sits next to a steep ledge!
    t = patch(
        t,
        "const _ledgeFoe =",
        "    if (smart && u.canAttack) {\n      const boom =",
        """    const _ledgeFoe = (smart && u.canAttack) ? foes.find((f) => f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1 && hexNeighbors(f.col, f.row).some((h) => tAt(f.col, f.row).z - tAt(h.col, h.row).z >= 2)) : null;
    if (_ledgeFoe) { doAttack(u, _ledgeFoe.col, _ledgeFoe.row, false); return; }
    if (smart && u.canAttack) {
      const boom =""",
        "tactics: AI prioritizes melee knockback when a foe hugs a cliff edge",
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
    patch_index()
    patch_css()
    patch_ai_weights()
    patch_tactics()
    print("\nDONE! Refresh and pick 'St. Vaster Ruin (20-Z Hospital & Skywalks)' in Quick Play (or Screensaver) to test!")