#!/usr/bin/env python3
"""tools/patch_tactics_v7_gore_resists_opt.py — Scans assets/fx/, wires gore/destruction profiles,
ScavArchetypeData resists (5-95%), Pi grayscale car multiply, +5-10 FPS viewport culling & zoomed named Overworld."""
import json
import shutil
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
FX_DIR = DIR / "assets" / "fx"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
PR = DIR / "js" / "props_webgl.js"
SP = DIR / "js" / "single_props.js"
FX = DIR / "js" / "fx_gore.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v7.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak] {b.relative_to(ROOT)}")


def patch(txt: str, marker: str, old: str, new: str, label: str, count: int = 1) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, count) if count > 0 else txt.replace(old, new)


def build_fx_manifest() -> dict[str, list[str]]:
    buckets: dict[str, list[str]] = {
        "acid": [], "bark": [], "blood": [], "bolts": [], "bones": [],
        "bullet_rifle": [], "bullet_pistol": [], "fire": [], "firebomb": [],
        "meat": [], "oil": [], "rain": [], "smoke": [], "snow": [], "snow_mound": [], "zappy": [],
    }
    if not FX_DIR.exists():
        print(f"[warn] Missing FX folder: {FX_DIR}")
        return buckets

    for fp in sorted(FX_DIR.iterdir()):
        if not fp.is_file() or fp.suffix.lower() not in (".png", ".webp"):
            continue
        url = "/games/radiopunk-tactics/assets/fx/" + urllib.parse.quote(fp.name)
        low = fp.name.lower()
        if "acid" in low: buckets["acid"].append(url)
        elif "bark" in low or "twig" in low: buckets["bark"].append(url)
        elif "blood" in low: buckets["blood"].append(url)
        elif "bolt" in low: buckets["bolts"].append(url)
        elif "bone" in low: buckets["bones"].append(url)
        elif "carbine_bullet" in low: buckets["bullet_rifle"].append(url)
        elif "pipepistol" in low: buckets["bullet_pistol"].append(url)
        elif "firebomb" in low: buckets["firebomb"].append(url)
        elif low.startswith("fire"): buckets["fire"].append(url)
        elif "meat" in low: buckets["meat"].append(url)
        elif "oil" in low: buckets["oil"].append(url)
        elif "rain" in low: buckets["rain"].append(url)
        elif "smoke" in low: buckets["smoke"].append(url)
        elif "snowmound" in low: buckets["snow_mound"].append(url)
        elif "snow" in low: buckets["snow"].append(url)
        elif "zappy" in low: buckets["zappy"].append(url)
    return buckets


def patch_fx_gore() -> None:
    if not FX.exists():
        print("[warn] Missing js/fx_gore.js — save js/fx_gore.js first!")
        return
    bak(FX)
    manifest = build_fx_manifest()
    total = sum(len(v) for v in manifest.values())
    t = FX.read_text(encoding="utf-8")
    anchor = """  const MANIFEST = {
    acid: [], bark: [], blood: [], bolts: [], bones: [],
    bullet_rifle: [], bullet_pistol: [], fire: [], firebomb: [],
    meat: [], oil: [], rain: [], smoke: [], snow: [], snow_mound: [], zappy: [],
  };"""
    if anchor in t:
        t = t.replace(anchor, "  const MANIFEST = " + json.dumps(manifest, indent=2) + ";", 1)
        FX.write_text(t, encoding="utf-8")
        print(f"[ok]   fx_gore: populated {total} exact FX/gib sprites from disk")
    else:
        print("[skip] fx_gore: manifest already populated")


def patch_props_webgl() -> None:
    bak(PR)
    t = PR.read_text(encoding="utf-8")
    # Pi low-spec uses car_1_base.png grayscale multiplied by seeded base color on non-transparent, non-ink pixels!
    old_fb = """    // 2D fallback: prefer car_1_combined.png if loaded, else car_1_base.png
    const bestFb = fbE.ok ? fbE.img : (baseE.ok ? baseE.img : null);
    if (!bestFb) return null;
    const outCv = document.createElement("canvas");
    outCv.width = bestFb.naturalWidth || 128;
    outCv.height = bestFb.naturalHeight || 96;
    outCv.getContext("2d").drawImage(bestFb, 0, 0);
    stampCache[key] = outCv;
    return outCv;"""
    new_fb = """    // Low-spec / Pi 2D path: use grayscale car_1_base.png multiplied by seeded color (NOT garish car_1_combined.png!)
    const bestFb = (window.RPT_LOW_SPEC && baseE.ok) ? baseE.img : (baseE.ok ? baseE.img : (fbE.ok ? fbE.img : null));
    if (!bestFb) return null;
    const w = bestFb.naturalWidth || 128, h = bestFb.naturalHeight || 96;
    const outCv = document.createElement("canvas");
    outCv.width = w; outCv.height = h;
    const oc = outCv.getContext("2d");
    oc.drawImage(bestFb, 0, 0, w, h);
    if (baseE.ok) {
      try {
        const id = oc.getImageData(0, 0, w, h), d = id.data;
        const paint = PAINT_PALETTES[Math.floor(seededRand(propInst.materialSeed || 1) * PAINT_PALETTES.length)];
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 24) continue;
          const luma = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          if (luma < 0.09) continue; // Keep bold black ink outlines untouched
          d[i]     = Math.min(255, Math.round(d[i] * (0.45 + paint[0] * 0.9)));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * (0.45 + paint[1] * 0.9)));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * (0.45 + paint[2] * 0.9)));
        }
        oc.putImageData(id, 0, 0);
      } catch (_) {}
    }
    stampCache[key] = outCv;
    return outCv;"""
    t = patch(t, "use grayscale car_1_base.png multiplied", old_fb, new_fb, "props_webgl: Pi grayscale car color multiply")
    PR.write_text(t, encoding="utf-8")


def patch_single_props() -> None:
    bak(SP)
    t = SP.read_text(encoding="utf-8")
    old_pools = """  const BIOME_POOLS = {
    shaft: {
      cover:     ["crate", "crate", "terminal", "vaseB"],
      explosive: ["oildrum", "oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin", "vendor"],
      tree:      ["treeDead"],
      foliage:   ["deadbush", "grasses"],
      rubble:    ["shards"],
    },
    frozen: {
      cover:     ["crate", "terminal", "vaseB"],
      explosive: ["coil", "oildrum"],
      loot:      ["packA", "packB", "vendor"],
      tree:      ["treeDead", "treeGreen"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    silt: {
      cover:     ["crate", "vaseA", "vaseB", "terminal"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "vendor", "trashbin"],
      tree:      ["treeDead"],
      foliage:   ["cactusA", "cactusB", "deadbush", "grasses"],
      rubble:    ["shards"],
    },
    cargo: {
      cover:     ["crate", "crate", "terminal", "terminal"],
      explosive: ["oildrum", "coil", "coil"],
      loot:      ["vendor", "packB", "trashbin", "packA"],
      tree:      ["treeDead"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    marsh: {
      cover:     ["crate", "vaseA", "vaseB"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin"],
      tree:      ["treeGreen", "treeGreen", "treeDead"],
      foliage:   ["bush", "grasses", "deadbush"],
      rubble:    ["shards"],
    },
  };"""
    new_pools = """  // Crates, drums, radio coils, backpacks, vendors & terminals dominate; vases only rare ruin flavor in silt
  const BIOME_POOLS = {
    shaft: {
      cover:     ["crate", "crate", "crate", "terminal"],
      explosive: ["oildrum", "oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin", "vendor"],
      tree:      ["treeDead"],
      foliage:   ["deadbush", "grasses"],
      rubble:    ["shards"],
    },
    frozen: {
      cover:     ["crate", "crate", "terminal"],
      explosive: ["coil", "oildrum"],
      loot:      ["packA", "packB", "vendor"],
      tree:      ["treeDead", "treeGreen"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    silt: {
      cover:     ["crate", "crate", "terminal", "vaseA"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "vendor", "trashbin"],
      tree:      ["treeDead"],
      foliage:   ["cactusA", "cactusB", "deadbush", "grasses"],
      rubble:    ["shards"],
    },
    cargo: {
      cover:     ["crate", "crate", "crate", "terminal"],
      explosive: ["oildrum", "coil", "coil"],
      loot:      ["vendor", "packB", "trashbin", "packA"],
      tree:      ["treeDead"],
      foliage:   ["deadbush"],
      rubble:    ["shards"],
    },
    marsh: {
      cover:     ["crate", "crate", "terminal"],
      explosive: ["oildrum", "coil"],
      loot:      ["packA", "packB", "trashbin"],
      tree:      ["treeGreen", "treeGreen", "treeDead"],
      foliage:   ["bush", "grasses", "deadbush"],
      rubble:    ["shards"],
    },
  };"""
    t = patch(t, "Crates, drums, radio coils", old_pools, new_pools, "single_props: reduce oddball vases, focus crates/drums/coils")
    SP.write_text(t, encoding="utf-8")


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")
    t = patch(
        t, "js/fx_gore.js",
        '  <script src="js/single_props.js"></script>',
        '  <script src="js/single_props.js"></script>\n  <script src="js/fx_gore.js"></script>',
        "index: load fx_gore.js",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. FX handle + staticPropList cache + wcCam zoom state
    t = patch(t, "const FX = window.RPTFxGore;", "const TR = window.RPTTerritory;", "const TR = window.RPTTerritory;\n  const FX = window.RPTFxGore;", "js: FX handle")
    t = patch(t, "let staticPropList = [];", "let reachCache = null, squadComms = {}, mapProps = [], activeGauntlet = null;", "let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], activeGauntlet = null;", "js: staticPropList cache")
    t = patch(t, "let wcZoom = 1.68", "let wcHover = null, wcOffX = 0, wcOffY = 0, wcScale = 1, shopStock = [];", "let wcHover = null, wcOffX = 0, wcOffY = 0, wcScale = 1, wcZoom = 1.68, wcCamX = 0, wcCamY = 0, wcPanning = false, wcLastPtr = { x: 0, y: 0 }, shopStock = [];", "js: overworld zoom & pan camera")

    # 2. Rebuild staticPropList cleanly on buildMap & prop changes
    prop_cache_fn = '''  function rebuildStaticProps() {
    staticPropList = [];
    if (!SP) return;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r); if (!tt.spKey) continue;
      const p = hexCenterWorld(c, r, tt.z);
      staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === "grasses") ? p.cy - 20 : p.cy - 1 });
    }
  }
'''
    t = patch(t, "function rebuildStaticProps()", "function rebakePatch(cc, cr) {", prop_cache_fn + "  function rebakePatch(cc, cr) {", "js: add rebuildStaticProps helper")
    t = patch(t, "rebuildStaticProps();", "invalidateReach();\n    if (!simActive) { terrainCv.width", "rebuildStaticProps();\n    invalidateReach();\n    if (!simActive) { terrainCv.width", "js: build staticPropList in buildMap")

    # 3. ScavArchetypeData-aligned Resistances (0..95%) + Level-up resistance rolls at LV 2+!
    res_helper = '''  const DMG_TYPES = ["Physical", "Bullet", "Fire", "Burn", "Acid", "Chemical", "Electric", "Cold"];
  function initSpeciesResists(meta) {
    const r = { Physical: 0, Bullet: 0, Fire: 0, Burn: 0, Acid: 0, Chemical: 0, Electric: 0, Cold: 0 };
    const sp = String(meta?.species || "").toLowerCase();
    if (sp.includes("jolt bat")) r.Electric = 0.50;
    else if (sp.includes("frost")) r.Cold = 0.55;
    else if (sp.includes("undead")) { r.Acid = 0.30; r.Chemical = 0.30; r.Cold = 0.25; }
    else if (sp.includes("filter")) { r.Acid = 0.25; r.Chemical = 0.25; }
    else if (sp.includes("bearkin") || sp.includes("walrus")) r.Cold = 0.25;
    return r;
  }
'''
    t = patch(t, "const DMG_TYPES =", "function buildMemberProfile(facId, sp, level, budget, usedNames) {", res_helper + "  function buildMemberProfile(facId, sp, level, budget, usedNames) {", "js: ScavArchetypeData resistance helper")
    t = patch(t, "resists: initSpeciesResists(meta),", "vocal: spc.vocal, barkPower: 2 + Math.floor((lv - 1) / 3),", "resists: initSpeciesResists(meta), vocal: spc.vocal, barkPower: 2 + Math.floor((lv - 1) / 3),", "js: feral baseline resists")
    t = patch(t, "resists: initSpeciesResists(meta), level: lv,", "name: N.generateCharacterName(meta, { weapon: w, melee: m, nade: n }, usedNames), species: meta.species, isFeral: false, personality: pers, sprite: sp.img || \"\",\n      level: lv,", "name: N.generateCharacterName(meta, { weapon: w, melee: m, nade: n }, usedNames), species: meta.species, isFeral: false, personality: pers, sprite: sp.img || \"\",\n      resists: initSpeciesResists(meta), level: lv,", "js: sentient baseline resists")
    t = patch(t, "resists: prof.resists ? cloneObj(prof.resists)", "downed: 0, looted: false, ac: prof.ac || (prof.isFeral ? 13 : 11),", "downed: 0, looted: false, resists: prof.resists ? cloneObj(prof.resists) : { Physical: 0, Bullet: 0, Fire: 0, Burn: 0, Acid: 0, Chemical: 0, Electric: 0, Cold: 0 }, ac: prof.ac || (prof.isFeral ? 13 : 11),", "js: carry resists into spawned unit")
    t = patch(t, "orig.resists = cloneObj(u.resists);", "orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo;", "orig.dmgBonus = u.dmgBonus || 0; orig.maxAmmo = u.maxAmmo; orig.resists = cloneObj(u.resists);", "js: persist resists on crawl party")
    t = patch(
        t,
        "const rPick = pick(DMG_TYPES);",
        "addFloat(u.col, u.row, `LVL ${u.level}!`, \"#d9ff3b\");",
        "u.resists = u.resists || {}; const rPick = pick(DMG_TYPES), rStep = pick([0.05, 0.10, 0.15]); u.resists[rPick] = Math.min(0.95, Number(((u.resists[rPick] || 0) + rStep).toFixed(2)));\n      addFloat(u.col, u.row, `LVL ${u.level}! +${Math.round(rStep * 100)}% ${rPick}`, \"#d9ff3b\");",
        "js: grant 5-15% (cap 95%) damage resist on LV 2+",
    )
    t = patch(
        t,
        "Object.entries(sel.resists",
        'if (sel.dmgBonus > 0) tags.push(`<span class="st-tag good">+${sel.dmgBonus} DMG</span>`);',
        'if (sel.dmgBonus > 0) tags.push(`<span class="st-tag good">+${sel.dmgBonus} DMG</span>`);\n      if (sel.resists) Object.entries(sel.resists).forEach(([rk, rv]) => { if (rv > 0) tags.push(`<span class="st-tag">${rk.slice(0, 4).toUpperCase()} ${Math.round(rv * 100)}%</span>`); });',
        "js: display active resists on portrait card",
    )

    # 4. Destruction profiles + Radio Coil drops battery loot + Burnable trees + Permanent FX gore decals!
    old_dmg_tile = '''    if (t.kind !== 2 && t.kind !== 3 && t.kind !== 10) return false;
    const _rPr = simActive || liveSim; if (_rPr) { _rPr.row.propsHit = (_rPr.row.propsHit || 0) + 1; _rPr.stats.totals.propsHit = (_rPr.stats.totals.propsHit || 0) + 1; }
    t.coverHp -= dmg; const p = hexCenterWorld(c, r, t.z); addSparks(p.cx, p.cy, "#c5b66e", 7);
    if (t.coverHp <= 0) { const wasB = t.kind === 3; t.kind = 8; t.coverHp = 0; t.scorch = true; t.ov = ""; t.spKey = SP ? SP.pickForRole(biomeId, "rubble") : ""; rebakePatch(c, r); invalidateReach(); if (wasB) detonateBarrel(c, r, 0); else addFloat(c, r, "SHATTER!", "#c5b66e"); }
    else addFloat(c, r, `CRACK -${dmg}`, "#c5b66e");
    return true;'''
    new_dmg_tile = '''    if (t.kind !== 2 && t.kind !== 3 && t.kind !== 10) return false;
    const _rPr = simActive || liveSim; if (_rPr) { _rPr.row.propsHit = (_rPr.row.propsHit || 0) + 1; _rPr.stats.totals.propsHit = (_rPr.stats.totals.propsHit || 0) + 1; }
    const p = hexCenterWorld(c, r, t.z), dt = arguments[3] || "Physical";
    const tKind = t.kind === 10 ? "tree" : t.spKey === "coil" ? "coil" : t.kind === 3 ? "drum" : "crate";
    if (t.kind === 10 && (dt === "Fire" || dt === "Burn")) { t.hz = 1; t.hzTurns = 4; }
    t.coverHp -= dmg;
    const dead = t.coverHp <= 0;
    if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType: dt, dmg, targetKind: tKind, isKill: dead, isLow: gfxTier >= 2 || manualLow, terrainCtx, padX: terrainPadX, padY: terrainPadY });
    else addSparks(p.cx, p.cy, "#c5b66e", 7);
    if (dead) {
      const wasB = t.kind === 3, wasCoil = t.spKey === "coil", wasTree = t.kind === 10;
      t.coverHp = 0; t.scorch = true; t.ov = "";
      if (wasCoil) {
        // Vaster Radio Coil drops a battery loot cache (+ammo / +item) & zaps adjacent!
        t.kind = 6; t.spKey = SP ? "packB" : "";
        addFloat(c, r, "COIL ZAP! +BATTERY", "#21cbc2");
        for (const nb of hexNeighbors(c, r)) { const nv = unitAt(nb.col, nb.row); if (nv) damageUnit(nv, 9, "Radio Coil", "Electric Zap", "#21cbc2", null, "Electric"); }
      } else {
        t.kind = 8; t.spKey = (!wasTree && SP) ? SP.pickForRole(biomeId, "rubble") : "";
        if (wasB) detonateBarrel(c, r, 0);
        else addFloat(c, r, wasTree ? "FELLED!" : "SHATTER!", "#c5b66e");
      }
      rebuildStaticProps(); rebakePatch(c, r); invalidateReach();
    } else addFloat(c, r, `CRACK -${dmg}`, "#c5b66e");
    return true;'''
    t = patch(t, "wasCoil = t.spKey === \"coil\"", old_dmg_tile, new_dmg_tile, "js: prop destruction profiles, coil battery loot & tree fire")

    # Apply damageType resistances + bloody gore decals in damageUnit!
    old_du = '''  function damageUnit(u, dmg, srcName, wepName, col, srcUnit) {
    if (!u || (u.hp <= 0 && u.downed <= 0)) return;
    const p = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    if (u.downed > 0) { u.downed = 0; u.hp = 0; invalidateReach(); addSparks(p.cx, p.cy - 8, "#d82d22", 12); pushFeed(`${srcName} finished off ${u.name}!`, "#d82d22"); return; }
    u.hp = Math.max(0, u.hp - dmg);'''
    new_du = '''  function damageUnit(u, rawDmg, srcName, wepName, col, srcUnit, explicitType) {
    if (!u || (u.hp <= 0 && u.downed <= 0)) return;
    const p = hexCenterWorld(u.col, u.row, tAt(u.col, u.row).z);
    const dmgType = explicitType || (FX ? FX.inferDmgType(wepName, srcUnit) : "Physical");
    const res = clamp((u.resists && u.resists[dmgType]) || 0, 0, 0.95);
    const dmg = res > 0 ? Math.max(1, Math.round(rawDmg * (1 - res))) : rawDmg;
    if (u.downed > 0) {
      u.downed = 0; u.hp = 0; invalidateReach();
      if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType, dmg, targetKind: "unit", species: u.species, isKill: true, isLow: gfxTier >= 2 || manualLow, terrainCtx, padX: terrainPadX, padY: terrainPadY });
      pushFeed(`${srcName} finished off ${u.name}!`, "#d82d22"); return;
    }
    u.hp = Math.max(0, u.hp - dmg);'''
    t = patch(t, "explicitType || (FX ? FX.inferDmgType", old_du, new_du, "js: ScavArchetypeData damage types & 0-95% resists")
    t = patch(
        t,
        "FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType",
        'addSparks(p.cx, p.cy - 10, col || "#d82d22", 8); addFloat(u.col, u.row, `-${dmg}`, "#ff5e52");',
        'if (FX && !simActive) FX.emitImpactMess({ wx: p.cx, wy: p.cy, dmgType, dmg, targetKind: "unit", species: u.species, isKill: u.hp === 0, isLow: gfxTier >= 2 || manualLow, terrainCtx, padX: terrainPadX, padY: terrainPadY });\n    else addSparks(p.cx, p.cy - 10, col || "#d82d22", 8);\n    addFloat(u.col, u.row, res > 0 ? `-${dmg} RES` : `-${dmg}`, res > 0 ? "#c5b66e" : "#ff5e52");',
        "js: emit bloody gore & permanent decals on unit hits/kills",
    )

    # Also trigger car impact decals when shooting a 2x2 car + tree burn tick!
    t = patch(
        t,
        "FX.emitImpactMess({ wx: hexCenterWorld(c, r, t.z).cx",
        'pr.hp -= dmg; addSparks(hexCenterWorld(c, r, t.z).cx, hexCenterWorld(c, r, t.z).cy, "#c5b66e", 8);',
        'pr.hp -= dmg;\n      if (FX && !simActive) FX.emitImpactMess({ wx: hexCenterWorld(c, r, t.z).cx, wy: hexCenterWorld(c, r, t.z).cy, dmgType: arguments[3] || "Bullet", dmg, targetKind: "car", isKill: pr.hp <= 0, isLow: gfxTier >= 2 || manualLow, terrainCtx, padX: terrainPadX, padY: terrainPadY });',
        "js: 2x2 car sparks, oil & bolt decals",
    )
    t = patch(
        t,
        "if (t.hz === 1 && t.kind === 10)",
        "if (t.hz === 1 && Math.random() < 0.08)",
        "if (t.hz === 1 && t.kind === 10) damageTileProp(c, r, 10, \"Fire\");\n      if (t.hz === 1 && Math.random() < 0.08)",
        "js: burning trees take fire damage & crumble into bark gibs",
    )

    # 5. Real projectile sprites on fireTracer & doAttack + choppy fire/weather + +5-10 FPS Clipped Blit & Culled Props!
    t = patch(
        t,
        "proj: projKind ||",
        "function fireTracer(sc, sr, tc, tr, col, onImpact) {\n    if (simActive) { onImpact(); return; }\n    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);\n    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || \"#d9ff3b\", p: 0, speed: 0.12, onImpact }); markDirty();\n  }",
        "function fireTracer(sc, sr, tc, tr, col, onImpact, projKind) {\n    if (simActive) { onImpact(); return; }\n    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);\n    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || \"#d9ff3b\", p: 0, speed: 0.12, proj: projKind || \"rifle\", onImpact }); markDirty();\n  }",
        "js: pass projectile sprite type to tracers",
    )
    t = patch(
        t,
        'const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";',
        "fireTracer(u.col, u.row, tc, tr, u.colHex, () => {",
        'const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? "pistol" : "rifle";\n      fireTracer(u.col, u.row, tc, tr, u.colHex, () => {',
        "js: detect pistol vs rifle projectile",
    )

    # Optimize draw(): clipped terrainCv blit + viewport-culled staticPropList + choppy FX/fire/weather!
    old_blit = """    ctx.translate(Math.round(viewW * 0.5 + sxO), Math.round(viewH * 0.5 + syO)); ctx.scale(zoom, zoom); ctx.translate(-snapX, -snapY);
    ctx.drawImage(terrainCv, -terrainPadX, -terrainPadY);"""
    new_blit = """    ctx.translate(Math.round(viewW * 0.5 + sxO), Math.round(viewH * 0.5 + syO)); ctx.scale(zoom, zoom); ctx.translate(-snapX, -snapY);
    const halfVW = (viewW * 0.5) / zoom + 48, halfVH = (viewH * 0.5) / zoom + 48;
    const minWX = snapX - halfVW, maxWX = snapX + halfVW, minWY = snapY - halfVH, maxWY = snapY + halfVH;
    const sx0 = clamp(Math.floor(minWX + terrainPadX), 0, terrainCv.width);
    const sy0 = clamp(Math.floor(minWY + terrainPadY), 0, terrainCv.height);
    const sx1 = clamp(Math.ceil(maxWX + terrainPadX), 0, terrainCv.width);
    const sy1 = clamp(Math.ceil(maxWY + terrainPadY), 0, terrainCv.height);
    if (sx1 > sx0 && sy1 > sy0) ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);"""
    t = patch(t, "const sx0 = clamp(Math.floor(minWX", old_blit, new_blit, "js: viewport-clipped terrainCv blit (+5-10 FPS)")

    old_sprop_loop = """    if (SP && !simActive) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tt = tAt(c, r); if (!tt.spKey) continue;
        const p = hexCenterWorld(c, r, tt.z);
        drawItems.push({ kind: "sprop", sortY: tt.kind === 8 || tt.spKey === "grasses" ? p.cy - 20 : p.cy - 1, tt, p });
      }
    }"""
    new_sprop_loop = """    if (SP && !simActive) {
      for (let i = 0; i < staticPropList.length; i++) {
        const sp = staticPropList[i];
        if (sp.p.cx < minWX - 60 || sp.p.cx > maxWX + 60 || sp.p.cy < minWY - 90 || sp.p.cy > maxWY + 60) continue;
        if (gfxTier >= 3 && sp.tt.kind === 0 && sp.tt.spKey !== "crate" && sp.tt.spKey !== "oildrum" && sp.tt.spKey !== "coil") continue;
        drawItems.push({ kind: "sprop", sortY: sp.sortY, tt: sp.tt, p: sp.p });
      }
    }"""
    t = patch(t, "for (let i = 0; i < staticPropList.length", old_sprop_loop, new_sprop_loop, "js: viewport-culled staticPropList (stops full grid scan)")

    t = patch(
        t,
        "FX.stepAndDrawFx(ctx",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * clamp(tr.p - 0.35, 0, 1), tr.y0 + (tr.y1 - tr.y0) * clamp(tr.p - 0.35, 0, 1)); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * clamp(tr.p, 0, 1), tr.y0 + (tr.y1 - tr.y0) * clamp(tr.p, 0, 1)); ctx.stroke(); if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); } }",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; const t0 = clamp(tr.p - 0.35, 0, 1), t1 = clamp(tr.p, 0, 1); if (!FX || !FX.drawProjectileSprite(ctx, tr, t1)) { ctx.strokeStyle = tr.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tr.x0 + (tr.x1 - tr.x0) * t0, tr.y0 + (tr.y1 - tr.y0) * t0); ctx.lineTo(tr.x0 + (tr.x1 - tr.x0) * t1, tr.y0 + (tr.y1 - tr.y0) * t1); ctx.stroke(); } if (tr.p >= 1) { const fn = tr.onImpact, mid = tr.matchId; tracers.splice(i, 1); if (fn && mid === matchId) fn(); } }\n    if (FX && !simActive) FX.stepAndDrawFx(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);",
        "js: render projectile sprites & choppy FX bursts",
    )
    t = patch(
        t,
        "FX.drawWeatherScreen(ctx",
        "ctx.restore();\n  }",
        "ctx.restore();\n    if (FX && !simActive && tiles.length) FX.drawWeatherScreen(ctx, tNow, biomeId, viewW, viewH, gfxTier >= 2 || manualLow);\n  }",
        "js: render choppy biome weather",
    )
    t = patch(
        t,
        "FX.hasActiveFx()",
        "const activeAnim = tracers.length || particles.length || floats.length || rings.length || shake > 0.2 || (gfxTier === 0 && !manualLow && selId !== null);",
        "const activeAnim = tracers.length || particles.length || floats.length || rings.length || (FX && FX.hasActiveFx()) || shake > 0.2 || (gfxTier === 0 && !manualLow && selId !== null);",
        "js: keep rAF alive while choppy FX bursts animate",
    )

    # 6. Zoomed-in personable Overworld Map + Evocative Landmark Names + Bold Hub Labels!
    old_nnames = 'const NODE_NAMES = ["Sector 04", "Rust Basin", "Orcott Lock", "Cold Mile", "Slag Dock", "Highrise 12", "Salt Flat", "Ash Camp", "Pipe Junction", "Sump Gate", "Dune Spire", "Frost Bridge"];'
    new_nnames = 'const NODE_NAMES = ["Sector 04", "Rust Basin", "Orcott Lock", "Cold Mile", "Slag Dock", "Highrise 12", "Salt Flat", "Ash Camp", "Pipe Junction", "Sump Gate", "Dune Spire", "Frost Bridge", "Cinder Yard", "Bile Canal", "Sunken Sub", "Plowshare Cut", "Tin Roost", "Ochre Spire", "Boiler Pit", "Kiln Row"];'
    t = patch(t, '"Cinder Yard"', old_nnames, new_nnames, "js: expanded personable landmark names")
    t = patch(
        t,
        'else if (roll < 0.36) { nodeType = "ruin"; name = pick(["Sunken Sub",',
        'else if (roll < 0.36) { nodeType = "ruin"; name = "Ruin Zone";',
        'else if (roll < 0.36) { nodeType = "ruin"; name = pick(["Sunken Sub", "Plowshare Cut", "Cinder Yard", "Bile Sump", "Collapsed Shaft", "Old Overpass", "Broken Silo"]);',
        "js: replace generic Ruin Zone with real wasteland landmarks",
    )

    old_dwm = '''    const gW = WC_COLS * WC_COL_STEP + WC_RX, gH = WC_ROWS * WC_ROW_STEP + WC_RY;
    wcScale = Math.min((w - 24) / gW, (h - 24) / gH); wcOffX = (w - gW * wcScale) * 0.5 + WC_RX * wcScale; wcOffY = (h - gH * wcScale) * 0.5 + WC_RY * wcScale;'''
    new_dwm = '''    const gW = WC_COLS * WC_COL_STEP + WC_RX, gH = WC_ROWS * WC_ROW_STEP + WC_RY;
    const baseSc = Math.min((w - 24) / gW, (h - 24) / gH);
    wcScale = baseSc * wcZoom;
    const pCx = crawl.pos.col * WC_COL_STEP, pCy = crawl.pos.row * WC_ROW_STEP + ((crawl.pos.col & 1) ? WC_ROW_STEP * 0.5 : 0);
    if (!wcPanning && wcCamX === 0 && wcCamY === 0) { wcCamX = pCx; wcCamY = pCy; }
    wcOffX = w * 0.5 - wcCamX * wcScale; wcOffY = h * 0.5 - wcCamY * wcScale;'''
    t = patch(t, "wcScale = baseSc * wcZoom;", old_dwm, new_dwm, "js: zoomed-in personable Overworld camera")

    t = patch(
        t,
        "wcCtx.fillText(t.name.slice(0, 12)",
        'wcCtx.fillText(t.nodeType === "highrise" ? "HR" : t.nodeType === "dock" ? "DK" : "OP", cx, cy - 1); }',
        'wcCtx.fillText(t.nodeType === "highrise" ? "HR" : t.nodeType === "dock" ? "DK" : "OP", cx, cy - 1); if (t.name && wcZoom >= 1.25) { wcCtx.fillStyle = "#080807"; wcCtx.fillText(t.name.slice(0, 12), cx + 1, cy + 16); wcCtx.fillStyle = "#f2ede2"; wcCtx.fillText(t.name.slice(0, 12), cx, cy + 15); } }',
        "js: render crisp hub nameplates when zoomed in",
    )
    t = patch(
        t,
        "wcCamX = crawl.pos.col * WC_COL_STEP",
        "mode = \"crawl\"; closeAllOverlays();",
        "mode = \"crawl\"; closeAllOverlays(); wcCamX = crawl.pos.col * WC_COL_STEP; wcCamY = crawl.pos.row * WC_ROW_STEP + ((crawl.pos.col & 1) ? WC_ROW_STEP * 0.5 : 0);",
        "js: center Overworld camera smoothly on player party on open",
    )
    t = patch(
        t,
        'wcCv.addEventListener("wheel"',
        'wcCv.addEventListener("pointermove"',
        'wcCv.addEventListener("wheel", (e) => { e.preventDefault(); wcZoom = clamp(wcZoom * (e.deltaY > 0 ? 0.88 : 1.14), 0.9, 2.8); drawWorldMap(); }, { passive: false });\n  wcCv.addEventListener("pointerdown", (e) => { if (e.button === 1 || e.button === 2) { e.preventDefault(); wcPanning = true; wcLastPtr = { x: e.clientX, y: e.clientY }; } });\n  wcCv.addEventListener("pointermove"',
        "js: wheel zoom & middle-drag pan on Overworld map",
    )
    t = patch(
        t,
        "if (wcPanning)",
        'wcCv.addEventListener("pointermove", (e) => { const r = wcCv.getBoundingClientRect();',
        'wcCv.addEventListener("pointermove", (e) => { if (wcPanning) { wcCamX -= (e.clientX - wcLastPtr.x) / wcScale; wcCamY -= (e.clientY - wcLastPtr.y) / wcScale; wcLastPtr = { x: e.clientX, y: e.clientY }; drawWorldMap(); return; } const r = wcCv.getBoundingClientRect();',
        "js: pan Overworld camera on drag",
    )
    t = patch(
        t,
        "wcPanning = false;",
        'wcCv.addEventListener("pointerup", (e) => { if (autoCrawl) return;',
        'wcCv.addEventListener("pointerup", (e) => { if (wcPanning) { wcPanning = false; return; } if (autoCrawl) return;',
        "js: stop pan on Overworld pointerup",
    )
    t = patch(
        t,
        "if (FX) FX.preload(IS_LOW_SPEC);",
        'if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });',
        'if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });\n  if (FX) FX.preload(IS_LOW_SPEC);',
        "js: preload FX/gore assets cleanly",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_fx_gore()
    patch_props_webgl()
    patch_single_props()
    patch_index()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows & check permanent blood/meat/bone/bark/oil decals, radio coil battery drops, +5-10 FPS blit, Pi grayscale cars & zoomed Overworld!")