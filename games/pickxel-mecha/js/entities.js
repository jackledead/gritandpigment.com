// js/entities.js - Unified Hierarchy & Mech Damage logic

import { CONFIG } from './config.js';
import { WEAPON_CATEGORIES, MELEE_CATEGORIES, WORLD_ITEMS, FACTIONS, MOB_BEHAVIORS, MOB_STATES } from './registry.js';
import { ProcGen } from './procgen.js';
import { StateMachine, BaseState } from './ai/StateMachine.js';
import { PatrolState } from './ai/states/PatrolState.js';
import { ChaseState } from './ai/states/ChaseState.js';
import { AttackState } from './ai/states/AttackState.js';
import { FleeState } from './ai/states/FleeState.js';
import { InvestigateState } from './ai/states/InvestigateState.js';
import { StrafeState } from './ai/states/StrafeState.js';
import { RestState } from './ai/states/RestState.js';

// FACTIONS is now defined in registry.js

// ── BASE MOB (Universal logic for all NPCs) ──────────────────────────
export class BaseMob {
    constructor(x, y, faction) {
        this.x = x; this.y = y;
        this.faction = faction;
        this.dead = false;
        this.hp = 100; this.maxHp = 100;
        this.width = 20; this.height = 20;
        this.facing = 0;
        this.speed = 100;
        this.stateMachine = new StateMachine();
        this._deathTimer = 1.5;

        // NEW: persistent target memory
        this.currentTarget = null;
    }

    update(dt, targets, projectiles, battleMap) {
        if (this.dead) {
            this._deathTimer -= dt;
            return;
        }
        
        // Lazy-initialize the state machine
        if (!this.stateMachine.currentState && this.stateMachine.initialState) {
            try {
                this.stateMachine.initialize({
                    entity: this,
                    game: { 
                        deltaTime: dt, 
                        projectiles, 
                        battleMap, 
                        systems: { noiseSystem: battleMap?.noiseSystem }
                    }
                });
            } catch (error) {
                console.warn('Failed to initialize state machine:', error);
                return;
            }
        }
        
        let nearest = null, nearestDist = Infinity;
        const maxSightRange = 400; 
        
        for (const t of targets) {
            if (!t || t.dead || t.faction === this.faction) continue;
            const dx = this.x - t.x;
            const dy = this.y - t.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > maxSightRange * maxSightRange) continue;
            const d = Math.sqrt(distSq);
            if (d < nearestDist) { nearestDist = d; nearest = t; }
        }

        // NEW: unify target ownership (single source of truth)
        this.currentTarget = nearest;

        try {
            this.stateMachine.update({
                entity: this,
                game: { 
                    deltaTime: dt, 
                    player: nearest, 
                    projectiles, 
                    battleMap, 
                    systems: { noiseSystem: battleMap?.noiseSystem } 
                },
                target: nearest,
            });
        } catch (error) {
            console.warn('State machine update failed:', error);
        }
        if (battleMap?.bounds) {
            const minY = 125; // Horizon line/Sky boundary
            this.x = Math.max(battleMap.bounds.minX, Math.min(battleMap.bounds.maxX, this.x));
            this.y = Math.max(minY, this.y); // Removed battleMap.bounds.maxY check
        }
    }
    takeDamage(dmg) {
        this.hp -= dmg;
        if (this.hp > 0 && !this.dead && window.game) {
            const player = window.game.player;
            if (this.stateMachine.getCurrentStateName() === 'patrol') {
                this.stateMachine.changeState('chase', { entity: this, game: window.game, target: player });
            }
        }
        if (this.hp <= 0 && !this.dead) {
            this.dead = true;
            this.onDeath();
        }
    }

    onDeath() {}
    performAttack(target, game) {}
}

// ── PLAYER ────────────────────────────────────────────────────────
export class Player {
    constructor(x,y){
        this.x=x; this.y=y;
        this.width=20; this.height=20;
        this.baseSpeed=225;
        this.isMounted=false;
        this.facing=0;
        this.faction=FACTIONS.PLAYER;
        
        // Vitals & Survival Needs
        this.hp=100; this.maxHp=100;
        this.hunger=100; this.maxHunger=100;
        this.sleep=100; this.maxSleep=100; 
        this.internalTemp=37.0; 
        this.ammo=120;
        this.credits = 50; 
        
        // Equipment
        this.equippedGun   = null;
        this.equippedMelee = null;
        this.clothing = { head: null, torso: null, legs: null, feet: null };

        this.texture    = ProcGen.generateTexture(this.width,this.height,'rust',120);
        this.wonkyShape = ProcGen.generateWonkyPoly(this.width,this.height,5,0.2);
        
        this.swing = { active:false, startAngle:0, endAngle:0, progress:0, duration:0.25, direction:1, swingCount:0, hitThisSwing:false, trail:[] };
        this._lastFootX=x; this._lastFootY=y;
    }

    // Mathematical core of movement clamping
    _enforceBoundaries() {
        const minY = 125; // Horizon line/Sky boundary
        if (this.y < minY) this.y = minY;
        // Removed maxY boundary to allow infinite southern travel
    }

    takeDamage(dmg) {
        this.hp -= dmg;
        if (window.game) window.game.markCombat();
        
        const hpEl = document.getElementById('hud-hp');
        if (hpEl) {
            hpEl.style.color = '#ff0000';
            setTimeout(() => hpEl.style.color = '', 100);
        }

        if (this.hp <= 0) {
            this.hp = 0;
        }
    }

    getColdInsulation() {
        let insul = 0;
        for (let key in this.clothing) {
            if (this.clothing[key]) {
                const conditionMultiplier = Math.max(0.1, (this.clothing[key].condition || 100) / 100);
                insul += (this.clothing[key].cold_insulation !== undefined ? this.clothing[key].cold_insulation : (this.clothing[key].insulation || 0)) * conditionMultiplier;
            }
        }
        if (this.hunger > 70) insul += 10;
        return insul;
    }

    getHeatInsulation() {
        let insul = 0;
        for (let key in this.clothing) {
            if (this.clothing[key]) {
                const conditionMultiplier = Math.max(0.1, (this.clothing[key].condition || 100) / 100);
                insul += (this.clothing[key].heat_insulation || 0) * conditionMultiplier;
            }
        }
        return insul;
    }
    
    getInsulation() { return this.getColdInsulation(); }
    
    getArmor() {
        let armor = 0;
        for (let key in this.clothing) {
            if (this.clothing[key]) {
                const conditionMultiplier = Math.max(0.1, (this.clothing[key].condition || 100) / 100);
                armor += (this.clothing[key].armor || 0) * conditionMultiplier;
            }
        }
        return armor;
    }

    getSpeed() {
        let speed = this.baseSpeed;
        for (let key in this.clothing) if (this.clothing[key]) speed *= (1 + (this.clothing[key].speedMod || 0));
        if (this.sleep < 20) speed *= 0.85; 
        if (this.internalTemp < 32 || this.internalTemp > 40) speed *= 0.8; 
        return speed;
    }

    calculateMovementSpeed(biomeType, biomeSpeedModifier) {
        let baseSpeed = this.isMounted ? CONFIG.MECHA.BASE_SPEED : this.getSpeed();
        let speed = baseSpeed * biomeSpeedModifier;
        const items = window.game ? window.game.sessionData.inventory : [];
        const maxItems = CONFIG.PLAYER.MAX_ITEMS_BEFORE_PENALTY;
        const excessItems = Math.max(0, items.length - maxItems);
        const penalty = Math.min(CONFIG.PLAYER.MAX_WEIGHT_PENALTY, excessItems * CONFIG.PLAYER.WEIGHT_PENALTY_PER_ITEM);
        speed *= (1.0 - penalty);
        if (biomeType === 'lava_fields' && !this.isMounted) speed *= CONFIG.BIOMES.LAVA_WALK_PENALTY || 0.8;
        if (biomeType === 'nuclear_winter') speed *= CONFIG.BIOMES.SNOW_PENALTY || 0.9;
        if (biomeType === 'mountain') speed *= CONFIG.BIOMES.MOUNTAIN_PENALTY || 0.9;
        return Math.max(speed, 10);
    }

    resetSpeed() { this.baseSpeed = 150; }

    startSwing(aimAngle){
        if(this.swing.active||!this.equippedMelee) return;
        const arc=this.equippedMelee.swingArc*Math.PI/180;
        const dir=this.swing.swingCount%2===0?1:-1;
        this.swing.active=true; this.swing.startAngle=aimAngle-dir*arc*0.5;
        this.swing.endAngle=aimAngle+dir*arc*0.5; this.swing.progress=0;
        this.swing.duration=this.equippedMelee.swingMs/1000; this.swing.direction=dir;
        this.swing.swingCount++; this.swing.hitThisSwing=false; this.swing.trail=[];
    }
    updateSwing(dt){
        if(!this.swing.active) return;
        this.swing.progress+=dt/this.swing.duration;
        const angle=this.swing.startAngle+(this.swing.endAngle-this.swing.startAngle)*Math.min(1,this.swing.progress);
        this.swing.trail.push(angle);
        if(this.swing.trail.length>8) this.swing.trail.shift();
        if(this.swing.progress>=1){this.swing.active=false;this.swing.trail=[];}
    }
    getCurrentSwingAngle(){
        const p=Math.min(1,this.swing.progress);
        return this.swing.startAngle+(this.swing.endAngle-this.swing.startAngle)*p;
    }

    draw(ctx){
        if(this.isMounted) return;
        
        // FIX: Enforce sky boundary immediately before drawing
        this._enforceBoundaries();

        ctx.save(); ctx.translate(this.x,this.y);
        const facingLeft=Math.cos(this.facing)<0;
        if(facingLeft) ctx.scale(-1,1);
        ctx.translate(-this.width/2,-this.height/2);

        ctx.beginPath();
        ctx.moveTo(this.wonkyShape[0].x,this.wonkyShape[0].y);
        for(let i=1;i<this.wonkyShape.length;i++) ctx.lineTo(this.wonkyShape[i].x,this.wonkyShape[i].y);
        ctx.closePath();
        ctx.fillStyle=ctx.createPattern(this.texture,'repeat'); ctx.fill();
        ctx.strokeStyle='#111'; ctx.lineWidth=2; ctx.stroke();

        if(this.clothing.torso) { ctx.fillStyle = `hsl(${this.clothing.torso.hue}, 40%, 40%)`; ctx.fillRect(2, 4, this.width-4, this.height-8); }
        if(this.clothing.head) { ctx.fillStyle = `hsl(${this.clothing.head.hue}, 40%, 40%)`; ctx.fillRect(0, -4, this.width, 8); }

        ctx.fillStyle='#0ff'; ctx.shadowBlur=10; ctx.shadowColor='#0ff';
        ctx.fillRect(this.width-6,this.height/2-3,8,6); ctx.shadowBlur=0;

        if(this.equippedGun?.sprite){ ctx.save(); const gs=this.equippedGun.sprite, sc=0.6; ctx.translate(this.width/2,this.height/2-(gs.height*sc)/2); ctx.scale(sc,sc); ctx.drawImage(gs,-gs.width/2,0); ctx.restore(); }
        ctx.restore();
        if(this.equippedMelee?.sprite) this._drawMeleeSwing(ctx);
    }
    _drawMeleeSwing(ctx){
        const melee=this.equippedMelee, reach=melee.reach, sprite=melee.sprite;
        const sw=sprite.width, sh=sprite.height;
        if(this.swing.active){
            ctx.save();
            this.swing.trail.forEach((ta,ti)=>{
                ctx.globalAlpha=(ti/this.swing.trail.length)*0.35;
                ctx.save(); ctx.translate(this.x,this.y); ctx.rotate(ta); ctx.translate(reach*0.4,0); ctx.rotate(Math.PI/2);
                ctx.drawImage(sprite,-sw/2,-sh*0.8); ctx.restore();
            });
            ctx.globalAlpha=1; ctx.restore();
            const angle=this.getCurrentSwingAngle();
            ctx.save(); ctx.translate(this.x,this.y); ctx.rotate(angle); ctx.translate(reach*0.5,0); ctx.rotate(Math.PI/2);
            ctx.drawImage(sprite,-sw/2,-sh*0.85); ctx.restore();
        } else {
            ctx.save(); ctx.translate(this.x,this.y); ctx.rotate(this.facing+0.4); ctx.translate(this.width*0.35,0); ctx.rotate(Math.PI/2);
            ctx.globalAlpha=0.65; ctx.drawImage(sprite,-sw/2,-sh*0.85);
            ctx.globalAlpha=1; ctx.restore();
        }
    }
}

export class HumanEnemy extends BaseMob {
    constructor(x, y, combatType='shooter') {
        super(x, y, FACTIONS.TUNNEL_SNAKES);
        this.combatType = combatType;
        this.behaviorPreference = MOB_BEHAVIORS.HOSTILE;
        
        const def = CONFIG.ENTITIES.HUMAN_ENEMY;
        this.hp = this.maxHp = ProcGen.randomRange(def.HP_RANGE[0], def.HP_RANGE[1]);
        this.speed = ProcGen.randomRange(def.SPEED_RANGE[0], def.SPEED_RANGE[1]);
        this.sightRange = ProcGen.randomRange(def.SIGHT_RANGE[0], def.SIGHT_RANGE[1]);
        
        if(combatType === 'shooter') {
            this.gun = new Weapon(ProcGen.generateGunData(1));
            this.attackRange = ProcGen.randomRange(def.ATTACK_RANGE_SHOOTER[0], def.ATTACK_RANGE_SHOOTER[1]);
        } else {
            this.melee = new Melee(ProcGen.generateMeleeData('baton', 1));
            this.attackRange = ProcGen.randomRange(def.ATTACK_RANGE_MELEE[0], def.ATTACK_RANGE_MELEE[1]);
            this.swing = { active:false, progress:0, duration:0.25, trail:[], swingCount:0, hitThisSwing:false };
        }

        this.initializeStateMachine();
        
        // NEW: Ammo and reload system - with fallback values
        const clipSizeRange = def.CLIP_SIZE_RANGE || [6, 12];
        const burstSizeRange = def.BURST_SIZE_RANGE || [2, 4];
        
        this.clipSize = ProcGen.randomRange(...clipSizeRange);
        this.currentClip = this.clipSize;
        this.reloadTimer = 0;
        this.isReloading = false;
        
        // NEW: Burst fire logic
        this.burstSize = ProcGen.randomRange(...burstSizeRange);
        this.burstShotsRemaining = this.burstSize;
        this.burstCooldown = 0;

        this.lastShotTime = 0;
        this.dropGun = Math.random() < def.DROP_GUN_CHANCE;
        this.dropMelee = Math.random() < def.DROP_MELEE_CHANCE;
        this.swingCooldown = 0;
        
        const hue = ProcGen.randomRange(0,360);
        this.bodyColor = `hsl(${hue},35%,38%)`;
        this.visorColor = combatType === 'shooter' ? '#ff4400' : '#ff0088';
    }

    initializeStateMachine() {
        this.stateMachine.registerState('patrol', new PatrolState());
        this.stateMachine.registerState('chase', new ChaseState());
        this.stateMachine.registerState('attack', new AttackState());
        this.stateMachine.registerState('investigate', new InvestigateState());
        this.stateMachine.setInitialState('patrol');
    }

    update(dt, targets, projectiles, battleMap) {
        super.update(dt, targets, projectiles, battleMap);
        
        // Handle Reloading logic
        if (this.isReloading) {
            this.reloadTimer -= dt;
            if (this.reloadTimer <= 0) {
                this.currentClip = this.clipSize;
                this.isReloading = false;
            }
        }

        // Handle Burst Cooldown
        if (this.burstCooldown > 0) this.burstCooldown -= dt;

        // Handle swinging animation progress
        if(this.combatType === 'melee' && this.swing && this.swing.active) {
            this.swing.progress += dt / this.swing.duration;
            if(this.swing.progress >= 1) this.swing.active = false;

            // HIT DETECTION: Check if player is hit by this swing
            if(!this.swing.hitThisSwing) {
                const currentAngle = this.swing.startAngle + (this.swing.endAngle - this.swing.startAngle) * this.swing.progress;
                const tipX = this.x + Math.cos(currentAngle) * this.melee.reach;
                const tipY = this.y + Math.sin(currentAngle) * this.melee.reach;

                for (const t of targets) {
                    if (t.dead) continue;
                    // Player/Mech collision check
                    const dist = Math.hypot(tipX - t.x, tipY - t.y);
                    if (dist < 25) {
                        this.swing.hitThisSwing = true;
                        if (t.takeDamage) t.takeDamage(this.melee.damage);
                        else t.hp -= this.melee.damage;
                    }
                }
            }
        }

        if(this.swingCooldown > 0) this.swingCooldown -= dt;
        
        // FIX: Continuous Aim Adjustment - Always track target when visible
        // This ensures enemies always face their target, not just during attack state
        if (this.currentTarget) {
            const target = this.currentTarget;
            const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
            // Smoothly rotate or snap facing for tracking
            this.facing = targetAngle; 
        }
    }
    
    performAttack(target, game) {
        if (!game || !game.battleMap) return;
        const now = Date.now();

        if (this.combatType === 'shooter' && this.gun) {
            // STRICT AMMO & RELOAD CHECK
            if (this.currentClip <= 0 || this.isReloading) {
                if (!this.isReloading) {
                    this.isReloading = true;
                    this.reloadTimer = ProcGen.randomFloat(...CONFIG.ENTITIES.HUMAN_ENEMY.RELOAD_TIME_RANGE);
                }
                return; // ABORT FIRING ENTIRELY
            }

            if (now - this.lastShotTime > this.gun.fireRate) {
                this.lastShotTime = now;
                this.currentClip--;
                this.burstShotsRemaining--;

                // DISTANCE ACCURACY & RECOIL PENALTY
                const dist = Math.hypot(target.x - this.x, target.y - this.y);
                const distancePenalty = (dist / 400) * 0.15; // Miss more at long range
                const recoilPenalty = (this.burstSize - this.burstShotsRemaining) * 0.08; // Miss more at end of burst
                
                const baseAngle = Math.atan2(target.y - this.y, target.x - this.x);
                const finalAngle = baseAngle + (Math.random() - 0.5) * (0.05 + distancePenalty + recoilPenalty);

                const projs = this.gun.fire(this.x, this.y, finalAngle);
                projs.forEach(p => { p.fromPlayer = false; p.faction = this.faction; }); 
                game.battleMap.projectiles.push(...projs);
                if (game.soundSystem) game.soundSystem.playShoot();

                if (this.burstShotsRemaining <= 0) {
                    this.burstCooldown = ProcGen.randomFloat(...CONFIG.ENTITIES.HUMAN_ENEMY.BURST_DELAY_RANGE);
                    this.burstShotsRemaining = this.burstSize;
                }
            }
        } else if (this.combatType === 'melee' && this.melee) {
            if (this.swingCooldown <= 0 && (!this.swing || !this.swing.active)) {
                this.swingCooldown = (this.melee.swingMs / 1000) + 0.3;
                const aimAngle = Math.atan2(target.y - this.y, target.x - this.x);
                const arc = this.melee.swingArc * Math.PI / 180;
                const dir = this.swing.swingCount % 2 === 0 ? 1 : -1;
                
                this.swing.active = true;
                this.swing.startAngle = aimAngle - dir * arc * 0.5;
                this.swing.endAngle = aimAngle + dir * arc * 0.5;
                this.swing.progress = 0;
                this.swing.duration = this.melee.swingMs / 1000;
                this.swing.swingCount++;
                this.swing.hitThisSwing = false;
            }
        }
    }
    
    onDeath() {
        if (window.game?.battleMap) {
            window.game.battleMap.spawnGibs(this.x, this.y, 'robot', 6);
            this.getDrops().forEach(d => {
                window.game.battleMap.pickups.push({...d, x: this.x + ProcGen.randomRange(-10,10), y: this.y});
            });
        }
    }
    
    getDrops() {
        const drops=[];
        if(Math.random()<0.6) drops.push({name:'Scrap Credits',value:ProcGen.randomRange(5,25),weight:0,type:'currency'});
        if(Math.random()<0.4) drops.push({name:'Field Ration',value:8,weight:1,type:'consumable',nutrition:30,energy:0,healing:5});
        if(this.combatType==='shooter'&&this.dropGun&&this.gun) drops.push({...this.gun,_liveRef:this.gun});
        if(this.combatType==='melee'&&this.dropMelee&&this.melee) drops.push({...this.melee,_liveRef:this.melee,partCategory:'melee'});
        if(Math.random()<0.55) drops.push({name:'Ammo Cache',value:10,weight:1,type:'ammo',amount:ProcGen.randomRange(10,40)});
        if(Math.random()<0.25) {
            let cloth = ProcGen.generateClothing(1);
            if(Math.random()<0.5) cloth.condition = ProcGen.randomRange(5, 30);
            drops.push({...cloth, _liveRef: cloth});
        }
        return drops;
    }
    
    draw(ctx){
        if(this.dead) return;
        ctx.save(); ctx.translate(this.x,this.y);
        const facingLeft=Math.cos(this.facing)<0; if(facingLeft) ctx.scale(-1,1);
        ctx.translate(-this.width/2,-this.height/2);
        ctx.fillStyle=this.bodyColor; ctx.fillRect(0,0,this.width,this.height);
        ctx.strokeStyle='#000'; ctx.lineWidth=1.5; ctx.strokeRect(0,0,this.width,this.height);
        ctx.fillStyle=this.visorColor; ctx.shadowBlur=6; ctx.shadowColor=this.visorColor;
        ctx.fillRect(this.width-5,this.height/2-2,6,5); ctx.shadowBlur=0;
        const barW=this.width+4;
        ctx.fillStyle='#330000'; ctx.fillRect(-2,-6,barW,3);
        ctx.fillStyle=this.hp/this.maxHp>0.5?'#33cc33':'#cc3300'; ctx.fillRect(-2,-6,barW*(this.hp/this.maxHp),3);
        
        if(this.combatType==='shooter'&&this.gun?.sprite){
            ctx.save(); ctx.translate(this.width-2,this.height/2-4); ctx.scale(0.5,0.5);
            ctx.drawImage(this.gun.sprite,-this.gun.sprite.width/2,0); ctx.restore();
        } else if(this.combatType==='melee'&&this.melee?.sprite){
            if(this.swing && this.swing.active){
                const angle=this.swing.startAngle+(this.swing.endAngle-this.swing.startAngle)*Math.min(1,this.swing.progress);
                ctx.save(); ctx.translate(this.width+2,4); ctx.rotate(angle);
                ctx.translate(this.melee.reach*0.5,0); ctx.rotate(Math.PI/2);
                ctx.drawImage(this.melee.sprite,-this.melee.sprite.width/2,-this.melee.sprite.height*0.85); ctx.restore();
            } else {
                ctx.save(); ctx.translate(this.width+2,4); ctx.rotate(0.4);
                ctx.translate(this.melee.reach*0.35,0); ctx.rotate(Math.PI/2);
                ctx.globalAlpha=0.65; ctx.drawImage(this.melee.sprite,-this.melee.sprite.width/2,-this.melee.sprite.height*0.85);
                ctx.globalAlpha=1; ctx.restore();
            }
        }
        ctx.restore();
    }
}

// ── Enemy Mech (Restored) ───────────────────────────────────────────────────
export class EnemyMech {
    constructor(x, y){
        this.x=x; this.y=y; this.faction=FACTIONS.ROGUE_AI; this.dead=false;
        this.mecha=new Mecha(x,y,false); this.mecha.fuel=this.mecha.engine.stats.maxFuel*0.6;
        this.width=this.mecha.width; this.height=this.mecha.height;
        this.hp=this.maxHp=this.mecha.chassis.armor;
        this.aiState='patrol'; this.sightRange=320; this.speed=this.mecha.getStats().speed*0.825;
        this.patrolTarget={x:x+ProcGen.randomRange(-400,400), y:y+ProcGen.randomRange(-80,80)};
        this.patrolTimer=5; this.aggro=false; this.walkCycle=0; this._lastShotTimes={};
    }
    get turrets(){ return this.mecha.turretSlots.filter(t=>t!==null); }
    update(dt, targets, projectiles){
        if(this.dead) return;
        this.mecha.x=this.x; this.mecha.y=this.y;
        this.width=this.mecha.chassis?.width||70; this.height=this.mecha.chassis?.height||90;
        this.patrolTimer-=dt;

        let nearest=null, nearestDist=Infinity;
        for(const t of targets){
            if(!t||t.dead||t.faction===this.faction) continue;
            const d=Math.hypot(this.x-t.x,this.y-t.y); if(d<nearestDist){nearestDist=d;nearest=t;}
        }
        
        // Noise detection - Improved safety
        let noiseLevel = 0;
        if (window.game && typeof window.game._getNoiseAt === 'function') {
            noiseLevel = window.game._getNoiseAt(this.x, this.y);
        }
        
        // AGGRO LOGIC: Spot player or hear noise
        // Lowered the noise threshold to 15 so they are more reactive
        if((nearest && nearestDist < this.sightRange) || noiseLevel > 15){ 
            this.aggro = true; 
        } else if(nearestDist > this.sightRange * 1.5){ 
            this.aggro = false; 
        }

        if(this.aggro && nearest){
            // Combat Movement
            const dx=nearest.x-this.x, dy=nearest.y-this.y, dist=Math.hypot(dx,dy);
            if(dist > 270){ // Keep distance
                this.x += (dx/dist) * this.speed * dt; 
                this.y += (dy/dist) * this.speed * dt;
                this.mecha.facing = Math.atan2(dy,dx); 
                this.walkCycle += 8 * dt; 
                this.mecha.walkCycle = this.walkCycle;
            }
            
            // Firing Logic
            const now=Date.now();
            this.turrets.forEach(t=>{
                if(!t) return;
                const pivot=this.mecha.getTurretWorldPivot(this.mecha.turretSlots.indexOf(t));
                t.worldPivotX=pivot.x; t.worldPivotY=pivot.y; 
                t.aimAngle=Math.atan2(nearest.y-pivot.y, nearest.x-pivot.x);
                
                const last = this._lastShotTimes[t.id] || 0;
                // Check fire rate (Enemy mechs fire a bit slower for balance)
                if(now - last > (t.fireRate || 500) * 3){
                    this._lastShotTimes[t.id] = now;
                    const projs = t.fire(pivot.x, pivot.y, t.aimAngle);
                    projs.forEach(p => { 
                        p.fromPlayer = false; 
                        p.faction = this.faction; 
                    }); 
                    projectiles.push(...projs);
                }
            });
        } else {
            // Patrol Logic
            const dx=this.patrolTarget.x-this.x, dy=this.patrolTarget.y-this.y, dist=Math.hypot(dx,dy);
            if(dist < 30 || this.patrolTimer <= 0){ 
                this.patrolTarget = {x: this.x + (Math.random()-0.5)*600, y: this.y + (Math.random()-0.5)*150}; 
                this.patrolTimer = 5 + Math.random()*5; 
            }
            if(dist > 20){ 
                this.x += (dx/dist) * this.speed * 0.4 * dt; 
                this.y += (dy/dist) * this.speed * 0.4 * dt; 
                this.mecha.facing = Math.atan2(dy,dx); 
                this.walkCycle += 5 * dt; 
                this.mecha.walkCycle = this.walkCycle; 
            }
        }
    }
    takeDamage(dmg){ this.hp-=dmg; this.aggro=true; if(this.hp<=0){ this.dead=true; this.mecha.isBroken=true; this.mecha.fuel=ProcGen.randomRange(0,40); } }
    draw(ctx){
        if(this.dead){ this.mecha.draw(ctx); return; }
        this.mecha.draw(ctx); ctx.save(); ctx.translate(this.x,this.y);
        ctx.globalAlpha=0.12; ctx.fillStyle='#ff0000'; ctx.fillRect(-this.width/2,-this.height/2,this.width,this.height); ctx.globalAlpha=1;
        const bw=this.width; ctx.fillStyle='#330000'; ctx.fillRect(-bw/2,-this.height/2-8,bw,4);
        ctx.fillStyle=this.hp/this.maxHp>0.5?'#ff6600':'#ff2200'; ctx.fillRect(-bw/2,-this.height/2-8,bw*(this.hp/this.maxHp),4); ctx.restore();
    }
}

// ── Drone (Unified) ──────────────────────────────────────────────────────────
export class Drone extends BaseMob {
    constructor(x, y){
        super(x, y, FACTIONS.ROGUE_AI);
        this.width=18; this.height=10;
        
        const def = CONFIG.ENTITIES.DRONE;
        this.hp = this.maxHp = ProcGen.randomRange(...def.HP_RANGE);
        this.sightRange = def.SIGHT_RANGE;
        this.attackRange = def.ATTACK_RANGE;
        this.speed = ProcGen.randomRange(...def.SPEED_RANGE);
        this.fireRate = ProcGen.randomRange(...def.FIRE_RATE_RANGE);
        this.fuelDrop = ProcGen.randomRange(...def.FUEL_DROP_AMOUNT);
        
        // NEW: Drone ammo/reload system - with fallback values
        this.clipSize = 12;
        this.currentClip = this.clipSize;
        this.isReloading = false;
        this.reloadTimer = 0;
        
        // NEW: Drone burst logic - with fallback values
        this.burstSize = 3;
        this.burstShotsRemaining = this.burstSize;
        this.burstCooldown = 0;
        
        this.hoverOffset = Math.random() * Math.PI * 2;
        this.lastShotTime = 0;
        
        this.initializeStateMachine();
    }
    
    initializeStateMachine() {
        this.stateMachine.registerState('patrol', new PatrolState());
        this.stateMachine.registerState('chase', new ChaseState());
        this.stateMachine.registerState('attack', new AttackState());
        this.stateMachine.setInitialState('patrol');
    }

    update(dt, targets, projectiles, battleMap){
        super.update(dt, targets, projectiles, battleMap);
        
        // Handle Reloading logic
        if (this.isReloading) {
            this.reloadTimer -= dt;
            if (this.reloadTimer <= 0) {
                this.currentClip = this.clipSize;
                this.isReloading = false;
            }
        }

        // Handle Burst Cooldown
        if (this.burstCooldown > 0) this.burstCooldown -= dt;
        
        this.hoverOffset += dt * 2.2;
        
        // FIX: Continuous Aim Adjustment for Drones
        // If we have a target, always update facing even if not shooting
        if (this.stateMachine.isInState('attack') && this.currentTarget) {
            const target = this.currentTarget;
            const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
            // Smoothly rotate or snap facing for tracking
            this.facing = targetAngle; 
        }
    }

    performAttack(target, game) {
        if (!game || !game.battleMap) return;
        const now = Date.now();
        
        // NEW: Drone ammo/reload system
        if (now - this.lastShotTime > this.fireRate) {
            // 1. Check Ammo
            if (this.currentClip <= 0) {
                this.isReloading = true;
                this.reloadTimer = 3.0; // Drones take longer to "recharge"
                return;
            }

            // 2. Perform Shot
            this.lastShotTime = now;
            this.currentClip--;
            this.burstShotsRemaining--;

            // Re-calculate aim at fire time
            const angle = Math.atan2(target.y - this.y, target.x - this.x) + (Math.random() - 0.5) * 0.12;
            const visual = ProcGen.getProjectileVisual('Light', 15, 'gun');
            game.battleMap.projectiles.push({
                x: this.x, y: this.y,
                vx: Math.cos(angle) * CONFIG.COMBAT.PROJECTILE_SPEED,
                vy: Math.sin(angle) * CONFIG.COMBAT.PROJECTILE_SPEED,
                damage: 15, element: 'Light', subtype: 'gun', visual,
                fromPlayer: false, faction: this.faction, life: 1.2
            });

            // 3. Handle Burst Logic
            if (this.burstShotsRemaining <= 0) {
                this.burstCooldown = 1.5; // Fixed cooldown between bursts
                this.burstShotsRemaining = this.burstSize;
            }
        }
    }
    
    getDrops(){ return[{ name:'Fuel Cell', value:12, weight:1, type:'fuel', amount:this.fuelDrop }]; }
    draw(ctx){
        if(this.dead) return;
        ctx.save();
        ctx.translate(this.x, this.y + Math.sin(this.hoverOffset) * 4);
        ctx.rotate(this.facing);

        // Body
        ctx.fillStyle = '#4a4a4a';
        ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-this.width/2, -this.height/2, this.width, this.height);
        
        // "Eye" / Sensor
        ctx.fillStyle = '#ff3300';
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ff3300';
        ctx.fillRect(this.width/2 - 4, -2, 4, 4);
        ctx.shadowBlur = 0;

        // Propellers (simple animation)
        ctx.fillStyle = 'rgba(200, 200, 200, 0.4)';
        const rotor1 = Math.sin(this.hoverOffset * 5) * 8;
        const rotor2 = Math.cos(this.hoverOffset * 5) * 8;
        ctx.fillRect(-this.width/2 - 5 + rotor1, -this.height/2 - 5, 4, 10);
        ctx.fillRect(this.width/2 + 1 - rotor2, -this.height/2 - 5, 4, 10);

        ctx.restore();

        // Health Bar
        ctx.save();
        ctx.translate(this.x, this.y);
        const barW = this.width + 4;
        ctx.fillStyle = '#330000';
        ctx.fillRect(-barW/2, -this.height/2 - 10, barW, 3);
        ctx.fillStyle = this.hp/this.maxHp > 0.5 ? '#33cc33' : '#cc3300';
        ctx.fillRect(-barW/2, -this.height/2 - 10, barW * (this.hp / this.maxHp), 3);
        ctx.restore();
    }
}

// ── Wildlife (Unified) ───────────────────────────────────────────────────────
export class WildAnimal extends BaseMob {
    constructor(x, y){
        super(x, y, FACTIONS.WILDLIFE);
        this.vx=0; this.vy=0;
        this.groundY=y;
        this.isFleeing=false;
        this.behaviorPreference = MOB_BEHAVIORS.FEARFUL;

        this.stateMachine.registerState('patrol', new PatrolState());
        this.stateMachine.registerState('flee', new FleeState());
        this.stateMachine.setInitialState('patrol');
    }
    
    update(dt, targets, projectiles, battleMap) {
        super.update(dt, targets, projectiles, battleMap);

        // Keep specific physics if needed
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 0.88;
        this.vy += 380 * dt; // gravity for hopping animals
        
        if (this.y >= this.groundY) {
            this.y = this.groundY;
            this.vy = 0;
        }
    }
}

export class Bunny extends WildAnimal {
    constructor(x, y){
        super(x, y);
        const def = CONFIG.ENTITIES.WILDLIFE.BUNNY;
        this.width=12; this.height=14; this.hp=this.maxHp=def.HP;
        this.speed = def.FLEE_SPEED; this.sightRange = def.FLEE_RANGE;
        this.hopTimer=0; this.hopInterval=ProcGen.randomFloat(...def.HOP_INTERVAL);
        this.panicCooldown=0;
    }

    update(dt, targets, projectiles, battleMap){
        super.update(dt, targets, projectiles, battleMap);
        if(this.dead) return;
        
        // Hopping logic remains, but state is handled by BaseMob
        this.hopTimer -= dt;
        if(this.stateMachine.isInState('flee')) this.panicCooldown = CONFIG.ENTITIES.WILDLIFE.BUNNY.PANIC_COOLDOWN;
        if(this.panicCooldown > 0) this.panicCooldown -= dt;

        if(this.hopTimer <= 0) {
            this.hopTimer = this.hopInterval;
            if(this.panicCooldown > 0) {
                const threat = this.currentThreat || targets[0];
                if(threat) {
                    const dir = this.x < threat.x ? -1 : 1;
                    this.vx = dir * 110 + (Math.random() - 0.5) * 40;
                    this.vy = -110;
                }
            } else {
                this.vx = (Math.random() - 0.5) * 70;
                this.vy = -65;
            }
        }
    }
    getDrops(){ return[{name:'Raw Rabbit',value:6,weight:1,type:'consumable',nutrition:25,energy:5,healing:0}]; }
    
    draw(ctx) {
        if (this.dead) return; 
        ctx.save(); 
        ctx.translate(this.x, this.y); 
        const facingLeft = Math.cos(this.facing) < 0; 
        if (facingLeft) ctx.scale(-1, 1);
        
        const panicked = this.isFleeing || this.panicCooldown > 0;
        ctx.fillStyle = '#e0e0e0'; 
        ctx.fillRect(-5, -10, 10, 9); 
        ctx.fillStyle = '#d8d8d8'; 
        ctx.fillRect(-4, -16, 8, 7);
        
        if (panicked) { 
            ctx.fillStyle = '#eaeaea'; 
            ctx.fillRect(-3, -24, 3, 9); 
            ctx.fillRect(1, -24, 3, 9); 
            ctx.fillStyle = '#ffaaaa'; 
            ctx.fillRect(-2, -23, 1, 7); 
            ctx.fillRect(2, -23, 1, 7); 
        } else { 
            ctx.fillStyle = '#eaeaea'; 
            ctx.fillRect(-4, -20, 3, 5); 
            ctx.fillRect(1, -20, 3, 5); 
        }
        
        ctx.fillStyle = '#ffffff'; 
        ctx.beginPath(); 
        ctx.arc(4, -7, 3, 0, Math.PI * 2); 
        ctx.fill(); 
        ctx.fillStyle = '#ff0044'; 
        ctx.fillRect(2, -14, 2, 2); 
        ctx.restore();
    }
}

export class Boar extends WildAnimal {
    constructor(x, y){
        super(x,y);
        const def = CONFIG.ENTITIES.WILDLIFE.BOAR;
        this.width=22; this.height=16; this.hp=this.maxHp=def.HP;
        this.speed = def.FLEE_SPEED; this.sightRange = def.FLEE_RANGE;
        this.chargeTimer=0; this.charging=false;
        this.behaviorPreference = MOB_BEHAVIORS.LAZY; // Can be aggressive
    }
    
    update(dt, targets, projectiles, battleMap) {
        // Call parent update for unified sensing and state machine
        super.update(dt, targets, projectiles, battleMap);
        
        // Boar-specific charging logic
        if (this.isFleeing && this.chargeTimer <= 0 && Math.random() < 0.008) { 
            this.charging = true; 
            this.chargeTimer = 1.5; 
            this.vx = -this.vx * 1.8; 
        }
        
        if (this.chargeTimer > 0) this.chargeTimer -= dt; else this.charging = false;
    }
    
    getDrops() { 
        return [
            { name: 'Boar Meat', value: 12, weight: 2, type: 'consumable', nutrition: 50, energy: 10, healing: 0 },
            { name: 'Boar Tusk', value: 20, weight: 1, type: 'misc' }
        ]; 
    }
    
    draw(ctx) {
        if (this.dead) return; 
        ctx.save(); 
        ctx.translate(this.x, this.y); 
        const fl = Math.cos(this.facing) < 0; 
        if (fl) ctx.scale(-1, 1);
        
        ctx.fillStyle = '#554433'; 
        ctx.fillRect(-11, -8, 22, 14); 
        ctx.fillStyle = '#664433'; 
        ctx.fillRect(6, -9, 10, 10);
        ctx.fillStyle = '#eecc88'; 
        ctx.fillRect(14, -4, 5, 2); 
        ctx.fillRect(14, -6, 3, 2); 
        ctx.fillStyle = '#ff3300'; 
        ctx.fillRect(12, -7, 3, 3);
        ctx.fillStyle = '#443322'; 
        [[-8, 6], [-2, 6], [4, 6], [10, 6]].forEach(([lx, ly]) => ctx.fillRect(lx, ly, 4, 5)); 
        ctx.restore();
    }
}

export class Deer extends WildAnimal {
    constructor(x, y){
        super(x,y);
        const def = CONFIG.ENTITIES.WILDLIFE.DEER;
        this.width=20; this.height=22; this.hp=this.maxHp=def.HP;
        this.speed = def.FLEE_SPEED; this.sightRange = def.FLEE_RANGE;
    }
    
    update(dt, targets, projectiles, battleMap) {
        // Call parent update for unified sensing and state machine
        super.update(dt, targets, projectiles, battleMap);
        
        // Deer-specific behavior (inherits base WildAnimal movement)
    }
    
    getDrops() { 
        return [
            { name: 'Venison', value: 15, weight: 2, type: 'consumable', nutrition: 60, energy: 15, healing: 5 },
            { name: 'Deer Hide', value: 18, weight: 1, type: 'misc' }
        ]; 
    }
    
    draw(ctx) {
        if (this.dead) return; 
        ctx.save(); 
        ctx.translate(this.x, this.y); 
        const fl = Math.cos(this.facing) < 0; 
        if (fl) ctx.scale(-1, 1);
        
        ctx.fillStyle = '#aa7744'; 
        ctx.fillRect(-10, -10, 20, 14); 
        ctx.fillStyle = '#996633'; 
        ctx.fillRect(5, -18, 6, 10); 
        ctx.fillStyle = '#aa7744'; 
        ctx.fillRect(6, -22, 8, 7);
        ctx.strokeStyle = '#885533'; 
        ctx.lineWidth = 1.5; 
        ctx.beginPath(); 
        ctx.moveTo(8, -22); 
        ctx.lineTo(6, -30); 
        ctx.lineTo(3, -26); 
        ctx.stroke(); 
        ctx.beginPath(); 
        ctx.moveTo(10, -22); 
        ctx.lineTo(13, -30); 
        ctx.lineTo(16, -26); 
        ctx.stroke();
        ctx.fillStyle = '#333'; 
        ctx.fillRect(11, -20, 2, 2); 
        ctx.fillStyle = '#885533'; 
        [[-7, 4], [-1, 4], [5, 4], [9, 4]].forEach(([lx, ly]) => ctx.fillRect(lx, ly, 3, 8));
        ctx.fillStyle = '#ffffff'; 
        ctx.beginPath(); 
        ctx.arc(-10, -4, 4, 0, Math.PI * 2); 
        ctx.fill(); 
        ctx.restore();
    }
}

// ── UPDATED MECHA (Part Damage Logic) ────────────────────────────────
// --- MECHA CLASS ---
export class Mecha {
    constructor(x, y, isBroken=false){
        this.x=x; this.y=y; this.isBroken=isBroken;
        this.engine  = ProcGen.generateEngine(1);
        this.chassis = ProcGen.generateChassis(1, isBroken?'Nano':null);
        this.width   = this.chassis.width; this.height  = this.chassis.height;
        this.legs=[];
        const numLegs=Math.min(this.chassis.legSlots,ProcGen.randomRange(isBroken?1:2,this.chassis.legSlots));
        for(let i=0;i<numLegs;i++) this.legs.push(ProcGen.generateLeg(1));
        this.turretSlots=Array(this.chassis.turretSlots).fill(null);
        const numTurrets=Math.min(this.chassis.turretSlots,ProcGen.randomRange(0,isBroken?1:2));
        for(let i=0;i<numTurrets;i++) {
            const turretData = ProcGen.generateTurretData(1);
            this.turretSlots[i] = new Turret(turretData);
        }
        this.armSlots=Array(this.chassis.armSlots).fill(null);
        if(!isBroken&&this.chassis.armSlots>0&&ProcGen.chance(0.4)) this.armSlots[0]=ProcGen.generateArm(1);
        this.fuel=isBroken?0:this.engine.stats.maxFuel*(ProcGen.chance(0.5)?0.3:0.5);
        this.facing=ProcGen.randomFloat(0,Math.PI*2); this.walkCycle=0; this._lastShotTimes={};
    }
    get turrets(){ return this.turretSlots.filter(t=>t!==null); }

    _enforceBoundaries() {
        const minY = 125; // Horizon line/Sky boundary
        if (this.y < minY) this.y = minY;
        // Removed maxY boundary to allow infinite southern travel
    }

    getStats(){
        let baseSpeed = 0;
        if (this.engine) {
            if (typeof this.engine.getModdedStat === 'function') baseSpeed = this.engine.getModdedStat('speedBase') || 0;
            else baseSpeed = this.engine.stats?.speedBase || 0;
        }
        
        const base={speed:baseSpeed,noise:50,ram:0,eff:1};
        if(!this.chassis || this.fuel<=0||this.legs.length===0||this.isBroken) return{...base,speed:0};

        let totalSpeed = base.speed;
        let totalRam = 0;
        let fuelEff = 0;
        let totalNoise = base.noise;

        this.legs.forEach(l => {
            if (typeof l.getModdedStat === 'function') {
                totalSpeed += l.getModdedStat('speed');
                totalNoise += l.getModdedStat('noise');
                totalRam += l.getModdedStat('rammingDmg');
                fuelEff += l.getModdedStat('fuelEfficiency');
            } else {
                totalSpeed += l.stats?.speed || 0;
                totalNoise += l.stats?.noise || 0;
                totalRam += l.stats?.rammingDmg || 0;
                fuelEff += l.stats?.fuelEfficiency || 0;
            }
        });

        if (this.engine && this.engine.mods) {
            this.engine.mods.forEach(m => {
                if (m.effect.speedMult) totalSpeed *= (1 + m.effect.speedMult);
                if (m.effect.effMult) fuelEff += m.effect.effMult;
                if (m.effect.noisePenalty) totalNoise += m.effect.noisePenalty;
            });
        }
        totalSpeed /= Math.max(1, this.legs.length * 0.2);

        return { speed: totalSpeed, noise: totalNoise, ram: totalRam, eff: fuelEff };
    }

    takeDamage(amount) {
        if (this.isBroken) return amount; 

        // 1. Plating takes damage first
        if (this.chassis?.plating) {
            for (let i = 0; i < this.chassis.plating.length; i++) {
                let p = this.chassis.plating[i];
                if (p && p.durability > 0) {
                    p.durability -= amount;
                    if (p.durability <= 0) { this.chassis.plating[i] = null; }
                    if (window.game && window.game.soundSystem) window.game.soundSystem.playHit();
                    return 0; 
                }
            }
        }

        // 2. FORCED LIMB TARGETING: All externals must be destroyed before core takes massive damage
        const externals = [...this.legs, ...this.turretSlots, ...this.armSlots].filter(p => p !== null);
        if (externals.length > 0) {
            const part = ProcGen.randomElement(externals);
            if (part.takeDamage) {
                const destroyed = part.takeDamage(amount);
                if (destroyed) this._removeDestroyedPart(part);
                if (window.game && window.game.soundSystem) window.game.soundSystem.playHit();
                
                // Only 10% of damage bleeds through to the core while limbs exist
                return amount * 0.1; 
            }
        }

        // 3. Core/Chassis takes full damage only if naked
        if (this.chassis) {
            this.chassis.durability -= amount;
            if (this.chassis.durability <= 0) {
                this.isBroken = true;
                if (window.game && window.game.soundSystem) window.game.soundSystem.playExplosion();
                return amount; 
            }
            if (window.game && window.game.soundSystem) window.game.soundSystem.playHit();
            return amount * 0.25; 
        }

        return amount; 
    }

    _removeDestroyedPart(part) {
        this.legs = this.legs.filter(p => p !== part);
        this.turretSlots = this.turretSlots.map(p => p === part ? null : p);
        this.armSlots = this.armSlots.map(p => p === part ? null : p);
        if (window.game) window.game._showHint(`PART DESTROYED: ${part.name}`, 3000);
    }

    getTurretWorldPivot(slotIndex){
        if(!this.chassis) return{x:this.x,y:this.y};
        const mounts=ProcGen.getChassisTurretMounts(this.chassis);
        if(slotIndex>=mounts.length) return{x:this.x,y:this.y};
        const mp=mounts[slotIndex]; const fl=Math.cos(this.facing)<0;
        const ox=this.x-this.chassis.width/2, oy=this.y-this.chassis.height/2;
        let lx=mp.x; if(fl) lx=this.chassis.width-mp.x; return{x:ox+lx,y:oy+mp.y};
    }

    draw(ctx){
        // FIX: Enforce sky boundary before any calculations
        this._enforceBoundaries();

        if(!this.chassis){
            ctx.save(); ctx.translate(this.x,this.y);
            ctx.fillStyle='#3a3a3a'; ctx.beginPath(); ctx.ellipse(0,8,22,10,0,0,Math.PI*2); ctx.fill();
            const scraps=[{x:-12,y:2,w:14,h:8,a:-0.3,col:'#2a4a2a'},{x:4,y:0,w:12,h:7,a:0.4,col:'#2a3a4a'},{x:-6,y:-4,w:10,h:6,a:-0.1,col:'#3a2a2a'},{x:8,y:3,w:8,h:5,a:0.6,col:'#3a3a1a'}];
            scraps.forEach(s=>{ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.a);ctx.fillStyle=s.col;ctx.fillRect(0,0,s.w,s.h);ctx.strokeStyle='#1a2a1a';ctx.lineWidth=0.5;ctx.strokeRect(0,0,s.w,s.h);ctx.fillStyle='#44ff44';ctx.fillRect(2,2,1,1);ctx.fillRect(s.w-3,2,1,1);ctx.restore();});
            ctx.restore(); return;
        }

        ctx.save(); ctx.translate(this.x,this.y);
        const facingLeft=Math.cos(this.facing)<0; if(facingLeft) ctx.scale(-1,1);

        const numLegs=this.legs.length,leftLegs=Math.ceil(numLegs/2),rightLegs=Math.floor(numLegs/2);
        const drawLeg=(leg,isLeft,index,totalOnSide)=>{
            const spacing=this.chassis.height/(totalOnSide+1);
            const hipX=isLeft?-this.chassis.width/2+10:this.chassis.width/2-10;
            const hipY=-this.chassis.height/2+spacing*(index+1);
            const offset=isLeft?index*Math.PI:index*Math.PI+Math.PI/2;
            const stride=this.isBroken?(index%2===0?20:-20):Math.sin(this.walkCycle+offset)*20;
            const shape=leg.visuals.shape;
            if(shape.startsWith('tentacle')) this._drawTentacle(ctx,leg,hipX,hipY,isLeft,stride);
            else this._drawStandardLeg(ctx,leg,hipX,hipY,isLeft,stride,shape);
        };
        for(let i=0;i<leftLegs;i++) drawLeg(this.legs[i],true,i,leftLegs);
        for(let i=0;i<rightLegs;i++) drawLeg(this.legs[i+leftLegs],false,i,rightLegs);
        this.armSlots.forEach((arm,i)=>{if(!arm)return;const side=i%2===0?-1:1;this._drawArm(ctx,arm,side*(this.chassis.width/2+8),-this.chassis.height*0.2+i*20,side);});

        ctx.translate(-this.chassis.width/2,-this.chassis.height/2);
        const poly=this.chassis.visuals.poly;
        ctx.beginPath();ctx.moveTo(poly[0].x,poly[0].y);
        for(let i=1;i<poly.length;i++) ctx.lineTo(poly[i].x,poly[i].y);
        ctx.closePath();
        ctx.fillStyle=ctx.createPattern(this.chassis.visuals.texture,'repeat');ctx.fill();
        ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.stroke();
        this.chassis.plating.forEach((plate,i)=>{if(!plate?.sprite)return;ctx.drawImage(plate.sprite,5+(i%3)*15,5+Math.floor(i/3)*15,20,20);});

        if(this.engine){
            ctx.save();
            const ex=this.chassis.width*0.5-10,ey=this.chassis.height*0.55;
            const pulse=0.6+Math.sin(Date.now()/(this.isBroken?400:180))*0.25;
            ctx.fillStyle='#1a1a1a';ctx.fillRect(ex-10,ey-8,20,16);
            ctx.fillStyle=this.isBroken?`rgba(120,20,0,${pulse})`:`rgba(255,${100+Math.floor(pulse*80)},0,${pulse})`;
            ctx.fillRect(ex-6,ey-4,12,8);
            ctx.restore();
        }
        {
            const mounts=ProcGen.getChassisTurretMounts(this.chassis);
            this.turretSlots.forEach((turret,slotIdx)=>{
                if(!turret?.sprite)return;const mp=mounts[slotIdx];if(!mp)return;
                ctx.save();ctx.translate(mp.x,mp.y);
                let drawAngle=this.isBroken?0.4:turret.aimAngle;
                if(facingLeft){ctx.scale(-1,1);if(!this.isBroken)drawAngle=-turret.aimAngle;}
                ctx.rotate(drawAngle);
                ctx.drawImage(turret.sprite,-turret.sprite.width/2,-turret.sprite.height/2);
                ctx.restore();
            });
        }
        ctx.restore();
    }

    _drawStandardLeg(ctx,leg,hipX,hipY,isLeft,stride,shape){
        let footX=isLeft?hipX-40:hipX+40,footY=hipY+stride;
        let kneeX=hipX+(footX-hipX)/2,kneeY=hipY-25;
        ctx.beginPath();ctx.moveTo(hipX,hipY);ctx.lineTo(kneeX,kneeY);ctx.lineTo(footX,footY);
        ctx.strokeStyle=ctx.createPattern(leg.visuals.texture,'repeat');
        ctx.lineWidth=leg.visuals.thickness;ctx.lineJoin='bevel';ctx.stroke();
        ctx.fillStyle='#2a2a2a';
        ctx.beginPath();ctx.arc(hipX,hipY,leg.visuals.jointSize,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.arc(kneeX,kneeY,leg.visuals.jointSize-1,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.arc(footX,footY,4,0,Math.PI*2);ctx.fill();
    }

    _drawTentacle(ctx,leg,hipX,hipY,isLeft,stride){
        const col=leg.visuals.color,dir=isLeft?-1:1,t=Date.now()/600;
        ctx.strokeStyle=col;ctx.lineWidth=leg.visuals.thickness;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(hipX,hipY);
        for(let i=1;i<=6;i++){const fx=hipX+dir*(i*10+Math.sin(t+i)*6),fy=hipY+i*8+Math.sin(t*1.2+i)*8+stride*0.3;ctx.lineTo(fx,fy);}
        ctx.stroke();
    }

    _drawArm(ctx,arm,armX,armY,side){
        const col=arm.visuals.color;
        ctx.save();ctx.translate(armX,armY);
        ctx.strokeStyle=col;ctx.lineWidth=arm.visuals.thickness;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(side*18,20);ctx.stroke();
        ctx.restore();
    }

    scavengeToInventory(inventory){
        let count=0;
        const pushPart = (p) => { if(p) { inventory.push(this._serializePart(p)); count++; } };
        pushPart(this.engine); this.engine=null;
        this.turretSlots.forEach(pushPart); this.turretSlots=[];
        this.armSlots.forEach(pushPart); this.armSlots=[];
        this.legs.forEach(pushPart); this.legs=[];
        pushPart(this.chassis); this.chassis=null;
        this.isBroken=true;
        return count;
    }
    _serializePart(part){ return{...part,_liveRef:part}; }
}

// Make drawProximityArrow globally available for main.js
window.drawProximityArrow = function(ctx,x,y){
    const bounce=Math.sin(Date.now()/600)*6,ay=y-60+bounce;
    ctx.save();ctx.fillStyle='#ffffff';ctx.shadowBlur=8;ctx.shadowColor='#ffffff88';
    const aw=10,ah=14,sl=8,sw=4;
    ctx.beginPath();
    ctx.moveTo(x-sw,ay);ctx.lineTo(x-sw,ay+sl);ctx.lineTo(x-aw,ay+sl);
    ctx.lineTo(x,ay+sl+ah);ctx.lineTo(x+aw,ay+sl);ctx.lineTo(x+sw,ay+sl);ctx.lineTo(x+sw,ay);
    ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.restore();
};

// Attach classes to global window so dynamically imported files can instantiate them
window.Player = Player;
window.HumanEnemy = HumanEnemy;
window.EnemyMech = EnemyMech;
window.Drone = Drone;
window.WildAnimal = WildAnimal;
window.Bunny = Bunny;
window.Boar = Boar;
window.Deer = Deer;
window.Mecha = Mecha;
