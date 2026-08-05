"""
settings.py — HCI Slide Controller
Configuration settings, colors, layouts, and custom slide deck definitions.
"""

import json
import os
from typing import Dict, Any, Tuple, List
from enum import Enum, auto
from dataclasses import dataclass

# ═══════════════════════════════════════════════════════════════════════
#  Paths
# ═══════════════════════════════════════════════════════════════════════
BASE_DIR: str = os.path.dirname(os.path.abspath(__file__))
SETTINGS_FILE: str = os.path.join(BASE_DIR, "settings.json")

# ═══════════════════════════════════════════════════════════════════════
#  Display & Layout Settings
# ═══════════════════════════════════════════════════════════════════════
DEFAULT_WIDTH: int = 1280
DEFAULT_HEIGHT: int = 720
FPS: int = 60
TITLE: str = "HCI Gesture Slide Controller"

# ═══════════════════════════════════════════════════════════════════════
#  Modern Academic Theme Colors
# ═══════════════════════════════════════════════════════════════════════
BG_COLOR_TOP: Tuple[int, int, int] = (15, 20, 35)      # Deep Dark Indigo/Slate
BG_COLOR_BOTTOM: Tuple[int, int, int] = (25, 30, 50)   # Dark Blue-Gray

WHITE: Tuple[int, int, int] = (245, 245, 250)
BLACK: Tuple[int, int, int] = (10, 10, 15)
GRAY: Tuple[int, int, int] = (150, 155, 165)
DARK_GRAY: Tuple[int, int, int] = (45, 50, 60)

# Neon/Glow Accent Palette
NEON_BLUE: Tuple[int, int, int] = (0, 168, 255)
NEON_CYAN: Tuple[int, int, int] = (0, 255, 220)
NEON_PINK: Tuple[int, int, int] = (255, 46, 126)
NEON_GREEN: Tuple[int, int, int] = (46, 255, 113)
NEON_PURPLE: Tuple[int, int, int] = (155, 89, 182)
LASER_RED: Tuple[int, int, int] = (255, 40, 40)
GOLD: Tuple[int, int, int] = (241, 196, 15)

# ═══════════════════════════════════════════════════════════════════════
#  Slide Controller Game States
# ═══════════════════════════════════════════════════════════════════════
class GameState(Enum):
    MENU = auto()          # Lobby/Launcher
    PLAYING = auto()       # Active Presentation mode
    SETTINGS = auto()      # Calibration & configuration

# ═══════════════════════════════════════════════════════════════════════
#  Hand Postures
# ═══════════════════════════════════════════════════════════════════════
class HandPosture(Enum):
    UNKNOWN = "No Hand Detected"
    OPEN_PALM = "Open Palm"
    POINTING = "Pointing Index"
    FIST = "Closed Fist"

# ═══════════════════════════════════════════════════════════════════════
#  Gesture Sensitivity & Thresholds
# ═══════════════════════════════════════════════════════════════════════
SWIPE_THRESHOLD: float = 0.10          # Normalized screen width distance
SWIPE_TIME_WINDOW: float = 0.45        # Max duration (seconds) to swipe
SWIPE_COOLDOWN: float = 0.60            # Seconds before another swipe triggers
MIN_DRAW_STEADY_FRAMES: int = 15       # Frames to wait before drawing triggers
DRAW_STEADY_RADIUS: float = 15.0       # Pixels of jitter allowed for drawing

FINGERTIP_SMOOTHING: float = 0.20      # Smoothing weight (lower = faster)
BLADE_TRAIL_LENGTH: int = 15           # Length of history trail

# ═══════════════════════════════════════════════════════════════════════
#  Settings Persistence
# ═══════════════════════════════════════════════════════════════════════
class SettingsManager:
    """Manages system configurations (e.g. webcam, sound, fullscreen)."""

    DEFAULT_SETTINGS: Dict[str, Any] = {
        "width": DEFAULT_WIDTH,
        "height": DEFAULT_HEIGHT,
        "fps": FPS,
        "fullscreen": False,
        "sound_enabled": True,
        "music_volume": 0.3,
        "webcam_index": 0,
        "pen_color": "green",           # green, blue, pink, gold
        "drawing_enabled": True
    }

    def __init__(self) -> None:
        self.settings: Dict[str, Any] = dict(self.DEFAULT_SETTINGS)
        self.load()

    def load(self) -> None:
        try:
            if os.path.exists(SETTINGS_FILE):
                with open(SETTINGS_FILE, "r", encoding="utf-8") as fh:
                    saved = json.load(fh)
                self.settings.update(saved)
        except Exception:
            self.settings = dict(self.DEFAULT_SETTINGS)

    def save(self) -> None:
        try:
            with open(SETTINGS_FILE, "w", encoding="utf-8") as fh:
                json.dump(self.settings, fh, indent=2)
        except Exception:
            pass

    def get(self, key: str, default: Any = None) -> Any:
        return self.settings.get(key, default or self.DEFAULT_SETTINGS.get(key))

    def set(self, key: str, value: Any) -> None:
        self.settings[key] = value
        self.save()

# ═══════════════════════════════════════════════════════════════════════
#  Academic Slides Definition
# ═══════════════════════════════════════════════════════════════════════
@dataclass
class SlideContent:
    title: str
    subtitle: str = ""
    points: List[str] = None
    footer: str = "Gesture Slide Controller"

SLIDE_DECK: List[SlideContent] = [
    SlideContent(
        title="Gesture Presentation Controller",
        subtitle="Human-Computer Interaction (HCI) in Modern Education",
        points=[
            "Presented by: Prof. Rajesh Kumar",
            "Department of Computer Science & Engineering",
            "Classroom Technology Innovation Series"
        ],
        footer="Slide 1 of 5 | Introduction"
    ),
    SlideContent(
        title="System Gestures Cheat Sheet",
        subtitle="Learn the gesture postures and swipe commands",
        points=[
            "1. Open Palm (All Fingers Extended): Swipe Left / Right to navigate slides.",
            "2. Index Pointing (Only Index Extended): Displays Red Laser Pointer.",
            "3. Hover & Draw: Hold index finger steady for 0.5s to start Drawing / Pen Mode.",
            "4. Closed Fist (All Fingers Folded): Instantly clear all annotations on current slide."
        ],
        footer="Slide 2 of 5 | Cheat Sheet"
    ),
    SlideContent(
        title="Interactive Annotation Mode",
        subtitle="Engage with slides directly from the board",
        points=[
            "• Natural Drawing: Illustrate complex engineering diagrams in real-time.",
            "• Smart Recognition: Distinguishes between slide swipes and laser pointer hover.",
            "• Laser Pointer Focus: High contrast glowing red marker guides students.",
            "• Physical Freedom: No clickers, remotes, or whiteboard pens required."
        ],
        footer="Slide 3 of 5 | Feature Overview"
    ),
    SlideContent(
        title="Technical Stack & Architecture",
        subtitle="How it works under the hood",
        points=[
            "• MediaPipe Tasks HandLandmarker: Processes 21 3D coordinates synchronously.",
            "• Threaded Frame Grab: Keeps video input capture separated from Pygame UI render.",
            "• Gesture Detection: Computes fingertip distances relative to joint bases.",
            "• Performance Optimization: Maintained at a smooth, stable 60 FPS."
        ],
        footer="Slide 4 of 5 | Architecture"
    ),
    SlideContent(
        title="Questions & Discussions",
        subtitle="Open Floor Q&A",
        points=[
            "• Feel free to ask questions about the gesture control system.",
            "• Future work: Add voice commands, zoom gestures, and 3D object rotation.",
            "• Project Repository: C:\\Users\\Asus\\...\\AntiGravityFruitNinja",
            "Thank you for attending!"
        ],
        footer="Slide 5 of 5 | Conclusion"
    )
]
