// games/radiopunk-tactics/js/tick_director.js
// RocketMan + Sand Sword style batched tick scheduler, spatial throttle, and frame-spike profiler.
(function () {
  var cursors = {};
  var phaseStart = {};
  var phaseMs = {};
  var phaseMax = {};
  var frameSamples = [];
  var lastSpikeLogMs = 0;
  var lastUiTick = {};
  var uiIntervalCache = {};

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  // Round-robin batch slice: updates only `budget` items per frame from `list`.
  // Calls fn(item, idx, dtScale) where dtScale tells the item how many cycles elapsed since its last turn.
  function runBatch(bucketName, list, budget, fn) {
    if (!list || !list.length || budget <= 0) return 0;
    var len = list.length;
    var count = Math.min(budget, len);
    var cur = cursors[bucketName] || 0;
    if (cur >= len) cur = 0;

    // If 12 items exist and budget is 4, each item runs ~1 of every 3 frames (scale ~3).
    var stepScale = Math.max(1, len / count);
    var visited = 0;

    // Walk backward safely if callback removes items from array
    var indices = [];
    for (var i = 0; i < count; i++) {
      indices.push((cur + i) % len);
    }
    cursors[bucketName] = (cur + count) % Math.max(1, len);
    // Deduplicate and sort descending so splice() inside callback stays valid
    indices.sort(function (a, b) { return b - a; });

    var prev = -1;
    for (var j = 0; j < indices.length; j++) {
      var idx = indices[j];
      if (idx === prev || idx >= list.length) continue;
      prev = idx;
      fn(list[idx], idx, stepScale);
      visited++;
    }
    if (list.length === 0) cursors[bucketName] = 0;
    else if (cursors[bucketName] >= list.length) cursors[bucketName] = 0;
    return visited;
  }

  // Throttle repetitive DOM writes or background polling (e.g. 250ms = 4Hz instead of 60Hz)
  function canRunEvery(key, minMs, tNow) {
    var t = (typeof tNow === "number") ? tNow : nowMs();
    var last = lastUiTick[key] || 0;
    if (t - last < minMs) return false;
    lastUiTick[key] = t;
    uiIntervalCache[key] = minMs;
    return true;
  }

  // Phase timing (RocketMan-style culprit tracker)
  function begin(name) {
    phaseStart[name] = nowMs();
  }

  function end(name) {
    if (phaseStart[name] === undefined) return;
    var dt = nowMs() - phaseStart[name];
    delete phaseStart[name];
    // Smooth EMA + track peak
    phaseMs[name] = phaseMs[name] === undefined ? dt : (phaseMs[name] * 0.78 + dt * 0.22);
    if (phaseMax[name] === undefined || dt > phaseMax[name]) phaseMax[name] = dt;
  }

  function endFrame(totalMs, onSpike) {
    frameSamples.push(totalMs);
    if (frameSamples.length > 60) frameSamples.shift();

    var spikeThresh = (window.RPT_BOOT_PROFILE && window.RPT_BOOT_PROFILE.capTier >= 2) ? 75 : 50;
    var t = nowMs();
    if (totalMs >= spikeThresh && (t - lastSpikeLogMs) >= 2200) {
      lastSpikeLogMs = t;
      var top = topCulprit();
      if (onSpike) {
        onSpike(
          "TICK SPIKE " + totalMs.toFixed(1) + "ms | top: " +
          top.name + " (" + top.ms.toFixed(1) + "ms avg, peak " + top.max.toFixed(1) + "ms)"
        );
      }
    }
  }

  function topCulprit() {
    var bestName = "none";
    var bestVal = 0;
    for (var k in phaseMs) {
      if (phaseMs[k] > bestVal) {
        bestVal = phaseMs[k];
        bestName = k;
      }
    }
    return { name: bestName, ms: bestVal, max: phaseMax[bestName] || bestVal };
  }

  function getReport() {
    var sum = 0;
    var worst = 0;
    for (var i = 0; i < frameSamples.length; i++) {
      sum += frameSamples[i];
      if (frameSamples[i] > worst) worst = frameSamples[i];
    }
    var avg = frameSamples.length ? (sum / frameSamples.length) : 0;
    var lines = [
      "=== ROCKETMAN TICK REPORT ===",
      "Avg Frame: " + avg.toFixed(1) + " ms | Worst (last 60): " + worst.toFixed(1) + " ms",
      "Est. Max FPS: " + (avg > 0 ? Math.min(120, Math.round(1000 / avg)) : 0),
      "Batch Cursors: " + JSON.stringify(cursors),
      "",
      "Phase Breakdown (avg / peak ms):"
    ];
    var keys = Object.keys(phaseMs).sort(function (a, b) { return phaseMs[b] - phaseMs[a]; });
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      lines.push("  " + k + ": " + phaseMs[k].toFixed(2) + " ms (peak " + (phaseMax[k] || 0).toFixed(2) + " ms)");
    }
    return lines.join("\n");
  }

  function resetStats() {
    phaseMs = {};
    phaseMax = {};
    frameSamples = [];
  }

  // Dynamic batch budgets by active device profile
  function getBudgets() {
    var tier = (window.RPT_BOOT_PROFILE && typeof window.RPT_BOOT_PROFILE.capTier === "number")
      ? window.RPT_BOOT_PROFILE.capTier : 0;
    if (tier >= 3) {
      return { floats: 3, particles: 0, rings: 2, animTiles: 3, uiMs: 320 };
    }
    if (tier === 2) {
      return { floats: 4, particles: 3, rings: 3, animTiles: 4, uiMs: 250 };
    }
    if (tier === 1) {
      return { floats: 6, particles: 8, rings: 5, animTiles: 8, uiMs: 140 };
    }
    return { floats: 12, particles: 24, rings: 10, animTiles: 24, uiMs: 80 };
  }

  window.RPTTick = {
    runBatch: runBatch,
    canRunEvery: canRunEvery,
    begin: begin,
    end: end,
    endFrame: endFrame,
    topCulprit: topCulprit,
    getReport: getReport,
    resetStats: resetStats,
    getBudgets: getBudgets
  };
})();