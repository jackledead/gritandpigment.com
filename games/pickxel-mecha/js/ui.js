// js/ui.js
// (Overwrites UI Manager to handle equipment slots)

window.UIManager = class UIManager {
    constructor() {
        // Note: bindEvents() is called manually after page load in main.js
    }

    // NEW & CENTRALIZED: Manages the game's pause state and all modal/overlay visibility.
    togglePause(forceState, modalToOpen = null) {
        const wasPaused = window.gamePaused;
        const isPaused = forceState !== undefined ? forceState : !wasPaused;

        if (isPaused === wasPaused && !modalToOpen) return; // No change needed

        window.gamePaused = isPaused;
        const modalContainer = document.getElementById('modal-container');
        const pauseOverlay = document.getElementById('pause-overlay');

        if (isPaused) {
            pauseOverlay.classList.add('active');
            modalContainer.classList.remove('hidden');

            // Hide all modals first
            document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));

            // Show a specific modal if requested
            if (modalToOpen) {
                const modal = document.getElementById(modalToOpen);
                if (modal) {
                    modal.classList.remove('hidden');
                }
            } else {
                // If pausing without a specific modal, show the save/load screen by default.
                document.getElementById('save-load-modal')?.classList.remove('hidden');
            }

        } else {
            // Unpause: Hide everything
            pauseOverlay.classList.remove('active');
            modalContainer.classList.add('hidden');
            document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        }
    }

    // Master Reset to fix screen darkener issue
    resetUIState() {
        document.getElementById('pause-overlay')?.classList.remove('active');
        document.getElementById('modal-container')?.classList.add('hidden');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        window.gamePaused = false; // CRITICAL
    }


    bindEvents() {
        // Phase 1: DOM Readiness Validation
        const domElements = this._validateDOMElements();
        if (!domElements.success) {
            console.warn('UIManager: DOM elements not ready, scheduling retry...');
            this._scheduleRetry();
            return;
        }

        domElements.elements.closeButtons.forEach(btn => {
            btn.onclick = () => this.resetUIState();
        });

        domElements.elements.tabButtons.forEach(tab => {
            tab.onclick = (e) => {
                const target = e.currentTarget;
                document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
                target.classList.add('active');
                this.renderInventory(target.getAttribute('data-tab'));
            };
        });

        // Camp buttons: Use e.currentTarget
        domElements.elements.campButtons.forEach(btn => {
            btn.onclick = (e) => {
                const hours = parseInt(e.currentTarget.getAttribute('data-hours'));
                const game = this.game; // Use the stored instance
                
                if (game.player.hunger < (hours * 3)) {
                    game._showHint(`Too hungry to sleep for ${hours} hours!`);
                    return;
                }
                
                game.environmentSystems.clock.advanceTime(hours * 60 * 60);
                game.player.sleep = Math.min(100, game.player.sleep + (hours / 8) * 100);
                game.player.hunger -= (hours * 3);
                this.resetUIState();
            };
        });

        // Restart button
        if (domElements.elements.restartButton) {
            domElements.elements.restartButton.onclick = () => location.reload();
        }

        try {
            // Phase 2: Safe Event Binding with Fallbacks
            this._bindCloseModalButtons(domElements.closeButtons);
            this._bindGlobalKeyEvents(domElements.pauseOverlay);
            this._bindTabButtons(domElements.tabButtons);
            this._bindCampButtons(domElements.campButtons);
            this._bindRestartButton(domElements.restartButton);
            this._initPromptOverlay();

            console.log('UIManager: Event binding completed successfully');
        } catch (error) {
            console.error('UIManager: Error during event binding:', error);
            this._handleBindingError(error);
        }
    }

    // Phase 1: DOM Readiness Validation
    _validateDOMElements() {
        const elements = {
            closeButtons: document.querySelectorAll('.btn-close-modal'),
            pauseOverlay: document.getElementById('pause-overlay'),
            tabButtons: document.querySelectorAll('.tab-btn'),
            campButtons: document.querySelectorAll('.btn-camp-sleep'),
            restartButton: document.getElementById('btn-restart-game')
        };

        // Check if critical elements exist
        const criticalElements = ['closeButtons', 'pauseOverlay', 'tabButtons'];
        const missingElements = criticalElements.filter(key => {
            const element = elements[key];
            return !element || (element.length !== undefined && element.length === 0);
        });

        if (missingElements.length > 0) {
            console.warn('UIManager: Missing critical DOM elements:', missingElements);
            return { success: false, elements, missing: missingElements };
        }

        return { success: true, elements };
    }

    // Phase 2: Safe Event Binding Methods
    _bindCloseModalButtons(buttons) {
        if (!buttons || buttons.length === 0) {
            console.warn('UIManager: No close modal buttons found');
            return;
        }

        buttons.forEach(btn => {
            try {
                btn.addEventListener('click', e => {
                    this.resetUIState();
                });
            } catch (error) {
                console.error('UIManager: Failed to bind close modal button:', error);
            }
        });
    }

    _bindGlobalKeyEvents(pauseOverlay) {
        document.addEventListener('keydown', e => {
            // Use a more robust check for game state
            if (!window.game) return; 
            if (window.game.currentState === window.game.STATES.DEAD) return;
            
            const key = e.key.toLowerCase();
            
            // Inventory
            if (key === 'i' && !window.gamePaused) {
                this.togglePause(true, 'inventory-modal');
                this.renderInventory('all');
            }
            
            // Garage
            if (key === 'g' && !window.gamePaused) {
                const game = window.game;
                // Check for mecha proximity
                if (game._nearMecha) {
                    this.togglePause(true, 'garage-modal');
                    this.renderGarage(game._nearMecha, game._nearMecha.isBroken);
                } else {
                    game._showHint("No mecha nearby to inspect.");
                }
            }
    });
}

    _bindTabButtons(tabButtons) {
        if (!tabButtons || tabButtons.length === 0) {
            console.warn('UIManager: No tab buttons found');
            return;
        }

        tabButtons.forEach(tab => {
            try {
                tab.addEventListener('click', e => {
                    document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
                    e.target.classList.add('active');
                    this.renderInventory(e.target.getAttribute('data-tab'));
                });
            } catch (error) {
                console.error('UIManager: Failed to bind tab button:', error);
            }
        });
    }

    _bindCampButtons(campButtons) {
        if (!campButtons || campButtons.length === 0) {
            console.warn('UIManager: No camp buttons found');
            return;
        }

        campButtons.forEach(btn => {
            try {
                btn.addEventListener('click', (e) => {
                    const hours = parseInt(e.target.getAttribute('data-hours'));
                    const game = window.game;
                    
                    if (game.player.hunger < (hours * 3)) {
                        game._showHint(`Too hungry to sleep for ${hours} hours!`);
                        return;
                    }
                    
                    game.environmentSystems.clock.advanceTime(hours * 60 * 60);
                    game.player.sleep = Math.min(100, game.player.sleep + (hours / 8) * 100);
                    game.player.hunger -= (hours * 3);
                    
                    let safe = false;
                    for (let n of game.overworld.nodes) {
                        if (n.type === 'shop' && Math.hypot(game.overworld.mapX - n.x, game.overworld.mapY - n.y) < 50) safe = true;
                    }

                    const ambushChance = 0.05 * hours;
                    if (!safe && Math.random() < ambushChance) {
                        alert("WOKEN BY AN AMBUSH!");
                        game.currentState = game.STATES.BATTLEMAP;
                        game._trySpawn(game.player.isMounted ? game.mecha : game.player);
                    }

                    this.resetUIState();
                });
            } catch (error) {
                console.error('UIManager: Failed to bind camp button:', error);
            }
        });
    }

    _bindRestartButton(restartButton) {
        if (!restartButton) {
            console.warn('UIManager: Restart button not found');
            return;
        }

        try {
            restartButton.addEventListener('click', () => {
                location.reload();
            });
        } catch (error) {
            console.error('UIManager: Failed to bind restart button:', error);
        }
    }

    // Phase 3: Retry Mechanism
    _scheduleRetry() {
        if (this._retryAttempts === undefined) {
            this._retryAttempts = 0;
        }

        if (this._retryAttempts >= 10) {
            console.error('UIManager: Maximum retry attempts reached, giving up on event binding');
            this._handleBindingError(new Error('DOM elements not available after 10 retries'));
            return;
        }

        this._retryAttempts++;
        const delay = Math.min(500 * Math.pow(2, this._retryAttempts), 5000); // Exponential backoff up to 5 seconds
        
        console.log(`UIManager: Retrying event binding in ${delay}ms (attempt ${this._retryAttempts})`);
        
        setTimeout(() => {
            this.bindEvents();
        }, delay);
    }

    // Phase 4: Error Handling and Graceful Degradation
    _handleBindingError(error) {
        // Log the error for debugging
        console.error('UIManager: Event binding failed with error:', error);

        // Set up minimal fallback functionality
        this._setupFallbackUI();

        // Notify the user of the issue
        if (window.game && window.game._showHint) {
            window.game._showHint("UI Warning: Some interface elements may not respond", 5000);
        }

        // Continue game execution - don't crash
        console.log('UIManager: Continuing with fallback UI functionality');
    }

    _setupFallbackUI() {
        // Set up basic keyboard shortcuts as fallback
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            
            // Fallback for inventory toggle
            if (key === 'i' && !window.gamePaused && window.game) {
                window.gamePaused = true;
                this.toggleModal('inventory-modal');
                this.renderInventory('all');
            }
            
            // Fallback for garage toggle
            if (key === 'g' && !window.gamePaused && window.game) {
                this.toggleModal('garage-modal');
                this.renderGarage(window.game.mecha, false);
            }
        });

        // Set up basic mouse click fallback for closing modals
        document.addEventListener('click', (e) => {
            const target = e.target;
            if (target.classList.contains('modal') || target.classList.contains('modal-backdrop')) {
                this.resetUIState();
            }
        });
    }

    _initPromptOverlay() {
        let overlay = document.getElementById('prompt-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'prompt-overlay';
            overlay.className = 'hidden';
            overlay.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #3fce29;
                border-radius: 8px;
                padding: 15px 25px;
                color: #fff;
                font-size: 18px;
                font-family: monospace;
                text-align: center;
                z-index: 100;
                pointer-events: none;
                transition: all 0.2s ease;
                box-shadow: 0 0 20px rgba(63, 206, 41, 0.3);
            `;
            const text = document.createElement('div');
            text.id = 'prompt-text';
            text.style.cssText = 'color: #3fce29; font-weight: bold;';
            overlay.appendChild(text);
            document.body.appendChild(overlay);
        }
    }

    toggleModal(id) {
        // This function is now deprecated in favor of togglePause, but we keep it
        // and have it call the new system for compatibility in case other files use it.
        const target = document.getElementById(id);
        const isHidden = target.classList.contains('hidden');
        if (isHidden) {
            this.togglePause(true, id);
        } else {
            this.togglePause(false);
        }
    }

    checkContainerVisibility() {
        // This function is no longer needed as togglePause handles container visibility.
    }
    
    // ... PASTE THE REST OF THE UIManager CLASS FROM THE ORIGINAL FILE HERE ...
    // (showDeathScreen, renderInventory, openTrader, and all other methods remain unchanged)
    // NOTE FOR CLINE: The rest of the file from showDeathScreen() downwards can be copied as-is.
    showDeathScreen() {
        // Ensure "PAUSED" text doesn't overlap the death screen
        const pauseOverlay = document.getElementById('pause-overlay');
        if (pauseOverlay) pauseOverlay.classList.remove('active');
        
        this.toggleModal('death-modal');
        
        const stats = document.getElementById('death-stats');
        const game = window.game;
        
        if (game && stats) {
            // FIX: Correct path to the day variable
            const day = game.environmentSystems.clock.time.day;
            const sector = Math.floor(game.overworld.mapX / 1000);
            
            stats.innerHTML = `
                SURVIVED UNTIL: <span style="color:#fff">DAY ${day}</span><br>
                MAP PROGRESS: <span style="color:#fff">SECTOR ${sector}</span><br><br>
                <span style="color:#666; font-size:0.8em">PILOT BIOMETRICS TERMINATED...</span>
            `;
        }
    }

    // ── INVENTORY & EQUIPMENT SLOTS ───────────────────────────────────────
    renderInventory(filterType) {
        if(!window.game) return;
        const p = window.game.player;
        const items = window.game.sessionData.inventory;
        
        // Render Clothing Slots visually at the top
        const slotDiv = document.getElementById('clothing-slots');
        slotDiv.innerHTML = '';['head', 'torso', 'legs', 'feet'].forEach(slot => {
            const div = document.createElement('div');
            div.className = p.clothing[slot] ? 'apparel-slot filled' : 'apparel-slot';
            const name = p.clothing[slot] ? p.clothing[slot].name : 'Empty';
            const cond = p.clothing[slot] ? `<br>${p.clothing[slot].condition}%` : '';
            div.innerHTML = `<b>${slot.toUpperCase()}</b><br>${name}${cond}`;
            
            if(p.clothing[slot]) {
                const btn=document.createElement('button');
                btn.onclick = () => {
                    // Swap logic - ensure we preserve the clothing instance
                    const currentClothing = p.clothing[slot];
                    
                    // If it's not a proper Clothing instance, convert it
                    if (window.ClothingUtils && !window.ClothingUtils.isValidClothing(currentClothing)) {
                        const convertedClothing = window.ClothingUtils.createClothingFromObject(currentClothing);
                        items.push(convertedClothing);
                        p.clothing[slot] = null;
                    } else {
                        items.push(currentClothing);
                        p.clothing[slot] = null;
                    }
                    
                    this.renderInventory(filterType);
                };
                div.appendChild(btn);
            }
            slotDiv.appendChild(div);
        });

        // Render Item List
        const list=document.getElementById('inventory-list');
        list.innerHTML='';
        items.forEach((item,idx)=>{
            if(filterType!=='all'&&item.type!==filterType) return;
            const div=document.createElement('div'); div.className='item-row';
            const cond = item.condition ? ` <span style="color:#888;">[${item.condition}%]</span>` : '';
            const modText = this._getModifierDisplayText(item);
            const modDisplay = modText ? ` <span style="color:#888;">(${modText})</span>` : '';
            div.innerHTML=`<span style="flex:1;color:#ddd;">${item.name}${cond}${modDisplay}</span><span style="color:#3fce29;font-size:0.8em">${item.value||0}¢</span>`;

            // Equip Buttons
            if(item.type==='clothing') {
                const btn=document.createElement('button'); btn.textContent='Equip';
                btn.onclick = () => {
                    // Swap logic
                    if(p.clothing[item.slot]) items.push(p.clothing[item.slot]);
                    p.clothing[item.slot] = item;
                    items.splice(idx, 1);
                    this.renderInventory(filterType);
                };
                div.appendChild(btn);
            } else if (item.type==='consumable') {
                const btn=document.createElement('button'); btn.textContent='Use';
                btn.onclick = () => {
                    const c = new Consumable(item.id, item.name, item.value, item.nutrition, item.energy, item.healing);
                    c.use(p); items.splice(idx, 1);
                    this.renderInventory(filterType);
                };
                div.appendChild(btn);
            } else if (item.type === 'weapon') {
                const btn = document.createElement('button');
                btn.textContent = 'Equip';
                btn.onclick = () => {
                    // Check if it's a melee weapon or a gun
                    if (item.partCategory === 'melee') {
                        // Unequip current melee weapon if one exists
                        if (p.equippedMelee) {
                            items.push(p.equippedMelee);
                        }
                        // RESTORE CLASS METHODS HERE:
                        p.equippedMelee = item instanceof Melee ? item : new Melee(item);
                    } else {
                        // Unequip current gun if one exists
                        if (p.equippedGun) {
                            items.push(p.equippedGun);
                        }
                        // RESTORE CLASS METHODS HERE:
                        p.equippedGun = item instanceof Weapon ? item : new Weapon(item);
                    }
                    
                    // Remove the equipped item from the inventory list
                    items.splice(idx, 1);

                    // Re-render the inventory and update the HUD
                    window.game._refreshGunHUD();
                    this.renderInventory(filterType);
                };
                div.appendChild(btn);
            }
            
            // Drop Button
            const dropBtn=document.createElement('button'); 
            dropBtn.textContent='Drop';
            dropBtn.style.cssText='margin-left:4px;padding:2px 6px;font-size:0.72em;background:#8b0000;border:1px solid #ff4444;color:#ffcccc;';
            dropBtn.onclick = () => {
                this._dropItem(item, idx);
            };
            div.appendChild(dropBtn);
            list.appendChild(div);
        });
    }

    // Trading foundation with restocking
    openTrader(shopNode) {
        const game = window.game;
        if (!game || !game.environmentSystems || !game.environmentSystems.clock) {
            console.warn('Time system not available for restocking check');
            return;
        }

        // Check if trader needs restocking (24 in-game hours)
        const currentTime = this._getCurrentGameTime(game);
        const needsRestock = game.overworld.traderManager.needsRestock(shopNode, currentTime);
        
        if (needsRestock) {
            const newStock = game.overworld.traderManager.restockTrader(shopNode, currentTime, game.sessionData.seed);
            shopNode.shopInventory = newStock.items;
            this._showRestockMessage(shopNode);
        }

        window.gamePaused = true;
        this.toggleModal('shop-modal');
        this.renderTraderUI(shopNode);
    }

    // Helper method to get current game time in seconds
    _getCurrentGameTime(game) {
        const time = game.environmentSystems.clock.time;
        // Convert day/hour/minute to total seconds
        return (time.day * 24 * 60 * 60) + (time.hour * 60 * 60) + (time.minute * 60);
    }

    // Show restock notification
    _showRestockMessage(shopNode) {
        const el = document.getElementById('combat-warning');
        if (el) {
            el.style.display = 'block';
            el.textContent = `Trader restocked! New inventory available.`;
            setTimeout(() => el.style.display = 'none', 2000);
        }
    }

    // These are two new helper methods to add inside the UIManager class
    _renderShopList(containerId, items, isPlayerList, shopNode, onAction) {
        const list = document.getElementById(containerId);
        list.innerHTML = '';

        items.forEach((item, idx) => {
            const div = document.createElement('div');
            div.className = 'item-row';
            const cond = item.condition ? ` <span style="color:#888;">[${item.condition}%]</span>` : '';
            const price = isPlayerList ? Math.floor(item.value * 0.7) : item.value; // Sell for 70% of value
            const actionLabel = isPlayerList ? 'Sell' : 'Buy';
            
            const modText = this._getModifierDisplayText(item);
            const modDisplay = modText ? ` <span style="color:#888;">${modText}</span>` : '';
            div.innerHTML = `<span style="flex:1;color:#ddd;">${item.name}${cond}${modDisplay}</span><span style="color:#3fce29;font-size:0.8em">${price}¢</span>`;
            
            const btn = document.createElement('button');
            btn.textContent = actionLabel;
            btn.style.cssText = 'padding:2px 6px;font-size:0.72em;margin-left:4px;';
            
            // Disable buy button if player can't afford it
            if (!isPlayerList && window.game.player.credits < price) {
                btn.disabled = true;
            }

            btn.addEventListener('click', () => {
                onAction(item, idx, price);
                this.renderTraderUI(shopNode); // Re-render both lists after a transaction
            });

            div.appendChild(btn);
            list.appendChild(div);
        });
    }

    renderTraderUI(shopNode) {
        const game = window.game;
        document.getElementById('shop-credits').textContent = game.player.credits || 0;

        // Render Trader's inventory for buying
        this._renderShopList('shop-trader-list', shopNode.shopInventory, false, shopNode, (item, idx, price) => {
            if (game.player.credits >= price) {
                game.player.credits -= price;
                game.sessionData.inventory.push(item);
                shopNode.shopInventory.splice(idx, 1);
            }
        });

        // Render Player's inventory for selling
        this._renderShopList('shop-player-list', game.sessionData.inventory, true, shopNode, (item, idx, price) => {
            game.player.credits = (game.player.credits || 0) + price;
            shopNode.shopInventory.push(item);
            game.sessionData.inventory.splice(idx, 1);
        });
    }

    // This entire function replaces the old one in js/ui.js
    renderGarage(mecha, isHarvest) {
        if(!window.game||!mecha) return;
        const statsPanel=document.getElementById('garage-stats');
        const partsPanel=document.getElementById('garage-parts');
        
        // Clear previous interval if it exists
        clearInterval(this._combatInterval);

        // --- Left Panel: Diagnostics or Harvest Controls ---
        if(isHarvest) {
            statsPanel.innerHTML=`<h3 style="color:#ff8800">⚠ HARVESTING WRECK</h3><p style="color:#aaa;font-size:0.82em;margin:8px 0;">Strip all recoverable parts into inventory. Chassis must be harvested last.</p>`;
            const btn=document.createElement('button');
            btn.textContent='⚡ Harvest ALL Loose Parts'; btn.className='btn-warn'; btn.style.width='100%';
            btn.addEventListener('click',()=>{
                const count=mecha.scavengeToInventory(window.game.sessionData.inventory);
                document.getElementById('hud-weight').innerText=`Items: ${window.game.sessionData.inventory.length}`;
                this.renderGarage(mecha, true); // Re-render to show stripped parts
            });
            statsPanel.appendChild(btn);

            const fuel=mecha.fuel||0;
            if(fuel>1){
                const siphBtn=document.createElement('button');
                siphBtn.textContent=`Siphon Fuel (${Math.floor(fuel)} available)`; siphBtn.style.cssText='width:100%;margin-top:6px;';
                siphBtn.addEventListener('click',()=>{ this._siphonFuel(mecha,window.game.mecha); this.renderGarage(mecha,isHarvest); });
                statsPanel.appendChild(siphBtn);
            }
        } else {
            // Standard Garage mode for player's own mech
            if (window.game.inCombat()) {
                const secondsLeft=Math.ceil((window.CONFIG.GAME.COMBAT_TIMEOUT-(Date.now()-window.game._lastCombatTime))/1000);
                statsPanel.innerHTML=`<h3 style="color:#ff4444">⚠ In Combat!</h3><p style="margin:10px 0;color:#ff8866;">Cannot modify mech.<br>Wait <strong id="combat-countdown">${secondsLeft}s</strong>.</p>`;
                this._combatInterval=setInterval(()=>{
                    const el=document.getElementById('combat-countdown'); if(!el){clearInterval(this._combatInterval);return;}
                    const s2=Math.max(0,Math.ceil((window.CONFIG.GAME.COMBAT_TIMEOUT-(Date.now()-window.game._lastCombatTime))/1000));
                    el.textContent=`${s2}s`;
                    if(s2<=0){clearInterval(this._combatInterval);this.renderGarage(mecha,isHarvest);}
                },500);
                partsPanel.innerHTML='';
                return;
            }

            const stats=mecha.getStats();
            const fuelColor=mecha.fuel<20?'#ff4444':mecha.fuel<80?'#ff8800':'#3fce29';
            statsPanel.innerHTML=`
                <h3>${mecha.chassis?.cls||'Stripped'} — Diagnostics</h3>
                <p>Speed: <b>${Math.floor(stats.speed)}</b> | Noise: <b>${Math.floor(stats.noise)}</b></p>
                <p>Fuel: <b>${Math.floor(mecha.fuel||0)}</b> / ${mecha.engine?.stats?.maxFuel||0}</p>
            `;
            
            // Render Turret Slot management (restored logic)
            const turHdr = document.createElement('h3'); turHdr.innerText = "Weapon Systems";
            statsPanel.appendChild(turHdr);
            mecha.turretSlots.forEach((t, i) => {
                statsPanel.appendChild(this._makeTurretSlotRow(t, i, mecha, () => this.renderGarage(mecha, false)));
            });
        }

        // --- Right Panel: Component Tree (Works for both modes) ---
        partsPanel.innerHTML = '<h3>Component Registry</h3>';
        const scroll = document.createElement('div'); scroll.className = 'garage-scroll';
        partsPanel.appendChild(scroll);

        // --- ENGINE & MODS ---
        const engColor = "#87CEEB";
        this._addPartRow(scroll, 'Power Plant', mecha.engine, engColor, 
            () => { this._tryRemovePart(mecha, 'engine'); }, !isHarvest);
        
        if (mecha.engine && !isHarvest) {
            const modCount = mecha.engine.mods?.length || 0;
            const maxMods = mecha.engine.modSlots || 0;
            
            (mecha.engine.mods || []).forEach((m, mi) => {
                this._addPartRow(scroll, ` ∟ Mod: ${m.name}`, m, "#44aaee", () => {
                    window.game.sessionData.inventory.push(m);
                    mecha.engine.mods.splice(mi, 1);
                    this.renderGarage(mecha, false);
                }, true);
            });

            if (modCount < maxMods) {
                const addModBtn = document.createElement('button');
                addModBtn.innerText = "+ Install Engine Mod";
                addModBtn.onclick = () => this._showEngineModSelectionModal(mecha.engine, (mod) => {
                    if(!mecha.engine.mods) mecha.engine.mods = [];
                    mecha.engine.mods.push(mod);
                    this.renderGarage(mecha, false);
                });
                scroll.appendChild(addModBtn);
            }
        }

        // --- CHASSIS & PLATING ---
        this._addPartRow(scroll, 'Chassis Frame', mecha.chassis, '#C2B280', 
            () => { this._tryRemovePart(mecha, 'chassis'); }, !isHarvest);

        if (mecha.chassis && !isHarvest) {
            const plateCount = mecha.chassis.plating?.filter(p => p !== null).length || 0;
            const maxPlates = mecha.chassis.platingSlots || 0;

            (mecha.chassis.plating || []).forEach((p, pi) => {
                if (!p) return;
                this._addPartRow(scroll, ` ∟ Plate: ${p.name}`, p, "#aaaaaa", () => {
                    window.game.sessionData.inventory.push(p);
                    mecha.chassis.plating[pi] = null; // Clear the slot
                    this.renderGarage(mecha, false);
                }, true);
            });

            if (plateCount < maxPlates) {
                const addPlateBtn = document.createElement('button');
                addPlateBtn.innerText = "+ Install Plating";
                addPlateBtn.onclick = () => this._showPlatingSelectionModal(mecha, (plate) => {
                    // Find first empty plating slot
                    const emptyIdx = mecha.chassis.plating.indexOf(null);
                    if(emptyIdx !== -1) mecha.chassis.plating[emptyIdx] = plate;
                    else mecha.chassis.plating.push(plate);
                    this.renderGarage(mecha, false);
                });
                scroll.appendChild(addPlateBtn);
            }
        }

        // --- LEGS ---
        const legHdr=document.createElement('p'); legHdr.innerHTML=`<b style="color:#aaffaa">Legs (${mecha.legs.length}/${mecha.chassis?.legSlots||'?'})</b>`;
        legHdr.style.margin='8px 0 3px'; scroll.appendChild(legHdr);
        [...mecha.legs].forEach((leg,li)=>{ 
            this._addPartRow(scroll,`Leg ${li+1}: ${leg.name}`,leg,'#aaffaa', 
                ()=>{ this._tryRemovePart(mecha, 'leg', li); }, 
                !isHarvest); 
        });
        
        // No "add part" buttons in harvest mode
        if(!isHarvest){
            const btnStyle = "width: 100%; margin-top: 5px; background: #2a2a2a; border-color: #3fce29; color: #3fce29;";
            
            // 1. Chassis check (Should always exist if you're inside, but good for safety)
            if(!mecha.chassis){
                const btn = document.createElement('button');
                btn.textContent = `+ Install Chassis`;
                btn.style.cssText = btnStyle;
                btn.onclick = () => this._showPartSelectionModal('chassis', mecha, (p) => { mecha.chassis = p; this.renderGarage(mecha, false); });
                scroll.appendChild(btn);
            } else {
                // 2. Engine installation
                if(!mecha.engine){
                    const btn = document.createElement('button');
                    btn.textContent = `+ Install Engine`;
                    btn.style.cssText = btnStyle;
                    btn.onclick = () => this._showPartSelectionModal('engine', mecha, (p) => { mecha.engine = p; this.renderGarage(mecha, false); });
                    scroll.appendChild(btn);
                }

                // 3. Leg installation
                if(mecha.legs.length < (mecha.chassis.legSlots || 0)){
                    const btn = document.createElement('button');
                    btn.textContent = `+ Install Leg (${mecha.legs.length}/${mecha.chassis.legSlots})`;
                    btn.style.cssText = btnStyle;
                    btn.onclick = () => this._showPartSelectionModal('leg', mecha, (p) => { mecha.legs.push(p); this.renderGarage(mecha, false); });
                    scroll.appendChild(btn);
                }

                // 4. Turret installation
                const emptyTurretSlot = mecha.turretSlots.indexOf(null);
                if(emptyTurretSlot !== -1){
                    const btn = document.createElement('button');
                    btn.textContent = `+ Install Turret`;
                    btn.style.cssText = btnStyle;
                    btn.onclick = () => this._showPartSelectionModal('turret', mecha, (p) => { 
                        const turretData = p._liveRef || p;
                        mecha.turretSlots[emptyTurretSlot] = turretData instanceof Turret ? turretData : new Turret(turretData);
                        this.renderGarage(mecha, false); 
                    });
                    scroll.appendChild(btn);
                }
            }
        }
    }

    _makeTurretSlotRow(turret, idx, mecha, refreshCallback) {
        const row = document.createElement('div');
        row.className = 'turret-slot-row';
        row.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0;padding:4px;border:1px solid #444;border-radius:4px;background:#1a1a1a;';
        
        const name = turret ? turret.name : 'Empty';
        const cond = turret ? ` <span style="color:#888;">[${turret.condition}%]</span>` : '';
        row.innerHTML = `<span style="flex:1;color:#ddd;">Slot ${idx+1}: ${name}${cond}</span>`;
        
        if (turret) {
            const removeBtn = document.createElement('button');
            removeBtn.textContent = 'Remove';
            removeBtn.style.cssText = 'padding:2px 6px;font-size:0.72em;';
            removeBtn.addEventListener('click', () => {
                // Fix: Remove from turretSlots array, not the computed turrets property
                window.game.sessionData.inventory.push(mecha._serializePart(turret));
                mecha.turretSlots[idx] = null;
                refreshCallback();
            });
            row.appendChild(removeBtn);
        }
        
        return row;
    }

    _addPartRow(container, label, part, color, onRemove, canRemove) {
        const row = document.createElement('div');
        row.className = 'part-row';
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin:4px 0;padding:4px;border:1px solid #444;border-radius:4px;background:#1a1a1a;';
        
        const cond = part?.condition ? ` <span style="color:#888;">[${part.condition}%]</span>` : '';
        const modText = this._getModifierDisplayText(part);
        const modDisplay = modText ? ` <span style="color:#888;">${modText}</span>` : '';
        row.innerHTML = `<span style="color:${color};">${label}${cond}${modDisplay}</span>`;
        
        if (canRemove && part) {
            const removeBtn = document.createElement('button');
            removeBtn.textContent = 'Remove';
            removeBtn.style.cssText = 'padding:2px 6px;font-size:0.72em;';
            removeBtn.addEventListener('click', onRemove);
            row.appendChild(removeBtn);
        }
        
        container.appendChild(row);
    }

    _getModifierDisplayText(item) {
        if (!item || !item.modifiers || item.modifiers.length === 0) {
            return '';
        }
        
        // Build descriptive modifier text for display
        const modifierNames = item.modifiers.map(mod => {
            // Try to find the modifier definition in the registry
            const modifiersRegistry = window.REGISTRY?.MODIFIERS || window.MODIFIERS || window.REGISTRY?.MODIFIERS;
            const def = modifiersRegistry && modifiersRegistry[item.type] ? 
                modifiersRegistry[item.type].find(m => m.id === (mod.id || mod.type)) : null;
            return def ? def.name : (mod.name || mod.type || 'Unknown Modifier');
        });
        
        if (modifierNames.length === 0) return '';
        
        // For consumables, show descriptive text in parentheses
        if (item.type === 'consumable') {
            return `(${modifierNames.join(', ')})`;
        }
        
        // For other items, return the descriptive names
        return modifierNames.join(', ');
    }

    _siphonFuel(source, target) {
        const amount = Math.min(30, source.fuel || 0);
        if (amount > 0) {
            source.fuel -= amount;
            target.fuel = Math.min(target.engine?.stats?.maxFuel || 200, target.fuel + amount);
            window.uiManager.renderGarage(window.game.mecha, false);
        }
    }

    _dropItem(item, index) {
        const game = window.game;
        if (!game || !game.battleMap) return;

        // Remove item from inventory
        game.sessionData.inventory.splice(index, 1);

        // Spawn pickup at player's current location
        const ae = game.player.isMounted ? game.mecha : game.player;
        const pickup = {
            x: ae.x + (Math.random() - 0.5) * 20, // Random offset
            y: ae.y + (Math.random() - 0.5) * 20,
            name: item.name,
            type: item.type,
            value: item.value || 0,
            amount: item.amount || 0
        };

        // Handle different item types
        if (item.type === 'ammo') {
            pickup.amount = item.amount || 20;
        } else if (item.type === 'fuel') {
            pickup.amount = item.amount || 30;
        } else if (item.type === 'consumable') {
            pickup.nutrition = item.nutrition || 0;
            pickup.energy = item.energy || 0;
            pickup.healing = item.healing || 0;
        } else if (item.partCategory) {
            // For mech parts, we need to preserve the part data
            pickup.partData = item;
        }

        game.battleMap.pickups.push(pickup);
        
        // Show feedback
        game._showHint(`Dropped: ${item.name}`, 1500);
        
        // Update HUD
        document.getElementById('hud-weight').innerText = `Items: ${game.sessionData.inventory.length}`;
        
        // Re-render inventory to reflect the change
        this.renderInventory('all');
    }

    // Part Selection Modal System
    _showPartSelectionModal(partCategory, mecha, onEquipCallback) {
        // Create modal container
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'part-selection-modal';
        modal.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 600px;
            max-height: 80vh;
            background: #1a1a1a;
            border: 2px solid #444;
            border-radius: 8px;
            padding: 20px;
            z-index: 1000;
            display: block;
            box-shadow: 0 0 20px rgba(0,0,0,0.8);
            color: #ddd;
        `;

        // Create header
        const header = document.createElement('div');
        header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #444; padding-bottom: 10px;';
        header.innerHTML = `
            <h3 style="margin: 0; color: #fff;">Select ${this._getPartDisplayName(partCategory)}</h3>
            <button class="btn-close-modal" style="background: none; border: none; color: #888; font-size: 18px; cursor: pointer;">×</button>
        `;
        modal.appendChild(header);

        // Create content area
        const content = document.createElement('div');
        content.style.cssText = 'max-height: 60vh; overflow-y: auto;';

        // Get available parts from inventory
        const availableParts = window.game.sessionData.inventory.filter(item => 
            item.partCategory === partCategory
        );

        if (availableParts.length === 0) {
            content.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #888;">
                    No ${partCategory}s available in inventory.
                </div>
            `;
        } else {
            // Create part list
            availableParts.forEach((part, index) => {
                const partCard = document.createElement('div');
                partCard.className = 'part-card';
                partCard.style.cssText = `
                    background: #222;
                    border: 1px solid #444;
                    border-radius: 6px;
                    padding: 12px;
                    margin-bottom: 10px;
                    cursor: pointer;
                    transition: all 0.2s;
                `;
                
                // Add hover effect
                partCard.addEventListener('mouseenter', () => {
                    partCard.style.borderColor = '#666';
                    partCard.style.backgroundColor = '#2a2a2a';
                });
                partCard.addEventListener('mouseleave', () => {
                    partCard.style.borderColor = '#444';
                    partCard.style.backgroundColor = '#222';
                });

                // Build part stats display
                const statsHtml = this._buildPartStatsDisplay(part);
                
                partCard.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-weight: bold; color: #fff; margin-bottom: 4px;">${part.name}</div>
                            <div style="font-size: 0.8em; color: #aaa;">Condition: ${part.condition || 100}%</div>
                            ${statsHtml}
                        </div>
                        <div>
                            <button style="
                                background: #4a5568;
                                border: 1px solid #666;
                                color: #fff;
                                padding: 6px 12px;
                                border-radius: 4px;
                                cursor: pointer;
                                font-size: 0.8em;
                            ">Equip</button>
                        </div>
                    </div>
                `;

                // Add click handler to equip part
                partCard.addEventListener('click', () => {
                    // Remove the part from inventory
                    const partIndex = window.game.sessionData.inventory.indexOf(part);
                    if (partIndex > -1) {
                        window.game.sessionData.inventory.splice(partIndex, 1);
                    }
                    
                    // Call the callback to equip the part
                    onEquipCallback(part);
                    
                    // Close modal and backdrop
                    modal.remove();
                    backdrop.remove();
                });

                content.appendChild(partCard);
            });
        }

        modal.appendChild(content);

        // Add close functionality
        const closeBtn = modal.querySelector('.btn-close-modal');
        closeBtn.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add backdrop click to close
        const backdrop = document.createElement('div');
        backdrop.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0,0,0,0.5);
            z-index: 999;
        `;
        backdrop.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add ESC key to close
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                modal.remove();
                backdrop.remove();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);

        // Append to body
        document.body.appendChild(backdrop);
        document.body.appendChild(modal);
    }

    // Plating Selection Modal System
    _showPlatingSelectionModal(mecha, onEquipCallback) {
        // Create modal container
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'plating-selection-modal';
        modal.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 600px;
            max-height: 80vh;
            background: #1a1a1a;
            border: 2px solid #444;
            border-radius: 8px;
            padding: 20px;
            z-index: 1000;
            display: block;
            box-shadow: 0 0 20px rgba(0,0,0,0.8);
            color: #ddd;
        `;

        // Create header
        const header = document.createElement('div');
        header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #444; padding-bottom: 10px;';
        header.innerHTML = `
            <h3 style="margin: 0; color: #fff;">Select Plating</h3>
            <button class="btn-close-modal" style="background: none; border: none; color: #888; font-size: 18px; cursor: pointer;">×</button>
        `;
        modal.appendChild(header);

        // Create content area
        const content = document.createElement('div');
        content.style.cssText = 'max-height: 60vh; overflow-y: auto;';

        // Get available plating from inventory
        const availablePlating = window.game.sessionData.inventory.filter(item => 
            item.partCategory === 'plating'
        );

        if (availablePlating.length === 0) {
            content.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #888;">
                    No plating available in inventory.
                </div>
            `;
        } else {
            // Create plating list
            availablePlating.forEach((plate, index) => {
                const plateCard = document.createElement('div');
                plateCard.className = 'part-card';
                plateCard.style.cssText = `
                    background: #222;
                    border: 1px solid #444;
                    border-radius: 6px;
                    padding: 12px;
                    margin-bottom: 10px;
                    cursor: pointer;
                    transition: all 0.2s;
                `;
                
                // Add hover effect
                plateCard.addEventListener('mouseenter', () => {
                    plateCard.style.borderColor = '#666';
                    plateCard.style.backgroundColor = '#2a2a2a';
                });
                plateCard.addEventListener('mouseleave', () => {
                    plateCard.style.borderColor = '#444';
                    plateCard.style.backgroundColor = '#222';
                });

                // Build plating stats display
                const statsHtml = this._buildPlatingStatsDisplay(plate);
                
                plateCard.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-weight: bold; color: #fff; margin-bottom: 4px;">${plate.name}</div>
                            <div style="font-size: 0.8em; color: #aaa;">Condition: ${plate.condition || 100}%</div>
                            ${statsHtml}
                        </div>
                        <div>
                            <button style="
                                background: #4a5568;
                                border: 1px solid #666;
                                color: #fff;
                                padding: 6px 12px;
                                border-radius: 4px;
                                cursor: pointer;
                                font-size: 0.8em;
                            ">Equip</button>
                        </div>
                    </div>
                `;

                // Add click handler to equip plating
                plateCard.addEventListener('click', () => {
                    // Remove the plating from inventory
                    const plateIndex = window.game.sessionData.inventory.indexOf(plate);
                    if (plateIndex > -1) {
                        window.game.sessionData.inventory.splice(plateIndex, 1);
                    }
                    
                    // Call the callback to equip the plating
                    onEquipCallback(plate);
                    
                    // Close modal and backdrop
                    modal.remove();
                    backdrop.remove();
                });

                content.appendChild(plateCard);
            });
        }

        modal.appendChild(content);

        // Add close functionality
        const closeBtn = modal.querySelector('.btn-close-modal');
        closeBtn.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add backdrop click to close
        const backdrop = document.createElement('div');
        backdrop.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0,0,0,0.5);
            z-index: 999;
        `;
        backdrop.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add ESC key to close
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                modal.remove();
                backdrop.remove();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);

        // Append to body
        document.body.appendChild(backdrop);
        document.body.appendChild(modal);
    }

    // Engine Mod Selection Modal System
    _showEngineModSelectionModal(engine, onEquipCallback) {
        // Create modal container
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'engine-mod-selection-modal';
        modal.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 600px;
            max-height: 80vh;
            background: #1a1a1a;
            border: 2px solid #444;
            border-radius: 8px;
            padding: 20px;
            z-index: 1000;
            display: block;
            box-shadow: 0 0 20px rgba(0,0,0,0.8);
            color: #ddd;
        `;

        // Create header
        const header = document.createElement('div');
        header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #444; padding-bottom: 10px;';
        header.innerHTML = `
            <h3 style="margin: 0; color: #fff;">Select Engine Mod</h3>
            <button class="btn-close-modal" style="background: none; border: none; color: #888; font-size: 18px; cursor: pointer;">×</button>
        `;
        modal.appendChild(header);

        // Create content area
        const content = document.createElement('div');
        content.style.cssText = 'max-height: 60vh; overflow-y: auto;';

        // Get available engine mods from inventory
        const availableMods = window.game.sessionData.inventory.filter(item => 
            item.partCategory === 'engine_mod'
        );

        if (availableMods.length === 0) {
            content.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #888;">
                    No engine mods available in inventory.
                </div>
            `;
        } else {
            // Create mod list
            availableMods.forEach((mod, index) => {
                const modCard = document.createElement('div');
                modCard.className = 'part-card';
                modCard.style.cssText = `
                    background: #222;
                    border: 1px solid #444;
                    border-radius: 6px;
                    padding: 12px;
                    margin-bottom: 10px;
                    cursor: pointer;
                    transition: all 0.2s;
                `;
                
                // Add hover effect
                modCard.addEventListener('mouseenter', () => {
                    modCard.style.borderColor = '#666';
                    modCard.style.backgroundColor = '#2a2a2a';
                });
                modCard.addEventListener('mouseleave', () => {
                    modCard.style.borderColor = '#444';
                    modCard.style.backgroundColor = '#222';
                });

                // Build mod stats display
                const statsHtml = this._buildEngineModStatsDisplay(mod);
                
                modCard.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-weight: bold; color: #fff; margin-bottom: 4px;">${mod.name}</div>
                            <div style="font-size: 0.8em; color: #aaa;">Condition: ${mod.condition || 100}%</div>
                            ${statsHtml}
                        </div>
                        <div>
                            <button style="
                                background: #4a5568;
                                border: 1px solid #666;
                                color: #fff;
                                padding: 6px 12px;
                                border-radius: 4px;
                                cursor: pointer;
                                font-size: 0.8em;
                            ">Equip</button>
                        </div>
                    </div>
                `;

                // Add click handler to equip mod
                modCard.addEventListener('click', () => {
                    // Remove the mod from inventory
                    const modIndex = window.game.sessionData.inventory.indexOf(mod);
                    if (modIndex > -1) {
                        window.game.sessionData.inventory.splice(modIndex, 1);
                    }
                    
                    // Call the callback to equip the mod
                    onEquipCallback(mod);
                    
                    // Close modal and backdrop
                    modal.remove();
                    backdrop.remove();
                });

                content.appendChild(modCard);
            });
        }

        modal.appendChild(content);

        // Add close functionality
        const closeBtn = modal.querySelector('.btn-close-modal');
        closeBtn.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add backdrop click to close
        const backdrop = document.createElement('div');
        backdrop.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0,0,0,0.5);
            z-index: 999;
        `;
        backdrop.addEventListener('click', () => {
            modal.remove();
            backdrop.remove();
        });

        // Add ESC key to close
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                modal.remove();
                backdrop.remove();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);

        // Append to body
        document.body.appendChild(backdrop);
        document.body.appendChild(modal);
    }

    _getPartDisplayName(partCategory) {
        const names = {
            'engine': 'Engine',
            'leg': 'Leg',
            'turret': 'Turret',
            'chassis': 'Chassis'
        };
        return names[partCategory] || partCategory;
    }

    _buildPartStatsDisplay(part) {
        let statsHtml = '';
        
        switch(part.partCategory) {
            case 'leg':
                statsHtml = `
                    <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                        Speed: <span style="color: #4ade80;">${part.stats?.speed || 0}</span> | 
                        Noise: <span style="color: #fbbf24;">${part.stats?.noise || 0}</span>
                    </div>
                `;
                break;
            case 'engine':
                statsHtml = `
                    <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                        Max Fuel: <span style="color: #4ade80;">${part.stats?.maxFuel || 0}</span> | 
                        Efficiency: <span style="color: #fbbf24;">${part.stats?.eff || 0}</span>
                    </div>
                `;
                break;
            case 'turret':
                statsHtml = `
                    <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                        Damage: <span style="color: #4ade80;">${part.stats?.damage || 0}</span> | 
                        Fire Rate: <span style="color: #fbbf24;">${part.stats?.fireRate || 0}</span>
                    </div>
                `;
                break;
            case 'chassis':
                statsHtml = `
                    <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                        Leg Slots: <span style="color: #4ade80;">${part.legSlots || 0}</span> | 
                        Turret Slots: <span style="color: #fbbf24;">${part.turretSlots || 0}</span>
                    </div>
                `;
                break;
        }
        
        return statsHtml;
    }

    _buildPlatingStatsDisplay(plate) {
        let statsHtml = '';
        
        statsHtml = `
            <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                Armor: <span style="color: #4ade80;">${plate.armor || 0}</span>
            </div>
        `;
        
        return statsHtml;
    }

    _buildEngineModStatsDisplay(mod) {
        let statsHtml = '';
        
        if (mod.effect) {
            const effects = [];
            if (mod.effect.speedMult) effects.push(`Speed: <span style="color: #4ade80;">+${Math.round(mod.effect.speedMult * 100)}%</span>`);
            if (mod.effect.effMult) effects.push(`Eff: <span style="color: #fbbf24;">+${Math.round(mod.effect.effMult * 100)}%</span>`);
            if (mod.effect.noisePenalty) effects.push(`Noise: <span style="color: #ff6b6b;">${mod.effect.noisePenalty > 0 ? '+' : ''}${mod.effect.noisePenalty}</span>`);
            
            statsHtml = `
                <div style="font-size: 0.8em; color: #888; margin-top: 4px;">
                    ${effects.join(' | ')}
                </div>
            `;
        }
        
        return statsHtml;
    }

    // Safety checks for removing parts
    _tryRemovePart(mecha, category, index = null) {
        const inv = window.game.sessionData.inventory;
        
        if (category === 'chassis') {
            if (mecha.legs.length > 0 || mecha.turrets.some(t => t !== null)) {
                window.game._showHint("Cannot remove chassis while components are attached!");
                return;
            }
            inv.push(mecha.chassis); mecha.chassis = null;
        } else if (category === 'engine') {
            inv.push(mecha.engine); mecha.engine = null;
        } else if (category === 'leg' && index !== null) {
            if (mecha.legs[index]) {
                inv.push(mecha.legs[index]);
                mecha.legs.splice(index, 1);
            }
        }
        
        this.renderGarage(mecha, false);
    }
}

