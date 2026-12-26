import { BaseState } from '../StateMachine.js';

/**
 * ChaseState - Pursuit behavior
 * Entities actively pursue targets (player or other entities)
 */
class ChaseState extends BaseState {
    constructor() {
        super('chase');
        this.chaseTimer = 0;
        this.maxChaseTime = 10000; // 10 seconds max chase
        this.lostSightTimer = 0;
        this.maxLostSightTime = 3000; // 3 seconds to give up
    }

    enter(context) {
        const entity = context.entity;
        this.chaseTimer = 0;
        this.lostSightTimer = 0;
        
        // Set target (usually player)
        if (context.target) {
            entity.currentTarget = context.target;
        }
    }

    exit(context) {
        const entity = context.entity;
        entity.currentTarget = null;
    }

    update(context) {
        const entity = context.entity;
        const game = context.game;
        
        if (!entity || !game) return;

        // Check for transitions
        this.checkTransitions(entity, game);

        // Execute chase logic
        this.executeChaseLogic(entity, game);
    }

    checkTransitions(entity, game) {
        const target = entity.currentTarget || game.player;
        if (!target || target.dead) {
            entity.stateMachine.changeState('patrol', { entity, game });
            return;
        }

        const distance = Math.hypot(target.x - entity.x, target.y - entity.y);
        const sightRange = entity.sightRange || 250;
        
        // 1. LOST SIGHT
        if (distance > sightRange * 1.5) {
            this.lostSightTimer += game.deltaTime;
            if (this.lostSightTimer > this.maxLostSightTime) {
                entity.stateMachine.changeState('patrol', { entity, game });
            }
        } else {
            this.lostSightTimer = 0;
        }

        // 2. REACHED ATTACK RANGE
        const attackRange = entity.attackRange || 150;
        if (distance <= attackRange) {
            entity.stateMachine.changeState('attack', { entity, game, target: target });
        }
    }

    executeChaseLogic(entity, game) {
        const player = game.player;
        if (!player) return;

        const angle = Math.atan2(player.y - entity.y, player.x - entity.x);
        const speed = entity.speed || 2;
        
        // FIX: Add delta time to movement calculation
        const moveSpeed = speed * game.deltaTime;
        
        // Move towards player
        entity.x += Math.cos(angle) * moveSpeed;
        entity.y += Math.sin(angle) * moveSpeed;

        // Face the target
        entity.angle = angle;
        entity.facing = angle; // Sync for visual consistency
    }
}

export { ChaseState };