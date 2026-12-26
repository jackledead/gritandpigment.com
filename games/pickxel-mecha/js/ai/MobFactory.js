import { MOB_BEHAVIORS, MOB_STATES, MOB_DATA, FACTIONS } from '../registry.js';
import { StateMachine, BaseState } from './StateMachine.js';
import { PatrolState } from './states/PatrolState.js';
import { ChaseState } from './states/ChaseState.js';
import { AttackState } from './states/AttackState.js';
import { FleeState } from './states/FleeState.js';
import { InvestigateState } from './states/InvestigateState.js';
import { StrafeState } from './states/StrafeState.js';
import { RestState } from './states/RestState.js';

/**
 * Mob Factory
 * Factory pattern for creating any mob from registry data
 * Handles procedural stat generation and behavior assignment
 */
class MobFactory {
    constructor() {
        this.stateClasses = {
            'patrol': PatrolState,
            'chase': ChaseState,
            'attack': AttackState,
            'flee': FleeState,
            'investigate': InvestigateState,
            'strafe': StrafeState,
            'rest': RestState
        };
    }

    /**
     * Create a mob from registry data
     * @param {string} mobType - Type of mob to create (e.g., 'BEAR', 'SCRAP_SOLDIER')
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} level - Level/difficulty modifier
     * @returns {Object} - Created mob entity
     */
    createMob(mobType, x, y, level = 1) {
        const mobDef = MOB_DATA[mobType];
        if (!mobDef) {
            console.warn(`Mob type '${mobType}' not found in registry`);
            return null;
        }

        // Generate stats with level scaling
        const stats = this.generateStats(mobDef.baseStats, level);
        
        // Create entity
        const entity = {
            id: this.generateId(),
            type: 'mob',
            mobType: mobType,
            name: mobDef.name,
            x: x,
            y: y,
            angle: Math.random() * Math.PI * 2,
            
            // Stats
            hp: stats.hp,
            maxHp: stats.hp,
            speed: stats.speed,
            damage: stats.damage,
            sightRange: stats.sightRange,
            attackRange: stats.attackRange,
            hunger: stats.hunger,
            sleep: stats.sleep,
            
            // AI Properties
            behaviorPreference: mobDef.behaviorPreference,
            faction: mobDef.faction,
            lootTable: mobDef.lootTable,
            level: level,
            
            // State Machine
            stateMachine: new StateMachine(),
            
            // Current Target
            currentTarget: null,
            currentThreat: null,
            
            // Visual Properties
            width: 20,
            height: 20,
            color: this.getFactionColor(mobDef.faction),
            
            // Methods
            update: this.createUpdateMethod(),
            draw: this.createDrawMethod()
        };

        // Initialize state machine
        this.initializeStateMachine(entity);

        return entity;
    }

    /**
     * Generate stats with level scaling
     * @param {Object} baseStats - Base stats from registry
     * @param {number} level - Level modifier
     * @returns {Object} - Scaled stats
     */
    generateStats(baseStats, level) {
        const levelMultiplier = 1 + (level * 0.2); // 20% increase per level
        
        return {
            hp: Math.floor(baseStats.hp * levelMultiplier),
            speed: baseStats.speed * (0.9 + Math.random() * 0.2), // Small variance
            damage: Math.floor(baseStats.damage * levelMultiplier),
            sightRange: baseStats.sightRange * (0.9 + Math.random() * 0.2),
            attackRange: baseStats.attackRange * (0.9 + Math.random() * 0.2),
            hunger: baseStats.hunger,
            sleep: baseStats.sleep
        };
    }

    /**
     * Initialize state machine with appropriate states
     * @param {Object} entity - Entity to initialize
     */
    initializeStateMachine(entity) {
        const sm = entity.stateMachine;

        // Register all states
        Object.keys(this.stateClasses).forEach(stateName => {
            const StateClass = this.stateClasses[stateName];
            sm.registerState(stateName, new StateClass());
        });

        // Set initial state based on behavior
        let initialState = 'patrol';
        
        switch (entity.behaviorPreference) {
            case MOB_BEHAVIORS.LAZY:
                initialState = Math.random() < 0.3 ? 'rest' : 'patrol';
                break;
            case MOB_BEHAVIORS.FEARFUL:
                initialState = 'patrol';
                break;
            case MOB_BEHAVIORS.HOSTILE:
                initialState = 'patrol';
                break;
            case MOB_BEHAVIORS.BULLET_HELL_STRAFER:
                initialState = 'patrol';
                break;
        }

        // CRITICAL FIX: Don't immediately change state during initialization
        // This prevents the error where PatrolState tries to access game.world.battleMap
        // before the entity is fully added to the game world
        sm.setInitialState(initialState);
    }

    /**
     * Get faction color for rendering
     * @param {string} faction - Faction name
     * @returns {string} - Color hex code
     */
    getFactionColor(faction) {
        switch (faction) {
            case FACTIONS.PLAYER: return '#00ff00';
            case FACTIONS.ENEMY: return '#ff0000';
            case FACTIONS.NEUTRAL: return '#ffff00';
            case 'wildlife': return '#8b4513'; // Brown
            case 'scrap': return '#a9a9a9'; // Gray
            case 'terminator': return '#ff4500'; // Orange-red
            default: return '#ffffff';
        }
    }

    /**
     * Create update method for entity
     * @returns {Function} - Update method
     */
    createUpdateMethod() {
        return function(game) {
            // Update state machine
            this.stateMachine.update({
                entity: this,
                game: game
            });
        };
    }

    /**
     * Create draw method for entity
     * @returns {Function} - Draw method
     */
    createDrawMethod() {
        return function(ctx, camera) {
            // Draw entity
            ctx.save();
            ctx.translate(this.x - camera.x, this.y - camera.y);
            ctx.rotate(this.angle);
            
            ctx.fillStyle = this.color;
            ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
            
            // Draw faction indicator
            ctx.fillStyle = '#ffffff';
            ctx.font = '10px Arial';
            ctx.fillText(this.name, -10, -15);
            
            // Draw HP bar
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(-10, 10, 20, 3);
            ctx.fillStyle = '#00ff00';
            ctx.fillRect(-10, 10, 20 * (this.hp / this.maxHp), 3);
            
            ctx.restore();
        };
    }

    /**
     * Generate unique ID for entity
     * @returns {string} - Unique ID
     */
    generateId() {
        return 'mob_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Create multiple mobs of the same type
     * @param {string} mobType - Type of mob
     * @param {number} count - Number of mobs to create
     * @param {number} x - Center X position
     * @param {number} y - Center Y position
     * @param {number} spread - Spread radius
     * @param {number} level - Level modifier
     * @returns {Array} - Array of created mobs
     */
    createMobGroup(mobType, count, x, y, spread = 50, level = 1) {
        const mobs = [];
        
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const distance = Math.random() * spread;
            
            const mobX = x + Math.cos(angle) * distance;
            const mobY = y + Math.sin(angle) * distance;
            
            const mob = this.createMob(mobType, mobX, mobY, level);
            if (mob) {
                mobs.push(mob);
            }
        }
        
        return mobs;
    }

    /**
     * Create a random mob from available types
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} level - Level modifier
     * @param {string} biome - Biome type for filtering
     * @returns {Object} - Created mob
     */
    createRandomMob(x, y, level = 1, biome = 'wasteland') {
        const availableMobs = this.getAvailableMobsForBiome(biome);
        const mobType = availableMobs[Math.floor(Math.random() * availableMobs.length)];
        
        return this.createMob(mobType, x, y, level);
    }

    /**
     * Get available mobs for a specific biome
     * @param {string} biome - Biome type
     * @returns {Array} - Array of mob type names
     */
    getAvailableMobsForBiome(biome) {
        // This could be expanded to include biome-specific mob spawning
        // For now, return all available mob types
        return Object.keys(MOB_DATA);
    }
}

// Export singleton instance
export const mobFactory = new MobFactory();
export { MobFactory };