// js/systems.js
// Environment Systems Module - Handles background simulation decoupled from frame-rate

// ── Clock System: Manages Day/Hour/Minute and Season calculations ─────────────
export class ClockSystem {
    constructor() {
        // Randomize start day (1 to 365) and hour (0 to 23)
        this.time = { 
            day: Math.floor(Math.random() * 365) + 1, 
            hour: Math.floor(Math.random() * 24), 
            minute: Math.floor(Math.random() * 60) 
        };
        
        // Recalculate season based on the random day
        this.season = this.calculateSeason(this.time.day);
        this.lastTick = 0;
    }

    calculateSeason(day) {
        if (day < 90 || day >= 275) return 'Winter'; // Cold
        if (day >= 90 && day < 180) return 'Spring'; // Mild
        return 'Summer'; // Warm
    }

    advanceTime(realSecondsDT, speedScale = 1) {
        const inGameMinutes = (realSecondsDT * speedScale);
        this.time.minute += inGameMinutes;
        
        while(this.time.minute >= 60) { 
            this.time.minute -= 60; 
            this.time.hour += 1; 
            this._tickHourly(); 
        }
        
        while(this.time.hour >= 24) { 
            this.time.hour -= 24; 
            this.time.day += 1; 
            if (this.time.day > 365) this.time.day = 1; 
            this.season = this.calculateSeason(this.time.day); 
            this._tickDaily(); 
        }
    }

    _tickHourly() {
        // Hourly events can be added here
        // This is called once per in-game hour
    }

    _tickDaily() {
        // Daily events can be added here
        // This is called once per in-game day
    }

    getFormattedTime() {
        return `Day ${this.time.day} ${Math.floor(this.time.hour).toString().padStart(2,'0')}:${Math.floor(this.time.minute).toString().padStart(2,'0')}`;
    }

    getAmbientTemp(biomeType) {
        let temp = 20;
        
        // Biome-specific base temperatures
        if (biomeType === 'nuclear_winter') temp = -20;
        else if (biomeType === 'lava_fields') temp = 55;
        
        // Season modifiers
        if (this.season === 'Winter') temp -= 15;
        if (this.season === 'Summer') temp += 10;
        
        // Diurnal cycle (night drop)
        const hour = this.time.hour + this.time.minute/60;
        const nightDrop = Math.cos((hour / 24) * Math.PI * 2) * -10; 
        
        return temp + nightDrop;
    }
}

// ── Thermodynamics System: Handles internalTemp drift and hunger-based metabolism ─
export class ThermodynamicsSystem {
    constructor(clockSystem) {
        this.clockSystem = clockSystem;
        this.player = null; // Will be set when player is available
    }

    setPlayer(player) {
        this.player = player;
    }

    update(dt, biomeType) {
        if (!this.player) return;

        const ambient = this.clockSystem.getAmbientTemp(biomeType);
        let targetTemp = ambient;
        
        // Player state affects target temperature
        if (this.player.isMounted) { 
            // Mech cockpit should be a stable 37°C
            targetTemp = 37.0; 
        } else { 
            const coldInsul = this.player.getColdInsulation(); 
            const heatInsul = this.player.getHeatInsulation(); 
            
            if (ambient < 37) {
                targetTemp += (coldInsul * 0.65); // Insulation protects from cold
            } else if (ambient > 37) {
                targetTemp += (coldInsul * 0.1); // Wearing thick clothes in heat makes you hotter
                targetTemp -= (heatInsul * 0.8); // Cooling clothes lower target temp
            }
        }
        
        // Temperature drift towards target (drift much slower now)
        const driftSpeed = 0.02 * dt;
        this.player.internalTemp += (targetTemp - this.player.internalTemp) * driftSpeed;
        
        // Hunger affects body heat
        if (this.player.hunger > 20 && ambient < 37) {
            this.player.internalTemp += (37 - this.player.internalTemp) * driftSpeed * 0.2;
        }
        
        // Temperature damage with graduated scaling and much wider safe buffer
        const safeMin = 30; // Was 34
        const safeMax = 42; // Was 39
        
        if (this.player.internalTemp < safeMin || this.player.internalTemp > safeMax) {
            // Calculate distance from danger zone
            const deviation = this.player.internalTemp < safeMin 
                ? (safeMin - this.player.internalTemp) 
                : (this.player.internalTemp - safeMax);
            
            // Damage scales with severity (much lower now)
            const damage = Math.min(2, 0.1 + deviation * 0.2); 
            this.player.hp -= damage * dt * 0.02; // Very slow damage
        }
    }
}

// ── Weather System: Handles precipitation (Rain/Snow/Ash) and Wind ───────────
export class WeatherSystem {
    constructor() {
        this.precipitation = {
            type: 'none',
            intensity: 0,
            particles: []
        };
        this.wind = {
            speed: 0,
            direction: 0
        };
        this.lastWeatherUpdate = 0;
    }

    update(dt, biomeType) {
        // Update weather logic based on biome
        const biomeDef = window.REGISTRY.BIOME_DEFS[biomeType] || window.REGISTRY.BIOME_DEFS.wasteland;
        
        // Update precipitation
        this._updatePrecipitation(dt, biomeDef.precipType);
        
        // Update wind
        this._updateWind(dt);
        
        // Update particles
        this._updateParticles(dt);
    }

    _updatePrecipitation(dt, precipType) {
        // Simple weather logic - could be expanded with more complex systems
        if (Math.random() < 0.001) { // 0.1% chance per frame to change weather
            if (Math.random() < 0.7) {
                this.precipitation.type = precipType;
                this.precipitation.intensity = Math.random() * 0.5 + 0.2;
            } else {
                this.precipitation.type = 'none';
                this.precipitation.intensity = 0;
            }
        }
    }

    _updateWind(dt) {
        // Wind varies randomly
        if (Math.random() < 0.02) {
            this.wind.speed = Math.random() * 100;
            this.wind.direction = Math.random() * Math.PI * 2;
        }
    }

    _updateParticles(dt) {
        // Update precipitation particles
        for (let i = this.precipitation.particles.length - 1; i >= 0; i--) {
            const p = this.precipitation.particles[i];
            p.y += p.speed * dt;
            p.x += Math.sin(p.wind) * this.wind.speed * dt;
            
            if (p.y > 600) {
                this.precipitation.particles.splice(i, 1);
            }
        }
        
        // Spawn new particles based on intensity
        if (this.precipitation.intensity > 0 && Math.random() < this.precipitation.intensity * 10) {
            this.precipitation.particles.push({
                x: Math.random() * 800,
                y: -10,
                speed: 200 + Math.random() * 200,
                wind: this.wind.direction + (Math.random() - 0.5)
            });
        }
    }

    draw(ctx, cameraX) {
        // Draw precipitation particles
        if (this.precipitation.type !== 'none' && this.precipitation.intensity > 0) {
            ctx.save();
            ctx.globalAlpha = this.precipitation.intensity * 0.6;
            
            for (const p of this.precipitation.particles) {
                ctx.fillStyle = this._getPrecipitationColor();
                ctx.fillRect(p.x - cameraX, p.y, 2, 10);
            }
            
            ctx.restore();
        }
    }

    _getPrecipitationColor() {
        switch(this.precipitation.type) {
            case 'snow': return '#ffffff';
            case 'rain': return '#88ccff';
            case 'ash': return '#666666';
            case 'acid_rain': return '#39ff14';
            default: return '#88ccff';
        }
    }
}

// ── Noise System: Manages the propagation of acoustic "aggro" signals for stealth gameplay ─
export class NoiseSystem {
    constructor() {
        this.noiseSources = []; // Array of {x, y, intensity, radius, age, maxAge}
    }

    addNoiseSource(x, y, intensity, radius) {
        this.noiseSources.push({
            x: x,
            y: y,
            intensity: intensity,
            radius: radius,
            age: 0,
            maxAge: 2.0 // Noise fades after 2 seconds
        });
    }

    update(dt) {
        // Update and clean up noise sources
        for (let i = this.noiseSources.length - 1; i >= 0; i--) {
            const ns = this.noiseSources[i];
            ns.age += dt;
            if (ns.age >= ns.maxAge) {
                this.noiseSources.splice(i, 1);
            }
        }
    }

    getNoiseAt(x, y) {
        let totalNoise = 0;
        for (const ns of this.noiseSources) {
            const dist = Math.hypot(x - ns.x, y - ns.y);
            if (dist <= ns.radius) {
                // Noise intensity decreases with distance
                const intensity = ns.intensity * (1 - dist / ns.radius);
                totalNoise += intensity;
            }
        }
        return totalNoise;
    }

    clear() {
        this.noiseSources = [];
    }
}

// ── System Manager: Orchestrates all environment systems ──────────────────────
export class EnvironmentSystems {
    constructor() {
        this.clock = new ClockSystem();
        this.thermo = new ThermodynamicsSystem(this.clock);
        this.weather = new WeatherSystem();
        this.noise = new NoiseSystem();
    }

    setPlayer(player) {
        this.thermo.setPlayer(player);
    }

    update(dt, biomeType, player) {
        // Update all systems
        this.clock.advanceTime(dt, 1); // Default 1x speed
        this.thermo.update(dt, biomeType);
        this.weather.update(dt, biomeType);
        this.noise.update(dt);
        
        // Check mech abandonment (72-hour decay logic)
        if (player && player.isMounted && player.mecha && player.mecha.fuel <= 0) {
            // Mech abandonment will be handled in main.js when fuel runs out
        }
    }

    draw(ctx, cameraX) {
        this.weather.draw(ctx, cameraX);
    }
}

// Export for use in main.js
window.ClockSystem = ClockSystem;
window.ThermodynamicsSystem = ThermodynamicsSystem;
window.WeatherSystem = WeatherSystem;
window.NoiseSystem = NoiseSystem;
window.EnvironmentSystems = EnvironmentSystems;
