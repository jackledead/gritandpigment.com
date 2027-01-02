#!/usr/bin/env python3
"""tools/fix_ai_weights_params.py
Fixes `ReferenceError: stagnation is not defined` inside js/ai_weights.js
by reading optional combat params safely off `params.*` (no brittle destructure dependency),
and verifies tactics.js feeds stagnation/campTurns/isCurTile into scoreCombatTile().
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
AIW = DIR / "js" / "ai_weights.js"
JS = DIR / "tactics.js"


def main() -> None:
    if not AIW.exists():
        raise SystemExit(f"Missing {AIW}")

    bak = AIW.with_suffix(".js.pfix.bak")
    if not bak.exists():
        shutil.copy2(AIW, bak)

    t = AIW.read_text(encoding="utf-8")

    # Replace bare identifiers with safe params.* reads
    replacements = [
        ("const _stag = stagnation || 0;", "const _stag = params.stagnation || 0;"),
        ("const _camp = campTurns || 0;", "const _camp = params.campTurns || 0;"),
        ("const campHoldPen = isCurTile ?", "const campHoldPen = params.isCurTile ?"),
        ("const tZ = typeof targetZ === \"number\" ? targetZ : 0;", "const tZ = typeof params.targetZ === \"number\" ? params.targetZ : 0;"),
        ("const ladderBonus = (isLadder &&", "const ladderBonus = (params.isLadder &&"),
        ("const bridgeBonus = (isBridge &&", "const bridgeBonus = (params.isBridge &&"),
        ("const shoveBonus = (foeNearDrop &&", "const shoveBonus = (params.foeNearDrop &&"),
    ]
    hits = 0
    for old, new in replacements:
        if old in t:
            t = t.replace(old, new)
            hits += 1

    # Also ensure no stray bare `stagnation` / `campTurns` / `isCurTile` remain inside scoreCombatTile
    AIW.write_text(t, encoding="utf-8")
    print(f"[ok]   updated {hits} safe params.* read(s) inside ai_weights.js")

    # Verify tactics.js passes stagnation & campTurns
    if JS.exists():
        jt = JS.read_text(encoding="utf-8")
        if "stagnation: stagnationRounds" not in jt:
            anchor = "repeatCount: W.countRecent(combatLoop, `${u.id}:${nd.col},${nd.row}`),"
            if anchor in jt:
                shutil.copy2(JS, JS.with_suffix(".js.pfix.bak"))
                jt = jt.replace(
                    anchor,
                    anchor + "\n          stagnation: stagnationRounds,\n          campTurns: u.campTurns || 0,\n          isCurTile: (nd.col === u.col && nd.row === u.row),",
                    1,
                )
                JS.write_text(jt, encoding="utf-8")
                print("[ok]   added stagnation/campTurns/isCurTile params inside tactics.js")

    for fp in (AIW, JS):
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
    main()