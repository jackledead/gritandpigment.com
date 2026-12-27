#!/usr/bin/env python3
"""tools/build_context_library.py — Builds rich visual + canon context cards for gemini_tagger.py."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "ai_context_library.json"

VISUAL_CARDS = {
    "studio_wet_ink": (
        "STUDIO WET MEDIA & FERAL INK CHEMISTRY (West Valley City, UT): "
        "Marshall Hiatt (Grander Jackle) mixes experimental inks and biological/feral paints inside repurposed "
        "bottles (margarita/liquor bottles, water bottles, jars, makeup cups) and glass palettes. "
        "Materials include Golden Heavy Body / medium / light acrylics (full spectrum, CMY workflow using Medium "
        "Artist Magenta for blood and flesh instead of Cadmium Red), Posca-bridged inks (food dye + rubbing alcohol "
        "+ glycerin + Posca marker pigment), pomegranate ink, and instant coffee tannin crystals (never grounds) "
        "for warm browns/ochres. When photographing bottles, cups, or wet plates, describe the pigment color, "
        "sediment, lighting, and studio process honestly—never mistake ink batches for food/drink reviews."
    ),
    "studio_dry_tools": (
        "STUDIO DRY MEDIA, SUBSTRATES & HANDMADE BRUSHES: "
        "Dry armory includes 72-pack Mungyo Gallery & 24-pack Master's Touch soft pastels; Panduro, Vintage Eagle, "
        "and vintage wax pastels; 1970s General's clay colored pencils, Derwent, carpenter pencils, vintage Crayola; "
        "Posca, Ohuhu, Touch Cool, Faber-Castell PITT, Sakura, Brustro, and Transon paint markers; and self-baked "
        "Utah wood charcoal wielded for sharp edges. Substrates: 50/50 Strathmore (including 400 Series Gray Scale) "
        "and Fabriano (11x14 pads, 9x12 Bristol Vellum), tension-rigged reclaimed cotton bedsheets, synthetic leather "
        "patches, sandpaper title tags, scavenged wood, cardboard, and painted cigarette packs. Tools: hand-bound "
        "bamboo brushes with Zo's ponytail hair, cat-whisker detail brush, sanding blocks, glass-bead chromoscope, "
        "iridescent scissors, binder clips, and latex gloves."
    ),
    "studio_digital": (
        "STUDIO DIGITAL PIPELINE & HARDWARE: "
        "Favorite medium is Blender 5.0 (IndieDream / 'Sleep Blendering'—modeling, rigging, Tangent/True Normal "
        "emission math shaders, low-poly displaced reliefs). Also uses Rebelle 5, Krita, Aseprite, Inkscape, "
        "Godot 4.7 Compatibility Mode (never Vulkan), Godot 3.5 (OuroborosBoxLite), and custom Python/Pygame/OpenGL "
        "casters. Captured via Huion Kamvas 13, 2014 Windows PC + ARM64 Raspberry Pi 3, or Motorola Moto X (2022) "
        "running Chroma Captura Lite. (Never attribute Procreate, Clip Studio, Sennelier, Colourfix, or AI art.)"
    ),
    "visual_signatures": (
        "VISUAL RECOGNITION GUIDE BY BUCKET: "
        "- hub: Physical paintings/drawings/pastels/self-portraits/creature studies/sketchbook pages photographed flat. "
        "- blog: IRL studio process photos—ink bottles in windows, paint-splattered palettes, desk setups, Blender/Godot "
        "node graphs, trimsheet renders, webcam shots, height/normal texture tests. "
        "- mandalsand: Square/wide symmetrical mandala patterns of glowing/earthy sand grains + radial tool UI. "
        "- synthartia: 3D floating painted ribbon strokes in dark space (synesthetic tangent-angle audio painting). "
        "- lipid-texturer: Seamless square tileable textures, skybox strips, heightmaps (grayscale), normal maps (violet/blue). "
        "- sand-sword: Antiquity desert/ruins, 2.5D hand weapons, bronze/iron swords, bows, Saurian/Nord/Nomad portraits. "
        "- the-apathy: Godot 4.7 3D low-poly London/Lamont/Weston interiors & streets, painted HUD portrait, BPM/Rot bars, 10-slot hotbar. "
        "- radiopunk-descent: Permafrost concrete downscrapers, scavengers, Vaster/Air Pharma/Wakakashira ruins. "
        "- ouroboros-lite: Crisp 320x180 2.5D Doom raycaster with 48x48 sprites and bottom status bar (HP/MP/BPM/ROT/WRY). "
        "- void-hunter / odium: Sci-fi 2330 AD frozen-crust bounty hunter screens / spraypaint solar-system planets. "
        "- pickxel-mecha / meat-pond / meat-pixels: Top-down pixel mecha RPG / elemental fish pond / 32-element powder sandbox."
    ),
}

def load_json(rel: str, default):
    p = ROOT / rel
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default

def main():
    jv = load_json("data/jackleverse.json", {})
    wiki = load_json("data/wiki_items.json", [])
    feed = load_json("data/feed.json", [])
    games = load_json("data/games.json", {})

    cards = dict(VISUAL_CARDS)

    # Full Epoch cards from jackleverse.json
    for ep in jv.get("epochs", []):
        key = ep.get("epoch", "").lower().replace(" ", "_")
        cards[key] = (
            f"{ep.get('epoch')} ({ep.get('era')}): {ep.get('title')} — "
            f"{ep.get('blurb')} {ep.get('fork_note', '')}"
        ).strip()

    # Full Lore Node dossiers (with notes, not just 1 line)
    node_chunks = []
    for n in jv.get("nodes", []):
        notes = " ".join(n.get("notes", [])[:1])
        node_chunks.append(f"{n['title']} [{n.get('epoch','')}]: {n.get('summary','')} {notes}")
    cards["jackleverse_nodes"] = "JACKLEVERSE LORE NODES: " + " || ".join(node_chunks)

    # Games & Tools catalog from games.json + feed.json
    tool_lines = []
    for sec in ("playable_web", "ouroboros", "money_makers", "public_itch"):
        for g in games.get(sec, []):
            tool_lines.append(f"{g.get('title')} ({g.get('tag','')}): {g.get('blurb','')}")
    cards["web_tools_arcade"] = "GAMES & TOOLS CATALOG: " + " | ".join(tool_lines)

    # Scavenged Godot items grouped by game with category & short description
    by_game = {}
    for it in wiki:
        for gk, er in it.get("eras", {}).items():
            desc = er.get("description", "")
            label = f"{er.get('display_name', it['title'])} [{er.get('item_category','Item')}]"
            if desc and desc != "...":
                label += f" ({desc[:50]})"
            by_game.setdefault(gk, []).append(label)
    for gk, items in by_game.items():
        cards[f"items_{gk}"] = f"SCAVENGED GODOT ITEMS ({gk}): " + "; ".join(sorted(set(items))[:55])

    lib = {
        "core_spine": (
            "MASTER CONTEXT SPINE (Grit & Pigment LLC / Marshall Hiatt / Grander Jackle):\n"
            "STRICT VISUAL GROUNDING RULE: Describe ONLY what is literally visible in the image pixels. "
            "Do NOT invent or force lore names (like 'Warthog', 'Grandpappy', 'Duke', 'Leo', or 'Saurian') "
            "onto an image unless that exact subject or text is unmistakably visible in the image or filename.\n"
            "CANON SPINE: Epoch 0 Piston Lung -> Epoch I Sand Sword (bronze/Silt/Saurians) -> "
            "Epoch II Armor & Artillery / Wheelrot (1944-50s) -> Epoch III The Apathy (1999-2030: London, Lamont, Weston, Neo-Tokyo) -> "
            "Epoch IV Radiopunk: Descent (post-2040 permafrost cone). Keep OuroborosBoxLite distinct from Radiopunk: Descent."
        ),
        "cards": cards,
    }
    OUT.write_text(json.dumps(lib, indent=2), encoding="utf-8")
    approx_tok = len(OUT.read_text(encoding="utf-8")) // 4
    print(f"[wrote] {OUT.relative_to(ROOT)} ({len(cards)} rich cards, ~{approx_tok} tokens total)")

if __name__ == "__main__":
    main()