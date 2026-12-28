#!/usr/bin/env python3
"""tools/inject_scraped_items.py — Deduplicates cross-era items & builds clean Tactics DBs."""
import argparse, json, re, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIKI_JSON = ROOT / "data" / "wiki_items.json"
OUT_DIR = ROOT / "games" / "radiopunk-tactics" / "data"
ICON_DIR = ROOT / "games" / "radiopunk-tactics" / "assets" / "character-icons"

# Merge exact cross-game duplicates that ended up under different keys
CANON_MERGE = {
    "1944_crimson_serum": "crimson_serum",
    "mint_luft_cigarettes": "mint_luft_cigs",
    "ruby_pins_cigarettes": "ruby_pins_cigs",
    "chemical_cell": "chem_fuel_cell",
    "brass_horse_bugle": "brass_cavalry_bugle",
    "paladin_s_tome_of_truth": "paladin_tome",
    "rusty_bronze_greaves_and_sandals": "rusty_bronze_greaves",
    "rusty_bronze_breastplate": "rusty_bronze_plate",
    "bronze_emerald_ring": "rusty_bronze_and_emerald_ring",
    "light_headwrap": "headwrap",
    "wooden_boomerang": "boomerang",
    "steel_fine_axe": "fine_steel_axe",
    "vaster_carbine_m30": "vaster_carbine_model_30",
    "franklin_pump_action_shotgun": "pump_shotgun",
    "fire_bottle": "fire_grenade",
    "firesnap_grenade": "fire_grenade",
}

SKIP_KEYS = {
    "debug_syringe",
    "debug_brass_cavalry_bugle",
    "deformed_lead_bullet_projectile",
    "expended_brass_rifle_cartridge",
}

# Safe improvised fallbacks when a specific item icon doesn't exist in assets/wiki/
ICON_FALLBACKS = [
    (("franklin", "boomstick", "shotgun", "auto_5"), "/assets/wiki/pumpshotgun.webp"),
    (("webley", "revolver", "auto_pistol", "police_pistol"), "/assets/wiki/policepistol.webp"),
    (("pipe_pistol",), "/assets/wiki/pipepistol.webp"),
    (("eel54", "eel_54", "dmr"), "/assets/wiki/sniperriflevaster54nato308eelimportfoldabledmr.webp"),
    (("g_rifle", "blaster_rifle", "carbine"), "/assets/wiki/carbine.webp"),
    (("mg_15",), "/assets/wiki/mg15_762_machinegun.webp"),
    (("radiosmg", "smg"), "/assets/wiki/radiosmg.webp"),
    (("flamberge", "rusted_sword"), "/assets/wiki/flamberge.webp"),
    (("bastard",), "/assets/wiki/steelbastard_sword.webp"),
    (("falchion",), "/assets/wiki/steelfalchion_sword.webp"),
    (("akinakes",), "/assets/wiki/ironakinakessword.webp"),
    (("kopesh",), "/assets/wiki/bronzekopeshsword.webp"),
    (("shotel",), "/assets/wiki/shotelsicklesword.webp"),
    (("warhammer", "claw_hammer", "axe", "fine_steel_axe"), "/assets/wiki/steel_fine_axe.webp"),
    (("machete", "utility_knife", "knife"), "/assets/wiki/knife.webp"),
    (("lead_pipe", "shovel", "fists"), "/assets/wiki/lead_pipe.webp"),
    (("grenade", "fire_bottle", "sticky"), "/assets/wiki/firegrenade.webp"),
    (("crimson_serum",), "/assets/wiki/red_syringe.webp"),
    (("blue_serum",), "/assets/wiki/blue_syringe.webp"),
    (("yellow_serum",), "/assets/wiki/yellow_syringe.webp"),
    (("green_serum",), "/assets/wiki/green_syringe.webp"),
    (("black_serum",), "/assets/wiki/black_syringe.webp"),
    (("38_smith", "45_acp", "nato_7_62", "11mm"), "/assets/wiki/11mm.webp"),
    (("12_gauge",), "/assets/wiki/12gauge.webp"),
    (("cabbage", "spinach", "daal"), "/assets/wiki/spinachcan.webp"),
    (("cheesecake", "apple"), "/assets/wiki/goldenapple.webp"),
    (("quid", "vredit", "gold"), "/assets/wiki/vredit.webp"),
    (("coffee", "electrolyte"), "/assets/wiki/jackleaid.webp"),
    (("shuriken",), "/assets/wiki/shuriken.webp"),
    (("tome",), "/assets/wiki/paladintome.webp"),
    (("mint_luft",), "/assets/wiki/mintlufts.webp"),
    (("ruby_pins",), "/assets/wiki/rubypins.webp"),
    (("beer", "ale"), "/assets/wiki/vasterbeer.webp"),
    (("hooch", "brandy"), "/assets/wiki/firehooch.webp"),
    (("health_kit",), "/assets/wiki/healthkit.webp"),
    (("painkiller",), "/assets/wiki/painkiller.webp"),
    (("bow",), "/assets/wiki/wooden_bow.webp"),
    (("horn_bow",), "/assets/wiki/nomad_horn_bow.webp"),
    (("boomerang",), "/assets/wiki/boomerang.webp"),
    (("spear",), "/assets/wiki/bronzespear.webp"),
]

FACTION_KEYWORDS = {
    "firstman": ["firstman", "fritez", "redhead", "togi", "makky", "sun_elf"],
    "scavs":    ["rat", "pipe_jockey", "gas_masker", "masked", "trader_warnut", "nomad"],
    "vaster":   ["blubber", "sunken", "mystery", "skirt_zombie", "trollgre", "nord"],
    "mutants":  ["mutant", "frost_licker", "stix_walker", "jolt_bat", "minotaur", "bear", "wouse", "orc"],
    "saurians": ["lizard", "saurian", "pig", "outsider", "walrus", "seeker", "dark_elf", "skeleton", "undead"],
}

ERA_ORDER = ["radiopunk", "the_apathy", "armor_artillery", "wheelrot", "sand_sword", "ouroboros_lite"]


def first_num(val, default=0.0) -> float:
    m = re.search(r"-?\d+(?:\.\d+)?", str(val or ""))
    return float(m.group(0)) if m else default


def clean_txt(s: str) -> str:
    txt = str(s or "").replace('\\"', '"').replace("\\'", "'").strip()
    txt = re.sub(r'\\+$', "", txt).strip()
    if txt.startswith('"') and txt.endswith('"') and len(txt) >= 2:
        txt = txt[1:-1].strip()
    return txt


def icon_exists(web_path: str) -> bool:
    if not web_path:
        return False
    return (ROOT / urllib.parse.unquote(web_path.lstrip("/"))).exists()


def pick_icon(key: str, eras: dict) -> str:
    for ek in ERA_ORDER:
        er = eras.get(ek)
        if er and er.get("icon_web") and icon_exists(er["icon_web"]):
            return er["icon_web"]
    for needles, path in ICON_FALLBACKS:
        if any(n in key for n in needles) and icon_exists(path):
            return path
    return "/assets/wiki/vredit.webp" if icon_exists("/assets/wiki/vredit.webp") else ""


def classify_item(key: str, cat: str, row: dict) -> dict:
    low = key.lower()
    cat_l = cat.lower()
    dmg = int(first_num(row.get("damage"), 0))
    if any(w in low for w in ("syringe", "serum", "cocktail")):
        return {"role": "vice", "ap_cost": 1, "range": 0, "opt_range": 0, "damage": 0, "splash": 0, "knockback": 0, "status": "surge"}
    if any(w in low for w in ("luft", "mint", "petrichor", "ruby", "cig", "tobacco", "beer", "hooch", "martini", "brandy", "wine", "ale")):
        return {"role": "vice", "ap_cost": 1, "range": 0, "opt_range": 0, "damage": 0, "splash": 0, "knockback": 0, "status": "bpm_boost"}
    if any(w in low for w in ("health", "painkiller", "jackleaid", "cabbage", "apple", "spinach", "sardines", "skewer", "waterskin", "meat", "daal", "cheesecake", "peanut", "crackers", "mre")):
        return {"role": "heal", "ap_cost": 1, "range": 1, "opt_range": 1, "damage": 0, "splash": 0, "knockback": 0, "status": "heal"}
    if any(w in low for w in ("grenade", "bomb", "rocket", "chemthrower", "fire_bottle")):
        return {"role": "splash", "ap_cost": 1, "range": 9, "opt_range": 6, "damage": max(14, min(22, dmg or 16)), "splash": 1, "knockback": 1, "status": "yellow"}
    if cat_l == "melee" or any(w in low for w in ("lead_pipe", "knife", "machete", "sword", "flamberge", "warhammer", "hammer", "axe", "kopesh", "spear", "jav", "boomerang", "skull", "shuriken", "falchion", "bastard", "akinakes", "shotel")):
        is_thrown = any(w in low for w in ("shuriken", "throwing", "jav", "boomerang", "skull"))
        return {"role": "melee", "ap_cost": 1, "range": 4 if is_thrown else 1, "opt_range": 3 if is_thrown else 1, "damage": max(10, min(22, dmg or 12)), "splash": 0, "knockback": 1, "status": ""}
    if any(w in low for w in ("eel54", "eel_54", "dmr", "g_rifle", "blaster_rifle", "bolt", "carbine", "bow")):
        is_bow = "bow" in low
        return {"role": "sniper", "ap_cost": 1, "range": 14 if is_bow else 18, "opt_range": 8 if is_bow else 11, "damage": max(12, min(22, dmg or 15)), "splash": 0, "knockback": 0, "status": ""}
    if cat_l == "gun" or any(w in low for w in ("shotgun", "boomstick", "auto_5", "smg", "pistol", "revolver", "mg_15")):
        is_shot = "shotgun" in low or "boomstick" in low
        is_mg = "mg_15" in low or "smg" in low
        return {
            "role": "gun",
            "ap_cost": 1,
            "range": 9 if is_shot else (12 if is_mg else 11),
            "opt_range": 4 if is_shot else (7 if is_mg else 6),
            "damage": 15 if is_shot else max(9, min(18, dmg or 12)),
            "splash": 0,
            "knockback": 1 if is_shot else 0,
            "status": "",
        }
    return {"role": "misc", "ap_cost": 1, "range": 1, "opt_range": 1, "damage": min(20, dmg), "splash": 0, "knockback": 0, "status": ""}


def build_items() -> list[dict]:
    wiki = json.loads(WIKI_JSON.read_text(encoding="utf-8"))
    merged: dict[str, dict] = {}

    for entry in wiki:
        raw_key = entry["key"]
        if raw_key in SKIP_KEYS:
            continue
        ckey = CANON_MERGE.get(raw_key, raw_key)
        bucket = merged.setdefault(ckey, {"key": ckey, "title": "", "eras": {}, "aliases": []})
        clean_title = clean_txt(entry.get("title", ckey))
        if not bucket["title"] or raw_key == ckey:
            bucket["title"] = clean_title
        if clean_title and clean_title not in bucket["aliases"]:
            bucket["aliases"].append(clean_title)
        for ek, ed in entry.get("eras", {}).items():
            # Prefer canonical record if both collide in the same era
            if ek not in bucket["eras"] or raw_key == ckey:
                bucket["eras"][ek] = ed

    out = []
    for ckey in sorted(merged.keys()):
        entry = merged[ckey]
        eras = entry["eras"]
        pref = next((eras[ek] for ek in ERA_ORDER if ek in eras), None)
        if not pref:
            continue
        cat = clean_txt(pref.get("item_category", "Item"))
        if cat.lower() in ("evidence", "currency"):
            continue
        # Pick best non-empty description across merged eras
        desc = ""
        for ek in ERA_ORDER:
            if ek in eras:
                cand = clean_txt(eras[ek].get("description", ""))
                if len(cand) > len(desc):
                    desc = cand
        # Prefer numeric base_value across eras if pref lacks one
        val = int(first_num(pref.get("base_value"), 0))
        if val <= 0:
            for ek in ERA_ORDER:
                if ek in eras:
                    v = int(first_num(eras[ek].get("base_value"), 0))
                    if v > 0:
                        val = v
                        break
        tact = classify_item(ckey, cat, pref)
        out.append({
            "id": ckey,
            "display_name": clean_txt(entry["title"]),
            "aliases": [a for a in entry["aliases"] if a != clean_txt(entry["title"])],
            "eras": [ek for ek in ERA_ORDER if ek in eras],
            "category": cat,
            "icon": pick_icon(ckey, eras),
            "value": val or 15,
            "description": desc,
            **tact,
        })
    return out


def pretty_unit_name(stem: str) -> str:
    raw = stem.replace("_", " ").strip()
    raw = re.sub(r"\s+", " ", raw)
    # Keep short variant codes like 01D or 02B so units don't share identical names
    m = re.match(r"^([a-zA-Z]+?)(f?)(\d+[a-zA-Z]?)$", stem.replace("_", ""))
    if m and not stem.lower().endswith("_1a"):
        base, fem, code = m.groups()
        if fem and base.lower() not in ("elf", "dwarf"):
            return f"{base.title()} F-{code.upper()}"
        return f"{base.title()} {code.upper()}"
    return re.sub(r"\b1[ab]\b", "", raw, flags=re.I).strip().title() or stem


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
        name = pretty_unit_name(fp.stem)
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
    missing_icons = sum(1 for x in items if not x["icon"])
    print(f"[wrote] items_db.json ({len(items)} merged unique items, {missing_icons} without icon)")
    print(f"[wrote] roster_db.json ({sum(len(v) for v in roster.values())} sprites across {len(roster)} factions)")
    if args.out_godot:
        gp = Path(args.out_godot) / "data"
        gp.mkdir(parents=True, exist_ok=True)
        (gp / "items_db.json").write_text(json.dumps(items, indent=2), encoding="utf-8")
        (gp / "roster_db.json").write_text(json.dumps(roster, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()