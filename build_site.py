#!/usr/bin/env python3
"""build_site.py — Additive static builder for gritandpigment.com + Cross-Era Item Ledger (/items/)."""
import ast, json, shutil, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
IMAGE_EXTS = {".png", ".webp", ".jpg", ".jpeg"}

def read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default
    except Exception as err:
        print(f"[warn] Could not read {path.name}: {err}")
        return default

def write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2), encoding="utf-8")
    print(f"[wrote]   {path.relative_to(ROOT).as_posix()}")

def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    print(f"[wrote]   {path.relative_to(ROOT).as_posix()}")

def ensure_gitignore() -> None:
    gi = ROOT / ".gitignore"
    need = ["_drafts/", "media_drop/", ".env", "*.bak"]
    existing = gi.read_text(encoding="utf-8").splitlines() if gi.exists() else []
    added = [r for r in need if r not in existing]
    if added:
        gi.write_text("\n".join(existing + added).strip() + "\n", encoding="utf-8")
        print(f"[updated] .gitignore (+{len(added)} rule(s))")

def build_gifs_and_tileables() -> None:
    gif_dir = ROOT / "assets" / "media" / "gifs"
    gifs = []
    if gif_dir.exists():
        gifs = [
            "/assets/media/gifs/" + urllib.parse.quote(p.name)
            for p in sorted(gif_dir.iterdir())
            if p.is_file() and p.suffix.lower() == ".gif"
        ]
    write_json(DATA / "gifs.json", gifs)

    tile_dir = ROOT / "assets" / "tileables"
    tiles = []
    if tile_dir.exists():
        tiles = [
            "/assets/tileables/" + urllib.parse.quote(p.name)
            for p in sorted(tile_dir.iterdir())
            if p.is_file() and p.suffix.lower() in IMAGE_EXTS
        ]
    write_json(DATA / "tileables.json", tiles)

def build_python_shenanigans() -> None:
    drop = ROOT / "python_drop"
    pub_dir = ROOT / "shenanigans" / "files"
    out = []
    if drop.exists():
        for pyf in sorted(drop.glob("*.py")):
            src = pyf.read_text(encoding="utf-8", errors="ignore")
            imports, classes, funcs, doc = [], [], [], ""
            try:
                tree = ast.parse(src)
                doc = (ast.get_docstring(tree) or "").strip().splitlines()[0] if ast.get_docstring(tree) else ""
                for node in ast.walk(tree):
                    if isinstance(node, ast.Import):
                        imports.extend(a.name for a in node.names)
                    elif isinstance(node, ast.ImportFrom) and node.module:
                        imports.append(node.module)
                    elif isinstance(node, ast.ClassDef):
                        classes.append(node.name)
                    elif isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
                        funcs.append(node.name)
            except SyntaxError:
                pass
            pub_dir.mkdir(parents=True, exist_ok=True)
            shutil.copy2(pyf, pub_dir / pyf.name)
            out.append({
                "file": pyf.name,
                "summary": doc or "Shareable Python experiment.",
                "imports": sorted(set(imports))[:8],
                "classes": sorted(set(classes))[:8],
                "functions": sorted(set(funcs))[:8],
                "download_url": f"/shenanigans/files/{urllib.parse.quote(pyf.name)}",
            })
    write_json(DATA / "python_shenanigans.json", out)

def merge_ai_manifest() -> None:
    ai_map = read_json(DATA / "ai_media_manifest.json", {})
    if not ai_map:
        return
    sp = DATA / "sorted_media.json"
    if sp.exists():
        items = read_json(sp, [])
        for it in items:
            ai = (ai_map.get(it.get("image", "")) or {}).get("ai", {})
            if not ai:
                continue
            for src_k, dst_k in (("title", "title"), ("caption", "body"), ("kind", "kind"), ("bucket", "bucket"), ("tags", "tags"), ("lore_era", "lore_era")):
                if ai.get(src_k):
                    it[dst_k] = ai[src_k]
            if ai.get("lore_year") is not None:
                it["lore_year"] = ai["lore_year"]
            if ai.get("nsfw_guess"):
                it["nsfw"] = True
        write_json(sp, items)

    hp = ROOT / "hub" / "manifest.json"
    if hp.exists():
        hub = read_json(hp, {"art_pics": []})
        for p in hub.get("art_pics", []):
            ai = (ai_map.get(p.get("path", "")) or {}).get("ai", {})
            if not ai:
                continue
            if ai.get("title"): p["name"] = ai["title"]
            if ai.get("caption"): p["note"] = ai["caption"]
            if ai.get("tags"): p["tags"] = ai["tags"]
            if ai.get("lore_year") is not None: p["lore_year"] = ai["lore_year"]
            if ai.get("lore_era"): p["lore_era"] = ai["lore_era"]
            if ai.get("nsfw_guess"): p["nsfw"] = True
        write_json(hp, hub)

def publish_public_drafts() -> None:
    flags = read_json(ROOT / "_drafts" / "draft_flags.json", {})
    live = []
    for d in flags.get("drafts", []):
        if d.get("public") is not True:
            continue
        src, dst = ROOT / d.get("source", ""), ROOT / d.get("dest", "")
        if d.get("source") and d.get("dest") and src.exists():
            if dst.exists():
                shutil.rmtree(dst) if dst.is_dir() else dst.unlink()
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(src, dst) if src.is_dir() else shutil.copy2(src, dst)
        live.append({k: d[k] for k in ("title", "url", "blurb", "tag", "show_on_games", "show_in_nav") if k in d})
    write_json(DATA / "live_drafts.json", live)

def update_games_json() -> None:
    gp = DATA / "games.json"
    g = read_json(gp, {"playable_web": [], "ouroboros": [], "money_makers": [], "public_itch": []})
    pw = g.setdefault("playable_web", [])
    if not any(x.get("url") == "/games/play/radiopunk-tactics/" for x in pw):
        pw.insert(0, {
            "title": "Radiopunk Tactics",
            "url": "/games/play/radiopunk-tactics/",
            "external": False,
            "itch_url": "",
            "thumb": "",
            "badge_text": "RADIOPUNK TACTICS // GRID",
            "badge_style": "background:linear-gradient(145deg,#081414,#1b2416);color:#d9ff3b;",
            "tag": "BROWSER TACTICS // ANON LOBBIES",
            "blurb": "N-faction turn-based cone skirmish with 5-color lore grenades, downed/revive squads, VATS hit %, and Pi relay rooms."
        })
    pub = g.setdefault("public_itch", [])
    if not any(x.get("url") == "/items/" for x in pub):
        pub.insert(0, {
            "title": "Cross-Era Item Ledger",
            "url": "/items/",
            "external": False,
            "tag": "ITEM DATABASE",
            "blurb": "Inspect hard stats per era across Sand Sword, Armor & Artillery, The Apathy, Radiopunk: Descent, and 2.5D Micro Lite."
        })
    write_json(gp, g)

ITEM_LEDGER_HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cross-Era Item Ledger // Grit &amp; Pigment</title>
  <link rel="icon" type="image/png" href="/assets/ui/gp_logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/site.css" />
  <style>
    .il-bar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; background-image:var(--tex-trim); background-size:460px 460px; border:4px solid var(--ink); box-shadow:6px 6px 0 #000; padding:12px; margin-bottom:18px; }
    .il-search { font-family:var(--mono); font-weight:900; font-size:0.86rem; padding:7px 10px; border:3px solid var(--ink); background:var(--paper); color:var(--ink); min-width:220px; flex:1 1 220px; }
    .il-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(310px, 1fr)); gap:18px; align-items:start; }
    .il-card { border:4px solid var(--ink); box-shadow:7px 7px 0 #000; padding:9px; background-image:var(--il-tex, var(--tex-gold)); background-size:144px 144px; }
    .il-card:nth-child(odd) { transform:rotate(-0.6deg); }
    .il-card:nth-child(even) { transform:rotate(0.6deg); }
    .il-card:hover { transform:rotate(0deg) translate(-2px,-2px); z-index:4; }
    .il-in { background:var(--paper); color:var(--ink); border:2px solid var(--ink); padding:12px; clip-path:polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%); }
    .il-head { display:flex; gap:10px; align-items:center; margin-bottom:8px; }
    .il-icon { width:48px; height:48px; image-rendering:pixelated; object-fit:contain; background:#141512; border:2px solid var(--ink); flex-shrink:0; padding:2px; }
    .il-head h3 { font-family:var(--poster); font-size:1.35rem; line-height:0.98; text-transform:uppercase; margin:0; }
    .il-tabs { display:flex; flex-wrap:wrap; gap:4px; margin:8px 0; }
    .il-tab { font-family:var(--mono); font-weight:900; font-size:0.66rem; text-transform:uppercase; padding:3px 7px; border:2px solid var(--ink); background:#fff; color:var(--ink); cursor:pointer; }
    .il-tab.is-active { background:var(--ink); color:var(--acid); }
    .il-desc { font-family:var(--mono); font-size:0.78rem; line-height:1.45; margin:6px 0 8px; }
    .il-stats { width:100%; border-collapse:collapse; font-family:var(--mono); font-size:0.74rem; margin-top:6px; }
    .il-stats td { border:1px solid var(--ink); padding:3px 6px; background:rgba(255,255,255,0.65); }
    .il-stats td:first-child { font-weight:900; background:rgba(197,182,110,0.45); width:42%; }
    .il-tags { display:flex; flex-wrap:wrap; gap:4px; margin-top:8px; }
    .il-tag { font-family:var(--mono); font-weight:900; font-size:0.64rem; padding:1px 5px; border:1px solid var(--ink); background:var(--cyan); color:var(--ink); }
    .il-src { margin-top:7px; font-family:var(--mono); font-size:0.66rem; color:#444; word-break:break-all; }
    @media (max-width:560px) { .il-card { transform:none !important; } }
  </style>
</head>
<body data-layout="gp" class="room-lore">
  <div id="gp-nav"></div>
  <main id="view-gp">
    <div class="page-wrap">
      <nav class="jv-epoch-bar">
        <span class="jv-epoch-label">Navigate:</span>
        <a class="jv-epoch-pill" href="/lore/">Timeline &amp; Lore</a>
        <a class="jv-epoch-pill" href="/games/">Games Arcade</a>
        <a class="jv-epoch-pill is-here" href="/items/">Item Ledger</a>
        <a class="jv-epoch-pill is-web" href="/games/play/radiopunk-tactics/">Play Tactics &rarr;</a>
      </nav>
      <div class="page-head">
        <h1>Cross-Era Item Ledger</h1>
        <span class="muted-note">Hard stats pulled straight from Sand Sword, Armor &amp; Artillery, The Apathy, Radiopunk: Descent &amp; 2.5D Micro Lite</span>
      </div>
      <div class="il-bar">
        <input id="il-search" class="il-search" type="search" placeholder="Search item, tag, or .tres file..." />
        <div id="il-era-btns" class="feed-btn-row"></div>
        <div id="il-cat-btns" class="feed-btn-row"></div>
      </div>
      <div id="il-grid" class="il-grid"><p class="muted-note">Loading item ledger...</p></div>
    </div>
  </main>
  <div id="gp-footer"></div>
  <script src="/assets/js/site-shell.js" defer></script>
  <script src="/assets/js/bg-sims.js" defer></script>
  <script src="/assets/js/item-ledger.js" defer></script>
</body>
</html>
"""

ITEM_LEDGER_JS = r"""// assets/js/item-ledger.js — Cross-era hard-stat tab viewer powered by /data/wiki_items.json
(function () {
  const ERA_ORDER = ["sand_sword", "armor_artillery", "wheelrot", "the_apathy", "radiopunk", "ouroboros_lite"];
  const ERA_SHORT = {
    sand_sword: "I · Sand Sword",
    armor_artillery: "II · Armor & Arty",
    wheelrot: "II · Wheelrot",
    the_apathy: "III · The Apathy",
    radiopunk: "IV · Radiopunk",
    ouroboros_lite: "2.5D Lite",
  };
  const TEX = ["var(--tex-gold)", "var(--tex-snake)", "var(--tex-muscle)", "var(--tex-moldy)", "var(--tex-trim)", "var(--tex-dragon)", "var(--tex-peel)"];
  const STAT_KEYS = [
    ["item_category", "Category"], ["slot_type", "Slot"], ["base_value", "Value (V)"],
    ["damage", "Damage"], ["heavy_damage", "Heavy Dmg"], ["fire_rate", "Fire Rate"],
    ["ammo_type", "Ammo"], ["accuracy_spread_deg", "Spread (deg)"], ["armor_rating", "Armor"],
    ["hp_change", "HP Delta"], ["mana_change", "MP Delta"], ["bpm_change", "BPM Delta"],
    ["rot_meter_change", "Rot Delta"],
  ];

  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function cleanTxt(s) { return String(s ?? "").replace(/\\"/g, '"').trim(); }

  document.addEventListener("DOMContentLoaded", async () => {
    const grid = document.getElementById("il-grid");
    const searchEl = document.getElementById("il-search");
    const eraBar = document.getElementById("il-era-btns");
    const catBar = document.getElementById("il-cat-btns");
    let items = [], fallbackIcons = {}, activeEra = "all", activeCat = "all", q = "";
    const chosenTab = {};

    try {
      const [wr, dr] = await Promise.allSettled([
        fetch("/data/wiki_items.json", { cache: "no-store" }),
        fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" }),
      ]);
      if (wr.status === "fulfilled" && wr.value.ok) items = await wr.value.json();
      if (dr.status === "fulfilled" && dr.value.ok) {
        (await dr.value.json()).forEach((x) => { if (x.id && x.icon) fallbackIcons[x.id] = x.icon; });
      }
    } catch (_) {}

    if (!items.length) {
      grid.innerHTML = '<p class="muted-note">No <code>data/wiki_items.json</code> found yet. Run <code>python tools/scavenge_godot_items.py</code>.</p>';
      return;
    }

    const cats = ["all"];
    items.forEach((it) => {
      Object.values(it.eras || {}).forEach((er) => {
        const c = String(er.item_category || "").trim();
        if (c && !cats.includes(c)) cats.push(c);
      });
    });

    function getEras(it) {
      return ERA_ORDER.filter((k) => it.eras && it.eras[k]).concat(Object.keys(it.eras || {}).filter((k) => !ERA_ORDER.includes(k)));
    }

    function drawControls() {
      const eraOpts = ["all"].concat(ERA_ORDER.filter((k) => items.some((it) => it.eras && it.eras[k])));
      eraBar.innerHTML = eraOpts.map((e) => `<button class="feed-pill${e === activeEra ? " is-active" : ""}" data-e="${esc(e)}" type="button">${esc(e === "all" ? "ALL ERAS" : (ERA_SHORT[e] || e))}</button>`).join("");
      eraBar.querySelectorAll("button").forEach((b) => b.onclick = () => { activeEra = b.dataset.e; drawControls(); draw(); });

      catBar.innerHTML = cats.slice(0, 12).map((c) => `<button class="feed-pill${c === activeCat ? " is-active" : ""}" data-c="${esc(c)}" type="button">${esc(c)}</button>`).join("");
      catBar.querySelectorAll("button").forEach((b) => b.onclick = () => { activeCat = b.dataset.c; drawControls(); draw(); });
    }

    function draw() {
      const needle = q.toLowerCase().trim();
      const vis = items.filter((it) => {
        const ers = getEras(it);
        if (activeEra !== "all" && !ers.includes(activeEra)) return false;
        if (activeCat !== "all" && !ers.some((ek) => String(it.eras[ek].item_category || "") === activeCat)) return false;
        if (!needle) return true;
        const blob = (it.title + " " + it.key + " " + JSON.stringify(it.eras)).toLowerCase();
        return blob.includes(needle);
      });

      if (!vis.length) { grid.innerHTML = '<p class="muted-note">No items match that filter.</p>'; return; }

      grid.innerHTML = vis.map((it, idx) => {
        const ers = getEras(it);
        const curEk = (activeEra !== "all" && ers.includes(activeEra)) ? activeEra : (chosenTab[it.key] && ers.includes(chosenTab[it.key]) ? chosenTab[it.key] : ers[0]);
        const er = it.eras[curEk] || {};
        const icon = er.icon_web || ers.map((k) => it.eras[k].icon_web).find(Boolean) || fallbackIcons[it.key] || "";
        const iconHtml = icon ? `<img class="il-icon" src="${esc(icon)}" alt="${esc(cleanTxt(it.title))}" loading="lazy" onerror="this.remove()" />` : "";
        const rows = STAT_KEYS.filter(([k]) => er[k] !== undefined && er[k] !== "" && er[k] !== null && String(er[k]) !== "0")
          .map(([k, lbl]) => `<tr><td>${esc(lbl)}</td><td>${esc(cleanTxt(er[k]))}</td></tr>`).join("");
        const tags = Array.isArray(er.tags) ? er.tags.map((t) => `<span class="il-tag">${esc(t)}</span>`).join("") : "";
        const tabs = ers.map((k) => `<button class="il-tab${k === curEk ? " is-active" : ""}" data-it="${esc(it.key)}" data-ek="${esc(k)}" type="button">${esc(ERA_SHORT[k] || k)}</button>`).join("");
        const desc = cleanTxt(er.description || "");
        return `<article class="il-card" style="--il-tex:${TEX[idx % TEX.length]}"><div class="il-in">
          <div class="il-head">${iconHtml}<div><h3>${esc(cleanTxt(er.display_name || it.title))}</h3><div style="font-family:var(--mono);font-size:0.68rem;font-weight:900;">${esc(er.era_label || ERA_SHORT[curEk] || curEk)}</div></div></div>
          <div class="il-tabs">${tabs}</div>
          ${desc ? `<p class="il-desc">${esc(desc)}</p>` : ""}
          ${rows ? `<table class="il-stats">${rows}</table>` : ""}
          ${tags ? `<div class="il-tags">${tags}</div>` : ""}
          <div class="il-src">FILE: ${esc(er.source_file || it.key)}</div>
        </div></article>`;
      }).join("");

      grid.querySelectorAll(".il-tab").forEach((b) => b.onclick = () => {
        chosenTab[b.dataset.it] = b.dataset.ek;
        draw();
      });
    }

    searchEl.addEventListener("input", () => { q = searchEl.value; draw(); });
    drawControls();
    draw();
  });
})();
"""

LEDGER_STRIP_HTML = (
    '<!-- GP_ITEMS_LINK_START -->'
    '<div style="background:#0d1414;border:3px solid var(--cyan);box-shadow:5px 5px 0 #000;'
    'padding:14px 16px;margin:0 0 22px;display:flex;flex-wrap:wrap;justify-content:space-between;'
    'align-items:center;gap:12px;font-family:var(--mono);font-size:0.84rem;">'
    '<div><strong style="color:var(--acid);">CROSS-ERA ITEM LEDGER:</strong> '
    'Compare hard stats across <em>Sand Sword</em>, <em>Armor &amp; Artillery</em>, '
    '<em>The Apathy</em>, <em>Radiopunk: Descent</em> &amp; <em>2.5D Micro Lite</em>.</div>'
    '<a class="y2k-stamp-pill is-cyan" href="/items/">Open Item Ledger &rarr;</a>'
    '</div><!-- GP_ITEMS_LINK_END -->'
)

def inject_strip_after_page_head(rel_path: str) -> None:
    p = ROOT / rel_path
    if not p.exists():
        return
    txt = p.read_text(encoding="utf-8")
    if "GP_ITEMS_LINK_START" in txt:
        return
    marker = '<div class="page-head">'
    idx = txt.find(marker)
    if idx == -1:
        return
    end_div = txt.find("</div>", idx)
    if end_div == -1:
        return
    insert_at = end_div + len("</div>")
    updated = txt[:insert_at] + "\n    " + LEDGER_STRIP_HTML + txt[insert_at:]
    write_text(p, updated)

def patch_nav_items_link() -> None:
    p = ROOT / "assets" / "js" / "site-shell.js"
    if not p.exists():
        return
    txt = p.read_text(encoding="utf-8")
    if 'href: "/items/"' in txt:
        return
    anchor = '{ label: "TIMELINE",   href: "/lore/" },'
    if anchor in txt:
        txt = txt.replace(anchor, anchor + '\n  { label: "ITEMS",      href: "/items/" },', 1)
        write_text(p, txt)

def main() -> None:
    print(f"Target repo root: {ROOT}")
    ensure_gitignore()
    build_gifs_and_tileables()
    build_python_shenanigans()
    merge_ai_manifest()
    publish_public_drafts()
    update_games_json()
    write_text(ROOT / "items" / "index.html", ITEM_LEDGER_HTML)
    write_text(ROOT / "assets" / "js" / "item-ledger.js", ITEM_LEDGER_JS)
    inject_strip_after_page_head("games/index.html")
    inject_strip_after_page_head("lore/index.html")
    patch_nav_items_link()
    print("\nDONE! Run 'python -m http.server 8080' and visit /items/, /games/, /lore/, /hub/, and /games/play/radiopunk-tactics/.")

if __name__ == "__main__":
    main()