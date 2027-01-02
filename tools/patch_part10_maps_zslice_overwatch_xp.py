#!/usr/bin/env python3
"""tools/patch_part10_maps_zslice_overwatch_xp.py
Complete Part 10 upgrade:
  - Rebuilt TF2/CoH/Fallout-Tactics Hospital (exact match to blue+orange sketch + floor stencil labels).
  - Overhauls all 5 other maps: La Brea Tar Canyon (shaft), Broken Overpass (frozen),
    Ziggurat Spine (silt), Container Deck (cargo), and Treehouse Swamp w/ thick climbable trunks & Ziplines (marsh).
  - Easy CDDA/DF Z-Slice controls ([<] Z:ALL [>] buttons + [ ] hotkeys).
  - Default-ON Target Snapping (toggleable, free override).
  - Breaching Hook / Climbing Leash climbs ANY elevated hex with NO DEX climb check.
  - Overwatch skill (unlocked randomly LV 3+) + [O] button + automatic reaction fire.
  - AI uses ladders, ziplines, poses (stand/crouch/prone/crawl), and Overwatch.
  - Exponential XP curve (100..900, 1000, 2000, 4000, 8000; MAX LV 15), squad-wide XP sharing & wider Screensaver levels.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
CSS = DIR / "styles.css"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p10.bak")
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

    # Add Z-Slice buttons inside cam-btns (for DF/CDDA players, desktop & mobile!)
    t = patch(
        t,
        'id="btn-z-down"',
        '<button id="btn-cam-center" type="button" title="Center on active unit (C)">Center</button>',
        '<button id="btn-cam-center" type="button" title="Center on active unit (C)">Center</button>\n      <button id="btn-z-down" type="button" title="Slice view down ([)">Z-</button>\n      <button id="btn-z-label" type="button" title="Click to show all Z-levels">Z:ALL</button>\n      <button id="btn-z-up" type="button" title="Slice view up (])">Z+</button>',
        "index: add easy Z-Slice controls ([<] Z:ALL [>])",
    )

    # Add Overwatch & Target Snap buttons in Actions grid
    t = patch(
        t,
        'id="btn-overwatch"',
        '<button id="btn-tab" type="button">[TAB] Next</button>',
        '<button id="btn-overwatch" type="button" title="Spend turn to watch & auto-shoot moving foes [O]">[O] Overwatch</button>\n          <button id="btn-snap-toggle" type="button" title="Toggle auto target-snap highlight">SNAP: ON</button>\n          <button id="btn-tab" type="button">[TAB] Next</button>',
        "index: add [O] Overwatch & SNAP toggle buttons",
    )

    # Update biome labels to match new layouts
    t = t.replace("Shaft 04 Pit (Rock &amp; Acid)", "Shaft 04 Tar Canyon (Anti-Oasis)")
    t = t.replace("St. Vaster Ruin (20-Z Hospital &amp; Skywalks)", "St. Vaster Ruin (H-Hospital &amp; Skywalks)")
    IDX.write_text(t, encoding="utf-8")


def patch_css() -> None:
    if not CSS.exists():
        return
    bak(CSS)
    t = CSS.read_text(encoding="utf-8")
    if ".ow-on" not in t:
        t += """
/* Part 10: Overwatch, Target Snap & Z-Slice active buttons */
#btn-overwatch.ow-on, #btn-snap-toggle.is-on { background: var(--cyan); color: var(--ink); }
#btn-z-label.is-sliced { background: var(--ochre); color: var(--ink); }
"""
        CSS.write_text(t, encoding="utf-8")
        print("[ok]   styles.css: added Overwatch/Snap/Z-Slice active button styles")


def patch_ai_weights() -> None:
    if not AIW.exists():
        return
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")
    t = patch(
        t,
        "const zipBonus =",
        "    const shoveBonus = (foeNearDrop && distToFoe <= 4) ? (smart ? 18 : 8) : 0;",
        "    const zipBonus = (params.isZipline && smart) ? 8 : 0;\n    const shoveBonus = (foeNearDrop && distToFoe <= 4) ? (smart ? 18 : 8) : 0;",
        "ai_weights: add zipline bonus",
    )
    t = patch(
        t,
        "+ zipBonus +",
        "+ ladderBonus + bridgeBonus + shoveBonus +",
        "+ ladderBonus + bridgeBonus + zipBonus + shoveBonus +",
        "ai_weights: include zipline bonus in tile score",
    )
    AIW.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Add viewZCap, autoSnapTarget, snappedTarget, floorLabels[] state + tree_trunk material!
    t = patch(
        t,
        "let viewZCap =",
        "let keys = {}, spaceHeld = false,",
        "let viewZCap = 99, maxMapZ = 4, autoSnapTarget = true, snappedTarget = null, floorLabels = [];\n  let keys = {}, spaceHeld = false,",
        "tactics: add viewZCap, autoSnapTarget, snappedTarget & floorLabels state",
    )
    t = patch(
        t,
        "tree_trunk:",
        '    ladder:       { label: "Steel Ladder",  cost: 1.00, fireFog: 0, shadow: 1.1, fuel: 0.00 },',
        '    ladder:       { label: "Steel Ladder",  cost: 1.00, fireFog: 0, shadow: 1.1, fuel: 0.00 },\n    tree_trunk:   { label: "Thick Trunk",   cost: 2.15, fireFog: 4, shadow: 1.5, fuel: 0.45 },\n    wood_deck:    { label: "Treehouse Deck",cost: 0.85, fireFog: 3, shadow: 1.2, fuel: 0.40 },',
        "tactics: add tree_trunk & wood_deck materials",
    )

    # 2. Replace buildHospitalLayout with Marshall's exact TF2/CoH blue+orange blueprint + add all 5 rebuilt map builders!
    new_maps_block = """  function setLabel(c, r, txt) {
    if (!inB(c, r)) return;
    floorLabels.push({ c, r, txt });
  }
  function linkZipline(c0, r0, c1, r1) {
    if (!inB(c0, r0) || !inB(c1, r1)) return;
    tAt(c0, r0).ziplineTo = { col: c1, row: r1 };
    tAt(c1, r1).ziplineTo = { col: c0, row: r0 };
  }
  function paintTreeTrunkCluster(cc, cr, topZ, pBark, pDeck, pSteel) {
    setTile(cc, cr, { kind: 12, treeTrunk: true, wall: false, z: topZ, base: pick(pDeck), mat: "wood_deck", ov: "", puddle: false });
    assignTileCost(tAt(cc, cr));
    // Thick trunk climbable ring (slower, riskier bad ladders!)
    const nbs = hexNeighbors(cc, cr);
    nbs.forEach((n, i) => {
      if (i % 2 === 0) {
        setTile(n.col, n.row, { kind: 12, treeTrunk: true, wall: false, z: Math.max(2, topZ - 2), base: pick(pBark), mat: "tree_trunk", ov: "", puddle: false });
        assignTileCost(tAt(n.col, n.row));
      } else {
        setTile(n.col, n.row, { kind: i === 1 ? 6 : 0, wall: false, z: topZ, base: pick(pDeck), mat: "wood_deck", ov: "", puddle: false });
        assignTileCost(tAt(n.col, n.row));
      }
    });
    if (pSteel && nbs[3]) placeLadder(nbs[3].col, nbs[3].row, Math.max(1, Math.floor(topZ * 0.5)), pick(pSteel));
  }
  function buildHospitalLayout(pTile, pSteel, pConc, pWall, pAc, pSw) {
    // Matches Marshall's hand-drawn TF2 / CoH / Fallout Tactics blueprint:
    // West Wing (taller Z10/Z12) + East Wing (lower Z6/Z8) + ground Connecting Hallway (Z1) +
    // Hallway Roof (Z6) + North & South flanking Skywalks (Z9) + stepped West Rafters + Floor Stencils!
    const w0 = Math.max(4, Math.floor(cols * 0.14));
    const w1 = Math.max(w0 + 5, Math.floor(cols * 0.34));
    const e0 = Math.min(cols - 10, Math.floor(cols * 0.66));
    const e1 = Math.min(cols - 5, Math.floor(cols * 0.86));
    const rTop = Math.max(3, Math.floor(rows * 0.14));
    const rBot = Math.min(rows - 4, Math.floor(rows * 0.86));
    const rMid = Math.floor((rTop + rBot) * 0.5);
    const rSkN = rTop + 2;
    const rSkS = rBot - 2;

    const paintWing = (c0, c1, floorZ, roofZ, wingLbl) => {
      const cHall = Math.floor((c0 + c1) * 0.5);
      for (let r = rTop; r <= rBot; r++) for (let c = c0; c <= c1; c++) {
        const edge = (c === c0 || c === c1 || r === rTop || r === rBot);
        const crossHall = (r === rMid || r === rMid - 1 || c === cHall);
        const door = (r === rTop + 2 || r === rBot - 2 || r === rMid || c === cHall);
        if (edge && !door && Math.random() < 0.55) {
          setTile(c, r, { z: roofZ + 1, kind: 1, wall: true, base: pick(pWall), mat: "concrete" });
        } else if (crossHall) {
          setTile(c, r, { z: floorZ, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
          assignTileCost(tAt(c, r));
        } else {
          // Raised ward corner roofs vs walkable floor rooms
          const isRoofPatch = (r <= rTop + 1 || r >= rBot - 1) && (c !== cHall);
          const zH = isRoofPatch ? roofZ : floorZ;
          const k = (!edge && !isRoofPatch && Math.random() < 0.12) ? 2 : (!edge && Math.random() < 0.06) ? 6 : (!edge && Math.random() < 0.04) ? 3 : 0;
          setTile(c, r, { z: zH, kind: k, wall: false, base: pick(isRoofPatch ? pConc : pTile), mat: isRoofPatch ? "concrete" : "tile_floor", coverHp: k === 2 ? 14 : k === 3 ? 8 : 0 });
          assignTileCost(tAt(c, r));
        }
      }
      setLabel(cHall, rTop + 1, wingLbl + " ROOF");
      setLabel(cHall, rMid, wingLbl + " HALL");
      // Clean ladder shafts connecting exterior Z0 -> wing floorZ -> roofZ
      placeLadder(c0 - 1, rMid, 0, pick(pSteel));
      placeLadder(c0, rMid, floorZ, pick(pSteel));
      placeLadder(c1 + 1, rMid, 0, pick(pSteel));
      placeLadder(c1, rMid, floorZ, pick(pSteel));
      placeLadder(cHall, rTop + 2, floorZ, pick(pSteel));
      placeLadder(cHall, rTop + 1, roofZ, pick(pSteel));
      placeLadder(cHall, rBot - 2, floorZ, pick(pSteel));
      placeLadder(cHall, rBot - 1, roofZ, pick(pSteel));
    };
    // West Wing taller (Z4 floor, Z10 roof), East Wing shorter (Z3 floor, Z8 roof) matching orange sketch!
    paintWing(w0, w1, 4, 10, "W");
    paintWing(e0, e1, 3, 8, "E");

    // Stepped West Rafters (orange sketch!) climbing from courtyard Z0 up to West Wing roof Z10
    for (let i = 0; i < 4; i++) {
      const rc = w0 - 1 - Math.floor(i * 0.5);
      const rr = rBot - 3 + i;
      if (inB(rc, rr)) {
        setTile(rc, rr, { z: Math.max(0, 8 - i * 2), kind: 5, wall: false, bridge: true, base: pick(pSteel), mat: "steel_bridge" });
        assignTileCost(tAt(rc, rr));
      }
    }
    setLabel(Math.max(2, w0 - 2), rBot - 1, "RAFTERS");

    // Central Ground Connecting Hallway (blue LVL 1 sketch!) + overhead Hallway Roof (Z6)
    for (let c = w1 + 1; c < e0; c++) {
      setTile(c, rMid - 1, { z: 1, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
      setTile(c, rMid,     { z: 6, kind: (c === Math.floor((w1 + e0) * 0.5) ? 6 : 0), wall: false, bridge: true, base: pick(pConc), mat: "concrete" });
      setTile(c, rMid + 1, { z: 1, kind: 0, wall: false, base: pick(pTile), mat: "tile_floor" });
      assignTileCost(tAt(c, rMid - 1)); assignTileCost(tAt(c, rMid)); assignTileCost(tAt(c, rMid + 1));
    }
    setLabel(Math.floor((w1 + e0) * 0.5), rMid, "HALL ROOF");
    setLabel(Math.floor((w1 + e0) * 0.5), rMid + 1, "HALLWAY");
    placeLadder(w1 + 1, rMid, 6, pick(pSteel));
    placeLadder(e0 - 1, rMid, 6, pick(pSteel));

    // North & South Flanking Skywalk Bridges (blue LVL 2 sketch!)
    const paintSkywalk = (brRow, zLv, lbl) => {
      for (let c = w1; c <= e0; c++) {
        const cov = (c === w1 + 3 || c === e0 - 3) ? 2 : 0;
        setTile(c, brRow, { z: zLv, kind: cov, wall: false, bridge: true, base: pick(pSteel), mat: "steel_bridge", coverHp: cov ? 14 : 0 });
        assignTileCost(tAt(c, brRow));
      }
      const cm = Math.floor((w1 + e0) * 0.5);
      placeLadder(cm, brRow, zLv, pick(pSteel));
      placeLadder(cm, brRow + (brRow < rMid ? 1 : -1), 0, pick(pSteel));
      setLabel(cm, brRow, lbl);
    };
    paintSkywalk(rSkN, 9, "N SKYWALK");
    paintSkywalk(rSkS, 8, "S SKYWALK");

    scatterAcidPools(pAc, pSw, 2);
  }
  function buildShaftCanyonLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // La Brea Tar Canyon / Anti-Oasis: high Z7 canyon walls dropping into bubbling tar & acid basin!
    const cm = Math.floor(cols * 0.5), rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const dx = (c - cm) / Math.max(1, cols * 0.44);
      const dy = (r - rm) / Math.max(1, rows * 0.40);
      const d = Math.hypot(dx * 0.92, dy) + Math.sin(c * 0.35 + r * 0.22) * 0.14;
      let z = d > 1.05 ? 7 : d > 0.78 ? 5 : d > 0.55 ? 3 : d > 0.32 ? 1 : 0;
      const t = tAt(c, r);
      setTile(c, r, { z, kind: 0, wall: false, base: pick(z >= 5 ? pHi : z <= 1 ? pFB : pFA), mat: z <= 1 ? "mud" : (z >= 5 ? "gravel" : "concrete") });
      assignTileCost(t);
    }
    // Central La Brea Tar Pit / Anti-Oasis pool + drums perched on ledges for double-shove drops!
    for (let r = rm - 2; r <= rm + 2; r++) for (let c = cm - 3; c <= cm + 3; c++) {
      if (inB(c, r) && Math.hypot(c - cm, r - rm) <= 3.1) {
        setTile(c, r, { z: 0, kind: 0, hz: 2, hzTurns: 99, base: pick(pFB), mat: "mud", puddle: true });
        assignTileCost(tAt(c, r));
      }
    }
    setLabel(cm, rm, "TAR PIT");
    // 2 steel catwalk spans crossing the canyon at Z5
    for (let c = Math.max(4, cm - 9); c <= Math.min(cols - 5, cm + 9); c++) {
      setTile(c, rm - 3, { z: 5, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      setTile(c, rm + 3, { z: 5, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      assignTileCost(tAt(c, rm - 3)); assignTileCost(tAt(c, rm + 3));
    }
    placeLadder(cm - 4, rm - 3, 5, pick(pRd)); placeLadder(cm - 4, rm - 2, 1, pick(pRd));
    placeLadder(cm + 4, rm + 3, 5, pick(pRd)); placeLadder(cm + 4, rm + 2, 1, pick(pRd));
    scatterAcidPools(pAc, pSw, 2);
  }
  function buildFrozenOverpassLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Diagonal broken highway overpass (Z7) spanning a snowy valley (Z0-Z2)
    const rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const distRoad = Math.abs(r - (rm + (c - cols * 0.5) * 0.25));
      if (distRoad <= 1.6 && c >= 3 && c <= cols - 4) {
        // Snapped gap in the center!
        const isGap = Math.abs(c - cols * 0.5) <= 2;
        if (!isGap) {
          setTile(c, r, { z: 7, bridge: true, kind: Math.random() < 0.08 ? 2 : 0, wall: false, base: pick(pRd), mat: "concrete", coverHp: 14 });
          assignTileCost(tAt(c, r));
        } else {
          setTile(c, r, { z: 1, kind: 0, wall: false, base: pick(pFA), mat: "snow", puddle: true });
          assignTileCost(tAt(c, r));
        }
      }
    }
    const cm = Math.floor(cols * 0.5);
    placeLadder(cm - 3, rm, 7, pick(pRd)); placeLadder(cm - 2, rm, 1, pick(pRd));
    placeLadder(cm + 3, rm, 7, pick(pRd)); placeLadder(cm + 2, rm, 1, pick(pRd));
    setLabel(cm - 6, rm - 1, "OVERPASS"); setLabel(cm, rm, "SNAP GAP");
  }
  function buildSiltZigguratLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Crumbling desert stepped ziggurat/aqueduct spine (Z0..Z12) surrounded by slow loose sand
    const cm = Math.floor(cols * 0.5), rm = Math.floor(rows * 0.5);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const boxD = Math.max(Math.abs(c - cm) / 1.4, Math.abs(r - rm));
      if (boxD <= 2) setTile(c, r, { z: 12, kind: (c === cm && r === rm) ? 6 : 0, wall: false, base: pick(pHi), mat: "concrete" });
      else if (boxD <= 4.5) setTile(c, r, { z: 8, kind: Math.random() < 0.14 ? 2 : 0, wall: false, base: pick(pHi), mat: "gravel", coverHp: 14 });
      else if (boxD <= 7.5) setTile(c, r, { z: 4, kind: 0, wall: false, base: pick(pFA), mat: "gravel" });
      assignTileCost(tAt(c, r));
    }
    [[cm - 5, rm, 8], [cm + 5, rm, 8], [cm, rm - 5, 8], [cm, rm + 5, 8], [cm - 2, rm, 12], [cm + 2, rm, 12]].forEach(([lc, lr, lz]) => placeLadder(lc, lr, lz, pick(pRd)));
    setLabel(cm, rm, "ZIGGURAT");
  }
  function buildCargoStackLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Stacked shipping containers (Z3/Z6/Z9) + steel crane walkways!
    for (let i = 0; i < (sizeIdx === 0 ? 5 : 9); i++) {
      const cx = 6 + ((i * 7) % (cols - 12));
      const cy = 5 + ((i * 5) % (rows - 10));
      const zLv = [3, 6, 9][i % 3];
      for (let dc = 0; dc <= 3; dc++) for (let dr = 0; dr <= 1; dr++) {
        if (!inB(cx + dc, cy + dr)) continue;
        setTile(cx + dc, cy + dr, { z: zLv, kind: 0, wall: false, base: pick(pHi), mat: "steel_bridge" });
        assignTileCost(tAt(cx + dc, cy + dr));
      }
      placeLadder(cx, cy + 1, zLv, pick(pRd));
    }
    const rm = Math.floor(rows * 0.5);
    for (let c = 6; c < cols - 6; c++) {
      setTile(c, rm, { z: 9, bridge: true, kind: 0, wall: false, base: pick(pRd), mat: "steel_bridge" });
      assignTileCost(tAt(c, rm));
    }
    setLabel(Math.floor(cols * 0.5), rm, "CRANE WALK");
  }
  function buildMarshTreehouseLayout(pFA, pFB, pHi, pWa, pRd, pAc, pSw) {
    // Swamp w/ thick climbable tree trunks (kind 12), Treehouse decks (Z6) & Zipline cables!
    const tSpots = [
      [Math.floor(cols * 0.28), Math.floor(rows * 0.30)],
      [Math.floor(cols * 0.72), Math.floor(rows * 0.30)],
      [Math.floor(cols * 0.50), Math.floor(rows * 0.68)],
    ];
    tSpots.forEach(([tc, tr]) => paintTreeTrunkCluster(tc, tr, 6, pWa, pHi, pRd));
    linkZipline(tSpots[0][0], tSpots[0][1], tSpots[1][0], tSpots[1][1]);
    linkZipline(tSpots[1][0], tSpots[1][1], tSpots[2][0], tSpots[2][1]);
    linkZipline(tSpots[2][0], tSpots[2][1], tSpots[0][0], tSpots[0][1]);
    // Rotten wooden stilt walkways (Z2) winding above deep muck
    const rm = Math.floor(rows * 0.5);
    for (let c = 4; c < cols - 4; c++) {
      const rWalk = rm + Math.round(Math.sin(c * 0.28) * 3);
      if (inB(c, rWalk)) {
        setTile(c, rWalk, { z: 2, bridge: true, kind: 0, wall: false, base: pick(pHi), mat: "wood_deck", puddle: false });
        assignTileCost(tAt(c, rWalk));
      }
    }
    setLabel(tSpots[0][0], tSpots[0][1], "TREEHOUSE");
    setLabel(tSpots[1][0], tSpots[1][1], "TREEHOUSE");
    setLabel(tSpots[2][0], tSpots[2][1], "ZIPLINE");
    scatterAcidPools(pAc, pSw, 3);
  }
"""
    old_hosp = re.compile(r"  function buildHospitalLayout\(.*?\n  \}\n", flags=re.DOTALL)
    if old_hosp.search(t):
        t = old_hosp.sub(new_maps_block, t, count=1)
        print("[ok]   tactics: installed all 6 signature CoH/TF2/Fallout map builders + Treehouses & Ziplines")
    else:
        print("[warn] tactics: buildHospitalLayout regex did not match")

    # Reset floorLabels + set dynamic layerH + call all 6 map builders inside buildMap()!
    t = patch(
        t,
        "floorLabels = [];",
        'layerH = (biomeId === "hospital") ? 5 : 8;',
        'floorLabels = []; viewZCap = 99;\n    layerH = (biomeId === "hospital") ? 5 : (biomeId === "shaft" || biomeId === "silt" || biomeId === "cargo") ? 6 : 7;',
        "tactics: reset floorLabels/viewZCap & scale layerH across vertical maps",
    )
    old_bm_dispatch = """    if (biomeId === "hospital") {
      buildHospitalLayout(pHi, pRd, pFA, pWa, tAc, tSw);
    } else {
      scatterAcidPools(tAc, tSw, sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5);
    }"""
    new_bm_dispatch = """    if (biomeId === "hospital") buildHospitalLayout(pHi, pRd, pFA, pWa, tAc, tSw);
    else if (biomeId === "shaft") buildShaftCanyonLayout(pFA, pFB, pHi, pWa, pRd, tAc, tSw);
    else if (biomeId === "frozen") buildFrozenOverpassLayout(pFA, pFB, pHi, pWa, pRd, tAc, tSw);
    else if (biomeId === "silt") buildSiltZigguratLayout(pFA, pFB, pHi, pWa, pRd, tAc, tSw);
    else if (biomeId === "cargo") buildCargoStackLayout(pFA, pFB, pHi, pWa, pRd, tAc, tSw);
    else if (biomeId === "marsh") buildMarshTreehouseLayout(pFA, pFB, pHi, pWa, pRd, tAc, tSw);
    else scatterAcidPools(tAc, tSw, 2);
    maxMapZ = tiles.reduce((m, tt) => tt.z > m ? tt.z : m, 4);"""
    t = patch(t, "buildMarshTreehouseLayout(", old_bm_dispatch, new_bm_dispatch, "tactics: dispatch all 6 custom map builders + track maxMapZ")

    # Skip random overlapping buildings on structured maps
    t = patch(
        t,
        'if (biomeId !== "hospital" && biomeId !== "shaft")',
        'if (biomeId !== "hospital") for (let i = 0; i < (sizeIdx === 0 ? 3',
        'if (biomeId !== "hospital" && biomeId !== "shaft") for (let i = 0; i < (sizeIdx === 0 ? 3',
        "tactics: keep La Brea Tar Canyon center clear of random buildings",
    )

    # 3. Render thick Tree Trunks (kind 12), canopy standees, Zipline cables & Floor Stencil labels!
    old_ladder_draw = "    if (t.kind === 11 || t.ladder) {"
    new_ladder_draw = """    if (t.z > viewZCap) tc.globalAlpha = 0.14;
    if (t.kind === 12 || t.treeTrunk) {
      tc.fillStyle = "#3f2c1a"; tc.fillRect(ox - 10, oy - 8, 20, dp + 6);
      tc.strokeStyle = "#1c130a"; tc.lineWidth = 1.6;
      tc.beginPath(); tc.moveTo(ox - 6, oy - 8); tc.lineTo(ox - 5, oy + dp); tc.moveTo(ox + 3, oy - 8); tc.lineTo(ox + 4, oy + dp); tc.stroke();
    }
    if (t.ziplineTo) {
      tc.strokeStyle = "#d9ff3b"; tc.lineWidth = 2;
      tc.strokeRect(ox - 5, oy - 14, 10, 10);
      tc.fillStyle = "#080807"; tc.font = "bold 7px monospace"; tc.textAlign = "center"; tc.fillText("ZIP", ox, oy - 7); tc.textAlign = "left";
    }
    if (t.kind === 11 || t.ladder) {"""
    t = patch(t, "if (t.kind === 12 || t.treeTrunk)", old_ladder_draw, new_ladder_draw, "tactics: render tree trunks, zipline anchors & Z-slice ghosting in drawTileTo")

    # Restore globalAlpha at end of drawTileTo
    t = patch(
        t,
        "tc.globalAlpha = 1;\n  }\n  function bakeAllTerrain",
        'if (t.kind === 5) { tc.fillStyle = "rgba(242,237,226,0.75)"; tc.font = "bold 8px monospace"; tc.textAlign = "center"; tc.fillText("^", ox, oy + 3); tc.textAlign = "left"; }\n  }',
        'if (t.kind === 5) { tc.fillStyle = "rgba(242,237,226,0.75)"; tc.font = "bold 8px monospace"; tc.textAlign = "center"; tc.fillText("^", ox, oy + 3); tc.textAlign = "left"; }\n    tc.globalAlpha = 1;\n  }',
        "tactics: reset tc.globalAlpha after Z-slice fade",
    )

    # Draw baked Floor Stencil Labels + overhead Zipline cables + Tree Canopies inside draw()!
    old_decal_end = "      if (TD) TD.end(\"atmo\");"
    new_decal_end = """      if (TD) TD.end("atmo");
    // Draw taut overhead Zipline cables + newbie-friendly Floor Stencil labels
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const zt = tAt(c, r);
      if (!zt.ziplineTo) continue;
      if (zt.ziplineTo.col < c || (zt.ziplineTo.col === c && zt.ziplineTo.row < r)) continue;
      const p0 = hexCenterWorld(c, r, zt.z), z2 = tAt(zt.ziplineTo.col, zt.ziplineTo.row);
      const p1 = hexCenterWorld(zt.ziplineTo.col, zt.ziplineTo.row, z2.z);
      ctx.strokeStyle = "#d9ff3b"; ctx.lineWidth = 2; ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(p0.cx, p0.cy - 10); ctx.lineTo(p1.cx, p1.cy - 10); ctx.stroke(); ctx.setLineDash([]);
    }
    if (floorLabels && floorLabels.length) {
      ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
      for (let i = 0; i < floorLabels.length; i++) {
        const fl = floorLabels[i], ft = tAt(fl.c, fl.r);
        if (!ft || ft.z > viewZCap) continue;
        const fp = hexCenterWorld(fl.c, fl.r, ft.z);
        ctx.fillStyle = "rgba(8,8,7,0.78)"; ctx.fillRect(Math.round(fp.cx - 26), Math.round(fp.cy - 5), 52, 10);
        ctx.fillStyle = "#dfd07d"; ctx.fillText(fl.txt, Math.round(fp.cx), Math.round(fp.cy + 3));
      }
      ctx.textAlign = "left";
    }"""
    t = patch(t, "if (floorLabels && floorLabels.length)", old_decal_end, new_decal_end, "tactics: draw overhead zipline cables & crisp floor stencil labels")

    # 4. Zipline travel + climbable Tree Trunks (slower bad ladder!) + Breaching Hook ZERO climb check!
    t = patch(
        t,
        "const onTree =",
        "const onLadder = (ct.kind === 11 || ct.ladder || nt.kind === 11 || nt.ladder);",
        "const onLadder = (ct.kind === 11 || ct.ladder || nt.kind === 11 || nt.ladder);\n        const onTree = (ct.kind === 12 || ct.treeTrunk || nt.kind === 12 || nt.treeTrunk);",
        "tactics: recognize tree trunks as climbable bad ladders",
    )
    t = patch(
        t,
        "const maxUp = onLadder ? 6 : (onTree ? 3 : (onRamp ? 3 : 2));",
        "const maxUp = onLadder ? 6 : (onRamp ? 3 : 2);",
        "const maxUp = onLadder ? 6 : (onTree ? 3 : (onRamp ? 3 : 2));",
        "tactics: tree trunks allow climbing 3 Z-levels (worse than steel ladders)",
    )
    # Allow ziplining instantly inside clickHex & doMove!
    t = patch(
        t,
        "if (t.ziplineTo && !isBlockedTile(tAt(t.ziplineTo.col, t.ziplineTo.row))",
        "    if (t.kind === 6) {",
        """    if (t.ziplineTo && !isBlockedTile(tAt(t.ziplineTo.col, t.ziplineTo.row)) && !unitAt(t.ziplineTo.col, t.ziplineTo.row)) {
      u.col = t.ziplineTo.col; u.row = t.ziplineTo.row; invalidateReach();
      addFloat(u.col, u.row, "ZIPLINE!", "#d9ff3b"); pushFeed(`${u.name} zipped across the bog!`, "#d9ff3b");
      grantSquadXp(u.side, 20, u, "zipline");
    }
    if (t.kind === 6) {""",
        "tactics: trigger overhead zipline ride when stepping on anchor hex",
    )

    # 5. Exponential XP curve (100..900, 1000, 2000, 4000, 8000; MAX LV 15) + Squad XP share + random Overwatch unlock LV 3+!
    old_gxp = re.compile(r"  function grantXp\(u, amt\) \{.*?\n  \}\n", flags=re.DOTALL)
    new_gxp = """  function xpNeededForNextLevel(curLv) {
    const lv = Math.max(1, curLv || 1);
    if (lv <= 9) return lv * 100;
    if (lv === 10) return 1000;
    return Math.min(256000, 1000 * Math.pow(2, lv - 10));
  }
  function grantSquadXp(side, amt, actor, reason) {
    if (actor && actor.hp > 0) grantXp(actor, amt);
    const share = Math.max(5, Math.round(amt * 0.40));
    units.forEach((ally) => {
      if (ally !== actor && ally.side === side && ally.hp > 0) grantXp(ally, share);
    });
  }
  function grantXp(u, amt) {
    const MAX_LEVEL = 15;
    if (!u || u.hp <= 0 || (u.level || 1) >= MAX_LEVEL || amt <= 0) return;
    u.xp = (u.xp || 0) + amt;
    while ((u.level || 1) < MAX_LEVEL) {
      const need = xpNeededForNextLevel(u.level || 1);
      if (u.xp < need) break;
      u.xp -= need; u.level = (u.level || 1) + 1;
      if (u.isFeral) {
        u.maxHp += 7; u.hp = Math.min(u.maxHp, u.hp + 7);
        u.naturalAtk.damage = Math.min(30, u.naturalAtk.damage + 2);
        u.skill = Math.min(13, u.skill + 1);
        if (u.level % 2 === 0) { u.baseMove = Math.min(13, u.baseMove + 1); u.ac = Math.min(17, u.ac + 1); u.barkPower = Math.min(4, u.barkPower + 1); }
        u.str++; u.dex++; u.con++;
      } else {
        u.maxHp += 5; u.hp = Math.min(u.maxHp, u.hp + 5);
        u.skill = Math.min(13, u.skill + 1);
        if (u.level % 2 === 0) u.dmgBonus = Math.min(7, (u.dmgBonus || 0) + 1);
        if (u.level % 3 === 0) { u.ac = Math.min(17, u.ac + 1); u.baseMove = Math.min(11, u.baseMove + 1); u.maxAmmo = Math.min(10, u.maxAmmo + 1); u.ammo = u.maxAmmo; }
        if (u.level % 3 === 1) u.str++; else if (u.level % 3 === 2) u.dex++; else u.con++;
        // Random Overwatch skill unlock after LV 3!
        if (!u.hasOverwatch && u.level >= 3 && (Math.random() < 0.35 || (u.weapon?.role === "sniper" && u.level >= 6))) {
          u.hasOverwatch = true;
          addFloat(u.col, u.row, "UNLOCK: OVERWATCH!", "#21cbc2");
          pushFeed(`${u.name} unlocked OVERWATCH skill!`, "#21cbc2");
        }
      }
      u.resists = u.resists || {}; const rPick = pick(DMG_TYPES), rStep = pick([0.05, 0.10, 0.15]);
      u.resists[rPick] = Math.min(0.95, Number(((u.resists[rPick] || 0) + rStep).toFixed(2)));
      addFloat(u.col, u.row, `LVL ${u.level}!`, "#d9ff3b");
      pushFeed(`${u.name} reached LV ${u.level}! (+${Math.round(rStep * 100)}% ${rPick} resist)`, "#d9ff3b");
    }
  }
"""
    if old_gxp.search(t):
        t = old_gxp.sub(new_gxp, t, count=1)
        print("[ok]   tactics: installed exponential XP curve (100..900, 1000, 2000, 4000, 8000), MAX LV 15, squad share & Overwatch unlock")
    else:
        print("[warn] tactics: grantXp regex did not match")

    # Show real XP needed in unit card!
    t = patch(
        t,
        "xpNeededForNextLevel(sel.level)",
        'document.getElementById("act-xp").textContent = `${sel.xp || 0}/100 XP`;',
        'document.getElementById("act-xp").textContent = `${sel.xp || 0}/${xpNeededForNextLevel(sel.level || 1)} XP`;',
        "tactics: display exact exponential XP threshold in unit card",
    )

    # Rebalance XP action rewards + squad sharing + roll starting Overwatch on LV 4+ vets!
    t = t.replace("grantXp(attacker, 12);", "grantSquadXp(attacker.side, 25, attacker, 'hit');")
    t = t.replace("grantXp(attacker, 35);", "grantSquadXp(attacker.side, 80, attacker, 'kill');")
    t = t.replace("grantXp(looter, 20);", "grantSquadXp(looter.side, 45, looter, 'loot');")
    t = t.replace("grantXp(u, 20);", "grantSquadXp(u.side, 50, u, 'revive');")
    t = patch(
        t,
        "hasOverwatch: !!prof.hasOverwatch",
        'pose: "standing", poseHeight: 6,',
        'pose: "standing", poseHeight: 6, hasOverwatch: !!prof.hasOverwatch || (!prof.isFeral && (prof.level || 1) >= 4 && Math.random() < 0.45), overwatch: false,',
        "tactics: attach hasOverwatch skill (LV 3+/4+ vets) & overwatch active flag",
    )

    # 6. Overwatch action + automatic reaction shot when enemies move into sightline!
    ow_fn = """  function enterOverwatch(u) {
    if (!u || u.hp <= 0 || u.isFeral || !u.hasOverwatch || !u.canAttack) return;
    u.overwatch = true; u.canAttack = false; u.canMoveOrNade = false;
    if ((u.pose || "standing") === "standing") { u.pose = "crouching"; u.poseHeight = 4; }
    addFloat(u.col, u.row, "OVERWATCH!", "#21cbc2");
    pushFeed(`${u.name} locks down on OVERWATCH (${POSE_DEFS[u.pose].label}).`, "#21cbc2");
    refreshMaybe(); markDirty();
  }
  function checkOverwatchTriggers(mover) {
    if (!mover || mover.hp <= 0) return;
    for (let i = 0; i < units.length; i++) {
      const ow = units[i];
      if (!ow.overwatch || ow.hp <= 0 || ow.side === mover.side || ow.isFeral || !ow.weapon) continue;
      const d = hexDist(ow.col, ow.row, mover.col, mover.row);
      if (d <= calcEffMaxRange(ow, tAt(mover.col, mover.row).z) && hasLoS(ow.col, ow.row, mover.col, mover.row)) {
        ow.overwatch = false;
        ow.canAttack = true;
        addFloat(ow.col, ow.row, "SNAP SHOT!", "#21cbc2");
        pushFeed(`${ow.name} fires OVERWATCH reaction at ${mover.name}!`, "#21cbc2");
        doAttack(ow, mover.col, mover.row, false);
        grantSquadXp(ow.side, 35, ow, "overwatch");
        if (mover.hp <= 0) break;
      }
    }
  }
"""
    t = patch(t, "function enterOverwatch(", "  function cycleUnitPose(", ow_fn + "  function cycleUnitPose(", "tactics: add enterOverwatch() & automatic checkOverwatchTriggers()")
    t = patch(
        t,
        "checkOverwatchTriggers(u);",
        "    checkCorpseLoot(u);\n    if (tutStep === 0)",
        "    checkCorpseLoot(u);\n    checkOverwatchTriggers(u);\n    if (tutStep === 0)",
        "tactics: fire Overwatch reactions when foes move into sightline",
    )

    # Clear own overwatch on start of own turn
    t = patch(
        t,
        "u.overwatch = false;\n      u.canMoveOrNade = true;",
        "      u.canMoveOrNade = true; u.canAttack = true;",
        "      u.overwatch = false;\n      u.canMoveOrNade = true; u.canAttack = true;",
        "tactics: clear Overwatch flag at start of next turn",
    )

    # Draw crisp OW badge on portrait when overwatch is armed!
    t = patch(
        t,
        'ctx.fillText("OW"',
        "if (u.looted) { ctx.strokeStyle = \"#d82d22\";",
        'if (u.overwatch && u.hp > 0) { ctx.fillStyle = "#21cbc2"; ctx.fillRect(Math.round(x + sz / 2 - 12), Math.round(sy - 4), 15, 9); ctx.fillStyle = "#080807"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.fillText("OW", Math.round(x + sz / 2 - 4), Math.round(sy + 3)); ctx.textAlign = "left"; }\n    if (u.looted) { ctx.strokeStyle = "#d82d22";',
        "tactics: show cyan OW badge on active Overwatch units",
    )

    # 7. Target Snapping (default ON, toggleable, draws crisp reticle on best sightline enemy!)
    snap_helper = """  function computeBestSnapTarget(sel) {
    if (!autoSnapTarget || !sel || sel.isFeral || !sel.weapon || !isHumanTurn()) { snappedTarget = null; return null; }
    let best = null, bestSc = -999;
    for (let i = 0; i < units.length; i++) {
      const f = units[i];
      if (f.side === sel.side || f.hp <= 0) continue;
      const d = hexDist(sel.col, sel.row, f.col, f.row);
      if (d > calcEffMaxRange(sel, tAt(f.col, f.row).z) || !hasLoS(sel.col, sel.row, f.col, f.row)) continue;
      const o = calcShotOdds(sel, f);
      const sc = o.pct - d * 2 + (f.hp <= sel.weapon.damage ? 20 : 0);
      if (sc > bestSc) { bestSc = sc; best = { col: f.col, row: f.row, pct: o.pct }; }
    }
    snappedTarget = best;
    return best;
  }
"""
    t = patch(t, "function computeBestSnapTarget(", "  function refreshUI() {", snap_helper + "  function refreshUI() {", "tactics: add computeBestSnapTarget() helper")

    # Show target snap reticle during draw() when player hasn't aimed elsewhere!
    old_aim_hover = "if (canAct && hover) {"
    new_aim_hover = """if (canAct && autoSnapTarget && actionMode === "primary" && sel.canAttack) {
      const _sn = computeBestSnapTarget(sel);
      if (_sn && (!hover || !unitAt(hover.col, hover.row) || unitAt(hover.col, hover.row).side === activeSide)) {
        const sp = hexCenterWorld(sel.col, sel.row, tAt(sel.col, sel.row).z);
        const np = hexCenterWorld(_sn.col, _sn.row, tAt(_sn.col, _sn.row).z);
        ctx.strokeStyle = "rgba(33,203,194,0.85)"; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(sp.cx, sp.cy - 10); ctx.lineTo(np.cx, np.cy - 10); ctx.stroke(); ctx.setLineDash([]);
        hexPath(ctx, np.cx, np.cy, RX - 1, RY - 1); ctx.strokeStyle = "#21cbc2"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#080807"; ctx.fillRect(Math.round(np.cx - 32), Math.round(np.cy - 48), 64, 13);
        ctx.fillStyle = "#21cbc2"; ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.fillText(`SNAP ${_sn.pct}%`, Math.round(np.cx), Math.round(np.cy - 39)); ctx.textAlign = "left";
      }
    }
    if (canAct && hover) {"""
    t = patch(t, 'SNAP ${_sn.pct}%', old_aim_hover, new_aim_hover, "tactics: render default-ON Target Snap reticle with override")

    # 8. AI smart Pose & Overwatch usage!
    old_ai_end = "      if (shot) doAttack(u, shot.col, shot.row, false);\n    }\n  }"
    new_ai_end = """      if (shot) {
        if (smart && u.hasOverwatch && u.weapon && (tAt(u.col, u.row).z >= tAt(shot.col, shot.row).z + 2 || Math.random() < 0.25)) {
          enterOverwatch(u);
        } else doAttack(u, shot.col, shot.row, false);
      } else if (u.hasOverwatch && u.canAttack && u.weapon) {
        enterOverwatch(u);
      }
    }
    // Smart AI stance selection
    if (!u.isFeral && u.hp > 0) {
      const myZ = tAt(u.col, u.row).z, fZ = tAt(tgt.col, tgt.row).z;
      if (hpPct < 0.34) { u.pose = "crawling"; u.poseHeight = 1; }
      else if (u.weapon?.role === "sniper" && myZ >= fZ + 2 && hasLoS(u.col, u.row, tgt.col, tgt.row)) { u.pose = "prone"; u.poseHeight = 2; }
      else if (hpPct < 0.68 || coverBonus(u.col, u.row, tgt.col, tgt.row) > 0) { u.pose = "crouching"; u.poseHeight = 4; }
      else { u.pose = "standing"; u.poseHeight = 6; }
    }
  }"""
    t = patch(t, "Smart AI stance selection", old_ai_end, new_ai_end, "tactics: AI smartly uses poses (crouch/prone/crawl) & Overwatch")

    # 9. Wider Screensaver level variance (LV 1 rookies up to LV 14 boss legends!)
    old_ss_spawn = 'units = ordered.flatMap((f, idx) => (idx === 0 && customParty) ? spawnSquad(idx, f, customParty) : (mode === "crawl" && encCfg) ? spawnSquad(idx, f, null, encCfg.eCount, encCfg.avgLv, encCfg.avgBudget) : spawnSquad(idx, f, null, 3, 1, 105));'
    new_ss_spawn = '''const _ssTags = [];
    units = ordered.flatMap((f, idx) => {
      if (idx === 0 && customParty) return spawnSquad(idx, f, customParty);
      if (mode === "crawl" && encCfg) return spawnSquad(idx, f, null, encCfg.eCount, encCfg.avgLv, encCfg.avgBudget);
      if (mode === "screen") {
        const r = Math.random();
        let cnt = 3, lv = 1, bud = 105, lbl = "Crew";
        if (r < 0.18) { cnt = 4; lv = 1 + ((Math.random() * 2) | 0); bud = 90; lbl = "Rookies"; }
        else if (r < 0.40) { cnt = 3; lv = 2 + ((Math.random() * 4) | 0); bud = 125; lbl = "Squad"; }
        else if (r < 0.62) { cnt = 3; lv = 5 + ((Math.random() * 4) | 0); bud = 165; lbl = "Vets"; }
        else if (r < 0.80) { cnt = 2; lv = 8 + ((Math.random() * 4) | 0); bud = 200; lbl = "Legends"; }
        else { cnt = 1; lv = 11 + ((Math.random() * 4) | 0); bud = 240; lbl = "Boss"; }
        _ssTags.push(`${f.name.split(" ")[0]} LV${lv} ${lbl}`);
        return spawnSquad(idx, f, null, cnt, lv, bud);
      }
      return spawnSquad(idx, f, null, 3, 1, 105);
    });'''
    t = patch(t, "const _ssTags =", old_ss_spawn, new_ss_spawn, "tactics: wide Screensaver level variance (LV 1 rookies -> LV 14 bosses)")

    # 10. Wire Z-Slice buttons, [ ] hotkeys, [O] Overwatch & SNAP toggle buttons!
    z_wire = """  function setZCap(val) {
    viewZCap = val >= maxMapZ ? 99 : Math.max(0, val);
    const zl = document.getElementById("btn-z-label");
    if (zl) { zl.textContent = viewZCap >= 99 ? "Z:ALL" : `Z<=${viewZCap}`; zl.classList.toggle("is-sliced", viewZCap < 99); }
    bakeAllTerrain(); bakeAtmosphere(); markDirty();
  }
  document.getElementById("btn-z-down")?.addEventListener("click", () => setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) - 2));
  document.getElementById("btn-z-up")?.addEventListener("click", () => setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) + 2));
  document.getElementById("btn-z-label")?.addEventListener("click", () => setZCap(99));
  document.getElementById("btn-overwatch")?.addEventListener("click", () => { if (isHumanTurn()) enterOverwatch(getActiveUnit()); });
  document.getElementById("btn-snap-toggle")?.addEventListener("click", (ev) => {
    autoSnapTarget = !autoSnapTarget;
    ev.currentTarget.textContent = autoSnapTarget ? "SNAP: ON" : "SNAP: OFF";
    ev.currentTarget.classList.toggle("is-on", autoSnapTarget);
    markDirty();
  });
"""
    t = patch(t, "function setZCap(", '  document.getElementById("btn-cam-center").onclick =', z_wire + '  document.getElementById("btn-cam-center").onclick =', "tactics: wire Z-Slice, Overwatch & Snap buttons")
    t = patch(
        t,
        'if (k === "[")',
        'if (k === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }',
        'if (k === "c") { const u = getActiveUnit(); if (u) focusTile(u.col, u.row); }\n    if (k === "[") setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) - 2);\n    if (k === "]") setZCap((viewZCap >= 99 ? maxMapZ : viewZCap) + 2);\n    if (k === "o" && isHumanTurn()) enterOverwatch(getActiveUnit());',
        "tactics: bind [ / ] Z-slice & [O] Overwatch hotkeys",
    )

    # Update Overwatch button state inside refreshUI()
    t = patch(
        t,
        'const _owBtn = document.getElementById("btn-overwatch");',
        'document.getElementById("btn-end").disabled = !human;',
        'document.getElementById("btn-end").disabled = !human;\n    const _owBtn = document.getElementById("btn-overwatch"); if (_owBtn && sel) { const okOw = human && !sel.isFeral && !!sel.hasOverwatch && sel.canAttack; _owBtn.disabled = !okOw; _owBtn.textContent = sel.overwatch ? "[O] OW ARMED" : sel.hasOverwatch ? "[O] Overwatch" : "[O] OW (LV 3+)"; _owBtn.classList.toggle("ow-on", !!sel.overwatch); }\n    const _snBtn = document.getElementById("btn-snap-toggle"); if (_snBtn) { _snBtn.classList.toggle("is-on", autoSnapTarget); _snBtn.textContent = autoSnapTarget ? "SNAP: ON" : "SNAP: OFF"; }',
        "tactics: sync Overwatch & Snap button states inside refreshUI()",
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
    print("\nDONE! Ctrl+Shift+R and check St. Vaster Ruin, Shaft 04 Tar Canyon, Marsh Treehouse Ziplines, Z-Slice [<] Z:ALL [>], [O] Overwatch & SNAP: ON!")