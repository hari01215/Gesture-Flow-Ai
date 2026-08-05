"""
main.py — Anti-Gravity Fruit Ninja
Game entry point. Handles initial configuration loading and error logging.
"""

import sys
import os
import traceback
import ctypes

# Fix Windows high-DPI scaling blurriness to make the Pygame window crystal clear
if sys.platform == "win32":
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        try:
            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            pass

import pygame

def show_error_window(error_msg: str) -> None:
    """Fallback standard GUI alert box for serious errors."""
    try:
        import tkinter as tk
        from tkinter import messagebox
        root = tk.Tk()
        root.withdraw()
        messagebox.showerror("Anti-Gravity Fruit Ninja: Startup Error", error_msg)
    except ImportError:
        # Console print fallback if tkinter is not installed
        print("="*60)
        print("CRITICAL STARTUP ERROR:")
        print(error_msg)
        print("="*60)

def main() -> None:
    # Redirect stdout and stderr to a log file in the game directory
    log_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "game_output.log")
    try:
        log_file = open(log_path, "w", encoding="utf-8", buffering=1)
        sys.stdout = log_file
        sys.stderr = log_file
    except Exception:
        pass

    try:
        # Import the Game class after error catcher is in place
        from game import Game
        game = Game()
        game.run()
    except Exception as e:
        # Full stack trace description
        tb = traceback.format_exc()
        error_info = f"An unexpected error occurred during game execution:\n\n{e}\n\nTraceback:\n{tb}"
        show_error_window(error_info)
        pygame.quit()
        sys.exit(1)

if __name__ == "__main__":
    main()
