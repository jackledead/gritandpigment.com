// games/radiopunk-tactics/js/campaign_sim.js
// Real high-speed 10-campaign World Crawl simulator (no fake math!) + Markdown World Log formatter
(function () {
  const MAX_STEPS = 85; // Stop immortal squads cleanly after 85 overworld actions

  function fmtPct(n, d) { return d > 0 ? `${Math.round((n / d) * 100)}%` : "0%"; }
  function fmtAvg(n, d) { return d > 0 ? (n / d).toFixed(1) : "0.0"; }

  function formatSingleWorldLog(crawl) {
    if (!crawl) return "# Radiopunk Tactics — World Log\n\nNo active campaign.";
    const lines = [];
    lines.push(`# Radiopunk Tactics — World Log (${crawl.facName})`);
    lines.push(`Goal: ${crawl.goal?.label || "Survive"} (d4=${crawl.goal?.die || 4})  |  Day ${crawl.day} ${String(crawl.hour).padStart(2, "0")}:00  |  Fuel ${crawl.fuel}  |  Food ${crawl.food}  |  Credits ${crawl.creds} V`);
    lines.push(`Joined Faction: ${crawl.joinedFaction || "Independent"}  |  Inside Walls: ${crawl.insideSettlement ? "Yes" : "No"}`);
    lines.push("");
    lines.push("## Current Party");
    if (!crawl.party?.length) lines.push("- (Empty — squad wiped)");
    else for (const p of crawl.party) {
      lines.push(`- **${p.name}** (${p.species}, LV ${p.level || 1}, ${p.personality}) — HP ${p.hp}/${p.maxHp}, Kills ${p.kills || 0}`);
    }
    lines.push("");
    lines.push("## Settlements & Investments");
    const sts = Object.values(crawl.settlements || {});
    for (const s of sts) {
      const im = s.improvement ? `${s.improvement.id} T${s.improvement.tier}` : "none";
      const sg = s.siege ? ` [SIEGE: ${s.siege.attackerName}, ${s.siege.daysLeft}d]` : "";
      lines.push(`- **${s.name}** (${s.nodeType}, held by ${s.ownerFacName}) — Investment: ${im}, Garrison: ${(s.garrison || []).length}/4${sg}`);
    }
    lines.push("");
    lines.push("## Active Warbands");
    const wbs = (crawl.warbands || []).filter((w) => !w.defeated);
    if (!wbs.length) lines.push("- None active");
    else for (const w of wbs) {
      lines.push(`- **${w.leaderName}** (${w.facName}${w.isRival ? ", RIVAL" : ""}) at (${w.col},${w.row}) — ${w.squads.length} wave(s)`);
    }
    lines.push("");
    lines.push("## Chronological Events");
    const log = crawl.worldLog || [];
    if (!log.length) lines.push("- No events recorded yet.");
    else for (const entry of log) lines.push(`- ${entry}`);
    return lines.join("\n");
  }

  function buildCampaignBatchMarkdown(runs, elapsedMs) {
    const lines = [];
    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
    lines.push("# Radiopunk Tactics — 10-Campaign World Sim Report");
    lines.push(`Run Timestamp: ${ts} UTC  |  Campaigns: ${runs.length}  |  Step Cap: ${MAX_STEPS}  |  Elapsed: ${elapsedMs}ms`);
    lines.push("");

    lines.push("## 1. Campaign-by-Campaign Summary");
    lines.push("| # | Faction | Goal | Outcome | Days | Steps | Battles W/L | Warbands | Invests | Sieges | End Crew | End V | Peak V | End Food |");
    lines.push("|---:|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|");
    for (const r of runs) {
      lines.push(`| ${r.num} | ${r.facName} | ${r.goal} | ${r.outcome} | ${r.days} | ${r.steps} | ${r.wins}/${r.losses} | ${r.wbBeaten} | ${r.invests} | ${r.siegesBroken} | ${r.endCrew} | ${r.endCreds} | ${r.peakCreds} | ${r.endFood} |`);
    }
    lines.push("");

    lines.push("## 2. Philosophy / Goal Survival Breakdown");
    lines.push("| Goal | Runs | Survived Cap | Wiped | Starved | Avg Days | Avg Wins | Avg Invests | Avg Peak V |");
    lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    const byGoal = {};
    for (const r of runs) {
      const g = byGoal[r.goal] || (byGoal[r.goal] = { name: r.goal, n: 0, cap: 0, wiped: 0, starved: 0, days: 0, wins: 0, inv: 0, peak: 0 });
      g.n++; g.days += r.days; g.wins += r.wins; g.inv += r.invests; g.peak += r.peakCreds;
      if (r.outcome === "SURVIVED CAP") g.cap++;
      else if (r.outcome === "STARVED") g.starved++;
      else g.wiped++;
    }
    for (const g of Object.values(byGoal).sort((a, b) => b.days - a.days)) {
      lines.push(`| ${g.name} | ${g.n} | ${g.cap} | ${g.wiped} | ${g.starved} | ${fmtAvg(g.days, g.n)} | ${fmtAvg(g.wins, g.n)} | ${fmtAvg(g.inv, g.n)} | ${fmtAvg(g.peak, g.n)} |`);
    }
    lines.push("");

    lines.push("## 3. Full Chronological Campaign Logs");
    for (const r of runs) {
      lines.push(`### Campaign #${r.num}: ${r.facName} — ${r.goal} (${r.outcome}, Day ${r.days})`);
      lines.push(`Joined: ${r.joinedFaction || "Independent"}  |  Final Party: ${r.finalPartyDesc}  |  Hubs Held by Ally: ${r.alliedHubs}`);
      for (const e of r.log.slice(-45)) lines.push(`- ${e}`);
      if (r.log.length > 45) lines.push(`- *(...${r.log.length - 45} earlier events trimmed for paste length)*`);
      lines.push("");
    }
    return lines.join("\n");
  }

  function runBatch(count, engine, onProgress, onDone) {
    const t0 = performance.now();
    const runs = [];
    let idx = 0;

    function nextRun() {
      if (idx >= count) {
        onDone(buildCampaignBatchMarkdown(runs, Math.round(performance.now() - t0)), runs);
        return;
      }
      idx++;
      const res = engine.runOneHeadlessCampaign(idx, MAX_STEPS);
      runs.push(res);
      onProgress(idx, count, res);
      setTimeout(nextRun, 15);
    }
    setTimeout(nextRun, 15);
  }

  window.RPTCampaignSim = {
    MAX_STEPS,
    formatSingleWorldLog,
    buildCampaignBatchMarkdown,
    runBatch,
  };
})();