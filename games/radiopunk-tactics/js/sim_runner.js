// games/radiopunk-tactics/js/sim_runner.js
// High-speed 10-battle true-order simulator -> Markdown spreadsheets (Copy & Download .md, never auto-downloads)
(function () {
  function fmtPct(num, den) {
    return den > 0 ? `${Math.round((num / den) * 100)}%` : "0%";
  }
  function fmtAvg(num, den) {
    return den > 0 ? (num / den).toFixed(1) : "0.0";
  }

  function buildMarkdown(stats) {
    const lines = [];
    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
    lines.push(`# Radiopunk Tactics: 10-Battle Sim Report`);
    lines.push(`Run Timestamp: ${ts} UTC | Total Battles: ${stats.battles.length} | Elapsed: ${stats.elapsedMs}ms`);
    lines.push("");

    lines.push("## 1. Battle-by-Battle Summary");
    lines.push("| # | Biome | Size | Factions | Winner | Turns | Alive | Shots | Hits | Strays | Booms | Cars | Props | Falls | Loots |");
    lines.push("|---:|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (const b of stats.battles) {
      lines.push(`| ${b.num} | ${b.biome} | ${b.size} | ${b.factions} | ${b.winner} | ${b.turns} | ${b.alive}/${b.total} | ${b.shots} | ${b.hits} | ${b.strays} | ${b.booms} | ${b.carBooms || 0} | ${b.propsHit || 0} | ${b.falls} | ${b.loots} |`);
    }
    lines.push("");

    lines.push("## 2. Faction Performance");
    lines.push("| Faction | Matches | Wins | Win Rate | Avg Turns | Kills | Downs | Losses |");
    lines.push("|---|---:|---:|---:|---:|---:|---:|---:|");
    for (const f of Object.values(stats.factions).sort((a, b) => b.wins - a.wins)) {
      lines.push(`| ${f.name} | ${f.matches} | ${f.wins} | ${fmtPct(f.wins, f.matches)} | ${fmtAvg(f.turnsSum, f.matches)} | ${f.kills} | ${f.downs} | ${f.deaths} |`);
    }
    lines.push("");

    lines.push("## 3. Sentient vs Feral Beast Balance");
    lines.push("| Type | Units | Survived | Survival % | Kills | Kills/Unit | Barks/Vocals | Dashes | Avg Dmg Dealt |");
    lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (const k of ["sentient", "feral"]) {
      const r = stats.kinds[k];
      lines.push(`| ${k === "feral" ? "Feral Beast" : "Sentient"} | ${r.units} | ${r.survived} | ${fmtPct(r.survived, r.units)} | ${r.kills} | ${fmtAvg(r.kills, r.units)} | ${r.barks} | ${r.dashes} | ${fmtAvg(r.dmg, r.units)} |`);
    }
    lines.push("");

    lines.push("## 4. Weapon & Attack Stats");
    lines.push("| Weapon | Shots | Hits | Hit % | Strays | Kills | Total Dmg | Avg Dmg/Hit |");
    lines.push("|---|---:|---:|---:|---:|---:|---:|---:|");
    const weps = Object.values(stats.weapons).sort((a, b) => b.dmg - a.dmg).slice(0, 22);
    for (const w of weps) {
      lines.push(`| ${w.name} | ${w.shots} | ${w.hits} | ${fmtPct(w.hits, w.shots)} | ${w.strays} | ${w.kills} | ${w.dmg} | ${fmtAvg(w.dmg, w.hits)} |`);
    }
    lines.push("");

    lines.push("## 5. Grenades & Traps");
    lines.push("| Grenade | Uses | Total Dmg | Hits | Kills |");
    lines.push("|---|---:|---:|---:|---:|");
    for (const g of Object.values(stats.grenades).sort((a, b) => b.uses - a.uses)) {
      lines.push(`| ${g.name} | ${g.uses} | ${g.dmg} | ${g.hits} | ${g.kills || 0} |`);
    }
    lines.push("");

    lines.push("## 6. Top 10 MVPs");
    lines.push("| Unit | Species | Faction | Battle # | Kills | Dmg | Revives | Loots | Result |");
    lines.push("|---|---|---|---:|---:|---:|---:|---:|---|");
    const mvps = stats.mvps.slice().sort((a, b) => (b.kills * 100 + b.dmg) - (a.kills * 100 + a.dmg)).slice(0, 10);
    for (const m of mvps) {
      lines.push(`| ${m.name} | ${m.species} | ${m.fac} | ${m.battle} | ${m.kills} | ${m.dmg} | ${m.revives} | ${m.loots} | ${m.alive ? "UP" : "DOWN/DEAD"} |`);
    }
    lines.push("");

    const tt = stats.totals || {};
    lines.push("## 7. Tactical Mechanics Telemetry");
    lines.push("| Doors | Overwatch | Scared | Adrenal | Jams | Headshots | Cripples | Upcycles | Hooks | Climbs | Zips | Poses | Crush Co-op | Trades |");
    lines.push("|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
    lines.push(`| ${tt.doors || 0} | ${tt.owShots || 0} | ${tt.scared || 0} | ${tt.adrenal || 0} | ${tt.jams || 0} | ${tt.headshots || 0} | ${tt.cripples || 0} | ${tt.upcycles || 0} | ${tt.hooks || 0} | ${tt.climbs || 0} | ${tt.zips || 0} | ${tt.poses || 0} | ${tt.crushCoop || 0} | ${tt.trades || 0} |`);
    lines.push("");

    lines.push("## Notes");
    lines.push(`- Stray Hits: ${tt.strays || 0} | Barrel Chains: ${tt.booms || 0} | Car Wrecks: ${tt.carBooms || 0} | Props Smashed: ${tt.propsHit || 0} | Cliff Falls: ${tt.falls || 0} | Corpse/Dogtag Loots: ${tt.loots || 0}`);
    return lines.join("\n");
  }

  function runBatch(count, engine, onProgress, onDone) {
    const t0 = performance.now();
    const stats = {
      battles: [], factions: {}, weapons: {}, grenades: {}, mvps: [], elapsedMs: 0,
      kinds: {
        sentient: { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
        feral:    { units: 0, survived: 0, kills: 0, barks: 0, dashes: 0, dmg: 0 },
      },
      totals: {
        strays: 0, booms: 0, carBooms: 0, propsHit: 0, falls: 0, loots: 0,
        doors: 0, owShots: 0, scared: 0, adrenal: 0, jams: 0, headshots: 0, cripples: 0, upcycles: 0,
        hooks: 0, climbs: 0, zips: 0, poses: 0, crushCoop: 0, trades: 0
      },
    };
    let idx = 0;

    function nextBattle() {
      if (idx >= count) {
        stats.elapsedMs = Math.round(performance.now() - t0);
        onDone(buildMarkdown(stats), stats);
        return;
      }
      idx++;
      const res = engine.runOneHeadlessBattle(idx, stats);
      stats.battles.push(res.row);
      for (const fName of res.factionNames) {
        const f = stats.factions[fName] || (stats.factions[fName] = { name: fName, matches: 0, wins: 0, turnsSum: 0, kills: 0, downs: 0, deaths: 0 });
        f.matches++; f.turnsSum += res.row.turns;
        if (fName === res.row.winner) f.wins++;
      }
      for (const u of res.units) {
        const f = stats.factions[u.facName];
        const k = stats.kinds[u.isFeral ? "feral" : "sentient"];
        k.units++;
        if (u.hp > 0) k.survived++; else if (f) f.deaths++;
        k.kills += u.kills || 0;
        k.barks += u._simBarks || 0;
        k.dashes += u._simDashes || 0;
        k.dmg += u._simDmg || 0;
        if (f) { f.kills += u.kills || 0; f.downs += u._simDowns || 0; }
        stats.mvps.push({
          name: u.name, species: u.species, fac: u.facName, battle: idx,
          kills: u.kills || 0, dmg: u._simDmg || 0, revives: u._simRevives || 0, loots: u._simLoots || 0, alive: u.hp > 0,
        });
      }
      onProgress(idx, count, res.row);
      setTimeout(nextBattle, 10);
    }
    setTimeout(nextBattle, 10);
  }

  function downloadMarkdown(md, filename) {
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename || "radiopunk-tactics-10-battle-sim.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function copyMarkdown(md, onStatus) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(md).then(() => onStatus(true)).catch(() => fallbackCopy(md, onStatus));
    } else fallbackCopy(md, onStatus);
  }

  function fallbackCopy(md, onStatus) {
    const ta = document.createElement("textarea");
    ta.value = md; ta.style.position = "fixed"; ta.style.left = "-9999px";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {}
    ta.remove(); onStatus(ok);
  }

  window.RPTSim = { runBatch, buildMarkdown, downloadMarkdown, copyMarkdown };
})();