#!/usr/bin/env python3
"""tools/inject_scraped_items.py — Builds items_db.json + roster_db.json cleanly."""
import argparse, json, re, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIKI_JSON = ROOT / "data" / "wiki_items.json"
OUT_DIR = ROOT / "games" / "radiopunk-tactics" / "data"
ICON_DIR = ROOT / "games" / "radiopunk-tactics" / "assets" / "character-icons"

ICON_FALLBACKS = [
    (("franklin", "boomstick", "shotgun"), "/assets/wiki/pumpshotgun.webp"),
    (("webley", "revolver", "auto_pistol", "pistol"), "/assets/wiki/policepistol.webp"),
    (("g_rifle", "blaster_rifle", "carbine", "dmr"), "/assets/wiki/carbine.webp"),
    (("mg_15", "radiosmg", "smg"), "/assets/wiki/radiosmg.webp"),
    (("flamberge", "rusted_sword", "bastard", "falchion"), "/assets/wiki/flamberge.webp"),
    (("warhammer", "claw_hammer", "axe"), "/assets/wiki/steel_fine_axe.webp"),
    (("machete", "utility_knife", "knife", "akinakes"), "/assets/wiki/knife.webp"),
    (("lead_pipe", "shovel"), "/assets/wiki/lead_pipe.webp"),
    (("grenade", "fire_bottle", "bomb"), "/assets/wiki/firegrenade.webp"),
    (("crimson_serum", "1944_crimson"), "/assets/wiki/red_syringe.webp"),
    (("38_smith", "45_acp", "nato_7_62", "11mm"), "/assets/wiki/11mm.webp"),
    (("cabbage", "spinach"), "/assets/wiki/spinachcan.webp"),
    (("cheesecake", "apple", "peanut", "crackers"), "/assets/wiki/goldenapple.webp"),
    (("quid", "vredit", "gold"), "/assets/wiki/vredit.webp"),
    (("coffee", "electrolyte"), "/assets/wiki/jackleaid.webp"),
    (("shuriken",), "/assets/wiki/throwingaxe.webp"),
    (("tome",), "/assets/wiki/lite_paladin_tome.webp"),
    (("fists",), "/assets/wiki/lead_pipe.webp"),
]

FACTION_KEYWORDS = {
    "firstman": ["firstman", "fritez", "redhead", "togi", "makky", "sun_elf"],
    "scavs":    ["rat", "pipe_jockey", "gas_masker", "masked", "trader_warnut", "nomad"],
    "vaster":   ["blubber", "sunken", "mystery", "skirt_zombie", "trollgre", "nord"],
    "mutants":  ["mutant", "frost_licker", "stix_walker", "jolt_bat", "minotaur", "bear", "wouse", "orc"],
    "saurians": ["lizard", "saurian", "pig", "outsider", "walrus", "seeker", "dark_elf", "skeleton", "undead"],
}

def first_num(val, default=0.0) -> float:
    m = re.search(r"-?\d+(?:\.\d+)?", str(val or ""))
    return float(m.group(0)) if m else default

def clean_txt(s: str) -> str:
    return str(s or "").replace('\\"', '"').strip()

def pick_icon(key: str, eras: dict) -> str:
    existing = next((er.get("icon_web", "") for er in eras.values() if er.get("icon_web")), "")
    if existing and (ROOT / existing.lstrip("/")).exists():
        return existing
    for needles, path in ICON_FALLBACKS:
        if any(n in key for n in needles) and (ROOT / path.lstrip("/")).exists():
            return path
    return "/assets/wiki/vredit.webp" if (ROOT / "assets/wiki/vredit.webp").exists() else ""

def classify_item(key: str, cat: str, row: dict) -> dict:
    low = key.lower()
    cat_l = cat.lower()
    dmg = int(first_num(row.get("damage"), 0))
    if any(w in low for w in ("syringe", "serum", "cocktail")):
        return {"role": "vice", "ap_cost": 1, "range": 0, "damage": 0, "splash": 0, "knockback": 0, "status": "surge"}
    if any(w in low for w in ("luft", "mint", "petrichor", "ruby", "cig", "tobacco", "beer", "hooch", "martini", "brandy", "wine", "ale")):
        return {"role": "vice", "ap_cost": 1, "range": 0, "damage": 0, "splash": 0, "knockback": 0, "status": "bpm_boost"}
    if any(w in low for w in ("health", "painkiller", "jackleaid", "cabbage", "apple", "spinach", "sardines", "skewer", "waterskin", "meat", "daal", "cheesecake")):
        return {"role": "heal", "ap_cost": 1, "range": 1, "damage": 0, "splash": 0, "knockback": 0, "status": "heal"}
    if any(w in low for w in ("grenade", "bomb", "rocket", "chemthrower", "fire_bottle")):
        return {"role": "splash", "ap_cost": 1, "range": 8, "damage": max(14, dmg or 16), "splash": 1, "knockback": 1, "status": "yellow"}
    if cat_l == "melee" or any(w in low for w in ("lead_pipe", "knife", "machete", "sword", "flamberge", "warhammer", "hammer", "axe", "kopesh", "spear", "jav", "boomerang", "skull", "shuriken", "falchion", "bastard", "akinakes", "shotel")):
        return {"role": "melee", "ap_cost": 1, "range": 1, "damage": max(10, dmg or 12), "splash": 0, "knockback": 1, "status": ""}
    if any(w in low for w in ("eel54", "eel_54", "dmr", "g_rifle", "blaster_rifle", "bolt", "carbine", "bow")):
        return {"role": "sniper", "ap_cost": 1, "range": 14, "damage": max(13, dmg or 15), "splash": 0, "knockback": 0, "status": ""}
    if cat_l == "gun" or any(w in low for w in ("shotgun", "boomstick", "auto_5", "smg", "pistol", "revolver", "mg_15")):
        return {"role": "gun", "ap_cost": 1, "range": 10, "damage": max(10, dmg or 12), "splash": 0, "knockback": 1 if "shotgun" in low or "boomstick" in low else 0, "status": ""}
    return {"role": "misc", "ap_cost": 1, "range": 1, "damage": dmg, "splash": 0, "knockback": 0, "status": ""}

def build_items() -> list[dict]:
    wiki = json.loads(WIKI_JSON.read_text(encoding="utf-8"))
    out = []
    for entry in wiki:
        eras = entry.get("eras", {})
        pref = next((eras[ek] for ek in ("radiopunk", "the_apathy", "armor_artillery", "sand_sword", "ouroboros_lite") if ek in eras), None)
        if not pref:
            continue
        cat = pref.get("item_category", "Item")
        tact = classify_item(entry["key"], cat, pref)
        out.append({
            "id": entry["key"], "display_name": clean_txt(entry["title"]),
            "eras": list(eras.keys()), "category": cat, "icon": pick_icon(entry["key"], eras),
            "value": int(first_num(pref.get("base_value"), 10)),
            "description": clean_txt(pref.get("description", "")), **tact,
        })
    return out

def build_roster() -> dict:
    factions = {k: [] for k in FACTION_KEYWORDS}
    if not ICON_DIR.exists():
        return factions
    for fp in sorted(ICON_DIR.iterdir()):
        if not fp.is_file() or fp.suffix.lower() not in (".png", ".webp", ".jpg"):
            continue
        stem = fp.stem.lower()
        if "archtypepicmaster" in stem:
            continue
        url = "/games/radiopunk-tactics/assets/character-icons/" + urllib.parse.quote(fp.name)
        name = re.sub(r"[_\d]+[a-z]?$", "", fp.stem).replace("_", " ").strip().title() or fp.stem
        placed = False
        for fac, kws in FACTION_KEYWORDS.items():
            if any(k in stem for k in kws):
                factions[fac].append({"name": name, "img": url, "file": fp.name})
                placed = True
                break
        if not placed:
            factions["scavs"].append({"name": name, "img": url, "file": fp.name})
    return factions

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-godot", default="")
    args = ap.parse_args()
    items = build_items()
    roster = build_roster()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "items_db.json").write_text(json.dumps(items, indent=2), encoding="utf-8")
    (OUT_DIR / "roster_db.json").write_text(json.dumps(roster, indent=2), encoding="utf-8")
    print(f"[wrote] items_db.json ({len(items)}) + roster_db.json ({sum(len(v) for v in roster.values())} sprites)")
    if args.out_godot:
        gp = Path(args.out_godot) / "data"
        gp.mkdir(parents=True, exist_ok=True)
        (gp / "items_db.json").write_text(json.dumps(items, indent=2), encoding="utf-8")
        (gp / "roster_db.json").write_text(json.dumps(roster, indent=2), encoding="utf-8")

if __name__ == "__main__":
    main()