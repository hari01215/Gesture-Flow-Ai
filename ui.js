/**
 * ui.js
 * HUD rendering and UI state management.
 * Ported from ui.py.
 */

// ──────────────────────────────────────────────────────────────
//  HUD — draws score, lives, combo on canvas during gameplay
// ──────────────────────────────────────────────────────────────
class HUD {
    constructor() {
        this._comboDisplay = null; // { count, mult, timer }
        this._comboMaxTimer = 1.8;
    }

    showCombo(count, mult) {
        this._comboDisplay = { count, mult, timer: this._comboMaxTimer };
    }

    update(dt) {
        if (this._comboDisplay) {
            this._comboDisplay.timer -= dt;
            if (this._comboDisplay.timer <= 0) {
                this._comboDisplay = null;
            }
        }
    }

    /**
     * Draw HUD on canvas context
     */
    draw(ctx, score, lives, comboCount, fps, difficulty, fruitsCut) {
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;

        // Panel background top-left
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(10, 10, 220, 95, 10);
        ctx.fill();

        // Score
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 14px Orbitron, sans-serif';
        ctx.fillText('SCORE', 25, 35);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px Orbitron, sans-serif';
        ctx.fillText(score.toString().padStart(6, '0'), 25, 65);

        // Lives (hearts)
        ctx.font = '22px serif';
        for (let i = 0; i < MAX_LIVES; i++) {
            ctx.fillStyle = i < lives ? '#ff3264' : 'rgba(255,50,100,0.25)';
            ctx.fillText('♥', 25 + i * 32, 95);
        }

        // Difficulty badge top-right
        const diffColors = { Easy: '#32ff64', Medium: '#0096ff', Hard: '#ff9600', Extreme: '#ff3296' };
        const dc = diffColors[difficulty] || '#ffffff';
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(w - 150, 10, 140, 40, 8);
        ctx.fill();
        ctx.fillStyle = dc;
        ctx.font = 'bold 13px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(difficulty.toUpperCase(), w - 80, 35);

        // Fruits cut small badge
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.roundRect(w - 150, 58, 140, 36, 8);
        ctx.fill();
        ctx.fillStyle = '#ffe632';
        ctx.font = '11px Orbitron, sans-serif';
        ctx.fillText('✂ ' + fruitsCut + ' SLICED', w - 80, 80);

        ctx.textAlign = 'left';

        // Combo flash display
        if (this._comboDisplay) {
            const { count, mult, timer } = this._comboDisplay;
            const ratio = timer / this._comboMaxTimer;
            const scale = ratio < 0.1 ? ratio / 0.1 : ratio > 0.85 ? 1 : 1;
            const alpha = Math.min(1, ratio * 2);

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.textAlign = 'center';
            ctx.font = `bold ${Math.floor(52 * scale)}px Orbitron, sans-serif`;
            ctx.fillStyle = '#ffe632';
            ctx.shadowColor = '#ff9600';
            ctx.shadowBlur = 20;
            ctx.fillText(`${count}x COMBO!`, w / 2, h / 2 - 60);
            ctx.font = `bold ${Math.floor(34 * scale)}px Orbitron, sans-serif`;
            ctx.fillStyle = '#ff6400';
            ctx.shadowColor = '#ff3200';
            ctx.fillText(`x${mult} MULTIPLIER`, w / 2, h / 2 - 20);
            ctx.shadowBlur = 0;
            ctx.restore();
            ctx.textAlign = 'left';
        }

        // FPS debug (small, bottom-left)
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '10px monospace';
        ctx.fillText(`${Math.round(fps)} FPS`, 12, h - 8);

        ctx.restore();
    }
}

// ──────────────────────────────────────────────────────────────
//  drawBladeTrail — neon glow trail
// ──────────────────────────────────────────────────────────────
function drawBladeTrail(ctx, trail, shakeOffset = [0, 0]) {
    if (trail.length < 2) return;
    const [sx, sy] = shakeOffset;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < trail.length - 1; i++) {
        const ratio = 1 - i / trail.length;
        const alpha = ratio * 0.85;
        const width = ratio * 8;
        const [ax, ay] = trail[i];
        const [bx, by] = trail[i + 1];

        // Outer glow pass
        ctx.globalAlpha = alpha * 0.4;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = width + 4;
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        // Inner bright core
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = `hsl(${185 + i * 3}, 100%, 75%)`;
        ctx.lineWidth = width;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
    }

    // Tip glow circle
    if (trail.length > 0) {
        const [tx, ty] = trail[0];
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.restore();
}

// ──────────────────────────────────────────────────────────────
//  UIManager — shows/hides DOM overlay screens
// ──────────────────────────────────────────────────────────────
class UIManager {
    constructor() {
        this._screens = {
            mainMenu: document.getElementById('mainMenu'),
            difficultyMenu: document.getElementById('difficultyMenu'),
            gameOverMenu: document.getElementById('gameOverMenu'),
            loadingOverlay: document.getElementById('loadingOverlay'),
        };
    }

    showScreen(name) {
        Object.entries(this._screens).forEach(([key, el]) => {
            if (!el) return;
            if (key === name) el.classList.remove('hidden');
            else el.classList.add('hidden');
        });
    }

    hideAll() {
        Object.values(this._screens).forEach(el => el && el.classList.add('hidden'));
    }

    setGameOverStats(score, highScore) {
        const scoreEl = document.getElementById('goScore');
        const hsEl = document.getElementById('goHighScore');
        if (scoreEl) scoreEl.textContent = score;
        if (hsEl) hsEl.textContent = highScore;
    }
}
