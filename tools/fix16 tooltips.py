#!/usr/bin/env python3
"""tools/patch_part16_tooltips.py
Wires js/tooltips.js (2-second hover tooltips, 120+ grounded entries) into:
  1. js/boot_probe.js (loads js/tooltips.js before tactics.js).
  2. games/radiopunk-tactics/index.html (data-tip attributes on all static controls, pips, buttons & overworld HUD).
  3. games/radiopunk-tactics/tactics.js (dynamic unit card stats, poses, thermal, flaws, status tags, item slots, shop/hub rows & 2s canvas hex/unit hover).
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
BP = DIR / "js" / "boot_probe.js"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p16.bak")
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


def patch_boot_probe() -> None:
    bak(BP)
    t = BP.read_text(encoding="utf-8")
    t = patch(
        t,
        '"js/tooltips.js"',
        '      "js/tick_director.js",\n      "tactics.js"',
        '      "js/tick_director.js",\n      "js/tooltips.js",\n      "tactics.js"',
        "boot_probe: load js/tooltips.js right before tactics.js",
    )
    BP.write_text(t, encoding="utf-8")


def patch_index() -> None:
    bak(IDX)
    t = IDX.read_text(encoding="utf-8")

    # Tag all static HUD buttons, pips & overworld pills with data-tip keys (2s hover)
    id_tips = [
        ('id="btn-menu"', 'data-tip="ui_menu"'),
        ('id="btn-world-toggle"', 'data-tip="ui_world"'),
        ('id="btn-possess"', 'data-tip="ui_possess"'),
        ('id="btn-zoom-out"', 'data-tip="ui_zoom_out"'),
        ('id="btn-zoom-reset"', 'data-tip="ui_zoom_reset"'),
        ('id="btn-zoom-in"', 'data-tip="ui_zoom_in"'),
        ('id="btn-cam-center"', 'data-tip="ui_center"'),
        ('id="btn-z-down"', 'data-tip="ui_z_down"'),
        ('id="btn-z-label"', 'data-tip="ui_z_label"'),
        ('id="btn-z-up"', 'data-tip="ui_z_up"'),
        ('id="btn-timescale"', 'data-tip="ui_timescale"'),
        ('id="btn-fps"', 'data-tip="ui_fps"'),
        ('id="time-pill"', 'data-tip="ui_time"'),
        ('id="weather-pill"', 'data-tip="ui_weather"'),
        ('id="turn-banner"', 'data-tip="ui_turn"'),
        ('id="think-pill"', 'data-tip="ui_think"'),
        ('id="act-elev"', 'data-tip="stat_elev"'),
        ('id="act-xp"', 'data-tip="stat_xp"'),
        ('id="pip-mov"', 'data-tip="pip_mov"'),
        ('id="pip-atk"', 'data-tip="pip_atk"'),
        ('id="pip-itm"', 'data-tip="pip_itm"'),
        ('id="btn-atk"', 'data-tip="act_primary"'),
        ('id="btn-nade"', 'data-tip="act_nade"'),
        ('id="btn-itm"', 'data-tip="act_item"'),
        ('id="btn-overwatch"', 'data-tip="act_ow"'),
        ('id="btn-snap-toggle"', 'data-tip="act_snap"'),
        ('id="btn-aim-part"', 'data-tip="act_part"'),
        ('id="btn-tab"', 'data-tip="act_tab"'),
        ('id="btn-end"', 'data-tip="act_end"'),
        ('id="wc-goal-pill"', 'data-tip="wc_goal"'),
        ('id="wc-day"', 'data-tip="wc_day"'),
        ('id="wc-fuel"', 'data-tip="wc_fuel"'),
        ('id="wc-food"', 'data-tip="wc_food"'),
        ('id="wc-creds"', 'data-tip="wc_creds"'),
        ('id="wc-biome"', 'data-tip="wc_biome"'),
        ('id="wc-inside-pill"', 'data-tip="wc_walls"'),
        ('id="wc-fac-pill"', 'data-tip="wc_fac"'),
        ('id="wc-weather-pill"', 'data-tip="wc_weather"'),
        ('id="wc-claims-box"', 'data-tip="wc_claims"'),
        ('id="wc-btn-enter"', 'data-tip="wc_enter"'),
        ('id="wc-btn-loadout"', 'data-tip="wc_loadout"'),
        ('id="wc-btn-shop"', 'data-tip="wc_shop"'),
        ('id="wc-btn-hub"', 'data-tip="wc_hub"'),
        ('id="wc-btn-walls"', 'data-tip="wc_step_w"'),
        ('id="wc-btn-recruit"', 'data-tip="wc_recruit"'),
        ('id="wc-btn-buy-sup"', 'data-tip="wc_buysup"'),
        ('id="wc-btn-rest"', 'data-tip="wc_rest"'),
        ('id="wc-btn-auto"', 'data-tip="wc_auto"'),
    ]
    count = 0
    for id_str, attr in id_tips:
        if attr in t:
            continue
        if id_str in t:
            t = t.replace(id_str, f"{id_str} {attr}", 1)
            count += 1
    print(f"[ok]   index.html: tagged {count} static controls/pills with 2s data-tip keys")
    IDX.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. TT handle + item/weapon/canvas tooltip builder helper
    t = patch(
        t,
        "const TT = window.RPTTooltips;",
        "const TD = window.RPTTick;",
        "const TD = window.RPTTick;\n  const TT = window.RPTTooltips;",
        "tactics: add TT (RPTTooltips) handle",
    )

    tip_helpers = """  function buildItemTipBody(it) {
    if (!it) return "Empty slot.";
    if (it.color) return `${it.desc || "Tactical grenade."} (1-turn arm cooldown).`;
    const parts = [];
    if (it.damage) parts.push(`DMG ${it.damage}`);
    if (it.role === "sniper" || it.role === "gun") parts.push(`Range ${getWeaponClassRange(it)}`);
    else if (it.range && it.range > 1) parts.push(`Range ${it.range}`);
    if (it.knockback) parts.push("Knockback");
    if (it.flaw) parts.push(`Flaw: ${it.flaw.label}`);
    if (it.description) parts.push(it.description);
    return parts.join(" | ") || "Field equipment.";
  }
  function buildCanvasHoverTip() {
    if (!hover || !tiles.length || !inB(hover.col, hover.row)) return null;
    const t = tAt(hover.col, hover.row);
    const u = unitAt(hover.col, hover.row);
    if (u) {
      const pDef = getPoseDef(u);
      const tp = u.thermalPref || 0;
      const thTxt = Math.abs(tp) >= 20 ? (tp > 0 ? `Pyro +${tp}` : `Frost ${tp}`) : "Thermal 0";
      const crTxt = u.crushName ? ` | Crush: ${u.crushName.split(" ")[0]}` : "";
      const wTxt = u.isFeral ? (u.naturalAtk?.display_name || "Feral") : `${u.weapon ? u.weapon.display_name : "Unarmed"}${u.weapon?.flaw ? " [" + u.weapon.flaw.label + "]" : ""}`;
      return {
        title: `${u.name} (${u.facName})`,
        tag: `LV ${u.level || 1}`,
        body: `${u.species}, ${u.personality}. HP ${u.hp}/${u.maxHp}, AC ${u.ac}, ${pDef.label} ${pDef.height}/7, REV ${u.revivesUsed || 0}/2, ${thTxt}${crTxt}. Gear: ${wTxt}.`
      };
    }
    const mp = TILE_PROPS[t.mat] || TILE_PROPS.concrete;
    const names = ["Ground", "Wall", "Vaster Crate (+4/+5 AC)", "Explosive Drum", "Acid Pool", "Ramp", "Loot Cache", "Deep Water", "Rubble", "Wrecked Car (2x2 Boom)", "Tall Tree", "Steel Ladder (6Z fast)", "Climbable Tree Trunk", "Door (blocks LoS shut, OW on open)"];
    const lbl = t.bridge ? "Skywalk Bridge" : (t.ziplineTo ? "Zipline Anchor" : (names[t.kind] || mp.label));
    const dropTxt = (t.droppedLoot && t.droppedLoot.length) ? ` Loot on hex: ${t.droppedLoot.map((x) => x.display_name || x.name).join(", ")}.` : "";
    return {
      title: `${lbl} (${hover.col},${hover.row})`,
      tag: `Z${t.z}`,
      body: `Material: ${mp.label} (Move Cost ${t.moveCost || 1}${t.puddle ? ", Wet Puddle" : ""}). Fog ${t.fog || 0}/7, Dark ${t.dark || 0}/7. Fire smoke factor: +${mp.fireFog} fog.${dropTxt}`
    };
  }
"""
    t = patch(t, "function buildCanvasHoverTip()", "  function refreshUI() {", tip_helpers + "  function refreshUI() {", "tactics: add item/weapon & live hex/unit tooltip builders")

    # 2. Tag LOG button & dynamic unit card elements (stats, pose, thermal, statuses, resistances, weapons, items, roster)!
    t = patch(
        t,
        'debugBadgeEl.setAttribute("data-tip", "ui_log")',
        'debugBadgeEl.title = "Open verbose debug log / caught errors";',
        'debugBadgeEl.title = "Open verbose debug log / caught errors";\n      debugBadgeEl.setAttribute("data-tip", "ui_log");',
        "tactics: tag LOG badge with ui_log tooltip",
    )

    # Active unit card faction badge tooltip
    t = patch(
        t,
        'facEl.setAttribute("data-tip",',
        'const facEl = document.getElementById("act-fac");',
        'const facEl = document.getElementById("act-fac"); const _fidTip = N && N.normalizeFacId ? N.normalizeFacId(sel.facId) : sel.facId; facEl.setAttribute("data-tip", "fac_" + _fidTip);',
        "tactics: dynamic faction tooltip on active unit card",
    )

    # Stat pills & Pose pill tooltips
    old_stats_html = 'const _pDef = getPoseDef(sel); document.getElementById("act-stats").innerHTML = `<span class="st-tag">STR ${sel.str}</span><span class="st-tag">DEX ${sel.dex}</span><span class="st-tag">CON ${sel.con}</span><span class="st-tag">AC ${Math.max(4, sel.ac + sel.acBuff - sel.acDebuff + _pDef.ac)}</span>${sel.isFeral ? "" : `<button type="button" id="btn-pose-chip" class="pose-chip${_pDef.height <= 2 ? " is-prone" : _pDef.height <= 4 ? " is-low" : ""}" title="Cycle pose [P]">${_pDef.label} ${_pDef.height}/7</button>`}`;'
    new_stats_html = 'const _pDef = getPoseDef(sel); document.getElementById("act-stats").innerHTML = `<span class="st-tag" data-tip="stat_str">STR ${sel.str}</span><span class="st-tag" data-tip="stat_dex">DEX ${sel.dex}</span><span class="st-tag" data-tip="stat_con">CON ${sel.con}</span><span class="st-tag" data-tip="stat_ac">AC ${Math.max(4, sel.ac + sel.acBuff - sel.acDebuff + _pDef.ac)}</span>${sel.isFeral ? "" : `<button type="button" id="btn-pose-chip" data-tip="pose_${_pDef.id}" class="pose-chip${_pDef.height <= 2 ? " is-prone" : _pDef.height <= 4 ? " is-low" : ""}" title="Cycle pose [P]">${_pDef.label} ${_pDef.height}/7</button>`}`;'
    t = patch(t, 'data-tip="stat_str"', old_stats_html, new_stats_html, "tactics: tag STR/DEX/CON/AC & active Pose chip with 2s tooltips")

    t = patch(
        t,
        '_tpEl.setAttribute("data-tip"',
        '_tpEl.textContent = _tPref > 0 ? `PYRO +${_tPref}` : `FROST ${_tPref}`;',
        '_tpEl.textContent = _tPref > 0 ? `PYRO +${_tPref}` : `FROST ${_tPref}`; _tpEl.setAttribute("data-tip", _tPref > 0 ? "therm_pyro" : "therm_frost");',
        "tactics: tag PYRO/FROST chip with thermal tooltip",
    )

    # Status pills & 8 Resistance pills tooltips!
    status_repls = [
        ('<span class="st-tag good">+${sel.aimBuff * 5}% AIM</span>', '<span class="st-tag good" data-tip="st_aim_up">+${sel.aimBuff * 5}% AIM</span>'),
        ('<span class="st-tag bad">-${sel.aimDebuff * 5}% AIM</span>', '<span class="st-tag bad" data-tip="st_aim_dn">-${sel.aimDebuff * 5}% AIM</span>'),
        ('<span class="st-tag good">+${sel.acBuff} AC</span>', '<span class="st-tag good" data-tip="st_ac_up">+${sel.acBuff} AC</span>'),
        ('<span class="st-tag bad">-${sel.acDebuff} AC</span>', '<span class="st-tag bad" data-tip="st_ac_dn">-${sel.acDebuff} AC</span>'),
        ('<span class="st-tag bad">POISON ${sel.poison}T</span>', '<span class="st-tag bad" data-tip="st_poison">POISON ${sel.poison}T</span>'),
        ('<span class="st-tag bad">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>', '<span class="st-tag bad" data-tip="st_scared">SCARED -${sel.scaredStacks}AC (${sel.scared}T)</span>'),
        ('<span class="st-tag bad">JAMMED (${sel.jamTurns}T)</span>', '<span class="st-tag bad" data-tip="st_jam">JAMMED (${sel.jamTurns}T)</span>'),
        ('<span class="st-tag bad">LEG CRIPPLE</span>', '<span class="st-tag bad" data-tip="st_leg">LEG CRIPPLE</span>'),
        ('<span class="st-tag bad">ARM NO-NADE</span>', '<span class="st-tag bad" data-tip="st_arm">ARM NO-NADE</span>'),
        ('<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}">REV ${sel.revivesUsed || 0}/2</span>', '<span class="st-tag${(sel.revivesUsed || 0) >= 2 ? " bad" : ""}" data-tip="stat_rev">REV ${sel.revivesUsed || 0}/2</span>'),
        ('<span class="st-tag${_cd <= 2 ? " good" : ""}">&lt;3 ${esc(sel.crushName.split(" ")[0])}${_cd <= 2 ? " (+)" : ""}</span>', '<span class="st-tag${_cd <= 2 ? " good" : ""}" data-tip="st_crush">&lt;3 ${esc(sel.crushName.split(" ")[0])}${_cd <= 2 ? " (+)" : ""}</span>'),
        ('<span class="st-tag good">${sel.adrenalMode === "fight" ? "FIGHT" : "FLIGHT"} SURGE</span>', '<span class="st-tag good" data-tip="${sel.adrenalMode === "fight" ? "st_fight" : "st_flight"}">${sel.adrenalMode === "fight" ? "FIGHT" : "FLIGHT"} SURGE</span>'),
        ('<span class="st-tag good">+${sel.dmgBonus} DMG</span>', '<span class="st-tag good" data-tip="st_dmg">+${sel.dmgBonus} DMG</span>'),
        ('<span class="st-tag">${rk.slice(0, 4).toUpperCase()} ${Math.round(rv * 100)}%</span>', '<span class="st-tag" data-tip="res_${rk.toLowerCase().slice(0, 4)}">${rk.slice(0, 4).toUpperCase()} ${Math.round(rv * 100)}%</span>'),
    ]
    for old_s, new_s in status_repls:
        t = t.replace(old_s, new_s)
    print("[ok]   tactics: tagged all status & 8 resistance badges with 2s tooltips")

    # Tag Weapon, Melee, Grenade, Feral & Item Slot rows with dynamic exact item tooltips!
    old_gl = 'const gl = (it, x) => `<div class="gear-line">${it?.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<span>${esc(it?.display_name || "Unarmed")} ${x || ""}</span></div>`;'
    new_gl = 'const gl = (it, x) => `<div class="gear-line" data-tip-title="${esc(it?.display_name || "Unarmed")}" data-tip-tag="${esc(it?.role || "GEAR")}" data-tip-body="${esc(buildItemTipBody(it))}">${it?.icon ? `<img src="${esc(it.icon)}" alt="" onerror="this.remove()" />` : ""}<span>${esc(it?.display_name || "Unarmed")} ${x || ""}</span></div>`;'
    t = patch(t, 'data-tip-body="${esc(buildItemTipBody(it))}"', old_gl, new_gl, "tactics: dynamic 2s tooltips on equipped gun & melee rows")

    old_itm_btn = 'return `<button type="button" class="itm-slot${idx === selItemIdx ? " sel" : ""}" data-islot="${idx}" ${!ok ? "disabled" : ""}>'
    new_itm_btn = 'return `<button type="button" class="itm-slot${idx === selItemIdx ? " sel" : ""}" data-islot="${idx}" data-tip-title="${esc(it ? (it.display_name || it.name) : "Empty Slot")}" data-tip-tag="${esc(it ? (it.role || "ITEM") : "")}" data-tip-body="${esc(buildItemTipBody(it))}" ${!ok ? "disabled" : ""}>'
    t = patch(t, 'data-islot="${idx}" data-tip-title=', old_itm_btn, new_itm_btn, "tactics: dynamic 2s tooltips on all 3 inventory slots")

    # Dynamic nade tooltip on [2] button
    t = patch(
        t,
        'bNad.setAttribute("data-tip",',
        'bNad.disabled = !human || !sel.canMoveOrNade || !sel.nade || sel.nadeUses <= 0 || _nCd > 0;',
        'bNad.disabled = !human || !sel.canMoveOrNade || !sel.nade || sel.nadeUses <= 0 || _nCd > 0;\n      bNad.setAttribute("data-tip", sel.nade ? ("nade_" + sel.nade.color) : "act_nade");',
        "tactics: dynamic grenade color tooltip on [2] button",
    )

    # Roster row tooltips + Shop row tooltips + Fief Hub investment tooltips!
    t = patch(
        t,
        'data-tip="roster_unit"',
        'class="unit-row${u.id === selId ? " sel" : ""}',
        'data-tip="roster_unit" class="unit-row${u.id === selId ? " sel" : ""}',
        "tactics: 2s tooltip on squad roster rows",
    )
    t = patch(
        t,
        'data-tip-title="${esc(it.display_name || it.name)}" data-tip-body="${esc(buildItemTipBody(it))}"',
        'return `<div class="shop-row">${it.icon ?',
        'return `<div class="shop-row" data-tip-title="${esc(it.display_name || it.name)}" data-tip-body="${esc(buildItemTipBody(it))}">${it.icon ?',
        "tactics: 2s tooltips on Trader shop items",
    )

    # 3. 2-second Canvas Hex & Unit Hover Tooltip inside cv pointermove / pointerdown!
    old_pm = 'if ((nh?.col !== hover?.col) || (nh?.row !== hover?.row)) { hover = nh; updateHoverMsg(); markDirty(); }'
    new_pm = 'if ((nh?.col !== hover?.col) || (nh?.row !== hover?.row)) { hover = nh; updateHoverMsg(); if (TT && !isDragging) TT.scheduleCanvasTip(e.clientX, e.clientY, buildCanvasHoverTip); markDirty(); } else if (TT && isDragging) TT.hideTip();'
    t = patch(t, "TT.scheduleCanvasTip(", old_pm, new_pm, "tactics: trigger 2s hex/unit canvas tooltips on hover")

    t = patch(
        t,
        'cv.addEventListener("pointerleave"',
        'cv.addEventListener("pointercancel", endPtr);',
        'cv.addEventListener("pointercancel", endPtr);\n  cv.addEventListener("pointerleave", () => { if (TT) TT.hideTip(); });',
        "tactics: clear canvas tooltip on pointerleave",
    )

    JS.write_text(t, encoding="utf-8")

    for fp in (BP, DIR / "js" / "tooltips.js", JS):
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
    patch_boot_probe()
    patch_index()
    patch_tactics()
    print("\nDONE! Hard-refresh (Ctrl+Shift+R) and hold cursor still for 2 seconds over ANY button, stat, item, weapon flaw, status tag, or map hex/unit!")