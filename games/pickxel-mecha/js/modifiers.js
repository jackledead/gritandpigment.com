// js/modifiers.js
// Modifier System - Universal item enhancement system

import { MODIFIERS } from './registry.js';

// Effect type mappings for dynamic descriptions
const EFFECT_TYPE_NAMES = {
    // Clothing effects
    armor: "armor",
    impactResistance: "impact resistance",
    visibility: "visibility",
    durability: "durability",
    heatDissipation: "heat dissipation",
    coldInsulation: "cold insulation",
    heatInsulation: "heat insulation",
    wetResistance: "wet resistance",
    breathability: "breathability",
    nightVisibility: "night visibility",
    detectionRange: "detection range",
    insulation: "insulation",
    ammoCapacity: "ammo capacity",
    noiseReduction: "noise reduction",
    
    // Weapon effects
    damage: "damage",
    noise: "noise",
    accuracy: "accuracy",
    ammoCapacity: "ammo capacity",
    reloadTime: "reload time",
    spread: "spread",
    fireRate: "fire rate",
    heatGeneration: "heat generation",
    reliability: "reliability",
    
    // Mech part effects
    speed: "speed",
    fuelConsumption: "fuel consumption",
    weight: "weight",
    fireRate: "fire rate",
    heatGeneration: "heat generation",
    noise: "noise",
    durability: "durability",
    heatDissipation: "heat dissipation",
    powerOutput: "power output",
    radiationLeak: "radiation leak",
    processingSpeed: "processing speed",
    powerDraw: "power draw",
    recoil: "recoil",
    
    // Consumable effects
    nutrition: "nutrition",
    energy: "energy",
    healing: "healing",
    weight: "weight",
    effect: "effect",
    duration: "duration",
    immediateEffect: "immediate effect",
    allStats: "all stats",
    cost: "cost",
    shelfLife: "shelf life",
    
    // New effect types
    hunger_restoration: "hunger restoration",
    thirst_restoration: "thirst restoration", 
    energy_restoration: "energy restoration",
    consumable_speed: "consumption speed",
    condition_degradation: "condition degradation"
};

// Generate dynamic description for a modifier
function generateModifierDescription(modifier) {
    if (!modifier.effects || modifier.effects.length === 0) {
        return "No effects";
    }
    
    const effectDescriptions = modifier.effects.map(effect => {
        const type = EFFECT_TYPE_NAMES[effect.type] || effect.type;
        const value = effect.value;
        const operation = effect.operation || "add";
        
        let description = "";
        
        if (operation === "multiply") {
            // For multiply operations, convert to percentage
            const percentage = Math.round(value * 100);
            if (value > 0) {
                description = `+${percentage}% ${type}`;
            } else {
                description = `${percentage}% ${type}`;
            }
        } else if (operation === "add") {
            if (value > 0) {
                description = `+${value} ${type}`;
            } else {
                description = `${value} ${type}`;
            }
        } else if (operation === "subtract") {
            if (value > 0) {
                description = `-${value} ${type}`;
            } else {
                description = `+${Math.abs(value)} ${type}`;
            }
        }
        
        return description;
    });
    
    if (effectDescriptions.length === 1) {
        return effectDescriptions[0];
    } else if (effectDescriptions.length === 2) {
        return `${effectDescriptions[0]} and ${effectDescriptions[1]}`;
    } else {
        const lastEffect = effectDescriptions.pop();
        return `${effectDescriptions.join(", ")}, and ${lastEffect}`;
    }
}

/**
 * Base Modifier class - represents an enhancement that can be applied to items
 */
class Modifier {
    constructor(id, name, rarity, effects) {
        this.id = id;
        this.name = name;
        this.rarity = rarity;
        this.effects = effects;
        this.condition = 100; // Modifiers degrade over time
        this.applied = false;
    }

    /**
     * Get dynamic description based on effects
     */
    getDescription() {
        return generateModifierDescription(this);
    }

    /**
     * Get the current effectiveness multiplier based on condition
     */
    getEffectiveness() {
        return Math.max(0.1, this.condition / 100);
    }

    /**
     * Apply this modifier to an item
     */
    applyTo(item) {
        if (this.applied) return false;
        
        // Store original values for removal
        this.originalValues = {};
        
        // Apply effects based on modifier type
        for (const [stat, value] of Object.entries(this.effects)) {
            if (item[stat] !== undefined) {
                this.originalValues[stat] = item[stat];
                item[stat] = this.calculateModifiedValue(item[stat], value);
            }
        }
        
        this.applied = true;
        return true;
    }

    /**
     * Remove this modifier from an item
     */
    removeFrom(item) {
        if (!this.applied) return false;
        
        // Restore original values
        for (const [stat, originalValue] of Object.entries(this.originalValues)) {
            item[stat] = originalValue;
        }
        
        this.applied = false;
        return true;
    }

    /**
     * Calculate the modified value based on the effect type
     */
    calculateModifiedValue(baseValue, effectValue) {
        // Handle percentage effects (values between -1 and 1)
        if (typeof effectValue === 'number' && effectValue >= -1 && effectValue <= 1) {
            return baseValue * (1 + effectValue * this.getEffectiveness());
        }
        
        // Handle absolute effects
        return baseValue + (effectValue * this.getEffectiveness());
    }

    /**
     * Degrade the modifier over time
     */
    degrade(amount = 1) {
        this.condition = Math.max(0, this.condition - amount);
        if (this.condition <= 0) {
            this.condition = 0;
            return true; // Modifier is broken
        }
        return false;
    }

    /**
     * Repair the modifier
     */
    repair(amount = 10) {
        this.condition = Math.min(100, this.condition + amount);
    }
}

/**
 * Clothing Modifier - enhances clothing items
 */
class ClothingModifier extends Modifier {
    constructor(data) {
        super(data.id, data.name, data.rarity, data.effects);
        this.type = 'clothing';
    }

    applyTo(item) {
        if (item.type !== 'clothing') return false;
        return super.applyTo(item);
    }
}

/**
 * Weapon Modifier - enhances weapon items
 */
class WeaponModifier extends Modifier {
    constructor(data) {
        super(data.id, data.name, data.rarity, data.effects);
        this.type = 'weapon';
    }

    applyTo(item) {
        if (item.type !== 'weapon') return false;
        return super.applyTo(item);
    }
}

/**
 * Mech Part Modifier - enhances mech components
 */
class MechPartModifier extends Modifier {
    constructor(data) {
        super(data.id, data.name, data.rarity, data.effects);
        this.type = 'mech_part';
    }

    applyTo(item) {
        if (item.partCategory === undefined) return false;
        return super.applyTo(item);
    }
}

/**
 * Consumable Modifier - enhances consumable items
 */
class ConsumableModifier extends Modifier {
    constructor(data) {
        super(data.id, data.name, data.rarity, data.effects);
        this.type = 'consumable';
    }

    applyTo(item) {
        if (item.type !== 'consumable') return false;
        return super.applyTo(item);
    }
}

/**
 * Modifier Factory - creates modifiers from registry data
 */
class ModifierFactory {
    static createModifier(type, modifierData) {
        switch (type) {
            case 'clothing':
                return new ClothingModifier(modifierData);
            case 'weapon':
                return new WeaponModifier(modifierData);
            case 'mech_part':
                return new MechPartModifier(modifierData);
            case 'consumable':
                return new ConsumableModifier(modifierData);
            default:
                return new Modifier(modifierData.id, modifierData.name, modifierData.rarity, modifierData.effects);
        }
    }

    static getRandomModifier(type, rarity = null) {
        const modifiers = MODIFIERS[type] || [];
        
        // Filter by rarity if specified
        let availableModifiers = modifiers;
        if (rarity) {
            availableModifiers = modifiers.filter(m => m.rarity === rarity);
        }
        
        if (availableModifiers.length === 0) {
            return null;
        }
        
        const randomIndex = Math.floor(Math.random() * availableModifiers.length);
        return this.createModifier(type, availableModifiers[randomIndex]);
    }
}

/**
 * Modifier Manager - handles modifier application and effects
 */
class ModifierManager {
    constructor() {
        this.itemModifiers = new Map(); // item.id -> Array of modifiers
    }

    /**
     * Apply a modifier to an item
     */
    static applyModifier(item, modifier) {
        if (!modifier.applyTo(item)) {
            return false;
        }

        // For static method, we need to store modifiers globally
        if (!window._globalModifierStorage) {
            window._globalModifierStorage = new Map();
        }

        if (!window._globalModifierStorage.has(item.id)) {
            window._globalModifierStorage.set(item.id, []);
        }
        
        window._globalModifierStorage.get(item.id).push(modifier);
        return true;
    }

    /**
     * Remove a modifier from an item
     */
    removeModifier(item, modifier) {
        if (!modifier.removeFrom(item)) {
            return false;
        }

        if (this.itemModifiers.has(item.id)) {
            const modifiers = this.itemModifiers.get(item.id);
            const index = modifiers.indexOf(modifier);
            if (index > -1) {
                modifiers.splice(index, 1);
            }
        }
        return true;
    }

    /**
     * Get all modifiers applied to an item
     */
    getModifiers(item) {
        return this.itemModifiers.get(item.id) || [];
    }

    /**
     * Get all modifiers of a specific type applied to an item
     */
    getModifiersByType(item, type) {
        const modifiers = this.getModifiers(item);
        return modifiers.filter(m => m.type === type);
    }

    /**
     * Update modifier conditions (degradation over time)
     */
    updateModifiers(deltaTime) {
        for (const [itemId, modifiers] of this.itemModifiers) {
            for (let i = modifiers.length - 1; i >= 0; i--) {
                const modifier = modifiers[i];
                
                // Degrade modifier based on time and usage
                const degradeAmount = deltaTime * 0.1; // Slow degradation
                if (modifier.degrade(degradeAmount)) {
                    // Modifier is broken, remove it
                    this.removeModifierById(itemId, modifier);
                }
            }
        }
    }

    /**
     * Remove a specific modifier by ID from an item
     */
    removeModifierById(itemId, modifier) {
        if (this.itemModifiers.has(itemId)) {
            const modifiers = this.itemModifiers.get(itemId);
            const index = modifiers.indexOf(modifier);
            if (index > -1) {
                modifiers.splice(index, 1);
                modifier.removeFrom({ id: itemId }); // Remove from any item
            }
        }
    }

    /**
     * Repair all modifiers on an item
     */
    repairItemModifiers(item, repairAmount = 10) {
        const modifiers = this.getModifiers(item);
        modifiers.forEach(modifier => modifier.repair(repairAmount));
    }

    /**
     * Get the total effect of all modifiers on a specific stat
     */
    getTotalEffect(item, statName) {
        const modifiers = this.getModifiers(item);
        let totalEffect = 0;
        
        modifiers.forEach(modifier => {
            if (modifier.effects[statName] !== undefined) {
                const effectValue = modifier.effects[statName];
                const effectiveness = modifier.getEffectiveness();
                
                // Handle percentage effects
                if (typeof effectValue === 'number' && effectValue >= -1 && effectValue <= 1) {
                    totalEffect += effectValue * effectiveness;
                } else {
                    // Handle absolute effects
                    totalEffect += effectValue * effectiveness;
                }
            }
        });
        
        return totalEffect;
    }

    /**
     * Apply effects from all modifiers on a specific stat (static method)
     */
    static applyEffects(item, statName, baseValue) {
        if (!window._globalModifierStorage) {
            return baseValue;
        }

        const modifiers = window._globalModifierStorage.get(item.id) || [];
        let totalEffect = 0;
        
        modifiers.forEach(modifier => {
            if (modifier.effects && modifier.effects[statName] !== undefined) {
                const effectValue = modifier.effects[statName];
                const effectiveness = modifier.getEffectiveness ? modifier.getEffectiveness() : 1;
                
                // Handle percentage effects (values between -1 and 1)
                if (typeof effectValue === 'number' && effectValue >= -1 && effectValue <= 1) {
                    totalEffect += effectValue * effectiveness;
                } else {
                    // Handle absolute effects
                    totalEffect += effectValue * effectiveness;
                }
            }
        });
        
        // Apply the total effect to the base value
        return baseValue + (baseValue * totalEffect);
    }
}

// Export classes for use in other modules
export {
    Modifier,
    ClothingModifier,
    WeaponModifier,
    MechPartModifier,
    ConsumableModifier,
    ModifierFactory,
    ModifierManager
};

// Export to global scope for dynamically loaded files
window.Modifier = Modifier;
window.ClothingModifier = ClothingModifier;
window.WeaponModifier = WeaponModifier;
window.MechPartModifier = MechPartModifier;
window.ConsumableModifier = ConsumableModifier;
window.ModifierFactory = ModifierFactory;
window.ModifierManager = ModifierManager;