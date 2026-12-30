#!/usr/bin/env python3
"""tools/patch_tactics_balance_v4.py — Data-driven v4 balance patch from 10-Campaign & 20-Battle sim reports."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
AI = DIR / "js" / "ai_weights.js"
ST = DIR / "js" / "settlements.js"
WB = DIR / "js" / "warbands.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v4.bak")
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


def patch_ai() -> None:
    bak(AI)
    t = AI.read_text(encoding="utf-8")
    t = patch(
        t,
        'const restThresh = g.id === "violent" ? 0.65',
        'const restThresh = g.id === "violent" ? 0.58 : g.id === "survive" ? 0.82 : 0.78;',
        'const restThresh = g.id === "violent" ? 0.65 : g.id === "survive" ? 0.72 : 0.68;',
        "ai: tune rest thresholds",
    )
    t = patch(
        t,
        "(crawl.food >= 5 || hpPct < 0.50)",
        "if (crawl.food >= 2 && hpPct < restThresh) {",
        "if (crawl.food >= 2 && hpPct < restThresh && (crawl.food >= 5 || hpPct < 0.50)) {",
        "ai: stop burning last rations to heal minor hike fatigue",
    )
    t = patch(
        t,
        "(92 * w.invest)",
        "score: (58 * w.invest) + (g.id === \"lustful\" && impId === \"brothel\" ? 55 : 0)",
        "score: (92 * w.invest) + (g.id === \"lustful\" && impId === \"brothel\" ? 55 : 0)",
        "ai: boost investment priority",
    )
    t = patch(
        t,
        "crawl.day >= 2 || (g.id === \"violent\" && Math.random() < 0.55)",
        'if (!crawl.joinedFaction && ((g.id === "greedy" && st.improvement) || (g.id === "violent" && Math.random() < 0.35))) {',
        'if (!crawl.joinedFaction && (st.improvement || crawl.day >= 2 || (g.id === "violent" && Math.random() < 0.55))) {',
        "ai: allow squads to join factions & spark rival wars",
    )
    t = patch(
        t,
        "const brokeBoost =",
        'opts.push({ type: "enter_skirmish", key: k, score: ((safe ? 30 : curTile.nodeType === "ruin" ? 62 : 42) * w.kills) + (hpPct < 0.42 ? -75 : hpPct < 0.60 ? -22 : 0) + (g.id === "survive" && hpPct >= 0.68 ? 28 : 0) + (criticalFood ? 36 : 0) + jitter(12) - pen(k), reason: safe ? "Contract skirmish" : `Sweeping ${curTile.name || "sector"}` });',
        'const brokeBoost = crawl.creds < 55 ? 55 : 0;\n      const violentCool = (g.id === "violent" && hpPct < 0.68) ? -45 : 0;\n      opts.push({ type: "enter_skirmish", key: k, score: ((safe ? 42 : curTile.nodeType === "ruin" ? 62 : 42) * w.kills) + brokeBoost + violentCool + (hpPct < 0.42 ? -75 : hpPct < 0.60 ? -22 : 0) + (g.id === "survive" && hpPct >= 0.68 ? 28 : 0) + (criticalFood ? 36 : 0) + jitter(12) - pen(k), reason: safe ? "Contract skirmish" : `Sweeping ${curTile.name || "sector"}` });',
        "ai: broke squads take fights & violent cools off below 68% HP",
    )
    AI.write_text(t, encoding="utf-8")


def patch_settlements() -> None:
    bak(ST)
    t = ST.read_text(encoding="utf-8")
    t = patch(t, "highrise\" ? 70 : 48", 'militia: t.nodeType === "highrise" ? 28 : 18,', 'militia: t.nodeType === "highrise" ? 70 : 48,', "settlements: stronger starting militia")
    t = patch(t, "s.militia = t.nodeType === \"highrise\" ? 70 : 48", 'if (typeof s.militia !== "number") s.militia = t.nodeType === "highrise" ? 28 : 18;', 'if (typeof s.militia !== "number") s.militia = t.nodeType === "highrise" ? 70 : 48;', "settlements: stronger fallback militia")
    t = patch(t, "Math.min(12, Math.max(4,", "const loss = Math.max(4, Math.round((atkRoll - defRoll) * 0.6));", "const loss = Math.min(12, Math.max(4, Math.round((atkRoll - defRoll) * 0.45)));", "settlements: cap siege militia loss to 12/day")
    t = patch(t, "highrise\" ? 48 : 34", 'st.militia = st.nodeType === "highrise" ? 20 : 14;', 'st.militia = st.nodeType === "highrise" ? 48 : 34;', "settlements: post-capture garrison strength")
    ST.write_text(t, encoding="utf-8")


def patch_warbands() -> None:
    bak(WB)
    t = WB.read_text(encoding="utf-8")
    t = patch(
        t,
        "const sentPool =",
        "const leaderProf = buildMemberFn(facObj.id, pick(pool), avgLv + 1, Math.min(240, avgBudget + 35), usedN);",
        "const sentPool = pool.filter((s) => !N.resolveSpriteMeta(s).isFeral);\n    const leaderProf = buildMemberFn(facObj.id, pick(sentPool.length ? sentPool : pool), avgLv + 1, Math.min(240, avgBudget + 35), usedN);",
        "warbands: keep leaders sentient (no Tunnel Rat warlords)",
    )
    WB.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Starting crawl economy (live + 10-campaign sim): 140 V, 16 Fuel, 16 Food
    t = patch(t, "fuel: 16, food: 16, creds: 140", "fuel: 12, food: 12, creds: 65", "fuel: 16, food: 16, creds: 140", "js: starting economy 140V/16F/16Fd", count=0)
    t = patch(t, "peakCreds = 140", "peakCreds = 65", "peakCreds = 140", "js: sim peakCreds init 140")

    # 2. Feral Beast buffs: +10 HP, +2 AC evasion, free bonus Bark roar, Dash lunge bite!
    t = patch(t, "hp: 36 + (lv - 1) * 7", "hp: 26 + (lv - 1) * 6, maxHp: 26 + (lv - 1) * 6,", "hp: 36 + (lv - 1) * 7, maxHp: 36 + (lv - 1) * 7,", "js: feral +10 base HP & stronger scaling")
    t = patch(t, "ac: prof.isFeral ? 13 : 11", "downed: 0, looted: false, ac: 11, skill: prof.skill || 4,", "downed: 0, looted: false, ac: prof.isFeral ? 13 : 11, skill: prof.skill || 4,", "js: feral +2 AC evasion")
    t = patch(
        t,
        "function doBark(u, broadcast) {\n    if (!u.isFeral || u.barkUsed) return;\n    u.barkUsed = true;",
        "function doBark(u, broadcast) {\n    if (!u.isFeral || u.barkUsed || !u.canMoveOrNade) return;\n    u.canMoveOrNade = false; u.barkUsed = true;",
        "function doBark(u, broadcast) {\n    if (!u.isFeral || u.barkUsed) return;\n    u.barkUsed = true;",
        "js: make Bark/Shriek a FREE bonus roar (no MOV cost)",
    )
    t = patch(
        t,
        "bNad.disabled = !human || u_bark_free",
        'bNad.disabled = !human || !sel.canMoveOrNade || sel.barkUsed;',
        'bNad.disabled = !human || sel.barkUsed; // FREE bonus roar',
        "js: Bark button stays clickable even after moving",
    )
    t = patch(
        t,
        'if (am === "nade" && sel && sel.isFeral && !sel.barkUsed)',
        'if (am === "nade" && sel && sel.isFeral && sel.canMoveOrNade && !sel.barkUsed)',
        'if (am === "nade" && sel && sel.isFeral && !sel.barkUsed)',
        "js: setActionMode allows free Bark",
    )
    t = patch(
        t,
        "/* free lunge bite */",
        "if (u.isFeral && getReach(u, dr).dist[tr * cols + tc] <= dr && !tgt && !tAt(tc, tr).wall) doMove(u, tc, tr, broadcast, true);",
        """if (u.isFeral && getReach(u, dr).dist[tr * cols + tc] <= dr && !tgt && !tAt(tc, tr).wall) {
        doMove(u, tc, tr, broadcast, true);
        /* free lunge bite */
        const adjFoe = units.find((f) => f.side !== u.side && f.hp > 0 && hexDist(u.col, u.row, f.col, f.row) <= 1);
        if (adjFoe) {
          const ld = Math.max(6, Math.round(u.naturalAtk.damage * 0.85));
          simRecWeapon(u.naturalAtk.display_name, "shots", 1); simRecWeapon(u.naturalAtk.display_name, "hits", 1); simRecWeapon(u.naturalAtk.display_name, "dmg", ld);
          damageUnit(adjFoe, ld, u.name, u.naturalAtk.display_name, u.colHex, u);
        }
      }""",
        "js: feral Dash ends with lunge bite when adjacent",
    )
    t = patch(
        t,
        "if (!u.barkUsed && dTgt <= 7 && (impulsive || smart || Math.random() < 0.55)) doBark(u, false);\n      if (u.canMoveOrNade",
        "if (!u.barkUsed && dTgt <= 7 && (impulsive || smart || Math.random() < 0.55)) doBark(u, false);\n      else if (u.canMoveOrNade && reach.list.length) {",
        "if (!u.barkUsed && dTgt <= 7 && (impulsive || smart || Math.random() < 0.55)) doBark(u, false);\n      if (u.canMoveOrNade && reach.list.length) {",
        "js: feral AI Barks AND runs forward on same turn",
    )

    # 3. More 2x2 cars (2/3/5), AI revives downed allies, & smart AI shoots barrels/cars next to foes!
    t = patch(t, "sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5", "sizeIdx === 0 ? 1 : sizeIdx === 1 ? 2 : 4", "sizeIdx === 0 ? 2 : sizeIdx === 1 ? 3 : 5", "js: spawn 2/3/5 wrecked cars")
    t = patch(
        t,
        "const downedAlly = units.find((a) => a.side === u.side && a.downed > 0 && !a.looted);",
        "const reach = getReach(u), dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);",
        """const reach = getReach(u), dTgt = hexDist(u.col, u.row, tgt.col, tgt.row);
    const downedAlly = units.find((a) => a.side === u.side && a.downed > 0 && !a.looted);
    if ((smart || u.personality === "mercy") && downedAlly && u.canMoveOrNade && u.canItem && u.items.some((x, i) => x && u.itemUses[i] > 0)) {
      const rSpot = hexNeighbors(downedAlly.col, downedAlly.row).find((n) => reach.dist[n.row * cols + n.col] <= u.moveRange);
      if (rSpot) { doMove(u, rSpot.col, rSpot.row, false); doItemOrRevive(u, downedAlly.col, downedAlly.row, false); }
    }""",
        "js: restore AI ally-revive check",
    )
    t = patch(
        t,
        "const boom = hexNeighbors(tgt.col, tgt.row).find",
        'if (u.canAttack) {\n      const shot = foes.find(',
        '''if (smart && u.canAttack) {
      const boom = hexNeighbors(tgt.col, tgt.row).find((h) => { const ht = tAt(h.col, h.row); return (ht.kind === 3 || ht.kind === 9) && hexDist(u.col, u.row, h.col, h.row) <= calcEffMaxRange(u, ht.z) && hasLoS(u.col, u.row, h.col, h.row); });
      if (boom) { doAttack(u, boom.col, boom.row, false); return; }
    }
    if (u.canAttack) {
      const shot = foes.find(''',
        "js: smart AI targets barrels & 2x2 cars beside foes",
    )

    # 4. Fix Live 10x Section 2 faction kills/downs/losses tally
    t = patch(
        t,
        "const _ft = stats.factions[u.facName]; if (_ft)",
        'for (const u of units) { const k = stats.kinds[u.isFeral ? "feral" : "sentient"]; k.units++;',
        'for (const u of units) { const _ft = stats.factions[u.facName]; if (_ft) { _ft.kills += u.kills || 0; _ft.downs += u._simDowns || 0; if (u.hp <= 0) _ft.deaths++; } const k = stats.kinds[u.isFeral ? "feral" : "sentient"]; k.units++;',
        "js: fix Live 10x Section 2 faction kills/downs/losses",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_ai()
    patch_settlements()
    patch_warbands()
    patch_js()
    print("\nDONE! Ctrl+Shift+R and run both 10-Campaign World Sim and 10-Battle Sim to compare!")