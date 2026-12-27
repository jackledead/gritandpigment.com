#!/usr/bin/env python3
"""tools/inject_scraped_items.py — Converts data/wiki_items.json into items_db.json with icon fallbacks."""
import argparse, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIKI_JSON = ROOT / "data" / "wiki_items.json"
DEFAULT_OUT = ROOT / "games" / "radiopunk-tactics" / "data" / "items_db.json"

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
    low = (key + " " + cat).lower()
    dmg = int(first_num(row.get("damage"), 0))
    if any(w in low for w in ("syringe", "serum", "cocktail")):
        return {"role": "syringe", "ap_cost": 1, "range": 1, "damage": max(0, dmg), "splash": 0, "knockback": 0,
                "status": "vice_surge", "vice_spike": 2, "vice_crash": 1}
    if any(w in low for w in ("luft", "mint", "petrichor", "ruby", "cig", "tobacco", "beer", "hooch", "martini", "brandy", "wine", "ale")):
        return {"role": "vice", "ap_cost": 1, "range": 0, "damage": 0, "splash": 0, "knockback": 0,
                "status": "bpm_boost", "vice_spike": 2, "vice_crash": 1}
    if any(w in low for w in ("health", "painkiller", "jackleaid", "cabbage", "apple", "spinach", "sardines", "skewer", "waterskin", "meat", "daal", "cheesecake")):
        return {"role": "heal", "ap_cost": 1, "range": 1, "damage": 0, "splash": 0, "knockback": 0,
                "status": "purge_rot", "vice_spike": 0, "vice_crash": 0}
    if any(w in low for w in ("grenade", "bomb", "rocket", "chemthrower", "fire_bottle")):
        return {"role": "splash", "ap_cost": 2, "range": 6, "damage": max(14, dmg or 18), "splash": 1, "knockback": 1,
                "status": "burn" if "fire" in low else "acid", "vice_spike": 0, "vice_crash": 0}
    if any(w in low for w in ("grapple", "leash", "hook")):
        return {"role": "grapple", "ap_cost": 1, "range": 6, "damage": max(4, dmg), "splash": 0, "knockback": -2,
                "status": "pull", "vice_spike": 0, "vice_crash": 0}
    if any(w in low for w in ("dmr", "eel", "bolt", "carbine", "rifle", "bow")):
        return {"role": "sniper", "ap_cost": 2, "range": 9, "damage": max(12, dmg or 14), "splash": 0, "knockback": 0,
                "status": "", "vice_spike": 0, "vice_crash": 0}
    if any(w in low for w in ("shotgun", "boomstick", "auto_5", "smg", "pistol", "revolver", "mg_15")) or cat.lower() == "gun":
        return {"role": "gun", "ap_cost": 2, "range": 5 if "shotgun" in low or "boomstick" in low else 6,
                "damage": max(9, dmg or 11), "splash": 0, "knockback": 1 if "shotgun" in low or "boomstick" in low else 0,
                "status": "", "vice_spike": 0, "vice_crash": 0}
    if any(w in low for w in ("lead_pipe", "knife", "machete", "sword", "flamberge", "warhammer", "hammer", "axe", "kopesh", "spear", "jav", "boomerang", "skull", "shuriken")) or cat.lower() == "melee":
        return {"role": "melee", "ap_cost": 1, "range": 4 if any(x in low for x in ("throw", "boomerang", "skull", "jav", "shuriken")) else 1,
                "damage": max(8, dmg or 10), "splash": 0, "knockback": 1, "status": "shock" if "shock" in low else "", "vice_spike": 0, "vice_crash": 0}
    return {"role": "misc", "ap_cost": 1, "range": 1, "damage": dmg, "splash": 0, "knockback": 0, "status": "", "vice_spike": 0, "vice_crash": 0}

def build_db() -> list[dict]:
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
            "id": entry["key"],
            "display_name": clean_txt(entry["title"]),
            "eras": list(eras.keys()),
            "category": cat,
            "icon": pick_icon(entry["key"], eras),
            "value": int(first_num(pref.get("base_value"), 10)),
            "description": clean_txt(pref.get("description", "")),
            **tact,
        })
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--out-godot", default="")
    args = ap.parse_args()
    db = build_db()
    if args.dry_run:
        by_role = {}
        for x in db:
            by_role[x["role"]] = by_role.get(x["role"], 0) + 1
        print(f"[dry-run] {len(db)} items:", by_role)
        return
    DEFAULT_OUT.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_OUT.write_text(json.dumps(db, indent=2), encoding="utf-8")
    print(f"[wrote] {DEFAULT_OUT.relative_to(ROOT)} ({len(db)} items, all icons filled)")
    if args.out_godot:
        gp = Path(args.out_godot) / "data" / "items_db.json"
        gp.parent.mkdir(parents=True, exist_ok=True)
        gp.write_text(json.dumps(db, indent=2), encoding="utf-8")
        print(f"[wrote] {gp}")

if __name__ == "__main__":
    main()