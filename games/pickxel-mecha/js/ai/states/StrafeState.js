import { BaseState } from '../StateMachine.js';

/**
 * StrafeState - Bullet hell movement patterns
 * Used by BulletHellStrafer behavior for dodgy movement while attacking
 */
class StrafeState extends BaseState {
    constructor() {
        super('strafe');
        this.strafeTimer = 0;
        this.strafePattern = 'zigzag'; // 'zigzag', 'circle', 'random'
        this.patternTimer = 0;
        this.patternDuration = 2000; // 2 seconds per pattern
        this.attackTimer = 0;
        this.attackCooldown = 500; // 0.5 seconds between attacks
    }

    enter(context) {
        const entity = context.entity;
        this.strafeTimer = 0;
        this.patternTimer = 0;
        this.attackTimer = 0;
        
        // Set target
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

        // Execute strafe logic
        this.executeStrafeLogic(entity, game);
    }

    checkTransitions(entity, game) {
        const target = entity.currentTarget;
        if (!target) {
            entity.stateMachine.changeState('patrol', { entity, game });
            return;
        }

        // Check if target is dead
        if (target.hp <= 0) {
            entity.stateMachine.changeState('patrol', { entity, game });
            return;
        }

        const distance = Math.hypot(target.x - entity.x, target.y - entity.y);
        const maxRange = entity.attackRange * 2;
        
        if (distance > maxRange) {
            // Too far, switch to chase
            entity.stateMachine.changeState('chase', { entity, game, target });
        }
    }

    executeStrafeLogic(entity, game) {
        const target = entity.currentTarget;
        if (!target) return;

        // Update pattern
        this.patternTimer += game.deltaTime;
        if (this.patternTimer > this.patternDuration) {
            this.switchPattern();
            this.patternTimer = 0;
        }

        // Execute movement pattern
        this.executeMovementPattern(entity, target, game);

        // Attack if ready
        this.attackTimer += game.deltaTime;
        if (this.attackTimer >= this.attackCooldown) {
            this.performAttack(entity, target, game);
            this.attackTimer = 0;
        }
    }

    switchPattern() {
        const patterns = ['zigzag', 'circle', 'random'];
        const currentIndex = patterns.indexOf(this.strafePattern);
        const nextIndex = (currentIndex + 1) % patterns.length;
        this.strafePattern = patterns[nextIndex];
    }

    executeMovementPattern(entity, target, game) {
        const targetPos = { x: target.x, y: target.y };
        const distance = Math.hypot(targetPos.x - entity.x, targetPos.y - entity.y);
        const optimalRange = entity.attackRange || 100;
        
        let moveAngle = 0;
        let moveSpeed = entity.speed || 2;

        switch (this.strafePattern) {
            case 'zigzag':
                moveAngle = this.getZigzagAngle(entity, targetPos, distance);
                break;
            case 'circle':
                moveAngle = this.getCircleAngle(entity, targetPos, distance);
                break;
            case 'random':
                moveAngle = this.getRandomAngle(entity, targetPos, distance);
                break;
        }

        // FIX: Add delta time to movement calculation
        const moveSpeedDt = moveSpeed * game.deltaTime;

        // Move
        entity.x += Math.cos(moveAngle) * moveSpeedDt;
        entity.y += Math.sin(moveAngle) * moveSpeedDt;

        // Face target
        entity.angle = Math.atan2(targetPos.y - entity.y, targetPos.x - entity.x);
        entity.facing = entity.angle; // Sync for visual consistency
    }

    getZigzagAngle(entity, targetPos, distance) {
        const baseAngle = Math.atan2(targetPos.y - entity.y, targetPos.x - entity.x);
        const zigzagOffset = Math.sin(this.strafeTimer * 0.01) * Math.PI / 4; // 45 degree oscillation
        return baseAngle + zigzagOffset;
    }

    getCircleAngle(entity, targetPos, distance) {
        const baseAngle = Math.atan2(targetPos.y - entity.y, targetPos.x - entity.x);
        const circleDirection = Math.sin(this.strafeTimer * 0.005) > 0 ? 1 : -1;
        const circleOffset = circleDirection * Math.PI / 2; // 90 degrees perpendicular
        return baseAngle + circleOffset;
    }

    getRandomAngle(entity, targetPos, distance) {
        // Move randomly but maintain distance
        const baseAngle = Math.atan2(targetPos.y - entity.y, targetPos.x - entity.x);
        const randomOffset = (Math.random() - 0.5) * Math.PI;
        return baseAngle + randomOffset;
    }

    performAttack(entity, target, game) {
        // Calculate damage with bonus for strafing
        const baseDamage = entity.damage || 10;
        const damage = baseDamage * (0.9 + Math.random() * 0.2); // Slightly less variance
        
        // Apply damage
        target.hp -= damage;
        
        // Create visual feedback
        if (game.world.battleMap) {
            game.world.battleMap.addFloatingText(target.x, target.y, `-${Math.floor(damage)}`, '#ff0000');
        }

        // Check if target died
        if (target.hp <= 0 && target !== game.player) {
            entity.stateMachine.changeState('patrol', { entity, game });
        }
    }
}

export { StrafeState };