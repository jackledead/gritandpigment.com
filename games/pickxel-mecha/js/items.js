// js/items.js
import { ProcGen } from './procgen.js';
import { ModifierManager } from './modifiers.js';

export class Item {
    constructor(id,name,type,value,weight=0){
        this.id=id; this.name=name; this.type=type; this.value=value; this.weight=weight;
        this.condition=100; // All items start pristine
    }
    // Mathematical core of degradation scaling. 25% condition = 25% effectiveness.
    getConditionMultiplier() { return Math.max(0.1, this.condition / 100); }
}

export class Clothing extends Item {
    constructor(data) {
        super(data.id, data.name, 'clothing', data.value, data.weight);
        this.slot       = data.slot;           // 'head', 'torso', 'legs', 'feet'
        this.cold_insulation = data.cold_insulation !== undefined ? data.cold_insulation : (data.insulation || 0); // Protects from cold
        this.heat_insulation = data.heat_insulation || 0; // Protects from heat
        this.insulation = this.cold_insulation; // Backwards compatibility
        this.armor      = data.armor || 0;      // Reduces incoming damage
        this.speedMod   = data.speedMod || 0;   // % modifier to movement on foot
        this.condition  = data.condition || 100;
        this.hue        = data.hue || 0;        // Visual identity
        this.modifiers  = data.modifiers || []; // Array of applied modifiers
    }
    
    // Stats scale down as clothing gets torn up
    getEffectiveArmor() { 
        let base = this.armor * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'armor', base);
    }
    
    getEffectiveColdInsulation() { 
        let base = this.cold_insulation * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'coldInsulation', base);
    }
    
    getEffectiveHeatInsulation() { 
        let base = this.heat_insulation * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'heatInsulation', base);
    }
    
    getEffectiveInsulation() { return this.getEffectiveColdInsulation(); }
    
    // Modifier management methods
    addModifier(modifier) {
        if (!this.modifiers.find(m => m.id === modifier.id)) {
            this.modifiers.push(modifier);
        }
    }
    
    removeModifier(modifierId) {
        this.modifiers = this.modifiers.filter(m => m.id !== modifierId);
    }
    
    getModifierCount() {
        return this.modifiers.length;
    }
}

export class Weapon extends Item {
    constructor(data){
        super(data.id,data.name,'weapon',data.value,0);
        this.element         = data.element         || 'Physical';
        this.baseDamage      = data.damage          || 10;
        this._fireRate       = data.fireRate        || 300;
        this.fireMode        = data.fireMode        || 'semi';
        this.projectileCount = data.projectileCount || 1;
        this.spread          = data.spread          || 0;
        this.speed           = data.speed           || 700;
        this.ammoType        = data.ammoType        || 'Ammo';
        this.ammoCost        = data.ammoCost        || 1;  
        this.weaponSubtype   = data.weaponSubtype   || 'gun';
        this.category        = data.category        || 'handgun';
        this.edgePenalty     = data.edgePenalty !== undefined ? data.edgePenalty : 1;
        this.sprite          = data.sprite          || null;
        this.condition       = data.condition       || 100;
        this.noise           = data.noise           || 0; // Noise generated when firing
        this.modifiers       = data.modifiers       || []; // Array of applied modifiers
    }

    get damage() { 
        let base = this.baseDamage * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'damage', base);
    }
    
    get fireRate() {
        return ModifierManager.applyEffects(this, 'fireRate', this._fireRate);
    }

    set fireRate(val) {
        this._fireRate = val;
    }

    fire(originX, originY, baseAngle, extraSpread=0){
        const projectiles=[];
        const totalSpread=(this.spread+extraSpread)*Math.PI/180;
        const isGrenade=this.weaponSubtype==='grenade', isRocket=this.weaponSubtype==='rocket';
        const aimUpFactor=Math.max(0,-Math.sin(baseAngle));
        const gravBase=isGrenade?320:isRocket?240:0;
        const effectiveGrav=gravBase*Math.max(0.15,1.0-aimUpFactor*0.85);

        for(let i=0;i<this.projectileCount;i++){
            const angleOffset=this.projectileCount>1?(i/(this.projectileCount-1)-0.5)*totalSpread:0;
            const angle=baseAngle+angleOffset+(Math.random()-0.5)*0.04;
            const visual=ProcGen.getProjectileVisual(this.element,this.damage,this.weaponSubtype);
            projectiles.push({
                x:originX,y:originY,vx:Math.cos(angle)*this.speed,vy:Math.sin(angle)*this.speed,
                gravity:effectiveGrav, explosive:isGrenade||isRocket,selfPropel:isRocket,propelAccel:isRocket?380:0,
                blastRadius:isGrenade?65:isRocket?50:0, life:isGrenade?2.8:isRocket?3.5:1.8,
                damage:this.damage,element:this.element,subtype:this.weaponSubtype,
                visual,trail:[],fromPlayer:true,
            });
        }
        return projectiles;
    }
}

export class Melee extends Item {
    constructor(data){
        super(data.id,data.name,'weapon',data.value,0);
        this.category   = data.category  || 'baton';
        this.baseDamage = data.damage    || 8;
        this.reach      = data.reach     || 30;
        this.swingMs    = data.swingMs   || 250;
        this.swingArc   = data.swingArc  || 110;
        this.sprite     = data.sprite    || null;
        this.hue        = data.hue       || 0;
        this.condition  = data.condition || 100;
        this.partCategory='melee';
        this.noise      = data.noise     || 0; // Noise generated when swinging
        this.modifiers  = data.modifiers || []; // Array of applied modifiers
    }
    
    get damage() { 
        let base = this.baseDamage * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'damage', base);
    }
    
    // Modifier management methods
    addModifier(modifier) {
        if (!this.modifiers.find(m => m.id === modifier.id)) {
            this.modifiers.push(modifier);
        }
    }
    
    removeModifier(modifierId) {
        this.modifiers = this.modifiers.filter(m => m.id !== modifierId);
    }
    
    getModifierCount() {
        return this.modifiers.length;
    }
}

export class Turret extends Item {
    constructor(data){
        super(data.id,data.name,'part',data.value,0);
        this.element         = data.element         || 'Physical';
        this.baseDamage      = data.damage          || 20;
        this.fireRate        = data.fireRate        || 300;
        this.fireMode        = data.fireMode        || 'auto';
        this.projectileCount = data.projectileCount || 1;
        this.spread          = data.spread          || 0;
        this.speed           = data.speed           || 900;
        this.ammoType        = data.ammoType        || 'Ammo';
        this.ammoCost        = data.ammoCost        || 3;  
        this.turretSubtype   = data.turretSubtype   || 'gun';
        this.sprite          = data.sprite          || null;
        this.condition       = data.condition       || 100;
        this.partCategory    = 'turret';
        this.stats           = data.stats            || {};
        this.aimAngle        = data.aimAngle         || 0;
        this.worldPivotX     = data.worldPivotX      || 0;
        this.worldPivotY     = data.worldPivotY      || 0;
        this.modifiers       = data.modifiers       || []; // Array of applied modifiers
    }
    
    get damage() { 
        let base = this.baseDamage * this.getConditionMultiplier();
        return ModifierManager.applyEffects(this, 'damage', base);
    }

    fire(originX, originY, baseAngle){
        const projectiles=[];
        const spreadRad=this.spread*Math.PI/180;
        const isExpl=this.turretSubtype!=='gun', isRocket=this.turretSubtype==='rocket';
        const aimUpFactor=Math.max(0,-Math.sin(baseAngle));
        const gravBase=isExpl?280:0;
        const effectiveGrav=gravBase*Math.max(0.15,1.0-aimUpFactor*0.85);
        for(let i=0;i<this.projectileCount;i++){
            const off=this.projectileCount>1?(i/(this.projectileCount-1)-0.5)*spreadRad:0;
            const angle=baseAngle+off+(Math.random()-0.5)*0.04;
            const visual=ProcGen.getProjectileVisual(this.element,this.damage,this.turretSubtype);
            projectiles.push({
                x:originX,y:originY,vx:Math.cos(angle)*this.speed,vy:Math.sin(angle)*this.speed,
                gravity:effectiveGrav,explosive:isExpl||isRocket,selfPropel:isRocket,propelAccel:isRocket?380:0,
                blastRadius:isExpl?80:isRocket?50:0,life:isExpl?2.8:isRocket?3.5:2.0,
                damage:this.damage,element:this.element,subtype:this.turretSubtype,
                visual,trail:[],fromPlayer:true,
            });
        }
        return projectiles;
    }
}

export class MechaPart extends Item {
    constructor(id,name,value,partCategory,stats){
        super(id,name,'part',value,0);
        this.partCategory=partCategory;
        this.stats=stats;
        this.modifiers=[];
        this.durability = stats.durability || 100;
        this.maxDurability = this.durability;
    }
    
    // Helper to get a modified stat value
    getModdedStat(statName) {
        let base = this.stats[statName] || 0;
        // Condition scaling: 0.1 at 0 durability, 1.0 at full
        const conditionMult = Math.max(0.1, (this.condition || 100) / 100);
        base *= conditionMult;
        return ModifierManager.applyEffects(this, statName, base);
    }

    takeDamage(amount) {
        this.durability = Math.max(0, this.durability - amount);
        this.condition = Math.ceil((this.durability / this.maxDurability) * 100);
        return this.durability <= 0; // Returns true if destroyed
    }
}

export class Consumable extends Item {
    constructor(id,name,value,nutrition,energy,healing){
        super(id,name,'consumable',value,0);
        this.nutritionBase=nutrition;
        this.energyBase=energy;
        this.healingBase=healing;
        this.modifiers=[]; // Array of applied modifiers
    }
    
    // Getters for modified survival stats
    get nutrition() { return ModifierManager.applyEffects(this, 'nutrition', this.nutritionBase); }
    get energy() { return ModifierManager.applyEffects(this, 'energy', this.energyBase); }
    get healing() { return ModifierManager.applyEffects(this, 'healing', this.healingBase); }
    
    use(ps){
        ps.hunger=Math.min(100,ps.hunger+this.nutrition);
        ps.hp=Math.min(ps.maxHp,ps.hp+this.healing);
        ps.sleep=Math.min(100,ps.sleep+this.energy); // Restores fatigue
        
        // Advance game one frame to update HUD in real-time when paused
        if (window.game && window.gamePaused) {
            // Get the current timestamp and simulate a single frame update
            const now = performance.now();
            const dt = 0.016; // ~60fps frame time
            window.game.update(dt);
        }
    }
    
    // Modifier management methods
    addModifier(modifier) {
        if (!this.modifiers.find(m => m.id === modifier.id)) {
            this.modifiers.push(modifier);
        }
    }
    
    removeModifier(modifierId) {
        this.modifiers = this.modifiers.filter(m => m.id !== modifierId);
    }
    
    getModifierCount() {
        return this.modifiers.length;
    }
}

// Export to global scope for dynamically loaded files
window.Item = Item;
window.Clothing = Clothing;
window.Weapon = Weapon;
window.Melee = Melee;
window.Turret = Turret;
window.MechaPart = MechaPart;
window.Consumable = Consumable;
