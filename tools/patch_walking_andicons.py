#!/usr/bin/env python3
"""tools/patch_part8_walk_badges_raids.py
One clean pass for:
  1. Tile-to-tile pathfinding walk tweens on all non-Potato modes (with AI pacing & tracer delay).
  2. Clear Friend / Foe / Selected rings + AP dot on the hex map.
  3. Exact 6 faction-ui badge PNGs wired onto map portraits, unit card, roster, hub & overworld.
  4. Finite settlement stocks (vStock, foodStock, fuelStock, scrapStock) with daily economy & depletion.
  5. Natural philosophy-weighted raiding for ALL factions (including contested/siege/desperation triggers).
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
CSS = DIR / "styles.css"
JS = DIR / "tactics.js"
AIW = DIR / "js" / "ai_weights.js"
ST = DIR / "js" / "settlements.js"
TR = DIR / "js" / "territory.js"
WB = DIR / "js" / "warbands.js"
FUI = DIR / "assets" / "faction-ui"

FACTION_ICON_FILES = {
    "firstman":   "firstmans-icon.png",
    "frozen":     "frozens-icon.png",
    "modredites": "mords-icon.png",
    "lurkers":    "rotten-icon.png",
    "scavs":      "scavs-icon.png",
    "vaster":     "vaster-icon.png",
}


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p8.bak")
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


def check_faction_icons() -> None:
    print("--- Checking assets/faction-ui/ PNGs ---")
    for fid, fn in FACTION_ICON_FILES.items():
        fp = FUI / fn
        print(f"  [{ 'ok' if fp.exists() else 'MISSING' }] {fid:11s} -> assets/faction-ui/{fn}")


def patch_css() -> None:
    if not CSS.exists():
        return
    bak(CSS)
    t = CSS.read_text(encoding="utf-8")
    if ".fac-badge-sm" not in t:
        t += """
/* Part 8: Faction UI badge icons & finite stock pills */
.fac-badge-sm {
  width: 15px;
  height: 15px;
  image-rendering: pixelated;
  vertical-align: -3px;
  margin-right: 4px;
  border: 1px solid #080807;
  background: #080807;
  display: inline-block;
  flex-shrink: 0;
}
.fac-badge-xs {
  width: 12px;
  height: 12px;
  image-rendering: pixelated;
  vertical-align: -2px;
  margin-right: 3px;
  border: 1px solid #080807;
  background: #080807;
  display: inline-block;
  flex-shrink: 0;
}
.act-fac {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.hub-stock-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 9px;
  margin-bottom: 8px;
  padding: 5px 6px;
  background: #10110e;
  border: 2px solid #35372e;
  color: #f2ede2;
}
.hub-stock-pill { padding: 1px 5px; border: 1px solid #444; background: #1c1d19; }
.hub-stock-pill.low { border-color: #d82d22; color: #ff695e; }
.hub-stock-pill.rich { border-color: #d9ff3b; color: #d9ff3b; }
"""
        CSS.write_text(t, encoding="utf-8")
        print("[ok]   styles.css: added faction badge & hub stock pill styles")


def patch_settlements() -> None:
    if not ST.exists():
        return
    bak(ST)
    t = ST.read_text(encoding="utf-8")

    # Helper for finite hub resource defaults + status labels
    stock_helper = """  function defaultHubStocks(nodeType) {
    if (nodeType === "highrise") return { vStock: 185, maxV: 240, foodStock: 82, maxFood: 115, fuelStock: 36, maxFuel: 52, scrapStock: 38, maxScrap: 60 };
    if (nodeType === "dock")     return { vStock: 105, maxV: 155, foodStock: 105, maxFood: 145, fuelStock: 46, maxFuel: 65, scrapStock: 26, maxScrap: 45 };
    return                              { vStock: 75,  maxV: 125, foodStock: 68,  maxFood: 98,  fuelStock: 26, maxFuel: 42, scrapStock: 52, maxScrap: 78 };
  }
  function ensureHubStocks(st) {
    if (!st) return;
    const d = defaultHubStocks(st.nodeType);
    for (const k of Object.keys(d)) {
      if (typeof st[k] !== "number" || Number.isNaN(st[k])) st[k] = d[k];
    }
  }
  function getStockStatus(st) {
    ensureHubStocks(st);
    const ratio = ((st.vStock / Math.max(1, st.maxV)) + (st.foodStock / Math.max(1, st.maxFood))) * 0.5;
    if (st.vStock < 16 && st.foodStock < 14) return "DEPLETED";
    if (ratio < 0.36) return "STRAINED";
    if (ratio >= 0.72) return "RICH";
    return "STEADY";
  }
  function isSettlementContested(crawl, st) {
    if (!st || !crawl || !crawl.tiles) return false;
    const tile = crawl.tiles.find((x) => x.col === st.col && x.row === st.row);
    if (!tile || !tile.claims) return false;
    for (const [id, pct] of Object.entries(tile.claims)) {
      if (id !== st.ownerFacId && pct >= 25) return true;
    }
    return false;
  }
  function applyRaidLoot(st, powerMult) {
    ensureHubStocks(st);
    const m = Math.max(0.5, powerMult || 1);
    const lootV = Math.min(st.vStock, Math.round((16 + Math.random() * 24) * m));
    const lootF = Math.min(st.foodStock, Math.round((6 + Math.random() * 10) * m));
    const lootFuel = Math.min(st.fuelStock, Math.round((1 + Math.random() * 4) * m));
    const lootScrap = Math.min(st.scrapStock, Math.round((2 + Math.random() * 5) * m));
    st.vStock -= lootV;
    st.foodStock -= lootF;
    st.fuelStock -= lootFuel;
    st.scrapStock -= lootScrap;
    const partyFood = Math.max(0, Math.round(lootF * 0.25));
    const partyFuel = Math.max(0, Math.round(lootFuel * 0.4));
    st.militia = Math.max(0, (st.militia || 30) - Math.round((6 + Math.random() * 8) * m));
    return { lootV, partyFood, partyFuel, lootScrap, rawFoodTaken: lootF };
  }
"""
    t = patch(t, "function defaultHubStocks(", "  const TAX_RATE = 0.30;", stock_helper + "  const TAX_RATE = 0.30;", "settlements: add finite stocks, contested check & real raid loot helper")

    # Initialize stocks cleanly inside initSettlements
    t = patch(
        t,
        "ensureHubStocks(crawl.settlements[k]);",
        "          blockadedBy: null,\n          siege: null,\n        };\n      } else {",
        "          blockadedBy: null,\n          siege: null,\n        };\n        ensureHubStocks(crawl.settlements[k]);\n      } else {",
        "settlements: initialize finite stocks on new hubs",
    )
    t = patch(
        t,
        "ensureHubStocks(s);",
        '        if (typeof s.polNode !== "number") s.polNode = 0;',
        '        if (typeof s.polNode !== "number") s.polNode = 0;\n        ensureHubStocks(s);',
        "settlements: migrate existing saves with finite stocks",
    )

    # Daily finite upkeep & economy regen inside processDailyPayouts (capped by max*, slowed by blockades/sieges)
    t = patch(
        t,
        "ensureHubStocks(st);\n      if (!st.siege && !st.blockadedBy)",
        "      // Only heal stationed wardens if city isn't starving under siege!",
        """      ensureHubStocks(st);
      if (!st.siege && !st.blockadedBy) {
        const inv = st.improvement;
        const fGain = (st.nodeType === "dock" ? 8 : 5) + (inv?.id === "fishery" ? inv.tier * 4 : 0);
        const vGain = (st.nodeType === "highrise" ? 12 : 7) + (inv?.id === "machinery" || inv?.id === "brothel" ? inv.tier * 5 : 0);
        const fuGain = (st.nodeType === "dock" ? 4 : 2) + (inv?.id === "machinery" ? inv.tier * 2 : 0);
        const scGain = (st.nodeType === "outpost" ? 5 : 3) + (inv?.id === "forge" || inv?.id === "tannery" ? inv.tier * 3 : 0);
        const upkeepF = 3 + (st.garrison?.length || 0);
        st.foodStock = Math.max(0, Math.min(st.maxFood, st.foodStock + fGain - upkeepF));
        st.vStock = Math.min(st.maxV, st.vStock + vGain);
        st.fuelStock = Math.min(st.maxFuel, st.fuelStock + fuGain);
        st.scrapStock = Math.min(st.maxScrap, st.scrapStock + scGain);
      } else {
        st.foodStock = Math.max(0, st.foodStock - (2 + (st.garrison?.length || 0)));
      }
      // Only heal stationed wardens if city isn't starving under siege!""",
        "settlements: daily finite stock regen, upkeep & blockade drain",
    )

    # Export helpers
    t = patch(
        t,
        "applyRaidLoot,",
        "    collectAtSettlement, processDailyPayouts, stepSettlementDiplomacy, tickSieges,",
        "    defaultHubStocks, ensureHubStocks, getStockStatus, isSettlementContested, applyRaidLoot,\n    collectAtSettlement, processDailyPayouts, stepSettlementDiplomacy, tickSieges,",
        "settlements: export finite stock & raid helpers",
    )
    ST.write_text(t, encoding="utf-8")


def patch_ai_weights() -> None:
    if not AIW.exists():
        return
    bak(AIW)
    t = AIW.read_text(encoding="utf-8")

    # Replace Modredites-only raid check with natural philosophy-weighted raiding for ALL factions!
    old_raid = """    // Modredites & Violent squads perform SUSTAINED raiding/looting of non-allied settlements until drained!
    if (safe && st && st.ownerFacId !== (crawl.joinedFaction || fId) && (isMod || g.id === "violent") && hpPct >= 0.42 && (st.foodStock === undefined || st.foodStock > 8 || st.militia > 10)) {
      const k = `raid:${st.col},${st.row}`;
      const raidPen = isMod ? countRecent(loopTracker, k) * 14 : countRecent(loopTracker, k) * 34;
      opts.push({
        type: "raid_village",
        key: k,
        score: (88 * Math.max(1.2, w.raid || 0.5)) + (isMod ? 48 : 14) + jitter(12) - raidPen,
        reason: `Raiding & looting ${st.name}`
      });
    }"""

    new_raid = """    // Natural cross-faction raiding: driven by choice philosophy, finite town wealth,
    // contested harassment, blockades, sieges, or desperation (never infinite farming on empty towns).
    if (safe && st && st.ownerFacId !== (crawl.joinedFaction || fId) && hpPct >= 0.42) {
      const vAvail = typeof st.vStock === "number" ? st.vStock : 60;
      const fAvail = typeof st.foodStock === "number" ? st.foodStock : 45;
      const hasLoot = vAvail >= 16 || fAvail >= 14;
      const contested = !!(window.RPTSettlements && window.RPTSettlements.isSettlementContested && window.RPTSettlements.isSettlementContested(crawl, st));
      const chaosBonus = (st.siege ? 26 : 0) + (st.blockadedBy ? 18 : 0) + (contested ? 18 : 0);
      const desperate = (crawl.food <= 2 || (crawl.fuel <= 1 && crawl.creds < 18));
      const weakTarget = (st.militia || 40) <= 38;
      const richTarget = vAvail >= 65 || fAvail >= 55;

      let canRaid = false;
      let raidBase = 0;
      let reasonTag = "Opportunistic raid";

      if (hasLoot) {
        if (isMod) { canRaid = true; raidBase = 112; reasonTag = contested || st.siege ? "Warband pillage" : "Sustained raid"; }
        else if (g.id === "violent") { canRaid = true; raidBase = 76; reasonTag = st.siege ? "Sacking besieged town" : "Violent raid"; }
        else if (g.id === "greedy" && (richTarget && (weakTarget || contested || st.siege))) { canRaid = true; raidBase = 58; reasonTag = "Greedy plunder"; }
        else if (g.id === "lustful" && weakTarget && (contested || st.siege || Math.random() < 0.25)) { canRaid = true; raidBase = 40; reasonTag = "Weak-gate raid"; }
        else if (g.id === "survive" && desperate) { canRaid = true; raidBase = 74; reasonTag = "Desperation raid"; }
        else if (chaosBonus >= 18 && weakTarget && Math.random() < 0.35) { canRaid = true; raidBase = 44; reasonTag = "Contested harassment"; }
      }

      if (canRaid) {
        const k = `raid:${st.col},${st.row}`;
        const rPen = isMod ? countRecent(loopTracker, k) * 16 : countRecent(loopTracker, k) * 42;
        const lootBoost = Math.min(28, (vAvail * 0.14) + (fAvail * 0.12));
        opts.push({
          type: "raid_village",
          key: k,
          score: raidBase + chaosBonus + lootBoost + jitter(14) - rPen,
          reason: `${reasonTag} at ${st.name}`
        });
      }
    }"""

    t = patch(t, "Desperation raid", old_raid, new_raid, "ai_weights: philosophy-weighted raiding for ALL factions + finite stock stops")
    AIW.write_text(t, encoding="utf-8")


def patch_territory() -> None:
    if not TR.exists():
        return
    bak(TR)
    t = TR.read_text(encoding="utf-8")

    old_flags_re = re.compile(r"    flags:\s*\{.*?\n    \},", flags=re.DOTALL)
    new_flags = """    flags: {
      firstman:   "/games/radiopunk-tactics/assets/faction-ui/firstmans-icon.png",
      scavs:      "/games/radiopunk-tactics/assets/faction-ui/scavs-icon.png",
      lurkers:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
      vaster:     "/games/radiopunk-tactics/assets/faction-ui/vaster-icon.png",
      frozen:     "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
      modredites: "/games/radiopunk-tactics/assets/faction-ui/mords-icon.png",
      mutants:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
      saurians:   "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
    },"""
    if "firstmans-icon.png" not in t and old_flags_re.search(t):
        t = old_flags_re.sub(new_flags, t, count=1)
        print("[ok]   territory: wired all 6 real faction-ui PNG badges on overworld flags")
    else:
        print("[skip] territory: faction-ui flags already present or anchor differed")

    # Stamp faction badge onto roving warband portrait corner on overworld map!
    old_wb_draw = """        wcCtx.strokeStyle = borderCol; wcCtx.lineWidth = 2.4; wcCtx.strokeRect(cx - 13, cy - 20, 26, 26);"""
    new_wb_draw = """        wcCtx.strokeStyle = borderCol; wcCtx.lineWidth = 2.4; wcCtx.strokeRect(cx - 13, cy - 20, 26, 26);
        const wFim = getImgFn ? getImgFn(SYMBOLS.flags[wb.facId] || "", false) : null;
        if (wFim && wFim.complete && wFim.naturalWidth > 0) { wcCtx.fillStyle = "#080807"; wcCtx.fillRect(cx + 3, cy - 22, 13, 13); wcCtx.drawImage(wFim, cx + 4, cy - 21, 11, 11); }"""
    t = patch(t, "const wFim =", old_wb_draw, new_wb_draw, "territory: draw faction badge on overworld warband portraits")

    TR.write_text(t, encoding="utf-8")


def patch_warbands() -> None:
    if not WB.exists():
        return
    bak(WB)
    t = WB.read_text(encoding="utf-8")

    # Warbands harass & drain finite resources on enemy hubs naturally when passing through!
    old_wb_siege = "      if (st && st.ownerFacId !== wb.facId && !st.siege) {"
    new_wb_siege = """      if (st && st.ownerFacId !== wb.facId && !st.siege) {
        if (window.RPTSettlements && window.RPTSettlements.applyRaidLoot && Math.random() < (wb.facId === "modredites" ? 0.75 : 0.35)) {
          const rLoot = window.RPTSettlements.applyRaidLoot(st, wb.facId === "modredites" ? 1.1 : 0.7);
          if (rLoot.lootV > 0 || rLoot.rawFoodTaken > 0) {
            logs.push(`${wb.leaderName}'s ${wb.gangName || "band"} harassed ${st.name} (-${rLoot.lootV}V, -${rLoot.rawFoodTaken} town food)`);
          }
        }"""
    t = patch(t, "harassed ${st.name}", old_wb_siege, new_wb_siege, "warbands: natural stock harassment on enemy hubs")
    WB.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Attach exact 6 faction-ui PNG paths right onto FACTIONS & add helper getFacIcon()
    old_facs = """  const FACTIONS = [
    { id: "firstman",   name: "Firstman Remnants", col: "#21cbc2" },
    { id: "scavs",      name: "Sea of Scavs",      col: "#d9ff3b" },
    { id: "lurkers",    name: "Rotten Lurkers",    col: "#9a5bc4" },
    { id: "vaster",     name: "Vaster Loyalists",  col: "#d82d22" },
    { id: "frozen",     name: "Frozen Survivors",  col: "#7db7cf" },
    { id: "modredites", name: "Modredites",        col: "#ff5c1a" },
  ];"""
    new_facs = """  const FACTION_ICONS = {
    firstman:   "/games/radiopunk-tactics/assets/faction-ui/firstmans-icon.png",
    scavs:      "/games/radiopunk-tactics/assets/faction-ui/scavs-icon.png",
    lurkers:    "/games/radiopunk-tactics/assets/faction-ui/rotten-icon.png",
    vaster:     "/games/radiopunk-tactics/assets/faction-ui/vaster-icon.png",
    frozen:     "/games/radiopunk-tactics/assets/faction-ui/frozens-icon.png",
    modredites: "/games/radiopunk-tactics/assets/faction-ui/mords-icon.png",
  };
  const getFacIcon = (facId) => FACTION_ICONS[N && N.normalizeFacId ? N.normalizeFacId(facId) : facId] || "";
  const FACTIONS = [
    { id: "firstman",   name: "Firstman Remnants", col: "#21cbc2", icon: FACTION_ICONS.firstman },
    { id: "scavs",      name: "Sea of Scavs",      col: "#d9ff3b", icon: FACTION_ICONS.scavs },
    { id: "lurkers",    name: "Rotten Lurkers",    col: "#9a5bc4", icon: FACTION_ICONS.lurkers },
    { id: "vaster",     name: "Vaster Loyalists",  col: "#d82d22", icon: FACTION_ICONS.vaster },
    { id: "frozen",     name: "Frozen Survivors",  col: "#7db7cf", icon: FACTION_ICONS.frozen },
    { id: "modredites", name: "Modredites",        col: "#ff5c1a", icon: FACTION_ICONS.modredites },
  ];"""
    t = patch(t, "const FACTION_ICONS =", old_facs, new_facs, "tactics: wire exact 6 faction-ui badge paths onto FACTIONS")

    # Save facId + facIcon on spawned units & preload faction icon on spawn
    t = patch(
        t,
        "facId: facObj.id, facIcon:",
        'id: `${side}-${i}`, side, facName: facObj.name, colHex: facObj.col,',
        'id: `${side}-${i}`, side, facId: facObj.id, facIcon: facObj.icon || getFacIcon(facObj.id), facName: facObj.name, colHex: facObj.col,',
        "tactics: attach facId & facIcon onto every unit",
    )
    t = patch(
        t,
        "getImg(facObj.icon || getFacIcon(facObj.id), false);",
        "getImg(prof.sprite, false);",
        "getImg(prof.sprite, false); const _fIc = facObj.icon || getFacIcon(facObj.id); if (_fIc) getImg(_fIc, false);",
        "tactics: load faction badge PNG for spawned squad",
    )

    # 2. Record prev pointers in getReach() + add getWalkPath(reach, tc, tr) for true tile-to-tile pathfinding!
    old_reach = """  function getReach(u, mrOver) {
    const mr = mrOver || u.moveRange;
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === mr) return reachCache;
    const dist = new Float32Array(cols * rows).fill(999), list = [];
    dist[u.row * cols + u.col] = 0; const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0]; if (cur.c > dist[cur.row * cols + cur.col]) continue;
      list.push(cur); const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row), occ = unitAt(nb.col, nb.row);
        if (isBlockedTile(nt) || (occ && (occ.hp > 0 || occ.downed > 0))) continue;
        const dz = nt.z - ct.z;
        const maxDz = (ct.kind === 5 || nt.kind === 5 || u.dex >= 7 || u.isFeral) ? 3 : 2;
        if (dz > maxDz) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz >= 2 ? 2.5 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;
        if (nc <= mr && nc < dist[ni]) { dist[ni] = nc; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr, dist, list }; return reachCache;
  }"""

    new_reach = """  function getReach(u, mrOver) {
    const mr = mrOver || u.moveRange;
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === mr) return reachCache;
    const dist = new Float32Array(cols * rows).fill(999);
    const prev = new Int32Array(cols * rows).fill(-1);
    const list = [];
    dist[u.row * cols + u.col] = 0; const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0]; const ci = cur.row * cols + cur.col;
      if (cur.c > dist[ci]) continue;
      list.push(cur); const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row), occ = unitAt(nb.col, nb.row);
        if (isBlockedTile(nt) || (occ && (occ.hp > 0 || occ.downed > 0))) continue;
        const dz = nt.z - ct.z;
        const maxDz = (ct.kind === 5 || nt.kind === 5 || u.dex >= 7 || u.isFeral) ? 3 : 2;
        if (dz > maxDz) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz >= 2 ? 2.5 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;
        if (nc <= mr && nc < dist[ni]) { dist[ni] = nc; prev[ni] = ci; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr, dist, prev, list }; return reachCache;
  }
  function getWalkPath(reach, tc, tr) {
    if (!reach || !reach.prev || !inB(tc, tr)) return [];
    const path = [];
    let idx = tr * cols + tc;
    let guard = 0;
    while (idx >= 0 && guard < 48) {
      guard++;
      const c = idx % cols, r = (idx / cols) | 0;
      const p = hexCenterWorld(c, r, tAt(c, r).z);
      path.push({ col: c, row: r, x: p.cx, y: p.cy });
      const pIdx = reach.prev[idx];
      if (pIdx === -1 || pIdx === idx) break;
      idx = pIdx;
    }
    path.reverse();
    return path;
  }"""
    t = patch(t, "function getWalkPath(", old_reach, new_reach, "tactics: add prev pointers & getWalkPath() in getReach")

    # 3. Assign tile-by-tile walkPath inside doMove() for non-Potato modes (Potato snaps instantly!)
    old_dm_assign = "    u.col = tc; u.row = tr;\n    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"
    new_dm_assign = """    const _useWalkAnim = !simActive && !window.RPT_POTATO_MODE && gfxTier < 3 && (u.col !== tc || u.row !== tr);
    let _walkPts = [];
    if (_useWalkAnim) {
      const _r = (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row) ? reachCache : getReach(u, Math.max(u.moveRange, hexDist(u.col, u.row, tc, tr) + 2));
      _walkPts = getWalkPath(_r, tc, tr);
    }
    u.col = tc; u.row = tr;
    if (_useWalkAnim && _walkPts.length >= 2) {
      u.walkPath = _walkPts;
      u.walkSeg = 0;
      u.walkT = 0;
      u.walkSpeed = isDash ? 0.24 : 0.14;
      u.drawX = _walkPts[0].x;
      u.drawY = _walkPts[0].y;
      const _stepMs = Math.max(45, Math.round((isDash ? 95 : 145) / Math.max(0.25, timeScale)));
      u._walkEndMs = performance.now() + (_walkPts.length - 1) * _stepMs;
      markDirty();
    } else {
      u.walkPath = null;
      u._walkEndMs = 0;
    }
    if (isDash) { u.canAttack = false; u._simDashes = (u._simDashes || 0) + 1; } else { u.canMoveOrNade = false; u.movedThisTurn = true; }"""
    t = patch(t, "u.walkPath = _walkPts;", old_dm_assign, new_dm_assign, "tactics: assign tile-to-tile walkPath on non-Potato modes")

    # 4. Delay fireTracer visually if shooter is still finishing walkPath (so shots leave final hex!)
    old_ft = "  function fireTracer(sc, sr, tc, tr, col, onImpact, projKind, arc) {\n    if (simActive) { onImpact(); return; }\n    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);"
    new_ft = """  function fireTracer(sc, sr, tc, tr, col, onImpact, projKind, arc) {
    if (simActive) { onImpact(); return; }
    const _sh = unitAt(sc, sr);
    const _delay = (_sh && _sh._walkEndMs && _sh._walkEndMs > performance.now()) ? Math.min(1400, _sh._walkEndMs - performance.now()) : 0;
    const _spawn = () => {
      const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);"""
    old_ft_end = "    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || \"#d9ff3b\", p: 0, speed: arc ? 0.085 : 0.12, proj: projKind || \"rifle\", arc: !!arc, tick: 0, onImpact });\n    markDirty();\n  }"
    new_ft_end = """      tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || "#d9ff3b", p: 0, speed: arc ? 0.085 : 0.12, proj: projKind || "rifle", arc: !!arc, tick: 0, onImpact });
      markDirty();
    };
    if (_delay > 40) { const _mid = matchId; setTimeout(() => { if (_mid === matchId) _spawn(); }, _delay); } else _spawn();
  }"""
    if old_ft in t and old_ft_end in t:
        t = t.replace(old_ft, new_ft, 1).replace(old_ft_end, new_ft_end, 1)
        print("[ok]   tactics: delay tracer launch until unit finishes walking path")
    else:
        print("[skip/warn] tactics: fireTracer walk delay")

    # 5. Wait for AI walkPath to finish before starting next AI unit (smooth pacing!)
    old_ai_next = "      aiTimer = setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx + 1); }, tsWait(isSpectating() ? 780 : 300, 60));"
    new_ai_next = "      const _wRem = (u._walkEndMs && u._walkEndMs > performance.now()) ? Math.min(1800, u._walkEndMs - performance.now() + 90) : 0;\n      aiTimer = setTimeout(() => { if (matchId === myMatch && !gameOver) queueNextAiUnit(idx + 1); }, Math.max(_wRem, tsWait(isSpectating() ? 780 : 300, 60)));"
    t = patch(t, "const _wRem =", old_ai_next, new_ai_next, "tactics: pace AI queue cleanly behind tile-to-tile walk animation")

    # 6. Keep draw() alive while any unit walks (non-Potato)
    t = patch(
        t,
        "u.walkPath && u.walkPath.length",
        "const activeAnim = tracers.length || particles.length || floats.length || rings.length || (FX && FX.hasActiveFx()) || shake > 0.2 || (gfxTier === 0 && !manualLow && selId !== null);",
        "const _anyWalk = (!window.RPT_POTATO_MODE && gfxTier < 3) && units.some((u) => u.walkPath && u.walkPath.length >= 2);\n    const activeAnim = _anyWalk || tracers.length || particles.length || floats.length || rings.length || (FX && FX.hasActiveFx()) || shake > 0.2 || (gfxTier === 0 && !manualLow && selId !== null);",
        "tactics: keep render loop active during non-Potato tile walks",
    )

    # 7. Tile-to-tile tween inside drawUnit() + crisp Friend / Foe / Selected rings + Faction Badge PNG on portrait!
    old_du = """  function drawUnit(u, tNow) {
    const pos = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z), dx = pos.cx - u.drawX, dy = pos.cy - u.drawY, mv = Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4;
    if (gfxTier >= 3) { u.drawX = pos.cx; u.drawY = pos.cy; } else if (mv) { const _mvSp = Math.min(0.92, (gfxTier >= 2 ? 0.5 : 0.28) * timeScale); u.drawX += dx * _mvSp; u.drawY += dy * _mvSp; } else { u.drawX = pos.cx; u.drawY = pos.cy; }
    const isSel = u.id === selId && u.hp > 0, bob = (isSel && gfxTier === 0 && !manualLow) ? Math.round(Math.sin(tNow * 0.007) * 2) : 0, x = Math.round(u.drawX), y = Math.round(u.drawY);
    hexPath(ctx, x, y, isSel ? RX - 2 : RX - 4, isSel ? RY - 1 : RY - 3);
    if (isSel) { ctx.fillStyle = "rgba(217,255,59,0.28)"; ctx.fill(); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.side === activeSide ? u.colHex : "rgba(0,0,0,0.5)"; ctx.lineWidth = isSel ? 2.8 : 1.5; ctx.stroke();
    const sz = isSel ? 30 : 25, sy = y - sz + 7 + bob;
    ctx.fillStyle = u.looted ? "#262626" : u.downed > 0 ? "#4a0b0b" : "#080807"; ctx.fillRect(x - sz / 2 - 1.5, sy - 1.5, sz + 3, sz + 3);
    const im = getImg(u.sprite, false); ctx.imageSmoothingEnabled = false;
    if (im && im.complete && im.naturalWidth > 0) { if (u.looted) ctx.globalAlpha = 0.45; ctx.drawImage(im, x - sz / 2, sy, sz, sz); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = u.colHex; ctx.fillRect(x - sz / 2, sy, sz, sz); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.colHex; ctx.lineWidth = isSel ? 2.2 : 1.4; ctx.strokeRect(x - sz / 2 - 1.5, sy - 1.5, sz + 3, sz + 3);"""

    new_du = """  function drawUnit(u, tNow) {
    const pos = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    let mv = false, hopY = 0;
    if (window.RPT_POTATO_MODE || gfxTier >= 3) {
      u.walkPath = null; u.drawX = pos.cx; u.drawY = pos.cy;
    } else if (u.walkPath && u.walkPath.length >= 2) {
      mv = true;
      const a = u.walkPath[u.walkSeg], b = u.walkPath[u.walkSeg + 1];
      u.walkT += (u.walkSpeed || 0.14) * Math.min(2.6, timeScale);
      if (u.walkT >= 1) {
        u.walkSeg++; u.walkT = 0;
        if (u.walkSeg >= u.walkPath.length - 1) {
          u.walkPath = null; u.drawX = pos.cx; u.drawY = pos.cy; mv = false;
        }
      }
      if (u.walkPath) {
        const p0 = u.walkPath[u.walkSeg], p1 = u.walkPath[u.walkSeg + 1];
        u.drawX = p0.x + (p1.x - p0.x) * u.walkT;
        u.drawY = p0.y + (p1.y - p0.y) * u.walkT;
        hopY = -Math.round(Math.sin(u.walkT * Math.PI) * 4);
      }
    } else {
      const dx = pos.cx - u.drawX, dy = pos.cy - u.drawY;
      mv = Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4;
      if (mv) { const _mvSp = Math.min(0.92, (gfxTier >= 2 ? 0.5 : 0.28) * timeScale); u.drawX += dx * _mvSp; u.drawY += dy * _mvSp; }
      else { u.drawX = pos.cx; u.drawY = pos.cy; }
    }

    const isSel = u.id === selId && u.hp > 0;
    const isAllySide = (!isSpectating() && mode !== "hotseat") ? (u.side === 0) : (u.side === activeSide);
    const bob = (isSel && gfxTier === 0 && !manualLow && !mv) ? Math.round(Math.sin(tNow * 0.007) * 2) : 0;
    const x = Math.round(u.drawX), y = Math.round(u.drawY);

    // Distinct Friend / Foe / Selected hex floor rings!
    hexPath(ctx, x, y, isSel ? RX - 1.5 : RX - 3.5, isSel ? RY - 1 : RY - 2.5);
    if (isSel) { ctx.fillStyle = "rgba(217,255,59,0.34)"; ctx.fill(); }
    else if (u.hp > 0) { ctx.fillStyle = isAllySide ? "rgba(33,203,194,0.14)" : "rgba(216,45,34,0.16)"; ctx.fill(); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : isAllySide ? (u.side === activeSide ? "#21cbc2" : u.colHex) : "#d82d22";
    ctx.lineWidth = isSel ? 3 : isAllySide ? 2 : 1.8;
    ctx.stroke();
    if (isSel) {
      hexPath(ctx, x, y, RX - 4.5, RY - 4);
      ctx.strokeStyle = "#080807"; ctx.lineWidth = 1.4; ctx.stroke();
    }

    const sz = isSel ? 30 : 25, sy = y - sz + 7 + bob + hopY;
    ctx.fillStyle = u.looted ? "#262626" : u.downed > 0 ? "#4a0b0b" : "#080807";
    ctx.fillRect(Math.round(x - sz / 2 - 2), Math.round(sy - 2), sz + 4, sz + 4);
    const im = getImg(u.sprite, false); ctx.imageSmoothingEnabled = false;
    if (im && im.complete && im.naturalWidth > 0) { if (u.looted) ctx.globalAlpha = 0.45; ctx.drawImage(im, Math.round(x - sz / 2), Math.round(sy), sz, sz); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = u.colHex; ctx.fillRect(Math.round(x - sz / 2), Math.round(sy), sz, sz); }
    ctx.strokeStyle = isSel ? "#d9ff3b" : u.colHex; ctx.lineWidth = isSel ? 2.4 : 1.6;
    ctx.strokeRect(Math.round(x - sz / 2 - 1.5), Math.round(sy - 1.5), sz + 3, sz + 3);

    // Real 32x32 Faction UI Badge pinned cleanly on portrait top-left corner!
    const fUrl = u.facIcon || getFacIcon(u.facId);
    if (fUrl) {
      const fim = getImg(fUrl, false);
      if (fim && fim.complete && fim.naturalWidth > 0) {
        const bSz = isSel ? 13 : 11;
        const bx = Math.round(x - sz / 2 - 4), by = Math.round(sy - 4);
        ctx.fillStyle = "#080807"; ctx.fillRect(bx - 1, by - 1, bSz + 2, bSz + 2);
        ctx.drawImage(fim, bx, by, bSz, bSz);
      }
    }"""

    t = patch(t, "Real 32x32 Faction UI Badge pinned cleanly", old_du, new_du, "tactics: tile-to-tile walk tween, Friend/Foe rings & map faction badges")

    # 8. Show faction badge inside active unit card (#act-fac) & roster rows (#roster)!
    old_act_fac = 'const facEl = document.getElementById("act-fac"); facEl.textContent = sel.facName; facEl.style.background = sel.colHex;'
    new_act_fac = 'const facEl = document.getElementById("act-fac"); const _afIcon = sel.facIcon || getFacIcon(sel.facId); facEl.innerHTML = `${_afIcon ? `<img class="fac-badge-xs" src="${esc(_afIcon)}" alt="" />` : ""}${esc(sel.facName)}`; facEl.style.background = sel.colHex;'
    t = patch(t, "const _afIcon =", old_act_fac, new_act_fac, "tactics: render faction badge inside active unit card")

    old_ros_name = '`${u.id === selId ? "▸ " : ""}${esc(u.name)}${u.looted ? " [X]" : ""}`'
    new_ros_name = '`${(u.facIcon || getFacIcon(u.facId)) ? `<img class="fac-badge-xs" src="${esc(u.facIcon || getFacIcon(u.facId))}" alt="" />` : ""}${u.id === selId ? "> " : ""}${esc(u.name)}${u.looted ? " [X]" : ""}`'
    if old_ros_name in t:
        t = t.replace(old_ros_name, new_ros_name, 1)
    else:
        t = patch(
            t,
            'getFacIcon(u.facId)) ? `<img class="fac-badge-xs"',
            '<div style="color:${u.colHex};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.id === selId ? "▸ " : ""}${esc(u.name)}${u.looted ? " [X]" : ""}</div>',
            '<div style="color:${u.colHex};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${(u.facIcon || getFacIcon(u.facId)) ? `<img class="fac-badge-xs" src="${esc(u.facIcon || getFacIcon(u.facId))}" alt="" />` : ""}${u.id === selId ? "> " : ""}${esc(u.name)}${u.looted ? " [X]" : ""}</div>',
            "tactics: render faction badge in squad roster rows",
        )

    # 9. Show finite town stock pills & contested/status inside Fief Hub modal & pull real stock on raids!
    old_hub_own = 'document.getElementById("hub-owner").textContent = `Held by ${st.ownerFacName}${crawl.joinedFaction === st.ownerFacId ? " (ALLY - 0% TAX)" : " (30% TAX)"}`;'
    new_hub_own = '''if (ST && ST.ensureHubStocks) ST.ensureHubStocks(st);
    const _hIcon = getFacIcon(st.ownerFacId);
    const _hStat = ST && ST.getStockStatus ? ST.getStockStatus(st) : "STEADY";
    const _hCont = ST && ST.isSettlementContested && ST.isSettlementContested(crawl, st);
    document.getElementById("hub-owner").innerHTML = `${_hIcon ? `<img class="fac-badge-xs" src="${esc(_hIcon)}" alt="" />` : ""}Held by ${esc(st.ownerFacName)}${crawl.joinedFaction === st.ownerFacId ? " (ALLY 0% TAX)" : " (30% TAX)"} | ${_hStat}${_hCont ? " | CONTESTED" : ""}`;
    let _stkBar = document.getElementById("hub-stock-strip");
    if (!_stkBar) {
      _stkBar = document.createElement("div"); _stkBar.id = "hub-stock-strip"; _stkBar.className = "hub-stock-strip";
      const _sg = document.getElementById("hub-siege-box"); if (_sg && _sg.parentNode) _sg.parentNode.insertBefore(_stkBar, _sg);
    }
    _stkBar.innerHTML = `<span class="hub-stock-pill${st.vStock < 25 ? " low" : st.vStock >= 120 ? " rich" : ""}">Vredits ${st.vStock ?? 0}/${st.maxV ?? 150}</span><span class="hub-stock-pill${st.foodStock < 20 ? " low" : st.foodStock >= 75 ? " rich" : ""}">Food ${st.foodStock ?? 0}/${st.maxFood ?? 100}</span><span class="hub-stock-pill${st.fuelStock < 8 ? " low" : ""}">Fuel ${st.fuelStock ?? 0}/${st.maxFuel ?? 50}</span><span class="hub-stock-pill">Scrap ${st.scrapStock ?? 0}/${st.maxScrap ?? 60}</span><span class="hub-stock-pill">Militia ${st.militia ?? 0}</span>`;'''
    t = patch(t, "hub-stock-strip", old_hub_own, new_hub_own, "tactics: display finite town stocks & faction badge in Fief Hub")

    # Enforce finite town stock on Buy Supplies!
    old_bsup = 'document.getElementById("wc-btn-buy-sup").onclick = () => ensureInsideSettlement("Buy Supplies", () => { if (!crawl || crawl.creds < 18) return; crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4;'
    new_bsup = 'document.getElementById("wc-btn-buy-sup").onclick = () => ensureInsideSettlement("Buy Supplies", () => { if (!crawl || crawl.creds < 18) return; const _curSt = crawl.settlements?.[`${crawl.pos.col},${crawl.pos.row}`]; if (_curSt && ST && ST.ensureHubStocks) { ST.ensureHubStocks(_curSt); if (_curSt.foodStock < 4 && _curSt.fuelStock < 2) { document.getElementById("wc-msg").textContent = `${_curSt.name} is depleted! Move to another hub.`; return; } const fBuy = Math.min(4, _curSt.foodStock); const fuBuy = Math.min(4, _curSt.fuelStock); _curSt.foodStock -= fBuy; _curSt.fuelStock -= fuBuy; crawl.creds -= 18; crawl.fuel += fuBuy; crawl.food += fBuy; } else { crawl.creds -= 18; crawl.fuel += 4; crawl.food += 4; }'
    t = patch(t, "is depleted! Move to another hub", old_bsup, new_bsup, "tactics: enforce finite hub stock when buying supplies")

    # Use ST.applyRaidLoot in live Auto-Runner AND Master Log sim!
    old_rlive = """            const lootV = 22 + ((Math.random() * 28) | 0);
            const lootF = 1 + ((Math.random() * 3) | 0);
            stR.foodStock = Math.max(0, (stR.foodStock ?? 60) - 18);
            stR.militia = Math.max(0, (stR.militia ?? 40) - 10);
            crawl.creds += lootV; crawl.food += lootF;"""
    new_rlive = """            const _rl = (ST && ST.applyRaidLoot) ? ST.applyRaidLoot(stR, crawl.facId === "modredites" ? 1.25 : 1.0) : { lootV: 24, partyFood: 2, partyFuel: 1, lootScrap: 1, rawFoodTaken: 10 };
            const lootV = _rl.lootV, lootF = _rl.partyFood;
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += _rl.partyFuel;"""
    t = patch(t, "const _rl = (ST && ST.applyRaidLoot)", old_rlive, new_rlive, "tactics: pull finite stock via ST.applyRaidLoot in live Auto-Runner")

    old_rsim = """            const lootV = 28 + ((Math.random() * 34) | 0);
            const lootF = 2 + ((Math.random() * 3) | 0);
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += 1;
            stR.foodStock = Math.max(0, (stR.foodStock ?? 60) - 22);
            stR.militia = Math.max(0, (stR.militia ?? 40) - 14);"""
    new_rsim = """            const _rs = (ST && ST.applyRaidLoot) ? ST.applyRaidLoot(stR, crawl.facId === "modredites" ? 1.25 : 1.0) : { lootV: 30, partyFood: 2, partyFuel: 1, lootScrap: 2, rawFoodTaken: 12 };
            const lootV = _rs.lootV, lootF = _rs.partyFood;
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += _rs.partyFuel;"""
    t = patch(t, "const _rs = (ST && ST.applyRaidLoot)", old_rsim, new_rsim, "tactics: pull finite stock via ST.applyRaidLoot in Master Log sim")

    JS.write_text(t, encoding="utf-8")

    for fp in (JS, AIW, ST, TR, WB):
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
    check_faction_icons()
    patch_css()
    patch_settlements()
    patch_ai_weights()
    patch_territory()
    patch_warbands()
    patch_tactics()
    print("\nDONE! Run 'python tools\\bake_potato_assets.py' once too if you want Potato mirrors of the 6 new faction-ui icons, then push & pull.")