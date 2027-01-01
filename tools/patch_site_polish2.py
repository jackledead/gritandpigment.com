#!/usr/bin/env python3
"""tools/patch_part2_site_polish.py
Exact site polish pass using verified classes from site.css, feed.json & jackleverse.json:
  - Collapses homepage wall of GIFs down to 1 random GIF (max 300px wide) via assets/js/gp-single-gif.js
  - Hides .gp-layout-switch (B: thebreathingsea) cleanly while keeping ?view=sea working
  - Expands all page widths & .play-frame dynamically (1024x700 Pi -> ultrawide)
  - Tones back excessive rotation across real site.css classes
  - Softens .room-arcade orange peel stripe overlay behind /games/
  - Moves data/feed.json featured:true spotlight to Tactics, SynthArtia, MandalSand & Jacklecha Tilesets
  - Cleans double-spaces around hyphens in feed.json and updates Epoch IV to 2040-2090 in jackleverse.json
"""
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

POLISH_CSS = """/* assets/css/gp-live-polish.css (Part 2 exact site.css rules) */

/* Hide B: thebreathingsea nav button (preserves #view-sea & ?view=sea) */
.gp-layout-switch,
#gp-nav button[data-layout-toggle],
#gp-nav a[href*="view=sea"],
.gp-hide-sea-btn {
  display: none !important;
}

/* Fluid dynamic margins from 1024x700 Pi up to ultrawide monitors */
:root {
  --gp-fluid-w: clamp(320px, 95vw, 1840px);
  --gp-fluid-pad: clamp(10px, 2vw, 32px);
}

.gp-banner-zone,
.gp-spotlight-wrap,
.gp-inner,
.gp-feed-band,
.gp-floor,
.gp-portal-strip,
.page-wrap,
.gp-priority-wrap {
  width: min(var(--gp-fluid-w), calc(100% - (var(--gp-fluid-pad) * 1.2))) !important;
  max-width: 1840px !important;
  margin-left: auto !important;
  margin-right: auto !important;
}

.wa-timeline {
  max-width: min(94vw, 1480px) !important;
}

.gp-marker-card {
  max-width: min(92vw, 920px) !important;
  transform: rotate(-0.9deg) !important;
}

.gp-tape {
  transform: rotate(-0.45deg) !important;
}

/* Wider, cleaner Radiopunk Tactics / arcade game frame */
.play-cab {
  width: 100% !important;
  padding: clamp(8px, 1vw, 14px) !important;
}

.play-frame {
  width: 100% !important;
  height: clamp(500px, 84dvh, 1080px) !important;
  min-height: 500px !important;
}

/* Grids scale fluidly on wide screens instead of capping at 1180px */
.gp-box-grid {
  grid-template-columns: repeat(auto-fit, minmax(clamp(230px, 20vw, 390px), 1fr)) !important;
}

.arcade-grid {
  grid-template-columns: repeat(auto-fit, minmax(clamp(280px, 23vw, 420px), 1fr)) !important;
}

.gp-spotlight-grid {
  display: grid !important;
  grid-template-columns: repeat(auto-fit, minmax(clamp(240px, 21vw, 380px), 1fr)) !important;
  align-items: stretch !important;
}

.pin-masonry {
  columns: auto clamp(260px, 21vw, 360px) !important;
}

/* Tone down excessive tilting on secondary cards, keep subtle hand-pasted feel on hero only */
.gp-crown-emblem,
.y2k-marquee-wrap,
.y2k-sticker-gif,
.spot-card,
.spot-card:nth-child(odd),
.spot-card:nth-child(even),
.gp-box-item,
.gp-box-item.is-apathy,
.gp-box-item.is-rpd,
.gp-box-item.is-sand,
.gp-box-item.is-lite,
.arcade-cab,
.arcade-cab:nth-child(odd),
.arcade-cab:nth-child(even),
.g-card,
.g-card:nth-child(odd),
.g-card:nth-child(even),
.pin-card,
.pin-card:nth-child(3n+1),
.pin-card:nth-child(3n+2),
.gp-flyer,
.gp-crt,
.gp-support-slab,
.zine-room-hero,
.zine-scrap,
.zine-scrap:nth-child(odd),
.zine-scrap:nth-child(even),
.zine-shot-mat,
.zine-shot-mat:nth-child(odd),
.zine-shot-mat:nth-child(even),
.wa-event.is-left,
.wa-event.is-right,
.il-card,
.il-card:nth-child(odd),
.il-card:nth-child(even) {
  transform: none !important;
}

.gp-mascot-stamp {
  transform: rotate(4deg) !important;
}

.spot-card:hover,
.gp-box-item:hover,
.arcade-cab:hover,
.g-card:hover,
.pin-card:hover,
.zine-shot-mat:hover {
  transform: translate(-2px, -2px) !important;
}

/* Calm down loud orange diagonal stripes behind /games/ so game cards pop */
body[data-layout="gp"].room-arcade {
  background-image: linear-gradient(rgba(16, 15, 13, 0.72), rgba(14, 14, 12, 0.80)), var(--tex-peel) !important;
  background-size: auto, 192px 192px !important;
}

/* Single random featured GIF slot (never a wall of GIFs at top of homepage) */
#gp-single-gif-slot {
  width: 100%;
  display: flex;
  justify-content: center;
  margin: 12px auto 6px;
  padding: 0 12px;
}

#gp-single-gif-slot img,
#y2k-gif-bar .y2k-sticker-gif.is-picked-one {
  display: block !important;
  width: auto !important;
  max-width: min(300px, 86vw) !important;
  max-height: 240px !important;
  height: auto !important;
  image-rendering: pixelated;
  border: 4px solid #080807;
  box-shadow: 6px 6px 0 #000;
  background: #080807;
  transform: none !important;
}

#y2k-gif-bar .y2k-sticker-gif:not(.is-picked-one) {
  display: none !important;
}

/* Priority launchpad strip */
.gp-priority-wrap {
  margin-top: clamp(12px, 1.8vw, 24px);
  margin-bottom: clamp(14px, 1.8vw, 24px);
}
.gp-priority-head {
  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 10px;
}
.gp-priority-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(clamp(220px, 21vw, 390px), 1fr));
  gap: clamp(10px, 1.4vw, 18px);
}
.gp-pri-card {
  display: flex; flex-direction: column; justify-content: space-between;
  background: var(--paper, #f2ede2); color: var(--ink, #080807);
  border: 4px solid var(--ink, #080807); box-shadow: 6px 6px 0 #000;
  padding: clamp(12px, 1.3vw, 18px); text-decoration: none; transform: none !important;
}
.gp-pri-card:hover { transform: translate(-2px, -2px) !important; box-shadow: 8px 8px 0 #000; }
.gp-pri-card.is-tactics { background: #141714; color: #f2ede2; border-color: #d9ff3b; }
.gp-pri-card.is-synth { background: #102022; color: #f2ede2; border-color: #21cbc2; }
.gp-pri-card.is-sand { background: #261e12; color: #f2ede2; border-color: #c5b66e; }
.gp-pri-card.is-tiles { background: #f2ede2; color: #080807; border-color: #080807; }
.gp-pri-kicker { font-family: var(--mono); font-size: 0.72rem; font-weight: 900; color: var(--ochre); margin-bottom: 4px; }
.gp-pri-card.is-tiles .gp-pri-kicker { color: #5b4c18; }
.gp-pri-card h3 { font-family: var(--pix), var(--poster); font-size: clamp(1.02rem, 1.4vw, 1.35rem); line-height: 1.1; margin: 0 0 8px; text-transform: uppercase; }
.gp-pri-card p { font-family: var(--mono); font-size: 0.79rem; line-height: 1.42; margin: 0 0 12px; }
.gp-pri-cta { display: inline-block; align-self: flex-start; font-family: var(--mono); font-weight: 900; font-size: 0.75rem; padding: 5px 10px; border: 2px solid #080807; background: #d9ff3b; color: #080807; }
.gp-pri-card.is-synth .gp-pri-cta { background: #21cbc2; }
.gp-pri-card.is-sand .gp-pri-cta { background: #c5b66e; }
.gp-pri-card.is-tiles .gp-pri-cta { background: #080807; color: #f2ede2; }
.gp-tiles-mini { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.gp-tiles-mini a { font-family: var(--mono); font-size: 0.72rem; font-weight: 900; padding: 3px 7px; border: 2px solid #080807; background: #c5b66e; color: #080807; text-decoration: none; }
.gp-tiles-mini a:hover { background: #21cbc2; }

/* Raspberry Pi 1024x700 viewport tuning */
@media (max-width: 1120px) {
  :root { --gp-fluid-w: 98vw; --gp-fluid-pad: 8px; }
  .gp-marker-card, .gp-tape { transform: none !important; }
  .play-frame { height: calc(100dvh - 110px) !important; min-height: 480px !important; }
}
"""

SINGLE_GIF_JS = """// assets/js/gp-single-gif.js
// Collapses the homepage wall of GIFs down to 1 random GIF (max 300px wide), keeping the rest of the page crisp.
(function () {
  var pickedSrc = "";

  function collapseGifWall() {
    var bar = document.getElementById("y2k-gif-bar");
    if (!bar) return;
    var gifs = Array.prototype.slice.call(bar.querySelectorAll("img.y2k-sticker-gif, img[src$='.gif']"));
    if (!gifs.length) return;

    if (!pickedSrc) {
      var chosen = gifs[(Math.random() * gifs.length) | 0];
      pickedSrc = chosen.getAttribute("src") || chosen.src;
    }

    var slot = document.getElementById("gp-single-gif-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.id = "gp-single-gif-slot";
      bar.parentNode.insertBefore(slot, bar);
    }

    gifs.forEach(function (img) {
      var s = img.getAttribute("src") || img.src;
      if (s === pickedSrc && !slot.querySelector("img")) {
        img.classList.add("is-picked-one");
        img.style.maxWidth = "300px";
        img.style.width = "auto";
        img.style.height = "auto";
        img.style.transform = "none";
        slot.appendChild(img);
      } else if (img.parentNode !== slot) {
        img.classList.remove("is-picked-one");
        img.style.display = "none";
      }
    });
  }

  function start() {
    collapseGifWall();
    var bar = document.getElementById("y2k-gif-bar");
    if (bar && window.MutationObserver) {
      var obs = new MutationObserver(function () { collapseGifWall(); });
      obs.observe(bar, { childList: true, subtree: true });
      setTimeout(function () { obs.disconnect(); }, 6000);
    }
    setTimeout(collapseGifWall, 300);
    setTimeout(collapseGifWall, 1000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
"""


def backup(fp: Path) -> None:
    bak = fp.with_suffix(fp.suffix + ".p2.bak")
    if not bak.exists():
        shutil.copy2(fp, bak)


def write_css_and_gif_js() -> None:
    css = ROOT / "assets" / "css" / "gp-live-polish.css"
    css.parent.mkdir(parents=True, exist_ok=True)
    css.write_text(POLISH_CSS, encoding="utf-8")
    print(f"[wrote] {css.relative_to(ROOT).as_posix()}")

    js = ROOT / "assets" / "js" / "gp-single-gif.js"
    js.parent.mkdir(parents=True, exist_ok=True)
    js.write_text(SINGLE_GIF_JS, encoding="utf-8")
    print(f"[wrote] {js.relative_to(ROOT).as_posix()}")

    idx = ROOT / "index.html"
    if idx.exists():
        txt = idx.read_text(encoding="utf-8")
        changed = False
        if "gp-single-gif.js" not in txt and "</body>" in txt:
            txt = txt.replace("</body>", '  <script src="/assets/js/gp-single-gif.js" defer></script>\n</body>', 1)
            changed = True
        if "gp-live-polish.css" not in txt and "</head>" in txt:
            txt = txt.replace("</head>", '  <link rel="stylesheet" href="/assets/css/gp-live-polish.css" />\n</head>', 1)
            changed = True
        if changed:
            backup(idx)
            idx.write_text(txt, encoding="utf-8")
            print("[ok]    linked gp-single-gif.js + gp-live-polish.css in index.html")


def patch_feed_json() -> None:
    fp = ROOT / "data" / "feed.json"
    if not fp.exists():
        print("[note]  data/feed.json missing.")
        return
    data = json.loads(fp.read_text(encoding="utf-8"))

    # Clean double-spaced dashes & demote free HTML toys out of top featured spotlight
    demote_ids = {"pickxel-mecha-launch", "meat-pond-v27-live", "meat-pixels-v24-live", "apathy-flat-1"}
    for it in data:
        for k in ("title", "body"):
            if isinstance(it.get(k), str):
                it[k] = re.sub(r"\s{2,}-\s{2,}", ": ", it[k]).strip()
        if it.get("id") in demote_ids:
            it["featured"] = False

    new_featured = [
        {
            "id": "radiopunk-tactics-live",
            "title": "Radiopunk Tactics: Cone Skirmish & World Crawl",
            "kind": "game",
            "featured": True,
            "tags": ["radiopunk-tactics", "playable", "hex", "tactics", "world-crawl"],
            "lore_year": 2045,
            "lore_era": "Epoch IV",
            "posted_at": "2027-01-01",
            "url": "/games/play/radiopunk-tactics/",
            "body": "Turn-based hex skirmish and World Crawl with weather fronts, tall perches, contested STR/DEX/CON rolls, breaching hooks, and Potato 64px mode.",
            "pin_style": "trim",
        },
        {
            "id": "synthartia-tool-spot",
            "title": "SynthArtia: 3D Audio & Paint Tool",
            "kind": "tool",
            "featured": True,
            "tags": ["synthartia", "tool", "audio", "3d-paint", "itch"],
            "lore_year": None,
            "lore_era": "",
            "posted_at": "2027-01-01",
            "url": "https://jackledead.itch.io/synthartia",
            "body": "Paint floating 3D ribbon strokes wired to synesthetic tangent-angle audio synthesis. Available on itch.io.",
            "pin_style": "moldy",
        },
        {
            "id": "mandalsand-tool-spot",
            "title": "MandalSand: Sand and Symmetry",
            "kind": "tool",
            "featured": True,
            "tags": ["mandalsand", "tool", "symmetry", "sand", "itch"],
            "lore_year": None,
            "lore_era": "",
            "posted_at": "2027-01-01",
            "url": "https://jackledead.itch.io/mandalsand-sand-and-symmetry",
            "body": "Radial sand-grain symmetry painter and choir synth instrument for tactile geometric studies.",
            "pin_style": "snake",
        },
        {
            "id": "jacklecha-tilesets-spot",
            "title": "Jacklecha Hex Tilesets (A, Earth & Kit B)",
            "kind": "tool",
            "featured": True,
            "tags": ["tileset", "jacklecha", "hex", "tabletop", "itch"],
            "lore_year": None,
            "lore_era": "",
            "posted_at": "2027-01-01",
            "url": "https://jackledead.itch.io/jacklecha",
            "body": "Flat-top hand-made hex map packs powering Radiopunk Tactics and tabletop crawls, available on itch.io.",
            "pin_style": "fir",
        },
    ]

    existing_ids = {x.get("id") for x in data}
    to_prepend = [x for x in new_featured if x["id"] not in existing_ids]
    for nf in new_featured:
        for ex in data:
            if ex.get("id") == nf["id"]:
                ex["featured"] = True
                ex["title"] = nf["title"]
                ex["body"] = nf["body"]
                ex["url"] = nf["url"]

    out = to_prepend + data
    backup(fp)
    fp.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"[ok]    data/feed.json updated (spotlight -> Tactics, SynthArtia, MandalSand, Jacklecha Tilesets)")


def patch_jackleverse_json() -> None:
    jp = ROOT / "data" / "jackleverse.json"
    if not jp.exists():
        return
    raw = jp.read_text(encoding="utf-8")
    orig = raw
    raw = raw.replace('"era": "Post-2040 Permafrost"', '"era": "2040-2090 Permafrost"')
    raw = raw.replace('"era": "1999-2030 Polar Creep"', '"era": "1990s-2030 Polar Creep"')
    if raw != orig:
        backup(jp)
        jp.write_text(raw, encoding="utf-8")
        print("[ok]    data/jackleverse.json updated Epoch III/IV date notes (1990s-2030 / 2040-2090)")


def main() -> None:
    write_css_and_gif_js()
    patch_feed_json()
    patch_jackleverse_json()
    print("\nDONE! Run launch_site.py and hit Ctrl+Shift+R. Wall of GIFs -> 1 random GIF (<=300px), spotlight updated, full-width responsive frames live!")


if __name__ == "__main__":
    main()