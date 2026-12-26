import { BaseState } from '../StateMachine.js';

/**
 * InvestigateState - Noise investigation behavior
 * Entities investigate sources of noise or disturbances
 */
class InvestigateState extends BaseState {
    constructor() {
        super('investigate');
        this.investigationPoints = [];
        this.currentTargetIndex = 0;
        this.investigationTimer = 0;
        this.maxInvestigationTime = 8000; // 8 seconds max investigation
    }

    enter(context) {
        const entity = context.entity;
        this.investigationPoints = [];
        this.currentTargetIndex = 0;
        this.investigationTimer = 0;
        
        // Find noise sources
        this.findNoiseSources(entity, context.game);
    }

    exit(context) {
        // Clean up investigation state
        this.investigationPoints = [];
    }

    update(context) {
        const entity = context.entity;
        const game = context.game;
        
        if (!entity || !game) return;

        // Check for transitions
        this.checkTransitions(entity, game);

        // Execute investigation logic
        this.executeInvestigationLogic(entity, game);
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
        
        this.investigationTimer += game.deltaTime;
        if (this.investigationTimer > this.maxInvestigationTime) {
            entity.stateMachine.changeState('patrol', { entity, game });
        }
    }

    executeInvestigationLogic(entity, game) {
        if (this.investigationPoints.length === 0) {
            this.findNoiseSources(entity, game);
        }

        if (this.investigationPoints.length === 0) {
            // No noise sources found, go back to patrol
            entity.stateMachine.changeState('patrol', { entity, game });
            return;
        }

        const targetPoint = this.investigationPoints[this.currentTargetIndex];
        const distance = Math.hypot(targetPoint.x - entity.x, targetPoint.y - entity.y);

        if (distance < 20) {
            // Reached investigation point, check for clues
            this.checkForClues(entity, targetPoint, game);
            
            // Move to next point
            this.currentTargetIndex = (this.currentTargetIndex + 1) % this.investigationPoints.length;
        } else {
            // Move towards investigation point
            const angle = Math.atan2(targetPoint.y - entity.y, targetPoint.x - entity.x);
            const speed = entity.speed || 1.5; // Investigating speed
            
            // FIX: Add delta time to movement calculation
            const moveSpeed = speed * game.deltaTime;
            
            entity.x += Math.cos(angle) * moveSpeed;
            entity.y += Math.sin(angle) * moveSpeed;
            
            // Sync facing direction for visual consistency
            entity.facing = angle;
        }
    }

    findNoiseSources(entity, game) {
        this.investigationPoints = [];
        
        // Check for noise in a radius around the entity
        const searchRadius = 200;
        const noiseThreshold = 0.3;
        
        // Sample points in a grid pattern
        for (let x = entity.x - searchRadius; x <= entity.x + searchRadius; x += 50) {
            for (let y = entity.y - searchRadius; y <= entity.y + searchRadius; y += 50) {
                const noiseLevel = game.systems.noiseSystem.getNoiseLevel(x, y);
                if (noiseLevel > noiseThreshold) {
                    this.investigationPoints.push({ x, y, noiseLevel });
                }
            }
        }
        
        // Sort by noise level (highest first)
        this.investigationPoints.sort((a, b) => b.noiseLevel - a.noiseLevel);
        
        // Limit to top 3 points
        this.investigationPoints = this.investigationPoints.slice(0, 3);
    }

    checkForClues(entity, point, game) {
        // Check for recent player activity
        const player = game.player;
        if (player) {
            const distance = Math.hypot(player.x - point.x, player.y - point.y);
            if (distance < 50) {
                // Found the player!
                if (entity.behaviorPreference === 'Hostile' || entity.behaviorPreference === 'BulletHellStrafer') {
                    entity.stateMachine.changeState('chase', { entity, game });
                } else if (entity.behaviorPreference === 'Fearful') {
                    entity.stateMachine.changeState('flee', { entity, game, threat: game.player });
                }
            }
        }
        
        // Check for other entities
        const entities = game.world.battleMap ? game.world.battleMap.entities : [];
        for (const otherEntity of entities) {
            if (otherEntity !== entity) {
                const distance = Math.hypot(otherEntity.x - point.x, otherEntity.y - point.y);
                if (distance < 30) {
                    // Found another entity
                    if (entity.behaviorPreference === 'Hostile') {
                        entity.stateMachine.changeState('chase', { entity, game, target: otherEntity });
                    }
                }
            }
        }
    }

    isPlayerInSight(entity, game) {
        const player = game.player;
        if (!player) return false;

        const distance = Math.hypot(player.x - entity.x, player.y - entity.y);
        const sightRange = entity.sightRange || 200;
        
        if (distance > sightRange) return false;
        return true;
    }
}

export { InvestigateState };