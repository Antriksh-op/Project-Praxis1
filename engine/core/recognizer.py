"""
Praxis Engine — Gesture Recognizer
Rule-based gesture detection with a state machine, debouncing, and cooldowns.
This is the core intelligence of Praxis V1.
"""
import time
import logging
from enum import Enum, auto
from collections import deque
from typing import Optional
from dataclasses import dataclass, field

from core.tracker import (
    HandLandmarks,
    THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP,
    INDEX_PIP, MIDDLE_PIP, RING_PIP, PINKY_PIP,
    WRIST
)
from core.matcher import CustomGestureMatcher, CustomGestureTemplate

logger = logging.getLogger(__name__)


class GestureState(Enum):
    IDLE = auto()
    DETECTING = auto()
    CANDIDATE = auto()
    CONFIRMED = auto()
    EXECUTING = auto()
    COOLDOWN = auto()


class GestureType(str, Enum):
    NONE = "NONE"
    PINCH = "PINCH"
    OPEN_PALM = "OPEN_PALM"
    FIST = "FIST"
    TWO_FINGERS = "TWO_FINGERS"
    SWIPE_LEFT = "SWIPE_LEFT"
    SWIPE_RIGHT = "SWIPE_RIGHT"
    SWIPE_UP = "SWIPE_UP"
    SWIPE_DOWN = "SWIPE_DOWN"
    CUSTOM = "CUSTOM"  # Placeholder value; actual name stored separately


@dataclass
class GestureEvent:
    """Emitted when a gesture is confirmed and ready to execute."""
    gesture: GestureType
    confidence: float
    timestamp: float = field(default_factory=time.time)
    custom_name: str = ""  # populated for CUSTOM gestures

    def to_dict(self) -> dict:
        return {
            "gesture": self.custom_name if self.gesture == GestureType.CUSTOM else self.gesture.value,
            "confidence": round(self.confidence, 3),
            "timestamp": self.timestamp
        }


# ─── Tunable parameters ──────────────────────────────────────────────────────

# How many consecutive frames a gesture must be detected before it's confirmed
CONFIRM_FRAMES = 5

# How many history positions to track for swipe detection
TRAJECTORY_MAXLEN = 20

# Thresholds (all in normalized 0–1 coordinate space)
PINCH_THRESHOLD = 0.06          # max thumb-index distance for pinch
FINGER_EXTENDED_THRESHOLD = 0.05  # min tip-to-pip gap for extended check

# Swipe: minimum horizontal or vertical travel in TRAJECTORY_MAXLEN frames
SWIPE_MIN_DISTANCE = 0.20
SWIPE_DIRECTIONALITY = 2.0      # how much more dominant axis must be vs other

# Cooldown after a gesture fires (seconds)
COOLDOWN_SECONDS = 0.8

# Minimum confidence from hand tracker to consider processing
MIN_HAND_CONFIDENCE = 0.65


class GestureRecognizer:
    """
    Stateful gesture recognizer.
    Feed it HandLandmarks every frame; it returns GestureEvent when a gesture fires.
    """

    def __init__(self):
        self._state = GestureState.IDLE
        self._candidate: GestureType = GestureType.NONE
        self._candidate_custom_name: str = ""
        self._candidate_frames: int = 0
        self._last_fired: float = 0.0
        self._last_gesture_fired: GestureType = GestureType.NONE
        self.custom_matcher = CustomGestureMatcher()

        # Trajectory: stores (x, y) of wrist for swipe detection
        self._trajectory: deque = deque(maxlen=TRAJECTORY_MAXLEN)

        logger.info("GestureRecognizer initialized.")

    @property
    def state(self) -> GestureState:
        return self._state

    def update(self, hands: list[HandLandmarks]) -> Optional[GestureEvent]:
        """
        Process the current frame's hand detections.
        Returns a GestureEvent if a gesture has been confirmed and fires,
        otherwise returns None.
        """
        now = time.monotonic()

        # ── Cooldown gate ─────────────────────────────────────────────────────
        if self._state == GestureState.COOLDOWN:
            if now - self._last_fired < COOLDOWN_SECONDS:
                return None
            self._state = GestureState.IDLE

        # ── No hands detected ─────────────────────────────────────────────────
        if not hands:
            self._reset_candidate()
            self._trajectory.clear()
            return None

        hand = hands[0]
        if hand.confidence < MIN_HAND_CONFIDENCE:
            self._reset_candidate()
            return None

        # Update wrist trajectory for swipe detection
        wx, wy, _ = hand.get(WRIST)
        self._trajectory.append((wx, wy))

        # ── Classify current frame ────────────────────────────────────────────
        # First: check custom templates for a match
        custom_name, custom_conf = self.custom_matcher.match(hand.landmarks)
        if custom_name:
            raw_gesture = GestureType.CUSTOM
            confidence = custom_conf
            custom_label = custom_name
        else:
            raw_gesture, confidence = self._classify(hand)
            custom_label = ""

        # ── State machine ─────────────────────────────────────────────────────
        if raw_gesture == GestureType.NONE:
            self._reset_candidate()
            self._state = GestureState.IDLE
            return None

        self._state = GestureState.DETECTING

        same_candidate = (
            raw_gesture == self._candidate and
            (raw_gesture != GestureType.CUSTOM or custom_label == self._candidate_custom_name)
        )

        if same_candidate:
            self._candidate_frames += 1
        else:
            self._candidate = raw_gesture
            self._candidate_custom_name = custom_label
            self._candidate_frames = 1

        if self._candidate_frames >= CONFIRM_FRAMES:
            self._state = GestureState.CONFIRMED
            self._state = GestureState.EXECUTING
            self._last_fired = now
            self._last_gesture_fired = raw_gesture
            self._state = GestureState.COOLDOWN
            self._reset_candidate()
            event = GestureEvent(gesture=raw_gesture, confidence=confidence, custom_name=custom_label)
            label = custom_label if custom_label else raw_gesture.value
            logger.info(f"Gesture FIRED: {label} ({confidence:.2%})")
            return event
        else:
            self._state = GestureState.CANDIDATE
            return None

    def _classify(self, hand: HandLandmarks) -> tuple[GestureType, float]:
        """
        Apply all rules and return (GestureType, confidence).
        Priority order matters — most specific first.
        """
        # 1. Pinch (thumb + index close together, other fingers don't matter)
        pinch_dist = hand.distance(THUMB_TIP, INDEX_TIP)
        if pinch_dist < PINCH_THRESHOLD:
            confidence = 1.0 - (pinch_dist / PINCH_THRESHOLD)
            return GestureType.PINCH, min(confidence, 1.0)

        # Check finger extension states for pose-based gestures
        index_ext = hand.finger_extended(INDEX_TIP, INDEX_PIP)
        middle_ext = hand.finger_extended(MIDDLE_TIP, MIDDLE_PIP)
        ring_ext = hand.finger_extended(RING_TIP, RING_PIP)
        pinky_ext = hand.finger_extended(PINKY_TIP, PINKY_PIP)

        # Thumb extension: compare tip to CMC
        thumb_tip_x = hand.landmarks[THUMB_TIP].x
        wrist_x = hand.landmarks[WRIST].x
        # Thumb extended if tip is significantly to the side of wrist
        thumb_ext = abs(thumb_tip_x - wrist_x) > 0.08

        extended_count = sum([index_ext, middle_ext, ring_ext, pinky_ext])

        # 2. Two Fingers (index + middle up, ring + pinky down)
        if index_ext and middle_ext and not ring_ext and not pinky_ext:
            confidence = 0.88 + (0.12 * (1 - hand.distance(INDEX_TIP, MIDDLE_TIP) / 0.15))
            return GestureType.TWO_FINGERS, min(confidence, 0.99)

        # 3. Open Palm (all 4 fingers extended)
        if extended_count >= 4:
            return GestureType.OPEN_PALM, 0.90

        # 4. Fist (no fingers extended)
        if extended_count == 0:
            return GestureType.FIST, 0.90

        # 5. Swipe detection (requires trajectory)
        swipe = self._detect_swipe()
        if swipe != GestureType.NONE:
            return swipe, 0.85

        return GestureType.NONE, 0.0

    def _detect_swipe(self) -> GestureType:
        """Analyze wrist trajectory for swipe gestures."""
        if len(self._trajectory) < TRAJECTORY_MAXLEN:
            return GestureType.NONE

        # Compare first quarter vs last quarter of trajectory
        n = len(self._trajectory)
        traj = list(self._trajectory)
        start_x = sum(p[0] for p in traj[:n//4]) / (n // 4)
        start_y = sum(p[1] for p in traj[:n//4]) / (n // 4)
        end_x = sum(p[0] for p in traj[-(n//4):]) / (n // 4)
        end_y = sum(p[1] for p in traj[-(n//4):]) / (n // 4)

        dx = end_x - start_x
        dy = end_y - start_y
        abs_dx = abs(dx)
        abs_dy = abs(dy)

        if abs_dx < SWIPE_MIN_DISTANCE and abs_dy < SWIPE_MIN_DISTANCE:
            return GestureType.NONE

        if abs_dx > abs_dy * SWIPE_DIRECTIONALITY:
            # Horizontal swipe
            # Note: webcam is mirrored, so right movement in image = swipe left
            return GestureType.SWIPE_LEFT if dx > 0 else GestureType.SWIPE_RIGHT
        elif abs_dy > abs_dx * SWIPE_DIRECTIONALITY:
            # Vertical swipe
            return GestureType.SWIPE_DOWN if dy > 0 else GestureType.SWIPE_UP

        return GestureType.NONE

    def _reset_candidate(self):
        self._candidate = GestureType.NONE
        self._candidate_custom_name = ""
        self._candidate_frames = 0

    def get_status(self) -> dict:
        """Return current recognizer state for UI display."""
        return {
            "state": self._state.name,
            "candidate": self._candidate.value,
            "candidate_frames": self._candidate_frames,
            "confirm_frames_needed": CONFIRM_FRAMES,
            "last_gesture": self._last_gesture_fired.value if self._last_gesture_fired else "NONE"
        }
