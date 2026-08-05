/**
 * particles.js
 * Particle system ported from particle.py.
 * Handles: starfield, energy dust, juice splashes, sparks, fragments, camera shake.
 */

class ParticleSystem {
    constructor(width, height) {
        this.width = width;
        this.height = height;

        // Camera shake
        this._shakeAmt = 0;
        this._shakeDecay = 0.88;
        this._shakeX = 0;
        this._shakeY = 0;

        // Stars (static background)
        this._stars = [];
        this._initStars(180);

        // Dynamic particles
        this._dustParticles = [];
        this._splashParticles = [];
        this._sparkParticles = [];
        this._fragmentParticles = [];
        this._comboParticles = [];

        // Spawn ambient dust
        this._dustTimer = 0;
    }

    _initStars(count) {
        for (let i = 0; i < count; i++) {
            this._stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                r: Math.random() * 1.5 + 0.3,
                alpha: Math.random() * 0.6 + 0.2,
                twinkleSpeed: Math.random() * 2 + 0.5,
                twinklePhase: Math.random() * Math.PI * 2,
            });
        }
    }

    update(dt) {
        const now = performance.now() / 1000;

        // Update shake
        this._shakeAmt *= this._shakeDecay;
        if (this._shakeAmt > 0.5) {
            this._shakeX = (Math.random() * 2 - 1) * this._shakeAmt;
            this._shakeY = (Math.random() * 2 - 1) * this._shakeAmt;
        } else {
            this._shakeX = 0;
            this._shakeY = 0;
        }

        // Spawn ambient dust
        this._dustTimer -= dt;
        if (this._dustTimer <= 0) {
            this._dustTimer = 0.08 + Math.random() * 0.1;
            this._dustParticles.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx: (Math.random() - 0.5) * 15,
                vy: (Math.random() - 0.5) * 15,
                r: Math.random() * 3 + 1,
                alpha: Math.random() * 0.4 + 0.1,
                life: 1.5 + Math.random(),
                maxLife: 1.5 + Math.random(),
                color: `hsl(${200 + Math.random() * 60}, 80%, 70%)`,
            });
        }

        const updateList = (list) => {
            for (let i = list.length - 1; i >= 0; i--) {
                const p = list[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.gravity !== undefined) p.vy += p.gravity * dt;
                p.life -= dt;
                if (p.life <= 0) list.splice(i, 1);
            }
        };

        updateList(this._dustParticles);
        updateList(this._splashParticles);
        updateList(this._sparkParticles);
        updateList(this._fragmentParticles);
        updateList(this._comboParticles);
    }

    getShakeOffset() {
        return [this._shakeX, this._shakeY];
    }

    triggerShake(amount = 6) {
        this._shakeAmt = Math.max(this._shakeAmt, amount);
    }

    /** Spawn juice splash particles when a fruit is sliced */
    spawnSliceEffect(x, y, juiceColor, skinColor) {
        this.triggerShake(5);
        // Juice drops
        for (let i = 0; i < 22; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 80 + Math.random() * 220;
            this._splashParticles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 180,
                r: 3 + Math.random() * 5,
                alpha: 1,
                life: 0.5 + Math.random() * 0.6,
                maxLife: 1.1,
                color: Math.random() > 0.3 ? juiceColor : skinColor,
            });
        }
        // Sparks
        for (let i = 0; i < 10; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 120 + Math.random() * 300;
            this._sparkParticles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 80,
                r: 1.5,
                alpha: 1,
                life: 0.3 + Math.random() * 0.3,
                maxLife: 0.6,
                color: '#ffffff',
            });
        }
    }

    /** Spawn blade spark at fingertip while moving */
    spawnBladeSpark(x, y) {
        if (Math.random() > 0.3) return;
        const angle = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 80;
        this._sparkParticles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0,
            r: 1,
            alpha: 0.8,
            life: 0.12 + Math.random() * 0.12,
            maxLife: 0.24,
            color: '#00ffff',
        });
    }

    /** Spawn big celebration burst for combo */
    spawnComboEffect(x, y) {
        this.triggerShake(10);
        const colors = ['#ffe600', '#ff6400', '#ff00aa', '#00ffff', '#ffffff'];
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 100 + Math.random() * 350;
            this._comboParticles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 120,
                r: 3 + Math.random() * 6,
                alpha: 1,
                life: 0.7 + Math.random() * 0.8,
                maxLife: 1.5,
                color: colors[Math.floor(Math.random() * colors.length)],
            });
        }
    }

    /** Draw star background */
    drawBackground(ctx, shakeOffset) {
        const [sx, sy] = shakeOffset;
        const now = performance.now() / 1000;
        this._stars.forEach(s => {
            const twinkle = 0.5 + 0.5 * Math.sin(now * s.twinkleSpeed + s.twinklePhase);
            ctx.save();
            ctx.globalAlpha = s.alpha * twinkle;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(s.x + sx, s.y + sy, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Ambient dust
        this._dustParticles.forEach(p => {
            const lifeRatio = p.life / p.maxLife;
            ctx.save();
            ctx.globalAlpha = p.alpha * lifeRatio;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x + sx, p.y + sy, p.r * lifeRatio, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    /** Draw foreground particles (splashes, sparks, combo) */
    drawForeground(ctx, shakeOffset) {
        const [sx, sy] = shakeOffset;
        const drawList = (list) => {
            list.forEach(p => {
                const lifeRatio = Math.max(0, p.life / p.maxLife);
                ctx.save();
                ctx.globalAlpha = p.alpha * lifeRatio;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x + sx, p.y + sy, Math.max(0.5, p.r * lifeRatio), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });
        };

        drawList(this._splashParticles);
        drawList(this._sparkParticles);
        drawList(this._comboParticles);
    }
}
