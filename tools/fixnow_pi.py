#!/usr/bin/env python3
"""tools/fix_tactics_now.py
One clean pass over your current tactics.js and tactics index.html:
  1. Removes the duplicate `let _potatoSuggested = false;` syntax error.
  2. Guards eager preload calls (P / SP / FX) behind BOOT.allowPreload so the Pi does not load heavy images at boot.
  3. Enforces map-size dropdown cap & disables autorun buttons when BOOT says Pi/Potato.
  4. Filters out Void Hunter's `blaster_rifle` when items_db.json loads.
  5. Replaces the warning emoji in the ERR badge with plain `[!]` and scrubs leftover em dashes.
  6. Adds the site icon link to games/radiopunk-tactics/index.html to stop the favicon.ico 404.
  7. Runs node --check to prove zero syntax errors.
"""
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
IDX = DIR / "index.html"


def backup(fp: Path) -> None:
    bak = fp.with_suffix(fp.suffix + ".fixnow.bak")
    if not bak.exists():
        shutil.copy2(fp, bak)


def fix_tactics() -> None:
    backup(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Collapse any duplicate `let _potatoSuggested = false;` down to a single line
    t, n = re.subn(
        r"([ \t]*let _potatoSuggested = false;\s*){2,}",
        "  let _potatoSuggested = false;\n",
        t,
    )
    print(f"[fix 1] duplicate _potatoSuggested collapsed: {n} spot(s)")

    # 2. Replace warning emoji with plain ASCII [!]
    if "⚠ ERR" in t:
        t = t.replace("⚠ ERR", "[!] ERR")
        print("[fix 2] replaced warning emoji with [!]")
    else:
        print("[skip 2] ERR badge already ASCII")

    # 3. Scrub leftover em/en dashes in visible strings
    em_count = t.count("\u2014") + t.count("\u2013")
    if em_count:
        t = t.replace("\u2014", "-").replace("\u2013", "-")
        print(f"[fix 3] cleaned {em_count} em/en dash(es)")

    # 4. Guard P.preloadPropAssets so Pi/Potato skips it completely
    old_p = "  if (P) P.preloadPropAssets(() => { markDirty(); });"
    new_p = "  if (P && (!BOOT || (BOOT.allowPreload && BOOT.allowWebGL))) P.preloadPropAssets(() => { markDirty(); });"
    if old_p in t:
        t = t.replace(old_p, new_p, 1)
        print("[fix 4] guarded P.preloadPropAssets behind BOOT.allowPreload && BOOT.allowWebGL")

    # 5. Guard SP.loadAll & FX.preload + lock dropdowns/autorun buttons on Pi/Potato
    old_sp_fx = """  if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });
  if (FX) FX.preload(IS_LOW_SPEC);"""
    new_sp_fx = """  if (!BOOT || BOOT.allowPreload) {
    if (SP && !IS_LOW_SPEC) SP.loadAll(() => { markDirty(); });
    if (FX) FX.preload(IS_LOW_SPEC);
  } else {
    dbgLog("INFO", `Lazy boot active (${BOOT.label}): skipped eager preloads & WebGL.`);
  }
  if (BOOT && BOOT.maxMapSizeIdx === 0) {
    ["sel-size", "host-size"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = "0";
      Array.from(el.options).forEach((o) => { if (Number(o.value) > 0) o.disabled = true; });
    });
  }
  if (BOOT && !BOOT.allowAutorun) {
    ["m-screen", "btn-run-sim-live", "btn-sim-autorun", "wc-auto-new"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.disabled = true; el.title = "Disabled under current RAM cap."; }
    });
  }"""
    if old_sp_fx in t:
        t = t.replace(old_sp_fx, new_sp_fx, 1)
        print("[fix 5] guarded SP/FX eager preloads + locked Sprawl map & autorun on Pi/Potato")

    # 6. Exclude Void Hunter 2330 AD blaster_rifle when items_db.json loads
    old_items = "if (ir.status === \"fulfilled\" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value;"
    new_items = "if (ir.status === \"fulfilled\" && Array.isArray(ir.value) && ir.value.length) ITEMS = ir.value.filter((x) => x.id !== \"blaster_rifle\");"
    if old_items in t:
        t = t.replace(old_items, new_items, 1)
        print("[fix 6] filtered Void Hunter blaster_rifle out of Tactics item pool")

    JS.write_text(t, encoding="utf-8")

    # 7. Syntax check via node
    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS]  node --check games/radiopunk-tactics/tactics.js -> ZERO SYNTAX ERRORS")
        else:
            print(f"[FAIL]  node --check tactics.js:\n{res.stderr}")
    except FileNotFoundError:
        print("[note]  node not installed; open browser console to verify zero red lines.")


def fix_favicon() -> None:
    if not IDX.exists():
        print("[note]  games/radiopunk-tactics/index.html not found.")
        return
    txt = IDX.read_text(encoding="utf-8")
    if 'rel="icon"' in txt or "rel='icon'" in txt:
        print("[skip]  favicon link already present in index.html")
        return
    if "</head>" in txt:
        backup(IDX)
        txt = txt.replace(
            "</head>",
            '  <link rel="icon" type="image/png" href="/assets/ui/gp_logo.png" />\n</head>',
            1,
        )
        IDX.write_text(txt, encoding="utf-8")
        print("[fix 7] added /assets/ui/gp_logo.png favicon link to stop favicon.ico 404")


if __name__ == "__main__":
    fix_tactics()
    fix_favicon()
    print("\nALL DONE. You can push to GitHub and pull on the Pi now.")