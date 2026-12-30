#!/usr/bin/env python3
"""tools/patch_tactics_v5.py — Crawl pacing balance, 18 HP exploding cars, Auto-Runner auto-reroll, 60s Game Over bounce & 3m AFK Screensaver hijack."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
JS = DIR / "tactics.js"
PR = DIR / "js" / "props_webgl.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v5.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak] {b.relative_to(ROOT)}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def patch_props() -> None:
    bak(PR)
    t = PR.read_text(encoding="utf-8")
    t = patch(t, "hp: 18,", "hp: 28,", "hp: 18,", "props_webgl: car HP 28 -> 18 so stray hits pop wrecks")
    PR.write_text(t, encoding="utf-8")


def patch_js() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Tone down Lone Boss Chi slightly (2.15x -> 1.75x) + soften early non-gauntlet World Crawl enemies
    t = patch(
        t,
        "u.maxHp * 1.75",
        "if (cnt === 1) { u.maxHp = Math.round(u.maxHp * 2.15); u.hp = u.maxHp; u.skill += 3; u.ac += 2;",
        "if (cnt === 1) { u.maxHp = Math.round(u.maxHp * 1.75); u.hp = u.maxHp; u.skill += 2; u.ac += 1;",
        "js: soften Lone Boss Chi (2.15x -> 1.75x)",
    )
    t = patch(
        t,
        "/* crawl enemy pacing */",
        "if (!customList) applyChiBalance(u, count);",
        """if (!customList) {
        applyChiBalance(u, count);
        /* crawl enemy pacing */
        if (mode === "crawl" && crawl && !activeGauntlet && side > 0) {
          const dm = crawl.day <= 3 ? 0.76 : 0.88;
          u.maxHp = Math.max(12, Math.round(u.maxHp * dm));
          u.hp = u.maxHp;
        }
      }""",
        "js: soften non-gauntlet Crawl enemies (0.76x D1-3, 0.88x D4+)",
    )

    # 2. Replace triggerGameOver: Auto-Runner auto-rerolls forever; Human gets 60s -> Screensaver!
    old_go = '''  function triggerGameOver(msg) {
    autoCrawl = false; clearTimers(); if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    closeAllOverlays();
    logWorld(`GAME OVER: ${msg}`);
    document.getElementById("go-msg").textContent = msg;
    document.getElementById("gameover-ov").classList.remove("hidden");
  }'''
    new_go = '''  let goAutoTimer = null;
  function clearGoTimer() {
    if (goAutoTimer) { clearTimeout(goAutoTimer); goAutoTimer = null; }
  }
  function triggerGameOver(msg) {
    clearTimers(); clearGoTimer();
    if (autoCrawlTimer) { clearTimeout(autoCrawlTimer); autoCrawlTimer = null; }
    logWorld(`GAME OVER: ${msg}`);
    if (autoCrawl) {
      document.getElementById("wc-msg").textContent = `${msg} Rolling fresh AI squad in 3s...`;
      pushFeed(`Auto-Runner wiped — rolling new squad...`, "#d82d22");
      closeAllOverlays();
      document.getElementById("world-ov").classList.remove("hidden");
      autoCrawlTimer = setTimeout(() => {
        if (autoCrawl) newCrawl(pick(FACTIONS).id, true);
      }, 3200);
      return;
    }
    closeAllOverlays();
    document.getElementById("go-msg").textContent = `${msg} Returning to Screensaver in 60s if idle.`;
    document.getElementById("gameover-ov").classList.remove("hidden");
    goAutoTimer = setTimeout(() => {
      const stillOpen = !document.getElementById("gameover-ov").classList.contains("hidden");
      if (stillOpen) {
        pushFeed("Idle on Game Over 60s — throwing squads into the Cone.", "#c5b66e");
        startScreensaver();
      }
    }, 60000);
  }'''
    t = patch(t, "let goAutoTimer = null;", old_go, new_go, "js: Auto-Runner auto-reroll + 60s Game Over bounce")

    # 3. Cancel Game Over timer on manual New/Load clicks
    t = patch(
        t,
        'clearGoTimer(); newCrawl(',
        'document.getElementById("go-new")?.addEventListener("click", () => newCrawl(',
        'document.getElementById("go-new")?.addEventListener("click", () => { clearGoTimer(); newCrawl(',
        "js: go-new clears timer step 1",
    )
    t = patch(
        t,
        'document.getElementById("wc-fac").value, false)); });',
        'clearGoTimer(); newCrawl(document.getElementById("wc-fac").value, false));',
        'clearGoTimer(); newCrawl(document.getElementById("wc-fac").value, false); });',
        "js: go-new clears timer step 2",
    )
    t = patch(
        t,
        'clearGoTimer(); const s = loadCrawl();',
        'document.getElementById("go-load")?.addEventListener("click", () => { const s = loadCrawl();',
        'document.getElementById("go-load")?.addEventListener("click", () => { clearGoTimer(); const s = loadCrawl();',
        "js: go-load clears timer",
    )

    # 4. Global 3-minute (180s) AFK Screensaver Hijack (never hijacks MP, sims, or active spectating!)
    afk_block = '''
  // ---------- 3-MINUTE AFK SCREENSAVER HIJACK ----------
  let lastUserInputMs = performance.now();
  const markUserActive = () => { lastUserInputMs = performance.now(); };
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, markUserActive, { passive: true });
  });
  setInterval(() => {
    if (simActive || liveSim) return;
    if (mode === "net" || mode === "screen" || (mode === "crawl" && autoCrawl)) return;
    const simOpen = !document.getElementById("sim-ov").classList.contains("hidden");
    if (simOpen) return;
    if (performance.now() - lastUserInputMs >= 180000) {
      lastUserInputMs = performance.now();
      clearGoTimer();
      pushFeed("AFK 3m detected — running Screensaver AI battle.", "#c5b66e");
      startScreensaver();
    }
  }, 5000);
'''
    t = patch(t, "let lastUserInputMs =", "  if (P) P.preloadPropAssets(() => { markDirty(); });", afk_block + "\n  if (P) P.preloadPropAssets(() => { markDirty(); });", "js: 3m AFK Screensaver hijack")

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    patch_props()
    patch_js()
    print("\nDONE! Ctrl+Shift+R and run a fresh 10-Campaign World Sim + 10-Battle Sim!")