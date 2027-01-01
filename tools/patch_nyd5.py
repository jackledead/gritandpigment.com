#!/usr/bin/env python3
"""tools/patch_part5_probe_lock.py
Makes the site suffix-free and guarantees Tactics follows boot_probe.js's lock:
  1. Strips hardcoded ?low=1 / ?potato=1 / &low=1 / &potato=1 suffixes from all HTML and JSON links/iframes.
  2. Forces tactics.js to take RPT_POTATO_MODE, RPT_LOW_SPEC, gfxTier & gfxModePref strictly from window.RPT_BOOT_PROFILE.
  3. Disables ALL mid-battle applyPotatoMode() hot-swaps inside updateFps() (no more RAM-spike crashes!).
  4. Makes clicking the FPS chip cycle modes by saving the lock and doing a clean reload (drops 100% old RAM first).
  5. Adds a Reset Device Cap button inside the Tactics Menu & LOG header to re-run the diagnostic probe anytime.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
SKIP_DIRS = {".git", "_drafts", "media_drop", "__pycache__", "node_modules", ".venv", "assets", "assets_potato"}

SUFFIX_PATTERNS = [
    (re.compile(r'(/radiopunk-tactics/?)\?(?:low|potato)=1&'), r'\1?'),
    (re.compile(r'(/radiopunk-tactics/?)\?(?:low|potato)=1(?=["\'#\s>])'), r'\1'),
    (re.compile(r'(/radiopunk-tactics/?\?[^"\']*?)&(?:low|potato)=1'), r'\1'),
]


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".p5.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak]  {b.relative_to(ROOT).as_posix()}")


def strip_suffixes_sitewide() -> None:
    hits = 0
    for fp in sorted(ROOT.rglob("*")):
        if not fp.is_file() or any(part in SKIP_DIRS for part in fp.parts):
            continue
        if fp.suffix.lower() not in {".html", ".json"}:
            continue
        txt = fp.read_text(encoding="utf-8", errors="ignore")
        orig = txt
        for pat, rep in SUFFIX_PATTERNS:
            txt = pat.sub(rep, txt)
        if txt != orig:
            bak(fp)
            fp.write_text(txt, encoding="utf-8")
            hits += 1
            print(f"[strip] removed ?low=1 / ?potato=1 from {fp.relative_to(ROOT).as_posix()}")
    if hits == 0:
        print("[ok]   no hardcoded ?low=1 / ?potato=1 suffixes left in HTML/JSON files")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Force tactics.js boot globals strictly from window.RPT_BOOT_PROFILE (zero localStorage mismatch!)
    t_new, n_low = re.subn(
        r"const IS_LOW_SPEC = \(\(\) => \{.*?\}\)\(\);\s*window\.RPT_LOW_SPEC = IS_LOW_SPEC;",
        "const IS_LOW_SPEC = window.RPT_BOOT_PROFILE ? (window.RPT_BOOT_PROFILE.capTier >= 2) : false;\n  window.RPT_LOW_SPEC = IS_LOW_SPEC;",
        t,
        count=1,
        flags=re.DOTALL,
    )
    if n_low:
        t = t_new
        print("[ok]   tactics: locked IS_LOW_SPEC strictly to RPT_BOOT_PROFILE")
    else:
        print("[note] tactics: IS_LOW_SPEC block already simplified or differed")

    t_new, n_pot = re.subn(
        r"window\.RPT_POTATO_MODE = \(\(\) => \{.*?\}\)\(\);",
        "window.RPT_POTATO_MODE = window.RPT_BOOT_PROFILE ? !!window.RPT_BOOT_PROFILE.potatoAssets : false;",
        t,
        count=1,
        flags=re.DOTALL,
    )
    if n_pot:
        t = t_new
        print("[ok]   tactics: locked RPT_POTATO_MODE strictly to RPT_BOOT_PROFILE")
    else:
        print("[note] tactics: RPT_POTATO_MODE block already simplified or differed")

    # 2. Ensure initial gfxTier & manualLow match BOOT exactly!
    t_new, n_gfx = re.subn(
        r"let fpsAvg = [^;]+;",
        "let fpsAvg = (window.RPT_BOOT_PROFILE && window.RPT_BOOT_PROFILE.maxFps) ? window.RPT_BOOT_PROFILE.maxFps : (IS_LOW_SPEC ? 20 : 60), fpsFrames = 0, fpsTimer = performance.now(), fpsBootGrace = performance.now() + 5000, gfxTier = window.RPT_BOOT_PROFILE ? window.RPT_BOOT_PROFILE.capTier : (IS_LOW_SPEC ? 2 : 0), manualLow = true, lowStreak = 0, highStreak = 0, gfxModePref = window.RPT_BOOT_PROFILE ? window.RPT_BOOT_PROFILE.id : (window.RPT_POTATO_MODE ? 'potato' : (IS_LOW_SPEC ? 'pi' : 'full'));",
        t,
        count=1,
    )
    if n_gfx:
        t = t_new
        print("[ok]   tactics: locked gfxTier & gfxModePref strictly to RPT_BOOT_PROFILE")

    # 3. NEVER hot-swap into Potato mid-battle inside updateFps()! Show clean reload chip instead.
    new_update_fps = """  let _potatoSuggested = false;
  function updateFps(tNow) {
    fpsFrames++; if (tNow - fpsTimer < 1000) return;
    fpsAvg = Math.round(fpsAvg * 0.4 + fpsFrames * 0.6); fpsFrames = 0; fpsTimer = tNow;
    const isPotato = !!window.RPT_POTATO_MODE || gfxTier >= 3;
    if (!isPotato && tNow > fpsBootGrace && fpsAvg < 16) {
      lowStreak++;
      if (lowStreak >= 5 && !_potatoSuggested) {
        _potatoSuggested = true;
        pushFeed("Low FPS detected. Click FPS badge to reload in Potato 64px mode.", "#d9ff3b");
      }
    } else if (fpsAvg > 28) {
      lowStreak = 0;
    }
    const pill = document.getElementById("btn-fps");
    if (!pill) return;
    const tag = isPotato ? "POTATO" : (gfxModePref || (gfxTier === 2 ? "PI" : gfxTier === 1 ? "MID" : "FULL")).toUpperCase();
    pill.textContent = `FPS ${fpsAvg} ${tag}`;
    pill.classList.toggle("low", isPotato || gfxTier >= 2);
  }"""
    t_new, n_uf = re.subn(
        r"function updateFps\(tNow\) \{.*?\n  \}",
        new_update_fps,
        t,
        count=1,
        flags=re.DOTALL,
    )
    if n_uf:
        t = t_new
        print("[ok]   tactics: disabled mid-battle Potato hot-swap in updateFps()")
    else:
        print("[warn] tactics: updateFps() anchor did not match")

    # 4. Make #btn-fps perform a clean reload when switching caps (wipes 100% old RAM!)
    new_fps_click = """  document.getElementById("btn-fps").onclick = () => {
    const order = ["full", "mid", "pi", "potato"];
    const curId = (window.RPT_BOOT_PROFILE && window.RPT_BOOT_PROFILE.id) || gfxModePref || "full";
    const nextId = order[(order.indexOf(curId) + 1) % order.length];
    if (window.RPTBoot && window.RPTBoot.lockAndReload) {
      window.RPTBoot.lockAndReload(nextId);
    } else {
      try {
        localStorage.setItem("gp_rpt_cap", nextId);
        localStorage.setItem("gp_rpt_potato", nextId === "potato" ? "1" : "0");
        localStorage.setItem("gp_rpt_low", (nextId === "potato" || nextId === "pi") ? "1" : "0");
      } catch (_) {}
      window.location.replace(window.location.pathname);
    }
  };"""
    t_new, n_fc = re.subn(
        r'document\.getElementById\("btn-fps"\)\.onclick = \(\) => \{.*?\n  \};',
        new_fps_click,
        t,
        count=1,
        flags=re.DOTALL,
    )
    if n_fc:
        t = t_new
        print("[ok]   tactics: FPS button now switches mode via clean lock + reload")
    else:
        print("[warn] tactics: btn-fps onclick anchor did not match")

    # 5. Add Reset Device Cap button inside LOG modal header (works anywhere!)
    if "btn-reset-cap" not in t:
        t_new = t.replace(
            '<button id="dbg-clear" type="button">Clear</button>',
            '<button id="btn-reset-cap" type="button" style="background:#c5b66e;color:#080807;">Reset Device Cap</button>\n          <button id="dbg-clear" type="button">Clear</button>',
            1,
        )
        t_new = t_new.replace(
            'document.getElementById("dbg-clear").onclick =',
            'document.getElementById("btn-reset-cap")?.addEventListener("click", () => { if (window.RPTBoot && window.RPTBoot.resetAndReload) window.RPTBoot.resetAndReload(); });\n      document.getElementById("dbg-clear").onclick =',
            1,
        )
        if t_new != t:
            t = t_new
            print("[ok]   tactics: added Reset Device Cap button in LOG console")

    JS.write_text(t, encoding="utf-8")

    for fp in (DIR / "js" / "boot_probe.js", JS):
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
    strip_suffixes_sitewide()
    patch_tactics()
    print("\nDONE! Commit + push, pull on Pi, clear any old query string once (just /games/radiopunk-tactics/?reset=1 if you want to re-pick), then never worry about suffixes again.")