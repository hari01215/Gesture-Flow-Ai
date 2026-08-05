/**
 * settings.js
 * Contains game constants, configurations, and difficulty presets.
 */

const GameState = {
    MENU: 0,
    PLAYING: 1,
    PAUSED: 2,
    GAME_OVER: 3,
    DIFFICULTY_SELECT: 4
};

const Difficulty = {
    EASY: "Easy",
    MEDIUM: "Medium",
    HARD: "Hard",
    EXTREME: "Extreme"
};

const DIFFICULTY_PRESETS = {
    [Difficulty.EASY]: {
        fruit_speed_min: 1.0, fruit_speed_max: 2.5,
        max_fruits: 4, spawn_interval: 2.0,
        zigzag_chance: 0.1, circular_chance: 0.05,
        direction_change_rate: 0.005, speed_variation: 0.0,
    },
    [Difficulty.MEDIUM]: {
        fruit_speed_min: 1.5, fruit_speed_max: 3.5,
        max_fruits: 6, spawn_interval: 1.5,
        zigzag_chance: 0.2, circular_chance: 0.1,
        direction_change_rate: 0.015, speed_variation: 0.1,
    },
    [Difficulty.HARD]: {
        fruit_speed_min: 2.0, fruit_speed_max: 4.5,
        max_fruits: 8, spawn_interval: 1.0,
        zigzag_chance: 0.35, circular_chance: 0.2,
        direction_change_rate: 0.025, speed_variation: 0.2,
    },
    [Difficulty.EXTREME]: {
        fruit_speed_min: 2.5, fruit_speed_max: 5.5,
        max_fruits: 12, spawn_interval: 0.6,
        zigzag_chance: 0.5, circular_chance: 0.3,
        direction_change_rate: 0.04, speed_variation: 0.4,
    }
};

const FRUIT_TYPES = [
    { name: "Apple", color: "#dc1e1e", interior: "#fff0c8", juice: "#dc3232", score: 10, base_radius: 32 },
    { name: "Orange", color: "#ffa014", interior: "#ffdc96", juice: "#ffa028", score: 15, base_radius: 34 },
    { name: "Banana", color: "#ffe632", interior: "#ffffc8", juice: "#ffe646", score: 12, base_radius: 30 },
    { name: "Mango", color: "#ffb41e", interior: "#ffd278", juice: "#ffb432", score: 18, base_radius: 36 },
    { name: "Watermelon", color: "#28a028", interior: "#ff5050", juice: "#ff3c3c", score: 30, base_radius: 45 },
    { name: "Pineapple", color: "#e6b41e", interior: "#ffe682", juice: "#e6be32", score: 35, base_radius: 40 },
    { name: "Strawberry", color: "#dc143c", interior: "#ffb4b4", juice: "#dc2846", score: 20, base_radius: 28 },
    { name: "Kiwi", color: "#785028", interior: "#78c832", juice: "#78c83c", score: 25, base_radius: 30 },
];

const MAX_LIVES = 3;
const COMBO_TIME_WINDOW = 1.2;
const BLADE_TRAIL_LENGTH = 25;
const FINGERTIP_SMOOTHING = 0.35;
const SPAWN_REGIONS = ["bottom", "left", "right", "bottom_left", "bottom_right"];

function getComboMultiplier(comboCount) {
    if (comboCount >= 4) return 5;
    if (comboCount === 3) return 3;
    if (comboCount === 2) return 2;
    return 1;
}

class SettingsManager {
    constructor() {
        this.settings = {
            difficulty: Difficulty.MEDIUM,
            sound_enabled: true
        };
        this.load();
    }
    load() {
        const saved = localStorage.getItem("agfn_settings");
        if (saved) {
            try { Object.assign(this.settings, JSON.parse(saved)); } catch (e) {}
        }
    }
    save() {
        localStorage.setItem("agfn_settings", JSON.stringify(this.settings));
    }
    get(key) { return this.settings[key]; }
    set(key, val) { this.settings[key] = val; this.save(); }
}

class HighScoreManager {
    constructor() {
        this.scores = {};
        this.load();
    }
    load() {
        const saved = localStorage.getItem("agfn_highscores");
        if (saved) {
            try { this.scores = JSON.parse(saved); } catch(e) {}
        }
    }
    save() {
        localStorage.setItem("agfn_highscores", JSON.stringify(this.scores));
    }
    getScore(diff) {
        return this.scores[diff] || 0;
    }
    updateScore(diff, score) {
        if (score > this.getScore(diff)) {
            this.scores[diff] = score;
            this.save();
            return true;
        }
        return false;
    }
}
