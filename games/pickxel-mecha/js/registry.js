// js/registry.js
// Data & Registry Module - Contains all game constants and definitions
// This file reduces token waste in AI context by centralizing all data definitions

// ── Element definitions for weapon/projectile types ───────────────────────────
const ELEMENTS = {
    Physical:{ color:'#c0c0c0',glow:'#ffffff',trailColor:'#88888888',shape:'bullet',  desc:'Physical'},
    Heat:    { color:'#ff4500',glow:'#ff8c00',trailColor:'#ff220055',shape:'plasma',  desc:'Heat'    },
    Cold:    { color:'#00cfff',glow:'#aaeeff',trailColor:'#00cfff44',shape:'shard',   desc:'Cold'    },
    Acid:    { color:'#39ff14',glow:'#7fff00',trailColor:'#39ff1444',shape:'blob',    desc:'Acid'    },
    Light:   { color:'#fff700',glow:'#fffaaa',trailColor:'#fff70077',shape:'beam',    desc:'Light'   },
    Nuclear: { color:'#b700ff',glow:'#ff00ff',trailColor:'#b700ff55',shape:'pulse',   desc:'Nuclear' },
};

// ── Weapon categories with stats and properties ──────────────────────────────
const WEAPON_CATEGORIES = {
    handgun:         {spread:[0,8],  speed:[480,680], dmgMult:[1,1.8],  fireRate:[280,480],  fireMode:'semi',  projCount:[1,1],  subtype:'gun',     ammoCost:[1,2],  recoil:'low',  noise:[15,25] },
    assault_rifle:   {spread:[2,10], speed:[680,920], dmgMult:[0.9,1.5],fireRate:[80,160],   fireMode:'auto',  projCount:[1,1],  subtype:'gun',     ammoCost:[1,2],  recoil:'med',  noise:[25,40] },
    sniper:          {spread:[0,2],  speed:[1400,2200],dmgMult:[3,6],   fireRate:[900,1800], fireMode:'semi',  projCount:[1,1],  subtype:'gun',     ammoCost:[2,4],  edgePenalty:0, noise:[30,50] },
    shotgun:         {spread:[20,38],speed:[480,680], dmgMult:[0.7,1.2],fireRate:[550,950],  fireMode:'semi',  projCount:[5,9],  subtype:'gun',     ammoCost:[3,6],  recoil:'high', noise:[60,90] },
    smg:             {spread:[5,16], speed:[480,680], dmgMult:[0.55,1], fireRate:[55,115],   fireMode:'auto',  projCount:[1,1],  subtype:'gun',     ammoCost:[1,1],  recoil:'low',  noise:[20,35] },
    minigun:         {spread:[8,22], speed:[680,920], dmgMult:[0.6,1],  fireRate:[28,58],    fireMode:'auto',  projCount:[1,1],  subtype:'gun',     ammoCost:[2,3],  spinup:true, noise:[40,65] },
    grenade_launcher:{spread:[0,5],  speed:[420,620], dmgMult:[3.5,6],  fireRate:[1000,2000],fireMode:'semi',  projCount:[1,1],  subtype:'grenade', ammoCost:[5,10], recoil:'high', noise:[70,100] },
    rocket_launcher: {spread:[0,4],  speed:[360,560], dmgMult:[6,12],   fireRate:[1600,3200],fireMode:'semi',  projCount:[1,1],  subtype:'rocket',  ammoCost:[8,15], recoil:'high', noise:[80,120] },
    flechette:       {spread:[10,22],speed:[580,800], dmgMult:[0.4,0.8],fireRate:[90,200],   fireMode:'auto',  projCount:[3,7],  subtype:'gun',     ammoCost:[2,4],  recoil:'med',  noise:[30,50] },
    carbine:         {spread:[3,10], speed:[640,860], dmgMult:[0.85,1.6],fireRate:[200,360], fireMode:'burst', projCount:[1,3],  subtype:'gun',     ammoCost:[1,3],  recoil:'low',  noise:[20,35] },
};
const WEAPON_CATEGORY_KEYS = Object.keys(WEAPON_CATEGORIES);

// ── Melee weapon categories with stats ───────────────────────────────────────
const MELEE_CATEGORIES = {
    sword:   {dmg:[20,40],reach:[55,80],swingMs:[320,520],swingArc:155,names:['Scrap Blade','Pipe Sword','Corroded Saber','Junk Cleaver'],noise:[10,20]},
    knife:   {dmg:[7,14], reach:[18,32],swingMs:[80,150], swingArc:75, names:['Shiv','Crude Knife','Scrap Dagger','Broken Blade'],noise:[5,15]},
    knuckles:{dmg:[4,9],  reach:[10,18],swingMs:[60,110], swingArc:55, names:['Iron Knuckles','Scrap Fists','Spiked Grip','Welded Knucks'],noise:[8,18]},
    baton:   {dmg:[11,22],reach:[28,48],swingMs:[150,260],swingArc:115,names:['Lead Pipe','Steel Rod','Shock Baton','Riot Stick'],noise:[12,25]},
    cudgel:  {dmg:[17,32],reach:[28,52],swingMs:[200,360],swingArc:95, names:['Spiked Club','Crude Mace','Scrap Cudgel','Studded Bat'],noise:[15,30]},
    axe:     {dmg:[24,44],reach:[33,55],swingMs:[400,620],swingArc:90, names:['Pipe Axe','Cleaver','Salvage Hatchet','Rust Axe'],noise:[20,40]},
    hammer:  {dmg:[34,58],reach:[24,40],swingMs:[580,900],swingArc:75, names:['Sledge','Scrap Hammer','Pile Driver','Weld Maul'],noise:[25,50]},
};

// ── Biome definitions with environmental properties ──────────────────────────
const BIOME_DEFS = {
    wasteland:     {skyColor:'#87CEEB',groundTex:'dirt', groundHue:30, label:'Wasteland',     nodeColor:'#ff6644', precipType:'rain'},
    nuclear_winter:{skyColor:'#b0c8d8',groundTex:'bone', groundHue:200,label:'Nuclear Winter',nodeColor:'#aaddff', snow:true, precipType:'snow'},
    lava_fields:   {skyColor:'#2a0800',groundTex:'rust', groundHue:10, label:'Lava Fields',   nodeColor:'#ff4400', lava:true, precipType:'ash'},
    urban:         {skyColor:'#6688aa',groundTex:'carbon',groundHue:180,label:'Urban Sector', nodeColor:'#88aaff', urban:true, precipType:'acid_rain'},
    mountains:     {skyColor:'#d0e0ff',groundTex:'bone', groundHue:220,label:'Mountains',      nodeColor:'#ffffff', precipType:'snow'},
    forest:        {skyColor:'#4a6b4a',groundTex:'dirt', groundHue:120,label:'Temperate Forest',nodeColor:'#228b22', precipType:'rain'},
};

// ── Speed modifiers for different biomes ─────────────────────────────────────
const BIOME_SPEED_MODS = {
    lava_fields: CONFIG.BIOMES.SPEED_MODIFIERS.lava_fields,
    mountains: CONFIG.BIOMES.SPEED_MODIFIERS.mountains,
    wasteland: CONFIG.BIOMES.SPEED_MODIFIERS.wasteland,
    nuclear_winter: CONFIG.BIOMES.SPEED_MODIFIERS.nuclear_winter,
    urban: CONFIG.BIOMES.SPEED_MODIFIERS.urban,
    forest: CONFIG.BIOMES.SPEED_MODIFIERS.forest
};

// ── Building themes for world generation ─────────────────────────────────────
const BUILDING_THEMES = [
    {id:'bunker',     w:[60,100],h:[40,60], wallCol:'#555566',roofCol:'#3a3a4a',winCol:'#224422',winRows:1,winCols:2,label:'Bunker'},
    {id:'factory',    w:[90,140],h:[60,90], wallCol:'#664422',roofCol:'#442200',winCol:'#442200',winRows:2,winCols:4,label:'Factory'},
    {id:'ruin',       w:[50,90], h:[40,70], wallCol:'#887766',roofCol:'#554433',winCol:'#000000',winRows:1,winCols:2,label:'Ruin',    broken:true},
    {id:'warehouse',  w:[100,160],h:[50,70],wallCol:'#776655',roofCol:'#554433',winCol:'#334455',winRows:1,winCols:5,label:'Warehouse'},
    {id:'tower',      w:[30,50], h:[90,140],wallCol:'#556677',roofCol:'#334455',winCol:'#335544',winRows:5,winCols:2,label:'Tower'},
    {id:'military',   w:[70,110],h:[50,75], wallCol:'#445533',roofCol:'#2a3322',winCol:'#222233',winRows:1,winCols:3,label:'Outpost'},
    {id:'residential',w:[55,85], h:[50,70], wallCol:'#998877',roofCol:'#665544',winCol:'#445566',winRows:2,winCols:3,label:'House'},
    {id:'medical',    w:[60,90], h:[50,70], wallCol:'#aaaaaa',roofCol:'#888888',winCol:'#335533',winRows:2,winCols:3,label:'Clinic',  cross:true},
    {id:'office',     w:[80,120],h:[70,110],wallCol:'#334455',roofCol:'#223344',winCol:'#334466',winRows:4,winCols:4,label:'Office'},
    {id:'gas_station',w:[50,70], h:[35,50], wallCol:'#887744',roofCol:'#cc8800',winCol:'#445533',winRows:1,winCols:2,label:'Fuel Depot'},
    {id:'armory',     w:[70,100],h:[55,75], wallCol:'#334422',roofCol:'#1a2211',winCol:'#223322',winRows:1,winCols:3,label:'Armory'},
    {id:'church',     w:[55,80], h:[70,110],wallCol:'#887766',roofCol:'#665544',winCol:'#553322',winRows:3,winCols:2,label:'Chapel'},
    {id:'lab',        w:[70,100],h:[60,80], wallCol:'#aabbcc',roofCol:'#889aab',winCol:'#44aa88',winRows:2,winCols:4,label:'Lab'},
    {id:'market',     w:[80,130],h:[45,65], wallCol:'#cc9944',roofCol:'#aa7722',winCol:'#885522',winRows:1,winCols:5,label:'Market'},
    {id:'barracks',   w:[90,130],h:[50,70], wallCol:'#446644',roofCol:'#223322',winCol:'#224422',winRows:1,winCols:4,label:'Barracks'},
    {id:'silo',       w:[35,55], h:[80,130],wallCol:'#778899',roofCol:'#556677',winCol:'#334455',winRows:0,winCols:0,label:'Silo'},
    {id:'crashed',    w:[70,120],h:[40,60], wallCol:'#666666',roofCol:'#444444',winCol:'#000000',winRows:0,winCols:0,label:'Wreckage',broken:true},
    {id:'greenhouse', w:[60,90], h:[50,80], wallCol:'#335533',roofCol:'#224422',winCol:'#55aa55',winRows:3,winCols:4,label:'Greenhouse'},
    {id:'power_plant',w:[80,120],h:[70,100],wallCol:'#556677',roofCol:'#334455',winCol:'#004444',winRows:2,winCols:3,label:'Power Plant'},
    {id:'monastery',  w:[90,130],h:[70,110],wallCol:'#aa9988',roofCol:'#887766',winCol:'#443322',winRows:3,winCols:4,label:'Monastery'},
];

// ── Mecha chassis classes with stats and slots ────────────────────────────────
const CHASSIS_CLASSES =[
    {cls:'Scout',    w:45, h:55, shape:'wedge',      legSlots:2,turretSlots:1,armSlots:0,platingSlots:2,armor:30 },
    {cls:'Brawler',  w:70, h:80, shape:'wide_squat', legSlots:4,turretSlots:2,armSlots:2,platingSlots:3,armor:80 },
    {cls:'Titan',    w:90, h:110,shape:'tall_box',   legSlots:6,turretSlots:3,armSlots:2,platingSlots:4,armor:150},
    {cls:'Spider',   w:50, h:45, shape:'flat_disc',  legSlots:6,turretSlots:2,armSlots:0,platingSlots:2,armor:50 },
    {cls:'Spire',    w:35, h:130,shape:'tall_thin',  legSlots:2,turretSlots:4,armSlots:0,platingSlots:2,armor:40 },
    {cls:'Scaffold', w:80, h:90, shape:'open_frame', legSlots:4,turretSlots:2,armSlots:4,platingSlots:1,armor:35 },
    {cls:'Crab',     w:100,h:50, shape:'wide_low',   legSlots:4,turretSlots:2,armSlots:2,platingSlots:3,armor:70 },
    {cls:'Triangle', w:70, h:85, shape:'tri_body',   legSlots:3,turretSlots:2,armSlots:1,platingSlots:2,armor:55 },
    {cls:'Hunched',  w:65, h:70, shape:'hunched',    legSlots:4,turretSlots:1,armSlots:2,platingSlots:3,armor:65 },
    {cls:'Orb',      w:60, h:60, shape:'sphere_ish', legSlots:4,turretSlots:2,armSlots:0,platingSlots:4,armor:90 },
    {cls:'Mantis',   w:40, h:100,shape:'mantis',     legSlots:4,turretSlots:1,armSlots:2,platingSlots:2,armor:45 },
    {cls:'Wedge',    w:85, h:60, shape:'front_wedge',legSlots:4,turretSlots:2,armSlots:2,platingSlots:2,armor:75 },
    {cls:'Nano',     w:30, h:40, shape:'tiny_box',   legSlots:2,turretSlots:1,armSlots:0,platingSlots:1,armor:20 },
    {cls:'Colossus', w:110,h:120,shape:'colossus',   legSlots:6,turretSlots:4,armSlots:4,platingSlots:6,armor:200},
];

// ── Leg shapes and attachment positions ──────────────────────────────────────
const LEG_SHAPES=['digitigrade','spidery','blocky','jagged','piston','reverse_knee','crab_pincer','stilt','coiled_spring','blade_shin','wide_flat','tri_segment','tentacle_flow','tentacle_spike','tentacle_whip','tentacle_sucker'];
const LEG_ATTACHMENT_POSITIONS=['knee','thigh','shin','foot'];
const PLATING_SHAPES=['hex_plate','diamond_plate','tri_plate','rect_panel','angled_slab','round_boss','scallop_edge','chevron_plate'];
const ARM_SHAPES=['cannon_arm','claw_arm','shield_arm','spike_arm','whip_arm'];

// ── Engine modifications with effects ────────────────────────────────────────
const ENGINE_MOD_DEFS =[
    {id:'fuel_cell',    name:'Fuel Cell Converter',  effect:{maxFuelMult:0.4,  effMult:0.2}},
    {id:'eff_crystal',  name:'Efficiency Crystal',   effect:{effMult:0.5}},
    {id:'speed_cat',    name:'Speed Catalyst',        effect:{speedMult:0.35,   effPenalty:0.2}},
    {id:'turbo_pump',   name:'Turbo Pump',            effect:{speedMult:0.5,    noisePenalty:20}},
    {id:'heat_sink',    name:'Heat Sink Array',       effect:{noiseBonus:-10,   effMult:0.1}},
    {id:'computer',     name:'Targeting Computer',    effect:{speedMult:0.05,   effMult:0.05, targetingBonus:1}},
    {id:'muffler',      name:'Exhaust Muffler',       effect:{noisePenalty:-18, speedMult:-0.05}},
    {id:'transmission', name:'Heavy Transmission',    effect:{speedMult:0.25,   effPenalty:0.15, maxFuelMult:0.1}},
    {id:'overcharger',  name:'Core Overcharger',      effect:{speedMult:0.7,    effPenalty:0.4,  noisePenalty:30}},
    {id:'regen_coil',   name:'Regen Coil',            effect:{effMult:0.3,      maxFuelMult:0.2}},
];

// ── Random encounter definitions ─────────────────────────────────────────────
const RANDOM_ENCOUNTERS =[
    {id:'robbery',         label:'Ambush',           desc:'TunnelSnake bandits demand your goods',      spawnType:'human', count:[2,4], hostile:true},
    {id:'patrol',          label:'Enemy Patrol',     desc:'A TunnelSnake squad on patrol',              spawnType:'human', count:[2,3], hostile:false},
    {id:'assassination',   label:'Assassination',    desc:'A lone hunter has been sent for you',        spawnType:'human', count:[1,1], hostile:true,  elite:true},
    {id:'mech_ambush',     label:'Rogue Mech',       desc:'A rogue AI mech blocks the path',            spawnType:'mech',  count:[1,1], hostile:true},
    {id:'drone_swarm',     label:'Drone Swarm',      desc:'A pack of hunting drones',                   spawnType:'drone', count:[2,5], hostile:true},
    {id:'wildlife_herd',   label:'Wildlife',         desc:'Startled animals scatter',                   spawnType:'wild',  count:[2,4], hostile:false},
    {id:'scav_camp',       label:'Scav Camp',        desc:'Scavengers around a fire — hostile on sight',spawnType:'human', count:[3,5], hostile:false},
    {id:'mech_graveyard',  label:'Mech Graveyard',   desc:'Broken mechs — some still operational',      spawnType:'mechs_broken', count:[1,3], hostile:false},
    {id:'terminator',      label:'Terminator Unit',  desc:'A singular android programmed to kill you',  spawnType:'human', count:[1,1], hostile:true,  elite:true, terminator:true},
    {id:'mech_vs_mech',    label:'Battle Remnants',  desc:'Two AI mechs locked in combat',              spawnType:'mech',  count:[2,2], hostile:true},
];

// ── World item definitions for loot generation ───────────────────────────────
const WORLD_ITEMS =[
    {name:'Irradiated Banana',      type:'consumable', value:5,  nutrition:10, energy:5,  healing:2,  weight:1},
    {name:'Field Ration',           type:'consumable', value:10, nutrition:30, energy:10, healing:5,  weight:1},
    {name:'Canned Meat',            type:'consumable', value:15, nutrition:50, energy:5,  healing:0,  weight:2},
    {name:'Energy Drink',           type:'consumable', value:12, nutrition:5,  energy:40, healing:0,  weight:1},
    {name:'MedPack',                type:'consumable', value:25, nutrition:0,  energy:0,  healing:50, weight:1},
    {name:'Stim Syringe',           type:'consumable', value:30, nutrition:0,  energy:20, healing:20, weight:1},
    {name:'Raw Rabbit',             type:'consumable', value:6,  nutrition:25, energy:5,  healing:0,  weight:1},
    {name:'Boar Meat',              type:'consumable', value:12, nutrition:50, energy:10, healing:0,  weight:2},
    {name:'Venison',                type:'consumable', value:15, nutrition:60, energy:15, healing:5,  weight:2},
    {name:'Irradiated Water',       type:'consumable', value:3,  nutrition:5,  energy:0,  healing:-5, weight:1},
    
    // NEW: 5 Procedural Food Types
    {name:'Synth Protein Bar',      type:'consumable', value:18, nutrition:45, energy:15, healing:5,  weight:1},
    {name:'Radiated Mushrooms',     type:'consumable', value:8,  nutrition:20, energy:8,  healing:0,  weight:1,  radiation:15},
    {name:'Canned Synth Soup',      type:'consumable', value:22, nutrition:35, energy:25, healing:8,  weight:2},
    {name:'Energy Gel',             type:'consumable', value:14, nutrition:15, energy:60, healing:3,  weight:1},
    {name:'Nutrient Paste',         type:'consumable', value:28, nutrition:40, energy:20, healing:35, weight:1},
    
    // NEW: Additional Consumables
    {name:'Rad-Free Water',         type:'consumable', value:15, nutrition:0,  energy:20, healing:0,  weight:1},
    {name:'Emergency Caffeine Patches', type:'consumable', value:20, nutrition:-10, energy:50, healing:0,  weight:0.5},
    {name:'Vacuum-Sealed Mystery Stew', type:'consumable', value:35, nutrition:80, energy:0,  healing:20, weight:2},
    {name:'Glitch-Berry Smoothie',  type:'consumable', value:25, nutrition:0,  energy:0,  healing:30, weight:1},
    {name:'Compressed Protein Bricks', type:'consumable', value:30, nutrition:60, energy:0,  healing:0,  weight:3},
    {name:'Battery Acid Soda',      type:'consumable', value:18, nutrition:0,  energy:0,  healing:0,  weight:1,  fuel:20, hpPenalty:5},
    {name:'Raw Insect Larvae',      type:'consumable', value:8,  nutrition:20, energy:0,  healing:0,  weight:0.5},
    {name:'Medical Alcohol',        type:'consumable', value:20, nutrition:0,  energy:0,  healing:15, weight:1},
    {name:'Fresh MRE',              type:'consumable', value:40, nutrition:40, energy:0,  healing:10, weight:2},
    {name:'Dried Seaweed Strips',   type:'consumable', value:12, nutrition:10, energy:25, healing:0,  weight:0.5},
    
    {name:'Ammo Cache',             type:'ammo',       value:20, amount:40,                           weight:2},
    {name:'Ammo Box',               type:'ammo',       value:35, amount:80,                           weight:4},
    {name:'Fuel Canister',          type:'fuel',       value:18, amount:35,                           weight:2},
    {name:'Fuel Cell',              type:'fuel',       value:25, amount:60,                           weight:3},
    {name:'Scrap Credits',          type:'currency',   value:15,                                      weight:0},
    {name:'Pre-War Circuit Board',  type:'misc',       value:40,                                      weight:1},
    {name:'Boar Tusk',              type:'misc',       value:20,                                      weight:1},
    {name:'Deer Hide',              type:'misc',       value:18,                                      weight:1},
    {name:'Scrap Metal',            type:'misc',       value:5,                                       weight:2},
    {name:'Copper Wire Spool',      type:'misc',       value:12,                                      weight:1},

    {name:'Wild Berries',           type:'consumable', value:4,  nutrition:12, energy:2,  healing:1,  weight:0.2},
    {name:'Bird Egg',               type:'consumable', value:6,  nutrition:18, energy:0,  healing:2,  weight:0.2},
    {name:'Fibrous Leaves',         type:'misc',       value:2,                                       weight:0.1},
    {name:'Scrap Electronics',      type:'misc',       value:15,                                      weight:1},
];

// ── Clothing item definitions ────────────────────────────────────────────────
const CLOTHING_ITEMS = [
    // Basic Clothing
    {name:'Hood',                   slot:'head',       value:8,  cold_insulation:5,  heat_insulation:0,  armor:2,  speedMod:0,   hue:200},
    {name:'Undershirt',             slot:'torso',      value:6,  cold_insulation:3,  heat_insulation:0,  armor:1,  speedMod:0,   hue:0},
    {name:'Denim Vest',             slot:'torso',      value:15, cold_insulation:8,  heat_insulation:0,  armor:5,  speedMod:-0.02, hue:20},
    {name:'Cargo Pants',            slot:'legs',       value:12, cold_insulation:6,  heat_insulation:0,  armor:3,  speedMod:-0.01, hue:30},
    {name:'Combat Boots',           slot:'feet',       value:18, cold_insulation:8,  heat_insulation:0,  armor:6,  speedMod:-0.03, hue:0},
    
    // New Required Items
    {name:'Bikini Top',             slot:'torso',      value:5,  cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.05,  hue:320},
    {name:'Bikini Bottom',          slot:'legs',       value:5,  cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.05,  hue:320},
    {name:'Sandals',                slot:'feet',       value:4,  cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.03,  hue:40},
    {name:'Wide Brimmed Hat',       slot:'head',       value:12, cold_insulation:10, heat_insulation:15, armor:2,  speedMod:0,    hue:30},
    
    // Additional Clothing
    {name:'Leather Jacket',         slot:'torso',      value:25, cold_insulation:15, heat_insulation:0,  armor:5,  speedMod:-0.02, hue:20},
    {name:'Thermal Underwear',      slot:'torso',      value:20, cold_insulation:30, heat_insulation:-5, armor:1,  speedMod:0,    hue:0},
    {name:'Cooling Vest',           slot:'torso',      value:22, cold_insulation:0,  heat_insulation:25, armor:1,  speedMod:0,    hue:240},
    {name:'Kevlar Vest',            slot:'torso',      value:40, cold_insulation:10, heat_insulation:5,  armor:15, speedMod:-0.05, hue:0},
    {name:'Plated Armor',           slot:'torso',      value:60, cold_insulation:5,  heat_insulation:-5, armor:25, speedMod:-0.1,  hue:0},
    {name:'Mesh Shorts',            slot:'legs',       value:8,  cold_insulation:2,  heat_insulation:15, armor:2,  speedMod:0.02,  hue:120},
    {name:'Leather Boots',          slot:'feet',       value:20, cold_insulation:15, heat_insulation:0,  armor:5,  speedMod:-0.02, hue:20},
    {name:'Thermal Socks',          slot:'feet',       value:10, cold_insulation:20, heat_insulation:0,  armor:1,  speedMod:0,    hue:0},
    
    // New Clothing Items from Task Requirements
    {name:'Neon-Tape Bikini Top',   slot:'torso',      value:8,  cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.08,  hue:320},
    {name:'Lead-Lined Trench Coat', slot:'torso',      value:50, cold_insulation:5,  heat_insulation:5,  armor:12, speedMod:-0.15, hue:0},
    {name:'Holographic Visor',      slot:'head',       value:25, cold_insulation:0,  heat_insulation:0,  armor:1,  speedMod:0.02,  hue:240},
    {name:'Exo-Skeleton Leg Braces',slot:'legs',       value:60, cold_insulation:0,  heat_insulation:0,  armor:8,  speedMod:0.12,  hue:180},
    {name:'Data-Cable Sandals',     slot:'feet',       value:6,  cold_insulation:0,  heat_insulation:5,  armor:0,  speedMod:0.06,  hue:240},
    {name:'Mylar Emergency Poncho', slot:'torso',      value:15, cold_insulation:0,  heat_insulation:20, armor:1,  speedMod:-0.05, hue:0},
    {name:'Welder’s Leather Apron', slot:'torso',      value:30, cold_insulation:0,  heat_insulation:15, armor:10, speedMod:-0.08, hue:20},
    {name:'Tattered Gundam Pilot Suit', slot:'torso',  value:35, cold_insulation:8,  heat_insulation:5,  armor:6,  speedMod:-0.03, hue:0},
    {name:'Battery-Powered Socks',  slot:'feet',       value:18, cold_insulation:15, heat_insulation:0,  armor:0,  speedMod:-0.02, hue:0},
    {name:'Scav-Plastic Raincoat',  slot:'torso',      value:10, cold_insulation:5,  heat_insulation:5,  armor:1,  speedMod:0,     hue:0},
    {name:'Concrete-Filled Boots',  slot:'feet',       value:25, cold_insulation:5,  heat_insulation:0,  armor:15, speedMod:-0.25, hue:0},
    {name:'Capacitor-Mesh Headband',slot:'head',       value:20, cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.03,  hue:240},
    {name:'Thermal-Paste Undershirt', slot:'torso',    value:12, cold_insulation:-5, heat_insulation:10, armor:0,  speedMod:0,     hue:0},
    {name:'Fiberglass Shin Guards', slot:'legs',       value:20, cold_insulation:0,  heat_insulation:0,  armor:6,  speedMod:0.05,  hue:180},
    {name:'Fiber-Optic Bandana',    slot:'head',       value:10, cold_insulation:0,  heat_insulation:5,  armor:0,  speedMod:0.04,  hue:240},
    {name:'Carbon-Fiber Helmet',    slot:'head',       value:35, cold_insulation:2,  heat_insulation:2,  armor:8,  speedMod:0.05,  hue:0},
    {name:'Rubberized Hazmat Trousers', slot:'legs',   value:22, cold_insulation:5,  heat_insulation:5,  armor:3,  speedMod:0.02,  hue:120},
    {name:'Duct-Tape Footwraps',    slot:'feet',       value:3,  cold_insulation:0,  heat_insulation:0,  armor:0,  speedMod:0.02,  hue:0},
    {name:'Micro-Finned Cooling Vest', slot:'torso',   value:28, cold_insulation:0,  heat_insulation:25, armor:1,  speedMod:0,     hue:240},
];

// ── Weapon item definitions ──────────────────────────────────────────────────
const WEAPON_ITEMS = [
    // New Weapons
    {name:'Steam-Pressure Cannon',  category:'assault_rifle', element:'Heat',    damage:45,  fireRate:600,  fireMode:'semi',  projectileCount:1,  spread:12,  speed:800,  ammoCost:3,  noise:60},
    {name:'Flechette Rail-Driver',  category:'sniper',        element:'Physical', damage:25,  fireRate:1200, fireMode:'semi',  projectileCount:5,  spread:8,   speed:1800, ammoCost:2,  noise:40},
    {name:'Acid-Mist Sprayer',      category:'shotgun',       element:'Acid',    damage:15,  fireRate:400,  fireMode:'auto',  projectileCount:8,  spread:35,  speed:400,  ammoCost:4,  noise:30},
    {name:'Tesla-Coil Turret',      category:'handgun',       element:'Light',   damage:12,  fireRate:200,  fireMode:'auto',  projectileCount:1,  spread:0,   speed:1200, ammoCost:1,  noise:15},
    {name:'Rusty Scrap-Lobber',     category:'grenade_launcher', element:'Physical', damage:60,  fireRate:1500, fireMode:'semi',  projectileCount:1,  spread:5,   speed:500,  ammoCost:6,  noise:80},
    {name:'Mini-Rocket Pod',        category:'rocket_launcher', element:'Physical', damage:35,  fireRate:1200, fireMode:'auto',  projectileCount:3,  spread:6,   speed:450,  ammoCost:10, noise:90},
    {name:'Cryo-Needle Rifle',      category:'sniper',        element:'Cold',    damage:30,  fireRate:1000, fireMode:'semi',  projectileCount:1,  spread:2,   speed:1600, ammoCost:3,  noise:35},
    {name:'Isotope Slugger',        category:'handgun',       element:'Nuclear', damage:20,  fireRate:350,  fireMode:'semi',  projectileCount:1,  spread:6,   speed:600,  ammoCost:2,  noise:45},
    {name:'Plasma-Cutter Melee',    category:'sword',         element:'Heat',    damage:45,  reach:65,      swingMs:400,      swingArc:140,       noise:25},
    {name:'Sonic Resonator',        category:'handgun',       element:'Light',   damage:25,  fireRate:250,  fireMode:'auto',  projectileCount:1,  spread:0,   speed:900,  ammoCost:2,  noise:20},
    
    // Additional Weapon Items from Task Requirements
    {name:'Steam-Pressure Cannon',  category:'assault_rifle', element:'Heat',    damage:45,  fireRate:600,  fireMode:'semi',  projectileCount:1,  spread:12,  speed:800,  ammoCost:3,  noise:60},
    {name:'Flechette Rail-Driver',  category:'sniper',        element:'Physical', damage:25,  fireRate:1200, fireMode:'semi',  projectileCount:5,  spread:8,   speed:1800, ammoCost:2,  noise:40},
    {name:'Acid-Mist Sprayer',      category:'shotgun',       element:'Acid',    damage:15,  fireRate:400,  fireMode:'auto',  projectileCount:8,  spread:35,  speed:400,  ammoCost:4,  noise:30},
    {name:'Tesla-Coil Turret',      category:'handgun',       element:'Light',   damage:12,  fireRate:200,  fireMode:'auto',  projectileCount:1,  spread:0,   speed:1200, ammoCost:1,  noise:15},
    {name:'Rusty Scrap-Lobber',     category:'grenade_launcher', element:'Physical', damage:60,  fireRate:1500, fireMode:'semi',  projectileCount:1,  spread:5,   speed:500,  ammoCost:6,  noise:80},
    {name:'Mini-Rocket Pod',        category:'rocket_launcher', element:'Physical', damage:35,  fireRate:1200, fireMode:'auto',  projectileCount:3,  spread:6,   speed:450,  ammoCost:10, noise:90},
    {name:'Cryo-Needle Rifle',      category:'sniper',        element:'Cold',    damage:30,  fireRate:1000, fireMode:'semi',  projectileCount:1,  spread:2,   speed:1600, ammoCost:3,  noise:35},
    {name:'Isotope Slugger',        category:'handgun',       element:'Nuclear', damage:20,  fireRate:350,  fireMode:'semi',  projectileCount:1,  spread:6,   speed:600,  ammoCost:2,  noise:45},
    {name:'Plasma-Cutter Melee',    category:'sword',         element:'Heat',    damage:45,  reach:65,      swingMs:400,      swingArc:140,       noise:25},
    {name:'Sonic Resonator',        category:'handgun',       element:'Light',   damage:25,  fireRate:250,  fireMode:'auto',  projectileCount:1,  spread:0,   speed:900,  ammoCost:2,  noise:20},
];

// ── Mech Part item definitions ───────────────────────────────────────────────
const MECH_PART_ITEMS = [
    // New Mech Parts
    {name:'Spider-Step Legs',       partCategory:'leg',      value:80,  speed:25,  rammingDmg:12, noise:40,  fuelEfficiency:8,  thickness:8,  jointSize:6},
    {name:'Emergency Ejection Engine', partCategory:'engine', value:120, speedBase:150, maxFuel:150, noiseBase:80,  modSlots:1},
    {name:'Reactor-Core Chassis',   partCategory:'chassis',  value:200, width:80,  height:90,   armor:120, legSlots:4, turretSlots:3, armSlots:2, platingSlots:4},
    {name:'Piston-Drive Hydraulics', partCategory:'leg',     value:90,  speed:15,  rammingDmg:25, noise:60,  fuelEfficiency:4,  thickness:12, jointSize:8},
    {name:'Ceramic Plating',        partCategory:'plating',  value:60,  armor:15,  shape:'hex_plate', hue:0},
    {name:'Turbine Booster Engine', partCategory:'engine',   value:150, speedBase:200, maxFuel:120, noiseBase:120, modSlots:2},
    {name:'Magnetic Claw Arm',      partCategory:'arm',      value:100, reach:45,  meleeDmg:20,  swingSpeed:400, thickness:10, hue:180},
    {name:'Bulldozer Chassis',      partCategory:'chassis',  value:180, width:90,  height:70,   armor:100, legSlots:6, turretSlots:2, armSlots:2, platingSlots:3},
    {name:'Liquid-Nitrogen Cooler', partCategory:'engine_mod', value:80,  effect:{effMult:0.4, noiseBonus:-20}},
    {name:'Solar-Panel Plating',    partCategory:'plating',  value:70,  armor:10,  shape:'diamond_plate', hue:60},
    
    // Additional Mech Part Items from Task Requirements
    {name:'Spider-Step Legs',       partCategory:'leg',      value:80,  speed:25,  rammingDmg:12, noise:40,  fuelEfficiency:8,  thickness:8,  jointSize:6},
    {name:'Emergency Ejection Engine', partCategory:'engine', value:120, speedBase:150, maxFuel:150, noiseBase:80,  modSlots:1},
    {name:'Reactor-Core Chassis',   partCategory:'chassis',  value:200, width:80,  height:90,   armor:120, legSlots:4, turretSlots:3, armSlots:2, platingSlots:4},
    {name:'Piston-Drive Hydraulics', partCategory:'leg',     value:90,  speed:15,  rammingDmg:25, noise:60,  fuelEfficiency:4,  thickness:12, jointSize:8},
    {name:'Ceramic Plating',        partCategory:'plating',  value:60,  armor:15,  shape:'hex_plate', hue:0},
    {name:'Turbine Booster Engine', partCategory:'engine',   value:150, speedBase:200, maxFuel:120, noiseBase:120, modSlots:2},
    {name:'Magnetic Claw Arm',      partCategory:'arm',      value:100, reach:45,  meleeDmg:20,  swingSpeed:400, thickness:10, hue:180},
    {name:'Bulldozer Chassis',      partCategory:'chassis',  value:180, width:90,  height:70,   armor:100, legSlots:6, turretSlots:2, armSlots:2, platingSlots:3},
    {name:'Liquid-Nitrogen Cooler', partCategory:'engine_mod', value:80,  effect:{effMult:0.4, noiseBonus:-20}},
    {name:'Solar-Panel Plating',    partCategory:'plating',  value:70,  armor:10,  shape:'diamond_plate', hue:60},
];

// ── Modifier definitions ─────────────────────────────────────────────────────
const MODIFIERS = {
    // Clothing Modifiers (Universal)
    clothing: [
        {id:'basic_stitching',     name:'Basic Stitching',     rarity:'common',    effects:[{type:'armor', value:0.05, operation:'multiply'}, {type:'weight', value:0.02, operation:'multiply'}]},
        {id:'light_padding',       name:'Light Padding',       rarity:'common',    effects:[{type:'impactResistance', value:0.08, operation:'multiply'}, {type:'weight', value:0.03, operation:'multiply'}]},
        {id:'simple_dye',          name:'Simple Dye',          rarity:'common',    effects:[{type:'visibility', value:0.05, operation:'multiply'}]},
        {id:'reinforced_seams',    name:'Reinforced Seams',    rarity:'common',    effects:[{type:'durability', value:0.10, operation:'multiply'}, {type:'weight', value:0.01, operation:'multiply'}]},
        {id:'breathable_fabric',   name:'Breathable Fabric',   rarity:'common',    effects:[{type:'heatDissipation', value:0.05, operation:'multiply'}, {type:'coldInsulation', value:-0.02, operation:'multiply'}]},
        {id:'neon_tape',           name:'Neon Tape',           rarity:'uncommon',  effects:[{type:'visibility', value:0.15, operation:'multiply'}, {type:'repairSpeed', value:0.10, operation:'multiply'}]},
        {id:'thermal_liner',       name:'Thermal Liner',       rarity:'uncommon',  effects:[{type:'coldInsulation', value:0.30, operation:'multiply'}, {type:'weight', value:0.15, operation:'multiply'}]},
        {id:'waterproof_coating',  name:'Waterproof Coating',  rarity:'uncommon',  effects:[{type:'wetResistance', value:0.20, operation:'multiply'}, {type:'breathability', value:-0.10, operation:'multiply'}]},
        {id:'reflective_trim',     name:'Reflective Trim',     rarity:'uncommon',  effects:[{type:'nightVisibility', value:0.10, operation:'multiply'}, {type:'detectionRange', value:0.05, operation:'multiply'}]},
        {id:'asbestos_weave',      name:'Asbestos Weave',      rarity:'rare',      effects:[{type:'heatInsulation', value:0.40, operation:'multiply'}, {type:'coldInsulation', value:-0.20, operation:'multiply'}]},
        {id:'reinforced_stitching',name:'Reinforced Stitching',rarity:'rare',      effects:[{type:'armor', value:0.25, operation:'multiply'}, {type:'weight', value:0.10, operation:'multiply'}]},
        {id:'advanced_insulation', name:'Advanced Insulation', rarity:'rare',      effects:[{type:'coldInsulation', value:0.35, operation:'multiply'}, {type:'heatInsulation', value:0.35, operation:'multiply'}, {type:'weight', value:0.20, operation:'multiply'}]},
        {id:'primitive',           name:'Primitive',           rarity:'legendary', effects:[{type:'insulation', value:0.10, operation:'multiply'}, {type:'durability', value:-0.20, operation:'multiply'}]},
        {id:'tactical_rigging',    name:'Tactical Rigging',    rarity:'legendary', effects:[{type:'ammoCapacity', value:0.15, operation:'multiply'}, {type:'weight', value:0.25, operation:'multiply'}]},
        {id:'stealth_mesh',        name:'Stealth Mesh',        rarity:'legendary', effects:[{type:'noiseReduction', value:0.30, operation:'multiply'}, {type:'armor', value:-0.10, operation:'multiply'}]},
    ],
    
    // Weapon Modifiers
    weapon: [
        {id:'steam_pressure',      name:'Steam-Pressure',      rarity:'uncommon',  effects:[{type:'damage', value:0.25, operation:'multiply'}, {type:'noise', value:0.40, operation:'multiply'}, {type:'accuracy', value:-0.15, operation:'multiply'}]},
        {id:'silenced',            name:'Silenced',            rarity:'uncommon',  effects:[{type:'noise', value:-0.60, operation:'multiply'}, {type:'damage', value:-0.20, operation:'multiply'}, {type:'spread', value:0.10, operation:'multiply'}]},
        {id:'extended_magazine',   name:'Extended Magazine',   rarity:'uncommon',  effects:[{type:'ammoCapacity', value:0.50, operation:'multiply'}, {type:'reloadTime', value:0.20, operation:'multiply'}]},
        {id:'laser_sight',         name:'Laser Sight',         rarity:'uncommon',  effects:[{type:'accuracy', value:0.20, operation:'multiply'}, {type:'visibility', value:0.15, operation:'multiply'}]},
        {id:'grip_enhancement',    name:'Grip Enhancement',    rarity:'uncommon',  effects:[{type:'spread', value:-0.25, operation:'multiply'}, {type:'weight', value:0.10, operation:'multiply'}]},
        {id:'overclocked',         name:'Overclocked',         rarity:'rare',      effects:[{type:'fireRate', value:0.35, operation:'multiply'}, {type:'heatGeneration', value:0.50, operation:'multiply'}]},
        {id:'balanced_barrel',     name:'Balanced Barrel',     rarity:'rare',      effects:[{type:'accuracy', value:0.25, operation:'multiply'}, {type:'spread', value:-0.15, operation:'multiply'}]},
        {id:'high_capacity',       name:'High Capacity',       rarity:'rare',      effects:[{type:'ammoCapacity', value:1.00, operation:'multiply'}, {type:'weight', value:0.30, operation:'multiply'}]},
        {id:'tactical_sight',      name:'Tactical Sight',      rarity:'rare',      effects:[{type:'accuracy', value:0.40, operation:'multiply'}, {type:'weight', value:0.15, operation:'multiply'}]},
        {id:'custom_grip',         name:'Custom Grip',         rarity:'rare',      effects:[{type:'spread', value:-0.40, operation:'multiply'}, {type:'recoil', value:-0.20, operation:'multiply'}]},
        {id:'mastercrafted',       name:'Mastercrafted',       rarity:'legendary', effects:[{type:'damage', value:0.30, operation:'multiply'}, {type:'accuracy', value:0.20, operation:'multiply'}, {type:'spread', value:-0.10, operation:'multiply'}]},
        {id:'experimental',        name:'Experimental',        rarity:'legendary', effects:[{type:'damage', value:0.50, operation:'multiply'}, {type:'reliability', value:-0.30, operation:'multiply'}, {type:'heatGeneration', value:0.80, operation:'multiply'}]},
    ],
    
    // Mech Part Modifiers
    mech_part: [
        {id:'performance_tuning',  name:'Performance Tuning',  rarity:'uncommon',  effects:[{type:'speed', value:0.20, operation:'multiply'}, {type:'fuelConsumption', value:0.15, operation:'multiply'}]},
        {id:'armor_plating',       name:'Armor Plating',       rarity:'uncommon',  effects:[{type:'durability', value:0.30, operation:'multiply'}, {type:'speed', value:-0.15, operation:'multiply'}]},
        {id:'efficiency_chip',     name:'Efficiency Chip',     rarity:'uncommon',  effects:[{type:'fuelConsumption', value:-0.20, operation:'multiply'}, {type:'speed', value:-0.10, operation:'multiply'}]},
        {id:'overclocked',         name:'Overclocked',         rarity:'uncommon',  effects:[{type:'fireRate', value:0.35, operation:'multiply'}, {type:'heatGeneration', value:0.50, operation:'multiply'}]},
        {id:'stealth_coating',     name:'Stealth Coating',     rarity:'uncommon',  effects:[{type:'noise', value:-0.40, operation:'multiply'}, {type:'performance', value:-0.10, operation:'multiply'}]},
        {id:'reinforced_frame',    name:'Reinforced Frame',    rarity:'rare',      effects:[{type:'durability', value:0.50, operation:'multiply'}, {type:'weight', value:0.25, operation:'multiply'}]},
        {id:'heat_sink',           name:'Heat Sink',           rarity:'rare',      effects:[{type:'heatDissipation', value:0.40, operation:'multiply'}, {type:'weight', value:0.20, operation:'multiply'}]},
        {id:'lightweight_alloys',  name:'Lightweight Alloys',  rarity:'rare',      effects:[{type:'speed', value:0.25, operation:'multiply'}, {type:'durability', value:-0.15, operation:'multiply'}]},
        {id:'advanced_targeting',  name:'Advanced Targeting',  rarity:'rare',      effects:[{type:'accuracy', value:0.30, operation:'multiply'}, {type:'powerDraw', value:0.20, operation:'multiply'}]},
        {id:'stabilized_mount',    name:'Stabilized Mount',    rarity:'rare',      effects:[{type:'recoil', value:-0.40, operation:'multiply'}, {type:'weight', value:0.15, operation:'multiply'}]},
        {id:'nuclear_core',        name:'Nuclear Core',        rarity:'legendary', effects:[{type:'powerOutput', value:0.60, operation:'multiply'}, {type:'radiationLeak', value:0.30, operation:'multiply'}, {type:'durability', value:-0.20, operation:'multiply'}]},
        {id:'quantum_processor',   name:'Quantum Processor',   rarity:'legendary', effects:[{type:'processingSpeed', value:0.80, operation:'multiply'}, {type:'powerDraw', value:0.40, operation:'multiply'}, {type:'heatGeneration', value:0.60, operation:'multiply'}]},
        {id:'experimental_plating',name:'Experimental Plating', rarity:'legendary', effects:[{type:'durability', value:0.80, operation:'multiply'}, {type:'weight', value:0.50, operation:'multiply'}, {type:'compatibility', value:-0.30, operation:'multiply'}]},
    ],
    
    // Consumable Modifiers
    consumable: [
        {id:'fortified',           name:'Fortified',           rarity:'common',    effects:[{type:'nutrition', value:0.25, operation:'multiply'}, {type:'energy', value:0.25, operation:'multiply'}, {type:'healing', value:0.25, operation:'multiply'}, {type:'weight', value:0.20, operation:'multiply'}]},
        {id:'concentrated',        name:'Concentrated',        rarity:'uncommon',  effects:[{type:'effect', value:0.40, operation:'multiply'}, {type:'duration', value:-0.30, operation:'multiply'}]},
        {id:'slow_release',        name:'Slow Release',        rarity:'uncommon',  effects:[{type:'immediateEffect', value:-0.20, operation:'multiply'}, {type:'duration', value:0.60, operation:'multiply'}]},
        {id:'enhanced',            name:'Enhanced',            rarity:'uncommon',  effects:[{type:'allStats', value:0.15, operation:'multiply'}, {type:'cost', value:0.25, operation:'multiply'}]},
        {id:'nutrient_dense',      name:'Nutrient Dense',      rarity:'rare',      effects:[{type:'nutrition', value:0.50, operation:'multiply'}, {type:'weight', value:0.30, operation:'multiply'}]},
        {id:'rapid_recovery',      name:'Rapid Recovery',      rarity:'rare',      effects:[{type:'healing', value:0.60, operation:'multiply'}, {type:'duration', value:-0.40, operation:'multiply'}]},
        {id:'endurance_formula',   name:'Endurance Formula',   rarity:'rare',      effects:[{type:'energy', value:0.80, operation:'multiply'}, {type:'staminaDrain', value:-0.30, operation:'multiply'}]},
        {id:'stabilized_compound', name:'Stabilized Compound', rarity:'rare',      effects:[{type:'allStats', value:0.30, operation:'multiply'}, {type:'shelfLife', value:0.50, operation:'multiply'}]},
        {id:'synthetic_nutrients', name:'Synthetic Nutrients', rarity:'legendary', effects:[{type:'nutrition', value:0.80, operation:'multiply'}, {type:'energy', value:0.40, operation:'multiply'}, {type:'healing', value:0.20, operation:'multiply'}]},
        {id:'nano_repair',         name:'Nano Repair',         rarity:'legendary', effects:[{type:'healing', value:1.00, operation:'multiply'}, {type:'duration', value:0.20, operation:'multiply'}, {type:'cost', value:0.60, operation:'multiply'}]},
    ],
};

// ── Game constants and limits ────────────────────────────────────────────────
const MAX_MECH_PARTS = Infinity;
const MECH_PART_CATEGORIES = ['chassis','leg','arm','turret','engine','engine_mod','plating'];

// ── Faction definitions ──────────────────────────────────────────────────────
const FACTIONS = {
    PLAYER: 'player',
    WILDLIFE: 'wildlife',
    TUNNEL_SNAKES: 'tunnelsnakes',
    ROGUE_AI: 'rogue_ai'
};

// IMPORTANT: Attach to window so main.js and entities.js don't throw ReferenceErrors
window.FACTIONS = FACTIONS;

// AI Behavior types
const MOB_BEHAVIORS = {
    LAZY: 'lazy',
    FEARFUL: 'fearful',
    HOSTILE: 'hostile',
    BULLET_HELL_STRAFER: 'bullet_hell_strafer'
};

// AI State types
const MOB_STATES = {
    PATROL: 'patrol',
    CHASE: 'chase',
    ATTACK: 'attack',
    FLEE: 'flee',
    INVESTIGATE: 'investigate',
    STRAFE: 'strafe',
    REST: 'rest'
};

// Unified mob data definitions
const MOB_DATA = {
    BEAR: {
        name: 'Bear',
        baseStats: {
            hp: 150,
            speed: 1.5,
            damage: 25,
            sightRange: 200,
            attackRange: 50,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'lazy',
        faction: 'wildlife',
        lootTable: ['bear_meat', 'bear_pelt']
    },
    ALPHA_BEAR: {
        name: 'Alpha Bear',
        baseStats: {
            hp: 250,
            speed: 2.0,
            damage: 40,
            sightRange: 250,
            attackRange: 60,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'hostile',
        faction: 'wildlife',
        lootTable: ['bear_meat', 'bear_pelt', 'alpha_fang']
    },
    SCRAP_SOLDIER: {
        name: 'Scrap Soldier',
        baseStats: {
            hp: 100,
            speed: 2.0,
            damage: 15,
            sightRange: 180,
            attackRange: 40,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'hostile',
        faction: 'scrap',
        lootTable: ['scrap_metal', 'old_ammo']
    },
    TERMINATOR: {
        name: 'Terminator',
        baseStats: {
            hp: 300,
            speed: 2.5,
            damage: 35,
            sightRange: 300,
            attackRange: 80,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'hostile',
        faction: 'terminator',
        lootTable: ['advanced_parts', 'energy_cell']
    },
    BUNNY: {
        name: 'Bunny',
        baseStats: {
            hp: 20,
            speed: 3.0,
            damage: 0,
            sightRange: 100,
            attackRange: 0,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'fearful',
        faction: 'wildlife',
        lootTable: ['rabbit_meat']
    },
    BOAR: {
        name: 'Boar',
        baseStats: {
            hp: 80,
            speed: 2.0,
            damage: 15,
            sightRange: 150,
            attackRange: 30,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'lazy',
        faction: 'wildlife',
        lootTable: ['boar_meat', 'boar_hide']
    },
    DEER: {
        name: 'Deer',
        baseStats: {
            hp: 60,
            speed: 3.5,
            damage: 0,
            sightRange: 120,
            attackRange: 0,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'fearful',
        faction: 'wildlife',
        lootTable: ['venison', 'deer_hide']
    },
    DRONE: {
        name: 'Combat Drone',
        baseStats: {
            hp: 50,
            speed: 3.0,
            damage: 10,
            sightRange: 200,
            attackRange: 100,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'hostile',
        faction: 'terminator',
        lootTable: ['drone_parts', 'battery']
    },
    ENEMY_MECH: {
        name: 'Enemy Mech',
        baseStats: {
            hp: 400,
            speed: 1.8,
            damage: 50,
            sightRange: 250,
            attackRange: 120,
            hunger: 100,
            sleep: 100
        },
        behaviorPreference: 'bullet_hell_strafer',
        faction: 'terminator',
        lootTable: ['mech_parts', 'advanced_alloys']
    }
};


// Export for use in other modules
window.REGISTRY = {
    ELEMENTS,
    WEAPON_CATEGORIES,
    WEAPON_CATEGORY_KEYS,
    MELEE_CATEGORIES,
    BIOME_DEFS,
    BIOME_SPEED_MODS,
    BUILDING_THEMES,
    CHASSIS_CLASSES,
    LEG_SHAPES,
    LEG_ATTACHMENT_POSITIONS,
    PLATING_SHAPES,
    ARM_SHAPES,
    ENGINE_MOD_DEFS,
    RANDOM_ENCOUNTERS,
    WORLD_ITEMS,
    CLOTHING_ITEMS,
    WEAPON_ITEMS,
    MECH_PART_ITEMS,
    MODIFIERS,
    MAX_MECH_PARTS,
    MECH_PART_CATEGORIES,
    FACTIONS,
    MOB_BEHAVIORS, // ADD THIS
    MOB_DATA,      // ADD THIS
    MOB_STATES     // ADD THIS
};

// Export individual constants for ES6 modules
export {
    ELEMENTS,
    WEAPON_CATEGORIES,
    WEAPON_CATEGORY_KEYS,
    MELEE_CATEGORIES,
    BIOME_DEFS,
    BIOME_SPEED_MODS,
    BUILDING_THEMES,
    CHASSIS_CLASSES,
    LEG_SHAPES,
    LEG_ATTACHMENT_POSITIONS,
    PLATING_SHAPES,
    ARM_SHAPES,
    ENGINE_MOD_DEFS,
    RANDOM_ENCOUNTERS,
    WORLD_ITEMS,
    CLOTHING_ITEMS,
    WEAPON_ITEMS,
    MECH_PART_ITEMS,
    MODIFIERS,
    MAX_MECH_PARTS,
    MECH_PART_CATEGORIES,
    FACTIONS,
    MOB_BEHAVIORS,
    MOB_STATES,
    MOB_DATA
};