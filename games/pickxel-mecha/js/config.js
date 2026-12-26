// js/config.js
// Centralized configuration for MechaPixelScav
// This file contains all game constants and configuration values

export const CONFIG = {
    // Game Constants
    GAME: {
        FPS: 60,
        TICK_RATE: 1000 / 60,
        SCREEN_WIDTH: 1280,
        SCREEN_HEIGHT: 720,
        COMBAT_TIMEOUT: 10000,
        SPAWN_TIMER_BASE: 18,
        SPAWN_TIMER_VARIANCE: 20,
        SPAWN_DISTANCE_FACTOR: 3000,
        SPAWN_BASE_CHANCE: 0.25,
        SPAWN_DISTANCE_CHANCE_MOD: 0.55,
        SPAWN_MIN_DISTANCE: 350,
        SPAWN_DISTANCE_VARIANCE: 250,
        SPAWN_SAFE_MIN: 380,   // threatening spawns never closer than this (world px)
        SPAWN_SAFE_MAX: 620   // threatening spawns never farther than this (keeps them on screen)
    },

    // Player Constants
    PLAYER: {
        BASE_SPEED: 210,
        BASE_HP: 100,
        BASE_HUNGER: 80,
        BASE_SLEEP: 80,
        HUNGER_RATE: 5,
        SLEEP_RATE: 7,
        STARTING_CREDITS: 40,
        STARTING_AMMO: 150,
        MAX_ITEMS_BEFORE_PENALTY: 200,
        WEIGHT_PENALTY_PER_ITEM: 0.01,
        MAX_WEIGHT_PENALTY: 0.1,
        ARMOR_BUFF_MULTIPLIER: 4.0
    },

    // Mecha Constants
    MECHA: {
        BASE_SPEED: 650,
        FUEL_CONSUMPTION_BASE: 3,
        FUEL_CONSUMPTION_EFFICIENCY_FACTOR: 1.0,
        MAX_FUEL: 400,
        RAMMING_DAMAGE_MULTIPLIER: 1.0
    },

    // Entity Constants
    ENTITIES: {
        HUMAN_ENEMY: {
            HP_RANGE: [20, 55],
            SPEED_RANGE: [55, 250],
            SIGHT_RANGE: [200, 500],
            ATTACK_RANGE_SHOOTER: [140, 260],
            ATTACK_RANGE_MELEE: [28, 55],
            DROP_GUN_CHANCE: 0.5,
            DROP_MELEE_CHANCE: 0.5,
            AMMO_DROP_CHANCE: 0.55,
            AMMO_DROP_AMOUNT: [10, 40],
            // NEW: Combat balance parameters
            CLIP_SIZE_RANGE: [6, 12],      // Shots before reload
            RELOAD_TIME_RANGE: [1.5, 2.5], // Seconds to reload
            BURST_SIZE_RANGE: [2, 4],      // Shots in one burst
            BURST_DELAY_RANGE: [0.8, 1.5]  // Delay between bursts
        },
        ENEMY_MECH: {
            SIGHT_RANGE: 320,
            SPEED_MULTIPLIER: 0.55,
            PATROL_RANGE: [400, 400],
            PATROL_HEIGHT: [80, 80]
        },
        DRONE: {
            HP_RANGE: [8, 20],
            SIGHT_RANGE: 280,
            ATTACK_RANGE: 200,
            SPEED_RANGE: [90, 160],
            FIRE_RATE_RANGE: [400, 900],
            FUEL_DROP_AMOUNT: [8, 25]
        },
        WILDLIFE: {
            BUNNY: {
                HP: 3,
                FLEE_SPEED: 130,
                WANDER_SPEED: 50,
                FLEE_RANGE: 150,
                HOP_INTERVAL: [0.25, 0.4],
                PANIC_COOLDOWN: 1.5
            },
            BOAR: {
                HP: 18,
                FLEE_SPEED: 160,
                WANDER_SPEED: 65,
                FLEE_RANGE: 200,
                CHARGE_TIMER: 1.5
            },
            DEER: {
                HP: 12,
                FLEE_SPEED: 200,
                WANDER_SPEED: 60,
                FLEE_RANGE: 260
            }
        }
    },

    // Combat Constants
    COMBAT: {
        MELEE_COOLDOWN: 0.25,
        PROJECTILE_SPEED: 900,
        EXPLOSION_RADIUS: 120,
        EXPLOSION_LIFE: 0.45,
        MAX_PROJECTILES: 200,
        MAX_EXPLOSIONS: 50,
        MAX_GIBS: 100,
        MAX_NOISE_SOURCES: 20,
        NOISE_DETECTION_RANGE: 40
    },

    // Biome Constants
    BIOMES: {
        SPEED_MODIFIERS: {
            lava_fields: 0.55, // Increased from 0.33 - mechs can traverse but still slow
            mountains: 0.55,   // Increased from 0.5 - slightly more traversable
            wasteland: 1.0,    // No change - baseline
            nuclear_winter: 0.75, // Reduced from 0.85 - more challenging traversal
            urban: 0.85,       // Reduced from 0.9 - more obstacles and debris
            forest: 0.70       // Reduced from 0.75 - dense vegetation
        },
        LAVA_DAMAGE: 5,
        LAVA_WALK_PENALTY: 0.8, // Added missing constant for walking in lava fields
        SNOW_PENALTY: 0.8,    // Renamed from SNOW_SLOWDOWN for consistency
        MOUNTAIN_PENALTY: 0.8 // Renamed from MOUNTAIN_SLOWDOWN for consistency
    },

    // UI Constants
    UI: {
        HEALTH_BAR_HEIGHT: 4,
        HEALTH_BAR_COLOR: '#cc3300',
        HEALTH_BAR_BG_COLOR: '#330000',
        CAMERA_SMOOTHING: 0.1,
        MAX_TRAVEL_DISTANCE: 10000
    },

    // Survival Constants
    SURVIVAL: {
        HUNGER_RATE: 5,
        SLEEP_RATE: 7,
        TEMPERATURE_FREEZING: 10,
        TEMPERATURE_COLD: 18,
        TEMPERATURE_FINE: 38,
        TEMPERATURE_WARM: 41,
        TEMPERATURE_BURNING: 48,
        FATIGUE_SPEED_PENALTY: 0.9,
        EXTREME_TEMP_SPEED_PENALTY: 0.8,
        WELL_FED_INSULATION_BONUS: 20,
        HUNGER_INSULATION_PENALTY: 10
    },

    // World Generation Constants
    WORLD: {
        MAX_MECH_PARTS: 100, // Removed limit - set to high number
        SPAWN_DISTANCE: 3000,
        ENCOUNTER_CHANCE_BASE: 0.3,
        ENCOUNTER_CHANCE_MAX: 0.8,
        BUILDING_COUNT: 12,
        NODE_COUNT: 15,
        SAFE_ZONE_RADIUS: 350,
        MAX_PLACEMENT_ATTEMPTS: 100
    },

    // Performance Constants
    PERFORMANCE: {
        MAX_PROJECTILES: 200,
        MAX_EXPLOSIONS: 50,
        MAX_GIBS: 100,
        MAX_NOISE_SOURCES: 20,
        MIN_UPDATE_DT: 0.001,
        MAX_UPDATE_DT: 0.1,
        CAMERA_SMOOTHING: 0.1,
        PROJECTILE_TRAIL_LENGTH: 8
    }
};

// Export for use in other modules
window.CONFIG = CONFIG;
