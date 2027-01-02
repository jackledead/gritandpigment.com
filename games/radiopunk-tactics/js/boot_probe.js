// games/radiopunk-tactics/js/boot_probe.js
// Single-source-of-truth pre-boot diagnostic gate.
// Logic: Saved device lock -> Hardware probe -> Clean reload on tier changes (NO mid-battle hot-swaps).
(function () {
  var PROFILES = {
    potato: {
      id: "potato",
      label: "POTATO 64PX (32-COLOR)",
      short: "POTATO",
      capTier: 3,
      potatoAssets: true,
      allowWebGL: false,
      allowPreload: false,
      allowWeatherTex: false,
      allowDecalCanvas: false,
      allowAutorun: true,
      allowAfkScreensaver: true,
      maxMapSizeIdx: 0,
      maxFps: 12,
      dprCap: 0.85
    },
    pi: {
      id: "pi",
      label: "LOW / PI SAFE",
      short: "PI",
      capTier: 2,
      potatoAssets: false,
      allowWebGL: false,
      allowPreload: false,
      allowWeatherTex: false,
      allowDecalCanvas: true,
      allowAutorun: true,
      allowAfkScreensaver: true,
      maxMapSizeIdx: 0,
      maxFps: 20,
      dprCap: 1.0
    },
    mid: {
      id: "mid",
      label: "MID DESKTOP",
      short: "MID",
      capTier: 1,
      potatoAssets: false,
      allowWebGL: true,
      allowPreload: true,
      allowWeatherTex: true,
      allowDecalCanvas: true,
      allowAutorun: true,
      allowAfkScreensaver: true,
      maxMapSizeIdx: 1,
      maxFps: 30,
      dprCap: 1.25
    },
    full: {
      id: "full",
      label: "FULL DESKTOP",
      short: "FULL",
      capTier: 0,
      potatoAssets: false,
      allowWebGL: true,
      allowPreload: true,
      allowWeatherTex: true,
      allowDecalCanvas: true,
      allowAutorun: true,
      allowAfkScreensaver: true,
      maxMapSizeIdx: 2,
      maxFps: 60,
      dprCap: 1.5
    }
  };

  function cloneProfile(id) {
    var src = PROFILES[id] || PROFILES.pi;
    var out = {};
    for (var k in src) out[k] = src[k];
    return out;
  }

  function saveCapKeys(id) {
    try {
      localStorage.setItem("gp_rpt_cap", id);
      localStorage.setItem("gp_rpt_potato", id === "potato" ? "1" : "0");
      localStorage.setItem("gp_rpt_low", (id === "potato" || id === "pi") ? "1" : "0");
    } catch (_) {}
  }

  function clearCapKeys() {
    try {
      localStorage.removeItem("gp_rpt_cap");
      localStorage.removeItem("gp_rpt_potato");
      localStorage.removeItem("gp_rpt_low");
    } catch (_) {}
  }

  function cleanCurrentUrl() {
    try {
      if (window.history && window.history.replaceState && window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (_) {}
  }

  function cpuBenchMs() {
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var acc = 0;
    for (var i = 0; i < 60000; i++) {
      acc = (acc + ((i * 2654435761) >>> 0)) & 0xfffffff;
    }
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    if (acc === -1) return 999;
    return Number((t1 - t0).toFixed(2));
  }

  function sniffGpu() {
    var info = { renderer: "unknown", weakGpu: false, software: false };
    try {
      var c = document.createElement("canvas");
      c.width = 4; c.height = 4;
      var gl = c.getContext("webgl", { failIfMajorPerformanceCaveat: false }) ||
               c.getContext("experimental-webgl", { failIfMajorPerformanceCaveat: false });
      if (!gl) {
        info.renderer = "no-webgl";
        info.weakGpu = true;
        return info;
      }
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      info.renderer = ext
        ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "webgl")
        : String(gl.getParameter(gl.RENDERER) || "webgl");
      var low = info.renderer.toLowerCase();
      if (/swiftshader|llvmpipe|software|basic render/.test(low)) {
        info.software = true;
        info.weakGpu = true;
      } else if (/videocore|vc4|v3d|broadcom|mali-4|mali-t|adreno 3|adreno 4|powervr/.test(low)) {
        info.weakGpu = true;
      }
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    } catch (_) {
      info.renderer = "error";
      info.weakGpu = true;
    }
    return info;
  }

  function runDiagnostics() {
    var qs = new URLSearchParams(window.location.search || "");
    if (qs.get("reset") === "1") {
      clearCapKeys();
      cleanCurrentUrl();
    }

    var ua = navigator.userAgent || "";
    var cores = Number(navigator.hardwareConcurrency) || 0;
    var rawMem = (typeof navigator.deviceMemory === "number") ? navigator.deviceMemory : null;
    var sw = window.screen ? screen.width : 0;
    var sh = window.screen ? screen.height : 0;
    var isArmLinux = /aarch64|armv7|armv6|raspbian|linux arm/i.test(ua);
    var isMobile = /android|iphone|ipad|mobile|silk/i.test(ua);
    var isPiRes = sw > 0 && sw <= 1280 && sh > 0 && sh <= 800;
    var gpu = sniffGpu();
    var cpuMs = cpuBenchMs();

    // 1. Saved device lock ALWAYS wins over stale URL suffixes like ?low=1!
    var saved = "";
    try { saved = (localStorage.getItem("gp_rpt_cap") || "").toLowerCase(); } catch (_) {}

    var chosen = "";
    var reason = "";
    var locked = false;

    if (saved && PROFILES[saved]) {
      chosen = saved;
      reason = "Locked device setting (" + saved + "). URL suffixes ignored.";
      locked = true;
      // Keep companion keys strictly aligned
      saveCapKeys(chosen);
      // Clean leftover ?low=1 / ?potato=1 out of the address bar cleanly
      if (qs.has("low") || qs.has("potato") || qs.has("tier") || qs.has("full")) {
        cleanCurrentUrl();
      }
    } else {
      // 2. No saved lock yet: run smart hardware probe!
      if (rawMem !== null && rawMem <= 1) {
        chosen = "potato";
        reason = "Very low RAM detected (" + rawMem + " GB).";
      } else if (isArmLinux || gpu.software || (gpu.weakGpu && (rawMem === null || rawMem <= 2))) {
        chosen = (rawMem !== null && rawMem <= 2) || cpuMs >= 8 || gpu.software ? "potato" : "pi";
        reason = isArmLinux ? "ARM Linux / Raspberry Pi detected." : (gpu.software ? "Software GPU renderer detected." : "Weak/integrated GPU detected.");
      } else if ((rawMem !== null && rawMem <= 2) || (isMobile && (cores > 0 && cores <= 4)) || cpuMs >= 10) {
        chosen = "pi";
        reason = "Constrained RAM/CPU (" + (rawMem !== null ? rawMem + "GB" : "unknown RAM") + ", " + cpuMs + "ms bench).";
      } else if (isPiRes || isMobile || gpu.weakGpu || (rawMem !== null && rawMem <= 4) || (cores > 0 && cores <= 4)) {
        chosen = "mid";
        reason = "Compact display or mid-range specs.";
      } else {
        chosen = "full";
        reason = "Desktop specs detected.";
      }
    }

    var profile = cloneProfile(chosen);
    profile.locked = locked;
    profile.diag = {
      ua: ua.slice(0, 90),
      cores: cores || "unknown",
      memGB: rawMem !== null ? rawMem : "unknown",
      screen: sw + "x" + sh,
      cpuMs: cpuMs,
      gpu: gpu.renderer.slice(0, 64),
      inIframe: window.self !== window.top,
      reason: reason
    };
    return profile;
  }

  function applyCapGlobals(p) {
    window.RPT_BOOT_PROFILE = p;
    window.RPT_POTATO_MODE = !!p.potatoAssets;
    window.RPT_LOW_SPEC = p.capTier >= 2;
    window.RPT_ASSET_URL = function (url) {
      if (!url || typeof url !== "string" || !window.RPT_POTATO_MODE) return url;
      return url.replace("/games/radiopunk-tactics/assets/", "/games/radiopunk-tactics/assets_potato/");
    };
  }

  var activeProfile = runDiagnostics();
  applyCapGlobals(activeProfile);

  function loadScriptsForProfile(profile, onReady) {
    var list = [
      "js/names.js",
      "js/ai_weights.js",
      "js/sim_runner.js"
    ];
    if (profile.allowWebGL) {
      list.push("js/props_webgl.js");
    }
    list.push(
      "js/single_props.js",
      "js/fx_gore.js",
      "js/campaign_sim.js",
      "js/settlements.js",
      "js/warbands.js",
      "js/territory.js",
      "js/weather_hexflower.js",
      "js/chatter.js",
      "js/tick_director.js",
      "js/tooltips.js",
      "tactics.js"
    );

    var i = 0;
    function step() {
      if (i >= list.length) {
        if (onReady) onReady();
        return;
      }
      var sc = document.createElement("script");
      sc.src = list[i++];
      sc.async = false;
      sc.onload = step;
      sc.onerror = step;
      document.body.appendChild(sc);
    }
    step();
  }

  function buildGate(p, onLaunch) {
    var ov = document.createElement("div");
    ov.id = "rpt-boot-gate";
    ov.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:#141512;color:#f2ede2;" +
      "display:flex;align-items:center;justify-content:center;padding:14px;" +
      "font-family:'Courier New',monospace;font-size:12px;";

    var card = document.createElement("div");
    card.style.cssText =
      "width:min(560px,100%);background:#222220;border:4px solid #080807;" +
      "box-shadow:8px 8px 0 #080807,0 0 0 3px #c5b66e;padding:16px;";

    var rawBtn = p.diag.inIframe
      ? '<a href="' + window.location.pathname + '" target="_top" ' +
        'style="display:inline-block;padding:6px 10px;background:#21cbc2;color:#080807;' +
        'border:2px solid #080807;font-weight:900;text-decoration:none;margin-right:6px;">Open Raw Tab (Saves RAM)</a>'
      : "";

    card.innerHTML =
      '<div style="background:#080807;color:#d9ff3b;padding:8px 10px;font-weight:900;font-size:14px;border-bottom:3px solid #c5b66e;margin:-16px -16px 12px;">' +
      'RADIOPUNK TACTICS: DEVICE PROBE</div>' +
      '<p style="margin:0 0 10px;line-height:1.45;">Pick a mode once. Your device remembers and locks it cleanly (no mid-battle hot-swaps).</p>' +
      '<div style="background:#10110e;border:2px solid #333;padding:10px;margin-bottom:12px;font-size:11px;line-height:1.5;">' +
      '<div><strong>Recommended:</strong> <span style="color:#d9ff3b;">' + p.label + '</span></div>' +
      '<div><strong>Reason:</strong> ' + p.diag.reason + '</div>' +
      '<div><strong>RAM:</strong> ' + p.diag.memGB + ' GB | <strong>Cores:</strong> ' + p.diag.cores + ' | <strong>Screen:</strong> ' + p.diag.screen + '</div>' +
      '<div><strong>GPU:</strong> ' + p.diag.gpu + '</div>' +
      '<div><strong>CPU Bench:</strong> ' + p.diag.cpuMs + ' ms | <strong>Preload:</strong> ' + (p.allowPreload ? "ON" : "OFF (lazy)") + ' | <strong>WebGL:</strong> ' + (p.allowWebGL ? "ON" : "OFF") + '</div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">' +
      '<button type="button" data-cap="potato" style="padding:7px 10px;background:#d9ff3b;color:#080807;border:2px solid #080807;font-weight:900;cursor:pointer;">Lock Potato 64px (32c)</button>' +
      '<button type="button" data-cap="pi" style="padding:7px 10px;background:#c5b66e;color:#080807;border:2px solid #080807;font-weight:900;cursor:pointer;">Lock Pi Low</button>' +
      '<button type="button" data-cap="mid" style="padding:7px 10px;background:#21cbc2;color:#080807;border:2px solid #080807;font-weight:900;cursor:pointer;">Lock Mid</button>' +
      '<button type="button" data-cap="full" style="padding:7px 10px;background:#f2ede2;color:#080807;border:2px solid #080807;font-weight:900;cursor:pointer;">Lock Full</button>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:10px;color:#ccc;">' +
      rawBtn +
      '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="rpt-save-cap" checked /> Save &amp; lock on this device</label>' +
      '</div>' +
      '<div id="rpt-boot-status" style="margin-top:8px;color:#21cbc2;font-size:10px;font-weight:900;"></div>';

    ov.appendChild(card);
    document.body.appendChild(ov);

    var btns = card.querySelectorAll("[data-cap]");
    btns.forEach(function (b) {
      b.onclick = function () {
        var cid = b.getAttribute("data-cap");
        var rem = card.querySelector("#rpt-save-cap");
        if (rem && rem.checked) {
          saveCapKeys(cid);
        }
        var next = cloneProfile(cid);
        next.locked = !!(rem && rem.checked);
        next.diag = p.diag;
        applyCapGlobals(next);
        btns.forEach(function (x) { x.disabled = true; });
        var st = card.querySelector("#rpt-boot-status");
        if (st) st.textContent = "Booting " + next.label + "...";
        onLaunch(next, function () { ov.remove(); });
      };
    });
  }

  window.RPTBoot = {
    PROFILES: PROFILES,
    getProfile: function () { return window.RPT_BOOT_PROFILE; },
    lockAndReload: function (tierId) {
      if (!PROFILES[tierId]) return;
      saveCapKeys(tierId);
      window.location.replace(window.location.pathname);
    },
    resetAndReload: function () {
      clearCapKeys();
      window.location.replace(window.location.pathname);
    },
    start: function () {
      var p = window.RPT_BOOT_PROFILE;
      var run = function (chosen, done) { loadScriptsForProfile(chosen, done); };
      // If user already locked a setting (or desktop Full), boot straight in with zero friction!
      if (p.locked || (p.id === "full" && !p.diag.inIframe)) {
        run(p);
      } else {
        buildGate(p, run);
      }
    }
  };
})();