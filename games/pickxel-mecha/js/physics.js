// js/physics.js
// Physics & Camera Module - Centralizes "How things touch and move"

// ── Spatial Grid: Optimized entity lookup for proximity checks ───────────────
export class SpatialGrid {
    constructor(cellSize) {
        this.cellSize = cellSize;
        this.grid = new Map();
    }

    _getCellKey(x, y) {
        const gx = Math.floor(x / this.cellSize);
        const gy = Math.floor(y / this.cellSize);
        return `${gx},${gy}`;
    }

    insert(obj) {
        const key = this._getCellKey(obj.x, obj.y);
        if (!this.grid.has(key)) {
            this.grid.set(key, []);
        }
        this.grid.get(key).push(obj);
    }

    query(x, y, radius) {
        const results = [];
        const minX = Math.floor((x - radius) / this.cellSize);
        const maxX = Math.floor((x + radius) / this.cellSize);
        const minY = Math.floor((y - radius) / this.cellSize);
        const maxY = Math.floor((y + radius) / this.cellSize);

        for (let gx = minX; gx <= maxX; gx++) {
            for (let gy = minY; gy <= maxY; gy++) {
                const key = `${gx},${gy}`;
                const cell = this.grid.get(key);
                if (cell) {
                    results.push(...cell);
                }
            }
        }
        return results;
    }

    clear() {
        this.grid.clear();
    }
}

// ── Collision Engine: AABB checks for buildings and destructibles ────────────
export class CollisionEngine {
    static checkCollision(r1, r2) {
        return r1.l < r2.r && r1.r > r2.l && r1.t < r2.b && r1.b > r2.t;
    }

    static getBounds(obj, centered) {
        if (centered) {
            return {
                l: obj.x - obj.width / 2,
                r: obj.x + obj.width / 2,
                t: obj.y - obj.height / 2,
                b: obj.y + obj.height / 2
            };
        }
        return {
            l: obj.x,
            r: obj.x + obj.width,
            t: obj.y,
            b: obj.y + obj.height
        };
    }

    static resolveCollision(entity, bounds, obstacles) {
        // Simple AABB collision resolution
        for (const obstacle of obstacles) {
            const obsBounds = this.getBounds(obstacle, false);
            if (this.checkCollision(bounds, obsBounds)) {
                // Resolve collision by pushing entity out
                const overlapX = Math.min(bounds.r - obsBounds.l, obsBounds.r - bounds.l);
                const overlapY = Math.min(bounds.b - obsBounds.t, obsBounds.b - bounds.t);
                
                if (overlapX < overlapY) {
                    // Resolve horizontally
                    if (bounds.l < obsBounds.l) {
                        entity.x -= overlapX;
                    } else {
                        entity.x += overlapX;
                    }
                } else {
                    // Resolve vertically
                    if (bounds.t < obsBounds.t) {
                        entity.y -= overlapY;
                    } else {
                        entity.y += overlapY;
                    }
                }
                return true; // Collision resolved
            }
        }
        return false; // No collision
    }
}

// ── Camera Handler: Lerp-based smoothing for the 2D viewport ──────────────────
export class CameraHandler {
    constructor(canvas) {
        this.canvas = canvas;
        this.x = 0;
        this.y = 0;
        this.targetX = 0;
        this.targetY = 0;
        this.smoothing = 0.1;
    }

    setTarget(targetX, targetY) {
        this.targetX = targetX;
        this.targetY = targetY;
    }

    update(dt) {
        // Smooth camera movement using lerp
        this.x += (this.targetX - this.x) * this.smoothing;
        this.y += (this.targetY - this.y) * this.smoothing;
    }

    focusOnEntity(entity) {
        const targetX = entity.x - this.canvas.width / 2;
        const targetY = entity.y - this.canvas.height / 2;
        this.setTarget(targetX, targetY);
    }

    applyToContext(ctx) {
        ctx.translate(-this.x, -this.y);
    }

    resetTransform(ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
}

// ── Physics Manager: Orchestrates all physics systems ────────────────────────
export class PhysicsManager {
    constructor(canvas) {
        this.spatialGrid = new SpatialGrid(200); // 200px grid cells
        this.collisionEngine = new CollisionEngine();
        this.camera = new CameraHandler(canvas);
        this.collisionCache = new Map();
        this.renderCache = new Map();
    }

    updateSpatialGrid(entities) {
        this.spatialGrid.clear();
        for (const entity of entities) {
            this.spatialGrid.insert(entity);
        }
    }

    checkProximity(entity, radius) {
        return this.spatialGrid.query(entity.x, entity.y, radius);
    }

    resolveEntityCollisions(entity, obstacles) {
        const bounds = this.collisionEngine.getBounds(entity, true);
        return this.collisionEngine.resolveCollision(entity, bounds, obstacles);
    }

    updateCamera(dt, targetEntity) {
        this.camera.focusOnEntity(targetEntity);
        this.camera.update(dt);
    }

    getCamera() {
        return this.camera;
    }
}

// ── Utility Functions: Common physics operations ─────────────────────────────
export const PhysicsUtils = {
    clamp: function(value, min, max) {
        return Math.max(min, Math.min(max, value));
    },

    lerp: function(start, end, t) {
        return start + (end - start) * t;
    },

    distance: function(x1, y1, x2, y2) {
        return Math.hypot(x2 - x1, y2 - y1);
    },

    angleBetween: function(x1, y1, x2, y2) {
        return Math.atan2(y2 - y1, x2 - x1);
    },

    rotatePoint: function(x, y, angle) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return {
            x: x * cos - y * sin,
            y: x * sin + y * cos
        };
    }
};

// ── Spawn Collision Utilities: Specialized for spawn-time collision avoidance ─
export class SpawnCollisionUtils {
    /**
     * Check if a position would collide with any objects
     * @param {number} x - X position to check
     * @param {number} y - Y position to check  
     * @param {number} width - Width of the entity
     * @param {number} height - Height of the entity
     * @param {Array} objects - Array of objects to check against
     * @param {boolean} centered - Whether the position is centered
     * @returns {Object|null} Colliding object or null if no collision
     */
    static checkSpawnCollision(x, y, width, height, objects, centered = true) {
        const bounds = CollisionEngine.getBounds({x, y, width, height}, centered);
        
        for (const obj of objects) {
            const objBounds = CollisionEngine.getBounds(obj, false);
            if (CollisionEngine.checkCollision(bounds, objBounds)) {
                return obj;
            }
        }
        return null;
    }

    /**
     * Find a safe spawn position by moving away from colliding objects
     * @param {number} startX - Starting X position
     * @param {number} startY - Starting Y position
     * @param {number} width - Entity width
     * @param {number} height - Entity height
     * @param {Array} objects - Objects to avoid
     * @param {number} safeDistance - Minimum distance to maintain
     * @param {number} maxAttempts - Maximum attempts to find safe position
     * @returns {Object} Safe position {x, y} or original position if no safe spot found
     */
    static findSafeSpawnPosition(startX, startY, width, height, objects, safeDistance = 50, maxAttempts = 50) {
        // First check if current position is already safe
        const initialCollision = this.checkSpawnCollision(startX, startY, width, height, objects);
        if (!initialCollision) {
            return { x: startX, y: startY };
        }

        // Try to find a safe position by moving away from the colliding object
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            // Calculate displacement vector away from colliding object
            const collision = this.checkSpawnCollision(startX, startY, width, height, objects);
            if (!collision) {
                return { x: startX, y: startY };
            }

            // Get center points for both entities
            const entityCenterX = startX;
            const entityCenterY = startY;
            const objectCenterX = collision.x + (collision.width || 0) / 2;
            const objectCenterY = collision.y + (collision.height || 0) / 2;

            // Calculate direction away from object
            const dx = entityCenterX - objectCenterX;
            const dy = entityCenterY - objectCenterY;
            const distance = Math.hypot(dx, dy) || 1;
            
            // Normalize and scale by safe distance
            const moveX = (dx / distance) * safeDistance;
            const moveY = (dy / distance) * safeDistance;

            // Try the new position
            const newX = startX + moveX;
            const newY = startY + moveY;

            // Check if new position is safe
            const newCollision = this.checkSpawnCollision(newX, newY, width, height, objects);
            if (!newCollision) {
                return { x: newX, y: newY };
            }

            // If still colliding, try moving further
            startX = newX;
            startY = newY;
        }

        // If we can't find a safe position, return original (will handle object displacement)
        return { x: startX, y: startY };
    }

    /**
     * Displace objects that collide with a spawn position
     * @param {number} spawnX - Spawn X position
     * @param {number} spawnY - Spawn Y position
     * @param {number} width - Entity width
     * @param {number} height - Entity height
     * @param {Array} objects - Array of objects to potentially displace
     * @param {number} displacementDistance - Distance to move objects (default: 2000)
     * @returns {Array} Array of displaced object info for potential restoration
     */
    static displaceCollidingObjects(spawnX, spawnY, width, height, objects, displacementDistance = 2000) {
        const displacedObjects = [];
        const bounds = CollisionEngine.getBounds({x: spawnX, y: spawnY, width, height}, true);

        for (const obj of objects) {
            const objBounds = CollisionEngine.getBounds(obj, false);
            if (CollisionEngine.checkCollision(bounds, objBounds)) {
                // Store original position for potential restoration
                displacedObjects.push({
                    object: obj,
                    originalX: obj.x,
                    originalY: obj.y
                });

                // Move object far away on X-axis as requested
                obj.x = spawnX + (obj.x < spawnX ? -displacementDistance : displacementDistance);
                obj.y = spawnY + (Math.random() - 0.5) * 100; // Random Y offset
            }
        }

        return displacedObjects;
    }

    /**
     * Enhanced object placement with collision avoidance
     * @param {number} desiredX - Desired X position
     * @param {number} desiredY - Desired Y position
     * @param {number} width - Object width
     * @param {number} height - Object height
     * @param {Array} existingObjects - Array of existing objects to avoid
     * @param {number} minDistance - Minimum distance from other objects
     * @param {number} maxAttempts - Maximum placement attempts
     * @returns {Object|null} Valid position {x, y} or null if placement failed
     */
    static findSafeObjectPlacement(desiredX, desiredY, width, height, existingObjects, minDistance = 30, maxAttempts = 100) {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const testX = desiredX + (Math.random() - 0.5) * 100;
            const testY = desiredY + (Math.random() - 0.5) * 100;

            // Check collision with all existing objects
            let collisionFound = false;
            for (const obj of existingObjects) {
                const objBounds = CollisionEngine.getBounds(obj, false);
                const testBounds = CollisionEngine.getBounds({x: testX, y: testY, width, height}, false);
                
                if (CollisionEngine.checkCollision(testBounds, objBounds)) {
                    collisionFound = true;
                    break;
                }
            }

            if (!collisionFound) {
                return { x: testX, y: testY };
            }
        }

        return null; // Could not find safe placement
    }
};

// Export for use in main.js
window.SpatialGrid = SpatialGrid;
window.CollisionEngine = CollisionEngine;
window.CameraHandler = CameraHandler;
window.PhysicsManager = PhysicsManager;
window.PhysicsUtils = PhysicsUtils;