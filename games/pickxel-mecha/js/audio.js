// js/audio.js
export class SoundSystem {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.value = 0.2; // Keep it from blowing out ears
        this.masterVolume.connect(this.ctx.destination);
    }

    resume() {
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    _playTone(freq, type, duration, volMod = 1) {
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = type; // 'square', 'sawtooth' for retro feel
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(volMod, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.masterVolume);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playShoot() {
        // High pitched short square wave drop (pew!)
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        
        osc.connect(gain);
        gain.connect(this.masterVolume);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    playHit() {
        // Crunchy low boop
        this._playTone(150, 'sawtooth', 0.15, 0.8);
    }

    playEnemyDeath() {
        // Short, sharp crunch/thud
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        
        osc.connect(gain);
        gain.connect(this.masterVolume);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    playExplosion() {
        // Simulated white noise crunch
        this.resume();
        const bufferSize = this.ctx.sampleRate * 0.3; // 0.3 seconds
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i/bufferSize); // Fade out noise
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        // Lowpass filter to make it "boomy"
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1000;
        
        noise.connect(filter);
        filter.connect(this.masterVolume);
        noise.start();
    }

    playWarning() {
        // Two-tone harsh blare for Terminator / Ambush
        this._playTone(300, 'square', 0.3, 0.8);
        setTimeout(() => this._playTone(250, 'square', 0.4, 0.8), 300);
    }

    playGood() {
        // Happy ascending arpeggio for Mech Graveyards / Loot
        this._playTone(400, 'square', 0.1, 0.5);
        setTimeout(() => this._playTone(600, 'square', 0.1, 0.5), 100);
        setTimeout(() => this._playTone(800, 'square', 0.2, 0.5), 200);
    }

    playUI() {
        // Tiny 4-bit UI blip
        this._playTone(1200, 'square', 0.05, 0.3);
    }
}