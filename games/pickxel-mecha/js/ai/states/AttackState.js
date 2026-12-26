import { BaseState } from '../StateMachine.js';

/**
 * AttackState - Combat behavior
 * Entities engage in combat with their target
 */
class AttackState extends BaseState {
    constructor() {
        super('attack');
        this.attackTimer = 0;
        this.attackCooldown = 1000; // 1 second between attacks
        this.combatTimer = 0;
        this.maxCombatTime = 30000; // 30 seconds max combat
    }

    enter(context) {
        const entity = context.entity;
        this.attackTimer = 0;
        this.combatTimer = 0;
        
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

        // Execute attack logic
        this.executeAttackLogic(entity, game);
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
        const attackRange = entity.attackRange || 50;
        
        if (distance > attackRange * 1.5) {
            // Target moved out of range, chase it
            entity.stateMachine.changeState('chase', { entity, game, target });
            return;
        }

        this.combatTimer += game.deltaTime;
        if (this.combatTimer > this.maxCombatTime) {
            // Tired of fighting
            entity.stateMachine.changeState('patrol', { entity, game });
        }
    }

    executeAttackLogic(entity, game) {
        const target = entity.currentTarget;
        if (!target || target.dead) return;

        // FIX: Update rotation every frame during attack state
        // This ensures they follow the player even when not clicking "fire"
        const dx = target.x - entity.x;
        const dy = target.y - entity.y;
        entity.facing = Math.atan2(dy, dx);

        // Attack if ready
        this.attackTimer += game.deltaTime;
        // attackCooldown in seconds to match deltaTime
        const cooldown = (entity.gun?.fireRate / 1000) || 1.0; 
        
        if (this.attackTimer >= cooldown) {
            // Call the entity's specific attack method (shooting or melee)
            if (typeof entity.performAttack === 'function') {
                entity.performAttack(target, game);
            }
            this.attackTimer = 0;
        }
    }

    performAttack(entity, target, game) {
        // Calculate damage
        const baseDamage = entity.damage || 10;
        const damage = baseDamage * (0.8 + Math.random() * 0.4); // Random variance
        
        // Apply damage
        target.hp -= damage;
        
        // Create visual feedback
        if (game.world.battleMap) {
            game.world.battleMap.addFloatingText(target.x, target.y, `-${Math.floor(damage)}`, '#ff0000');
        }

        // Check if target died
        if (target.hp <= 0 && target !== game.player) {
            // Target died, go back to patrol
            entity.stateMachine.changeState('patrol', { entity, game });
        }
    }
}

export { AttackState };