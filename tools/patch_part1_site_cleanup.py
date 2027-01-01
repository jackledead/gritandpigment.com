#!/usr/bin/env python3
"""tools/patch_part1_site_cleanup.py
Part 1 website live-prep pass for gritandpigment.com:
  1. Hides the B: thebreathingsea toggle button (keeps Layout B + data/thebreathingsea.json intact for ?view=sea).
  2. Strips decorative //, em dashes, en dashes, and emojis from visible HTML/JSON copy without breaking URLs/paths/JS.
  3. Re-prioritizes frontpage & games.json toward Radiopunk Tactics, SynthArtia, MandalSand, and Tilesets.
  4. Writes assets/css/gp-live-polish.css: fluid responsive widths (1024x700 Pi to ultrawide), wider Tactics embed, toned-down tilts.
  5. Audits remaining files and writes a quick report.
"""
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "_drafts", "media_drop", "__pycache__", "node_modules", ".venv"}
SKIP_JSON = {"thebreathingsea.json", "nsfw_flags.json", "ai_context_library.json", "ai_media_manifest.json", "wiki_items.json", "hextiles_db.json", "roster_db.json", "gifs.json", "tileables.json"}
SKIP_JSON_KEYS = {"url", "href", "src", "path", "image", "thumb", "icon", "icon_web", "id", "key", "badge_style", "style", "source_file", "download_url", "file"}

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F5FF"
    "\U0001F600-\U0001F64F"
    "\U0001F680-\U0001F6FF"
    "\U0001F700-\U0001F77F"
    "\U0001F780-\U0001F7FF"
    "\U0001F800-\U0001F8FF"
    "\U0001F900-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\U00002600-\U000026FF"
    "\U00002700-\U000027BF"
    "]+",
    flags=re.UNICODE,
)

HTML_SPLIT_RE = re.compile(
    r"(<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<!--.*?-->|<[^>]+>)",
    flags=re.DOTALL | re.IGNORECASE,
)

URL_PROTECT_RE = re.compile(r"(?:https?|wss?|ftp)://\S+|//\S*\.\S+", flags=re.IGNORECASE)

LIVE_POLISH_CSS = """/* assets/css/gp-live-polish.css
   Part 1 live polish:
   - Hide thebreathingsea nav toggle button (preserves ?view=sea and data/thebreathingsea.json).
   - Dynamic fluid margins from 1024x700 Pi up to ultrawide displays.
   - Toned-down card tilts (keep intentional skew on main hero marker & tape only).
   - Wide Tactics/game embed frame.
*/

/* Hide Layout B toggle button cleanly without hiding #view-sea */
#gp-nav button[data-layout-toggle],
#gp-nav a[data-layout-toggle],
#gp-nav [id*="layout-toggle"],
#gp-nav [id*="sea-toggle"],
#gp-nav [class*="sea-toggle"],
#gp-nav [class*="layout-toggle"],
#gp-nav button[onclick*="sea"],
#gp-nav a[href*="view=sea"],
.gp-hide-sea-btn {
  display: none !important;
}

/* Dynamic fluid widths & margins (1024x700 Pi -> 2560px+ ultrawide) */
:root {
  --gp-fluid-w: clamp(320px, 95vw, 1840px);
  --gp-fluid-pad: clamp(10px, 2vw, 34px);
}

.page-wrap,
.gp-inner,
.gp-spotlight-wrap,
.gp-feed-band,
.gp-floor,
.gp-portal-strip,
.gp-priority-wrap {
  width: min(var(--gp-fluid-w), calc(100% - (var(--gp-fluid-pad) * 1.4))) !important;
  max-width: 1840px !important;
  margin-left: auto !important;
  margin-right: auto !important;
}

.gp-spotlight-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(clamp(230px, 21vw, 340px), 1fr)) !important;
  gap: clamp(12px, 1.6vw, 22px) !important;
}

.gp-box-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(clamp(220px, 20vw, 360px), 1fr)) !important;
  gap: clamp(12px, 1.5vw, 22px) !important;
}

.gp-floor {
  gap: clamp(14px, 2vw, 28px) !important;
}

/* Priority launchpad strip at top of homepage */
.gp-priority-wrap {
  margin-top: clamp(14px, 2vw, 26px);
  margin-bottom: clamp(16px, 2vw, 26px);
}

.gp-priority-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}

.gp-priority-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(clamp(220px, 21vw, 360px), 1fr));
  gap: clamp(10px, 1.4vw, 18px);
}

.gp-pri-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--paper, #f2ede2);
  color: var(--ink, #080807);
  border: 4px solid var(--ink, #080807);
  box-shadow: 6px 6px 0 #000;
  padding: clamp(12px, 1.4vw, 18px);
  text-decoration: none;
  transform: none;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.gp-pri-card:hover {
  transform: translate(-2px, -2px);
  box-shadow: 8px 8px 0 #000;
}

.gp-pri-card.is-tactics { background: #141714; color: #f2ede2; border-color: #d9ff3b; }
.gp-pri-card.is-synth { background: #102022; color: #f2ede2; border-color: #21cbc2; }
.gp-pri-card.is-sand { background: #261e12; color: #f2ede2; border-color: #c5b66e; }
.gp-pri-card.is-tiles { background: #f2ede2; color: #080807; border-color: #080807; }

.gp-pri-kicker {
  font-family: var(--mono, "Courier New", monospace);
  font-size: 0.72rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--ochre, #c5b66e);
  margin-bottom: 4px;
}

.gp-pri-card.is-tiles .gp-pri-kicker { color: #5b4c18; }

.gp-pri-card h3 {
  font-family: var(--poster, "Silkscreen", sans-serif);
  font-size: clamp(1.05rem, 1.45vw, 1.4rem);
  line-height: 1.08;
  margin: 0 0 8px 0;
  text-transform: uppercase;
}

.gp-pri-card p {
  font-family: var(--mono, "Courier New", monospace);
  font-size: clamp(0.76rem, 0.9vw, 0.86rem);
  line-height: 1.42;
  margin: 0 0 12px 0;
}

.gp-pri-cta {
  display: inline-block;
  align-self: flex-start;
  font-family: var(--mono, "Courier New", monospace);
  font-weight: 900;
  font-size: 0.76rem;
  padding: 5px 10px;
  border: 2px solid #080807;
  background: #d9ff3b;
  color: #080807;
}

.gp-pri-card.is-synth .gp-pri-cta { background: #21cbc2; }
.gp-pri-card.is-sand .gp-pri-cta { background: #c5b66e; }
.gp-pri-card.is-tiles .gp-pri-cta { background: #080807; color: #f2ede2; }

.gp-tiles-mini {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.gp-tiles-mini a {
  font-family: var(--mono, "Courier New", monospace);
  font-size: 0.72rem;
  font-weight: 900;
  padding: 3px 7px;
  border: 2px solid #080807;
  background: #c5b66e;
  color: #080807;
  text-decoration: none;
}

.gp-tiles-mini a:hover { background: #21cbc2; }

/* Tone back excessive tilting across secondary cards (keep hero marker + tape skewed!) */
.il-card,
.il-card:nth-child(odd),
.il-card:nth-child(even),
.pin-card,
.pin-card:nth-child(odd),
.pin-card:nth-child(even),
.gp-box-item,
.gp-box-item:nth-child(odd),
.gp-box-item:nth-child(even),
.gp-spot-card,
.gp-spotlight-grid > *,
.gp-flyer,
.gp-crt,
.gp-support-slab,
.gp-mm-row,
.game-card,
.arcade-card,
.y2k-stamp-pill {
  transform: none !important;
}

.gp-marker-card { transform: rotate(-1.1deg); }
.gp-tape { transform: rotate(-0.6deg); }

.il-card:hover,
.pin-card:hover,
.gp-box-item:hover,
.game-card:hover,
.arcade-card:hover {
  transform: translate(-2px, -2px) !important;
}

/* Softer background behind games listing so cards read effortlessly */
body.room-games {
  background-color: #1f201d !important;
  background-blend-mode: multiply;
}

/* Pi 1024x700 tuning */
@media (max-width: 1120px) {
  :root {
    --gp-fluid-w: 98vw;
    --gp-fluid-pad: 8px;
  }
  .gp-marker-card { transform: none; }
  .gp-tape { transform: none; }
}
"""

HIDE_SEA_JS_SNIPPET = r"""
/* gp-hide-sea-btn: hides Layout B nav button while keeping ?view=sea alive */
(function () {
  function hideSeaToggle() {
    document.querySelectorAll("#gp-nav button, #gp-nav a, header button, header a").forEach(function (el) {
      var txt = (el.textContent || "").toLowerCase();
      if (txt.indexOf("thebreathingsea") !== -1 || txt.indexOf("layout b") !== -1 || txt.indexOf("b:") === 0) {
        el.classList.add("gp-hide-sea-btn");
        el.style.display = "none";
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hideSeaToggle);
  else hideSeaToggle();
  setTimeout(hideSeaToggle, 150);
  setTimeout(hideSeaToggle, 600);
})();
"""

TACTICS_WIDE_STYLE = """<style id="gp-tactics-wide">
  html, body { max-width: 100%; overflow-x: hidden; }
  .page-wrap, .play-wrap, .game-shell, .embed-wrap, main > div {
    width: min(98vw, 1860px) !important;
    max-width: 1860px !important;
    margin-left: auto !important;
    margin-right: auto !important;
    box-sizing: border-box;
  }
  iframe {
    width: 100% !important;
    max-width: 100% !important;
    height: clamp(540px, 84dvh, 1080px) !important;
    min-height: 540px !important;
    border: 3px solid #080807;
    display: block;
  }
  @media (max-width: 1120px) and (max-height: 760px) {
    iframe { height: calc(100dvh - 110px) !important; min-height: 490px !important; }
  }
</style>"""

PRIORITY_BLOCK_HTML = r"""  <section id="gp-priority-launchpad" class="gp-priority-wrap" aria-label="Primary Tools and Games">
    <div class="gp-priority-head">
      <h2 class="gp-slam-head" style="margin:0;">Start Here: Tactics, Tools &amp; Tilesets</h2>
      <span class="gp-slam-sub" style="margin:0;">Play in-browser or grab the main creative rigs first.</span>
    </div>
    <div class="gp-priority-grid">
      <a class="gp-pri-card is-tactics" href="/games/play/radiopunk-tactics/">
        <div>
          <div class="gp-pri-kicker">LIVE BROWSER GAME</div>
          <h3>Radiopunk Tactics</h3>
          <p>Turn-based hex skirmish and World Crawl with weather fronts, cones, contested stat rolls, and lobby rooms.</p>
        </div>
        <span class="gp-pri-cta">Play Tactics -&gt;</span>
      </a>
      <a class="gp-pri-card is-synth" href="https://jackledead.itch.io/synthartia" target="_blank" rel="noopener">
        <div>
          <div class="gp-pri-kicker">AUDIO &amp; PAINT TOOL</div>
          <h3>SynthArtia</h3>
          <p>Paint floating 3D ribbon strokes driven by synesthetic audio angle synthesis.</p>
        </div>
        <span class="gp-pri-cta">Open SynthArtia -&gt;</span>
      </a>
      <a class="gp-pri-card is-sand" href="https://jackledead.itch.io/mandalsand-sand-and-symmetry" target="_blank" rel="noopener">
        <div>
          <div class="gp-pri-kicker">SAND &amp; SYMMETRY TOOL</div>
          <h3>MandalSand</h3>
          <p>Radial sand-grain symmetry canvas built for fast tactile pattern making.</p>
        </div>
        <span class="gp-pri-cta">Open MandalSand -&gt;</span>
      </a>
      <div class="gp-pri-card is-tiles">
        <div>
          <div class="gp-pri-kicker">HEX &amp; MAP TILESETS</div>
          <h3>Jacklecha Tileset Packs</h3>
          <p>Hand-built flat-top hex kits used directly inside Radiopunk Tactics and tabletop crawls.</p>
          <div id="gp-priority-tiles-links" class="gp-tiles-mini"></div>
        </div>
        <a class="gp-pri-cta" href="/games/#tilesets">See Tools &amp; Tiles -&gt;</a>
      </div>
    </div>
  </section>"""

PRIORITY_LOADER_JS = r"""  <script id="gp-priority-loader">
  document.addEventListener("DOMContentLoaded", async function () {
    var box = document.getElementById("gp-priority-tiles-links");
    if (!box) return;
    try {
      var d = await (await fetch("/data/games.json", { cache: "no-store" })).json();
      var all = [].concat(d.money_makers || [], d.public_itch || []);
      var tiles = all.filter(function (x) {
        var s = ((x.title || "") + " " + (x.tag || "")).toLowerCase();
        return s.indexOf("tile") !== -1;
      });
      if (!tiles.length) {
        box.innerHTML = '<a href="/games/">Browse Games &amp; Packs</a>';
        return;
      }
      box.innerHTML = tiles.map(function (t) {
        var ext = t.external ? ' target="_blank" rel="noopener"' : "";
        var lbl = String(t.title || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        var href = String(t.url || "/games/").replace(/"/g, "&quot;");
        return '<a href="' + href + '"' + ext + ">" + lbl + "</a>";
      }).join("");
    } catch (_) {}
  });
  </script>"""


def backup(fp: Path) -> None:
    bak = fp.with_suffix(fp.suffix + ".p1.bak")
    if not bak.exists():
        shutil.copy2(fp, bak)


def scrub_text(text: str) -> tuple[str, int]:
    """Removes decorative //, em/en dashes, and emojis from human-facing copy while preserving URLs."""
    protected: list[str] = []

    def stash(m: re.Match) -> str:
        protected.append(m.group(0))
        return f"__GPURL_{len(protected) - 1}__"

    s = URL_PROTECT_RE.sub(stash, text)
    orig = s
    s = s.replace("&mdash;", " - ").replace("&ndash;", "-")
    s = s.replace("\u2014", " - ").replace("\u2013", "-")
    # Decorative spaced double slashes like "FOO // BAR" or "/// LABEL ///"
    s = re.sub(r"\s*///+\s*", " ", s)
    s = re.sub(r"\s+//\s+", ": ", s)
    s = re.sub(r"(?<=[A-Za-z0-9])\s*//\s*(?=[A-Za-z0-9])", ": ", s)
    s = EMOJI_RE.sub("", s)
    # Clean doubled spaces around colons left by replacements
    s = re.sub(r"\s+:", ":", s)
    s = re.sub(r":{2,}", ":", s)
    s = re.sub(r" {2,}", " ", s) if ("  " in orig and "\n" not in s) else s
    changed = 1 if s != orig else 0

    for idx, val in enumerate(protected):
        s = s.replace(f"__GPURL_{idx}__", val)
    return s, changed


def clean_html_file(fp: Path) -> int:
    raw = fp.read_text(encoding="utf-8", errors="ignore")
    parts = HTML_SPLIT_RE.split(raw)
    changes = 0
    for i in range(0, len(parts), 2):
        cleaned, ch = scrub_text(parts[i])
        parts[i] = cleaned
        changes += ch
    # Also clean HTML <title> inside head chunk safely (parts[0..]) already handled by split; check safe attrs
    out = "".join(parts)
    if out != raw:
        backup(fp)
        fp.write_text(out, encoding="utf-8")
    return changes


def clean_json_obj(obj, key_name: str = "") -> tuple[object, int]:
    if key_name in SKIP_JSON_KEYS:
        return obj, 0
    if isinstance(obj, str):
        return scrub_text(obj)
    if isinstance(obj, list):
        total = 0
        out = []
        for item in obj:
            ci, ch = clean_json_obj(item, key_name)
            out.append(ci)
            total += ch
        return out, total
    if isinstance(obj, dict):
        total = 0
        out = {}
        for k, v in obj.items():
            cv, ch = clean_json_obj(v, k)
            out[k] = cv
            total += ch
        return out, total
    return obj, 0


def patch_polish_css_and_links() -> None:
    css_path = ROOT / "assets" / "css" / "gp-live-polish.css"
    css_path.parent.mkdir(parents=True, exist_ok=True)
    css_path.write_text(LIVE_POLISH_CSS, encoding="utf-8")
    print(f"[wrote] {css_path.relative_to(ROOT).as_posix()}")

    link_tag = '  <link rel="stylesheet" href="/assets/css/gp-live-polish.css" />'
    for fp in sorted(ROOT.rglob("*.html")):
        if any(part in SKIP_DIRS for part in fp.parts):
            continue
        # Don't inject site shell CSS into raw canvas game pages (only wrapper pages!)
        rel = fp.relative_to(ROOT).as_posix()
        if rel.startswith("games/") and not rel.startswith("games/play/") and rel != "games/index.html":
            continue
        txt = fp.read_text(encoding="utf-8", errors="ignore")
        changed = False
        if "gp-live-polish.css" not in txt and "</head>" in txt:
            txt = txt.replace("</head>", f"{link_tag}\n</head>", 1)
            changed = True
        if rel == "games/play/radiopunk-tactics/index.html" and "gp-tactics-wide" not in txt and "</head>" in txt:
            txt = txt.replace("</head>", f"{TACTICS_WIDE_STYLE}\n</head>", 1)
            changed = True
        if changed:
            backup(fp)
            fp.write_text(txt, encoding="utf-8")
            print(f"[link]  {rel}")


def patch_site_shell() -> None:
    ss = ROOT / "assets" / "js" / "site-shell.js"
    if not ss.exists():
        print("[note]  assets/js/site-shell.js not found; CSS hide fallback active.")
        return
    txt = ss.read_text(encoding="utf-8", errors="ignore")
    if "gp-hide-sea-btn" not in txt:
        backup(ss)
        txt = txt.rstrip() + "\n" + HIDE_SEA_JS_SNIPPET + "\n"
        ss.write_text(txt, encoding="utf-8")
        print("[ok]    assets/js/site-shell.js (+hide breathingsea toggle snippet)")
    else:
        print("[skip]  assets/js/site-shell.js already hides breathingsea toggle")


def patch_homepage_priority() -> None:
    idx = ROOT / "index.html"
    if not idx.exists():
        print("[warn]  index.html not found!")
        return
    txt = idx.read_text(encoding="utf-8")
    changed = False

    # Update marquee text to highlight Tactics, SynthArtia, MandalSand, and Tilesets without //
    old_marquee = """      <span>GRIT &amp; PIGMENT 2026</span>
      <span>PLAY MEAT POND, MEAT PIXELS &amp; PICKXEL MECHA IN-BROWSER</span>
      <span>NO COMMISSIONS // TIP ON ITCH.IO</span>
      <span>OUROBOROS BOX: APATHY // RADIOPUNK // SAND SWORD</span>
      <span>PYTHON SHENANIGANS + OMNI MORPHER + SYNTH LAB</span>
      <span>GRIT &amp; PIGMENT 2026</span>
      <span>PLAY MEAT POND, MEAT PIXELS &amp; PICKXEL MECHA IN-BROWSER</span>"""
    new_marquee = """      <span>GRIT &amp; PIGMENT 2026</span>
      <span>PLAY RADIOPUNK TACTICS IN-BROWSER</span>
      <span>SYNTHARTIA, MANDALSAND &amp; JACKLECHA HEX TILESETS</span>
      <span>NO COMMISSIONS - TIP ON ITCH.IO</span>
      <span>OUROBOROS BOX: THE APATHY, RADIOPUNK, SAND SWORD</span>
      <span>PYTHON SHENANIGANS + OMNI MORPHER + SYNTH LAB</span>"""
    if old_marquee in txt:
        txt = txt.replace(old_marquee, new_marquee, 1)
        changed = True

    # Re-order quick pill bar to prioritize Tactics, SynthArtia, MandalSand, Tilesets
    old_pills = """  <div id="y2k-gif-bar" class="y2k-gif-bar">
    <a class="y2k-stamp-pill is-red" data-pocket="mecha" href="/games/play/pickxel-mecha/"><span class="pocket-label">PLAY PICKXEL MECHA &rarr;</span></a>
    <a class="y2k-stamp-pill is-cyan" data-pocket="pond" href="/games/play/meat-pond/"><span class="pocket-label">PLAY MEAT POND &rarr;</span></a>
    <a class="y2k-stamp-pill is-pink" data-pocket="meat" href="/games/play/meat-pixels/"><span class="pocket-label">PLAY MEAT PIXELS &rarr;</span></a>
    <a class="y2k-stamp-pill is-acid" data-pocket="triangles" href="/playground/"><span class="pocket-label">Y2K PLAYGROUND &rarr;</span></a>
  </div>"""
    new_pills = """  <div id="y2k-gif-bar" class="y2k-gif-bar">
    <a class="y2k-stamp-pill is-acid" data-pocket="mecha" href="/games/play/radiopunk-tactics/"><span class="pocket-label">PLAY RADIOPUNK TACTICS -&gt;</span></a>
    <a class="y2k-stamp-pill is-cyan" data-pocket="pond" href="https://jackledead.itch.io/synthartia" target="_blank" rel="noopener"><span class="pocket-label">SYNTHARTIA -&gt;</span></a>
    <a class="y2k-stamp-pill is-red" data-pocket="meat" href="https://jackledead.itch.io/mandalsand-sand-and-symmetry" target="_blank" rel="noopener"><span class="pocket-label">MANDALSAND -&gt;</span></a>
    <a class="y2k-stamp-pill is-pink" data-pocket="triangles" href="/games/"><span class="pocket-label">TILESETS &amp; ARCADE -&gt;</span></a>
  </div>"""
    if old_pills in txt:
        txt = txt.replace(old_pills, new_pills, 1)
        changed = True

    # Inject priority launchpad directly above featured picks
    if "gp-priority-launchpad" not in txt and '<section class="gp-spotlight-wrap"' in txt:
        txt = txt.replace(
            '<section class="gp-spotlight-wrap"',
            PRIORITY_BLOCK_HTML + "\n\n  <section class=\"gp-spotlight-wrap\"",
            1,
        )
        changed = True

    if "gp-priority-loader" not in txt and "</body>" in txt:
        txt = txt.replace("</body>", PRIORITY_LOADER_JS + "\n</body>", 1)
        changed = True

    # Add quiet secondary link row for free HTMLs inside portal strip subtext
    old_portal = '<span>Meat Pond, Meat Pixels, Pickxel Mecha + Ouroboros</span>'
    new_portal = '<span>Radiopunk Tactics, SynthArtia, MandalSand, Tilesets + Free HTML Arcade</span>'
    if old_portal in txt:
        txt = txt.replace(old_portal, new_portal, 1)
        changed = True

    if changed:
        backup(idx)
        idx.write_text(txt, encoding="utf-8")
        print("[ok]    index.html promoted Tactics, SynthArtia, MandalSand & Tilesets above fold")
    else:
        print("[skip]  index.html priority block already present or anchors differed")


def reorder_games_json() -> None:
    gp = ROOT / "data" / "games.json"
    if not gp.exists():
        print("[note]  data/games.json not found.")
        return
    data = json.loads(gp.read_text(encoding="utf-8"))

    def rank_play(g: dict) -> int:
        s = ((g.get("title") or "") + " " + (g.get("url") or "")).lower()
        if "radiopunk-tactics" in s or "tactics" in s:
            return 0
        if "synthartia" in s:
            return 1
        if "mandalsand" in s:
            return 2
        if "ouroboros" in s:
            return 3
        return 10

    def rank_mm(g: dict) -> int:
        s = ((g.get("title") or "") + " " + (g.get("tag") or "")).lower()
        if "synthartia" in s:
            return 0
        if "mandalsand" in s:
            return 1
        if "tile" in s:
            return 2
        return 5

    if isinstance(data.get("playable_web"), list):
        data["playable_web"].sort(key=rank_play)
    if isinstance(data.get("money_makers"), list):
        data["money_makers"].sort(key=rank_mm)

    # Also ensure SynthArtia & MandalSand appear cleanly near top of public_itch if present
    if isinstance(data.get("public_itch"), list):
        data["public_itch"].sort(key=rank_mm)

    backup(gp)
    gp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print("[ok]    data/games.json reordered (Tactics -> SynthArtia -> MandalSand -> Tilesets)")


def patch_build_site_strings() -> None:
    bs = ROOT / "build_site.py"
    if not bs.exists():
        return
    txt = bs.read_text(encoding="utf-8")
    orig = txt
    txt = txt.replace("Cross-Era Item Ledger // Grit &amp; Pigment", "Cross-Era Item Ledger: Grit &amp; Pigment")
    txt = txt.replace("RADIOPUNK TACTICS // GRID", "RADIOPUNK TACTICS: HEX GRID")
    txt = txt.replace("BROWSER TACTICS // ANON LOBBIES", "BROWSER TACTICS: ANON LOBBIES")
    txt = txt.replace('"""build_site.py — Additive', '"""build_site.py: Additive')
    if txt != orig:
        backup(bs)
        bs.write_text(txt, encoding="utf-8")
        print("[ok]    build_site.py template strings scrubbed of // and em dash")


def main() -> None:
    print(f"Running Part 1 site cleanup in: {ROOT}")
    patch_polish_css_and_links()
    patch_site_shell()
    patch_homepage_priority()
    reorder_games_json()
    patch_build_site_strings()

    html_hits = 0
    for fp in sorted(ROOT.rglob("*.html")):
        if any(part in SKIP_DIRS for part in fp.parts):
            continue
        html_hits += clean_html_file(fp)
    print(f"[clean] HTML files scrubbed ({html_hits} text node change(s))")

    json_hits = 0
    for folder in (ROOT / "data", ROOT / "games" / "radiopunk-tactics" / "data"):
        if not folder.exists():
            continue
        for fp in sorted(folder.glob("*.json")):
            if fp.name in SKIP_JSON:
                continue
            try:
                raw = json.loads(fp.read_text(encoding="utf-8"))
            except Exception as err:
                print(f"[warn]  Skipped bad JSON {fp.name}: {err}")
                continue
            cleaned, ch = clean_json_obj(raw)
            if ch > 0:
                backup(fp)
                fp.write_text(json.dumps(cleaned, indent=2), encoding="utf-8")
                json_hits += ch
                print(f"[clean] {fp.relative_to(ROOT).as_posix()} ({ch} string(s) updated)")
    print(f"[clean] JSON copy scrubbed ({json_hits} string(s) total)")
    print("\nDONE! Run launch_site.py and press Ctrl+Shift+R. Check home page, /games/, and /games/play/radiopunk-tactics/.")


if __name__ == "__main__":
    main()