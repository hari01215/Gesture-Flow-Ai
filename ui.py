"""
ui.py — HCI Slide Controller
All user-interface components: buttons, main menu, HUD status bars,
cheat-sheet panels, settings menu, and laser pointer trail renderer.
"""

from __future__ import annotations
import math
from typing import Callable, Optional, Tuple, List, Dict
import pygame

from settings import (
    GameState, HandPosture, WHITE, BLACK, GRAY, DARK_GRAY,
    NEON_BLUE, NEON_CYAN, NEON_PINK, NEON_PURPLE, NEON_GREEN, GOLD,
    SettingsManager, TITLE
)


# ═══════════════════════════════════════════════════════════════════════
#  Font Cache & Helper
# ═══════════════════════════════════════════════════════════════════════
_font_cache: Dict[Tuple[str, int], pygame.font.Font] = {}

def get_font(size: int, bold: bool = False) -> pygame.font.Font:
    """Return cached Pygame system font (Segoe UI or Arial fallback)."""
    key = ("bold" if bold else "regular", size)
    if key not in _font_cache:
        names = "segoeuiblack,segoeui,arial,sans" if bold else "segoeui,arial,sans"
        _font_cache[key] = pygame.font.SysFont(names, size, bold=bold)
    return _font_cache[key]


# ═══════════════════════════════════════════════════════════════════════
#  Glow Text Helper
# ═══════════════════════════════════════════════════════════════════════
def draw_glow_text(surface: pygame.Surface, text: str, font: pygame.font.Font,
                   color: Tuple[int, int, int], x: int, y: int,
                   glow_color: Optional[Tuple[int, int, int]] = None,
                   center: bool = True) -> pygame.Rect:
    glow_color = glow_color or color
    # Core text layer
    core = font.render(text, True, color)
    
    # Shadow/Glow layer
    glow = font.render(text, True, glow_color)
    glow.set_alpha(80)

    if center:
        core_rect = core.get_rect(center=(x, y))
    else:
        core_rect = core.get_rect(topleft=(x, y))

    # Blit offset glow/shadows to simulate a soft radius glow outline without stretching text
    for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, -2), (0, 2), (-2, 0), (2, 0)]:
        surface.blit(glow, core_rect.move(dx, dy))

    surface.blit(core, core_rect)
    return core_rect


# ═══════════════════════════════════════════════════════════════════════
#  Button Component
# ═══════════════════════════════════════════════════════════════════════
class Button:
    """Standard GUI button with hover animation and callbacks."""

    def __init__(self, x: int, y: int, w: int, h: int, text: str,
                 callback: Callable[[], None],
                 color: Tuple[int, int, int] = NEON_BLUE,
                 hover_color: Tuple[int, int, int] = NEON_CYAN,
                 font_size: int = 24) -> None:
        self.rect = pygame.Rect(x - w // 2, y - h // 2, w, h)
        self.text = text
        self.callback = callback
        self.color = color
        self.hover_color = hover_color
        self.font_size = font_size
        self.hovered: bool = False
        self._hover_anim: float = 0.0

    def update(self, mouse_pos: Tuple[int, int]) -> None:
        self.hovered = self.rect.collidepoint(mouse_pos)
        target = 1.0 if self.hovered else 0.0
        self._hover_anim += (target - self._hover_anim) * 0.2

    def handle_click(self, mouse_pos: Tuple[int, int]) -> bool:
        if self.rect.collidepoint(mouse_pos):
            self.callback()
            return True
        return False

    def draw(self, surface: pygame.Surface) -> None:
        r, g, b = self.color
        hr, hg, hb = self.hover_color
        t = self._hover_anim
        fill = (int(r + (hr - r) * t), int(g + (hg - g) * t), int(b + (hb - b) * t))

        # Glow shadow
        glow = pygame.Surface((self.rect.w + 16, self.rect.h + 16), pygame.SRCALPHA)
        pygame.draw.rect(glow, (*fill, int(40 * t + 10)),
                         (0, 0, self.rect.w + 16, self.rect.h + 16),
                         border_radius=12)
        surface.blit(glow, (self.rect.x - 8, self.rect.y - 8))

        # Core body
        body = pygame.Surface((self.rect.w, self.rect.h), pygame.SRCALPHA)
        pygame.draw.rect(body, (*fill, 180), (0, 0, self.rect.w, self.rect.h), border_radius=8)
        pygame.draw.rect(body, (*fill, 255), (0, 0, self.rect.w, self.rect.h), width=2, border_radius=8)
        surface.blit(body, self.rect.topleft)

        # Label
        font = get_font(self.font_size)
        txt = font.render(self.text, True, WHITE)
        txt_rect = txt.get_rect(center=self.rect.center)
        surface.blit(txt, txt_rect)


# ═══════════════════════════════════════════════════════════════════════
#  Main Menu Layout
# ═══════════════════════════════════════════════════════════════════════
class MainMenu:
    """Presentation lobby launcher display."""

    def __init__(self, screen_w: int, screen_h: int,
                 on_start: Callable, on_load_pdf: Callable,
                 on_settings: Callable, on_exit: Callable) -> None:
        cx = screen_w // 2
        btn_w, btn_h = 280, 48
        y0 = screen_h // 2 + 90
        gap = 56

        self.buttons: List[Button] = [
            Button(cx, y0,          btn_w, btn_h, "Start Built-in Slides", on_start,    NEON_BLUE, NEON_CYAN),
            Button(cx, y0 + gap,    btn_w, btn_h, "Load Custom PDF Slides", on_load_pdf, NEON_GREEN, (100, 255, 150)),
            Button(cx, y0 + gap * 2, btn_w, btn_h, "System Settings",      on_settings, NEON_PURPLE, NEON_PINK),
            Button(cx, y0 + gap * 3, btn_w, btn_h, "Exit Controller",      on_exit,     (180, 40, 40), (255, 80, 80)),
        ]
        self.screen_w = screen_w
        self.screen_h = screen_h
        self._time: float = 0.0

    def update(self, mouse_pos: Tuple[int, int], dt: float) -> None:
        self._time += dt
        for btn in self.buttons:
            btn.update(mouse_pos)

    def handle_click(self, mouse_pos: Tuple[int, int]) -> bool:
        for btn in self.buttons:
            if btn.handle_click(mouse_pos):
                return True
        return False

    def draw(self, surface: pygame.Surface, webcam_active: bool = False) -> None:
        # Title text
        title_font = get_font(52, bold=True)
        y_off = math.sin(self._time * 1.5) * 5
        draw_glow_text(surface, TITLE, title_font, NEON_CYAN,
                       self.screen_w // 2, 160 + int(y_off), glow_color=NEON_BLUE)

        # Webcam / Mouse tracking status subtitle
        sub_font = get_font(18)
        if webcam_active:
            sub = sub_font.render("Webcam Tracking Mode: ACTIVE [ON]", True, NEON_GREEN)
        else:
            sub = sub_font.render("Webcam Offline  •  Mouse Control: ACTIVE", True, NEON_PINK)
        sub_rect = sub.get_rect(center=(self.screen_w // 2, 220))
        surface.blit(sub, sub_rect)

        # Instructions / Help Cheat Sheet
        box_rect = pygame.Rect(self.screen_w // 2 - 300, 260, 600, 80)
        pygame.draw.rect(surface, (15, 20, 30, 200), box_rect, border_radius=8)
        pygame.draw.rect(surface, NEON_BLUE, box_rect, width=1, border_radius=8)
        
        info_font = get_font(15)
        line1 = info_font.render("Academic slide controller using air hand gestures.", True, GRAY)
        line2 = info_font.render("Swipes left/right to browse. Point index to draw. Fist to clear.", True, GRAY)
        surface.blit(line1, line1.get_rect(center=(self.screen_w // 2, 285)))
        surface.blit(line2, line2.get_rect(center=(self.screen_w // 2, 315)))

        for btn in self.buttons:
            btn.draw(surface)


# ═══════════════════════════════════════════════════════════════════════
#  HUD & Presentation Overlay
# ═══════════════════════════════════════════════════════════════════════
class HUD:
    """Presentation controller HUD display."""

    def __init__(self, screen_w: int, screen_h: int) -> None:
        self.screen_w = screen_w
        self.screen_h = screen_h
        
        # Gesture actions log
        self.action_text: str = ""
        self.action_timer: float = 0.0

    def log_action(self, text: str) -> None:
        self.action_text = text
        self.action_timer = 2.0  # seconds

    def update(self, dt: float) -> None:
        if self.action_timer > 0:
            self.action_timer = max(0.0, self.action_timer - dt)

    def draw(self, surface: pygame.Surface, posture: HandPosture,
             slide_num: int, total_slides: int, fps: float,
             using_mouse: bool, active_pen_color: Tuple[int, int, int]) -> None:
        # Top-Bar background banner
        pygame.draw.rect(surface, (12, 16, 28, 220), (0, 0, self.screen_w, 45))
        pygame.draw.line(surface, NEON_BLUE, (0, 45), (self.screen_w, 45), 1)

        # 1. Slide Index Counter
        num_font = get_font(18, bold=True)
        num_surf = num_font.render(f"SLIDE {slide_num} / {total_slides}", True, WHITE)
        surface.blit(num_surf, (20, 13))

        # 2. Hand Posture State
        posture_font = get_font(16)
        lbl_surf = posture_font.render("Posture: ", True, GRAY)
        surface.blit(lbl_surf, (self.screen_w // 2 - 120, 14))

        p_color = NEON_GREEN if posture != HandPosture.UNKNOWN else NEON_PINK
        p_surf = posture_font.render(posture.value, True, p_color)
        surface.blit(p_surf, (self.screen_w // 2 - 50, 14))

        # 3. Dynamic Gesture Action Alerts (Slide transition visual pop)
        if self.action_timer > 0:
            alpha = min(255, int(255 * (self.action_timer / 2.0)))
            alert_font = get_font(26, bold=True)
            alert_surf = alert_font.render(self.action_text, True, GOLD)
            alert_surf.set_alpha(alpha)
            alert_rect = alert_surf.get_rect(center=(self.screen_w // 2, 80))
            
            # backing highlight box
            bg = pygame.Surface((alert_rect.w + 30, alert_rect.h + 10), pygame.SRCALPHA)
            bg.fill((20, 25, 40, int(180 * (self.action_timer / 2.0))))
            pygame.draw.rect(bg, (*GOLD, alpha), (0, 0, bg.get_width(), bg.get_height()), width=1, border_radius=4)
            surface.blit(bg, (alert_rect.x - 15, alert_rect.y - 5))
            surface.blit(alert_surf, alert_rect)

        # 4. Calibration Preview Guide
        guide_font = get_font(14)
        if using_mouse:
            guide_txt = "Mode: Keyboard / Mouse Fallback"
            guide_color = GRAY
        else:
            guide_txt = "Webcam Tracking Engaged"
            guide_color = NEON_CYAN
        g_surf = guide_font.render(guide_txt, True, guide_color)
        surface.blit(g_surf, (self.screen_w - 220, 14))

        # 5. Pen color preview indicator dot
        col_lbl = guide_font.render("Pen: ", True, GRAY)
        surface.blit(col_lbl, (self.screen_w - 320, 14))
        pygame.draw.circle(surface, active_pen_color, (self.screen_w - 275, 23), 6)

        # 6. Bottom info bar
        pygame.draw.rect(surface, (12, 16, 28, 200), (0, self.screen_h - 30, self.screen_w, 30))
        pygame.draw.line(surface, DARK_GRAY, (0, self.screen_h - 30), (self.screen_w, self.screen_h - 30), 1)

        help_font = get_font(13)
        help_text = "Swipe Left/Right (Next/Prev)  |  Point index finger (Laser/Draw)  |  Closed Fist (Clear annotations)"
        help_surf = help_font.render(help_text, True, GRAY)
        surface.blit(help_surf, (20, self.screen_h - 22))

        # FPS indicator
        fps_surf = help_font.render(f"FPS: {int(fps)}", True, DARK_GRAY)
        surface.blit(fps_surf, (self.screen_w - 80, self.screen_h - 22))


# ═══════════════════════════════════════════════════════════════════════
#  Settings & Calibration Screen
# ═══════════════════════════════════════════════════════════════════════
class SettingsMenu:
    """Slide Viewer configuration panel."""

    def __init__(self, screen_w: int, screen_h: int,
                 settings_mgr: SettingsManager,
                 on_back: Callable,
                 on_toggle_sound: Callable,
                 on_toggle_fullscreen: Callable,
                 on_cycle_webcam: Callable) -> None:
        self.screen_w = screen_w
        self.screen_h = screen_h
        self.settings = settings_mgr
        self.on_toggle_sound = on_toggle_sound
        self.on_toggle_fullscreen = on_toggle_fullscreen
        self.on_cycle_webcam = on_cycle_webcam

        cx = screen_w // 2
        self.buttons: List[Button] = [
            Button(cx, 220, 320, 48, self._sound_label(), self._toggle_sound, NEON_BLUE, NEON_CYAN),
            Button(cx, 290, 320, 48, self._fs_label(),    self._toggle_fs,    NEON_PURPLE, NEON_PINK),
            Button(cx, 360, 320, 48, self._webcam_label(), self._toggle_webcam, NEON_GREEN, (100, 255, 150)),
            Button(cx, screen_h - 120, 200, 44, "← Back", on_back,            GRAY, WHITE, 22)
        ]

    def _sound_label(self) -> str:
        return "Audio Chimes: ON" if self.settings.get("sound_enabled") else "Audio Chimes: OFF"

    def _fs_label(self) -> str:
        return "Fullscreen: ON" if self.settings.get("fullscreen") else "Fullscreen: OFF"

    def _webcam_label(self) -> str:
        return f"Webcam Source: {self.settings.get('webcam_index', 0)}"

    def _toggle_sound(self) -> None:
        cur = self.settings.get("sound_enabled", True)
        self.settings.set("sound_enabled", not cur)
        self.on_toggle_sound()
        self.buttons[0].text = self._sound_label()

    def _toggle_fs(self) -> None:
        cur = self.settings.get("fullscreen", False)
        self.settings.set("fullscreen", not cur)
        self.on_toggle_fullscreen()
        self.buttons[1].text = self._fs_label()

    def _toggle_webcam(self) -> None:
        self.on_cycle_webcam()
        self.buttons[2].text = self._webcam_label()

    def update(self, mouse_pos: Tuple[int, int], dt: float) -> None:
        for btn in self.buttons:
            btn.update(mouse_pos)

    def handle_click(self, mouse_pos: Tuple[int, int]) -> bool:
        for btn in self.buttons:
            if btn.handle_click(mouse_pos):
                return True
        return False

    def draw(self, surface: pygame.Surface) -> None:
        cx = self.screen_w // 2
        title = get_font(38, bold=True)
        draw_glow_text(surface, "Calibration & Settings", title, NEON_CYAN, cx, 120, glow_color=NEON_BLUE)
        
        info_font = get_font(15)
        info1 = info_font.render("Ensure your webcam is positioned correctly.", True, GRAY)
        info2 = info_font.render("Adjust screen toggles for clean classroom projection.", True, GRAY)
        surface.blit(info1, info1.get_rect(center=(cx, 170)))
        surface.blit(info2, info2.get_rect(center=(cx, 195)))

        for btn in self.buttons:
            btn.draw(surface)


# ═══════════════════════════════════════════════════════════════════════
#  Laser Pointer Trail Renderer
# ═══════════════════════════════════════════════════════════════════════
def draw_blade_trail(surface: pygame.Surface, trail: List[Tuple[float, float]]) -> None:
    """Renders a glowing laser-like tracking pointer with a short fading trail."""
    if not trail:
        return

    # Draw laser pointer core (bright red dot)
    laser_pos = trail[0]
    lx, ly = int(laser_pos[0]), int(laser_pos[1])
    
    # Outer glow
    glow_surf = pygame.Surface((32, 32), pygame.SRCALPHA)
    pygame.draw.circle(glow_surf, (255, 0, 0, 70), (16, 16), 16)
    pygame.draw.circle(glow_surf, (255, 50, 50, 150), (16, 16), 8)
    surface.blit(glow_surf, (lx - 16, ly - 16))
    
    # Core red dot
    pygame.draw.circle(surface, (255, 255, 255), (lx, ly), 4)
    pygame.draw.circle(surface, (255, 0, 0), (lx, ly), 3)

    # Draw fading pointer trail
    if len(trail) >= 2:
        trail_surf = pygame.Surface(surface.get_size(), pygame.SRCALPHA)
        n = len(trail)
        for i in range(n - 1):
            progress = 1.0 - (i / n)  # 1 at tip, 0 at tail
            alpha = int(140 * progress * progress)
            w = max(1, int(3 * progress))
            
            p1 = trail[i]
            p2 = trail[i+1]
            pygame.draw.line(trail_surf, (255, 50, 50, alpha), p1, p2, w)
            
        surface.blit(trail_surf, (0, 0))
