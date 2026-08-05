/**
 * sound.js
 * Web Audio API based sound manager.
 * Synthesizes all game audio in-browser, no external audio files needed.
 */

class SoundManager {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.masterGain = null;
        this.musicGain = null;
        this._musicNodes = [];
        this._musicPlaying = false;
    }

    _ensureContext() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.8;
            this.masterGain.connect(this.ctx.destination);
            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.35;
            this.musicGain.connect(this.masterGain);
        }
    }

    resumeContext() {
        this._ensureContext();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setEnabled(val) {
        this.enabled = val;
        if (this.masterGain) {
            this.masterGain.gain.value = val ? 0.8 : 0.0;
        }
        if (!val) this.stopMusic();
        else this.startMusic();
    }

    setMusicVolume(vol) {
        if (this.musicGain) {
            this.musicGain.gain.value = Math.max(0, Math.min(1, vol)) * 0.5;
        }
    }

    /** Synthesize a short whoosh/slice sound */
    playSlice() {
        if (!this.enabled) return;
        this._ensureContext();
        const now = this.ctx.currentTime;
        const bufSize = this.ctx.sampleRate * 0.15;
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.5);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3000, now);
        filter.frequency.linearRampToValueAtTime(8000, now + 0.07);
        filter.Q.value = 0.8;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.6, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.15);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
    }

    /** Synthesize a dull thud for missed fruit */
    playMiss() {
        if (!this.enabled) return;
        this._ensureContext();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.linearRampToValueAtTime(40, now + 0.25);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.3);
    }

    /** Arpeggio combo celebratory notes */
    playCombo(comboCount = 3) {
        if (!this.enabled) return;
        this._ensureContext();
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        const count = Math.min(comboCount, notes.length);
        for (let i = 0; i < count; i++) {
            const now = this.ctx.currentTime + i * 0.08;
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], now);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.18);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.2);
        }
    }

    /** Menu click blip */
    playMenuClick() {
        if (!this.enabled) return;
        this._ensureContext();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.05);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.08);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);
    }

    /** Game over descending tone */
    playGameOver() {
        if (!this.enabled) return;
        this._ensureContext();
        const now = this.ctx.currentTime;
        const freqs = [523, 392, 349, 262];
        freqs.forEach((freq, i) => {
            const t = now + i * 0.22;
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.4, t);
            gain.gain.linearRampToValueAtTime(0, t + 0.28);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.3);
        });
    }

    /** Ambient space music loop using LFO-modulated drone */
    startMusic() {
        if (!this.enabled || this._musicPlaying) return;
        this._ensureContext();
        this._musicPlaying = true;
        this._startAmbientDrone();
    }

    _startAmbientDrone() {
        if (!this._musicPlaying) return;
        const ctx = this.ctx;
        const droneFreqs = [55, 82.5, 110, 165];
        this._musicNodes = [];

        droneFreqs.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            osc.type = i % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.value = freq;

            const lfo = ctx.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.value = 0.05 + i * 0.03;

            const lfoGain = ctx.createGain();
            lfoGain.gain.value = freq * 0.008;

            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);

            const gain = ctx.createGain();
            gain.gain.value = 0.08 - i * 0.01;

            osc.connect(gain);
            gain.connect(this.musicGain);

            osc.start();
            lfo.start();
            this._musicNodes.push(osc, lfo);
        });
    }

    stopMusic() {
        this._musicPlaying = false;
        this._musicNodes.forEach(node => {
            try { node.stop(); } catch (e) {}
        });
        this._musicNodes = [];
    }
}
