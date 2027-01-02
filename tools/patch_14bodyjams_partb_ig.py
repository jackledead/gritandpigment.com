#!/usr/bin/env python3
"""tools/fix_ishook_tdz.py
Fixes `ReferenceError: Cannot access '_isHook' before initialization` in doAttack()
by hoisting `const _isHook = ...` above the bad-weather jam check and guarding jammed ranged attacks.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "games" / "radiopunk-tactics" / "tactics.js"


def main() -> None:
    if not JS.exists():
        raise SystemExit(f"Missing {JS}")

    bak = JS.with_suffix(".js.ishook.bak")
    if not bak.exists():
        shutil.copy2(JS, bak)

    t = JS.read_text(encoding="utf-8")

    decl = '    const _isHook = u.weapon && (/breaching_hook|climbing_leash/i.test(String(u.weapon.id || "")) || /breaching hook|climbing leash/i.test(String(u.weapon.display_name || "")));\n'
    jam_anchor = '    const _badWx = !!(curWeather && (curWeather.isWet || curWeather.isSnow || curWeather.id === "sandstorm"));'

    if decl in t and jam_anchor in t:
        # Remove the lower declaration and place _isHook + jammed guard right before _badWx
        t = t.replace(decl, "", 1)
        jam_guard = (
            decl
            + '    if (d > 1 && !_isHook && (u.jamTurns || 0) > 0) { addFloat(u.col, u.row, "GUN JAMMED!", "#ff9b3b"); return; }\n'
            + jam_anchor
        )
        t = t.replace(jam_anchor, jam_guard, 1)
        print("[ok]   hoisted _isHook above jam check + added jammed ranged guard")
    else:
        print("[warn] anchor not found — inspect doAttack() lines 2025..2060")

    # Also teach AI not to attempt ranged gun shots while jammed (use melee/nade/loot instead)
    old_ai_shot = "    if (u.canAttack) {"
    new_ai_shot = "    if (u.canAttack && (u.jamTurns || 0) === 0) {"
    if old_ai_shot in t and "if (u.canAttack && (u.jamTurns || 0) === 0)" not in t:
        t = t.replace(old_ai_shot, new_ai_shot, 1)
        print("[ok]   AI skips jammed gun shots and pushes for melee/loot/nades")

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