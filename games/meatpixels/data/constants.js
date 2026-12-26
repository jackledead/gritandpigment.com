/**
 * MEAT PIXELS - data/constants.js
 * Element IDs, Tags, Element Definitions, Palette Order,
 * Weather Types, Density/Hardness tables, shared constants.
 */

// --- ELEMENT IDs ---
const EMPTY = 0, SAND = 1, WATER = 2, PLANT = 3, FIRE = 4, STEAM = 5, METAL = 6, GLASS = 7, 
      ACID = 8, SLUDGE = 9, CORRUPT = 10, MEAT = 11, BONE = 12, ZOMBIE = 13, MYCELIUM = 14, 
      SEED = 15, BULLET = 16, CRYSTAL = 17, NEURAL = 18, SPARK = 19, AUTOMATON = 20, 
      COLONY = 21, TROOPER = 22, BLOOD = 24, LAVA = 25, BOMB = 26, GAS = 27, ICE = 28, 
      GLACITE = 29, FROST_BURN = 30, FROZEN_ZOMBIE = 31, FROZEN_PLANT = 32, XENO = 33, 
      CARBON = 34, PLASMA = 35, DARK_PLASMA = 36, BOUNDARY = 255;

// --- TAGS ---
const TAGS = {
  SOLID: 1, POWDER: 2, LIQUID: 3, GAS: 4, PASSABLE: 5, ORGANIC: 6, FLAMMABLE: 7, 
  CONDUCTIVE: 8, EXPLOSIVE: 9, MELTABLE: 10, BRITTLE: 11, TIMED_DETONATION: 12, 
  UNIT: 13, FOOD_SOURCE: 14, GROWS: 15, FACTION_MILITARY: 16, FACTION_MYCELIUM: 17, 
  FACTION_MACHINE: 18, HOSTILE: 19
};

// --- ELEMENT DEFINITIONS ---
const ELEMENTS = {
  [MEAT]:        { name: 'Meat',      color: [110, 25, 35],   accentColor: [140, 45, 55],   tags: [TAGS.POWDER, TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.FOOD_SOURCE] },
  [BONE]:        { name: 'Bone',      color: [190, 190, 170], accentColor: [130, 120, 100], tags: [TAGS.SOLID, TAGS.ORGANIC, TAGS.BRITTLE] },
  [PLANT]:       { name: 'Plant',     color: [30, 120, 35],   accentColor: [50, 80, 20],    tags: [TAGS.SOLID, TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.FOOD_SOURCE, TAGS.GROWS] },
  [SEED]:        { name: 'Seed',      color: [100, 80, 40],   accentColor: [70, 50, 20],    tags: [TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.GROWS] },
  [MYCELIUM]:    { name: 'Mycelium',  color: [120, 100, 140], accentColor: [255, 80, 200],  tags: [TAGS.SOLID, TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.FACTION_MYCELIUM, TAGS.GROWS, TAGS.HOSTILE] },
  [ZOMBIE]:      { name: 'Zombie',    color: [70, 90, 50],    accentColor: [200, 30, 30],   tags: [TAGS.UNIT, TAGS.POWDER, TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.FACTION_MYCELIUM, TAGS.HOSTILE] },
  [XENO]:        { name: 'Xeno',      color: [90, 30, 130],   accentColor: [100, 200, 30],  tags: [TAGS.UNIT, TAGS.ORGANIC, TAGS.FACTION_MYCELIUM, TAGS.HOSTILE] },
  [TROOPER]:     { name: 'Trooper',   color: [50, 80, 50],    accentColor: [120, 120, 120], tags: [TAGS.UNIT, TAGS.POWDER, TAGS.ORGANIC, TAGS.FLAMMABLE, TAGS.FACTION_MILITARY] },
  [COLONY]:      { name: 'Colony',    color: [30, 60, 30],    accentColor: [255, 100, 0],   tags: [TAGS.SOLID, TAGS.ORGANIC, TAGS.FACTION_MILITARY] },
  [AUTOMATON]:   { name: 'Automaton', color: [100, 100, 110], accentColor: [255, 0, 0],     tags: [TAGS.UNIT, TAGS.POWDER, TAGS.FACTION_MACHINE, TAGS.HOSTILE] },
  [WATER]:       { name: 'Water',     color: [35, 70, 150],   accentColor: [80, 120, 220],  tags: [TAGS.LIQUID, TAGS.CONDUCTIVE, TAGS.PASSABLE] },
  [ACID]:        { name: 'Acid',      color: [100, 200, 30],  accentColor: [200, 255, 50],  tags: [TAGS.LIQUID, TAGS.PASSABLE] },
  [BLOOD]:       { name: 'Blood',     color: [140, 5, 5],     accentColor: [190, 20, 20],   tags: [TAGS.LIQUID, TAGS.CONDUCTIVE, TAGS.ORGANIC, TAGS.PASSABLE, TAGS.FOOD_SOURCE] },
  [SLUDGE]:      { name: 'Sludge',    color: [60, 50, 30],    accentColor: [100, 90, 70],   tags: [TAGS.LIQUID, TAGS.PASSABLE, TAGS.FLAMMABLE] },
  [LAVA]:        { name: 'Lava',      color: [225, 70, 0],    accentColor: [255, 180, 50],  tags: [TAGS.LIQUID, TAGS.PASSABLE] },
  [CORRUPT]:     { name: 'Mutagen',   color: [140, 30, 160],  accentColor: [20, 200, 30],   tags: [TAGS.LIQUID, TAGS.ORGANIC, TAGS.HOSTILE, TAGS.PASSABLE] },
  [SAND]:        { name: 'Sand',      color: [170, 150, 100], accentColor: [140, 120, 80],  tags: [TAGS.POWDER, TAGS.MELTABLE, TAGS.BRITTLE] },
  [METAL]:       { name: 'Metal',     color: [70, 75, 80],    accentColor: [110, 115, 120], tags: [TAGS.SOLID, TAGS.CONDUCTIVE, TAGS.MELTABLE] },
  [GLASS]:       { name: 'Glass',     color: [100, 140, 140], accentColor: [180, 220, 220], tags: [TAGS.SOLID, TAGS.BRITTLE, TAGS.MELTABLE] },
  [CRYSTAL]:     { name: 'Crystal',   color: [80, 160, 200],  accentColor: [200, 240, 255], tags: [TAGS.POWDER, TAGS.BRITTLE] },
  [NEURAL]:      { name: 'Neural',    color: [30, 160, 120],  accentColor: [180, 255, 255], tags: [TAGS.SOLID, TAGS.CONDUCTIVE, TAGS.ORGANIC] },
  [ICE]:         { name: 'Ice',       color: [130, 170, 210], accentColor: [220, 230, 255], tags: [TAGS.SOLID, TAGS.BRITTLE] },
  [GLACITE]:     { name: 'Glacite',   color: [150, 200, 210], accentColor: [50, 80, 150],   tags: [TAGS.POWDER, TAGS.BRITTLE] },
  [FIRE]:        { name: 'Fire',      color: [220, 90, 10],   accentColor: [255, 255, 100], tags: [TAGS.GAS, TAGS.PASSABLE] },
  [SPARK]:       { name: 'Spark',     color: [180, 235, 255], accentColor: [255, 255, 255], tags: [TAGS.GAS, TAGS.PASSABLE] },
  [STEAM]:       { name: 'Steam',     color: [120, 120, 120], accentColor: [180, 180, 180], tags: [TAGS.GAS, TAGS.PASSABLE] },
  [GAS]:         { name: 'Gas',       color: [110, 170, 70],  accentColor: [160, 220, 120], tags: [TAGS.GAS, TAGS.PASSABLE, TAGS.FLAMMABLE, TAGS.EXPLOSIVE] },
  [CARBON]:      { name: 'Carbon',    color: [50, 50, 50],    accentColor: [100, 100, 100], tags: [TAGS.GAS, TAGS.PASSABLE] },
  [PLASMA]:      { name: 'Plasma',    color: [255, 255, 200], accentColor: [255, 200, 100], tags: [TAGS.GAS, TAGS.PASSABLE, TAGS.CONDUCTIVE] },
  [DARK_PLASMA]: { name: 'D.Plasma',  color: [150, 0, 255],   accentColor: [10, 0, 10],     tags: [TAGS.GAS, TAGS.PASSABLE, TAGS.HOSTILE] },
  [BOMB]:        { name: 'Bomb',      color: [30, 40, 20],    accentColor: [255, 0, 0],     tags: [TAGS.POWDER, TAGS.EXPLOSIVE, TAGS.TIMED_DETONATION] },
  [BULLET]:      { name: 'Bullet',    color: [255, 240, 50],  accentColor: [255, 255, 200], tags: [TAGS.PASSABLE] },
  [FROST_BURN]:  { name: 'Frostburn', color: [60, 10, 70],    accentColor: [90, 40, 100],   tags: [TAGS.SOLID, TAGS.ORGANIC] },
  [FROZEN_ZOMBIE]:{ name: 'F.Zombie', color: [100, 120, 130], accentColor: [200, 30, 30],   tags: [TAGS.SOLID, TAGS.ORGANIC] },
  [FROZEN_PLANT]: { name: 'F.Plant',  color: [130, 170, 130], accentColor: [160, 200, 160], tags: [TAGS.SOLID, TAGS.ORGANIC] },
  [EMPTY]:       { name: 'Eraser',    color: [5, 5, 5],       accentColor: [20, 20, 20],    tags: [TAGS.GAS, TAGS.PASSABLE] }
};

// --- PALETTE ORDER ---
const PALETTE_ORDER = [
  ZOMBIE, TROOPER, COLONY, AUTOMATON, XENO,
  CORRUPT, BOMB, SPARK, FIRE, LAVA, GAS, STEAM, PLASMA, DARK_PLASMA, CARBON,
  ACID, WATER, BLOOD, SLUDGE, PLANT, SEED, MEAT, BONE, MYCELIUM,
  SAND, METAL, ICE, GLACITE, GLASS, CRYSTAL, NEURAL, EMPTY
];

// --- WEATHER TYPES ---
const WEATHER_TYPES = [
  { id: 'off',   label: 'CLEAR',      elem: null,  icon: '☀' },
  { id: 'rain',  label: 'RAIN',       elem: WATER, icon: '🌧' },
  { id: 'acid',  label: 'ACID',       elem: ACID,  icon: '⚗' },
  { id: 'sand',  label: 'ASH FALL',   elem: SAND,  icon: '💨' },
  { id: 'blood', label: 'BLOOD RAIN', elem: BLOOD, icon: '💧' },
];

// --- DENSITY TABLE ---
const DENSITY = new Uint8Array(256); DENSITY.fill(100);
DENSITY[EMPTY] = 0; DENSITY[SPARK] = 0; DENSITY[GAS] = 1; DENSITY[STEAM] = 2; DENSITY[FIRE] = 3; 
DENSITY[CARBON] = 4; DENSITY[PLASMA] = 1; DENSITY[DARK_PLASMA] = 2; DENSITY[ICE] = 9;
DENSITY[WATER] = 10; DENSITY[ACID] = 11; DENSITY[BLOOD] = 12; DENSITY[SLUDGE] = 13; DENSITY[CORRUPT] = 14; DENSITY[LAVA] = 15;
DENSITY[SEED] = 21; DENSITY[BOMB] = 22; DENSITY[SAND] = 25; DENSITY[CRYSTAL] = 30;
DENSITY[MEAT] = 24; DENSITY[ZOMBIE] = 25; DENSITY[TROOPER] = 25; DENSITY[XENO] = 26;

// --- HARDNESS TABLE ---
const HARDNESS = new Uint8Array(256); HARDNESS.fill(255);
HARDNESS[EMPTY]=0; HARDNESS[GAS]=0; HARDNESS[STEAM]=0; HARDNESS[FIRE]=0; HARDNESS[SPARK]=0; HARDNESS[CARBON]=0; HARDNESS[PLASMA]=0; HARDNESS[DARK_PLASMA]=0;
HARDNESS[WATER]=0; HARDNESS[BLOOD]=0; HARDNESS[ACID]=0; HARDNESS[SLUDGE]=0; HARDNESS[CORRUPT]=0; HARDNESS[LAVA]=0;
HARDNESS[SAND]=10; HARDNESS[SEED]=5; HARDNESS[BOMB]=10; HARDNESS[MEAT]=20; HARDNESS[PLANT]=15; HARDNESS[MYCELIUM]=15; 
HARDNESS[ZOMBIE]=25; HARDNESS[XENO]=30; HARDNESS[ICE]=30; HARDNESS[FROST_BURN]=35; HARDNESS[FROZEN_ZOMBIE]=40; HARDNESS[FROZEN_PLANT]=20;
HARDNESS[BONE]=40; HARDNESS[GLASS]=30; HARDNESS[CRYSTAL]=50; HARDNESS[COLONY]=60; HARDNESS[TROOPER]=40; HARDNESS[NEURAL]=60;
HARDNESS[GLACITE]=250; HARDNESS[AUTOMATON]=100; HARDNESS[METAL]=200; HARDNESS[BOUNDARY]=255;

// --- SHARED PHYSICS CONSTANTS ---
const AMBIENT_TEMP = 20;
const CHUNK_SIZE   = 16;
const RDIRS  = [[0,1],[0,-1],[1,0],[-1,0]];
const PDIFFS = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]];

function hasTag(type, tag) {
  return type !== BOUNDARY && ELEMENTS[type] && ELEMENTS[type].tags && ELEMENTS[type].tags.includes(tag);
}
