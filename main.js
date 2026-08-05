/**
 * main.js
 * Central game controller — requestAnimationFrame loop, state management, orchestration.
 * Ported from game.py.
 */

(function () {
    'use strict';

    // ── Canvas Setup ────────────────────────────────────────────
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', () => {
        resizeCanvas();
        // Re-init subsystems that depend on dimensions
        if (game) game.handleResize();
    });

    // ── Game Controller ─────────────────────────────────────────
    class Game {
        constructor() {
            this.w = canvas.width;
            this.h = canvas.height;

            // Managers
            this.settingsMgr = new SettingsManager();
            this.highscoreMgr = new HighScoreManager();
            this.soundMgr = new SoundManager();
            this.soundMgr.setEnabled(this.settingsMgr.get('sound_enabled'));

            // Subsystems
            this.particles = new ParticleSystem(this.w, this.h);
            this.fruitMgr = new FruitManager(this.w, this.h, this.settingsMgr.get('difficulty'));
            this.handTracker = new HandTracker(this.w, this.h);
            this.hud = new HUD();
            this.uiMgr = new UIManager();

            // State
            this.state = GameState.MENU;
            this.score = 0;
            this.lives = MAX_LIVES;
            this.fruitsCut = 0;
            this.totalSpawned = 0;
            this.longestCombo = 0;
            this.comboCount = 0;
            this.lastSliceTime = 0;
            this.comboFruitsSliced = [];

            // Timing
            this._lastTime = performance.now();
            this._fps = 60;

            // Nebula background (drawn once to offscreen canvas)
            this._nebulaCanvas = this._createNebula();

            // Wires DOM buttons
            this._bindUI();

            // Show main menu
            this.uiMgr.showScreen('mainMenu');

            // Kick off loop
            this._loop = this._loop.bind(this);
            requestAnimationFrame(this._loop);
        }

        handleResize() {
            this.w = canvas.width;
            this.h = canvas.height;
            this.particles.width = this.w;
            this.particles.height = this.h;
            this.fruitMgr.width = this.w;
            this.fruitMgr.height = this.h;
            this.handTracker.width = this.w;
            this.handTracker.height = this.h;
            this._nebulaCanvas = this._createNebula();
        }

        // ── Nebula ─────────────────────────────────────────────
        _createNebula() {
            const nc = document.createElement('canvas');
            nc.width = canvas.width;
            nc.height = canvas.height;
            const nc_ctx = nc.getContext('2d');
            const w = nc.width, h = nc.height;

            // Gradient background
            const grad = nc_ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, '#04010f');
            grad.addColorStop(0.5, '#060218');
            grad.addColorStop(1, '#020308');
            nc_ctx.fillStyle = grad;
            nc_ctx.fillRect(0, 0, w, h);

            // Nebula clouds
            const clouds = [
                { x: w * 0.3, y: h * 0.4, r: 250, color: 'rgba(60,20,120,0.15)' },
                { x: w * 0.7, y: h * 0.6, r: 200, color: 'rgba(20,50,110,0.13)' },
                { x: w * 0.5, y: h * 0.2, r: 180, color: 'rgba(80,20,80,0.1)' },
            ];
            clouds.forEach(c => {
                const radGrad = nc_ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
                radGrad.addColorStop(0, c.color);
                radGrad.addColorStop(1, 'rgba(0,0,0,0)');
                nc_ctx.fillStyle = radGrad;
                nc_ctx.fillRect(0, 0, w, h);
            });

            return nc;
        }

        // ── UI Binding ─────────────────────────────────────────
        _bindUI() {
            // Main menu
            const btnStart = document.getElementById('btnStart');
            if (btnStart) btnStart.addEventListener('click', () => {
                this.soundMgr.resumeContext();
                this.soundMgr.playMenuClick();
                this.startGame();
            });

            const btnDifficulty = document.getElementById('btnDifficulty');
            if (btnDifficulty) btnDifficulty.addEventListener('click', () => {
                this.soundMgr.resumeContext();
                this.soundMgr.playMenuClick();
                this.changeState(GameState.DIFFICULTY_SELECT);
            });

            // Difficulty menu
            document.querySelectorAll('.diff-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.soundMgr.playMenuClick();
                    const diff = btn.getAttribute('data-diff');
                    this.selectDifficulty(diff);
                });
            });

            const btnBack = document.getElementById('btnBackToMenu');
            if (btnBack) btnBack.addEventListener('click', () => {
                this.soundMgr.playMenuClick();
                this.changeState(GameState.MENU);
            });

            // Game over
            const btnRestart = document.getElementById('btnRestart');
            if (btnRestart) btnRestart.addEventListener('click', () => {
                this.soundMgr.playMenuClick();
                this.startGame();
            });

            const btnGoMenu = document.getElementById('btnGameOverToMenu');
            if (btnGoMenu) btnGoMenu.addEventListener('click', () => {
                this.soundMgr.playMenuClick();
                this.changeState(GameState.MENU);
            });

            // Keyboard
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    if (this.state === GameState.PLAYING) {
                        this.changeState(GameState.PAUSED);
                    } else if (this.state === GameState.PAUSED) {
                        this.changeState(GameState.PLAYING);
                    }
                }
                if ((e.key === 'p' || e.key === 'P') && this.state === GameState.PLAYING) {
                    this.changeState(GameState.PAUSED);
                }
            });

            // Click anywhere to unpause
            canvas.addEventListener('click', () => {
                this.soundMgr.resumeContext();
                if (this.state === GameState.PAUSED) {
                    this.changeState(GameState.PLAYING);
                }
            });
        }

        // ── State Management ───────────────────────────────────
        changeState(newState) {
            this.state = newState;
            this.handTracker.clearTrail();

            if (newState === GameState.MENU) {
                this.uiMgr.showScreen('mainMenu');
                this.soundMgr.startMusic();
            } else if (newState === GameState.DIFFICULTY_SELECT) {
                this.uiMgr.showScreen('difficultyMenu');
            } else if (newState === GameState.PLAYING) {
                this.uiMgr.hideAll();
            } else if (newState === GameState.PAUSED) {
                this.uiMgr.hideAll(); // draw pause overlay on canvas
            } else if (newState === GameState.GAME_OVER) {
                this.uiMgr.showScreen('gameOverMenu');
            }
        }

        startGame() {
            this.score = 0;
            this.lives = MAX_LIVES;
            this.fruitsCut = 0;
            this.totalSpawned = 0;
            this.longestCombo = 0;
            this.comboCount = 0;
            this.lastSliceTime = 0;
            this.comboFruitsSliced = [];
            this.fruitMgr.clear();
            this.handTracker.clearTrail();
            this.soundMgr.startMusic();
            this.changeState(GameState.PLAYING);
        }

        selectDifficulty(diff) {
            this.settingsMgr.set('difficulty', diff);
            this.fruitMgr.setDifficulty(diff);
            this.changeState(GameState.MENU);
        }

        triggerGameOver() {
            this.state = GameState.GAME_OVER;
            this.soundMgr.stopMusic();
            this.soundMgr.playGameOver();

            // Flush combo buffer
            if (this.comboCount >= 2) {
                const mult = getComboMultiplier(this.comboCount);
                this.score += this.comboFruitsSliced.reduce((s, f) => s + f.fruitType.score, 0) * mult;
            } else {
                this.comboFruitsSliced.forEach(f => this.score += f.fruitType.score);
            }
            this.comboCount = 0;
            this.comboFruitsSliced = [];

            this.highscoreMgr.updateScore(this.settingsMgr.get('difficulty'), this.score);
            const hs = this.highscoreMgr.getScore(this.settingsMgr.get('difficulty'));
            this.uiMgr.setGameOverStats(this.score, hs);
            this.uiMgr.showScreen('gameOverMenu');
        }

        // ── Game Loop ──────────────────────────────────────────
        _loop(now) {
            requestAnimationFrame(this._loop);

            let dt = (now - this._lastTime) / 1000;
            this._lastTime = now;
            dt = Math.min(dt, 0.1); // cap
            this._fps = Math.round(1 / (dt || 0.016));

            this.update(dt);
            this.draw();
        }

        update(dt) {
            this.handTracker.update(dt);
            this.particles.update(dt);

            if (this.state === GameState.PLAYING) {
                this.hud.update(dt);
                this.updateGameplay(dt);
            }
        }

        updateGameplay(dt) {
            // Update fruits, get misses
            const missed = this.fruitMgr.update(dt);
            for (const _ of missed) {
                this.lives--;
                this.soundMgr.playMiss();
                if (this.lives <= 0) {
                    this.triggerGameOver();
                    return;
                }
            }

            // Blade sparks
            const trail = this.handTracker.getTrail();
            if (trail.length > 1) {
                this.particles.spawnBladeSpark(trail[0][0], trail[0][1]);
            }

            // Collision check
            this.checkSlicing();

            // Combo timeout
            this.processCombo();
        }

        checkSlicing() {
            const trail = this.handTracker.getTrail();
            if (trail.length < 2) return;
            const fineTrail = CollisionDetector.interpolateTrail(trail, 15);
            const now = performance.now() / 1000;

            for (const fruit of this.fruitMgr.getActiveFruits()) {
                if (CollisionDetector.checkTrailVsCircle(fineTrail, fruit.x, fruit.y, fruit.radius)) {
                    this.fruitMgr.sliceFruit(fruit);
                    this.soundMgr.playSlice();
                    this.particles.spawnSliceEffect(fruit.x, fruit.y, fruit.fruitType.juice, fruit.fruitType.color);
                    this.fruitsCut++;
                    this.comboCount++;
                    this.lastSliceTime = now;
                    this.comboFruitsSliced.push(fruit);
                }
            }
        }

        processCombo() {
            const now = performance.now() / 1000;
            if (this.comboCount > 0 && (now - this.lastSliceTime) > COMBO_TIME_WINDOW) {
                if (this.comboCount >= 2) {
                    const mult = getComboMultiplier(this.comboCount);
                    const comboScore = this.comboFruitsSliced.reduce((s, f) => s + f.fruitType.score, 0) * mult;
                    this.score += comboScore;
                    this.hud.showCombo(this.comboCount, mult);
                    this.soundMgr.playCombo(this.comboCount);

                    if (this.comboFruitsSliced.length > 0) {
                        const ax = this.comboFruitsSliced.reduce((s, f) => s + f.x, 0) / this.comboFruitsSliced.length;
                        const ay = this.comboFruitsSliced.reduce((s, f) => s + f.y, 0) / this.comboFruitsSliced.length;
                        this.particles.spawnComboEffect(ax, ay);
                    }

                    if (this.comboCount > this.longestCombo) this.longestCombo = this.comboCount;
                } else {
                    this.comboFruitsSliced.forEach(f => this.score += f.fruitType.score);
                }
                this.comboCount = 0;
                this.comboFruitsSliced = [];
            }
        }

        // ── Drawing ────────────────────────────────────────────
        draw() {
            const w = canvas.width;
            const h = canvas.height;
            const shake = this.particles.getShakeOffset();

            // Layer 1: Nebula background
            ctx.drawImage(this._nebulaCanvas, 0, 0);

            // Layer 2: Stars + dust
            this.particles.drawBackground(ctx, shake);

            if (this.state === GameState.MENU) {
                this._drawMenuCanvas(w, h);
            } else if (this.state === GameState.DIFFICULTY_SELECT) {
                // DOM handles this
            } else if (this.state === GameState.PLAYING) {
                this.fruitMgr.draw(ctx, shake);
                drawBladeTrail(ctx, this.handTracker.getTrail(), shake);
                this.particles.drawForeground(ctx, shake);
                this.hud.draw(ctx, this.score, this.lives, this.comboCount, this._fps,
                    this.settingsMgr.get('difficulty'), this.fruitsCut);

                // Hand not detected warning
                if (!this.handTracker.usingMouse && !this.handTracker.getPosition()) {
                    this._drawHandWarning(ctx, w, h);
                }
            } else if (this.state === GameState.PAUSED) {
                this.fruitMgr.draw(ctx, [0, 0]);
                this.particles.drawForeground(ctx, [0, 0]);
                this._drawPauseOverlay(ctx, w, h);
            } else if (this.state === GameState.GAME_OVER) {
                this.fruitMgr.draw(ctx, [0, 0]);
                this.particles.drawForeground(ctx, [0, 0]);
                // DOM overlay handles the game over screen
            }

            // Neon cursor ring (always draw in play/pause)
            if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
                const pos = this.handTracker.getPosition();
                if (pos) {
                    ctx.save();
                    ctx.strokeStyle = '#00ffff';
                    ctx.lineWidth = 2;
                    ctx.shadowColor = '#00ffff';
                    ctx.shadowBlur = 8;
                    ctx.beginPath();
                    ctx.arc(pos[0], pos[1], 5, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }
            }
        }

        _drawMenuCanvas(w, h) {
            // Animated title glow pulse on canvas (behind DOM)
            const t = performance.now() / 1000;
            const pulse = 0.5 + 0.5 * Math.sin(t * 1.5);
            ctx.save();
            ctx.globalAlpha = 0.06 + pulse * 0.08;
            const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
            grad.addColorStop(0, '#00ffff');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
        }

        _drawPauseOverlay(ctx, w, h) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.65)';
            ctx.fillRect(0, 0, w, h);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 52px Orbitron, sans-serif';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 20;
            ctx.fillText('PAUSED', w / 2, h / 2 - 20);

            ctx.font = '18px Orbitron, sans-serif';
            ctx.fillStyle = '#00ccff';
            ctx.shadowBlur = 8;
            ctx.fillText('Press ESC / P or click to Resume', w / 2, h / 2 + 30);
            ctx.shadowBlur = 0;
            ctx.textAlign = 'left';
            ctx.restore();
        }

        _drawHandWarning(ctx, w, h) {
            const t = performance.now() / 1000;
            const alpha = 0.5 + 0.45 * Math.sin(t * 6);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(15,5,5,0.8)';
            ctx.beginPath();
            ctx.roundRect(w / 2 - 250, h - 70, 500, 40, 8);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,100,100,0.8)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(w / 2 - 250, h - 70, 500, 40, 8);
            ctx.stroke();
            ctx.fillStyle = '#ff6464';
            ctx.font = 'bold 13px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('[!] HAND NOT DETECTED — Place hand in front of webcam', w / 2, h - 44);
            ctx.textAlign = 'left';
            ctx.restore();
        }
    }

    // ── Entry Point ────────────────────────────────────────────
    let game = null;

    // Wait for DOM
    window.addEventListener('load', () => {
        game = new Game();
    });

})();
