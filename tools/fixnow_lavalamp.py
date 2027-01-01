#!/usr/bin/env python3
"""tools/enable_pi_lavalamp.py
Unlocks Screensaver, Auto-Runner, and AFK Screensaver on Pi & Potato modes
so the Raspberry Pi can run Radiopunk Tactics as a desk lava-lamp decoration
while keeping all RAM protections (lazy load, no WebGL, Skirmish cap, 1x1 decals, cache purge) intact.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
BP = DIR / "js" / "boot_probe.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".lava.bak")
    if not b.exists():
        shutil.copy2(fp, b)


def main() -> None:
    if not BP.exists():
        raise SystemExit(f"Missing {BP}")

    bak(BP)
    bp_txt = BP.read_text(encoding="utf-8")
    n_auto = bp_txt.count("allowAutorun: false")
    n_afk = bp_txt.count("allowAfkScreensaver: false")
    bp_txt = bp_txt.replace("allowAutorun: false", "allowAutorun: true")
    bp_txt = bp_txt.replace("allowAfkScreensaver: false", "allowAfkScreensaver: true")
    BP.write_text(bp_txt, encoding="utf-8")
    print(f"[ok]   boot_probe.js: unlocked allowAutorun ({n_auto} profile(s)) & allowAfkScreensaver ({n_afk} profile(s))")

    # Keep Screensaver brisk on Pi/Potato (2 to 3 squads max instead of 4-way slog)
    if JS.exists():
        bak(JS)
        js_txt = JS.read_text(encoding="utf-8")
        old_ss = 'const startScreensaver = () => startMatch("screen", pick(Object.keys(BIOMES)), Math.random() < 0.5 ? 1 : (Math.random() < 0.7 ? 0 : 2), 2 + ((Math.random() * 3) | 0), null, null);'
        new_ss = 'const startScreensaver = () => startMatch("screen", pick(Object.keys(BIOMES)), (BOOT && BOOT.capTier >= 2) ? 0 : (Math.random() < 0.5 ? 1 : (Math.random() < 0.7 ? 0 : 2)), (BOOT && BOOT.capTier >= 2) ? (2 + ((Math.random() * 2) | 0)) : (2 + ((Math.random() * 3) | 0)), null, null);'
        if old_ss in js_txt:
            js_txt = js_txt.replace(old_ss, new_ss, 1)
            JS.write_text(js_txt, encoding="utf-8")
            print("[ok]   tactics.js: Screensaver uses Skirmish + 2-3 squads on Pi/Potato for brisk lava-lamp loops")
        else:
            print("[skip] tactics.js: startScreensaver already updated or differed")

    for fp in (BP, JS):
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

    print("\nDONE! Push to GitHub, pull on the Pi, and hard-refresh. Screensaver & Auto-Runner are unlocked.")


if __name__ == "__main__":
    main()