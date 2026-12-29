// games/radiopunk-tactics/js/names.js
// Expanded Helltear / Oddom Desert / Sand Sword name pool, 44+ context titles & species classifier
(function () {
  const NAMES_MALE = [
    "Tariq", "Batu", "Gharon", "Vash", "Othman", "Xerxes", "Temujin", "Rostam",
    "Alaric", "Cyrus", "Hektor", "Karn", "Zale", "Malik", "Gideon", "Sargon",
    "Amir", "Darius", "Kael", "Tapwell", "Kelvyn", "Dhar", "Firol", "Fulwood",
    "Demillo", "Angus", "Darrington", "Mederick", "Arnolds", "Caradoc", "Fenrich",
    "Themon", "Chen", "Gip", "Zayn", "Brock", "Hassett", "Gezzo", "Forgelay",
    "Ariki", "Dashner", "Fralin", "Bernard", "Dimble", "Hedrick", "Kanno",
  ];

  const NAMES_FEMALE = [
    "Amara", "Zahra", "Sarnai", "Kassia", "Varia", "Neith", "Tomiris", "Aziza",
    "Cleo", "Thalassa", "Xenia", "Desta", "Nuru", "Borte", "Tethys", "Soraya",
    "Inara", "Amina", "Qamar", "Reeza", "Rahat", "Nurul", "Maram", "Fausta",
    "Chenda", "Jelma", "Mura", "Tamara", "Eos", "Elmire", "Suja", "Nour",
    "Jezabelle", "Ladan", "Suhair", "Kara", "Carmen", "Wen", "Valeri", "Nakia", "Jihan",
  ];

  const LAST_NAMES = [
    "al-Rashid", "Khan", "Vex", "Ghul", "Bloodreaver", "Sand-Strider",
    "Au'Thron", "Drenn", "Vurgis", "Coldwater", "Ashwell", "Sump-Kin", "Ironjaw",
  ];

  // 44+ context-aware titles tied to lineage, animal, weapon, grenade/tar/start status
  const TITLES_BY_LINEAGE = {
    "Sun Elf":   ["the Shining", "the Radiant", "the Sun-Blinded", "the Gilded", "the Exiled"],
    "Dark Elf":  ["the Hollow-Eyed", "the Night-Cut", "the Void-Stained", "the Whispering"],
    "Pigfolk":   ["the Cleft-Footed", "the Stout", "the Tusked", "the Mud-Crowned", "the Unyielding"],
    "Nord":      ["the Cold", "the Pale", "Frost-Born", "the Shiver-Blade", "the Ice-Spitter"],
    "Nomad":     ["the Wanderer", "of the Sands", "the Dust-Walker", "the Parched", "the Dune-Runner"],
    "Saurian":   ["the Scaled", "Cold-Blooded", "the Tail-Chaser", "the River-Walker", "the Silt-Fang"],
    "Bearkin":   ["the Broad-Backed", "the Heavy-Pawed", "the Honey-Rot", "the Den-Breaker"],
    "Walruskin": ["the Blubber-Saint", "the Salt-Stained", "the Ice-Breaker", "the Old Tusk"],
    "Seeker":    ["the Curious", "the Scholar", "the Heretic", "the Margin-Writer"],
    "Undead":    ["the Dry", "the Rattle-Bone", "the Unburied"],
    "Feral":     ["the Rabid", "the Starving", "the Ankle-Biter", "the Skittering", "the Static-Touched"],
  };

  const TITLES_GENERAL = [
    "the Survivor", "the Unbroken", "the Scavenger", "the Quick",
    "the Strong", "the Wise", "the Brave", "the One-Eyed",
    "the Tin-Toothed", "the Half-Deaf", "the Bent", "the Unwashed",
  ];

  const TITLES_RELIGION = {
    deity:     ["the Zealous", "the Devout", "the Blessed"],
    demon:     ["the Forsaken", "the Blood-Drenched", "the Damned"],
    apathetic: ["the Silent", "the Hollow", "the Forgotten"],
  };

  const FERAL_SPECIES = {
    jolt_bat:     { species: "Jolt Bat",     atk: "Static Fang",  vocal: "SHRIEK", dmg: 12, move: 10, loot: "Static Gland", lootVal: 26, icon: "/assets/wiki/battery.webp" },
    frost_licker: { species: "Frost Licker", atk: "Frost Claw",   vocal: "SNARL",  dmg: 14, move: 9,  loot: "Frost Hide",   lootVal: 30, icon: "/assets/wiki/scrap_fur_resource.webp" },
    stix_walker:  { species: "Stix Walker",  atk: "Scissor Limb", vocal: "CLACK",  dmg: 15, move: 9,  loot: "Chitin Shard", lootVal: 32, icon: "/assets/wiki/scrap_bone_resource.webp" },
    wouse:        { species: "Wouse",        atk: "Gnaw Bite",    vocal: "SQUEAK", dmg: 10, move: 10, loot: "Raw Meat",     lootVal: 18, icon: "/assets/wiki/raw_mammalmeat_resource.webp" },
    rat:          { species: "Tunnel Rat",   atk: "Ragged Bite",  vocal: "HISS",   dmg: 11, move: 9,  loot: "Raw Meat",     lootVal: 18, icon: "/assets/wiki/raw_mammalmeat_resource.webp" },
  };

  const PERSONALITIES = [
    "greedy", "bold", "cautious", "scavenger", "brawler", "sniper", "pack", "zealot", "mercy",
  ];

  const pick = (a) => a[(Math.random() * a.length) | 0];

  function resolveSpriteMeta(spriteObj) {
    const file = String(spriteObj?.file || spriteObj?.img || "").toLowerCase();
    const stem = file.split("/").pop().replace(/\.(png|webp|jpg)$/i, "");
    if (stem === "rat") return { isFeral: true, spec: FERAL_SPECIES.rat, species: "Tunnel Rat", gender: "None" };
    for (const k of ["jolt_bat", "frost_licker", "stix_walker", "wouse"]) {
      if (stem.includes(k)) return { isFeral: true, spec: FERAL_SPECIES[k], species: FERAL_SPECIES[k].species, gender: "None" };
    }
    const femHint = /(woman|female|girl|f\d|_f|pigpersonf|lizardf|nordf|nomadf|orcf|seekerf)/.test(stem);
    const gender = femHint ? "Female" : "Male";
    let species = "Survivor";
    if (stem.includes("firstman") || stem.includes("fritez")) species = "Firstman";
    else if (stem.includes("bear")) species = "Bearkin";
    else if (stem.includes("walrus")) species = "Walruskin";
    else if (stem.includes("pig")) species = "Pigfolk";
    else if (stem.includes("saurian") || stem.includes("lizard")) species = "Saurian";
    else if (stem.includes("sun_elf")) species = "Sun Elf";
    else if (stem.includes("dark_elf")) species = "Dark Elf";
    else if (stem.includes("nord")) species = "Nord";
    else if (stem.includes("nomad")) species = "Nomad";
    else if (stem.includes("orc")) species = "Orc";
    else if (stem.includes("minotaur")) species = "Minotaur";
    else if (stem.includes("trollgre")) species = "Trollgre";
    else if (stem.includes("seeker")) species = "Seeker";
    else if (stem.includes("skeleton") || stem.includes("undead")) species = "Undead";
    else if (stem.includes("gas_masker")) species = "Filterer";
    else if (stem.includes("pipe_jockey")) species = "Pipe Jockey";
    else if (stem.includes("rat_scav")) species = "Rat Scav";
    else if (stem.includes("blubber")) species = "Blubberkin";
    else if (stem.includes("sunken")) species = "Sunken";
    else if (stem.includes("trader")) species = "Trader";
    else if (stem.includes("mutant")) species = "Mutant";
    else if (stem.includes("masked")) species = "Masked";
    else if (stem.includes("outsider_canine")) species = "Houndkin";
    else if (stem.includes("outsider_seal")) species = "Sealkin";
    return { isFeral: false, spec: null, species, gender, isFirstman: species === "Firstman" };
  }

  function cleanRosterPool(rosterObj, facId) {
    const raw = (rosterObj?.[facId] && rosterObj[facId].length) ? rosterObj[facId] : [{ name: "Scav", img: "", file: "" }];
    // Never spawn ancestor duplicate "fritez_1a" in Radiopunk era
    return raw.filter((sp) => !String(sp.file || sp.img || "").toLowerCase().includes("fritez"));
  }

  function contextualSuffix(meta, ctx) {
    ctx = ctx || {};
    const cands = [];
    // Lineage / species pool
    if (meta.isFeral) cands.push(...TITLES_BY_LINEAGE.Feral);
    else if (TITLES_BY_LINEAGE[meta.species]) cands.push(...TITLES_BY_LINEAGE[meta.species]);
    // Weapon-tied suffixes
    const wepRole = ctx.weapon?.role || "";
    const wepName = String(ctx.weapon?.display_name || "").toLowerCase();
    if (wepRole === "sniper" || /dmr|rifle|bow|carbine/.test(wepName)) {
      cands.push("the Long-Shot", "the Deadeye", "the Needle-Driver", "the Far-Seer");
    } else if (/shotgun|boomstick/.test(wepName)) {
      cands.push("the Door-Kicker", "the Buckshot-Deaf", "the Splatter-Hand");
    } else if (!ctx.weapon && ctx.melee) {
      cands.push("the Chopper", "the Rust-Edged", "the Bone-Breaker");
    }
    // Starting grenade / tar / status suffixes
    const nc = ctx.nade?.color || "";
    if (nc === "black" || ctx.tarred) cands.push("the Tar-Soaked", "the Sump-Drinker", "the Black-Lunger", "the Coughing");
    else if (nc === "yellow") cands.push("the Singed", "the Ash-Chewer", "the Match-Struck");
    else if (nc === "blue") cands.push("the Blinking", "the Static-Mind", "the Twice-Seen");
    else if (nc === "green") cands.push("the Moss-Born", "the Vine-Tangled", "the Briar-Knuckle");
    else if (nc === "red") cands.push("the Blood-Drenched", "the Vein-Licker", "the Crimson-Touched");

    if (!cands.length) cands.push(...TITLES_GENERAL);
    else if (Math.random() < 0.25) cands.push(...TITLES_GENERAL);

    // 25% religious override mirroring Sand Sword
    if (!meta.isFeral && Math.random() < 0.25) {
      const rKey = pick(["deity", "demon", "apathetic"]);
      return pick(TITLES_RELIGION[rKey]);
    }
    return pick(cands);
  }

  function generateCharacterName(meta, ctx, usedNames) {
    usedNames = usedNames || new Set();
    if (meta.isFirstman && !usedNames.has("Firstman")) {
      usedNames.add("Firstman");
      return "Firstman";
    }
    let full = "";
    for (let tries = 0; tries < 10; tries++) {
      if (meta.isFeral) {
        const base = meta.species;
        full = Math.random() < 0.45 ? `${base} ${contextualSuffix(meta, ctx)}` : base;
      } else {
        const base = meta.gender === "Female" ? pick(NAMES_FEMALE) : pick(NAMES_MALE);
        const r = Math.random();
        if (r < 0.42) full = `${base} ${contextualSuffix(meta, ctx)}`;
        else if (r < 0.62) {
          const last = Math.random() < 0.25 ? `Ibn-${pick(NAMES_MALE)}` : pick(LAST_NAMES);
          full = `${base} ${last}`;
        } else full = base;
      }
      if (!usedNames.has(full)) break;
    }
    usedNames.add(full);
    return full;
  }

  function rollPersonality(isFeral) {
    if (isFeral) return pick(["bold", "pack", "scavenger", "brawler"]);
    return pick(PERSONALITIES);
  }

  function shortItemLabel(name) {
    const clean = String(name || "").trim();
    if (!clean) return "Empty";
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 10);
    if (parts[0].toLowerCase() === "raw" && parts.length >= 2) return `Raw ${parts[parts.length - 1]}`.slice(0, 12);
    if (parts[0].length + parts[1].length <= 10) return `${parts[0]} ${parts[1]}`;
    return parts[parts.length - 1].slice(0, 11);
  }

  window.RPTNames = {
    NAMES_MALE,
    NAMES_FEMALE,
    LAST_NAMES,
    TITLES_BY_LINEAGE,
    TITLES_GENERAL,
    TITLES_RELIGION,
    FERAL_SPECIES,
    PERSONALITIES,
    resolveSpriteMeta,
    cleanRosterPool,
    generateCharacterName,
    contextualSuffix,
    rollPersonality,
    shortItemLabel,
  };
})();