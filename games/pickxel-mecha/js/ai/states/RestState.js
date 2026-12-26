import { BaseState } from '../StateMachine.js';

/**
 * RestState - Idle/low-priority behavior
 * Entities rest, eat, or perform low-priority activities
 */
class RestState extends BaseState {
    constructor() {
        super('rest');
        this.restTimer = 0;
        this.maxRestTime = 10000; // 10 seconds max rest
        this.restActivity = 'idle'; // 'idle', 'eating', 'sleeping'
    }

    enter(context) {
        const entity = context.entity;
        this.restTimer = 0;
        this.restActivity = this.selectRestActivity(entity);
    }

    exit(context) {
        // Clean up rest state
    }

    update(context) {
        const entity = context.entity;
        const game = context.game;
        
        if (!entity || !game) return;

        // Check for transitions
        this.checkTransitions(entity, game);

        // Execute rest logic
        this.executeRestLogic(entity, game);
    }

    checkTransitions(entity, game) {
        // Check if player is in sight
        if (this.isPlayerInSight(entity, game)) {
            if (entity.behaviorPreference === 'Hostile' || entity.behaviorPreference === 'BulletHellStrafer') {
                entity.stateMachine.changeState('chase', { entity, game });
            } else if (entity.behaviorPreference === 'Fearful') {
                entity.stateMachine.changeState('flee', { entity, game, threat: game.player });
            }
        }
        
        // Check for noise
        const noiseLevel = game.systems.noiseSystem.getNoiseLevel(entity.x, entity.y);
        if (noiseLevel > 0.7) {
            entity.stateMachine.changeState('investigate', { entity, game });
        }

        this.restTimer += game.deltaTime;
        if (this.restTimer > this.maxRestTime) {
            entity.stateMachine.changeState('patrol', { entity, game });
        }
    }

    executeRestLogic(entity, game) {
        this.restTimer += game.deltaTime;

        switch (this.restActivity) {
            case 'idle':
                this.executeIdleBehavior(entity, game);
                break;
            case 'eating':
                this.executeEatingBehavior(entity, game);
                break;
            case 'sleeping':
                this.executeSleepingBehavior(entity, game);
                break;
        }
    }

    selectRestActivity(entity) {
        // Determine what activity to perform based on entity needs
        if (entity.hunger < 30) {
            return 'eating';
        } else if (entity.sleep < 30) {
            return 'sleeping';
        } else {
            return 'idle';
        }
    }

    executeIdleBehavior(entity, game) {
        // Slow movement or staying still
        if (Math.random() < 0.01) { // 1% chance per frame to move slightly
            const angle = Math.random() * Math.PI * 2;
            const speed = (entity.speed || 1) * 0.1; // Very slow
            
            // FIX: Add delta time to movement calculation
            const moveSpeed = speed * game.deltaTime;
            
            entity.x += Math.cos(angle) * moveSpeed;
            entity.y += Math.sin(angle) * moveSpeed;
        }
    }

    executeEatingBehavior(entity, game) {
        // Look for food nearby
        const food = this.findFoodNearby(entity, game);
        if (food) {
            // Eat the food
            entity.hunger = Math.min(100, entity.hunger + 20);
            // Remove food from world (implementation depends on game structure)
        } else {
            // Wander to find food
            this.executeIdleBehavior(entity, game);
        }
    }

    executeSleepingBehavior(entity, game) {
        // Stay still and recover sleep
        entity.sleep = Math.min(100, entity.sleep + 0.1);
        
        // Face a random direction while sleeping
        if (Math.random() < 0.05) {
            entity.angle = Math.random() * Math.PI * 2;
        }
    }

    findFoodNearby(entity, game) {
        // Look for food items within a small radius
        const searchRadius = 50;
        const entities = game.world.battleMap ? game.world.battleMap.entities : [];
        
        for (const otherEntity of entities) {
            if (otherEntity.type === 'food') {
                const distance = Math.hypot(otherEntity.x - entity.x, otherEntity.y - entity.y);
                if (distance < searchRadius) {
                    return otherEntity;
                }
            }
        }
        return null;
    }

    isPlayerInSight(entity, game) {
        const player = game.player;
        if (!player) return false;

        const distance = Math.hypot(player.x - entity.x, player.y - entity.y);
        const sightRange = entity.sightRange || 100; // Resting entities have shorter sight
        
        if (distance > sightRange) return false;
        return true;
    }
}

export { RestState };