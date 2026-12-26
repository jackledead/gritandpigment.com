// js/input.js

window.keys           = {};
window.mouseX         = 0;
window.mouseY         = 0;
window.isMouseDown    = false;
window.rightMouseDown = false;
window.rightMouseJustPressed = false; // cleared each frame by main loop
window.gamePaused     = false;

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();

    // 1. UI TOGGLES (Must be at the TOP to bypass pause-blocker)
    if (key === 'escape') {
    // If a modal is open, just reset the UI (Close it)
        if (window.gamePaused) {
            window.uiManager?.resetUIState();
        } else {
            window.uiManager?.togglePause();
        }
        return;
    }

    if (key === 'i') {
        const invModal = document.getElementById('inventory-modal');
        // If already open, close it. Otherwise open it.
        if (window.gamePaused && invModal && !invModal.classList.contains('hidden')) {
            window.uiManager?.resetUIState();
        } else {
            window.uiManager?.togglePause(true, 'inventory-modal');
            window.uiManager?.renderInventory('all');
        }
        return;
    }
    if (key === 'g') {
        const garModal = document.getElementById('garage-modal');
        if (window.gamePaused && garModal && !garModal.classList.contains('hidden')) {
            window.uiManager?.resetUIState();
        } else if (window.game) {
            const game = window.game;
            const p = game.player;
            
            // Priority 1: If inside, open player mech garage
            // Priority 2: If outside, open nearby mech garage
            const target = p.isMounted ? game.mecha : game._nearMecha;

            if (target) {
                // CRITICAL LOGIC: 
                // If we are mounted, isHarvest is ALWAYS false (Full Garage).
                // If we are outside, isHarvest is true if the mech is broken.
                const isHarvestMode = p.isMounted ? false : target.isBroken;
                
                window.uiManager?.togglePause(true, 'garage-modal');
                window.uiManager?.renderGarage(target, isHarvestMode);
            } else {
                game._showHint("No mecha nearby to inspect.");
            }
        }
        return;
    }

    // 2. STATE REGISTRATION
    window.keys[key] = true;

    // 3. PAUSE BLOCKER (Prevents movement/combat while menus are up)
    if (window.gamePaused || !window.game) return;
    
    const game = window.game;

    // Tab Map toggle
    if (key === 'm') {
        game.currentState = game.currentState === game.STATES.BATTLEMAP
            ? game.STATES.OVERWORLD
            : game.STATES.BATTLEMAP;
    }

    // Mount/Dismount logic
    if (key === 'x') {
        const p = game.player;
        if (p.isMounted) {
            p.isMounted = false;
            p.resetSpeed();
            p.x = game.mecha.x - 55;
            p.y = game.mecha.y;
        } else if (game._nearMecha) {
            const closest = game._nearMecha;
            p.isMounted = true;
            if (closest !== game.mecha) {
                game.mecha.isBroken = true;
                game.abandonedMechas.push(game.mecha);
                closest.isBroken = false;
                game.mecha = closest;
                game.abandonedMechas = game.abandonedMechas.filter(m => m !== closest);
            }
        }
    }

    if (key === 'e') window.keys['e_just'] = true;
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    window.keys[key] = false;
    if (key === 'e') window.keys['e_just'] = false;
});

window.addEventListener('mousemove', (e) => {
    window.mouseX = e.clientX;
    window.mouseY = e.clientY;
});

window.addEventListener('mousedown', (e) => {
    if (e.button === 0) window.isMouseDown    = true;
    if (e.button === 2) {
        window.rightMouseDown        = true;
        window.rightMouseJustPressed = true;
    }
});

window.addEventListener('mouseup', (e) => {
    if (e.button === 0) window.isMouseDown    = false;
    if (e.button === 2) window.rightMouseDown = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());