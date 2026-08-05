"""
sound.py — HCI Slide Controller
Runtime-synthesized presentation audio effects using NumPy.
No external audio files required.
"""

from __future__ import annotations
import math
import numpy as np
import pygame


class SoundManager:
    """
    Generates and manages presentation-appropriate audio feedback.
    All sounds are synthesized at startup using NumPy.
    """

    SAMPLE_RATE: int = 44100

    def __init__(self) -> None:
        self.enabled: bool = True
        self.volume: float = 0.5
        self._sounds_built: bool = False
        self.sounds: dict[str, pygame.mixer.Sound] = {}

    def init(self) -> None:
        """Initialize and synthesize waveforms after pygame.mixer is ready."""
        self._build_sounds()
        self._sounds_built = True

    def play(self, name: str) -> None:
        if not self.enabled or not self._sounds_built:
            return
        snd = self.sounds.get(name)
        if snd:
            snd.set_volume(self.volume)
            snd.play()

    def play_slide_change(self) -> None:
        self.play("slide_change")

    def play_clear(self) -> None:
        self.play("clear")

    def play_mode_switch(self) -> None:
        self.play("mode_switch")

    def play_menu_click(self) -> None:
        self.play("click")

    def set_enabled(self, value: bool) -> None:
        self.enabled = value

    def set_music_volume(self, vol: float) -> None:
        self.volume = max(0.0, min(1.0, vol))

    # ══════════════════════════════════════════════════════════════════
    #  Waveform Generators (Private)
    # ══════════════════════════════════════════════════════════════════
    def _build_sounds(self) -> None:
        sr = self.SAMPLE_RATE

        # Slide change: soft air swoosh (white noise sweep)
        swoosh_len = 0.35
        t = np.linspace(0, swoosh_len, int(sr * swoosh_len), endpoint=False)
        noise = np.random.uniform(-1.0, 1.0, len(t))
        # Bandpass envelope (rise and fall)
        env = np.sin(np.pi * (t / swoosh_len)) ** 2
        # Smooth low-pass-like filter sweep via modulation
        freq_mod = np.sin(np.pi * (t / swoosh_len))
        swoosh = noise * env * freq_mod * 0.4
        self.sounds["slide_change"] = self._make_sound(swoosh)

        # Annotation clear: clear metallic crystal chime (two clean high frequencies)
        chime_len = 0.5
        t_chime = np.linspace(0, chime_len, int(sr * chime_len), endpoint=False)
        tone1 = np.sin(2 * math.pi * 1200 * t_chime)
        tone2 = np.sin(2 * math.pi * 1500 * t_chime)
        decay = np.exp(-7.0 * t_chime)
        chime = (tone1 * 0.5 + tone2 * 0.3) * decay * 0.5
        self.sounds["clear"] = self._make_sound(chime)

        # Mode switch: light high-pitch double beep
        beep_len = 0.04
        t_beep = np.linspace(0, beep_len, int(sr * beep_len), endpoint=False)
        beep1 = np.sin(2 * math.pi * 880 * t_beep)
        beep2 = np.sin(2 * math.pi * 1100 * t_beep)
        silent_gap = np.zeros(int(sr * 0.03))
        
        switch_wave = np.concatenate([
            beep1 * np.exp(-15.0 * t_beep) * 0.3,
            silent_gap,
            beep2 * np.exp(-15.0 * t_beep) * 0.3
        ])
        self.sounds["mode_switch"] = self._make_sound(switch_wave)

        # Click: clean GUI tick
        click_len = 0.015
        t_click = np.linspace(0, click_len, int(sr * click_len), endpoint=False)
        click = np.sin(2 * math.pi * 1000 * t_click) * np.exp(-30.0 * t_click) * 0.25
        self.sounds["click"] = self._make_sound(click)

    @staticmethod
    def _make_sound(wave: np.ndarray) -> pygame.mixer.Sound:
        wave = np.clip(wave, -1.0, 1.0)
        pcm = (wave * 32767).astype(np.int16)
        stereo = np.column_stack((pcm, pcm)).copy(order="C")
        return pygame.mixer.Sound(buffer=stereo)
