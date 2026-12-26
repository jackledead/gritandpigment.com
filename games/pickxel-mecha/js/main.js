// js/main.js

import { Turret } from './items.js';

class GameEngine {
    constructor(loadedState = null){
        this.canvas=document.getElementById('gameCanvas');
        this.ctx=this.canvas.getContext('2d');
        this.resizeCanvas();
        window.addEventListener('resize',()=>this.resizeCanvas());

        this.STATES={MAIN_MENU:0, OVERWORLD:1, BATTLEMAP:2, DEAD:3};
        this.currentState=this.STATES.BATTLEMAP;
        
        // Initialize environment systems
        this.environmentSystems = new EnvironmentSystems();
        this.physicsManager = new PhysicsManager(this.canvas);

        // Initialize SoundSystem
        this.soundSystem = new window.SoundSystem();

        // Add click listener to resume AudioContext (browsers block audio until user interaction)
        window.addEventListener('click', () => {
            if (this.soundSystem) this.soundSystem.resume();
        }, { once: true });

        const UIClass = window.UIManager || UIManager;

        if (UIClass) {
            window.uiManager = new UIClass(this);
            // CRITICAL: We must bind the buttons or the keys won't listen
            window.uiManager.bindEvents(); 
            console.log("UI Manager initialized and bound.");
        } else {
            console.error('CRITICAL: UIManager class not found on window!');
        }

        // Initialize game state
        if (loadedState) {
            // Restore from loaded state
            this._initializeFromLoadedState(loadedState);
        } else {
            // Initialize new game
            this._initializeNewGame();
        }
        
        // Debug: Check if BattleMap constructor is working properly
        console.log('BattleMap constructor available:', typeof BattleMap);
        console.log('BattleMap prototype:', BattleMap.prototype);
        
        // Debug: Check battleMap instance after initialization
        console.log('BattleMap instance after initialization:', this.battleMap);
        console.log('BattleMap wildlife array:', this.battleMap?.wildlife);

        this.camera          ={x:0,y:0};
        this.lastTime        =0;
        this._lastShotTime   =0;
        this._triggerHeld    =false;
        this._lastCombatTime =0;
        this._nearMecha      =null;
        this._spawnTimer     = CONFIG.GAME.SPAWN_TIMER_BASE;
        this._travelDist     =0;
        
        // Set up environment systems
        this.environmentSystems.setPlayer(this.player);

        this._refreshGunHUD();

        this.gameLoop=this.gameLoop.bind(this);
    }

    // Initialize a new game
    _initializeNewGame() {
        this.sessionData = {seed: Math.random(), inventory: []};
        this.overworld = new OverworldMap(this.sessionData.seed);
        this.player = new Player(400, 300);
        const biomeType = this.overworld.getBiomeAt(this.overworld.mapX, this.overworld.mapY);
        this.battleMap = new BattleMap(biomeType, this.sessionData.seed, this.environmentSystems.noise);

// CRITICAL: Ensure the noise system from EnvironmentSystems is 
// assigned to the battleMap immediately
        this.battleMap.noiseSystem = this.environmentSystems.noise; 
        this.mecha = this._createProceduralMechWithModifiers(450, 300, false);
        this.abandonedMechas = [
            this._createProceduralMechWithModifiers(700, 400, true),
            this._createProceduralMechWithModifiers(-200, 350, true)
        ];

        // Starting gear - Procedurally generated survival setup
        const startingGear = this._generateStartingGear();
        
        // Equip starting weapons
        this.player.equippedGun = startingGear.gun;
        this.player.equippedMelee = startingGear.melee;

        // Equip starting clothing
        this.player.clothing.head = startingGear.headGear;
        this.player.clothing.torso = startingGear.torsoGear;
        this.player.clothing.legs = startingGear.legGear;
        this.player.clothing.feet = startingGear.footGear;
        
        // Add starting items to inventory
        this.sessionData.inventory = startingGear.inventory;
        // -----------------------------------------
    }

    // Generate procedurally generated starting gear
    _generateStartingGear() {
        const inventory = [];
        
        // Generate starting weapons using ProcGen
        const gunData = ProcGen.generateStartingGun();
        
        // Preserve procedural stats while ensuring minimum survival thresholds
        // Only use hardcoded values as fallbacks, not overrides
        if (gunData.damage === undefined || gunData.damage < 5) {
            gunData.damage = ProcGen.randomRange(5, 12);
        }
        if (gunData.fireRate === undefined || gunData.fireRate < 0.2) {
            gunData.fireRate = ProcGen.randomRange(0.2, 0.6);
        }
        if (gunData.magSize === undefined || gunData.magSize < 10) {
            gunData.magSize = ProcGen.randomRange(10, 25);
        }
        if (gunData.range === undefined || gunData.range < 200) {
            gunData.range = ProcGen.randomRange(200, 400);
        }
        
        // Apply random modifiers to starting gun
        this._applyRandomModifiers(gunData, 'weapon');
        
        const gun = new Weapon(gunData);
        // Ensure modifiers are properly transferred to the weapon instance
        if (gunData.modifiers && gunData.modifiers.length > 0) {
            gun.modifiers = gunData.modifiers;
            // Update weapon name to show modifiers
            gun.name = this._getModifiedItemName(gun);
        }
        inventory.push({...gunData, _liveRef: gun});
        
        const meleeData = ProcGen.generateStartingMelee();
        
        // Preserve procedural stats while ensuring minimum survival thresholds
        if (meleeData.damage === undefined || meleeData.damage < 8) {
            meleeData.damage = ProcGen.randomRange(8, 18);
        }
        if (meleeData.reach === undefined || meleeData.reach < 25) {
            meleeData.reach = ProcGen.randomRange(25, 45);
        }
        if (meleeData.speed === undefined || meleeData.speed < 0.5) {
            meleeData.speed = ProcGen.randomRange(0.5, 1.2);
        }
        
        // Apply random modifiers to starting melee
        this._applyRandomModifiers(meleeData, 'melee');
        
        const melee = new Melee(meleeData);
        // Ensure modifiers are properly transferred to the melee instance
        if (meleeData.modifiers && meleeData.modifiers.length > 0) {
            melee.modifiers = meleeData.modifiers;
            // Update melee name to show modifiers
            melee.name = this._getModifiedItemName(melee);
        }
        inventory.push({...meleeData, _liveRef: melee, partCategory: 'melee'});
        
        // Generate starting clothing with biome-appropriate stats
        const clothingSet = this._generateStartingClothing();
        
        // Add clothing to inventory and return equipped pieces
        inventory.push(...clothingSet.map(clothing => ({...clothing, _liveRef: clothing})));
        
        // Generate starting consumables
        const consumables = this._generateStartingConsumables();
        inventory.push(...consumables);
        
        // Generate starting ammo and fuel
        inventory.push(
            {name: 'Ammo Cache', type: 'ammo', amount: 40, value: 20},
            {name: 'Fuel Canister', type: 'fuel', amount: 35, value: 18}
        );
        
        return {
            gun: gun,
            melee: melee,
            headGear: clothingSet.find(c => c.slot === 'head'),
            torsoGear: clothingSet.find(c => c.slot === 'torso'),
            legGear: clothingSet.find(c => c.slot === 'legs'),
            footGear: clothingSet.find(c => c.slot === 'feet'),
            inventory: inventory
        };
    }
    
    // Apply random modifiers to starting items
    _applyRandomModifiers(itemData, itemType) {
        // Only apply modifiers if the item doesn't already have them
        if (!itemData.modifiers) {
            itemData.modifiers = [];
        }
        
        // Determine number of modifiers based on item type and quality
        const baseModCount = itemType === 'clothing' ? 1 : 1;
        const qualityBonus = itemData.rarity === 'rare' ? 1 : 0;
        const modCount = baseModCount + qualityBonus;
        
        // Apply random modifiers using ModifierFactory
        for (let i = 0; i < modCount; i++) {
            const modifier = window.ModifierFactory.getRandomModifier(itemType);
            if (modifier) {
                itemData.modifiers.push(modifier);
            }
        }
        
        // Ensure at least one modifier for starting items
        if (itemData.modifiers.length === 0) {
            const modifier = window.ModifierFactory.getRandomModifier(itemType);
            if (modifier) {
                itemData.modifiers.push(modifier);
            }
        }
    }
    
    // Generate procedurally generated starting clothing
    _generateStartingClothing() {
        const clothingSet = [];
        
        // Generate each clothing piece with appropriate stats
        const slots = ['head', 'torso', 'legs', 'feet'];
        
        slots.forEach(slot => {
            const clothingData = ProcGen.generateClothing(1);
            
            // Preserve procedural stats while ensuring minimum survival thresholds
            // Only use hardcoded values as fallbacks, not overrides
            clothingData.slot = slot;
            
            // Only override name if not procedurally generated
            if (!clothingData.name || clothingData.name === 'Clothing') {
                switch(slot) {
                    case 'head': clothingData.name = "Scavenger Cap"; break;
                    case 'torso': clothingData.name = "Worn Scavenger Jacket"; break;
                    case 'legs': clothingData.name = "Reinforced Pants"; break;
                    case 'feet': clothingData.name = "Sturdy Boots"; break;
                }
            }
            
            // Ensure minimum survival stats as fallbacks only
            if (clothingData.cold_insulation === undefined || clothingData.cold_insulation < 3) {
                clothingData.cold_insulation = ProcGen.randomRange(3, 8);
            }
            if (clothingData.heat_insulation === undefined) {
                clothingData.heat_insulation = ProcGen.randomRange(0, 3);
            }
            if (clothingData.armor === undefined || clothingData.armor < 1) {
                clothingData.armor = ProcGen.randomRange(1, 4);
            }
            if (clothingData.speedMod === undefined) {
                clothingData.speedMod = ProcGen.randomRange(-0.05, 0);
            }
            
            // Ensure minimum condition and add procedural modifiers
            clothingData.condition = ProcGen.randomRange(70, 95);
            clothingData.hue = ProcGen.randomRange(0, 360);
            
            // Apply random modifiers to starting clothing
            this._applyRandomModifiers(clothingData, 'clothing');
            
            const clothing = new Clothing(clothingData);
            // Ensure modifiers are properly transferred to the clothing instance
            if (clothingData.modifiers && clothingData.modifiers.length > 0) {
                clothing.modifiers = clothingData.modifiers;
                // Update clothing name to show modifiers
                clothing.name = this._getModifiedItemName(clothing);
            }
            clothingSet.push(clothing);
        });
        
        return clothingSet;
    }
    
    // Generate procedurally generated starting consumables
    _generateStartingConsumables() {
        const consumables = [];
        
        // Generate 2-3 starting consumables with good survival stats
        const count = ProcGen.randomRange(2, 3);
        
        for (let i = 0; i < count; i++) {
            const item = ProcGen.randomWorldItem();
            
            // Only include consumables
            if (item.type === 'consumable') {
                // Boost stats slightly for starting items to ensure survivability
                item.nutrition = Math.max(15, item.nutrition || 10);
                item.energy = Math.max(5, item.energy || 0);
                item.healing = Math.max(2, item.healing || 0);
                item.value = Math.max(5, item.value || 5);
                
                consumables.push(item);
            }
        }
        
        // Ensure we have at least one high-quality food item
        if (!consumables.some(c => c.nutrition >= 30)) {
            consumables.push({
                name: 'Field Ration',
                type: 'consumable',
                nutrition: 30,
                energy: 0,
                healing: 5,
                value: 8
            });
        }
        
        return consumables;
    }

    // Create a procedurally generated mech with modifiers
    _createProceduralMechWithModifiers(x, y, isBroken) {
        // Generate a complete procedural mech
        const mech = new Mecha(x, y, isBroken);
        
        // Apply procedural generation to all components
        this._applyProceduralGenerationToMech(mech, isBroken);
        
        // Check for collisions with existing objects and move them away
        this._resolveMechCollisions(mech);
        
        return mech;
    }
    
    // Apply procedural generation to all mech components
    _applyProceduralGenerationToMech(mech, isBroken) {
    // Generate chassis with procedural stats and modifiers
    const chassisLevel = isBroken ? 1 : ProcGen.randomRange(1, 3);
    const chassisClass = isBroken ? 'Nano' : ProcGen.randomElement(window.REGISTRY.CHASSIS_CLASSES).cls;
    mech.chassis = ProcGen.generateChassis(chassisLevel, chassisClass);
    
    // Generate engine with procedural stats and modifiers
    const engineLevel = isBroken ? 1 : ProcGen.randomRange(1, 3);
    mech.engine = ProcGen.generateEngine(engineLevel);
    
    // Generate legs with procedural stats and modifiers
    const legLevel = isBroken ? 1 : ProcGen.randomRange(1, 3);
    const numLegs = Math.min(mech.chassis.legSlots, ProcGen.randomRange(isBroken ? 1 : 2, mech.chassis.legSlots));
    mech.legs = [];
    for (let i = 0; i < numLegs; i++) {
        mech.legs.push(ProcGen.generateLeg(legLevel));
    }
    
    // Generate turrets with procedural stats and modifiers
    const turretLevel = isBroken ? 1 : ProcGen.randomRange(1, 3);
    const numTurrets = Math.min(mech.chassis.turretSlots, ProcGen.randomRange(0, isBroken ? 1 : 3));
    mech.turretSlots = Array(mech.chassis.turretSlots).fill(null);
    for (let i = 0; i < numTurrets; i++) {
        // ❗❗❗ THE FIX IS HERE ❗❗❗
        // We now create a NEW TURRET INSTANCE instead of assigning a plain object.
        const turretData = ProcGen.generateTurretData(turretLevel);
        mech.turretSlots[i] = new Turret(turretData); 
    }
    
    // Generate arms with procedural stats and modifiers
    const armLevel = isBroken ? 1 : ProcGen.randomRange(1, 3);
    if (!isBroken && mech.chassis.armSlots > 0 && ProcGen.chance(0.4)) {
        mech.armSlots = Array(mech.chassis.armSlots).fill(null);
        mech.armSlots[0] = ProcGen.generateArm(armLevel);
    } else {
        mech.armSlots = Array(mech.chassis.armSlots).fill(null);
    }
    
    // Set fuel based on engine capacity
    if (!isBroken) {
        mech.fuel = mech.engine.stats.maxFuel * ProcGen.randomRange(0.3, 0.8);
    } else {
        mech.fuel = 0;
    }
    
    // Apply random modifiers to all components
    this._applyModifiersToMechComponents(mech);
}
    
    // Apply modifiers to all mech components
    _applyModifiersToMechComponents(mech) {
        // Apply modifiers to chassis
        if (mech.chassis) {
            ProcGen.applyRandomModifier(mech.chassis, 'mech_part', 1);
        }
        
        // Apply modifiers to engine
        if (mech.engine) {
            ProcGen.applyRandomModifier(mech.engine, 'mech_part', 1);
        }
        
        // Apply modifiers to legs
        mech.legs.forEach(leg => {
            if (leg) {
                ProcGen.applyRandomModifier(leg, 'mech_part', 1);
            }
        });
        
        // Apply modifiers to turrets
        mech.turretSlots.forEach(turret => {
            if (turret) {
                ProcGen.applyRandomModifier(turret, 'mech_part', 1);
            }
        });
        
        // Apply modifiers to arms
        mech.armSlots.forEach(arm => {
            if (arm) {
                ProcGen.applyRandomModifier(arm, 'mech_part', 1);
            }
        });
    }
    
    // Enhanced mech spawn collision resolution system
    _createMechWithCollisionAvoidance(x, y, isBroken) {
        const mech = new Mecha(x, y, isBroken);
        
        // Check for collisions with existing objects and move them away
        this._resolveMechCollisions(mech);
        
        return mech;
    }
    
    // Resolve collisions by moving objects away from mechs
    _resolveMechCollisions(mech) {
        const mechBounds = this.getBounds(mech, true);
        
        // Check against buildings and move them away
        for (const building of this.battleMap.buildings) {
            const bBounds = this.getBounds(building, false);
            if (this.checkCollision(mechBounds, bBounds)) {
                // Move building away from mech on X axis
                const overlapX = Math.min(mechBounds.r - bBounds.l, bBounds.r - mechBounds.l);
                
                // Move building far away on X axis (as requested)
                if (overlapX > 0) {
                    // Determine direction to move building
                    const mechCenterX = mech.x;
                    const buildingCenterX = building.x + building.width / 2;
                    
                    if (buildingCenterX < mechCenterX) {
                        // Move building to the left (negative X)
                        building.x = mechBounds.l - building.width - 200; // Move 200px away
                    } else {
                        // Move building to the right (positive X)
                        building.x = mechBounds.r + 200; // Move 200px away
                    }
                    
                    // Keep building within reasonable map bounds
                    const mapWidth = 4000;
                    building.x = Math.max(-2000, Math.min(2000 - building.width, building.x));
                }
            }
        }
        
        // Check against destructibles and move them away
        for (const destructible of this.battleMap.destructibles) {
            const dBounds = this.getBounds(destructible, false);
            if (this.checkCollision(mechBounds, dBounds)) {
                // Move destructible away from mech on X axis
                const overlapX = Math.min(mechBounds.r - dBounds.l, dBounds.r - mechBounds.l);
                
                // Move destructible far away on X axis (as requested)
                if (overlapX > 0) {
                    // Determine direction to move destructible
                    const mechCenterX = mech.x;
                    const destructibleCenterX = destructible.x + destructible.width / 2;
                    
                    if (destructibleCenterX < mechCenterX) {
                        // Move destructible to the left (negative X)
                        destructible.x = mechBounds.l - destructible.width - 150; // Move 150px away
                    } else {
                        // Move destructible to the right (positive X)
                        destructible.x = mechBounds.r + 150; // Move 150px away
                    }
                    
                    // Keep destructible within reasonable map bounds
                    const mapWidth = 4000;
                    destructible.x = Math.max(-2000, Math.min(2000 - destructible.width, destructible.x));
                }
            }
        }
    }
    _destroyDestructible(entity) {
        if (!this.battleMap) return;

        // Spawn visual gibs based on type
        if (entity.type === 'bush') {
            this.battleMap.spawnGibs(entity.x + entity.width/2, entity.y + entity.height/2, 'wildlife', 5);
        } else if (entity.type === 'electronics') {
            this.battleMap.spawnGibs(entity.x + entity.width/2, entity.y + entity.height/2, 'robot', 7);
        } else {
            this.battleMap.spawnGibs(entity.x + entity.width/2, entity.y + entity.height/2, 'default', 5);
        }

        // Handle specific loot drops
        if (entity.type === 'bush') {
            if (Math.random() < 0.6) this.battleMap.pickups.push({ x: entity.x + 10, y: entity.y + 10, name: 'Fibrous Leaves', type: 'misc', value: 2, weight: 0.1 });
            if (Math.random() < 0.4) this.battleMap.pickups.push({ x: entity.x + 20, y: entity.y + 20, name: 'Wild Berries', type: 'consumable', nutrition: 12, energy: 2, healing: 1, value: 4, weight: 0.2 });
            if (Math.random() < 0.1) this.battleMap.pickups.push({ x: entity.x + 15, y: entity.y + 5, name: 'Bird Egg', type: 'consumable', nutrition: 18, energy: 0, healing: 2, value: 6, weight: 0.2 });
        } else if (entity.type === 'electronics') {
            if (Math.random() < 0.7) this.battleMap.pickups.push({ x: entity.x + 20, y: entity.y + 20, name: 'Scrap Electronics', type: 'misc', value: 15, weight: 1 });
            if (Math.random() < 0.4) this.battleMap.pickups.push({ x: entity.x + 10, y: entity.y + 10, name: 'Copper Wire Spool', type: 'misc', value: 12, weight: 1 });
        } else {
            // Standard Crate
            if (entity.hasBunny) {
                this._spawnBunnyFromCrate(entity);
            } else {
                const lootName = Math.random() < 0.2 ? 'Irradiated Banana' : 'Scrap Metal';
                const type = lootName === 'Irradiated Banana' ? 'consumable' : 'misc';
                const extra = type === 'consumable' ? { nutrition: 10, energy: 5, healing: 2 } : {};
                this.battleMap.pickups.push({ x: entity.x + 20, y: entity.y + 20, name: lootName, type: type, value: 5, weight: 1, ...extra });
            }
        }

        // Remove from world array
        const idx = this.battleMap.destructibles.indexOf(entity);
        if (idx > -1) this.battleMap.destructibles.splice(idx, 1);
    }
    // Initialize from loaded state
    _initializeFromLoadedState(loadedState) {
        // Restore session data
        this.sessionData = {
            seed: loadedState.meta.seed,
            inventory: loadedState.inventory
        };

        // Restore overworld
        this.overworld = new OverworldMap(loadedState.meta.seed);
        this.overworld.mapX = loadedState.geography.mapX;
        this.overworld.mapY = loadedState.geography.mapY;
        this.overworld.playerMechNode = loadedState.geography.playerMechNode;

        // Restore battle map
        this.battleMap = new BattleMap('wasteland', loadedState.meta.seed);

        // Restore player
        this.player = new Player(400, 300);
        this.player.hp = loadedState.player.vitals.hp;
        this.player.hunger = loadedState.player.vitals.hunger;
        this.player.sleep = loadedState.player.vitals.sleep;
        this.player.internalTemp = loadedState.player.vitals.internalTemp;
        this.player.credits = loadedState.player.vitals.credits;
        this.player.ammo = loadedState.player.vitals.ammo;
        this.player.equippedGun = loadedState.player.equipment.gun;
        this.player.equippedMelee = loadedState.player.equipment.melee;
        this.player.clothing = loadedState.player.equipment.clothing;

        // Restore mecha
        this.mecha = new Mecha(450, 300, false);
        this.mecha.fuel = loadedState.mecha.fuel;
        this.mecha.isBroken = loadedState.mecha.isBroken;
        this.mecha.chassis = loadedState.mecha.chassis;
        this.mecha.engine = loadedState.mecha.engine;
        this.mecha.legs = loadedState.mecha.legs.filter(leg => leg !== null);
        this.mecha.turretSlots = loadedState.mecha.turretSlots;

        // Restore abandoned mechas
        this.abandonedMechas = [new Mecha(700, 400, true), new Mecha(-200, 350, true)];

        // Restore game state
        this.currentState = loadedState.geography.currentState;

        // Restore time system
        this.environmentSystems.clock.time.day = loadedState.chronology.day;
        this.environmentSystems.clock.time.hour = loadedState.chronology.hour;
        this.environmentSystems.clock.time.minute = loadedState.chronology.minute;
        this.environmentSystems.clock.season = loadedState.chronology.season;
    }

    _refreshGunHUD(){ const id=document.getElementById('equipped-weapon-icon'); if(id&&this.player.equippedGun?.sprite){id.innerHTML='';id.appendChild(this.player.equippedGun.sprite);} const md=document.getElementById('equipped-melee-icon'); if(md&&this.player.equippedMelee?.sprite){md.innerHTML='';md.appendChild(this.player.equippedMelee.sprite);} this._updateHUDVitals(); }
    _updateHUDVitals(){ 
        const hp=document.getElementById('hud-hp'); if(hp) hp.innerText=`HP:${Math.max(0,Math.ceil(this.player.hp))}`; 
        document.getElementById('hud-ammo').innerText=`${this.player.ammo}`;
    }

    _getTemperatureDescriptor(celsius) {
        if (celsius < 32) return 'Freezing';
        if (celsius < 36) return 'Cold';
        if (celsius <= 38) return 'Fine';
        if (celsius <= 41) return 'Warm';
        return 'Burning';
    }
    resizeCanvas(){ const rect=this.canvas.parentElement.getBoundingClientRect(); this.canvas.width=rect.width; this.canvas.height=rect.height-80; }
    start(){requestAnimationFrame(this.gameLoop);}

    gameLoop(timestamp){
        let dt=(timestamp-this.lastTime)/1000; if(dt>0.1)dt=0.1; this.lastTime=timestamp;
        if(!window.gamePaused && this.currentState !== this.STATES.DEAD) this.update(dt);
        this.draw(); window.rightMouseJustPressed=false; requestAnimationFrame(this.gameLoop);
    }

    checkCollision(r1,r2){return r1.l<r2.r&&r1.r>r2.l&&r1.t<r2.b&&r1.b>r2.t;}
    getBounds(obj,centered){ if(centered)return{l:obj.x-obj.width/2,r:obj.x+obj.width/2,t:obj.y-obj.height/2,b:obj.y+obj.height/2}; return{l:obj.x,r:obj.x+obj.width,t:obj.y,b:obj.y+obj.height}; }
    isModalOpen(){const c=document.getElementById('modal-container');return c&&!c.classList.contains('hidden');}
    inCombat(){return Date.now()-this._lastCombatTime<CONFIG.GAME.COMBAT_TIMEOUT;} markCombat(){this._lastCombatTime=Date.now();}
    _getAllMobs() {
    // Added safety checks (?? []) to prevent "not iterable" errors
    return [
        ...(this.battleMap.wildlife || []),
        ...(this.battleMap.enemies || []),
        ...(this.battleMap.enemyMechs || []),
        ...(this.battleMap.drones || [])
    ];
}
    _getPlayerTargets(){ const targets=[]; if(!this.player.isMounted) targets.push(this.player); else targets.push({x:this.mecha.x,y:this.mecha.y,width:this.mecha.width,height:this.mecha.height,hp:200,maxHp:200,faction:window.FACTIONS.PLAYER,dead:false}); return targets; }

    // Phase 1: Modularize Update Method - New specialized methods

    _updateSystems(dt) {
        // Handle time, thermodynamics, and weather systems using new environment systems
        let dx = 0, dy = 0;
        if (window.keys?.['w']) dy -= 1;
        if (window.keys?.['s']) dy += 1;
        if (window.keys?.['a']) dx -= 1;
        if (window.keys?.['d']) dx += 1;
        if (dx !== 0 && dy !== 0) {
            const l = Math.sqrt(dx * dx + dy * dy);
            dx /= l;
            dy /= l;
        }

        let isMoving = (dx !== 0 || dy !== 0);
        let timeScale = 1; // Default: 1 real second = 1 game minute
        if (this.currentState === this.STATES.OVERWORLD && isMoving) {
            timeScale = 60; // 60x speed while moving on overworld
        }
        
        // Use environment systems for time and thermodynamics
        this.environmentSystems.update(dt, this.battleMap.biomeType, this.player);
        
        // Update weather through battle map
        this.battleMap.updateWeather(dt);

        // Check for game over
        if (this.player.hp <= 0 && this.currentState !== this.STATES.DEAD) { 
            this.currentState = this.STATES.DEAD; 
            if (window.uiManager && window.uiManager.showDeathScreen) {
                window.uiManager.showDeathScreen(); 
            }
            return; 
        }
        
        // Debug thermal dynamics integration - Test "Well Fed" bonus
        if (this.currentState === this.STATES.BATTLEMAP && window.DEBUG_THERMAL) {
            const stats = this.player._debugThermalStats();
            // Log every 2 seconds to avoid spam
            if (Date.now() - this._lastThermalLog > 2000) {
                // Disabled console log to prevent spam
                // console.log(`Thermal Debug - Hunger: ${stats.hunger}, Clothing Insulation: ${stats.clothingInsulation}, Armor: ${stats.armor}, Speed: ${stats.speed}`);
                this._lastThermalLog = Date.now();
            }
        }
    }

    _processInput(dt) {
        // Handle shooting and melee input
        const ae = this.player.isMounted ? this.mecha : this.player;
        
        if (window.isMouseDown && !this.isModalOpen()) {
            this._handleShooting(ae);
        }
        if (!window.isMouseDown) {
            this._triggerHeld = false;
        }
        
        if (window.rightMouseJustPressed && !this.isModalOpen()) {
            this._handleMelee();
        }
        
        this.player.updateSwing(dt);
        this._checkMeleeHits();
    }

    _handleOverworldMovement(dt) {
        let dx = 0, dy = 0;
        if (window.keys?.['w']) dy -= 1;
        if (window.keys?.['s']) dy += 1;
        if (window.keys?.['a']) dx -= 1;
        if (window.keys?.['d']) dx += 1;
        if (dx !== 0 && dy !== 0) {
            const l = Math.sqrt(dx * dx + dy * dy);
            dx /= l; dy /= l;
        }

        // PREVENT MOVEMENT IF MECH IS BROKEN
        if (this.player.isMounted && (dx !== 0 || dy !== 0)) {
            const stats = this.mecha.getStats();
            if (stats.speed <= 0 || this.mecha.legs.length === 0) {
                this._showHint("WARNING: Mecha cannot move. (Missing legs or fuel/core dead).", 3000);
                return;
            }
        }

        const baseSpeed = this.player.isMounted ? CONFIG.MECHA.BASE_SPEED : CONFIG.PLAYER.BASE_SPEED;
        const currentBiome = this.overworld.getBiomeAt(this.overworld.mapX, this.overworld.mapY);
        const biomeModifier = window.REGISTRY.BIOME_SPEED_MODS[currentBiome] || 1.0;
        
        let speedModifier = biomeModifier;
        if (currentBiome === 'lava_fields' && !this.player.isMounted) speedModifier *= CONFIG.BIOMES.LAVA_WALK_PENALTY || 0.8;
        else if (currentBiome === 'nuclear_winter') speedModifier *= CONFIG.BIOMES.SNOW_PENALTY || 0.9;
        else if (currentBiome === 'mountain') speedModifier *= CONFIG.BIOMES.MOUNTAIN_PENALTY || 0.9;
        
        const finalSpeed = baseSpeed * speedModifier;
        const moveDist = finalSpeed * dt;
        const newX = this.overworld.mapX + dx * moveDist;
        const newY = this.overworld.mapY + dy * moveDist;
        
        // EXACT DISTANCE-TO-TIME CORRELATION: 1 minute of game time per 100 pixels traveled
        if (dx !== 0 || dy !== 0) {
            this._travelDist += moveDist;
            // 1 minute per 100 pixels = 0.01 minutes per pixel = 0.6 seconds per pixel
            const timeScale = moveDist / 100; 
            this.environmentSystems.clock.advanceTime(timeScale * 60); 
        }
        
        // Check for terrain restrictions - all biomes are now passable by mechs
        const newBiome = this.overworld.getBiomeAt(newX, newY);
        
        // Apply biome-specific effects but allow movement
        if (this.player.isMounted && newBiome === 'lava_fields') {
            // Show warning but allow movement
            const el = document.getElementById('combat-warning');
            el.style.display = 'block';
            el.textContent = "Lava fields: Extreme heat detected";
            setTimeout(() => el.style.display = 'none', 1000);
        }
        
        // Always allow movement to new position
        this.overworld.mapX = newX;
        this.overworld.mapY = newY;
        
        if (window.keys?.['e_just']) {
            window.keys['e_just'] = false; // Consume the event
            let foundShop = false;
            for (let n of this.overworld.nodes) {
                if (n.type === 'shop' && Math.hypot(this.overworld.mapX - n.x, this.overworld.mapY - n.y) < 30) {
                    window.uiManager.openTrader(n);
                    foundShop = true;
                    break;
                }
            }
            
            // Enter battlemap if not on a shop
            if (!foundShop) {
                this._enterBattleMap();
            }
        }
    }
    
    // Seamless landing mechanics
    _enterBattleMap() {
        // Determine biome based on overworld position
        const biomeType = this.overworld.getBiomeAt(this.overworld.mapX, this.overworld.mapY);
        
        // Create new battlemap with the determined biome
        this.battleMap = new BattleMap(biomeType, this.sessionData.seed);
        
        // Position player in the center of the new map
        const centerX = 0; // Center of battlemap
        const centerY = 400; // Ground level
        
        if (this.player.isMounted) {
            this.mecha.x = centerX;
            this.mecha.y = centerY;
            this.player.x = centerX;
            this.player.y = centerY;
        } else {
            this.player.x = centerX;
            this.player.y = centerY;
        }
        
        // Reset camera to center on player
        this.camera.x = centerX - this.canvas.width / 2;
        this.camera.y = centerY - this.canvas.height / 2;
        
        // Show biome transition message
        this._showHint(`Entering ${biomeType.replace('_', ' ')} zone`, 3000);
        
        // Update state
        this.currentState = this.STATES.BATTLEMAP;
        
        // Update HUD to show new biome
        const biomeEl = document.getElementById('hud-biome');
        if (biomeEl) {
            biomeEl.innerText = `Biome: ${biomeType.replace('_', ' ')}`;
        }
    }
    
    // Return to overworld from battlemap
    _returnToOverworld() {
        // Position player back on overworld map
        // Keep the same overworld coordinates
        this.currentState = this.STATES.OVERWORLD;
        
        // Show return message
        this._showHint("Returned to overworld", 2000);
        
        // Update HUD
        const biomeEl = document.getElementById('hud-biome');
        if (biomeEl) {
            biomeEl.innerText = "Biome: Overworld";
        }
    }

    _handleBattlemapMovement(dt) {
        let dx = 0, dy = 0;
        if (window.keys?.['w']) dy -= 1;
        if (window.keys?.['s']) dy += 1;
        if (window.keys?.['a']) dx -= 1;
        if (window.keys?.['d']) dx += 1;
        if (dx !== 0 && dy !== 0) {
            const l = Math.sqrt(dx * dx + dy * dy);
            dx /= l; dy /= l;
        }

        const ae = this.player.isMounted ? this.mecha : this.player;
        const biomeSpeed = this._getBiomeMovementSpeed();
        const baseSpeed = this.player.isMounted ? this.mecha.getStats().speed : this.player.getSpeed();
        const speed = baseSpeed * biomeSpeed;
        const weightPenalty = this._getWeightPenalty();
        const finalSpeed = speed * weightPenalty;
        
        if (this.player.isMounted && this.mecha.fuel > 0 && (dx !== 0 || dy !== 0)) {
            const cr = 5 / Math.max(1, this.mecha.getStats().eff);
            this.mecha.fuel = Math.max(0, this.mecha.fuel - cr * dt);
        }
        
        const prevX = ae.x, prevY = ae.y;
        if (finalSpeed > 0) {
            // --- X Movement & Collision ---
            const mX = dx * finalSpeed * dt;
            ae.x += mX;
            let ab = this.getBounds(ae, this.player.isMounted);
            
            for (const c of this.battleMap.destructibles) {
                if (this.checkCollision(ab, this.getBounds(c, false))) {
                    // FIX: Trigger ramming damage on impact
                    if (this.player.isMounted) this._applyRamImpact(c, dt);
                    ae.x -= mX;
                    break;
                }
            }
            for (const b of this.battleMap.buildings) {
                if (this.checkCollision(ab, this.getBounds(b, false))) {
                    ae.x -= mX;
                    break;
                }
            }
            
            // --- Y Movement & Collision ---
            const mY = dy * finalSpeed * dt;
            ae.y += mY;
            let ab2 = this.getBounds(ae, this.player.isMounted);
            
            for (const c of this.battleMap.destructibles) {
                if (this.checkCollision(ab2, this.getBounds(c, false))) {
                    // FIX: Trigger ramming damage on impact
                    if (this.player.isMounted) this._applyRamImpact(c, dt);
                    ae.y -= mY;
                    break;
                }
            }
            for (const b of this.battleMap.buildings) {
                if (this.checkCollision(ab2, this.getBounds(b, false))) {
                    ae.y -= mY;
                    break;
                }
            }
        }
        
        this._travelDist += Math.hypot(ae.x - prevX, ae.y - prevY);
        if (dx !== 0 || dy !== 0) ae.facing = Math.atan2(dy, dx);
        if (this.player.isMounted && (dx !== 0 || dy !== 0)) this.mecha.walkCycle += 10 * dt;
        if (this.player.isMounted) { this.player.x = this.mecha.x; this.player.y = this.mecha.y; }
        
        const targetX = ae.x - this.canvas.width / 2;
        this.camera.x += (targetX - this.camera.x) * 0.1;
        const targetY = ae.y - this.canvas.height / 2;
        this.camera.y += (targetY - this.camera.y) * 0.1;

        if (this.player.isMounted) {
            const wx = window.mouseX + this.camera.x;
            // ❌ OLD: const wy = window.mouseY;
            const wy = window.mouseY + this.camera.y; // ✅ NEW
            this.mecha.turretSlots.forEach((t, idx) => {
                if (!t) return;
                const piv = this.mecha.getTurretWorldPivot(idx);
                t.worldPivotX = piv.x; t.worldPivotY = piv.y;
                t.aimAngle = Math.atan2(wy - piv.y, wx - piv.x);
            });
        }
        this._updateMechAbandonment(dt);
    }

    // NEW: Centralized Ramming Impact Logic
    _applyRamImpact(crate, dt) {
        const stats = this.mecha.getStats();
        // Calculate damage based on mech's current calculated speed
        const speedMult = Math.max(1, stats.speed / 100);
        const ramPower = (stats.ram || 50) * speedMult;
        
        // Apply damage to crate
        crate.hp -= ramPower * 5; // Multiplied for instant "crunch" feel
        
        // Visual/Audio Feedback
        this._addNoiseSource(this.mecha.x, this.mecha.y, 40, 100);
        
        // Recoil damage to mech (plating takes a hit for ramming)
        this.mecha.takeDamage(1); 

        // Handle Crate Destruction
        if (crate.hp <= 0) {
            this._destroyDestructible(crate);
        }
    }

    // Refactored handleRamming (Now handles non-blocking collisions like wildlife/enemies)
    _handleRamming(dt) {
        if (!this.player.isMounted || this.mecha.fuel <= 0) return;
        
        const stats = this.mecha.getStats();
        if (stats.speed < 50) return; // Only ram if moving with some intent

        const ramBounds = this.getBounds(this.mecha, true);
        const nearbyEntities = this.physicsManager.checkProximity(this.mecha, 80);
        
        for (const entity of nearbyEntities) {
            if (entity === this.mecha || entity.dead) continue;
            
            // This now primarily handles "soft" targets like wildlife that don't block movement
            if (entity instanceof WildAnimal || entity instanceof HumanEnemy) {
                if (this.checkCollision(ramBounds, this.getBounds(entity, true))) {
                    entity.takeDamage(stats.ram || 20);
                    if (entity.dead) {
                        if (entity instanceof WildAnimal) this._spawnAnimalGibs(entity);
                        else this._onEnemyKilled(entity);
                    }
                    this._addNoiseSource(this.mecha.x, this.mecha.y, 30, 60);
                }
            }
        }
    }
    
    // Handle mech abandonment and recovery
    _updateMechAbandonment(dt) {
        // Update abandonment timer if player is on foot
        if (!this.player.isMounted && this.overworld.playerMechNode) {
            this.overworld.updateMechAbandonment(dt, this.player.x, this.player.y);
        }
        
        // CRITICAL FIX: Only trigger fuel-based abandonment if on the OVERWORLD.
        // In the Battlemap, a mech with 0 fuel should just stay in the map but stay stationary.
        if (this.currentState === this.STATES.OVERWORLD && this.player.isMounted && this.mecha.fuel <= 0) {
            this._abandonMech();
        }
        
        // Handle mech recovery
        if (!this.player.isMounted && window.keys?.['e_just']) {
            this._tryRecoverMech();
        }
    }
    
    // Abandon mech when fuel runs out or player dismounts
    _abandonMech() {
        if (!this.player.isMounted) return;
        
        // Create abandoned mech node on overworld map
        this.overworld.abandonMech(this.overworld.mapX, this.overworld.mapY);
        
        // Store mech data for recovery
        const mechData = {
            chassis: this.mecha.chassis,
            engine: this.mecha.engine,
            legs: this.mecha.legs,
            turrets: this.mecha.turrets.map(t => ({ ...t })),
            fuel: this.mecha.fuel
        };
        
        // Mark current mech as abandoned
        this.mecha.isAbandoned = true;
        
        // Dismount player
        this.player.isMounted = false;
        this.player.x = this.mecha.x;
        this.player.y = this.mecha.y;
        
        this._showHint("MECH ABANDONED: Fuel depleted", 4000);
        
        // FIX: Only return to overworld if we were already on the overworld.
        // This prevents being kicked out of Battlemaps.
        if (this.currentState === this.STATES.OVERWORLD) {
            this._returnToOverworld();
        }
    }
    
    // Try to recover abandoned mech
    _tryRecoverMech() {
        if (!this.overworld.playerMechNode) return;
        
        const dist = Math.hypot(this.player.x - this.overworld.playerMechNode.x, this.player.y - this.overworld.playerMechNode.y);
        
        if (dist < 50) {
            // Recover mech
            const recovered = this.overworld.recoverMech();
            
            if (recovered) {
                // Create new mech with stored data
                this.mecha = new Mecha(this.player.x, this.player.y, false);
                // Restore mech components (simplified for now)
                this.player.isMounted = true;
                this.player.x = this.mecha.x;
                this.player.y = this.mecha.y;
                
                this._showHint("MECH RECOVERED", 3000);
            }
        }
    }
    
    // Calculate biome-based movement speed multiplier
    _getBiomeMovementSpeed() {
        const biomeType = this.battleMap.biomeType;
        
        // Get speed multiplier from registry
        const speedMultiplier = window.REGISTRY.BIOME_SPEED_MODS[biomeType] || 1.0;
        
        // Apply biome-specific effects
        let multiplier = speedMultiplier;
        
        // Additional biome effects
        if (biomeType === 'lava_fields') {
            // Lava fields have additional heat penalty
            multiplier *= CONFIG.BIOMES.LAVA_WALK_PENALTY;
        } else if (biomeType === 'nuclear_winter') {
            // Snow slows movement
            multiplier *= CONFIG.BIOMES.SNOW_PENALTY;
        }
        
        return multiplier;
    }
    
    // Calculate weight penalty based on inventory
    _getWeightPenalty() {
        const items = this.sessionData.inventory;
        const maxItems = CONFIG.PLAYER.MAX_ITEMS_BEFORE_PENALTY;
        const excessItems = Math.max(0, items.length - maxItems);
        const penalty = Math.min(CONFIG.PLAYER.MAX_WEIGHT_PENALTY, excessItems * CONFIG.PLAYER.WEIGHT_PENALTY_PER_ITEM);
        return 1.0 - penalty;
    }
    
    // Get item name with modifiers displayed
    _getModifiedItemName(item) {
        if (!item.modifiers || item.modifiers.length === 0) {
            return item.name;
        }
        
        // Build modifier string
        const modifierStrings = item.modifiers.map(mod => {
            if (mod.type === 'damage') {
                return `+${mod.value} DMG`;
            } else if (mod.type === 'fireRate') {
                return `+${Math.round(mod.value * 100)}% Rate`;
            } else if (mod.type === 'armor') {
                return `+${mod.value} Armor`;
            } else if (mod.type === 'coldInsulation') {
                return `+${mod.value} Cold Ins`;
            } else if (mod.type === 'heatInsulation') {
                return `+${mod.value} Heat Ins`;
            } else if (mod.type === 'speedMod') {
                return `${mod.value > 0 ? '+' : ''}${Math.round(mod.value * 100)}% Speed`;
            } else if (mod.type === 'nutrition') {
                return `+${mod.value} Food`;
            } else if (mod.type === 'energy') {
                return `+${mod.value} Energy`;
            } else if (mod.type === 'healing') {
                return `+${mod.value} Heal`;
            }
            return mod.name || '';
        });
        
        // Combine name with modifiers
        return `${item.name} [${modifierStrings.join(', ')}]`;
    }

    _updateEntities(dt) {
        const ae = this.player.isMounted ? this.mecha : this.player;
        this.battleMap.updateChunks(ae.x, ae.y);
        // Update all game entities
        this._updateProjectiles(dt);
        this._updateExplosions(dt);
        this._updateGibs(dt);
        this._updateNoiseSources(dt);
        this._updateEnemies(dt);
        this._updateWildlife(dt, this.player.isMounted ? this.mecha : this.player);
        
        // Fixed Ramming Logic - Call the new ramming method
        this._handleRamming(dt);
        
        this._spawnTimer -= dt;
        if (this._spawnTimer <= 0) {
            this._trySpawn(this.player.isMounted ? this.mecha : this.player);
        }
        
        // Update spatial grid for collision optimization
        this._updateSpatialGrid();
    }
    
    _updateSpatialGrid() {
        if (!this.battleMap) return;

        // Use empty array fallbacks (?? []) to prevent "is not iterable" crashes
        const entities = [
            this.player.isMounted ? this.mecha : this.player,
            ...(this.battleMap.enemies || []),
            ...(this.battleMap.enemyMechs || []),
            ...(this.battleMap.drones || []),
            ...(this.battleMap.wildlife || []),
            ...(this.battleMap.destructibles || []),
            ...(this.battleMap.buildings || [])
        ];
        
        this.physicsManager.updateSpatialGrid(entities);
    }

    _updatePickups(dt) {
        // Get current active entity
        const ae = this.player.isMounted ? this.mecha : this.player;
        
        // Remove auto-pickup - items are no longer collected on contact
        // Items will only be collected when player presses E near them
        // Keep this method for visual rendering and proximity detection
        
        // Update pickup visual state (make them pulse or glow when near player)
        for (const p of this.battleMap.pickups) {
            const dist = Math.hypot(ae.x - p.x, ae.y - p.y);
            if (dist < 100) {
                // Make pickups pulse when player is nearby
                const pulse = 1 + Math.sin(Date.now() / 200) * 0.2;
                p._pulse = pulse;
            } else {
                p._pulse = 1;
            }
        }
    }

    _updateInteractables(dt) {
        // Get current active entity
        const ae = this.player.isMounted ? this.mecha : this.player;
        
        // Find all interactable objects within range
        const interactables = [];
        
        // 1. Check for pickups (only when player is on foot)
        if (!this.player.isMounted) {
            for (const pickup of this.battleMap.pickups) {
                const dist = Math.hypot(ae.x - pickup.x, ae.y - pickup.y);
                if (dist < 80) { // Pickup interaction range
                    interactables.push({
                        type: 'pickup',
                        object: pickup,
                        distance: dist,
                        priority: 1, // High priority
                        name: pickup.name || 'Item'
                    });
                }
            }
        }
        
        // 2. Check for buildings (only when player is on foot)
        if (!this.player.isMounted) {
            for (const building of this.battleMap.buildings) {
                const dist = Math.hypot(ae.x - (building.x + building.width / 2), ae.y - (building.y + building.height / 2));
                if (dist < 110 && !building.interacted) { // Building interaction range
                    interactables.push({
                        type: 'building',
                        object: building,
                        distance: dist,
                        priority: 2, // Medium priority
                        name: building.theme.label || 'Building'
                    });
                }
            }
        }
        
        // 3. Check for abandoned mechs
        for (const mech of this.abandonedMechas) {
            const dist = Math.hypot(ae.x - mech.x, ae.y - mech.y);
            if (dist < 100 && !this.player.isMounted) { // Mech interaction range (only for player on foot)
                interactables.push({
                    type: 'mech',
                    object: mech,
                    distance: dist,
                    priority: 3, // Lower priority
                    name: mech.isBroken ? 'Abandoned Mech' : 'Mech'
                });
            }
        }
        
        // Sort by priority then distance
        interactables.sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority;
            return a.distance - b.distance;
        });
        
        // Update closest interactable for prompt display
        this._closestInteractable = interactables[0] || null;
        
        // Update building labels (only show when player is on foot)
        this.battleMap.buildings.forEach(b => {
            b._showLabel = !this.player.isMounted && Math.hypot(ae.x - (b.x + b.width / 2), ae.y - (b.y + b.height / 2)) < 110;
        });
    }
    
    _handleEInteraction() {
        if (!this._closestInteractable) return;
        
        const interactable = this._closestInteractable;
        
        switch (interactable.type) {
            case 'pickup':
                this._handlePickupInteraction(interactable.object);
                break;
            case 'building':
                this._handleBuildingInteract(this.player.isMounted ? this.mecha : this.player);
                break;
            case 'mech':
                this._handleMechInteraction(interactable.object);
                break;
        }
    }
    
    _handlePickupInteraction(pickup) {
        // Prevent item pickup when player is in mech
        if (this.player.isMounted) {
            this._showHint("Must be on foot to pick up items!", 2000);
            return;
        }
        
        // Check if inventory has space for mech parts
        if (pickup.partData) {
            const currentParts = ProcGen.countMechParts(this.sessionData.inventory);
            if (currentParts >= window.REGISTRY.MAX_MECH_PARTS) {
                this._showHint('Mech parts full!');
                return;
            }
        }
        
        // Handle different pickup types
        if (pickup.partData) {
            this.sessionData.inventory.push(pickup.partData);
            this._showHint(`Picked up: ${pickup.partData.name}`);
        } else if (pickup.type === 'ammo') {
            this.player.ammo += pickup.amount || 20;
            this._showHint(`+${pickup.amount} Ammo`);
        } else if (pickup.type === 'fuel') {
            this.mecha.fuel = Math.min(this.mecha.engine?.stats?.maxFuel || 200, this.mecha.fuel + (pickup.amount || 30));
            this._showHint(`+${pickup.amount} Fuel`);
        } else {
            this.sessionData.inventory.push(pickup);
            this._showHint(`Picked up: ${pickup.name}`);
        }
        
        // Remove pickup from world
        const index = this.battleMap.pickups.indexOf(pickup);
        if (index > -1) {
            this.battleMap.pickups.splice(index, 1);
        }
        
        // Update HUD
        this._updateHUDVitals();
        document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
        
        // Clear closest interactable
        this._closestInteractable = null;
    }
    
    _handleMechInteraction(mech) {
        if (this.player.isMounted) return;
        
        if (mech.isBroken) {
            // Harvest mech
            const count = mech.scavengeToInventory(this.sessionData.inventory);
            this._showHint(`Harvested ${count} parts from wreck`);
            document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
            
            // Check for fuel siphoning
            if (mech.fuel > 1) {
                const amount = Math.min(30, mech.fuel);
                mech.fuel -= amount;
                this.mecha.fuel = Math.min(this.mecha.engine?.stats?.maxFuel || 200, this.mecha.fuel + amount);
                this._showHint(`Siphoned ${amount} fuel`);
            }
        } else {
            // Enter mech
            this.player.isMounted = true;
            if (mech !== this.mecha) {
                this.mecha.isBroken = true;
                this.abandonedMechas.push(this.mecha);
                mech.isBroken = false;
                this.mecha = mech;
                this.abandonedMechas = this.abandonedMechas.filter(m => m !== mech);
            }
            this._showHint("Entered mech");
        }
    }
    
    _handleBuildingInteractions(dt) {
        // Get current active entity
        const ae = this.player.isMounted ? this.mecha : this.player;
        
        if (window.keys?.['e_just']) {
            this._handleEInteraction();
            window.keys['e_just'] = false;
        }
        
        // Update interactables for prompt system
        this._updateInteractables(dt);
    }

    update(dt){
        // Phase 1: Modularize Update Method
        this._updateSystems(dt);
        this._processInput(dt);
        
        if(this.currentState===this.STATES.OVERWORLD){
            this._handleOverworldMovement(dt);
            return;
        }

        if(this.currentState===this.STATES.BATTLEMAP){
            this._handleBattlemapMovement(dt);
            this._updateEntities(dt);
            this._updateLavaDamage(dt, this.player.isMounted ? this.mecha : this.player);
            this._updateFootprints(dt, this.player.isMounted ? this.mecha : this.player);
            this._updatePickups(dt);
            this._handleBuildingInteractions(dt);
            this.updateHUDProximity();
        }

        // Handle inventory swapping
        this._handleInventorySwap();
        
        // Phase 2: UI Decoupling - Call HUD update once per frame
        this._syncHUD();
    }

    // ALL original functions completely preserved
    _handleShooting(ae) {
        const now = Date.now();
        if (this.player.isMounted) {
            if (!this.mecha.turrets.length) return;
            this.mecha.turretSlots.forEach((turret, idx) => {
                if (!turret) return;
                const last = this.mecha._lastShotTimes[turret.id] || 0;
                if (turret.fireMode === 'semi' && this._triggerHeld) return;
                if (now - last < turret.fireRate) return;
                const cost = turret.ammoCost || 3;
                if (this.player.ammo < cost) {
                    this._showHint('Out of ammo!');
                    return;
                }
                this.mecha._lastShotTimes[turret.id] = now;
                if (turret.fireMode === 'semi') this._triggerHeld = true;
                this.player.ammo -= cost;
                const projs = turret.fire(turret.worldPivotX, turret.worldPivotY, turret.aimAngle);
                this.battleMap.projectiles.push(...projs);
                this.markCombat();
                this._updateHUDVitals();
                // Add noise from gunfire
                const noise = turret.noise || 60;
                this._addNoiseSource(turret.worldPivotX, turret.worldPivotY, noise, 120);
                // Play shooting sound
                if (this.soundSystem) this.soundSystem.playShoot();
            });
        } else {
            const gun = this.player.equippedGun;
            if (!gun) return;
            if (gun.fireMode === 'semi' && this._triggerHeld) return;
            if (now - this._lastShotTime < gun.fireRate) return;
            const cost = gun.ammoCost || 1;
            if (this.player.ammo < cost) {
                this._showHint('Out of ammo!');
                return;
            }
            this._lastShotTime = now;
            if (gun.fireMode === 'semi') this._triggerHeld = true;
            this.player.ammo -= cost;
            const cx = this.canvas.width / 2, cy = this.canvas.height / 2;
            const edgeDist = Math.min(1, Math.hypot(window.mouseX - cx, window.mouseY - cy) / Math.min(cx, cy));
            const penalty = (gun.edgePenalty === 0) ? 0 : edgeDist * 8;
            const worldMX = window.mouseX + this.camera.x, worldMY = window.mouseY + this.camera.y;
            const angle = Math.atan2(worldMY - ae.y, worldMX - ae.x);
            ae.facing = angle;
            const projs = gun.fire(ae.x, ae.y, angle, penalty);
            this.battleMap.projectiles.push(...projs);
            this.markCombat();
            this._updateHUDVitals();
            // Add noise from gunfire
            const noise = gun.noise || 80;
            this._addNoiseSource(ae.x, ae.y, noise, 150);
            // Play shooting sound
            if (this.soundSystem) this.soundSystem.playShoot();
        }
    }
    
    _handleMelee() {
        if (!this.player.equippedMelee || this.player.isMounted) return;
        const wx = window.mouseX + this.camera.x, wy = window.mouseY + this.camera.y;
        this.player.startSwing(Math.atan2(wy - this.player.y, wx - this.player.x));
        this.markCombat();
        // Add noise from melee attack
        const melee = this.player.equippedMelee;
        this._addNoiseSource(this.player.x, this.player.y, melee.noise || 20, 30);
    }
    
    _checkMeleeHits() {
        if (!this.player.swing.active || this.player.swing.hitThisSwing) return;
        const melee = this.player.equippedMelee;
        if (!melee) return;
        const sa = this.player.getCurrentSwingAngle(), reach = melee.reach;
        const tipX = this.player.x + Math.cos(sa) * reach, tipY = this.player.y + Math.sin(sa) * reach;
        
        // Use spatial grid for optimized collision detection
        const nearbyEntities = this.physicsManager.checkProximity(this.player, reach + 20);
        
        // Check against nearby entities
        for (const entity of nearbyEntities) {
            if (entity === this.player) continue; // Skip self
            
                    // Check all wildlife (Bunny, Boar, Deer) using WildAnimal base class
                    if (entity instanceof WildAnimal && !entity.dead) {
                        if (Math.hypot(tipX - entity.x, tipY - entity.y) < 22) {
                            entity.takeDamage(melee.damage);
                            this.player.swing.hitThisSwing = true;
                            // Play hit sound
                            if (this.soundSystem) this.soundSystem.playHit();
                            if (entity.dead) this._spawnAnimalGibs(entity);
                            break;
                        }
                    }
            // Check enemies
            else if (entity instanceof HumanEnemy && !entity.dead) {
                if (Math.hypot(tipX - entity.x, tipY - entity.y) < 22) {
                    entity.takeDamage(melee.damage);
                    this.player.swing.hitThisSwing = true;
                    // Play hit sound
                    if (this.soundSystem) this.soundSystem.playHit();
                    if (entity.dead) this._onEnemyKilled(entity);
                    break;
                }
            }
            // Check destructibles
            else if (entity === this.battleMap.destructibles.find(c => c.x === entity.x && c.y === entity.y)) {
                const cb = this.getBounds(entity, false);
                if (tipX > cb.l && tipX < cb.r && tipY > cb.t && tipY < cb.b) {
                    entity.hp -= melee.damage * 0.6;
                    this.player.swing.hitThisSwing = true;
                    // Play hit sound
                    if (this.soundSystem) this.soundSystem.playHit();
                    if (entity.hp <= 0) {
                        this._destroyDestructible(entity);
                    }
                    break;
                }
            }
        }
    }
    

    
    _updateWildlife(dt, ae) {
    // Safety check: if battleMap is transitioning, skip one frame
    if (!this.battleMap || !Array.isArray(this.battleMap.wildlife)) return;

    const targets = this._getPlayerTargets();
    for (const animal of this.battleMap.wildlife) {
        if (!animal || animal.dead) continue;
        animal.update(dt, targets, this.battleMap.projectiles, this.battleMap);
    }
    this.battleMap.wildlife = this.battleMap.wildlife.filter(animal => !animal.dead);
}
    
    _trySpawn(ae) {
    const distFactor = Math.min(1, this._travelDist / CONFIG.GAME.SPAWN_DISTANCE_FACTOR);
    const baseChance = CONFIG.GAME.SPAWN_BASE_CHANCE + distFactor * CONFIG.GAME.SPAWN_DISTANCE_CHANCE_MOD;
    this._spawnTimer = CONFIG.GAME.SPAWN_TIMER_BASE + Math.random() * CONFIG.GAME.SPAWN_TIMER_VARIANCE;
    if (Math.random() > baseChance) return;

    const enc = ProcGen.randomElement(window.REGISTRY.RANDOM_ENCOUNTERS);
    const count = ProcGen.randomRange(enc.count[0], enc.count[1]);

    // ── Viewport bounds in WORLD coordinates ──────────────────────────────
    // camera.x/y is the world-space top-left of the visible area
    const camX = this.camera.x;
    const camY = this.camera.y;
    const vw   = this.canvas.width;
    const vh   = this.canvas.height;

    // Playable world-Y range on screen (skip the sky strip at top ~140px)
    const worldYMin = camY + 150;          // below sky/horizon
    const worldYMax = camY + vh - 40;      // above HUD

    // ── Per-spawn-type distance bands ─────────────────────────────────────
    // Threatening spawns: keep them in attack range but NOT instakill range.
    // Safe band: [minDist, maxDist] from player in X.
    const isThreatening = enc.hostile || enc.spawnType === 'mech';
    const minDist = isThreatening
        ? CONFIG.GAME.SPAWN_SAFE_MIN   // e.g. 380  — outside melee/instant-kill
        : CONFIG.GAME.SPAWN_MIN_DISTANCE;
    const maxDist = isThreatening
        ? CONFIG.GAME.SPAWN_SAFE_MAX   // e.g. 620  — inside view but not offscreen
        : CONFIG.GAME.SPAWN_MIN_DISTANCE + CONFIG.GAME.SPAWN_DISTANCE_VARIANCE;

    const side    = Math.random() > 0.5 ? 1 : -1;
    const spawnX  = ae.x + side * (minDist + Math.random() * (maxDist - minDist));
    // Y is a random point in the VISIBLE world band, centred loosely on the player
    const spawnY  = Math.max(worldYMin, Math.min(worldYMax,
                        ae.y + ProcGen.randomRange(-100, 100)));

    this._showHint(`⚠ ${enc.label}: ${enc.desc}`, 4000);

    for (let i = 0; i < count; i++) {
        const sx = spawnX + ProcGen.randomRange(-60, 60);
        const sy = Math.max(worldYMin, Math.min(worldYMax,
                       spawnY + ProcGen.randomRange(-30, 30)));

        switch (enc.spawnType) {
            case 'human': {
                const combatType = Math.random() < 0.6 ? 'shooter' : 'melee';
                this.battleMap.enemies.push(new HumanEnemy(sx, sy, combatType));
                break;
            }
            case 'mech': {
                const em = new EnemyMech(sx, sy);
                if (enc.hostile) em.aggro = true;
                this.battleMap.enemyMechs.push(em);
                break;
            }
            case 'drone': {
                this.battleMap.drones.push(new Drone(sx, sy));
                break;
            }
            case 'wild': {
                const r = Math.random();
                if (r < 0.5)       this.battleMap.wildlife.push(new Bunny(sx, sy));
                else if (r < 0.75) this.battleMap.wildlife.push(new Boar(sx, sy));
                else               this.battleMap.wildlife.push(new Deer(sx, sy));
                break;
            }
            case 'mechs_broken': {
                this.abandonedMechas.push(new Mecha(sx, sy, true));
                break;
            }
        }
    }
}
    
    _onEnemyKilled(enemy) {
        const drops = enemy.getDrops();
        drops.forEach(d => {
            this.battleMap.pickups.push({...d, x: enemy.x + ProcGen.randomRange(-15, 15), y: enemy.y + ProcGen.randomRange(-10, 10)});
        });
        this.battleMap.spawnGibs(enemy.x, enemy.y, 'robot', 6);
        this.battleMap.bloodStains.push({x: enemy.x, y: enemy.y, rx: 8 + Math.random() * 12, ry: 4 + Math.random() * 8, angle: Math.random() * Math.PI, color: '#2a0000', alpha: 0.55});
        this.markCombat();
        
        // Play enemy death sound
        this._safePlaySound('playEnemyDeath');
    }
    
    _spawnAnimalGibs(animal) {
        const type = (animal instanceof Boar || animal instanceof Deer) ? 'wildlife' : 'bunny';
        this.battleMap.spawnGibs(animal.x, animal.y, type, type === 'bunny' ? 8 : 12);
        this.battleMap.bloodStains.push({x: animal.x, y: animal.groundY || animal.y, rx: 6 + Math.random() * 14, ry: 3 + Math.random() * 7, angle: Math.random() * Math.PI, color: '#3a0000', alpha: 0.55});
        const drops = animal.getDrops?.();
        if (drops) drops.forEach(d => this.battleMap.pickups.push({...d, x: animal.x + ProcGen.randomRange(-10, 10), y: animal.y}));
    }
    
    _spawnBunnyFromCrate(crate) {
    // Ensure array exists (should be fixed by the world.js change, but good to have)
        if (!this.battleMap.wildlife) this.battleMap.wildlife = [];

        const b = new Bunny(crate.x + 20, crate.y);
        b.groundY = crate.y + crate.height;
        
        // IMPORTANT: Tell the state machine who the world is immediately
        if (b.stateMachine) {
            b.stateMachine.setInitialState('patrol');
        }

        this.battleMap.wildlife.push(b);
    }
    
    _updateEnemies(dt) {
        const targets = this._getPlayerTargets();
        
        // 1. Update Human Enemies
        this.battleMap.enemies.forEach(e => e.update(dt, targets, this.battleMap.projectiles, this.battleMap));

        // 2. Update Rogue Mechs
        if (this.battleMap.enemyMechs) {
            this.battleMap.enemyMechs.forEach(em => {
                em.update(dt, targets, this.battleMap.projectiles);
            });
        }

        // 3. Update Drones
        if (this.battleMap.drones) {
            this.battleMap.drones.forEach(d => {
                d.update(dt, targets, this.battleMap.projectiles, this.battleMap);
            });
        }
        
        // NOTE: Projectile logic moved to _updateProjectiles for centralized handling
    }

    _updateProjectiles(dt) {
        if (!this.battleMap || !this.battleMap.projectiles) return;

        if (this.battleMap.projectiles.length > CONFIG.PERFORMANCE.MAX_PROJECTILES) {
            this.battleMap.projectiles.splice(0, this.battleMap.projectiles.length - CONFIG.PERFORMANCE.MAX_PROJECTILES);
        }

        for (let i = this.battleMap.projectiles.length - 1; i >= 0; i--) {
            const p = this.battleMap.projectiles[i];
            if (!p.trail) p.trail = [];
            p.trail.push({x: p.x, y: p.y});
            if (p.trail.length > CONFIG.PERFORMANCE.PROJECTILE_TRAIL_LENGTH) p.trail.shift();
            
            if (p.gravity) p.vy += p.gravity * dt;
            if (p.selfPropel && p.propelAccel) {
                const len = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                if (len > 0) {
                    p.vx += (p.vx / len) * p.propelAccel * dt;
                    p.vy += (p.vy / len) * p.propelAccel * dt;
                }
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            
            // ── COLLISION BRANCH ──────────────────────────────────────────────
            if (p.fromPlayer) {
                const nearbyEntities = this.physicsManager.checkProximity(p, 60);
                for (const entity of nearbyEntities) {
                    if (entity === this.player || entity === this.mecha || entity.dead) continue;
                    
                    let hit = false;
                    const isCrate = this.battleMap.destructibles.includes(entity);
                    const isStatic = (entity instanceof Building || isCrate);
                    const eb = this.getBounds(entity, !isStatic);
                    
                    if (p.x > eb.l && p.x < eb.r && p.y > eb.t && p.y < eb.b) {
                        hit = true;
                        
                        // Apply Damage
                        if (entity.takeDamage) entity.takeDamage(p.damage);
                        else if (entity.mecha) entity.mecha.takeDamage(p.damage);
                        else entity.hp -= p.damage;

                        // Check for Destruction
                        if (entity.dead) {
                             if (entity instanceof WildAnimal) this._spawnAnimalGibs(entity);
                             else if (entity instanceof HumanEnemy) this._onEnemyKilled(entity);
                        } 
                        // FIX: Explicit destruction check for crates/destructibles
                        else if (isCrate && entity.hp <= 0) {
                            this._destroyDestructible(entity);
                        }
                    }

                    if (hit) {
                        if (p.explosive) this._triggerExplosion(p);
                        this.battleMap.projectiles.splice(i, 1);
                        break;
                    }
                }
            } else {
                // ── ENEMY PROJECTILES (Can hit Player/Mech) ─────────────────────
                const target = this.player.isMounted ? this.mecha : this.player;
                const tb = this.getBounds(target, this.player.isMounted); 

                if (p.x > tb.l && p.x < tb.r && p.y > tb.t && p.y < tb.b) {
                    let finalDmg = p.damage;
                    
                    // Apply damage to player/mech
                    if (this.player.isMounted) {
                        this.mecha.takeDamage(finalDmg);
                    } else {
                        this.player.hp -= finalDmg;
                    }
                    
                    // Ground collision
                    if (p.gravity && p.y > this.canvas.height - 12) {
                        if (p.explosive) this._triggerExplosion(p);
                        this.battleMap.projectiles.splice(i, 1);
                        continue;
                    }
                    
                    if (p.life <= 0) this.battleMap.projectiles.splice(i, 1);
                }
            }
        }
    }
    
    _triggerExplosion(p) {
        if (!this.battleMap) return; // Immediate exit if the map doesn't exist

        const radius = p.blastRadius || 50;

        // 1. Safe access to arrays (Fallback to empty array if undefined)
        const destructs = this.battleMap.destructibles || [];
        const animals   = this.battleMap.wildlife      || [];
        const hostiles  = this.battleMap.enemies       || [];

        // 2. Destructibles (Crates/Boxes)
        for (let j = destructs.length - 1; j >= 0; j--) {
            const c = destructs[j];
            if (Math.hypot(p.x - (c.x + (c.width || 0) / 2), p.y - (c.y + (c.height || 0) / 2)) < radius) {
                c.hp -= p.damage * 0.5;
                if (c.hp <= 0) {
                    this._destroyDestructible(c);
                }
            }
        }
        
        // 3. Wildlife
        for (const b of animals) {
            if (!b.dead && Math.hypot(p.x - b.x, p.y - b.y) < radius * 0.8) {
                b.takeDamage(p.damage * 0.6);
                if (b.dead) this._spawnAnimalGibs(b);
            }
        }
        
        // 4. Enemies
        for (const e of hostiles) {
            if (!e.dead && Math.hypot(p.x - e.x, p.y - e.y) < radius) {
                e.takeDamage(p.damage * 0.5);
                if (e.dead) this._onEnemyKilled(e);
            }
        }
        
        // 5. Create the Explosion Visual
        this.battleMap.explosions = this.battleMap.explosions || [];
        
        // Get color safely from Registry
        const elementGlow = window.REGISTRY?.ELEMENTS[p.element || 'Physical']?.glow || '#ffffff';
        
        this.battleMap.explosions.push({
            x: p.x, 
            y: p.y, 
            radius, 
            life: 0.45, 
            maxLife: 0.45, 
            color: elementGlow
        });
        
        // Play explosion sound
        if (this.soundSystem) this.soundSystem.playExplosion();
    }
    
    _updateExplosions(dt) {
        // Safety: Limit explosion count to prevent performance issues
        if (this.battleMap.explosions && this.battleMap.explosions.length > CONFIG.PERFORMANCE.MAX_EXPLOSIONS) {
            this.battleMap.explosions.splice(0, this.battleMap.explosions.length - CONFIG.PERFORMANCE.MAX_EXPLOSIONS);
        }

        const exps = this.battleMap.explosions || [];
        for (let i = exps.length - 1; i >= 0; i--) {
            exps[i].life -= dt;
            if (exps[i].life <= 0) exps.splice(i, 1);
        }
    }
    
    _updateGibs(dt) {
        // Safety: Limit gibs count to prevent performance issues
        if (this.battleMap.gibs && this.battleMap.gibs.length > CONFIG.PERFORMANCE.MAX_GIBS) {
            this.battleMap.gibs.splice(0, this.battleMap.gibs.length - CONFIG.PERFORMANCE.MAX_GIBS);
        }

        for (let i = this.battleMap.gibs.length - 1; i >= 0; i--) {
            const g = this.battleMap.gibs[i];
            g.vy += 280 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.vx *= 0.9;
            g.life -= dt;
            if (g.y >= g.groundY) { g.y = g.groundY; g.vy = 0; g.vx = 0; }
            if (g.life <= 0) this.battleMap.gibs.splice(i, 1);
        }
    }
    
    _updateLavaDamage(dt, ae) {
        this.battleMap.lavaPatches.forEach(lp => {
            if (Math.hypot(ae.x - lp.x, ae.y - lp.y) < lp.rx) this.player.hp -= lp.dmg * dt;
        });
    }
    
    _updateFootprints(dt, ae) {
        if (this.battleMap.biomeType !== 'nuclear_winter') return;
        
        if (!this.player.isMounted) {
            if (Math.hypot(this.player.x - this.player._lastFootX, this.player.y - this.player._lastFootY) > 18) {
                this.battleMap.addFootprint(this.player.x, this.player.y, 3, this.player.facing + Math.PI / 2);
                this.player._lastFootX = this.player.x;
                this.player._lastFootY = this.player.y;
            }
        } else {
            if (!this.mecha._lastFpX) this.mecha._lastFpX = this.mecha.x;
            if (Math.hypot(this.mecha.x - this.mecha._lastFpX, this.mecha.y - (this.mecha._lastFpY || this.mecha.y)) > 28) {
                const n = this.mecha.legs.length;
                for (let i = 0; i < Math.ceil(n / 2); i++) {
                    const hipX = this.mecha.x - this.mecha.chassis.width / 2 + 10;
                    const hipY = this.mecha.y - this.mecha.chassis.height / 2 + (this.mecha.chassis.height / (Math.ceil(n / 2) + 1)) * (i + 1);
                    this.battleMap.addFootprint(hipX - 40, hipY + Math.sin(this.mecha.walkCycle + i * Math.PI) * 20, 5 + n * 0.5, this.mecha.facing);
                }
                this.mecha._lastFpX = this.mecha.x;
                this.mecha._lastFpY = this.mecha.y;
            }
        }
    }
    
    _handleBuildingInteract(ae) {
        // Prevent building search when player is in mech
        if (this.player.isMounted) {
            this._showHint("Must be on foot to search buildings!", 2000);
            return;
        }
        
        for (const b of this.battleMap.buildings) {
            const dist = Math.hypot(ae.x - (b.x + b.width / 2), ae.y - (b.y + b.height / 2));
            if (dist < 110 && !b.interacted) {
                b.interacted = true;
                const roll = Math.random();
                if (roll < 0.25) {
                    this._showHint(`${b.theme.label}: Empty.`);
                } else if (roll < 0.55) {
                    const item = ProcGen.randomWorldItem();
                    this.sessionData.inventory.push(item);
                    this._showHint(`${b.theme.label}: Found ${item.name}!`);
                    document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
                } else if (roll < 0.78) {
                    const gd = ProcGen.generateGunData(1);
                    const g = new Weapon(gd);
                    this.sessionData.inventory.push({...gd, _liveRef: g});
                    this._showHint(`${b.theme.label}: Found ${gd.name}!`);
                    document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
                } else {
                    const pc = ProcGen.countMechParts(this.sessionData.inventory);
                    if (pc < window.REGISTRY.MAX_MECH_PARTS) {
                        const td = ProcGen.generateTurretData(1);
                        this.sessionData.inventory.push({...td, _liveRef: new Turret(td)});
                        this._showHint(`${b.theme.label}: Found ${td.name}!`);
                        document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
                    } else {
                        this._showHint('Mech parts full!');
                        b.interacted = false;
                    }
                }
                break;
            }
        }
    }
    
    // Inventory equipment swapping
    _handleInventorySwap() {
        // Check if player pressed 1-9 keys to swap equipment
        for (let i = 1; i <= 9; i++) {
            if (window.keys?.[`${i}_just`]) {
                this._swapEquipment(i);
                window.keys[`${i}_just`] = false; // Consume the event
                break;
            }
        }
    }
    
    _swapEquipment(slot) {
        // Find item in inventory at the specified slot
        const itemIndex = slot - 1;
        if (itemIndex < 0 || itemIndex >= this.sessionData.inventory.length) {
            this._showHint("No item in that slot!", 2000);
            return;
        }
        
        const item = this.sessionData.inventory[itemIndex];
        
        // Handle different item types
        if (item.type === 'weapon') {
            // Swap gun
            if (this.player.equippedGun) {
                // Put current gun back in inventory
                this.sessionData.inventory.push({
                    id: this.player.equippedGun.id,
                    name: this.player.equippedGun.name,
                    type: 'weapon',
                    value: this.player.equippedGun.value,
                    _liveRef: this.player.equippedGun
                });
            }
            
            // CRITICAL FIX: Ensure new Weapon instance
            this.player.equippedGun = item instanceof Weapon ? item : new Weapon(item);
            this.sessionData.inventory.splice(itemIndex, 1);
            this._refreshGunHUD();
            this._showHint(`Equipped: ${item.name}`, 2000);
            
        } else if (item.type === 'melee') {
            // Swap melee
            if (this.player.equippedMelee) {
                // Put current melee back in inventory
                this.sessionData.inventory.push({
                    id: this.player.equippedMelee.id,
                    name: this.player.equippedMelee.name,
                    type: 'melee',
                    value: this.player.equippedMelee.value,
                    _liveRef: this.player.equippedMelee
                });
            }
            
            // CRITICAL FIX: Ensure new Melee instance
            this.player.equippedMelee = item instanceof Melee ? item : new Melee(item);
            this.sessionData.inventory.splice(itemIndex, 1);
            this._refreshGunHUD();
            this._showHint(`Equipped: ${item.name}`, 2000);
            
        } else if (item.type === 'clothing') {
            // Swap clothing
            const slotName = item.slot;
            if (!slotName) {
                this._showHint("Invalid clothing item!", 2000);
                return;
            }
            
            // If there's already clothing in this slot, put it back in inventory
            if (this.player.clothing[slotName]) {
                const currentClothing = this.player.clothing[slotName];
                
                // Ensure we preserve the clothing instance properly
                if (window.ClothingUtils && !window.ClothingUtils.isValidClothing(currentClothing)) {
                    const convertedClothing = window.ClothingUtils.createClothingFromObject(currentClothing);
                    this.sessionData.inventory.push(convertedClothing);
                } else {
                    this.sessionData.inventory.push(currentClothing);
                }
            }
            
            // Ensure the new clothing item is a proper Clothing instance
            if (window.ClothingUtils) {
                this.player.clothing[slotName] = window.ClothingUtils.createClothingFromObject(item);
            } else {
                this.player.clothing[slotName] = item instanceof Clothing ? item : new Clothing(item);
            }
            
            this.sessionData.inventory.splice(itemIndex, 1);
            this._showHint(`Equipped: ${item.name}`, 2000);
            
        } else if (item.type === 'consumable') {
            // Use consumable
            const c = new Consumable(item.id, item.name, item.value, item.nutrition, item.energy, item.healing);
            c.use(this.player);
            this.sessionData.inventory.splice(itemIndex, 1);
            this._updateHUDVitals();
            this._showHint(`Used: ${item.name}`, 2000);
            
        } else if (item.type === 'part' || item.type === 'mech_part') {
            // Try to equip mech part
            if (this.player.isMounted) {
                this._tryEquipMechPart(item, itemIndex);
            } else {
                this._showHint("Must be in mech to equip parts!", 2000);
            }
            
        } else {
            this._showHint("Cannot equip this item!", 2000);
        }
        
        // Update weight display
        document.getElementById('hud-weight').innerText = `Items: ${this.sessionData.inventory.length}`;
    }
    
    _tryEquipMechPart(item, itemIndex) {
        // Check if part can be equipped
        const category = item.partCategory || item.partType;
        if (category === 'chassis') {
            // Swap chassis
            if (this.mecha.chassis) {
                this.sessionData.inventory.push({
                    id: this.mecha.chassis.id,
                    name: this.mecha.chassis.name,
                    type: 'part',
                    partCategory: 'chassis',
                    _liveRef: this.mecha.chassis
                });
            }
            this.mecha.chassis = item._liveRef || window.REGISTRY.TYPE_MAP['part'](item);
            this.sessionData.inventory.splice(itemIndex, 1);
            this._showHint(`Equipped: ${item.name}`, 2000);
            
        } else if (category === 'engine') {
            // Swap engine
            if (this.mecha.engine) {
                this.sessionData.inventory.push({
                    id: this.mecha.engine.id,
                    name: this.mecha.engine.name,
                    type: 'part',
                    partCategory: 'engine',
                    _liveRef: this.mecha.engine
                });
            }
            this.mecha.engine = item._liveRef || window.REGISTRY.TYPE_MAP['part'](item);
            this.sessionData.inventory.splice(itemIndex, 1);
            this._showHint(`Equipped: ${item.name}`, 2000);
            
        } else if (category === 'leg') {
            // Add leg
            const maxLegs = this.mecha.chassis ? this.mecha.chassis.legSlots : 0;
            if (this.mecha.legs.length < maxLegs) {
                this.mecha.legs.push(item._liveRef || window.REGISTRY.TYPE_MAP['part'](item));
                this.sessionData.inventory.splice(itemIndex, 1);
                this._showHint(`Equipped: ${item.name}`, 2000);
            } else {
                this._showHint("Leg slots full!", 2000);
            }
            
        } else if (category === 'turret') {
            // Add turret
            const maxSlots = this.mecha.chassis ? this.mecha.chassis.turretSlots : 0;
            const emptyIdx = this.mecha.turretSlots.findIndex(t => t === null);
            if (emptyIdx !== -1 && emptyIdx < maxSlots) {
                // FIX: Explicitly ensure it's a Turret instance
                const turretData = item._liveRef || item;
                this.mecha.turretSlots[emptyIdx] = turretData instanceof Turret ? turretData : new Turret(turretData);
                this.sessionData.inventory.splice(itemIndex, 1);
                this._showHint(`Equipped: ${item.name}`, 2000);
            } else {
                this._showHint("Turret slots full!", 2000);
            }
        }
    }
    
    _showHint(msg, dur = 3000) {
        const el = document.getElementById('combat-warning');
        if (!el) return;
        el.style.display = 'block';
        el.textContent = msg;
        clearTimeout(this._hintTimer);
        this._hintTimer = setTimeout(() => el.style.display = 'none', dur);
    }
    
    _autoEat() {
        // Find the best consumable to eat based on hunger and energy needs
        const consumables = this.sessionData.inventory.filter(item => item.type === 'consumable');
        if (consumables.length === 0) {
            this._showHint("No food available!", 2000);
            return;
        }
        
        // Sort by nutrition value (highest first) to prioritize high-calorie food
        consumables.sort((a, b) => (b.nutrition || 0) - (a.nutrition || 0));
        
        const bestFood = consumables[0];
        const c = new Consumable(bestFood.id, bestFood.name, bestFood.value, bestFood.nutrition, bestFood.energy, bestFood.healing);
        
        // Use the consumable
        c.use(this.player);
        
        // Remove from inventory
        const index = this.sessionData.inventory.indexOf(bestFood);
        if (index > -1) {
            this.sessionData.inventory.splice(index, 1);
        }
        
        // Show feedback
        this._showHint(`Auto-ate: ${bestFood.name} (+${bestFood.nutrition} hunger)`, 2000);
        
        // Update HUD
        this._updateHUDVitals();
    }

    // Noise system functions - Use new NoiseSystem
    _addNoiseSource(x, y, intensity, radius) {
        this.environmentSystems.noise.addNoiseSource(x, y, intensity, radius);
    }

    _updateNoiseSources(dt) {
        // Update noise system
        this.environmentSystems.noise.update(dt);
    }

    _getNoiseAt(x, y) {
        return this.environmentSystems.noise.getNoiseAt(x, y);
    }

    // Phase 2: UI Decoupling - Dedicated HUD update method
    _syncHUD() {
        // Update all HUD elements in one place using environment systems
        const timeEl = document.getElementById('hud-time');
        if (timeEl) {
            timeEl.innerText = this.environmentSystems.clock.getFormattedTime();
        }

        const tempEl = document.getElementById('hud-temp');
        if (tempEl) {
            const internalTemp = this.player.internalTemp;
            const ambientCel = this.environmentSystems.clock.getAmbientTemp(this.battleMap.biomeType);
            const ambientFah = Math.floor((ambientCel * 9/5) + 32);

            const status = this._getTemperatureDescriptor(internalTemp);
            tempEl.innerHTML = `BODY: ${status} | ENV: ${ambientFah}°F`;

            // Update UI feedback for warning zones based on status
            switch(status) {
                case 'Freezing':
                case 'Burning':
                    tempEl.style.color = '#ff4444';
                    tempEl.style.animation = 'pulse 1s infinite';
                    break;
                case 'Cold':
                case 'Warm':
                    tempEl.style.color = '#ffaa00';
                    tempEl.style.animation = 'none';
                    break;
                default: // 'Fine'
                    tempEl.style.color = '#3fce29';
                    tempEl.style.animation = 'none';
                    break;
            }
        }

        const hungerEl = document.getElementById('hud-hunger');
        if (hungerEl) {
            hungerEl.innerText = `Hunger: ${Math.floor(this.player.hunger)}`;
        }

        const sleepEl = document.getElementById('hud-sleep');
        if (sleepEl) {
            sleepEl.innerText = `Energy: ${Math.floor(this.player.sleep)}`;
        }

        // Update weight display
        const weightEl = document.getElementById('hud-weight');
        if (weightEl) {
            weightEl.innerText = `Items: ${this.sessionData.inventory.length}`;
        }

        // Update fuel display
        const fuelEl = document.getElementById('hud-fuel');
        if (fuelEl) {
            fuelEl.innerText = `Fuel:${Math.max(0, Math.floor(this.mecha.fuel || 0))}`;
        }

        // Update ammo and HP
        this._updateHUDVitals();
        
        // Update conditional visibility and warnings
        this._updateHUDVisibility();
        this._updateBiomeWarnings();
        
        // Update Overworld-specific HUD elements
        if (this.currentState === this.STATES.OVERWORLD) {
            this._updateOverworldHUD();
        }
    }
    
    // Ensure equipped items are in inventory at startup
    _ensureEquippedItemsInInventory() {
        // Check if equipped gun is in inventory
        if (this.player.equippedGun && !this.sessionData.inventory.some(item => item.id === this.player.equippedGun.id)) {
            this.sessionData.inventory.push({
                id: this.player.equippedGun.id,
                name: this.player.equippedGun.name,
                type: 'weapon',
                value: this.player.equippedGun.value,
                _liveRef: this.player.equippedGun
            });
        }
        
        // Check if equipped melee is in inventory
        if (this.player.equippedMelee && !this.sessionData.inventory.some(item => item.id === this.player.equippedMelee.id)) {
            this.sessionData.inventory.push({
                id: this.player.equippedMelee.id,
                name: this.player.equippedMelee.name,
                type: 'melee',
                value: this.player.equippedMelee.value,
                _liveRef: this.player.equippedMelee
            });
        }
        
        // Check if equipped mech parts are in inventory
        if (this.mecha.chassis && !this.sessionData.inventory.some(item => item.id === this.mecha.chassis.id)) {
            this.sessionData.inventory.push({
                id: this.mecha.chassis.id,
                name: this.mecha.chassis.name,
                type: 'mech_part',
                partType: 'chassis',
                _liveRef: this.mecha.chassis
            });
        }
        
        if (this.mecha.engine && !this.sessionData.inventory.some(item => item.id === this.mecha.engine.id)) {
            this.sessionData.inventory.push({
                id: this.mecha.engine.id,
                name: this.mecha.engine.name,
                type: 'mech_part',
                partType: 'engine',
                _liveRef: this.mecha.engine
            });
        }
        
        this.mecha.legs.forEach(leg => {
            if (leg && !this.sessionData.inventory.some(item => item.id === leg.id)) {
                this.sessionData.inventory.push({
                    id: leg.id,
                    name: leg.name,
                    type: 'mech_part',
                    partType: 'leg',
                    _liveRef: leg
                });
            }
        });
        
        this.mecha.turrets.forEach(turret => {
            if (turret && !this.sessionData.inventory.some(item => item.id === turret.id)) {
                this.sessionData.inventory.push({
                    id: turret.id,
                    name: turret.name,
                    type: 'mech_part',
                    partType: 'turret',
                    _liveRef: turret
                });
            }
        });
    }
    
    // Update Overworld-specific HUD elements
    _updateOverworldHUD() {
        // Show overworld HUD container
        const overworldHud = document.getElementById('overworld-hud');
        const mechWarningContainer = document.getElementById('mech-warning-container');
        
        if (overworldHud) {
            overworldHud.style.display = 'block';
        }
        
        if (mechWarningContainer) {
            mechWarningContainer.style.display = 'block';
        }
        
        // Show current biome
        const biomeEl = document.getElementById('hud-biome');
        if (biomeEl) {
            const currentBiome = this.overworld.getBiomeAt(this.overworld.mapX, this.overworld.mapY);
            biomeEl.innerText = `Biome: ${currentBiome.replace('_', ' ')}`;
        }
        
        // Show coordinates
        const coordEl = document.getElementById('hud-coords');
        if (coordEl) {
            coordEl.innerText = `X: ${Math.floor(this.overworld.mapX)} Y: ${Math.floor(this.overworld.mapY)}`;
        }
        
        // Show travel distance
        const distEl = document.getElementById('hud-distance');
        if (distEl) {
            const distKm = Math.floor(this._travelDist / 1000);
            distEl.innerText = `Traveled: ${distKm}km`;
        }
        
        // Show mech abandonment warning if applicable
        const mechWarningEl = document.getElementById('mech-warning');
        if (mechWarningEl) {
            if (this.overworld.playerMechNode) {
                const dist = Math.hypot(this.player.x - this.overworld.playerMechNode.x, this.player.y - this.overworld.playerMechNode.y);
                const hoursLeft = Math.ceil((this.overworld.mechDeletionTime - this.overworld.mechAbandonTimer) / 3600);
                
                if (dist > this.overworld.mechAbandonDistance) {
                    mechWarningEl.innerText = `MECH AT RISK: ${hoursLeft}h until deletion`;
                    mechWarningEl.className = 'warning-danger';
                    mechWarningEl.style.display = 'block';
                } else {
                    mechWarningEl.style.display = 'none';
                }
            } else {
                mechWarningEl.style.display = 'none';
            }
        }
    }
    
    // Update conditional visibility of HUD elements
    _updateHUDVisibility() {
        // Hide fuel display when not in mech
        const fuelEl = document.getElementById('hud-fuel');
        if (fuelEl) {
            if (this.player.isMounted) {
                fuelEl.style.display = 'block';
                
                // Apply tiered warning system for fuel
                const fuel = this.mecha.fuel || 0;
                const maxFuel = this.mecha.engine?.stats?.maxFuel || 200;
                const fuelPercent = fuel / maxFuel;
                
                if (fuelPercent < 0.2) {
                    // Critical fuel warning
                    fuelEl.className = 'warning-danger';
                    fuelEl.style.borderColor = '#ff4444';
                } else if (fuelPercent < 0.5) {
                    // Low fuel warning
                    fuelEl.className = 'warning-low';
                    fuelEl.style.borderColor = '#ffaa00';
                } else {
                    // Normal fuel
                    fuelEl.className = '';
                    fuelEl.style.borderColor = '#333';
                }
            } else {
                fuelEl.style.display = 'none';
            }
        }
        
        // Hide weight display when inventory is empty
        const weightEl = document.getElementById('hud-weight');
        if (weightEl) {
            if (this.sessionData.inventory.length > 0) {
                weightEl.style.display = 'block';
            } else {
                weightEl.style.display = 'none';
            }
        }
        
        // Hide hunger/sleep when not in combat
        const hungerEl = document.getElementById('hud-hunger');
        const sleepEl = document.getElementById('hud-sleep');
        
        if (hungerEl && sleepEl) {
            if (this.inCombat()) {
                hungerEl.style.display = 'block';
                sleepEl.style.display = 'block';
                
                // Apply tiered warning system for hunger
                const hunger = this.player.hunger;
                if (hunger < 20) {
                    hungerEl.className = 'warning-danger';
                    hungerEl.style.color = '#ff4444';
                } else if (hunger < 40) {
                    hungerEl.className = 'warning-low';
                    hungerEl.style.color = '#ffaa00';
                } else {
                    hungerEl.className = '';
                    hungerEl.style.color = '#fff';
                }
                
                // Apply tiered warning system for sleep
                const sleep = this.player.sleep;
                if (sleep < 20) {
                    sleepEl.className = 'warning-danger';
                    sleepEl.style.color = '#ff4444';
                } else if (sleep < 40) {
                    sleepEl.className = 'warning-low';
                    sleepEl.style.color = '#ffaa00';
                } else {
                    sleepEl.className = '';
                    sleepEl.style.color = '#fff';
                }
            } else {
                hungerEl.style.display = 'none';
                sleepEl.style.display = 'none';
            }
        }
        
        // Apply tiered warning system for HP
        const hpEl = document.getElementById('hud-hp');
        if (hpEl) {
            const hp = Math.max(0, Math.ceil(this.player.hp));
            const maxHp = this.player.isMounted ? 200 : 100;
            const hpPercent = hp / maxHp;
            
            if (hpPercent < 0.2) {
                // Critical HP warning
                hpEl.className = 'warning-danger';
                hpEl.style.color = '#ff4444';
                hpEl.style.borderColor = '#ff4444';
            } else if (hpPercent < 0.5) {
                // Low HP warning
                hpEl.className = 'warning-low';
                hpEl.style.color = '#ffaa00';
                hpEl.style.borderColor = '#ffaa00';
            } else {
                // Normal HP
                hpEl.className = '';
                hpEl.style.color = '#3fce29';
                hpEl.style.borderColor = '#333';
            }
        }
    }
    _safePlaySound(methodName, ...args) {
        if (this.soundSystem && typeof this.soundSystem[methodName] === 'function') {
            this.soundSystem[methodName](...args);
        } else {
            console.warn(`SoundSystem: ${methodName} not found, skipping.`);
        }
    }
    // Update biome-specific warnings
    _updateBiomeWarnings() {
        const biomeType = this.battleMap.biomeType;
        const warningEl = document.getElementById('biome-warning');
        
        if (!warningEl) return;
        
        // Clear previous warnings
        warningEl.innerHTML = '';
        warningEl.style.display = 'none';
        
        // Check for biome-specific conditions
        if (biomeType === 'lava_fields') {
            // Check if player is in hot zone
            const inHotZone = this.battleMap.lavaPatches.some(lp => 
                Math.hypot(this.player.x - lp.x, this.player.y - lp.y) < lp.rx + 50
            );
            
            if (inHotZone) {
                warningEl.innerHTML = '<span style="color: #ff4444; font-weight: bold;">⚠ EXTREME HEAT</span><br>Move away from lava!';
                warningEl.style.display = 'block';
            }
        } else if (biomeType === 'nuclear_winter') {
            // Check if player is too cold
            if (this.player.internalTemp < 35) {
                warningEl.innerHTML = '<span style="color: #44ffff; font-weight: bold;">⚠ HYPOTHERMIA RISK</span><br>Find shelter or move!';
                warningEl.style.display = 'block';
            }
        } else if (biomeType === 'mountain') {
            // Check if player is at high altitude
            if (this.player.y < 200) {
                warningEl.innerHTML = '<span style="color: #888888; font-weight: bold;">⚠ HIGH ALTITUDE</span><br>Low oxygen levels';
                warningEl.style.display = 'block';
            }
        } else if (biomeType === 'forest') {
            // Check if visibility is low
            if (this.battleMap.weather?.type === 'fog') {
                warningEl.innerHTML = '<span style="color: #228822; font-weight: bold;">⚠ LOW VISIBILITY</span><br>Fog reduces sight';
                warningEl.style.display = 'block';
            }
        }
        
        // Check fuel warning
        if (this.player.isMounted && this.mecha.fuel < 50) {
            const fuelWarning = document.createElement('div');
            fuelWarning.innerHTML = '<span style="color: #ffaa00; font-weight: bold;">⚠ LOW FUEL</span><br>Find fuel source';
            warningEl.appendChild(fuelWarning);
            warningEl.style.display = 'block';
        }
    }
    
    updateHUDProximity() {
        const fuelEl = document.getElementById('hud-fuel');
        if (fuelEl) fuelEl.innerText = `Fuel:${Math.max(0, Math.floor(this.mecha.fuel || 0))}`;
        
        // Use the new prompt overlay system for E-key interactions
        const overlay = document.getElementById('prompt-overlay');
        const txt = document.getElementById('prompt-text');
        
        if (!overlay || !txt) return;
        
        // Clear old proximity overlay (legacy system)
        const oldOverlay = document.getElementById('prompt-overlay');
        if (oldOverlay) {
            oldOverlay.classList.add('hidden');
        }
        
        this._nearMecha = null;
        
        // Handle E-key prompt system
        if (this._closestInteractable) {
            const interactable = this._closestInteractable;
            let promptText = '';
            
            switch (interactable.type) {
                case 'pickup':
                    promptText = `E: Pickup ${interactable.name}`;
                    break;
                case 'building':
                    promptText = `E: Search ${interactable.name}`;
                    break;
                case 'mech':
                    if (interactable.object.isBroken) {
                        const hasFuel = interactable.object.fuel > 1;
                        promptText = `E: Harvest ${interactable.name}${hasFuel ? ' (fuel)' : ''}`;
                    } else {
                        promptText = `E: Enter ${interactable.name}`;
                    }
                    break;
            }
            
            txt.innerText = promptText;
            overlay.classList.remove('hidden');
        } else {
            overlay.classList.add('hidden');
        }
        
        // Handle mech proximity for X/G keys (legacy system)
        // Only show mech interaction prompts when player is on foot
        if (!this.player.isMounted) {
            let closest = null, minD = Infinity;
            for (const m of [this.mecha, ...this.abandonedMechas]) {
                const d = Math.hypot(this.player.x - m.x, this.player.y - m.y);
                if (d < 100 && d < minD) { minD = d; closest = m; }
            }
            
            if (closest) {
                const hasFuel = closest.isBroken && (closest.engine?.stats?.maxFuel || 0) > 0;
                txt.innerText = closest.isBroken ? `X:claim  G:harvest${hasFuel ? ' (fuel)' : ''}` : 'X:enter  G:garage';
                overlay.classList.remove('hidden');
                this._nearMecha = closest;
            }
        } else {
            // Player is in mech - only show fuel warning if out of fuel
            if (this.mecha.fuel <= 0) {
                txt.innerText = 'Out of fuel! X:dismount';
                overlay.classList.remove('hidden');
            }
        }
    }

    draw(){
        this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
        if(this.currentState===this.STATES.OVERWORLD){this.overworld.draw(this.ctx,this.canvas.width,this.canvas.height);}
        else if(this.currentState===this.STATES.BATTLEMAP){
            this.battleMap.draw(this.ctx,this.canvas.width,this.canvas.height,this.camera.x, this.camera.y);
            this.ctx.save(); this.ctx.translate(-this.camera.x, -this.camera.y);
            const ctx=this.ctx;
            const shadow=(x,y,hw,hh)=>{ctx.save();ctx.fillStyle='rgba(0,0,0,0.25)';const gy=y+hh,rx=hw*0.85,ry=Math.max(4,rx*0.18);ctx.beginPath();ctx.ellipse(x,gy,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore();};

            for(const am of this.abandonedMechas){shadow(am.x,am.y,(am.chassis?.width||am.width)/2,(am.chassis?.height||am.height)/2);am.draw(ctx);}
            shadow(this.mecha.x,this.mecha.y,(this.mecha.chassis?.width||this.mecha.width)/2,(this.mecha.chassis?.height||this.mecha.height)/2); this.mecha.draw(ctx);
            shadow(this.player.x,this.player.y,this.player.width/2,this.player.height/2); this.player.draw(ctx);

            for(const e of this.battleMap.enemies)e.draw(ctx);
            for(const em of this.battleMap.enemyMechs){shadow(em.x,em.y,(em.mecha.chassis?.width||em.width)/2,(em.mecha.chassis?.height||em.height)/2);em.draw(ctx);}
            for(const d of this.battleMap.drones)d.draw(ctx);

            if(this._nearMecha)drawProximityArrow(ctx,this._nearMecha.x,this._nearMecha.y);
            this._drawProjectiles(ctx); this._drawExplosionsVisual(ctx);
            this.ctx.restore();
        }
        
        let hour = this.environmentSystems.clock.time.hour + this.environmentSystems.clock.time.minute/60;
        let sunProgress = Math.cos((hour / 24) * Math.PI * 2); 
        let darkness = Math.max(0, sunProgress * 0.75);
        
        // Fix: Ensure darkness is properly bounded and doesn't get stuck
        darkness = Math.min(1.0, Math.max(0.0, darkness));
        
        this.ctx.fillStyle = `rgba(5, 10, 30, ${darkness})`;
        this.ctx.fillRect(0,0,this.canvas.width, this.canvas.height);
    }

    _drawProjectiles(ctx){
        // Draw all active projectiles with trails
        for(const p of this.battleMap.projectiles){
            ctx.save();
            ctx.translate(p.x, p.y);
            
            // Draw projectile body
            ctx.fillStyle = p.visual?.color || '#ffff00';
            ctx.shadowBlur = p.visual?.glow || 4;
            ctx.shadowColor = p.visual?.color || '#ffff00';
            
            if(p.visual?.shape === 'rocket') {
                ctx.rotate(Math.atan2(p.vy, p.vx));
                ctx.fillRect(-6, -3, 12, 6);
                ctx.fillStyle = '#ff6600';
                ctx.fillRect(-8, -2, 4, 4); // rocket engine
            } else if(p.visual?.shape === 'laser') {
                ctx.rotate(Math.atan2(p.vy, p.vx));
                ctx.fillRect(-8, -1, 16, 2);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // Draw trail
            if(p.trail && p.trail.length > 1) {
                ctx.strokeStyle = p.visual?.color || '#ffff00';
                ctx.globalAlpha = 0.5;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                for(let i = 1; i < p.trail.length; i++) {
                    ctx.lineTo(p.trail[i].x - p.x, p.trail[i].y - p.y);
                }
                ctx.stroke();
            }
            
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    }

    _drawExplosionsVisual(ctx){ 
        for(const e of (this.battleMap.explosions||[])){
            const t = 1 - (e.life / e.maxLife);
            const r = e.radius * t;
            
            ctx.save();
            ctx.globalAlpha = (1 - t) * 0.82;
            ctx.fillStyle = e.color;
            ctx.shadowBlur = 24;
            ctx.shadowColor = e.color;
            
            // Draw main explosion
            ctx.beginPath();
            ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw inner core
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(e.x, e.y, r * 0.45, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw shockwave ring
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(e.x, e.y, r * 0.8, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    }
}

// Utility functions for performance
function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function lerp(start, end, t) {
    return start + (end - start) * t;
}

function distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
}

// Enable thermal debugging for testing
window.DEBUG_THERMAL = false;

// Check if the page is already fully loaded
if (document.readyState === 'complete') {
    window.game = new GameEngine();
    window.game.start();
} else {
    window.addEventListener('load', () => {
        window.game = new GameEngine();
        window.game.start();
    });
}
