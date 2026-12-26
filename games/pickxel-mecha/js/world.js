// js/world.js
// (Includes full MPS003 World rendering + Weather Parallax)
import { BIOME_DEFS, WORLD_ITEMS } from './registry.js';
import { ProcGen } from './procgen.js';
// Add these missing imports to prevent TraderManager from crashing the constructor
import { Turret, MechaPart } from './items.js'; 

export class TraderManager {
    constructor() {
        this.traderStocks = new Map(); // Maps node ID to stock data
    }

    // Generate unique stock for a trader node
    // Generate unique stock for a trader node
    generateTraderStock(node, seed) {
        const rng = this._seededRng(seed + node.x + node.y);
        const stock = [];
        
        const totalItems = Math.floor(rng() * 6) + 10; // 10-15
        const mechPartCount = Math.floor(totalItems * 0.6);
        const consumableCount = Math.floor(totalItems * 0.3);
        const specialCount = totalItems - mechPartCount - consumableCount;
        
        // 1. Generate Specific Mech Components (Turret, Engine, Leg, Plating)
        for (let i = 0; i < mechPartCount; i++) {
            const category = this._weightedChoice(rng, [
                { item: 'turret', weight: 0.35 },
                { item: 'engine', weight: 0.25 },
                { item: 'leg', weight: 0.25 },
                { item: 'plating', weight: 0.15 }
            ]);
            
            let itemData;
            if (category === 'turret')       itemData = ProcGen.generateTurretData(1);
            else if (category === 'engine')  itemData = ProcGen.generateEngine(1);
            else if (category === 'leg')     itemData = ProcGen.generateLeg(1);
            else if (category === 'plating') itemData = ProcGen.generatePlating(1);
            else                             itemData = ProcGen.generateTurretData(1);

            let liveInstance;
            if (category === 'turret') {
                liveInstance = new Turret(itemData);
            } else {
                // MechaPart constructor: (id, name, value, partCategory, stats)
                liveInstance = new MechaPart(
                    itemData.id, 
                    itemData.name, 
                    itemData.value, 
                    category, 
                    itemData.stats || {}
                );
            }

            stock.push({
                ...itemData,
                _liveRef: liveInstance,
                type: 'part',
                partCategory: category,
                value: Math.floor(itemData.value * (0.7 + rng() * 0.6))
            });
        }
        
        // 2. Generate Consumables
        for (let i = 0; i < consumableCount; i++) {
            const consumableType = this._weightedChoice(rng, [
                { item: 'food', weight: 0.5 },
                { item: 'ammo', weight: 0.3 },
                { item: 'fuel', weight: 0.2 }
            ]);
            
            if (consumableType === 'food') {
                const foodItems = WORLD_ITEMS.filter(item => item.type === 'consumable');
                const foodData = this._randomElement(rng, foodItems);
                stock.push({
                    ...foodData,
                    value: Math.floor(foodData.value * (0.8 + rng() * 0.4))
                });
            } else if (consumableType === 'ammo') {
                stock.push({
                    name: 'Ammo Pack',
                    type: 'ammo',
                    amount: 20 + Math.floor(rng() * 60),
                    value: 15 + Math.floor(rng() * 25)
                });
            } else {
                stock.push({
                    name: 'Fuel Canister',
                    type: 'fuel',
                    amount: 20 + Math.floor(rng() * 40),
                    value: 12 + Math.floor(rng() * 18)
                });
            }
        }
        
        // 3. Generate Special Items (Rare Turrets, Currency, etc)
        for (let i = 0; i < specialCount; i++) {
            const specialType = this._weightedChoice(rng, [
                { item: 'rare_part', weight: 0.4 },
                { item: 'currency', weight: 0.4 },
                { item: 'misc', weight: 0.2 }
            ]);
            
            if (specialType === 'rare_part') {
                const rareTurretData = ProcGen.generateTurretData(4);
                rareTurretData.name = `Prototype ${rareTurretData.name}`;
                rareTurretData.value = Math.floor(rareTurretData.value * 2.5);
                stock.push({
                    ...rareTurretData,
                    _liveRef: new Turret(rareTurretData),
                    type: 'part',
                    partCategory: 'turret',
                    value: rareTurretData.value
                });
            } else if (specialType === 'currency') {
                stock.push({
                    name: 'Premium Credits',
                    type: 'currency',
                    value: 50 + Math.floor(rng() * 100)
                });
            } else {
                stock.push({
                    name: 'Scrap Components',
                    type: 'misc',
                    value: 8 + Math.floor(rng() * 12)
                });
            }
        }
        
        this._shuffle(rng, stock);
        
        return {
            items: stock,
            lastRestock: 0,
            seed: seed
        };
    }
    
    // Check if trader needs restocking (24 in-game hours)
    needsRestock(node, currentTime) {
        const stockData = this.traderStocks.get(node.id);
        if (!stockData) return true;
        
        // 24 in-game hours = 24 * 60 * 60 seconds
        const hoursPassed = (currentTime - stockData.lastRestock) / (60 * 60);
        return hoursPassed >= 24;
    }
    
    // Restock a trader
    restockTrader(node, currentTime, seed) {
        const newStock = this.generateTraderStock(node, seed);
        newStock.lastRestock = currentTime;
        this.traderStocks.set(node.id, newStock);
        return newStock;
    }
    
    // Get current stock for a trader
    getTraderStock(node) {
        return this.traderStocks.get(node.id) || { items: [], lastRestock: 0 };
    }
    
    // Helper methods
    _seededRng(seed) {
        let s = seed * 0xFFFFFFFF;
        return function() {
            s |= 0;
            s = s + 0x6D2B79F5 | 0;
            let t = Math.imul(s ^ s >>> 15, 1 | s);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    
    _weightedChoice(rng, items) {
        const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
        let random = rng() * totalWeight;
        for (const item of items) {
            if (random < item.weight) return item.item;
            random -= item.weight;
        }
        return items[items.length - 1].item;
    }
    
    _randomElement(rng, array) {
        return array[Math.floor(rng() * array.length)];
    }
    
    _shuffle(rng, array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
}

export class Building {
    constructor(data) { 
        Object.assign(this, data); 
        
        // 1. PRE-CALCULATE WINDOW STATES
        // We store the status of each window so they don't change every frame
        this.windowHealth = [];
        if (this.theme.winRows > 0 && this.theme.winCols > 0) {
            const totalWindows = this.theme.winRows * this.theme.winCols;
            for (let i = 0; i < totalWindows; i++) {
                this.windowHealth.push({
                    // If building is damaged, 50% chance window is broken/dark
                    isBroken: this.damaged && Math.random() > 0.5,
                    // Give each window a unique offset for smooth pulsing lights
                    pulseOffset: Math.random() * Math.PI * 2
                });
            }
        }
    }

    draw(ctx) {
        const { x, y, width: w, height: h, theme, damaged, interacted } = this;
        
        // Ground Shadow
        ctx.fillStyle='rgba(0,0,0,0.3)'; ctx.fillRect(x+4,y+h,w,8);
        
        // Walls
        ctx.fillStyle = damaged ? this._darken(theme.wallCol, 0.6) : theme.wallCol; 
        ctx.fillRect(x, y, w, h);
        
        // Roof
        const roofH = Math.max(8, h * 0.12); 
        ctx.fillStyle = theme.roofCol; 
        ctx.fillRect(x, y, w, roofH);

        // Windows
        if(theme.winRows > 0 && theme.winCols > 0) {
            const winW = Math.max(4, Math.floor((w - 10) / theme.winCols) - 4);
            const winH = Math.max(4, Math.floor((h - roofH - 16) / theme.winRows) - 4);
            const time = Date.now() / 1000;

            for(let row=0; row<theme.winRows; row++) {
                for(let col=0; col<theme.winCols; col++) {
                    const wx = x + 5 + col * ((w-10)/theme.winCols), 
                          wy = y + roofH + 6 + row * ((h-roofH-12)/theme.winRows);
                    
                    const winIdx = row * theme.winCols + col;
                    const state = this.windowHealth[winIdx];

                    // FIX: Check the pre-calculated state instead of Math.random()
                    if(state.isBroken) {
                        ctx.fillStyle='#111'; 
                        ctx.fillRect(wx, wy, winW, winH); 
                        ctx.strokeStyle='#333'; ctx.lineWidth=0.5;
                        ctx.beginPath(); ctx.moveTo(wx,wy); ctx.lineTo(wx+winW,wy+winH); ctx.stroke();
                    } else {
                        // Use a sine wave for a smooth, cozy "breathing" light instead of a twitch
                        const pulse = Math.sin(time + state.pulseOffset) * 0.15;
                        ctx.globalAlpha = 0.85 + pulse;
                        ctx.fillStyle = interacted ? '#335533' : theme.winCol; 
                        ctx.fillRect(wx, wy, winW, winH);
                        
                        // Glass shine
                        ctx.globalAlpha = 0.1;
                        ctx.fillStyle='#fff'; ctx.fillRect(wx, wy, 2, winH);
                        ctx.globalAlpha = 1.0;
                    }
                }
            }
        }
        
        // Door
        const doorW = Math.min(14, w*0.25), doorH = Math.min(20, h*0.35), doorX = x + w/2 - doorW/2;
        ctx.fillStyle = damaged ? '#111' : theme.roofCol; 
        ctx.fillRect(doorX, y+h-doorH, doorW, doorH); 
        
        // Medical Cross
        if(theme.cross) { 
            ctx.fillStyle='#cc2222'; 
            ctx.fillRect(x+w/2-2, y+roofH+4, 4, 12); 
            ctx.fillRect(x+w/2-6, y+roofH+8, 12, 4); 
        }
        
        // Cracks
        if(damaged) { 
            ctx.strokeStyle='#111'; ctx.lineWidth=1.5; 
            ctx.beginPath(); ctx.moveTo(x+w*0.3,y); 
            ctx.lineTo(x+w*0.25,y+h*0.4); ctx.lineTo(x+w*0.35,y+h*0.6); 
            ctx.stroke(); 
        }
        
        ctx.strokeStyle='#000'; ctx.lineWidth=2; ctx.strokeRect(x, y, w, h);
    }
    
    _darken(hexStr, factor) { 
        try { 
            const r=parseInt(hexStr.slice(1,3),16), g=parseInt(hexStr.slice(3,5),16), b=parseInt(hexStr.slice(5,7),16); 
            return `rgb(${Math.floor(r*factor)},${Math.floor(g*factor)},${Math.floor(b*factor)})`; 
        } catch { return hexStr; } 
    }
}

export class OverworldMap {
    constructor(seed) {
        this.seed = seed; this.nodes =[]; this.mapX = 0; this.mapY = 0;
        this.traderManager = new TraderManager();
        this.playerMechNode = null; // Track abandoned mech
        this.mechAbandonTimer = 0; // Timer for mech deletion
        this.mechAbandonDistance = 500; // Distance threshold for deletion
        this.mechDeletionTime = 3 * 24 * 60 * 60; // 3 days in seconds
        
        const biomeTypes = Object.keys(BIOME_DEFS);
        for(let i=0; i<100; i++) {
            const biome = biomeTypes[Math.floor(Math.random() * biomeTypes.length)], bDef = BIOME_DEFS[biome];
            const type  = Math.random()>0.8 ? 'shop' : (Math.random()>0.6?'ruins':'camp');
            const urban = biome==='urban' ? 0.5+Math.random()*0.5 : Math.random()*0.4;
            const node = {
                x:Math.random()*2000-1000, 
                y:Math.random()*2000-1000, 
                type, 
                biome, 
                urbanFactor: urban, 
                name:`${bDef.label} ${Math.floor(Math.random()*999)}`, 
                nodeColor:bDef.nodeColor, 
                shopInventory:[],
                id: `node_${i}_${Math.floor(Math.random()*10000)}`
            };
            
            // Initialize trader stock for shop nodes
            if (node.type === 'shop') {
                const stockData = this.traderManager.generateTraderStock(node, this.seed);
                this.traderManager.traderStocks.set(node.id, stockData);
                node.shopInventory = stockData.items;
            }
            
            this.nodes.push(node);
        }
    }
    getBiomeAt(x, y) {
        let closest = this.nodes[0], minDist = Infinity;
        for (let n of this.nodes) { const d = Math.hypot(n.x - x, n.y - y); if (d < minDist) { minDist = d; closest = n; } }
        return closest.biome;
    }

    // Mech abandonment and recovery methods
    abandonMech(x, y) {
        // Create a special node for the abandoned mech
        const mechNode = {
            x: x,
            y: y,
            type: 'mech',
            biome: this.getBiomeAt(x, y),
            urbanFactor: 0,
            name: 'Abandoned Player Mech',
            nodeColor: '#ffff00',
            shopInventory: [],
            id: `mech_${Date.now()}`,
            isAbandonedMech: true
        };
        
        this.playerMechNode = mechNode;
        this.nodes.push(mechNode);
        this.mechAbandonTimer = 0;
        
        // Show warning message
        if (window.game) {
            window.game._showHint("WARNING: Moving on foot. Mecha left behind will be lost in 3 days.", 5000);
        }
    }

    recoverMech() {
        if (!this.playerMechNode) return false;
        
        // Remove the mech node from the map
        const index = this.nodes.indexOf(this.playerMechNode);
        if (index > -1) {
            this.nodes.splice(index, 1);
        }
        
        this.playerMechNode = null;
        this.mechAbandonTimer = 0;
        
        return true;
    }

    updateMechAbandonment(dt, playerX, playerY) {
        if (!this.playerMechNode) return;
        
        const dist = Math.hypot(playerX - this.playerMechNode.x, playerY - this.playerMechNode.y);
        
        if (dist > this.mechAbandonDistance) {
            this.mechAbandonTimer += dt;
            
            // Show warning when timer is active
            if (this.mechAbandonTimer > 0 && this.mechAbandonTimer % 10 < dt) {
                const hoursLeft = Math.ceil((this.mechDeletionTime - this.mechAbandonTimer) / 3600);
                if (window.game) {
                    window.game._showHint(`MECH AT RISK: ${hoursLeft}h until deletion`, 2000);
                }
            }
            
            // Delete mech if timer expires
            if (this.mechAbandonTimer >= this.mechDeletionTime) {
                this.recoverMech(); // This removes the node
                if (window.game) {
                    window.game._showHint("MECH LOST: Too far for too long", 4000);
                }
            }
        } else {
            this.mechAbandonTimer = 0; // Reset timer if player is close
        }
    }
    draw(ctx, width, height) {
        ctx.fillStyle='#0a1a0a'; ctx.fillRect(0,0,width,height);
        ctx.strokeStyle='#1a3a1a'; ctx.lineWidth=1;
        const gs=100, ox=-(this.mapX%gs), oy=-(this.mapY%gs);
        for(let x=ox;x<width;x+=gs){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}
        for(let y=oy;y<height;y+=gs){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
        ctx.save(); ctx.translate(width/2-this.mapX, height/2-this.mapY);
        
        // Draw terrain visualization using coarse grid approach
        const gridSize = 40; // 40px grid cells
        const startX = Math.floor(-width/2 / gridSize) * gridSize;
        const startY = Math.floor(-height/2 / gridSize) * gridSize;
        const endX = Math.ceil(width/2 / gridSize) * gridSize;
        const endY = Math.ceil(height/2 / gridSize) * gridSize;
        
        for (let x = startX; x <= endX; x += gridSize) {
            for (let y = startY; y <= endY; y += gridSize) {
                // Find closest node to this grid point
                let closestNode = null;
                let minDist = Infinity;
                
                for (const node of this.nodes) {
                    const dist = Math.hypot(node.x - x, node.y - y);
                    if (dist < minDist) {
                        minDist = dist;
                        closestNode = node;
                    }
                }
                
                if (closestNode) {
                    const biomeDef = BIOME_DEFS[closestNode.biome] || BIOME_DEFS.wasteland;
                    const terrainColor = biomeDef.nodeColor || '#ff4444';
                    
                    // Draw terrain rectangle with low opacity
                    ctx.save();
                    ctx.globalAlpha = 0.15; // Low opacity for terrain blending
                    ctx.fillStyle = terrainColor;
                    ctx.fillRect(x - gridSize/2, y - gridSize/2, gridSize, gridSize);
                    ctx.restore();
                }
            }
        }
        
        // Draw terrain blobs for each node (existing code)
        for(const n of this.nodes) {
            const biomeDef = BIOME_DEFS[n.biome] || BIOME_DEFS.wasteland;
            const terrainColor = biomeDef.nodeColor || '#ff4444';
            
            // Draw terrain blob around the node
            ctx.save();
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = terrainColor;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 60, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            
            // Draw the node itself
            const r = n.type==='shop' ? 8 : 4; 
            ctx.fillStyle = n.nodeColor || '#ff4444';
            ctx.beginPath(); ctx.arc(n.x,n.y,r,0,Math.PI*2); ctx.fill();
            
            if(n.type==='shop') { 
                ctx.fillStyle='#fff'; ctx.font="10px monospace"; ctx.fillText("TRADER", n.x-15, n.y-10); 
            } else { 
                ctx.fillStyle='#ccc'; ctx.font="9px monospace"; ctx.fillText(n.name, n.x+r+2, n.y+4); 
            }
        }
        
        ctx.restore();
        ctx.fillStyle='#3fce29'; ctx.beginPath(); ctx.arc(width/2,height/2,6,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#fff'; ctx.stroke();
        ctx.fillStyle='#3fce29'; ctx.font="18px monospace"; ctx.fillText("OVERWORLD [M to enter zone]", 16, 26);
    }
}

export class BattleMap {
    constructor(biomeType, seed, noiseSystem) {
        this.destructibles =[];
        this.pickups = [];
        this.projectiles = [];
        this.explosions = [];
        this.buildings =[];
        this.gibs = [];
        this.bloodStains = [];
        this.footprints =[];
        this.enemies = [];
        this.enemyMechs = [];
        this.drones =[];
        this.wildlife = []; 
        this.lavaPatches =[];
        this.gasPatches = [];
        this.snowParticles = [];
        this.interactables =[];
        this.clouds = [];  
        this.precip =[];  
        
        this.biomeType = biomeType || 'wasteland';
        this.seed = seed;
        this.noiseSystem = noiseSystem || { getNoiseLevel: () => 0 }; 
        this.biome = BIOME_DEFS[this.biomeType] || BIOME_DEFS.wasteland;
        
        this.windSpeed = 30 + Math.random() * 50;
        this.weatherIntensity = 0.3 + Math.random() * 0.4;
        this.groundTex = ProcGen.generateTexture(256, 256, this.biome.groundTex, this.biome.groundHue);

        // INFINITE GENERATION: Chunk System
        this.generatedChunks = new Set();
        this.bounds = { minX: -50000, maxX: 50000 }; // Very wide but finite horizontal
        
        this.initWeather();
    }

    updateChunks(playerX, playerY) {
        const chunkSize = 1000;
        const cx = Math.floor(playerX / chunkSize);
        const cy = Math.floor(playerY / chunkSize);

        // Generate current, and adjacent chunks
        for (let x = cx - 1; x <= cx + 1; x++) {
            for (let y = cy - 1; y <= cy + 1; y++) {
                if (y < 0) continue; // Skip the sky
                const key = `${x},${y}`;
                if (!this.generatedChunks.has(key)) {
                    this.generateChunk(x, y, chunkSize);
                    this.generatedChunks.add(key);
                }
            }
        }
        
        // Soft Cull: Periodically remove footprints and bloodstains to save memory. 
        // We leave buildings/destructibles persistent so the map feels permanent if you walk back.
        const maxDist = 3500;
        this.footprints = this.footprints.filter(f => Math.hypot(f.x - playerX, f.y - playerY) < maxDist);
        this.bloodStains = this.bloodStains.filter(b => Math.hypot(b.x - playerX, b.y - playerY) < maxDist);
    }

    generateChunk(cx, cy, size) {
        const startX = cx * size;
        const startY = Math.max(125, cy * size); // Sky boundary horizon
        const safeRadius = 400; // Spawn radius protection

        // 1. Generate Destructibles (Crates, Bushes, Electronics)
        const density = this.biome.urban ? 8 : 15;
        for (let i = 0; i < density; i++) {
            const x = startX + Math.random() * size;
            const y = startY + Math.random() * size;
            
            if (cx === 0 && cy === 0 && Math.hypot(x, y - 400) < safeRadius) continue;

            const typeRoll = Math.random();
            let type = 'crate';
            let color = this.biomeType === 'nuclear_winter' ? '#aabbc0' : '#8B4513';
            let hp = 50;

            // Biome-specific destructible diversity
            if (this.biomeType === 'forest' && typeRoll < 0.6) {
                type = 'bush'; color = '#2E8B57'; hp = 20;
            } else if (this.biomeType === 'urban' && typeRoll < 0.4) {
                type = 'electronics'; color = '#445566'; hp = 40;
            } else if (typeRoll < 0.25) {
                type = 'bush'; color = '#556644'; hp = 20;
            }

            const collision = window.SpawnCollisionUtils?.checkSpawnCollision?.(x, y, 40, 40, [...this.destructibles, ...this.buildings]);
            if (!collision) {
                this.destructibles.push({ 
                    id: Math.random(), x, y, width: 40, height: 40, 
                    hp, maxHp: hp, color, type, 
                    hasBunny: type === 'crate' && Math.random() < 0.18 
                });
            }
        }

        // 2. Generate Buildings
        const bldgCount = this.biome.urban ? 5 : 1;
        for (let i = 0; i < bldgCount; i++) {
            const x = startX + Math.random() * size;
            const y = startY + Math.random() * size;
            if (cx === 0 && cy === 0 && Math.hypot(x, y - 400) < safeRadius + 100) continue;

            const bd = ProcGen.generateBuildingData(x, y, this.biomeType);
            if (this.biomeType === 'mountain') { bd.width *= 0.7; bd.height *= 0.8; bd.theme.wallCol = '#8B7D6B'; bd.theme.roofCol = '#5D4037'; }

            const collision = window.SpawnCollisionUtils?.checkSpawnCollision?.(bd.x, bd.y, bd.width, bd.height,[...this.destructibles, ...this.buildings]);
            if (!collision) this.buildings.push(new Building(bd));
        }

        // 3. Generate Lava / Hazards
        if (this.biome.lava && Math.random() < 0.5) {
            this.lavaPatches.push({ x: startX + Math.random()*size, y: startY + Math.random()*size, rx: 30+Math.random()*60, ry: 15+Math.random()*30, dmg: 8 });
            this.gasPatches.push({ x: startX + Math.random()*size, y: startY + Math.random()*size, r: 35+Math.random()*30, active: true, color: `rgba(${80+Math.random()*40},${120+Math.random()*60},40,0.25)` });
        }
    }

    initWeather() {
        for(let i=0; i<10; i++) this.clouds.push({ x: Math.random() * 2000, y: Math.random() * 60, scale: 0.5 + Math.random(), speedMod: 0.2 + Math.random()*0.5 });
        const maxPrecip = Math.floor(this.weatherIntensity * 200);
        for(let i=0; i<maxPrecip; i++) this.precip.push({ x: Math.random() * 2000, y: Math.random() * 800, speedY: 200 + Math.random() * 200, driftX: Math.random() * 50 });
    }

    updateWeather(dt) {
        this.clouds.forEach(c => { c.x += this.windSpeed * c.speedMod * dt; if(c.x > 2000) c.x = -200; if(c.x < -200) c.x = 2000; });
        this.precip.forEach(p => { p.x += (this.windSpeed * 0.5 + p.driftX) * dt; p.y += p.speedY * dt; if(p.y > 800) { p.y = -10; p.x = Math.random() * 2000; } });
    }

    draw(ctx, canvasWidth, canvasHeight, cameraX, cameraY) {
        const bDef = this.biome;
        
        ctx.save();
        ctx.translate(-cameraX, -cameraY); // Complete 2D camera transform!

        // 1. SKY (Locked to physical world Y < 125)
        if (cameraY < 125) {
            const skyGrad = ctx.createLinearGradient(0, cameraY, 0, 125); 
            skyGrad.addColorStop(0, bDef.skyColor); 
            skyGrad.addColorStop(1, this._darkenColor(bDef.skyColor, 0.7)); 
            ctx.fillStyle = skyGrad; 
            // Only draw from the camera top down to the horizon
            ctx.fillRect(cameraX, cameraY, canvasWidth, 125 - cameraY);
        }

        // 2. CLOUDS (Parallax wrapped)
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        this.clouds.forEach(c => {
            const screenX = ((c.x - cameraX * (1 - 0.05 * c.scale)) % 2000 + 2000) % 2000;
            const drawX = cameraX + screenX;
            const drawY = c.y + cameraY * 0.9; // Slow vertical parallax keeps them in the sky longer
            
            if (drawY < 125) { // Only render if they are above the horizon!
                ctx.beginPath(); ctx.arc(drawX, drawY, 40*c.scale, 0, Math.PI*2); 
                ctx.arc(drawX+30*c.scale, drawY-10*c.scale, 30*c.scale, 0, Math.PI*2); ctx.fill();
            }
        });

        // 3. PARALLAX MOUNTAINS / TREES (Rendered ON the horizon)
        this._drawBiomeParallax(ctx, canvasWidth, canvasHeight, cameraX, cameraY);

        // 4. INFINITE GROUND (World Y >= 125)
        const groundTop = Math.max(125, cameraY);
        const groundPattern = ctx.createPattern(this.groundTex,'repeat'); 
        ctx.fillStyle = groundPattern;
        // Draw dynamically huge rect that fills exactly the camera view
        ctx.fillRect(cameraX, groundTop, canvasWidth, canvasHeight + (groundTop - cameraY) + 200);

        if(bDef.lava){ 
            const lavaGrad=ctx.createLinearGradient(cameraX, groundTop, cameraX, groundTop + canvasHeight); 
            lavaGrad.addColorStop(0,'rgba(0,0,0,0)'); lavaGrad.addColorStop(1,'rgba(80,20,0,0.18)'); 
            ctx.fillStyle=lavaGrad; ctx.fillRect(cameraX, groundTop, canvasWidth, canvasHeight); 
        }

        // 5. ALL OTHER WORLD ELEMENTS
        this.bloodStains.forEach(s=>{ ctx.save(); ctx.globalAlpha=s.alpha||0.55; ctx.fillStyle=s.color||'#440000'; ctx.beginPath(); ctx.ellipse(s.x,s.y,s.rx,s.ry,s.angle||0,0,Math.PI*2); ctx.fill(); ctx.restore(); });
        if(this.biomeType==='nuclear_winter') this.footprints.forEach(fp=>{ ctx.save(); ctx.globalAlpha=Math.max(0,(1-fp.age/fp.maxAge)*0.55); ctx.fillStyle='rgba(180,210,230,0.8)'; ctx.beginPath(); ctx.ellipse(fp.x,fp.y,fp.size,fp.size*0.5,fp.angle,0,Math.PI*2); ctx.fill(); ctx.restore(); });

        if(bDef.lava){
            this.lavaPatches.forEach(lp=>{ this._drawLavaPatch(ctx, lp); });
            this.gasPatches.forEach(gp=>{ if(!gp.active) return; ctx.save(); ctx.fillStyle=gp.color; ctx.beginPath(); ctx.arc(gp.x,gp.y,gp.r,0,Math.PI*2); ctx.fill(); ctx.restore(); });
        }

        this.buildings.forEach(b=>b.draw(ctx));
        this.destructibles.forEach(c => { 
            ctx.fillStyle = c.color; 
            
            // Draw visually different destructibles
            if (c.type === 'bush') {
                ctx.beginPath(); ctx.arc(c.x + c.width/2, c.y + c.height/2, c.width/2, 0, Math.PI*2); ctx.fill();
                ctx.strokeStyle = '#224422'; ctx.stroke();
            } else if (c.type === 'electronics') {
                ctx.fillRect(c.x, c.y + 10, c.width, c.height - 10);
                ctx.fillStyle = '#223344'; ctx.fillRect(c.x + 5, c.y, c.width - 10, 10);
                ctx.strokeStyle = '#111'; ctx.strokeRect(c.x, c.y + 10, c.width, c.height - 10);
            } else {
                ctx.fillRect(c.x, c.y, c.width, c.height); 
                ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.strokeRect(c.x, c.y, c.width, c.height); 
            }
            
            if (c.hp < c.maxHp) { 
                ctx.fillStyle = '#220000'; ctx.fillRect(c.x, c.y - 5, c.width, 3); 
                const healthRatio = Math.max(0, c.hp / c.maxHp);
                ctx.fillStyle = '#ff3300'; ctx.fillRect(c.x, c.y - 5, c.width * healthRatio, 3); 
            } 
        });
        
        this.wildlife.forEach(b=>b.draw(ctx));
        this.pickups.forEach(p=>{ if(p.partData){ ctx.save(); ctx.shadowBlur=12; ctx.shadowColor='#ffff00'; ctx.fillStyle='#ffdd44'; ctx.beginPath(); ctx.arc(p.x,p.y,7,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#111'; ctx.font='7px monospace'; ctx.fillText('P',p.x-3,p.y+3); ctx.shadowBlur=0; ctx.restore(); } else { ctx.fillStyle='#adff2f'; ctx.beginPath(); ctx.arc(p.x,p.y,8,0,Math.PI); ctx.fill(); } });
        this.gibs.forEach(g=>{ ctx.save(); ctx.globalAlpha=Math.min(1, g.life/g.maxLife*2); ctx.fillStyle=g.color; if(g.shape==='square') ctx.fillRect(g.x-g.size/2,g.y-g.size/2,g.size,g.size); else { ctx.beginPath(); ctx.arc(g.x,g.y,g.size/2,0,Math.PI*2); ctx.fill(); } ctx.restore(); });

        this.buildings.forEach(b=>{ if(b._showLabel){ ctx.save(); ctx.fillStyle='rgba(0,0,0,0.7)'; ctx.fillRect(b.x+b.width/2-40,b.y-22,80,16); ctx.fillStyle='#3fce29'; ctx.font='9px monospace'; ctx.fillText(`E: Enter ${b.theme.label}`,b.x+b.width/2-38,b.y-10); ctx.restore(); b._showLabel=false; } });
        ctx.restore(); // END CAMERA TRANSLATION

        // 6. PRECIPITATION (Screen-space)
        const pType = this.biome.precipType;
        if(pType === 'rain') { ctx.strokeStyle = 'rgba(150, 180, 255, 0.4)'; ctx.lineWidth=1; } else if(pType === 'snow') { ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; } else if(pType === 'ash') { ctx.fillStyle = 'rgba(100, 100, 100, 0.6)'; } else if(pType === 'acid_rain') { ctx.strokeStyle = 'rgba(100, 255, 100, 0.4)'; ctx.lineWidth=1; }
        this.precip.forEach(p => { 
            const sx = (p.x % canvasWidth + canvasWidth) % canvasWidth; 
            if(pType === 'rain' || pType === 'acid_rain') { 
                ctx.beginPath(); ctx.moveTo(sx, p.y); ctx.lineTo(sx - (this.windSpeed*0.1), p.y - 10); ctx.stroke(); 
            } else { 
                ctx.beginPath(); ctx.arc(sx, p.y, pType==='snow'?2:3, 0, Math.PI*2); ctx.fill(); 
            } 
        });
    }

    generateMap() {
        const crateCount = this.biome.urban ? 15 : 28;
        const centerX = 0; // Player spawn area
        const centerY = 400;
        const safeRadius = CONFIG.WORLD.SAFE_ZONE_RADIUS;

        // 1. Generate Destructibles (Crates/Boxes) with collision avoidance
        for (let i = 0; i < crateCount; i++) {
            let attempts = 0;
            let placed = false;
            
            while (!placed && attempts < CONFIG.WORLD.MAX_PLACEMENT_ATTEMPTS) {
                // Generate random position
                const x = Math.random() * 4000 - 2000;
                const y = Math.random() * 500 + 140;
                const dist = Math.hypot(x - centerX, y - centerY);
                
                // Check distance from spawn area
                if (dist < safeRadius) {
                    attempts++;
                    continue;
                }
                
                // Check collision with existing objects
                const crateWidth = 40;
                const crateHeight = 40;
                const collision = window.SpawnCollisionUtils?.checkSpawnCollision?.(x, y, crateWidth, crateHeight, [
                    ...this.destructibles, 
                    ...this.buildingsdddws
                ]);
                
                if (!collision) {
                    // Safe to place
                    this.destructibles.push({ 
                        id: i, 
                        x: x, 
                        y: y, 
                        width: crateWidth, 
                        height: crateHeight, 
                        hp: 50, // Ensure this matches the logic in main.js
                        color: this.biomeType === 'nuclear_winter' ? '#aabbc0' : '#8B4513', 
                        hasBunny: Math.random() < 0.18 
                    });
                    placed = true;
                } else {
                    attempts++;
                }
            }
            
            // If we couldn't place after max attempts, skip this crate
            if (!placed) {
                console.warn(`Failed to place destructible ${i} after ${CONFIG.WORLD.MAX_PLACEMENT_ATTEMPTS} attempts`);
            }
        }
        
        // 2. Generate Buildings (Houses/Ruins) with collision avoidance
        const buildingCount = this.biome.urban ? 12 : 4;
        for (let i = 0; i < buildingCount; i++) {
            let attempts = 0;
            let placed = false;
            
            while (!placed && attempts < CONFIG.WORLD.MAX_PLACEMENT_ATTEMPTS) {
                // Generate random position
                const bX = Math.random() * 3000 - 1500;
                const bY = 150 + Math.random() * 350;
                const dist = Math.hypot(bX - centerX, bY - centerY);
                
                // Check distance from spawn area (buildings need more space)
                if (dist < safeRadius + 100) {
                    attempts++;
                    continue;
                }
                
                // Generate building data to get dimensions
                const buildingData = ProcGen.generateBuildingData(bX, bY, this.biomeType);
                
                // Apply biome modifications
                if (this.biomeType === 'mountain') {
                    buildingData.width = Math.floor(buildingData.width * 0.7);
                    buildingData.height = Math.floor(buildingData.height * 0.8);
                    buildingData.theme.wallCol = '#8B7D6B';
                    buildingData.theme.roofCol = '#5D4037';
                } 
                // ... rest of your biome logic ...
                
                // Check collision with existing objects
                const collision = window.SpawnCollisionUtils?.checkSpawnCollision?.(buildingData.x, buildingData.y, buildingData.width, buildingData.height, [
                    ...this.destructibles, 
                    ...this.buildings
                ]);
                
                if (!collision) {
                    // Safe to place
                    this.buildings.push(new Building(buildingData));
                    placed = true;
                } else {
                    attempts++;
                }
            }
            
            // If we couldn't place after max attempts, skip this building
            if (!placed) {
                console.warn(`Failed to place building ${i} after ${CONFIG.WORLD.MAX_PLACEMENT_ATTEMPTS} attempts`);
            }
        }
        
        // Softlock prevention: Ensure safe path to exit
        this._ensureSafePath();
        
        if(this.biome.lava){
            for(let i=0;i<8;i++) this.lavaPatches.push({ x:Math.random()*3000-1500, y:180+Math.random()*400, rx:30+Math.random()*60, ry:15+Math.random()*30, dmg:8 });
            for(let i=0;i<5;i++) this.gasPatches.push({ x:Math.random()*3000-1500, y:160+Math.random()*400, r:35+Math.random()*30, active:true, color:`rgba(${80+Math.random()*40},${120+Math.random()*60},40,0.25)` });
        }
        if(this.biome.snow) for(let i=0;i<120;i++) this.snowParticles.push({ x:Math.random()*1600, y:Math.random()*600, speed:20+Math.random()*30, size:1+Math.random()*2, drift:Math.random()*0.5-0.25 });
    }
    
    // Softlock prevention: Ensure there's always a path to the exit
    _ensureSafePath() {
        // Define safe zones near the edges where the exit can be reached
        const safeZones = [
            { x: -1900, y: 400, w: 200, h: 200 }, // Left side
            { x: 1700, y: 400, w: 200, h: 200 },  // Right side
            { x: -100, y: 800, w: 200, h: 200 }   // Bottom
        ];
        
        // Check if any safe zone is blocked by buildings
        for (const zone of safeZones) {
            let blocked = false;
            
            for (const building of this.buildings) {
                if (this._rectIntersects(zone, building)) {
                    blocked = true;
                    break;
                }
            }
            
            // If blocked, remove some buildings to create a path
            if (blocked) {
                // Remove buildings that intersect with safe zones
                this.buildings = this.buildings.filter(building => !this._rectIntersects(zone, building));
                
                // Add a few small destructibles to maintain visual interest
                for (let i = 0; i < 3; i++) {
                    this.destructibles.push({
                        id: this.destructibles.length,
                        x: zone.x + Math.random() * zone.w,
                        y: zone.y + Math.random() * zone.h,
                        width: 20,
                        height: 20,
                        hp: 25,
                        color: this.biomeType==='nuclear_winter'?'#aabbc0':this.biomeType==='lava_fields'?'#443322':'#8B4513',
                        hasBunny: false
                    });
                }
            }
        }
        
        // Ensure at least one building is marked as enterable
        if (this.buildings.length > 0) {
            const enterableBuilding = this.buildings[Math.floor(Math.random() * this.buildings.length)];
            enterableBuilding.theme.label = 'Safehouse';
            enterableBuilding.theme.cross = true; // Mark as enterable
        }
    }
    
    _rectIntersects(rect1, rect2) {
        return !(rect1.x > rect2.x + rect2.width ||
                 rect1.x + rect1.w < rect2.x ||
                 rect1.y > rect2.y + rect2.height ||
                 rect1.y + rect1.h < rect2.y);
    }



    spawnGibs(x, y, sourceType='default', count=6) {
        for(let i=0;i<count;i++){ const angle=Math.random()*Math.PI*2, speed=60+Math.random()*220; this.gibs.push({ x,y, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed, life:0.6+Math.random()*0.9, maxLife:1.5, size:2+Math.random()*4, color:ProcGen.getGibColor(sourceType), shape:ProcGen.getGibShape(sourceType), settled:false, groundY:y }); }
    }
    addFootprint(x, y, size, angle) { if(this.biomeType==='nuclear_winter') this.footprints.push({ x, y, size, angle, age:0, maxAge:25 }); }

    
    // Draw biome-specific parallax layers
    _drawBiomeParallax(ctx, canvasWidth, canvasHeight, cameraX) {
        if (this.biomeType === 'mountain') {
            this._drawMountainParallax(ctx, canvasWidth, canvasHeight, cameraX);
        } else if (this.biomeType === 'forest') {
            this._drawForestParallax(ctx, canvasWidth, canvasHeight, cameraX);
        }
    }
    
    _drawMountainParallax(ctx, canvasWidth, canvasHeight, cameraX, cameraY) {
        ctx.save();
        const baseY = 125; // Planted firmly on the horizon
        const seedVal = (this.seed || 1) * 1000;
        
        // --- LAYER 1 (Furthest Mountains, slowest) ---
        const factor1 = 0.05; // Moves at 5% of camera speed
        ctx.save();
        // Counteract the global camera translation to create the parallax anchor
        ctx.translate(cameraX * (1 - factor1), 0);
        ctx.fillStyle = '#4B5320'; 
        ctx.beginPath(); 
        
        // Only draw mountains that are currently visible on screen
        const startX1 = cameraX * factor1;
        const endX1 = startX1 + canvasWidth;
        const spacing1 = 150;
        const startIdx1 = Math.floor(startX1 / spacing1);
        const endIdx1 = Math.ceil(endX1 / spacing1);
        
        ctx.moveTo((startIdx1 - 1) * spacing1, baseY);
        for (let i = startIdx1 - 1; i <= endIdx1 + 1; i++) {
            // Use deterministic math instead of Math.random() so they stay completely still
            const pseudoRand = Math.abs(Math.sin(i * 43.123 + seedVal));
            const x = i * spacing1;
            const y = baseY - 20 - pseudoRand * 40;
            ctx.lineTo(x, y);
        }
        ctx.lineTo((endIdx1 + 1) * spacing1, baseY);
        ctx.closePath(); 
        ctx.fill();
        ctx.restore();
        
        // --- LAYER 2 (Mid-ground Mountains, slightly faster) ---
        const factor2 = 0.15; // Moves at 15% of camera speed
        ctx.save();
        ctx.translate(cameraX * (1 - factor2), 0);
        ctx.fillStyle = '#2F4F4F'; 
        ctx.beginPath(); 
        
        const startX2 = cameraX * factor2;
        const endX2 = startX2 + canvasWidth;
        const spacing2 = 100;
        const startIdx2 = Math.floor(startX2 / spacing2);
        const endIdx2 = Math.ceil(endX2 / spacing2);
        
        ctx.moveTo((startIdx2 - 1) * spacing2, baseY);
        for (let i = startIdx2 - 1; i <= endIdx2 + 1; i++) {
            const pseudoRand = Math.abs(Math.cos(i * 17.543 + seedVal));
            const x = i * spacing2;
            const y = baseY - 40 - pseudoRand * 60;
            ctx.lineTo(x, y);
        }
        ctx.lineTo((endIdx2 + 1) * spacing2, baseY);
        ctx.closePath(); 
        ctx.fill();
        ctx.restore();
        
        ctx.restore();
    }
    
    _drawForestParallax(ctx, canvasWidth, canvasHeight, cameraX, cameraY) {
        ctx.save();
        const parallaxFactor = 0.1; // Trees move at 10% of camera speed
        ctx.translate(cameraX * (1 - parallaxFactor), 0);
        
        const baseY = 125;
        const seedVal = (this.seed || 1) * 1000;
        
        // Only draw trees that are currently visible on screen
        const startX = cameraX * parallaxFactor;
        const endX = startX + canvasWidth;
        const spacing = 80;
        const startIdx = Math.floor(startX / spacing);
        const endIdx = Math.ceil(endX / spacing);
        
        for (let i = startIdx - 1; i <= endIdx + 1; i++) {
            // Deterministic sine/cosine values replace the glitchy Math.random()
            const pseudoRand1 = Math.abs(Math.sin(i * 12.9898 + seedVal));
            const pseudoRand2 = Math.abs(Math.cos(i * 78.233 + seedVal));
            
            const x = i * spacing + pseudoRand1 * 50; // Offset up to 50px
            const size = 20 + pseudoRand2 * 25;       // Sizes between 20 and 45
            
            // Trunk
            ctx.fillStyle = '#5D4037'; 
            ctx.fillRect(x + size/2 - 3, baseY - size, 6, size);
            
            // Leaves
            ctx.fillStyle = '#2E8B57';
            ctx.beginPath();
            ctx.moveTo(x, baseY - size);
            ctx.lineTo(x + size, baseY - size);
            ctx.lineTo(x + size/2, baseY - size * 2);
            ctx.fill();
        }
        ctx.restore();
    }
    _darkenColor(hex, f) { try { const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return `rgb(${Math.floor(r*f)},${Math.floor(g*f)},${Math.floor(b*f)})`; } catch { return hex; } }

    _drawLavaPatch(ctx, lp) {
        const time = Date.now() / 2000; // Slow animation (2 seconds per cycle)
        const noiseScale = 0.02;
        const glowIntensity = 0.3; // Low glow effect
        
        // Create a temporary canvas for noise generation
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = Math.ceil(lp.rx * 2);
        tempCanvas.height = Math.ceil(lp.ry * 2);
        const tempCtx = tempCanvas.getContext('2d');
        
        // Draw the main lava body with noise-based color variation
        tempCtx.save();
        tempCtx.translate(lp.rx, lp.ry);
        
        // Generate noise-based lava texture
        const imageData = tempCtx.createImageData(tempCanvas.width, tempCanvas.height);
        const data = imageData.data;
        
        for (let y = 0; y < tempCanvas.height; y++) {
            for (let x = 0; x < tempCanvas.width; x++) {
                const idx = (y * tempCanvas.width + x) * 4;
                
                // Calculate distance from center for elliptical shape
                const nx = (x - lp.rx) / lp.rx;
                const ny = (y - lp.ry) / lp.ry;
                const dist = Math.sqrt(nx * nx + ny * ny);
                
                if (dist > 1.0) {
                    // Outside the ellipse - transparent
                    data[idx] = 0;
                    data[idx + 1] = 0;
                    data[idx + 2] = 0;
                    data[idx + 3] = 0;
                } else {
                    // Generate noise for color variation
                    const noiseX = x * noiseScale + time * 0.1;
                    const noiseY = y * noiseScale + time * 0.05;
                    const noise = this._simplexNoise(noiseX, noiseY);
                    
                    // Base lava colors: black -> dark red -> orange -> yellow -> white
                    let r, g, b;
                    
                    // Map noise to color gradient
                    const noiseVal = (noise + 1) / 2; // Normalize to 0-1
                    
                    if (noiseVal < 0.2) {
                        // Black/dark core
                        r = 20 + Math.floor(noiseVal * 50);
                        g = 10 + Math.floor(noiseVal * 20);
                        b = 0;
                    } else if (noiseVal < 0.4) {
                        // Dark red
                        r = 80 + Math.floor((noiseVal - 0.2) * 100);
                        g = 20 + Math.floor((noiseVal - 0.2) * 40);
                        b = 0;
                    } else if (noiseVal < 0.6) {
                        // Red/Orange
                        r = 180 + Math.floor((noiseVal - 0.4) * 75);
                        g = 60 + Math.floor((noiseVal - 0.4) * 80);
                        b = 0;
                    } else if (noiseVal < 0.8) {
                        // Orange/Yellow
                        r = 255;
                        g = 140 + Math.floor((noiseVal - 0.6) * 115);
                        b = 20 + Math.floor((noiseVal - 0.6) * 40);
                    } else {
                        // Yellow/White hot spots
                        r = 255;
                        g = 255;
                        b = 80 + Math.floor((noiseVal - 0.8) * 175);
                    }
                    
                    // Add slow pulsing effect
                    const pulse = 0.8 + Math.sin(time * 0.5) * 0.2;
                    r = Math.floor(r * pulse);
                    g = Math.floor(g * pulse);
                    b = Math.floor(b * pulse);
                    
                    data[idx] = r;
                    data[idx + 1] = g;
                    data[idx + 2] = b;
                    data[idx + 3] = 255; // Full opacity
                }
            }
        }
        
        tempCtx.putImageData(imageData, -lp.rx, -lp.ry);
        tempCtx.restore();
        
        // Draw the noise-generated lava texture
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.drawImage(tempCanvas, lp.x - lp.rx, lp.y - lp.ry);
        
        // Add slow, low glow effect around the edges
        ctx.globalAlpha = glowIntensity;
        ctx.shadowBlur = 20;
        ctx.shadowColor = 'rgba(255, 68, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.y, lp.rx + 8, lp.ry + 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        // Add subtle inner glow
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(255, 165, 0, 0.2)';
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.y, lp.rx, lp.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        ctx.restore();
        
        // Add subtle heat distortion effect
        ctx.save();
        ctx.globalAlpha = 0.15;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        
        // Draw wavy lines to simulate heat distortion
        const distortionTime = time * 0.3;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            for (let x = lp.x - lp.rx; x <= lp.x + lp.rx; x += 4) {
                const y = lp.y + Math.sin((x * 0.05) + distortionTime + i) * 2;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        
        ctx.restore();
    }
    
    // Simple 2D noise function for lava texture
    _simplexNoise(x, y) {
        // Simple pseudo-random noise implementation
        const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        return (n - Math.floor(n)) * 2 - 1;
    }
}

// Export classes globally for compatibility
window.TraderManager = TraderManager;
window.Building = Building;
window.OverworldMap = OverworldMap;
window.BattleMap = BattleMap;