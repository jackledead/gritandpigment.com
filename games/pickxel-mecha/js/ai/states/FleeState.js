import { BaseState } from '../StateMachine.js';

/**
 * FleeState - Escape behavior
 * Entities run away from threats (used by fearful mobs)
 */
class FleeState extends BaseState {
    constructor() {
        super('flee');
        this.fleeTimer = 0;
        this.maxFleeTime = 5000; // 5 seconds max flee
        this.safeDistance = 300; // Distance to consider safe
    }

    enter(context) {
        const entity = context.entity;
        this.fleeTimer = 0;
        
        // Set threat (usually player)
        if (context.threat) {
            entity.currentThreat = context.threat;
        }
    }

    exit(context) {
        const entity = context.entity;
        entity.currentThreat = null;
    }

    update(context) {
        const entity = context.entity;
        const game = context.game;
        
        if (!entity || !game) return;

        // Check for transitions
        this.checkTransitions(entity, game);

        // Execute flee logic
        this.executeFleeLogic(entity, game);
    }

    checkTransitions(entity, game) {
        const threat = entity.currentThreat;
        if (!threat) {
            entity.stateMachine.changeState('patrol', { entity, game });
            return;
        }

        const distance = Math.hypot(threat.x - entity.x, threat.y - entity.y);
        
        if (distance > this.safeDistance) {
            // Safe distance reached
            this.fleeTimer += game.deltaTime;
            if (this.fleeTimer > this.maxFleeTime) {
                entity.stateMachine.changeState('patrol', { entity, game });
            }
        } else {
            this.fleeTimer = 0;
        }
    }

    executeFleeLogic(entity, game) {
        const threat = entity.currentThreat;
        if (!threat) return;

        // Calculate flee direction (away from threat)
        const angle = Math.atan2(entity.y - threat.y, entity.x - threat.x);
        const speed = entity.speed || 3; // Fearful mobs run faster
        
        // FIX: Add delta time to movement calculation
        const moveSpeed = speed * game.deltaTime;
        
        // Move away from threat
        entity.x += Math.cos(angle) * moveSpeed;
        entity.y += Math.sin(angle) * moveSpeed;

        // Face away from threat
        entity.angle = angle;
        entity.facing = angle; // Sync for visual consistency
    }
}

export { FleeState };