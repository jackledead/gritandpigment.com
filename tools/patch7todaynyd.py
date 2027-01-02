#!/usr/bin/env python3
"""tools/patch_part7_factions_timescale.py
Wires the 6 new cross-species ideological factions, Modredites sustained raiding,
and the 0.5x / 1x / 2x / 3x Time Scale control across Radiopunk Tactics.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
IDX = DIR / "index.html"
JS = DIR / "tactics.js"
TR = DIR / "js" / "territory.js"
ST = DIR / "js" / "settlements.js"
WB = DIR / "js" / "warbands.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p7.bak")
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
    t = patch(
        t,
        'id="btn-timescale"',
        '<button id="btn-fps" type="button"',
        '<button id="btn-timescale" type="button" title="Cycle game speed: 0.5x, 1x, 2x, 3x">1x</button>\n    <button id="btn-fps" type="button"',
        "index: add 0.5x/1x/2x/3x time scale button in top bar",
    )
    IDX.write_text(t, encoding="utf-8")


def patch_territory() -> None:
    if not TR.exists():
        return
    bak(TR)
    t = TR.read_text(encoding="utf-8")
    old_flags = """    flags: {
      firstman: encodeURI(HB + "Markers/Jacklecha Tileset 2149.png"), // blue flag
      scavs:    encodeURI(HB + "Markers/Jacklecha Tileset 2151.png"), // white/bright flag
      vaster:   encodeURI(HB + "Markers/Jacklecha Tileset 2153.png"), // red flag
      mutants:  encodeURI(HB + "Markers/Jacklecha Tileset 2148.png"), // green flag
      saurians: encodeURI(HB + "Markers/Jacklecha Tileset 2153.png"),
    },"""
    new_flags = """    flags: {
      firstman:   encodeURI(HB + "Markers/Jacklecha Tileset 2149.png"), // blue flag
      scavs:      encodeURI(HB + "Markers/Jacklecha Tileset 2151.png"), // white/bright flag
      lurkers:    encodeURI(HB + "Markers/Jacklecha Tileset 2148.png"), // green flag
      vaster:     encodeURI(HB + "Markers/Jacklecha Tileset 2153.png"), // red flag
      frozen:     encodeURI(HB + "Markers/Jacklecha Tileset 2149.png"), // cold blue flag
      modredites: encodeURI(HB + "Markers/Jacklecha Tileset 2096.png"), // skull marker
      mutants:    encodeURI(HB + "Markers/Jacklecha Tileset 2148.png"),
      saurians:   encodeURI(HB + "Markers/Jacklecha Tileset 2153.png"),
    },"""
    t = patch(t, "modredites:", old_flags, new_flags, "territory: add flags/skull marker for all 6 factions")
    TR.write_text(t, encoding="utf-8")


def patch_settlements() -> None:
    if not ST.exists():
        return
    bak(ST)
    t = ST.read_text(encoding="utf-8")
    t = patch(
        t,
        'st.ownerFacId === "modredites"',
        'const facBias = (st.ownerFacId === "vaster" || st.ownerFacId === "mutants") ? 1 : 0;',
        'const facBias = (st.ownerFacId === "modredites" || st.ownerFacId === "vaster" || st.ownerFacId === "lurkers") ? 1 : 0;',
        "settlements: diplomatic aggro bias for Modredites, Vaster & Lurkers",
    )
    t = patch(
        t,
        'st.ownerFacId === "modredites" ? 0.65 : 0.35',
        'else if (act === "raid" && spawnWarbandFn && (crawl.warbands || []).filter((w) => !w.defeated).length < 5 && Math.random() < 0.35)',
        'else if (act === "raid" && spawnWarbandFn && (crawl.warbands || []).filter((w) => !w.defeated).length < 6 && Math.random() < (st.ownerFacId === "modredites" ? 0.65 : 0.35))',
        "settlements: Modredites muster warbands aggressively",
    )
    ST.write_text(t, encoding="utf-8")


def patch_warbands() -> None:
    if not WB.exists():
        return
    bak(WB)
    t = WB.read_text(encoding="utf-8")
    t = patch(
        t,
        "N.pickFactionSprite(rosterObj, facObj.id, { isLeader: true })",
        "const leaderSpriteObj = pick(sentPool.length ? sentPool : pool);",
        "const leaderSpriteObj = N.pickFactionSprite ? N.pickFactionSprite(rosterObj, facObj.id, { isLeader: true, noFeral: true }) : pick(sentPool.length ? sentPool : pool);",
        "warbands: use weighted faction leader (Firstman leads Firstman Remnants)",
    )
    t = patch(
        t,
        "N.pickFactionSprite(rosterObj, facObj.id, { usedSet:",
        "buildMemberFn(facObj.id, pick(pool), isLeaderWave ? Math.min(12, avgLv + 1) : avgLv, avgBudget, usedN)",
        "buildMemberFn(facObj.id, N.pickFactionSprite ? N.pickFactionSprite(rosterObj, facObj.id, {}) : pick(pool), isLeaderWave ? Math.min(12, avgLv + 1) : avgLv, avgBudget, usedN)",
        "warbands: cross-species weighted faction recruitment",
    )
    WB.write_text(t, encoding="utf-8")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Replace FACTIONS with the 6 new cross-species ideological factions!
    old_facs = """  const FACTIONS = [
    { id: "firstman", name: "Firstman Remnant", col: "#21cbc2" },
    { id: "scavs",    name: "Sea of Scavs",     col: "#d9ff3b" },
    { id: "vaster",   name: "Vaster Enforcers", col: "#d82d22" },
    { id: "mutants",  name: "Highrise Mutants", col: "#52ff96" },
    { id: "saurians", name: "Saurians & Kin",   col: "#ff9b3b" },
  ];"""
    new_facs = """  const FACTIONS = [
    { id: "firstman",   name: "Firstman Remnants", col: "#21cbc2" },
    { id: "scavs",      name: "Sea of Scavs",      col: "#d9ff3b" },
    { id: "lurkers",    name: "Rotten Lurkers",    col: "#9a5bc4" },
    { id: "vaster",     name: "Vaster Loyalists",  col: "#d82d22" },
    { id: "frozen",     name: "Frozen Survivors",  col: "#7db7cf" },
    { id: "modredites", name: "Modredites",        col: "#ff5c1a" },
  ];"""
    t = patch(t, 'id: "modredites"', old_facs, new_facs, "tactics: update FACTIONS to all 6 new ideological factions")

    # Map old saved faction IDs seamlessly
    t = patch(
        t,
        "N.normalizeFacId",
        "function ensureCrawlStructs(c) {\n    if (!c) return;",
        "function ensureCrawlStructs(c) {\n    if (!c) return;\n    if (N.normalizeFacId && c.facId) { c.facId = N.normalizeFacId(c.facId); const _fo = FACTIONS.find((x) => x.id === c.facId); if (_fo) { c.facName = _fo.name; c.facCol = _fo.col; } }",
        "tactics: migrate legacy mutants/saurians saves cleanly",
    )

    # 2. Time scale state + helper + top bar button wiring (0.5x / 1x / 2x / 3x)
    t = patch(
        t,
        "let timeScale =",
        "let viewW = 900, viewH = 600, dpr = 1;",
        """let timeScale = (() => {
    try {
      const v = Number(localStorage.getItem("gp_rpt_timescale"));
      if ([0.5, 1, 2, 3].includes(v)) return v;
    } catch (_) {}
    return 1;
  })();
  const tsWait = (ms, minMs) => Math.max(minMs || 50, Math.round(ms / Math.max(0.25, timeScale)));
  let viewW = 900, viewH = 600, dpr = 1;""",
        "tactics: add timeScale state (0.5x / 1x / 2x / 3x)",
    )

    # Wire #btn-timescale button right beside #btn-fps click handler
    t = patch(
        t,
        'document.getElementById("btn-timescale")',
        'document.getElementById("btn-fps").onclick =',
        '''const _tsBtn = document.getElementById("btn-timescale");
  if (_tsBtn) {
    _tsBtn.textContent = `${timeScale}x`;
    _tsBtn.onclick = () => {
      const opts = [0.5, 1, 2, 3];
      timeScale = opts[(opts.indexOf(timeScale) + 1) % opts.length];
      _tsBtn.textContent = `${timeScale}x`;
      try { localStorage.setItem("gp_rpt_timescale", String(timeScale)); } catch (_) {}
      pushFeed(`Time scale set to ${timeScale}x`, "#21cbc2");
    };
  }
  document.getElementById("btn-fps").onclick =''',
        "tactics: wire #btn-timescale click cycler",
    )

    # Scale AI think wait, post-action pause, auto-crawl step, tracer speed, slide speed, screensaver delay & floats!
    t = patch(
        t,
        "tsWait(Math.round(",
        "const waitMs = Math.round((isSpectating() ? BASE_THINK_MS[aiRoll] : (180 + aiRoll * 90)) * lagMult);",
        "const waitMs = tsWait(Math.round((isSpectating() ? BASE_THINK_MS[aiRoll] : (180 + aiRoll * 90)) * lagMult), 70);",
        "tactics: scale AI think time by timeScale",
    )
    t = patch(
        t,
        "tsWait(isSpectating() ? 780 : 300, 60)",
        "isSpectating() ? 780 : 300);",
        "tsWait(isSpectating() ? 780 : 300, 60));",
        "tactics: scale AI post-move delay by timeScale",
    )
    t = patch(
        t,
        "tsWait(1250, 140)",
        "scheduleAutoCrawlStep();\n    }, 1250);",
        "scheduleAutoCrawlStep();\n    }, tsWait(1250, 140));",
        "tactics: scale Auto-Runner overworld step by timeScale",
    )
    t = patch(
        t,
        "tsWait(4200, 500)",
        "4200);",
        "tsWait(4200, 500));",
        "tactics: scale Screensaver next-match timer by timeScale",
    )
    t = patch(
        t,
        "tsWait(2800, 400)",
        "2800);",
        "tsWait(2800, 400));",
        "tactics: scale Auto-Runner return timer by timeScale",
    )
    t = patch(
        t,
        "tr.p += tr.speed * Math.min(2.6, timeScale);",
        "tr.p += tr.speed;",
        "tr.p += tr.speed * Math.min(2.6, timeScale);",
        "tactics: scale projectile tracer speed by timeScale",
    )
    t = patch(
        t,
        "Math.min(0.92, (gfxTier >= 2 ? 0.5 : 0.28) * timeScale)",
        "u.drawX += dx * (gfxTier >= 2 ? 0.5 : 0.28); u.drawY += dy * (gfxTier >= 2 ? 0.5 : 0.28);",
        "const _mvSp = Math.min(0.92, (gfxTier >= 2 ? 0.5 : 0.28) * timeScale); u.drawX += dx * _mvSp; u.drawY += dy * _mvSp;",
        "tactics: scale unit slide interpolation by timeScale",
    )
    t = patch(
        t,
        "f.y -= 0.42 * sc * timeScale;",
        "f.y -= 0.42 * sc; f.life -= sc;",
        "f.y -= 0.42 * sc * timeScale; f.life -= sc * timeScale;",
        "tactics: scale batched float speed by timeScale",
    )

    # 3. Use weighted cross-species N.pickFactionSprite in spawnSquad, newCrawl, recruit & trade_feral!
    t = patch(
        t,
        "N.rollPersonality(meta.isFeral, facId)",
        "const meta = N.resolveSpriteMeta(sp), lv = level || 1, pers = N.rollPersonality(meta.isFeral);",
        "const meta = N.resolveSpriteMeta(sp), lv = level || 1, pers = N.rollPersonality(meta.isFeral, facId);",
        "tactics: faction-biased personality rolls (Modredites lean violent!)",
    )
    t = patch(
        t,
        "N.pickFactionSprite(ROSTER, facObj.id, { isLeader: i === 0",
        "let sp = pick(pool); for (let k = 0; k < 12 && usedS.has(sp.img); k++) sp = pick(pool); usedS.add(sp.img);",
        "let sp = N.pickFactionSprite ? N.pickFactionSprite(ROSTER, facObj.id, { isLeader: i === 0, usedSet: usedS }) : pick(pool); usedS.add(sp.img || sp.file);",
        "tactics: spawnSquad uses cross-species weighted faction recruiting",
    )
    t = patch(
        t,
        "N.pickFactionSprite(ROSTER, fac.id, { isLeader: i === 0, usedSet: _ncUsed })",
        "const party = [0, 1, 2].map((i) => buildMemberProfile(fac.id, pool[i % pool.length], 1, 105, usedN));",
        "const _ncUsed = new Set(); const party = [0, 1, 2].map((i) => { const sp = N.pickFactionSprite ? N.pickFactionSprite(ROSTER, fac.id, { isLeader: i === 0, usedSet: _ncUsed }) : pool[i % pool.length]; _ncUsed.add(sp.img || sp.file); return buildMemberProfile(fac.id, sp, 1, 105, usedN); });",
        "tactics: newCrawl starting squad uses weighted cross-species recruiting",
    )
    t = patch(
        t,
        "N.pickFactionSprite(ROSTER, crawl.facId, {})",
        "const pr = buildMemberProfile(crawl.facId, pick(pool), 1, 100, new Set(crawl.party.map((x) => x.name)));",
        "const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, {}) : pick(pool), 1, 100, new Set(crawl.party.map((x) => x.name)));",
        "tactics: auto-runner recruit uses weighted cross-species recruiting",
    )
    t = patch(
        t,
        "N.pickFactionSprite(ROSTER, crawl.facId, { noFeral: true })",
        "const pr = buildMemberProfile(crawl.facId, pick(hums.length ? hums : N.cleanRosterPool(ROSTER, crawl.facId)), 1, 105, new Set(crawl.party.map((x) => x.name)));",
        "const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, { noFeral: true }) : pick(hums), 1, 105, new Set(crawl.party.map((x) => x.name)));",
        "tactics: trade_feral uses weighted sentient recruiting",
    )
    t = patch(
        t,
        "N.pickFactionSprite(ROSTER, crawl.facId, { isLeader: false })",
        'const pr = buildMemberProfile(crawl.facId, pick(N.cleanRosterPool(ROSTER, crawl.facId)), 1, 100, new Set(crawl.party.map((x) => x.name)));',
        'const pr = buildMemberProfile(crawl.facId, N.pickFactionSprite ? N.pickFactionSprite(ROSTER, crawl.facId, { isLeader: false }) : pick(N.cleanRosterPool(ROSTER, crawl.facId)), 1, 100, new Set(crawl.party.map((x) => x.name)));',
        "tactics: hub recruit button uses weighted cross-species recruiting",
    )

    # 4. Handle new `raid_village` action in live Auto-Runner AND Master Log Campaign Sim!
    raid_live = """        } else if (dec.type === "raid_village") {
          const stR = crawl.settlements?.[`${cur.col},${cur.row}`];
          if (stR) {
            const lootV = 22 + ((Math.random() * 28) | 0);
            const lootF = 1 + ((Math.random() * 3) | 0);
            stR.foodStock = Math.max(0, (stR.foodStock ?? 60) - 18);
            stR.militia = Math.max(0, (stR.militia ?? 40) - 10);
            crawl.creds += lootV; crawl.food += lootF;
            if (TR) TR.addClaim(cur, crawl.facId, 28);
            logWorld(`RAIDED ${stR.name}: +${lootV} V, +${lootF} Food (militia ${stR.militia}, food ${stR.foodStock})`);
            pushFeed(`${crawl.facName} RAIDED ${stR.name}! (+${lootV}V, +${lootF} Food)`, "#ff5c1a");
            document.getElementById("wc-msg").textContent = `[RAID] Looted ${stR.name} (+${lootV}V, +${lootF} Food)`;
            if (Math.random() < 0.65) { launchCrawlBattle(cur); return; }
          }
        } else if (dec.type === "sell_scrap") {"""
    t = patch(t, 'else if (dec.type === "raid_village")', '        if (dec.type === "sell_scrap") {', raid_live.replace("        } else if (dec.type === \"raid_village\") {", "        if (dec.type === \"raid_village\") {"), "tactics: handle raid_village in live Auto-Runner")

    raid_sim = """      if (dec.type === "raid_village") {
        const stR = crawl.settlements?.[`${cur.col},${cur.row}`];
        if (stR) {
          const avgLv = Math.max(1, Math.round(crawl.party.reduce((a, p) => a + (p.level || 1), 0) / crawl.party.length));
          const avgB = clamp(Math.round(partyLoadoutValue(crawl.party) / Math.max(1, crawl.party.length)), 95, 220);
          const won = stR.militia < 15 ? true : runRealSkirmish(cur.biome, null, clamp(crawl.party.length, 2, 5), avgLv, avgB, `Raid ${stR.name}`);
          if (won) {
            wins++;
            const lootV = 28 + ((Math.random() * 34) | 0);
            const lootF = 2 + ((Math.random() * 3) | 0);
            crawl.creds += lootV; crawl.food += lootF; crawl.fuel += 1;
            stR.foodStock = Math.max(0, (stR.foodStock ?? 60) - 22);
            stR.militia = Math.max(0, (stR.militia ?? 40) - 14);
            if (TR) TR.addClaim(cur, crawl.facId, 38);
            logWorld(`RAIDED & LOOTED ${stR.name} (+${lootV} V, +${lootF} Food, +1 Fuel; town food ${stR.foodStock})`);
            highlights.push(`[D${crawl.day}] Sacked ${stR.name} (+${lootV} V, +${lootF} Food)`);
            if (stR.militia <= 0 && stR.ownerFacId !== crawl.facId) {
              stR.ownerFacId = crawl.facId; stR.ownerFacName = crawl.facName; stR.militia = 32;
              logWorld(`CONQUERED ${stR.name} for ${crawl.facName}!`);
              highlights.push(`[D${crawl.day}] CONQUERED ${stR.name} for ${crawl.facName}`);
            }
          } else {
            losses++; outcome = `REPELLED/WIPED RAIDING ${stR.name} (Day ${crawl.day})`;
            logWorld(`Wiped raiding ${stR.name}`); break;
          }
        }
      } else if (dec.type === "sell_scrap") {"""
    t = patch(t, 'highlights.push(`[D${crawl.day}] Sacked ${stR.name}', '      if (dec.type === "sell_scrap") {', raid_sim, "tactics: handle sustained raid_village & hub conquest in Master Log sim")

    JS.write_text(t, encoding="utf-8")

    # Verify syntax cleanly across every JS file!
    for fp in (DIR / "js" / "names.js", DIR / "js" / "ai_weights.js", TR, ST, WB, JS):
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
    patch_territory()
    patch_settlements()
    patch_warbands()
    patch_tactics()
    print("\nDONE! Run launch_site.py / push to GitHub, pull on Pi, hard-refresh & try Modredites + 0.5x/2x/3x speed!")