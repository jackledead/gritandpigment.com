// js/clothing_utils.js
// Utility functions for handling clothing items and ensuring proper Clothing class instances

export class ClothingUtils {
    /**
     * Converts a plain object to a proper Clothing instance
     * @param {Object} obj - Plain object with clothing properties
     * @returns {Clothing} - Proper Clothing instance
     */
    static createClothingFromObject(obj) {
        if (!obj) return null;
        
        // If it's already a Clothing instance, return it
        if (obj instanceof Clothing) {
            return obj;
        }
        
        // If it has the required methods, it's already a proper instance
        if (typeof obj.getEffectiveInsulation === 'function' && 
            typeof obj.getEffectiveArmor === 'function') {
            return obj;
        }
        
        // Create a new Clothing instance from the plain object
        const clothingData = {
            id: obj.id || 'cloth_' + Math.random().toString(36).substr(2, 9),
            name: obj.name || 'Unknown Clothing',
            value: obj.value || 0,
            weight: obj.weight || 0,
            slot: obj.slot || 'torso',
            cold_insulation: obj.cold_insulation !== undefined ? obj.cold_insulation : (obj.insulation || 0),
            heat_insulation: obj.heat_insulation || 0,
            armor: obj.armor || 0,
            speedMod: obj.speedMod || 0,
            condition: obj.condition || 100,
            hue: obj.hue || 0
        };
        
        return new window.Clothing(clothingData);
    }
    
    /**
     * Validates if an object is a proper Clothing instance
     * @param {Object} obj - Object to validate
     * @returns {boolean} - True if it's a proper Clothing instance
     */
    static isValidClothing(obj) {
        if (!obj) return false;
        if (obj instanceof Clothing) return true;
        
        // Check if it has the required methods
        return typeof obj.getEffectiveInsulation === 'function' && 
               typeof obj.getEffectiveArmor === 'function' &&
               typeof obj.getConditionMultiplier === 'function';
    }
    
    /**
     * Safely gets effective insulation from a clothing item
     * @param {Object} clothing - Clothing item (plain object or Clothing instance)
     * @returns {number} - Effective insulation value
     */
    static getEffectiveColdInsulation(clothing) {
        if (!clothing) return 0;
        if (this.isValidClothing(clothing)) {
            if (typeof clothing.getEffectiveColdInsulation === 'function') return clothing.getEffectiveColdInsulation();
            if (typeof clothing.getEffectiveInsulation === 'function') return clothing.getEffectiveInsulation();
        }
        const conditionMultiplier = Math.max(0.1, (clothing.condition || 100) / 100);
        return (clothing.cold_insulation !== undefined ? clothing.cold_insulation : (clothing.insulation || 0)) * conditionMultiplier;
    }
    
    static getEffectiveHeatInsulation(clothing) {
        if (!clothing) return 0;
        if (this.isValidClothing(clothing) && typeof clothing.getEffectiveHeatInsulation === 'function') {
            return clothing.getEffectiveHeatInsulation();
        }
        const conditionMultiplier = Math.max(0.1, (clothing.condition || 100) / 100);
        return (clothing.heat_insulation || 0) * conditionMultiplier;
    }

    static getEffectiveInsulation(clothing) {
        return this.getEffectiveColdInsulation(clothing);
    }
    
    /**
     * Safely gets effective armor from a clothing item
     * @param {Object} clothing - Clothing item (plain object or Clothing instance)
     * @returns {number} - Effective armor value
     */
    static getEffectiveArmor(clothing) {
        if (!clothing) return 0;
        
        // If it's a proper Clothing instance, use the method
        if (this.isValidClothing(clothing)) {
            return clothing.getEffectiveArmor();
        }
        
        // Fallback for plain objects - calculate manually
        const conditionMultiplier = Math.max(0.1, (clothing.condition || 100) / 100);
        return (clothing.armor || 0) * conditionMultiplier;
    }
    
    /**
     * Converts all clothing items in a player's clothing slots to proper instances
     * @param {Player} player - Player object with clothing slots
     */
    static normalizePlayerClothing(player) {
        if (!player || !player.clothing) return;
        
        const slots = ['head', 'torso', 'legs', 'feet'];
        slots.forEach(slot => {
            if (player.clothing[slot]) {
                player.clothing[slot] = this.createClothingFromObject(player.clothing[slot]);
            }
        });
    }
    
    /**
     * Converts all clothing items in an inventory to proper instances
     * @param {Array} inventory - Array of items
     * @returns {Array} - Inventory with proper Clothing instances
     */
    static normalizeInventoryClothing(inventory) {
        if (!inventory || !Array.isArray(inventory)) return inventory;
        
        return inventory.map(item => {
            if (item.type === 'clothing' && !this.isValidClothing(item)) {
                return this.createClothingFromObject(item);
            }
            return item;
        });
    }
    
    /**
     * Creates a serializable version of a clothing item for saving
     * @param {Clothing} clothing - Clothing instance
     * @returns {Object} - Serializable object
     */
    static serializeClothing(clothing) {
        if (!clothing) return null;
        
        return {
            id: clothing.id,
            name: clothing.name,
            type: 'clothing',
            value: clothing.value,
            weight: clothing.weight,
            slot: clothing.slot,
            cold_insulation: clothing.cold_insulation,
            heat_insulation: clothing.heat_insulation,
            insulation: clothing.cold_insulation, // backwards compat
            armor: clothing.armor,
            speedMod: clothing.speedMod,
            condition: clothing.condition,
            hue: clothing.hue,
            // Mark as clothing for proper deserialization
            _isClothing: true
        };
    }
    
    /**
     * Deserializes a clothing item from saved data
     * @param {Object} data - Serialized clothing data
     * @returns {Clothing} - Proper Clothing instance
     */
    static deserializeClothing(data) {
        if (!data || data.type !== 'clothing') return null;
        
        return this.createClothingFromObject(data);
    }
}

// Export for use in other modules
window.ClothingUtils = ClothingUtils;