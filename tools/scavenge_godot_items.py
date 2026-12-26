#!/usr/bin/env python3
"""tools/scavenge_godot_items.py — Cross-epoch Godot 3.5/4.7 + Armor&Artillery item sniffer."""
import json, re, shutil
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    Image = None

ROOT = Path(__file__).resolve().parent.parent
CFG_PATH = ROOT / "tools" / "scavenge_paths.json"
OUT_JSON = ROOT / "data" / "wiki_items.json"
WIKI_IMG_DIR = ROOT / "assets" / "wiki"

FIELDS = (
    "display_name", "description", "base_value", "item_category", "damage", "heavy_damage",
    "fire_rate", "ammo_type", "accuracy_spread_deg", "armor_rating", "hp_change",
    "mana_change", "bpm_change", "rot_meter_change", "is_weapon", "tags", "slot_type"
)

CANON_ALIASES = {
    "browning_auto_5_repeating_shotgun": "boomstick",
    "pump_action_shotgun": "pump_shotgun",
    "mg_15": "mg_15", "mg15": "mg_15",
    "flamberge_greatsword": "flamberge",
    "surplus_bolt_action_rifle": "g_rifle", "g_rifle": "g_rifle",
    "atlantis_menthol_cigarettes": "mint_luft_cigs", "mint_lufts": "mint_luft_cigs",
    "petrichor_reds_cigarettes": "ruby_pins_cigs", "ruby_pins": "ruby_pins_cigs",
    "1944_armored_pact_crimson_serum": "crimson_serum",
    "golden_adrenal_biokinetic_serum": "yellow_serum",
    "blue_phosphor_radar_serum": "blue_serum",
    "sump_sunken_tar_serum": "black_serum",
    "vaster_corp_beer": "vaster_beer", "imported_beer": "vaster_beer",
    "nomad_climbing_leash": "vaster_breaching_hook",
    "vaster_grapple_launcher": "vaster_breaching_hook",
    "rot_meat": "rot_meat", "radio_meat": "radio_meat",
}

def normalize_key(name: str) -> str:
    s = re.sub(r"(_data|_item)$", "", name.lower().strip())
    k = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    return CANON_ALIASES.get(k, k)

def save_icon_48(src: Path, dest_stem: str) -> str:
    if not src.exists():
        return ""
    WIKI_IMG_DIR.mkdir(parents=True, exist_ok=True)
    if Image is not None:
        out = WIKI_IMG_DIR / f"{dest_stem}.webp"
        with Image.open(src) as im:
            im = im.convert("RGBA").resize((48, 48), Image.NEAREST)
            im.save(out, "WEBP", lossless=True)
        return "/" + out.relative_to(ROOT).as_posix()
    out = WIKI_IMG_DIR / f"{dest_stem}{src.suffix.lower()}"
    shutil.copy2(src, out)
    return "/" + out.relative_to(ROOT).as_posix()

def parse_tres_safe(tres_path: Path, proj_root: Path) -> dict | None:
    ext_map = {}
    in_resource = False
    skip_sub = False
    data = {"source_file": tres_path.name}
    icon_res_id = None

    with tres_path.open("r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if len(line) > 4000:  # Ignore huge packed mesh/image byte lines
                continue
            s = line.strip()
            if s.startswith("[ext_resource"):
                m_id = re.search(r'\bid\s*=\s*"?([^"\s\]]+)"?', s)
                m_p = re.search(r'path="(res://[^"]+)"', s)
                if m_id and m_p:
                    ext_map[m_id.group(1)] = m_p.group(1)
                continue
            if s.startswith("[sub_resource"):
                skip_sub = True
                in_resource = False
                continue
            if s == "[resource]":
                skip_sub = False
                in_resource = True
                continue
            if skip_sub or not in_resource:
                continue
            if s.startswith("icon = ExtResource(") or s.startswith("icon=ExtResource("):
                m = re.search(r'ExtResource\(\s*"?([^"\)\s]+)"?\s*\)', s)
                if m:
                    icon_res_id = m.group(1)
                continue
            if "=" in s:
                k, v = [x.strip() for x in s.split("=", 1)]
                if k in FIELDS:
                    if k == "tags" and v.startswith("["):
                        data[k] = re.findall(r'"([^"]+)"', v)
                    else:
                        data[k] = v.strip('"')

    if "display_name" not in data:
        return None
    if icon_res_id and icon_res_id in ext_map:
        src_img = proj_root / ext_map[icon_res_id].replace("res://", "")
        if src_img.exists():
            data["icon_web"] = save_icon_48(src_img, normalize_key(tres_path.stem))
    return data

def scavenge_lite(lite_root: Path) -> list[dict]:
    cdb = lite_root / "ContentDB.gd"
    if not cdb.exists():
        return []
    out = []
    for line in cdb.read_text(encoding="utf-8", errors="ignore").splitlines():
        m = re.match(r'\s*_add_item\("([^"]+)",\s*(\{.*\})\)', line)
        if not m:
            continue
        item_id, body = m.group(1), m.group(2)
        g = lambda pat, d="": (re.search(pat, body).group(1) if re.search(pat, body) else d)
        png = lite_root / "assets_48" / "items" / f"{item_id}.png"
        out.append({
            "id": item_id,
            "display_name": g(r'"name":\s*"([^"]+)"', item_id),
            "item_category": g(r'"cat":\s*"([^"]+)"', "Item"),
            "base_value": g(r'"base_value":\s*(\d+)', "0"),
            "damage": g(r'"dmg":\s*(\d+)', ""),
            "icon_web": save_icon_48(png, f"lite_{item_id}") if png.exists() else "",
            "source_file": f"ContentDB.gd#{item_id}",
        })
    return out

def scavenge_armor_artillery() -> list[dict]:
    return [
        {"display_name": "Flamberge", "item_category": "Melee", "damage": "100", "description": "Capt. Warmachine's primary greatsword (Epoch II).", "source_file": "PlayerCharacter.gd"},
        {"display_name": "Warhammer", "item_category": "Melee", "damage": "100", "description": "2x brutality blunt trench hammer.", "source_file": "PlayerCharacter.gd"},
        {"display_name": "Rusted Sword", "item_category": "Melee", "damage": "130", "description": "Jagged trench blade (+30% dmg).", "source_file": "PlayerCharacter.gd"},
        {"display_name": "Boomstick", "item_category": "Gun", "damage": "25 x 20 pellets", "fire_rate": "0.65", "description": "Browning Auto 5 predecessor; trench meat-grinder.", "source_file": "PlayerCharacter.gd"},
        {"display_name": "MG 15", "item_category": "Gun", "damage": "20", "fire_rate": "0.055", "ammo_type": "11mm", "description": "High-RPM drum machine gun.", "source_file": "PlayerCharacter.gd"},
        {"display_name": "G-Rifle", "item_category": "Gun", "description": "Notzi grunt bolt-action rifle (also fielded scoped by snipers).", "source_file": "NotziGrunt.gd"},
        {"display_name": "Sticky Grenade", "item_category": "Thrown", "description": "Cookable 2.5s trench explosive.", "source_file": "PlayerCharacter.gd"},
        {"display_name": "1944 Crimson Serum", "item_category": "Narcotic", "description": "Bullrush size/lifesteal serum used by Grandpappy & Duke.", "source_file": "PlayerCharacter.gd"},
    ]

def main():
    cfg = json.loads(CFG_PATH.read_text(encoding="utf-8"))
    wiki = {}

    for game_key, info in cfg.items():
        p_str = info.get("path", "").strip()
        if not p_str:
            continue
        proj = Path(p_str)
        if not proj.exists():
            print(f"[warn] Missing path for {game_key}: {proj}")
            continue

        if game_key == "ouroboros_lite":
            rows = scavenge_lite(proj)
        elif game_key == "armor_artillery":
            rows = scavenge_armor_artillery()
        else:
            rows = []
            for f in proj.rglob("*.tres"):
                low_parts = [x.lower() for x in f.parts]
                # Skip Anthology inside the_apathy so eras don't double-count
                if game_key == "the_apathy" and "anthology" in low_parts:
                    continue
                if "items" in low_parts or "entities" in low_parts:
                    r = parse_tres_safe(f, proj)
                    if r is not None:
                        rows.append(r)

        for row in rows:
            ckey = normalize_key(row.get("display_name", row.get("source_file", "")))
            entry = wiki.setdefault(ckey, {"key": ckey, "title": row["display_name"], "eras": {}})
            entry["eras"][game_key] = {"era_label": info["era"], **row}
        print(f"[scavenged] {game_key}: {len(rows)} item(s)")

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(sorted(wiki.values(), key=lambda x: x["title"]), indent=2), encoding="utf-8")
    print(f"[wrote] {OUT_JSON.relative_to(ROOT)} ({len(wiki)} unique cross-era items)")

if __name__ == "__main__":
    main()