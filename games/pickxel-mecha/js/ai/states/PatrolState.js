import { BaseState } from '../StateMachine.js';

/**
 * PatrolState - Basic wandering behavior
 * Entities move between patrol points or wander randomly
 */
class PatrolState extends BaseState {
    constructor() {
        super('patrol');
        this.patrolPoints = [];
        this.currentTargetIndex = 0;
        this.wanderTimer = 0;
        this.wanderDuration = 0;
    }

    enter(context) {
        const entity = context.entity;
        
        // Generate patrol points if none exist
        if (!this.patrolPoints.length) {
            this.generatePatrolPoints(entity, context);
        }
        
        this.currentTargetIndex = 0;
        this.wanderTimer = 0;
        this.wanderDuration = Math.random() * 2000 + 1000; // 1-3 seconds
    }

    exit(context) {
        // Clean up patrol state
        this.patrolPoints = [];
    }

    update(context) {
        const entity = context.entity;
        const game = context.game;
        
        if (!entity || !game) return;

        // Check for transitions
        this.checkTransitions(entity, game);

        // Execute patrol logic
        this.executePatrolLogic(entity, game);
    }

    checkTransitions(entity, game) {
        const player = game.player;
        if (!player) return;

        // 1. CHECK SIGHT
        if (this.isPlayerInSight(entity, game)) {
            // FIX: Use lowercase to match registry.js (or use the MOB_BEHAVIORS constant)
            const pref = entity.behaviorPreference;
            if (pref === 'hostile' || pref === 'bullet_hell_strafer') {
                entity.stateMachine.changeState('chase', { entity, game, target: player });
            } else if (pref === 'fearful') {
                entity.stateMachine.changeState('flee', { entity, game, threat: player });
            }
        }
        
        // 2. CHECK NOISE
        const noiseSystem = game.systems?.noiseSystem;
        const noiseLevel = noiseSystem?.getNoiseLevel ? noiseSystem.getNoiseLevel(entity.x, entity.y) : 0;
        
        if (noiseLevel > 0.5) {
            entity.stateMachine.changeState('investigate', { entity, game });
        }
    }

    executePatrolLogic(entity, game) {
        // If we have no points, generate them immediately
        if (!this.patrolPoints || this.patrolPoints.length === 0) {
            this.generatePatrolPoints(entity, game);
        }

        // Safety check: if generation still failed (e.g. map not ready), abort this frame
        const targetPoint = this.patrolPoints[this.currentTargetIndex];
        if (!targetPoint) return; 

        const distance = Math.hypot(targetPoint.x - entity.x, targetPoint.y - entity.y);

        if (distance < 20) { 
            this.currentTargetIndex = (this.currentTargetIndex + 1) % this.patrolPoints.length;
        } else {
            const angle = Math.atan2(targetPoint.y - entity.y, targetPoint.x - entity.x);
            const moveSpeed = (entity.speed || 1) * game.deltaTime;
            entity.x += Math.cos(angle) * moveSpeed;
            entity.y += Math.sin(angle) * moveSpeed;
            entity.facing = angle; 
        }
    }

    generatePatrolPoints(entity, game) {
        this.patrolPoints = [];
        
        // Generate 3-5 patrol points around the entity
        const pointCount = Math.floor(Math.random() * 3) + 3;
        const patrolRadius = 100;
        
        // SAFE BOUNDS: skyH is 125. We no longer limit the bottom boundary!
        const minWalkableY = 130; 
        const maxWalkableY = entity.y + 600; // Let them wander in a large radius around themselves

        const bounds = (game && game.world && game.world.battleMap) 
            ? game.world.battleMap.bounds 
            : { minX: -2000, maxX: 2000 };
        
        for (let i = 0; i < pointCount; i++) {
            const angle = (Math.PI * 2 * i) / pointCount;
            const distance = Math.random() * patrolRadius + 50;
            
            const x = entity.x + Math.cos(angle) * distance;
            const y = entity.y + Math.sin(angle) * distance;
            
            // FIX: Ensure points are within horizontal bounds AND below the sky
            this.patrolPoints.push({
                x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
                y: Math.max(minWalkableY, y) // Removed maxWalkableY check
            });
        }
    }

    isPlayerInSight(entity, game) {
        const player = game.player;
        if (!player || player.dead) return false;

        const dist = Math.hypot(player.x - entity.x, player.y - entity.y);
        // Use the entity's actual sightRange or a default
        const range = entity.sightRange || 250; 
        
        return dist < range;
    }
}

export { PatrolState };