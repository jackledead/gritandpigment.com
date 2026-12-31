// games/radiopunk-tactics/js/names.js
// 6x expanded Sand Sword + Helltear/Oddom + 1990s Earth names, strict gender/species mapping & contextual titles
(function () {
  const NAMES_MALE = [
    // Sand Sword & Helltear/Oddom
    "Tariq", "Batu", "Gharon", "Vash", "Othman", "Xerxes", "Temujin", "Rostam",
    "Alaric", "Cyrus", "Hektor", "Karn", "Zale", "Malik", "Gideon", "Sargon",
    "Amir", "Darius", "Kael", "Tapwell", "Kelvyn", "Dhar", "Firol", "Fulwood",
    "Demillo", "Angus", "Darrington", "Mederick", "Arnolds", "Caradoc", "Fenrich",
    "Themon", "Chen", "Gip", "Zayn", "Brock", "Hassett", "Gezzo", "Forgelay",
    "Ariki", "Dashner", "Fralin", "Bernard", "Dimble", "Hedrick", "Kanno",
    "Idris", "Jabir", "Farid", "Qasim", "Rashid", "Hakim", "Nabil", "Salim",
    "Tarek", "Omar", "Bilal", "Zafar", "Suleiman", "Yusuf", "Hamza", "Kareem",
    "Mordecai", "Garrick", "Alden", "Corvus", "Tiber", "Vaelen", "Bramwell", "Orin",
    "Gavril", "Balthar", "Oswin", "Torvald", "Sigurd", "Eirik", "Leif", "Ragnar",
    "Ivar", "Bjorn", "Ulf", "Sten", "Halvard", "Soren", "Viggo", "Knut",
    "Branko", "Dragan", "Milo", "Niko", "Tomas", "Pavel", "Marek", "Dorian",
    "Lazlo", "Ferenc", "Zoltan", "Arpad", "Bogdan", "Tibor", "Gergo", "Sandro",
    "Rufus", "Gaius", "Titus", "Cassius", "Bram", "Thane", "Jorik", "Wulfric",
    // 1990s Earth
    "Chad", "Brett", "Trevor", "Garrett", "Shawn", "Kevin", "Derek", "Brad",
    "Travis", "Cody", "Corey", "Kyle", "Tyler", "Craig", "Todd", "Dale",
    "Wayne", "Duane", "Barry", "Randy", "Darnell", "Tyrone", "Hector", "Carlos",
    "Kenji", "Hiro", "Caleb", "Shane", "Seth", "Bryce", "Dustin", "Justin",
    "Jason", "Brandon", "Brian", "Eric", "Scott", "Mark", "Jeff", "Greg",
    "Keith", "Neil", "Curt", "Glen", "Rick", "Mitch", "Rodney", "Darryl",
    "Jerome", "Terrell", "Maurice", "Andre", "Cedric", "Vernon", "Lamar", "Ray",
    "Miguel", "Javier", "Rafael", "Diego", "Mateo", "Luis", "Sergio", "Jorge",
    "Marco", "Vince", "Tony", "Sal", "Dino", "Gino", "Frank", "Pete",
    "Shinji", "Takeshi", "Ryu", "Daisuke", "Akira", "Toshi", "Haru", "Jun",
    "Viktor", "Dmitri", "Sergei", "Yuri", "Oleg", "Anton", "Igor", "Mikhail",
    "Gareth", "Callum", "Alistair", "Nigel", "Clive", "Graham", "Malcolm", "Ian",
    "Clint", "Hank", "Boone", "Chet", "Wade", "Troy", "Blake", "Zack",
    "Nathan", "Jared", "Ryan", "Adam", "Josh", "Matt", "Nick", "Chris",
    "Danny", "Jimmy", "Billy", "Bobby", "Tommy", "Ricky", "Eddie", "Vinnie",
    "Koji", "Masaru", "Fumio", "Goro", "Nobu", "Seiji", "Tatsuo", "Kazuya",
  ];

  const NAMES_FEMALE = [
    // Sand Sword & Helltear/Oddom
    "Amara", "Zahra", "Sarnai", "Kassia", "Varia", "Neith", "Tomiris", "Aziza",
    "Cleo", "Thalassa", "Xenia", "Desta", "Nuru", "Borte", "Tethys", "Soraya",
    "Inara", "Amina", "Qamar", "Reeza", "Rahat", "Nurul", "Maram", "Fausta",
    "Chenda", "Jelma", "Mura", "Tamara", "Eos", "Elmire", "Suja", "Nour",
    "Jezabelle", "Ladan", "Suhair", "Kara", "Carmen", "Wen", "Valeri", "Nakia",
    "Jihan", "Farida", "Layla", "Samira", "Yasmin", "Huda", "Dalila", "Mina",
    "Zeinab", "Rana", "Salma", "Shirin", "Nadia", "Khadija", "Aisha", "Lubna",
    "Freya", "Sigrid", "Astrid", "Tora", "Ingrid", "Helga", "Signe", "Bodil",
    "Runa", "Ylva", "Thyra", "Frida", "Solveig", "Gudrun", "Hilda", "Alva",
    "Mirela", "Zora", "Irena", "Danica", "Milena", "Dragana", "Katya", "Anja",
    "Orla", "Brigid", "Maeve", "Siofra", "Niamh", "Fiona", "Moira", "Roisin",
    "Talia", "Miriam", "Ruth", "Esme", "Sabra", "Riva", "Dina", "Noa",
    "Isolde", "Vespera", "Nerissa", "Calista", "Aurelia", "Octavia", "Livia", "Marcia",
    "Sable", "Vela", "Nyra", "Kestrel", "Sola", "Yara", "Zoya", "Lina",
    // 1990s Earth
    "Heather", "Tiffany", "Brittany", "Courtney", "Ashley", "Amber", "Brenda", "Shannon",
    "Crystal", "Tammy", "Denise", "Monica", "Rachel", "Tanya", "Yolanda", "Keisha",
    "Latoya", "Marisol", "Stacy", "Kerry", "Nicole", "Melissa", "Stephanie", "Jennifer",
    "Michelle", "Jessica", "Amanda", "Megan", "Laura", "Sarah", "Emily", "Hannah",
    "Wendy", "Cindy", "Debra", "Linda", "Susan", "Karen", "Pamela", "Connie",
    "Donna", "Cheryl", "Carla", "Renee", "Rhonda", "Sheila", "Gina", "Tina",
    "Lori", "Terri", "Becky", "Kelly", "Kim", "Amy", "Beth", "Dawn",
    "Tonya", "Monique", "Ebony", "Vanessa", "Bianca", "Gabriela", "Luz", "Rosa",
    "Elena", "Silvia", "Beatriz", "Paloma", "Maribel", "Imelda", "Alma", "Celia",
    "Yumi", "Keiko", "Haruka", "Miki", "Aiko", "Naomi", "Rika", "Saki",
    "Yuki", "Mina", "Reiko", "Kumi", "Noriko", "Asuka", "Chiyo", "Eri",
    "Svetlana", "Olga", "Natasha", "Irina", "Galina", "Ludmila", "Oksana", "Marina",
    "Bridget", "Colleen", "Eileen", "Maureen", "Nora", "Peggy", "Diane", "Janet",
    "Margo", "Yvonne", "Valerie", "Darlene", "Jolene", "Wanda", "Bonnie", "Lorrie",
    "Tricia", "Brandi", "Misty", "Ginger", "April", "Autumn", "Summer", "Holly",
  ];

  // For masked / ambiguous / unspecified portraits so we never randomly misgender
  const NAMES_NEUTRAL = [
    "Jordan", "Casey", "Taylor", "Morgan", "Jamie", "Riley", "Devon", "Robin",
    "Dana", "Pat", "Tracy", "Avery", "Quinn", "Jesse", "Dakota", "Sam",
    "Alex", "Chris", "Lee", "Jo", "Kerry", "Terry", "Frankie", "Charlie",
    "Rowan", "Sage", "River", "Ash", "Reese", "Skylar", "Cameron", "Blake",
    "Rivet", "Knuckle", "Spoke", "Dusty", "Crank", "Tarp", "Wick", "Pell",
    "Silt", "Rust", "Flint", "Clinker", "Grit", "Mire", "Sump", "Slag",
    "Vex", "Crow", "Rook", "Wren", "Kestrel", "Pike", "Bramble", "Thistle",
    "Cinder", "Chalk", "Ochre", "Umber", "Iron", "Tin", "Brass", "Lead",
    "Gauge", "Valve", "Bolt", "Latch", "Hinge", "Spool", "Coil", "Pin",
    "Soot", "Grime", "Shale", "Loam", "Peat", "Brim", "Cairn", "Dredge",
    "Trench", "Kiln", "Foundry", "Gasket", "Flange", "Baffle", "Wrench", "Rasp",
  ];

  const LAST_NAMES = [
    // Desert / Sand Sword / Jackleverse
    "al-Rashid", "Khan", "Vex", "Ghul", "Bloodreaver", "Sand-Strider",
    "Au'Thron", "Drenn", "Vurgis", "Coldwater", "Ashwell", "Sump-Kin", "Ironjaw",
    "Ibn-Tariq", "Ibn-Zale", "al-Harbi", "Siltfoot", "Redrock", "Saltmarsh", "Highrise",
    "Kessler", "Vasterman", "Brimstone", "Rusthook", "Coilbreaker", "Pipewalk", "Duneward",
    "Blacklung", "Ochrehand", "Graveshift", "Pitborn", "Trencher", "Kilnborn", "Cairn",
    "O'Malley", "Rikard", "Sorenson", "Haldorsen", "Kovacs", "Novak", "Volkov", "Bauer",
    // 1990s Earth surnames
    "Miller", "Davis", "Garcia", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez",
    "Wilson", "Anderson", "Thomas", "Moore", "Jackson", "Martin", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Torres", "Hill", "Flores", "Green",
    "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell", "Carter",
    "Roberts", "Gomez", "Phillips", "Evans", "Turner", "Diaz", "Parker", "Cruz",
    "Tanaka", "Sato", "Suzuki", "Takahashi", "Watanabe", "Nakamura", "Kobayashi", "Kato",
    "Kowalski", "Zielinski", "Petrov", "Ivanov", "Sokolov", "Morozov", "Popov", "Kozlov",
  ];

  const TITLES_BY_LINEAGE = {
    "Macawkin":  ["the Plumed", "the Loud", "the Bright-Winged", "the Perch-Sitter", "the Squawker", "the Feather-Scarred"],
    "Sun Elf":   ["the Shining", "the Radiant", "the Sun-Blinded", "the Gilded", "the Exiled", "the Flare-Eyed"],
    "Dark Elf":  ["the Hollow-Eyed", "the Night-Cut", "the Void-Stained", "the Whispering", "the Shade-Bound"],
    "Pigfolk":   ["the Cleft-Footed", "the Stout", "the Tusked", "the Mud-Crowned", "the Unyielding", "the Bristle-Neck"],
    "Nord":      ["the Cold", "the Pale", "Frost-Born", "the Shiver-Blade", "the Ice-Spitter", "the Glacier-Trod"],
    "Nomad":     ["the Wanderer", "of the Sands", "the Dust-Walker", "the Parched", "the Dune-Runner", "the Heat-Shook"],
    "Saurian":   ["the Scaled", "Cold-Blooded", "the Tail-Chaser", "the River-Walker", "the Silt-Fang", "the Sun-Basker"],
    "Bearkin":   ["the Broad-Backed", "the Heavy-Pawed", "the Honey-Rot", "the Den-Breaker", "the Thick-Hid"],
    "Walruskin": ["the Blubber-Saint", "the Salt-Stained", "the Ice-Breaker", "the Old Tusk", "the Deep-Breather"],
    "Seeker":    ["the Curious", "the Scholar", "the Heretic", "the Margin-Writer", "the Lantern-Bearer"],
    "Undead":    ["the Dry", "the Rattle-Bone", "the Unburied", "the Dust-Lunged", "the Grave-Left"],
    "Orc":       ["the Broad-Jawed", "the Iron-Toothed", "the Heavy-Handed", "the Scarside"],
    "Minotaur":  ["the Horn-Crowned", "the Labyrinth-Lost", "the Bull-Necked"],
    "Trollgre":  ["the Bog-Heavy", "the Stone-Browed", "the Lump-Backed"],
    "Houndkin":  ["the Kennel-Born", "the Track-Nose", "the Ear-Notched"],
    "Sealkin":   ["the Slick-Back", "the Tide-Walker", "the Oil-Stained"],
    "Filterer":  ["the Charcoal-Lung", "the Sealed", "the Valve-Breather", "the Mask-Born", "the Wheezing"],
    "Feral":     ["the Rabid", "the Starving", "the Ankle-Biter", "the Skittering", "the Static-Touched"],
  };

  const TITLES_GENERAL = [
    "the Survivor", "the Unbroken", "the Scavenger", "the Quick",
    "the Strong", "the Wise", "the Brave", "the One-Eyed",
    "the Tin-Toothed", "the Half-Deaf", "the Bent", "the Unwashed",
    "the Stubborn", "the Scrap-Rich", "the Left-Handed", "the Flat-Footed",
    "the Night-Shift", "the Coupon-Clipper", "the Burned", "the Quiet",
  ];

  const TITLES_RELIGION = {
    deity:     ["the Zealous", "the Devout", "the Blessed", "the Altar-Fed"],
    demon:     ["the Forsaken", "the Blood-Drenched", "the Damned", "the Apnea-Cursed"],
    apathetic: ["the Silent", "the Hollow", "the Forgotten", "the Flatlined"],
  };

  const FERAL_SPECIES = {
    jolt_bat:     { species: "Jolt Bat",     atk: "Static Fang",  vocal: "SHRIEK", dmg: 12, move: 10, loot: "Static Gland", lootVal: 26, icon: "/assets/wiki/battery.webp" },
    frost_licker: { species: "Frost Licker", atk: "Frost Claw",   vocal: "SNARL",  dmg: 14, move: 9,  loot: "Frost Hide",   lootVal: 30, icon: "/assets/wiki/scrap_fur_resource.webp" },
    stix_walker:  { species: "Stix Walker",  atk: "Scissor Limb", vocal: "CLACK",  dmg: 15, move: 9,  loot: "Chitin Shard", lootVal: 32, icon: "/assets/wiki/scrap_bone_resource.webp" },
    wouse:        { species: "Wouse",        atk: "Gnaw Bite",    vocal: "SQUEAK", dmg: 10, move: 10, loot: "Raw Meat",     lootVal: 18, icon: "/assets/wiki/raw_mammalmeat_resource.webp" },
    rat:          { species: "Tunnel Rat",   atk: "Ragged Bite",  vocal: "HISS",   dmg: 11, move: 9,  loot: "Raw Meat",     lootVal: 18, icon: "/assets/wiki/raw_mammalmeat_resource.webp" },
  };

  // Explicit per-sprite overrides so known named portraits NEVER misgender or collapse into "Survivor"
  const EXPLICIT_ARCHETYPES = [
    { match: "makky",           species: "Macawkin",  gender: "Female", genderCode: "f" },
    { match: "redhead_woman",   species: "Redhead",   gender: "Female", genderCode: "f" },
    { match: "sunken_woman",    species: "Sunken",    gender: "Female", genderCode: "f" },
    { match: "skirt_zombie",    species: "Rotter",    gender: "Female", genderCode: "f" },
    { match: "togi",            species: "Runner",    gender: "Neutral", genderCode: "nb" },
    { match: "firstman",        species: "Firstman",  gender: "Male",   genderCode: "m", isFirstman: true },
    { match: "pigboy",          species: "Pigfolk",   gender: "Male",   genderCode: "m" },
    { match: "trader_warnut",   species: "Trader",    gender: "Neutral", genderCode: "nb" },
    { match: "mystery_dealer",  species: "Fixer",     gender: "Neutral", genderCode: "nb" },
    { match: "blubber_beggar",  species: "Blubberkin", gender: "Neutral", genderCode: "nb" },
    { match: "pipe_jockey",     species: "Pipe Jockey", gender: "Neutral", genderCode: "nb" },
    { match: "gas_masker",      species: "Filterer",  gender: "Neutral", genderCode: "nb" },
    { match: "filterer",        species: "Filterer",  gender: "Neutral", genderCode: "nb" },
    { match: "masked",          species: "Masked",    gender: "Neutral", genderCode: "nb" },
    { match: "rat_scav",        species: "Rat Scav",  gender: "Neutral", genderCode: "nb" },
    { match: "bear",            species: "Bearkin",   gender: "Neutral", genderCode: "nb" },
    { match: "walrus",          species: "Walruskin", gender: "Neutral", genderCode: "nb" },
    { match: "outsider_canine", species: "Houndkin",  gender: "Neutral", genderCode: "nb" },
    { match: "outsider_seal",   species: "Sealkin",   gender: "Neutral", genderCode: "nb" },
  ];

  const PERSONALITIES = [
    "greedy", "bold", "cautious", "scavenger", "brawler", "sniper", "pack", "zealot", "mercy",
  ];

  const pick = (a) => a[(Math.random() * a.length) | 0];

  function detectGender(stem) {
    // Strict checks first: "female" before "male", word-boundary/suffix checks for sprite codes like pigpersonf01a / nordf02a
    if (/(female|woman|girl|lady|sister|queen|madam)/.test(stem)) return { gender: "Female", genderCode: "f" };
    if (/(\bmale|maleavatar|_m\d|[a-z]m\d\d|\bman\b|\bboy\b|king|brother)/.test(stem)) return { gender: "Male", genderCode: "m" };
    if (/(personf\d|lizardf\d|nordf\d|nomadf\d|orcf\d|seekerf\d|elff\d|_f\d|_f$)/.test(stem)) return { gender: "Female", genderCode: "f" };
    return { gender: "Neutral", genderCode: "nb" };
  }

  function resolveSpriteMeta(spriteObj) {
    const file = String(spriteObj?.file || spriteObj?.img || "").toLowerCase();
    const stem = file.split("/").pop().replace(/\.(png|webp|jpg)$/i, "");

    // Feral non-sentient beasts ONLY
    if (stem === "rat") return { isFeral: true, spec: FERAL_SPECIES.rat, species: "Tunnel Rat", gender: "None", genderCode: "nb" };
    for (const k of ["jolt_bat", "frost_licker", "stix_walker", "wouse"]) {
      if (stem.includes(k)) return { isFeral: true, spec: FERAL_SPECIES[k], species: FERAL_SPECIES[k].species, gender: "None", genderCode: "nb" };
    }

    // Explicit table (fixes Makky -> Female Macawkin, keeps Bear & Walrus sentient, etc.)
    const explicit = EXPLICIT_ARCHETYPES.find((e) => stem.includes(e.match));
    const gDet = detectGender(stem);
    let species = explicit ? explicit.species : "Scavenger";
    let gender = (explicit && gDet.genderCode === "nb") ? explicit.gender : (gDet.genderCode !== "nb" ? gDet.gender : "Neutral");
    let genderCode = (explicit && gDet.genderCode === "nb") ? explicit.genderCode : gDet.genderCode;

    if (!explicit) {
      if (stem.includes("pig")) species = "Pigfolk";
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
      else if (stem.includes("mutant")) species = "Mutant";
      else if (stem.includes("fritez")) species = "Firstman";
    }

    return {
      isFeral: false,
      spec: null,
      species,
      gender,
      genderCode,
      isFirstman: !!explicit?.isFirstman || species === "Firstman",
    };
  }

  function cleanRosterPool(rosterObj, facId) {
    const raw = (rosterObj?.[facId] && rosterObj[facId].length) ? rosterObj[facId] : [{ name: "Scav", img: "", file: "" }];
    return raw.filter((sp) => !String(sp.file || sp.img || "").toLowerCase().includes("fritez"));
  }

  function contextualSuffix(meta, ctx) {
    ctx = ctx || {};
    const cands = [];
    if (meta.isFeral) cands.push(...TITLES_BY_LINEAGE.Feral);
    else if (TITLES_BY_LINEAGE[meta.species]) cands.push(...TITLES_BY_LINEAGE[meta.species]);

    const wepRole = ctx.weapon?.role || "";
    const wepName = String(ctx.weapon?.display_name || "").toLowerCase();
    if (wepRole === "sniper" || /dmr|rifle|bow|carbine/.test(wepName)) {
      cands.push("the Long-Shot", "the Deadeye", "the Needle-Driver", "the Far-Seer");
    } else if (/shotgun|boomstick/.test(wepName)) {
      cands.push("the Door-Kicker", "the Buckshot-Deaf", "the Splatter-Hand");
    } else if (!ctx.weapon && ctx.melee) {
      cands.push("the Chopper", "the Rust-Edged", "the Bone-Breaker");
    }

    const nc = ctx.nade?.color || "";
    if (nc === "black" || ctx.tarred) cands.push("the Tar-Soaked", "the Sump-Drinker", "the Black-Lunger", "the Coughing");
    else if (nc === "yellow") cands.push("the Singed", "the Ash-Chewer", "the Match-Struck");
    else if (nc === "blue") cands.push("the Blinking", "the Static-Mind", "the Twice-Seen");
    else if (nc === "green") cands.push("the Moss-Born", "the Vine-Tangled", "the Briar-Knuckle");
    else if (nc === "red") cands.push("the Blood-Drenched", "the Vein-Licker", "the Crimson-Touched");

    if (!cands.length) cands.push(...TITLES_GENERAL);
    else if (Math.random() < 0.25) cands.push(...TITLES_GENERAL);

    if (!meta.isFeral && Math.random() < 0.22) {
      const rKey = pick(["deity", "demon", "apathetic"]);
      return pick(TITLES_RELIGION[rKey]);
    }
    return pick(cands);
  }

  function pickFirstNameByGender(meta) {
    const gc = meta.genderCode || (meta.gender === "Female" ? "f" : meta.gender === "Male" ? "m" : "nb");
    if (gc === "f") return pick(NAMES_FEMALE);
    if (gc === "m") return pick(NAMES_MALE);
    return pick(NAMES_NEUTRAL);
  }

  function generateCharacterName(meta, ctx, usedNames) {
    usedNames = usedNames || new Set();
    if (meta.isFirstman && !usedNames.has("Firstman")) {
      usedNames.add("Firstman");
      return "Firstman";
    }
    let full = "";
    for (let tries = 0; tries < 14; tries++) {
      if (meta.isFeral) {
        full = Math.random() < 0.45 ? `${meta.species} ${contextualSuffix(meta, ctx)}` : meta.species;
      } else {
        const base = pickFirstNameByGender(meta);
        const r = Math.random();
        if (r < 0.40) full = `${base} ${contextualSuffix(meta, ctx)}`;
        else if (r < 0.65) full = `${base} ${pick(LAST_NAMES)}`;
        else full = base;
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
    NAMES_NEUTRAL,
    LAST_NAMES,
    TITLES_BY_LINEAGE,
    TITLES_GENERAL,
    TITLES_RELIGION,
    FERAL_SPECIES,
    PERSONALITIES,
    EXPLICIT_ARCHETYPES,
    resolveSpriteMeta,
    cleanRosterPool,
    generateCharacterName,
    contextualSuffix,
    rollPersonality,
    shortItemLabel,
  };
})();