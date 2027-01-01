#!/usr/bin/env python3
"""tools/fix_ai_control_bug.py
Fixes the bug where startMatch() wiped autoCrawl = false and handed AI squad control back to the player.
Also verifies m-screen / startScreensaver is intact and logs active AI mode into LOG.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "games" / "radiopunk-tactics" / "tactics.js"


def main() -> None:
    if not JS.exists():
        raise SystemExit(f"Missing {JS}")

    bak = JS.with_suffix(".js.aictrl.bak")
    if not bak.exists():
        shutil.copy2(JS, bak)

    t = JS.read_text(encoding="utf-8")

    # 1. Allow stopAllBackgroundLoops(keepAutoCrawl) so startMatch keeps AI Auto-Runner active!
    old_stop = """  function stopAllBackgroundLoops() {
    clearTimers();
    if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    autoCrawl = false;
    liveSim = null;
  }"""
    new_stop = """  function stopAllBackgroundLoops(keepAutoCrawl) {
    clearTimers();
    if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    if (mpTimerInterval) { clearInterval(mpTimerInterval); mpTimerInterval = null; }
    if (!keepAutoCrawl) autoCrawl = false;
    liveSim = null;
  }"""
    if old_stop in t:
        t = t.replace(old_stop, new_stop, 1)
        print("[ok]   updated stopAllBackgroundLoops(keepAutoCrawl)")
    elif "function stopAllBackgroundLoops(keepAutoCrawl)" in t:
        print("[skip] stopAllBackgroundLoops(keepAutoCrawl) already updated")
    else:
        print("[warn] stopAllBackgroundLoops anchor not found")

    # 2. Preserve autoCrawl when startMatch() launches a crawl battle, and explicitly re-arm AI turn!
    old_sm = "    matchId++; stopAllBackgroundLoops(); purgeUnusedCaches(); squadComms = {};"
    new_sm = '    const _keepAuto = (newMode === "crawl") && autoCrawl;\n    matchId++; stopAllBackgroundLoops(_keepAuto); purgeUnusedCaches(); squadComms = {};'
    if old_sm in t:
        t = t.replace(old_sm, new_sm, 1)
        print("[ok]   startMatch() now preserves autoCrawl for AI Auto-Runner battles")
    elif "const _keepAuto =" in t:
        print("[skip] startMatch() already preserves autoCrawl")
    else:
        print("[warn] startMatch() anchor not found")

    # 3. Guarantee m-screen button click & startScreensaver actually exist and log mode start
    has_ss = "const startScreensaver =" in t
    has_mbtn = 'document.getElementById("m-screen").onclick = startScreensaver;' in t
    print(f"[check] startScreensaver defined: {has_ss}")
    print(f"[check] m-screen onclick wired:   {has_mbtn}")
    if has_ss and not has_mbtn:
        anchor = 'document.getElementById("m-tut").onclick ='
        if anchor in t:
            t = t.replace(anchor, 'document.getElementById("m-screen").onclick = startScreensaver;\n  ' + anchor, 1)
            print("[fix]  re-wired missing m-screen onclick handler")

    # 4. Log AI takeover start so you can verify immediately in LOG
    old_q = "    if (isSpectating()) queueNextAiUnit(0);"
    new_q = '    if (isSpectating()) { dbgLog("INFO", `AI mode active (mode=${mode}, autoCrawl=${autoCrawl})`); queueNextAiUnit(0); }'
    if old_q in t:
        t = t.replace(old_q, new_q, 1)
        print("[ok]   added AI mode confirmation line in LOG")

    # 5. Also ensure Auto-Runner buttons clear any stale menu lock and always turn autoCrawl = true
    for old_b, new_b, lbl in [
        (
            'document.getElementById("wc-auto-new").onclick = () => newCrawl(document.getElementById("wc-fac").value, true);',
            'document.getElementById("wc-auto-new").onclick = () => { autoCrawl = true; newCrawl(document.getElementById("wc-fac").value, true); };',
            "wc-auto-new",
        ),
        (
            'document.getElementById("btn-sim-autorun").onclick = () => newCrawl(pick(FACTIONS).id, true);',
            'document.getElementById("btn-sim-autorun").onclick = () => { autoCrawl = true; newCrawl(pick(FACTIONS).id, true); };',
            "btn-sim-autorun",
        ),
    ]:
        if old_b in t:
            t = t.replace(old_b, new_b, 1)
            print(f"[ok]   explicitly armed autoCrawl=true on {lbl}")

    JS.write_text(t, encoding="utf-8")

    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS] node --check games/radiopunk-tactics/tactics.js -> ZERO ERRORS")
        else:
            print(f"[FAIL] node --check:\n{res.stderr}")
    except FileNotFoundError:
        pass


if __name__ == "__main__":
    main()