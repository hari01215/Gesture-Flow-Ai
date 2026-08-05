/**
 * handTracker.js
 * Input controller: MediaPipe Hands via webcam with mouse fallback.
 * Ported from hand_tracker.py.
 */

class HandTracker {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.usingMouse = true;
        this._trail = [];
        this._maxTrailLen = BLADE_TRAIL_LENGTH;
        this._smoothedPos = null;
        this._rawPos = null;
        this._hands = null;
        this._camera = null;
        this._webcamReady = false;
        this._previewCtx = null;

        // Mouse tracking
        this._mousePos = [width / 2, height / 2];
        this._setupMouseTracking();
    }

    _setupMouseTracking() {
        document.addEventListener('mousemove', (e) => {
            const canvas = document.getElementById('gameCanvas');
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            this._mousePos = [e.clientX - rect.left, e.clientY - rect.top];
        });

        document.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const canvas = document.getElementById('gameCanvas');
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const touch = e.touches[0];
            this._mousePos = [touch.clientX - rect.left, touch.clientY - rect.top];
        }, { passive: false });
    }

    async startWebcam() {
        const loadingEl = document.getElementById('loadingOverlay');
        if (loadingEl) loadingEl.classList.remove('hidden');

        try {
            // Attempt to initialize MediaPipe Hands if available
            if (typeof Hands === 'undefined') {
                throw new Error('MediaPipe not loaded');
            }

            this._hands = new Hands({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
            });

            this._hands.setOptions({
                maxNumHands: 1,
                modelComplexity: 1,
                minDetectionConfidence: 0.7,
                minTrackingConfidence: 0.5,
            });

            this._hands.onResults((results) => this._onHandResults(results));

            const videoEl = document.getElementById('webcamVideo');
            const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
            videoEl.srcObject = stream;
            videoEl.play();

            this._camera = new Camera(videoEl, {
                onFrame: async () => {
                    await this._hands.send({ image: videoEl });
                },
                width: 320,
                height: 240,
            });
            this._camera.start();

            this.usingMouse = false;
            this._webcamReady = true;

            const previewEl = document.getElementById('webcamPreview');
            if (previewEl) previewEl.classList.remove('hidden');
            const prevCanvas = document.getElementById('previewCanvas');
            if (prevCanvas) {
                this._previewCtx = prevCanvas.getContext('2d');
                prevCanvas.width = 160;
                prevCanvas.height = 120;
            }
        } catch (err) {
            console.warn('Hand tracking unavailable, falling back to mouse:', err.message);
            this.usingMouse = true;
        } finally {
            if (loadingEl) loadingEl.classList.add('hidden');
        }
    }

    _onHandResults(results) {
        if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
            this._rawPos = null;
            return;
        }
        // Use index fingertip (landmark 8)
        const lm = results.multiHandLandmarks[0][8];
        // Mirror X for selfie view
        const x = (1 - lm.x) * this.width;
        const y = lm.y * this.height;
        this._rawPos = [x, y];

        // Draw webcam preview
        if (this._previewCtx && results.image) {
            this._previewCtx.drawImage(results.image, 0, 0, 160, 120);
        }
    }

    update(dt) {
        let targetPos;
        if (this.usingMouse) {
            targetPos = [...this._mousePos];
        } else {
            targetPos = this._rawPos ? [...this._rawPos] : null;
        }

        if (targetPos) {
            if (!this._smoothedPos) {
                this._smoothedPos = targetPos;
            } else {
                const alpha = FINGERTIP_SMOOTHING;
                this._smoothedPos = [
                    this._smoothedPos[0] * (1 - alpha) + targetPos[0] * alpha,
                    this._smoothedPos[1] * (1 - alpha) + targetPos[1] * alpha,
                ];
            }

            // Add to trail
            this._trail.unshift([...this._smoothedPos]);
            if (this._trail.length > this._maxTrailLen) {
                this._trail.pop();
            }
        }
    }

    getTrail() {
        return this._trail;
    }

    getPosition() {
        return this._smoothedPos;
    }

    clearTrail() {
        this._trail = [];
        this._smoothedPos = null;
    }

    stop() {
        if (this._camera) {
            try { this._camera.stop(); } catch (e) {}
        }
        if (this._hands) {
            try { this._hands.close(); } catch (e) {}
        }
    }
}
