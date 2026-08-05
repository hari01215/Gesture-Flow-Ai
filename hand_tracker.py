"""
hand_tracker.py — HCI Slide Controller
Webcam hand posture classifier and gesture swipe recognition using MediaPipe Tasks.
Runs in a background thread for optimal performance.
"""

from __future__ import annotations
import threading
import time
from typing import List, Tuple, Optional
import pygame

from settings import (
    BLADE_TRAIL_LENGTH, FINGERTIP_SMOOTHING,
    SWIPE_THRESHOLD, SWIPE_TIME_WINDOW, SWIPE_COOLDOWN, HandPosture
)

# Optional imports — the application falls back to mouse if webcam is not present.
try:
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    _HAS_CV2 = True
except ImportError:
    _HAS_CV2 = False


class HandTracker:
    """
    Detects the index fingertip, classifies hand postures (Open Palm, Pointing, Fist),
    and tracks wrist movements to register swipe gestures (Left/Right/Up/Down).
    """

    def __init__(self, screen_w: int, screen_h: int, webcam_index: int = 0) -> None:
        self.screen_w = screen_w
        self.screen_h = screen_h
        self.webcam_index = webcam_index

        # Output states
        self._position: Optional[Tuple[float, float]] = None
        self._raw_position: Optional[Tuple[float, float]] = None
        self.trail: List[Tuple[float, float]] = []

        # Presentation specific tracker variables
        self.current_posture: HandPosture = HandPosture.UNKNOWN
        self.pending_swipe: Optional[str] = None
        
        # Internal swipe detection states
        self._wrist_history: List[Tuple[float, float, float]] = []  # (x, y, timestamp)
        self._last_swipe_time: float = 0.0

        # Threading handles
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._lock = threading.Lock()

        # Webcam handles
        self._cap: Optional[cv2.VideoCapture] = None
        self._hands: Optional[vision.HandLandmarker] = None
        self.webcam_available: bool = False
        self.using_mouse: bool = True
        self._webcam_frame: Optional[cv2.Mat] = None

        import os
        self._model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_landmarker.task")

    # ══════════════════════════════════════════════════════════════════
    #  Lifecycle
    # ══════════════════════════════════════════════════════════════════
    def start(self) -> None:
        """Attempt to open webcam and begin tracking thread."""
        if not _HAS_CV2:
            print("[Tracker] OpenCV or MediaPipe is not installed. Using mouse.")
            self.using_mouse = True
            return

        try:
            print(f"[Tracker] Attempting to open webcam index {self.webcam_index}...")
            self._cap = cv2.VideoCapture(self.webcam_index, cv2.CAP_DSHOW)
            if not self._cap or not self._cap.isOpened():
                print("[Tracker] CAP_DSHOW failed. Retrying with default backend...")
                self._cap = cv2.VideoCapture(self.webcam_index)
            
            if not self._cap or not self._cap.isOpened():
                raise RuntimeError(f"Could not open webcam index {self.webcam_index}")

            self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            self._cap.set(cv2.CAP_PROP_FPS, 30)
            print("[Tracker] Webcam initialized successfully.")

            print("[Tracker] Initializing MediaPipe Tasks HandLandmarker...")
            base_options = python.BaseOptions(model_asset_path=self._model_path)
            options = vision.HandLandmarkerOptions(
                base_options=base_options,
                running_mode=vision.RunningMode.IMAGE,
                num_hands=1,
                min_hand_detection_confidence=0.5,
                min_hand_presence_confidence=0.5,
            )
            self._hands = vision.HandLandmarker.create_from_options(options)
            print("[Tracker] MediaPipe Tasks HandLandmarker initialized successfully.")
            
            self.webcam_available = True
            self.using_mouse = False

            self._stop_event.clear()
            self._thread = threading.Thread(target=self._capture_loop, daemon=True)
            self._thread.start()
            print("[Tracker] Capture thread started.")
        except Exception as e:
            print(f"[Tracker] Failed to start webcam: {e}")
            import traceback
            traceback.print_exc()
            self.webcam_available = False
            self.using_mouse = True

    def stop(self) -> None:
        """Cleanly shut down the capture thread."""
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.0)
        if self._cap is not None:
            self._cap.release()
        if self._hands is not None:
            self._hands.close()

    # ══════════════════════════════════════════════════════════════════
    #  Per-frame update (call from game loop)
    # ══════════════════════════════════════════════════════════════════
    def update(self, mouse_pos: Optional[Tuple[int, int]] = None) -> None:
        """Update smoothed fingertip tracking trail and lock posture state."""
        if self.using_mouse:
            if mouse_pos is not None:
                raw = (float(mouse_pos[0]), float(mouse_pos[1]))
            else:
                raw = None
            self.current_posture = HandPosture.POINTING if pygame.mouse.get_pressed()[0] else HandPosture.UNKNOWN
        else:
            with self._lock:
                raw = self._raw_position

        if raw is None:
            self._position = None
            return

        # Exponential smoothing
        if self._position is None:
            self._position = raw
        else:
            s = FINGERTIP_SMOOTHING
            self._position = (
                self._position[0] * s + raw[0] * (1 - s),
                self._position[1] * s + raw[1] * (1 - s),
            )

        # Update trail
        self.trail.insert(0, self._position)
        if len(self.trail) > BLADE_TRAIL_LENGTH:
            self.trail = self.trail[:BLADE_TRAIL_LENGTH]

    # ── Public Getters ─────────────────────────────────────────────────
    def get_position(self) -> Optional[Tuple[float, float]]:
        return self._position

    def get_trail(self) -> List[Tuple[float, float]]:
        return list(self.trail)

    def clear_trail(self) -> None:
        self.trail.clear()

    def get_pending_swipe(self) -> Optional[str]:
        """Fetch and instantly clear the pending swipe gesture."""
        swipe = self.pending_swipe
        self.pending_swipe = None
        return swipe

    def get_webcam_surface(self, target_w: int = 160, target_h: int = 120) -> Optional[pygame.Surface]:
        """Convert the current webcam frame into a Pygame surface for overlay visualization."""
        if not _HAS_CV2 or not self.webcam_available:
            return None
        with self._lock:
            if self._webcam_frame is None:
                return None
            frame = self._webcam_frame.copy()
            raw = self._raw_position

        # Resize frame to target preview size
        frame = cv2.resize(frame, (target_w, target_h))

        # Draw indicator dot on the tracked fingertip in the preview
        if raw is not None:
            px = int((raw[0] / self.screen_w) * target_w)
            py = int((raw[1] / self.screen_h) * target_h)
            cv2.circle(frame, (px, py), 5, (0, 255, 220), -1)  # Cyan dot
            cv2.circle(frame, (px, py), 7, (255, 255, 255), 1)  # White ring

        # Convert BGR to RGB
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        # Create pygame surface and convert to copy data out of temp buffer scope
        surf = pygame.image.fromstring(rgb.tobytes(), (target_w, target_h), "RGB").convert()
        return surf

    # ══════════════════════════════════════════════════════════════════
    #  Capture Thread Loop (Private)
    # ══════════════════════════════════════════════════════════════════
    def _capture_loop(self) -> None:
        """Continuously grab frames, classify postures, and calculate swipe gestures."""
        print("[Tracker] Background capture loop thread started.")
        missed_frames = 0
        try:
            while not self._stop_event.is_set():
                ret, frame = self._cap.read()
                if not ret:
                    missed_frames += 1
                    if missed_frames % 100 == 0:
                        print(f"[Tracker] Warning: Webcam failed to read {missed_frames} frames consecutively.")
                    time.sleep(0.01)
                    continue
                
                missed_frames = 0  # reset on successful read

                # Mirror horizontally so hand movement feels natural
                frame = cv2.flip(frame, 1)
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                
                # Run MediaPipe hand processing
                mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                results = self._hands.detect(mp_image)

                with self._lock:
                    self._webcam_frame = frame
                    
                    if results.hand_landmarks:
                        # Extract landmark lists
                        hand = results.hand_landmarks[0]
                        wrist = hand[0]
                        
                        # 1. Classify Posture (Index, Middle, Ring, Pinky extended checks)
                        # extended = tip.y < pip.y (smaller y coordinates are higher on screen)
                        idx_ext = hand[8].y < hand[6].y
                        mid_ext = hand[12].y < hand[10].y
                        rng_ext = hand[16].y < hand[14].y
                        pnk_ext = hand[20].y < hand[18].y
                        
                        ext_count = sum([idx_ext, mid_ext, rng_ext, pnk_ext])
                        
                        # Categorize postures
                        if ext_count == 4:
                            self.current_posture = HandPosture.OPEN_PALM
                        elif idx_ext and ext_count == 1:
                            self.current_posture = HandPosture.POINTING
                        elif ext_count == 0:
                            self.current_posture = HandPosture.FIST
                        else:
                            self.current_posture = HandPosture.UNKNOWN

                        # If pointing, set raw cursor position to index fingertip
                        if self.current_posture == HandPosture.POINTING:
                            self._raw_position = (hand[8].x * self.screen_w, hand[8].y * self.screen_h)
                        else:
                            self._raw_position = None

                        # 2. Track Wrist Position for Swipe Detection
                        now = time.time()
                        self._wrist_history.append((wrist.x, wrist.y, now))
                        
                        # Keep history of last 12 frames
                        if len(self._wrist_history) > 12:
                            self._wrist_history.pop(0)

                        # Process hand wave swipes with cooldown
                        if (now - self._last_swipe_time) > SWIPE_COOLDOWN:
                            if len(self._wrist_history) >= 4:
                                oldest = self._wrist_history[0]
                                newest = self._wrist_history[-1]
                                
                                dx = newest[0] - oldest[0]
                                dy = newest[1] - oldest[1]
                                dt = newest[2] - oldest[2]
                                
                                if dt > 0 and dt <= SWIPE_TIME_WINDOW:
                                    if abs(dx) > SWIPE_THRESHOLD:
                                        if dx > 0:
                                            self.pending_swipe = "right"
                                            print("[Tracker] Gesture: Swipe Right -> Next Slide")
                                        else:
                                            self.pending_swipe = "left"
                                            print("[Tracker] Gesture: Swipe Left -> Prev Slide")
                                        self._last_swipe_time = now
                                        self._wrist_history.clear()
                                    # Vertical swipes
                                    elif abs(dy) > abs(dx) and abs(dy) > SWIPE_THRESHOLD:
                                        if dy < 0:
                                            self.pending_swipe = "up"
                                            print("[Tracker] Gesture: Swipe Up")
                                        else:
                                            self.pending_swipe = "down"
                                            print("[Tracker] Gesture: Swipe Down")
                                        self._last_swipe_time = now
                                        self._wrist_history.clear()
                    else:
                        self.current_posture = HandPosture.UNKNOWN
                        self._raw_position = None
                        self._wrist_history.clear()

                # Throttle to ~30 fps to keep CPU usage reasonable
                time.sleep(0.016)
        except Exception as e:
            print(f"[Tracker] Error in capture thread loop: {e}")
            import traceback
            traceback.print_exc()
            with self._lock:
                self.webcam_available = False
                self.using_mouse = True
                self.current_posture = HandPosture.UNKNOWN
