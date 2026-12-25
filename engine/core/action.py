"""
Praxis Engine — Action Executor
Maps gesture events to OS actions (mouse, keyboard, media, etc.)
"""
import time
import logging
import threading
import pyautogui
from enum import Enum
from typing import Optional, Callable

from core.recognizer import GestureType, GestureEvent

logger = logging.getLogger(__name__)

# Prevent pyautogui from throwing exceptions on edge of screen
pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0  # We handle our own timing

# ─── Action types ─────────────────────────────────────────────────────────────

class ActionType(str, Enum):
    NONE = "none"
    # Mouse
    LEFT_CLICK = "left_click"
    RIGHT_CLICK = "right_click"
    DOUBLE_CLICK = "double_click"
    MIDDLE_CLICK = "middle_click"
    SCROLL_UP = "scroll_up"
    SCROLL_DOWN = "scroll_down"
    # Keyboard
    KEY_PRESS = "key_press"
    HOTKEY = "hotkey"
    # Media
    MEDIA_PLAY_PAUSE = "media_play_pause"
    MEDIA_NEXT = "media_next"
    MEDIA_PREVIOUS = "media_previous"
    VOLUME_UP = "volume_up"
    VOLUME_DOWN = "volume_down"
    VOLUME_MUTE = "volume_mute"
    # Windows OS
    SCREENSHOT = "screenshot"
    WIN_SHOW_DESKTOP = "win_show_desktop"
    WIN_MINIMIZE = "win_minimize"
    WIN_SWITCH = "win_switch"
    WIN_TASK_VIEW = "win_task_view"
    WIN_LOCK = "win_lock"
    # Browser
    BROWSER_NEW_TAB = "browser_new_tab"
    BROWSER_CLOSE_TAB = "browser_close_tab"
    BROWSER_REFRESH = "browser_refresh"


# ─── Default gesture → action mappings ────────────────────────────────────────
DEFAULT_GESTURE_ACTIONS: dict[GestureType, dict] = {
    GestureType.PINCH:       {"type": ActionType.LEFT_CLICK},
    GestureType.TWO_FINGERS: {"type": ActionType.RIGHT_CLICK},
    GestureType.OPEN_PALM:   {"type": ActionType.MEDIA_PLAY_PAUSE},
    GestureType.FIST:        {"type": ActionType.WIN_SWITCH},
    GestureType.SWIPE_RIGHT: {"type": ActionType.MEDIA_NEXT},
    GestureType.SWIPE_LEFT:  {"type": ActionType.MEDIA_PREVIOUS},
    GestureType.SWIPE_UP:    {"type": ActionType.VOLUME_UP},
    GestureType.SWIPE_DOWN:  {"type": ActionType.VOLUME_DOWN},
}


class ActionEngine:
    """
    Executes OS actions in response to confirmed gesture events.
    Actions are executed in a background thread to avoid blocking the engine loop.
    """

    def __init__(self, gesture_map: Optional[dict] = None, on_action: Optional[Callable] = None):
        """
        gesture_map: dict of GestureType → action config. Defaults to DEFAULT_GESTURE_ACTIONS.
        on_action: optional callback(gesture, action_type) for UI notification.
        """
        self._map = gesture_map or DEFAULT_GESTURE_ACTIONS.copy()
        self._on_action = on_action
        self._executor = threading.Thread(daemon=True, target=lambda: None)  # Placeholder
        logger.info("ActionEngine initialized.")

    def execute(self, event: GestureEvent):
        """Execute the action mapped to the gesture in a background thread."""
        action_config = self._map.get(event.gesture)
        if not action_config:
            logger.debug(f"No action mapped for gesture: {event.gesture}")
            return

        action_type = action_config["type"]
        t = threading.Thread(
            target=self._run_action,
            args=(event, action_type, action_config),
            daemon=True
        )
        t.start()

    def execute_by_key(self, key, event: GestureEvent):
        """Execute the action mapped to key (enum or raw string)."""
        action_config = self._map.get(key)
        if not action_config:
            # Try ActionType enum conversion for string keys
            try:
                from core.recognizer import GestureType
                enum_key = GestureType(key)
                action_config = self._map.get(enum_key)
            except Exception:
                pass
        if not action_config:
            logger.debug(f"No action mapped for gesture key: {key}")
            return
        action_type_raw = action_config.get("type", "none")
        try:
            action_type = ActionType(action_type_raw) if isinstance(action_type_raw, str) else action_type_raw
        except ValueError:
            action_type = ActionType.NONE
        t = threading.Thread(
            target=self._run_action,
            args=(event, action_type, action_config),
            daemon=True
        )
        t.start()

    def _run_action(self, event: GestureEvent, action_type: ActionType, config: dict):
        """The actual OS interaction — runs off the main thread."""
        try:
            logger.info(f"Executing action: {action_type.value} for {event.gesture.value}")

            if action_type == ActionType.LEFT_CLICK:
                pyautogui.click()

            elif action_type == ActionType.RIGHT_CLICK:
                pyautogui.rightClick()

            elif action_type == ActionType.DOUBLE_CLICK:
                pyautogui.doubleClick()

            elif action_type == ActionType.MIDDLE_CLICK:
                pyautogui.middleClick()

            elif action_type == ActionType.SCROLL_UP:
                pyautogui.scroll(3)

            elif action_type == ActionType.SCROLL_DOWN:
                pyautogui.scroll(-3)

            elif action_type == ActionType.KEY_PRESS:
                key = config.get("key", "space")
                pyautogui.press(key)

            elif action_type == ActionType.HOTKEY:
                keys = config.get("keys", [])
                if keys:
                    pyautogui.hotkey(*keys)

            elif action_type == ActionType.MEDIA_PLAY_PAUSE:
                pyautogui.press("playpause")

            elif action_type == ActionType.MEDIA_NEXT:
                pyautogui.press("nexttrack")

            elif action_type == ActionType.MEDIA_PREVIOUS:
                pyautogui.press("prevtrack")

            elif action_type == ActionType.VOLUME_UP:
                pyautogui.press("volumeup")

            elif action_type == ActionType.VOLUME_DOWN:
                pyautogui.press("volumedown")

            elif action_type == ActionType.VOLUME_MUTE:
                pyautogui.press("volumemute")

            elif action_type == ActionType.WIN_SHOW_DESKTOP:
                pyautogui.hotkey("win", "d")

            elif action_type == ActionType.WIN_MINIMIZE:
                pyautogui.hotkey("win", "down")

            elif action_type == ActionType.WIN_SWITCH:
                pyautogui.hotkey("alt", "tab")

            elif action_type == ActionType.WIN_TASK_VIEW:
                pyautogui.hotkey("win", "tab")

            elif action_type == ActionType.WIN_LOCK:
                pyautogui.hotkey("win", "l")

            elif action_type == ActionType.SCREENSHOT:
                pyautogui.hotkey("win", "shift", "s")

            elif action_type == ActionType.BROWSER_NEW_TAB:
                pyautogui.hotkey("ctrl", "t")

            elif action_type == ActionType.BROWSER_CLOSE_TAB:
                pyautogui.hotkey("ctrl", "w")

            elif action_type == ActionType.BROWSER_REFRESH:
                pyautogui.hotkey("ctrl", "r")

            # Notify UI callback
            if self._on_action:
                self._on_action(event.gesture.value, action_type.value)

        except Exception as e:
            logger.error(f"Action execution failed: {e}")

    def update_mapping(self, gesture, action_config: dict):
        """Update a gesture → action mapping at runtime."""
        self._map[gesture] = action_config
        name = gesture.value if hasattr(gesture, 'value') else str(gesture)
        logger.info(f"Updated mapping: {name} → {action_config}")

    def get_mappings(self) -> dict:
        """Return all current gesture → action mappings as serializable dict."""
        out = {}
        for g, a in self._map.items():
            key = g.value if hasattr(g, 'value') else str(g)
            atype = a["type"].value if hasattr(a["type"], 'value') else str(a["type"])
            out[key] = {"type": atype, **{k: v for k, v in a.items() if k != "type"}}
        return out
