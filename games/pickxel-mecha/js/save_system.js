// js/save_system.js
// Comprehensive Save System with Full Engine State Capture and Class Hydration

// Import required classes to fix ES6 module compatibility
import { Weapon, Melee, Clothing, Consumable, MechaPart } from './items.js';
import { Player, Mecha, HumanEnemy, EnemyMech, Drone, Bunny, Boar, Deer, WildAnimal } from './entities.js';
import { ProcGen } from './procgen.js';

// Initialize the Type Map and Class Registry for Save System Hydration
// This is done here to ensure all classes in items.js and entities.js are loaded
window.REGISTRY.TYPE_MAP = {
    'weapon': Weapon,
    'melee': Melee,
    'clothing': Clothing,
    'consumable': Consumable,
    'part': function(item) {
        // For mech parts, determine the specific class based on partCategory
        // ❗❗❗ THE FIX IS HERE - Explicitly handle Turrets ❗❗❗
        if (item.partCategory === 'turret') {
            return new Turret(item);
        }
        // Fallback for all other mech parts
        if (item.partCategory) {
            return new MechaPart(item.id, item.name, item.value, item.partCategory, item.stats);
        }
        return item; // Fallback for non-parts
    }
};

window.REGISTRY.CLASSES = {
    Weapon: Weapon,
    Melee: Melee,
    Clothing: Clothing,
    Consumable: Consumable,
    Chassis: MechaPart, // Use MechaPart for all mech parts
    Engine: MechaPart,
    Leg: MechaPart,
    Turret: MechaPart,
    Arm: MechaPart,
    Plating: MechaPart,
    EngineMod: MechaPart,
    Player: Player,
    Mecha: Mecha,
    HumanEnemy: HumanEnemy,
    EnemyMech: EnemyMech,
    Drone: Drone,
    Bunny: Bunny,
    Boar: Boar,
    Deer: Deer,
    WildAnimal: WildAnimal
};

export class SaveSystem {
    // ── SAVE: Capture Complete Engine State ────────────────────────────────────
    static generateSaveCode(game) {
        if (!game) {
            console.error("SaveSystem.generateSaveCode: No game instance provided");
            return null;
        }

        // 1. Capture Meta Information
        const meta = {
            version: "0.0.4g",
            saveTime: Date.now(),
            seed: game.sessionData.seed
        };

        // 2. Capture Chronology (Time System)
        const chronology = {
            day: game.environmentSystems.clock.time.day,
            hour: game.environmentSystems.clock.time.hour,
            minute: game.environmentSystems.clock.time.minute,
            season: game.environmentSystems.clock.season
        };

        // 3. Capture Geography (Overworld State)
        const geography = {
            mapX: game.overworld.mapX,
            mapY: game.overworld.mapY,
            currentState: game.currentState,
            playerMechNode: game.overworld.playerMechNode ? {
                x: game.overworld.playerMechNode.x,
                y: game.overworld.playerMechNode.y,
                active: true
            } : null
        };

        // 4. Capture Player State (Vitals & Equipment)
        const player = {
            vitals: {
                hp: game.player.hp,
                hunger: game.player.hunger,
                sleep: game.player.sleep,
                internalTemp: game.player.internalTemp,
                credits: game.player.credits,
                ammo: game.player.ammo
            },
            equipment: {
                gun: this._serializeEquipment(game.player.equippedGun),
                melee: this._serializeEquipment(game.player.equippedMelee),
                clothing: this._serializeClothingSlots(game.player.clothing)
            }
        };

        // 5. Capture Mecha State
        const mecha = {
            fuel: game.mecha.fuel,
            isBroken: game.mecha.isBroken,
            chassis: this._serializeMechPart(game.mecha.chassis),
            engine: this._serializeMechPart(game.mecha.engine),
            legs: game.mecha.legs.map(leg => this._serializeMechPart(leg)),
            turretSlots: game.mecha.turretSlots.map(turret => this._serializeMechPart(turret))
        };

        // 6. Capture Inventory (All Items)
        const inventory = game.sessionData.inventory.map(item => this._serializeItem(item));

        // 7. Assemble Complete Save State
        const saveState = {
            meta,
            chronology,
            geography,
            player,
            mecha,
            inventory
        };

        // 8. Serialize with Circular Reference Prevention
        const jsonString = JSON.stringify(saveState, this._replacer);
        const encodedString = btoa(jsonString);
        
        return encodedString;
    }

    // ── LOAD: Restore Complete Engine State with Class Hydration ───────────────
    static loadSaveCode(encodedString) {
        try {
            const jsonString = atob(encodedString);
            const saveState = JSON.parse(jsonString);
            
            // Validate save format
            if (!saveState.meta || !saveState.player || !saveState.mecha) {
                throw new Error("Invalid save format");
            }

            // Hydrate all items with proper class instances
            saveState.inventory = saveState.inventory.map(item => this._hydrateItem(item));
            
            // Hydrate player equipment
            saveState.player.equipment.gun = this._hydrateItem(saveState.player.equipment.gun);
            saveState.player.equipment.melee = this._hydrateItem(saveState.player.equipment.melee);
            saveState.player.equipment.clothing = this._hydrateClothingSlots(saveState.player.equipment.clothing);

            // Hydrate mecha parts
            saveState.mecha.chassis = this._hydrateItem(saveState.mecha.chassis);
            saveState.mecha.engine = this._hydrateItem(saveState.mecha.engine);
            saveState.mecha.legs = saveState.mecha.legs.map(leg => this._hydrateItem(leg));
            saveState.mecha.turretSlots = saveState.mecha.turretSlots.map(turret => this._hydrateItem(turret));

            return saveState;
        } catch (e) {
            console.error("Invalid save code.", e);
            alert("Corrupted or invalid save code.");
            return null;
        }
    }

    // ── SERIALIZATION HELPERS ──────────────────────────────────────────────────
    
    // Serialize individual items, handling different types
    static _serializeItem(item) {
        if (!item) return null;

        // Handle Clothing items with ClothingUtils
        if (item.type === 'clothing' && window.ClothingUtils) {
            return window.ClothingUtils.serializeClothing(item);
        }

        // Handle Weapon/Melee items
        if (item.type === 'weapon' || item.type === 'melee') {
            return {
                id: item.id,
                name: item.name,
                type: item.type,
                value: item.value,
                weight: item.weight || 0,
                _isWeapon: true, // Marker for proper hydration
                ...this._extractWeaponData(item)
            };
        }

        // Handle Consumables
        if (item.type === 'consumable') {
            return {
                id: item.id,
                name: item.name,
                type: 'consumable',
                value: item.value,
                nutrition: item.nutrition || 0,
                energy: item.energy || 0,
                healing: item.healing || 0,
                weight: item.weight || 0
            };
        }

        // Handle Mech Parts
        if (item.partCategory) {
            return this._serializeMechPart(item);
        }

        // Default fallback
        return {
            id: item.id || Math.random().toString(36).substr(2, 9),
            name: item.name || 'Unknown Item',
            type: item.type || 'misc',
            value: item.value || 0,
            weight: item.weight || 0
        };
    }

    // Serialize mech parts with their specific data
    static _serializeMechPart(part) {
        if (!part) return null;

        const baseData = {
            id: part.id,
            name: part.name,
            type: 'part',
            partCategory: part.partCategory,
            value: part.value,
            condition: part.condition || 100,
            weight: part.weight || 0
        };

        // Add specific data based on part type
        switch (part.partCategory) {
            case 'chassis':
                return {
                    ...baseData,
                    cls: part.cls,
                    width: part.width,
                    height: part.height,
                    armor: part.armor,
                    legSlots: part.legSlots,
                    turretSlots: part.turretSlots,
                    armSlots: part.armSlots,
                    platingSlots: part.platingSlots
                };
            case 'engine':
                return {
                    ...baseData,
                    stats: part.stats
                };
            case 'leg':
                return {
                    ...baseData,
                    stats: part.stats
                };
            case 'turret':
                return {
                    ...baseData,
                    element: part.element,
                    damage: part.damage,
                    fireRate: part.fireRate,
                    fireMode: part.fireMode,
                    projectileCount: part.projectileCount,
                    spread: part.spread,
                    speed: part.speed
                };
            default:
                return baseData;
        }
    }

    // Serialize equipment (weapons/melee)
    static _serializeEquipment(item) {
        if (!item) return null;
        
        return {
            id: item.id,
            name: item.name,
            type: item.type,
            value: item.value,
            weight: item.weight || 0,
            _isEquipment: true,
            ...this._extractWeaponData(item)
        };
    }

    // Extract weapon-specific data
    static _extractWeaponData(item) {
        if (!item) return {};
        
        return {
            damage: item.damage,
            fireRate: item.fireRate,
            fireMode: item.fireMode,
            projectileCount: item.projectileCount,
            spread: item.spread,
            speed: item.speed,
            ammoCost: item.ammoCost,
            ammoType: item.ammoType,
            element: item.element,
            weaponSubtype: item.weaponSubtype,
            edgePenalty: item.edgePenalty,
            noise: item.noise
        };
    }

    // Serialize clothing slots
    static _serializeClothingSlots(clothing) {
        const slots = {};
        for (const slot in clothing) {
            if (clothing[slot]) {
                slots[slot] = this._serializeItem(clothing[slot]);
            }
        }
        return slots;
    }

    // ── HYDRATION HELPERS ──────────────────────────────────────────────────────
    
    // Hydrate individual items back to class instances
    static _hydrateItem(item) {
        if (!item) return null;

        // Handle Clothing items
        if (item.type === 'clothing') {
            if (window.ClothingUtils) {
                return window.ClothingUtils.deserializeClothing(item);
            } else {
                return new window.REGISTRY.CLASSES.Clothing(item);
            }
        }

        // Handle Weapons/Melee
        if (item.type === 'weapon' || item.type === 'melee') {
            const Constructor = window.REGISTRY.TYPE_MAP[item.type];
            if (Constructor) {
                return new Constructor(item);
            }
        }

        // Handle Consumables
        if (item.type === 'consumable') {
            return new window.REGISTRY.CLASSES.Consumable(item.id, item.name, item.value, item.nutrition, item.energy, item.healing);
        }

        // Handle Mech Parts
        if (item.type === 'part' && item.partCategory) {
            const Constructor = window.REGISTRY.TYPE_MAP['part'];
            if (Constructor && typeof Constructor === 'function') {
                return Constructor(item);
            }
        }

        // Return as-is for unknown types
        return item;
    }

    // Hydrate clothing slots
    static _hydrateClothingSlots(clothingSlots) {
        const slots = { head: null, torso: null, legs: null, feet: null };
        
        for (const slot in clothingSlots) {
            if (clothingSlots[slot]) {
                slots[slot] = this._hydrateItem(clothingSlots[slot]);
            }
        }
        
        return slots;
    }

    // ── CIRCULAR REFERENCE PREVENTION ──────────────────────────────────────────
    
    // Replacer function to prevent circular references during JSON.stringify
    static _replacer(key, value) {
        // Skip circular references and functions
        if (key === '_liveRef' || key === 'sprite' || key === 'parent' || key === 'canvas' || key === 'ctx') {
            return undefined;
        }
        
        // Skip functions
        if (typeof value === 'function') {
            return undefined;
        }
        
        // Skip canvas elements
        if (value instanceof HTMLCanvasElement) {
            return undefined;
        }
        
        return value;
    }

    // ── ENGINE STATE RESTORATION ───────────────────────────────────────────────
    
    // Restore complete game state from loaded save
    static restoreGameState(game, saveState) {
        if (!game || !saveState) {
            console.error("SaveSystem.restoreGameState: Invalid parameters");
            return false;
        }

        try {
            // 1. Restore Time System
            game.environmentSystems.clock.time.day = saveState.chronology.day;
            game.environmentSystems.clock.time.hour = saveState.chronology.hour;
            game.environmentSystems.clock.time.minute = saveState.chronology.minute;
            game.environmentSystems.clock.season = saveState.chronology.season;

            // 2. Restore Geography
            game.overworld.mapX = saveState.geography.mapX;
            game.overworld.mapY = saveState.geography.mapY;
            game.currentState = saveState.geography.currentState;
            
            // Restore abandoned mech node
            if (saveState.geography.playerMechNode) {
                game.overworld.playerMechNode = saveState.geography.playerMechNode;
            } else {
                game.overworld.playerMechNode = null;
            }

            // 3. Restore Player Vitals
            game.player.hp = saveState.player.vitals.hp;
            game.player.hunger = saveState.player.vitals.hunger;
            game.player.sleep = saveState.player.vitals.sleep;
            game.player.internalTemp = saveState.player.vitals.internalTemp;
            game.player.credits = saveState.player.vitals.credits;
            game.player.ammo = saveState.player.vitals.ammo;

            // 4. Restore Player Equipment
            game.player.equippedGun = saveState.player.equipment.gun;
            game.player.equippedMelee = saveState.player.equipment.melee;
            game.player.clothing = saveState.player.equipment.clothing;

            // 5. Restore Mecha State
            game.mecha.fuel = saveState.mecha.fuel;
            game.mecha.isBroken = saveState.mecha.isBroken;
            game.mecha.chassis = saveState.mecha.chassis;
            game.mecha.engine = saveState.mecha.engine;
            game.mecha.legs = saveState.mecha.legs.filter(leg => leg !== null);
            game.mecha.turretSlots = saveState.mecha.turretSlots;

            // 6. Restore Inventory
            game.sessionData.inventory = saveState.inventory;
            game.sessionData.seed = saveState.meta.seed;

            // 7. Ensure equipped items are in inventory
            this._ensureEquippedItemsInInventory(game);

            // 8. Update HUD to reflect restored state
            game._updateHUDVitals();
            game._refreshGunHUD();

            return true;
        } catch (e) {
            console.error("Failed to restore game state:", e);
            return false;
        }
    }

    // Ensure equipped items are properly tracked in inventory
    static _ensureEquippedItemsInInventory(game) {
        const inventory = game.sessionData.inventory;
        
        // Check gun
        if (game.player.equippedGun) {
            const exists = inventory.some(item => item.id === game.player.equippedGun.id);
            if (!exists) {
                inventory.push(game.player.equippedGun);
            }
        }
        
        // Check melee
        if (game.player.equippedMelee) {
            const exists = inventory.some(item => item.id === game.player.equippedMelee.id);
            if (!exists) {
                inventory.push(game.player.equippedMelee);
            }
        }
        
        // Check clothing
        for (const slot in game.player.clothing) {
            if (game.player.clothing[slot]) {
                const exists = inventory.some(item => item.id === game.player.clothing[slot].id);
                if (!exists) {
                    inventory.push(game.player.clothing[slot]);
                }
            }
        }
    }
}

window.SaveSystem = SaveSystem;

// ── UI BINDINGS ───────────────────────────────────────────────────────────────
document.getElementById('btn-generate-save').addEventListener('click', () => {
    if (window.game) {
        const code = SaveSystem.generateSaveCode(window.game);
        if (code) {
            document.getElementById('save-code-box').value = code;
            // Show success message
            const el = document.getElementById('combat-warning');
            el.style.display = 'block';
            el.style.borderColor = '#3fce29';
            el.style.color = '#3fce29';
            el.textContent = "Save code generated successfully!";
            setTimeout(() => el.style.display = 'none', 3000);
        } else {
            alert("Failed to generate save code. Please try again.");
        }
    } else {
        alert("No active game session found.");
    }
});

document.getElementById('btn-load-save').addEventListener('click', () => {
    const code = document.getElementById('save-code-box').value.trim();
    
    if (!code) {
        alert("Please enter a save code to load.");
        return;
    }
    
    const loadedData = SaveSystem.loadSaveCode(code);
    
    if (loadedData && window.game) {
        // Restore the complete game state
        const success = SaveSystem.restoreGameState(window.game, loadedData);
        
        if (success) {
            // Show success message
            const el = document.getElementById('combat-warning');
            el.style.display = 'block';
            el.style.borderColor = '#3fce29';
            el.style.color = '#3fce29';
            el.textContent = "Game loaded successfully! Welcome back.";
            setTimeout(() => el.style.display = 'none', 3000);
            
            // Close the modal
            document.getElementById('modal-container').classList.add('hidden');
            window.gamePaused = false;
        } else {
            alert("Failed to restore game state. The save file may be corrupted.");
        }
    } else {
        alert("Invalid save code. Please check the code and try again.");
    }
});
