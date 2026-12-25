"""
Praxis Engine — Hand Tracker
MediaPipe 1.0 Tasks API wrapper for hand landmark detection.
"""
import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from mediapipe.tasks.python.vision import HandLandmarkerOptions, RunningMode
import numpy as np
import urllib.request
import os
import logging
from typing import Optional, List
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# MediaPipe landmark indices (21 landmarks per hand)
WRIST = 0
THUMB_CMC, THUMB_MCP, THUMB_IP, THUMB_TIP = 1, 2, 3, 4
INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP = 5, 6, 7, 8
MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP = 9, 10, 11, 12
RING_MCP, RING_PIP, RING_DIP, RING_TIP = 13, 14, 15, 16
PINKY_MCP, PINKY_PIP, PINKY_DIP, PINKY_TIP = 17, 18, 19, 20

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "hand_landmarker.task")
MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task"


def _ensure_model():
    """Download the MediaPipe hand landmarker model if not present."""
    if not os.path.exists(MODEL_PATH):
        logger.info(f"Downloading hand landmarker model to {MODEL_PATH}...")
        try:
            urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
            logger.info("Model downloaded successfully.")
        except Exception as e:
            logger.error(f"Failed to download model: {e}")
            raise RuntimeError(
                "Could not download MediaPipe hand landmarker model. "
                "Check your internet connection and try again."
            ) from e


class _Landmark:
    """Simple landmark wrapper to unify old and new API coordinates."""
    def __init__(self, x: float, y: float, z: float):
        self.x = x
        self.y = y
        self.z = z


@dataclass
class HandLandmarks:
    """Holds the 21 landmark coordinates of one detected hand."""
    landmarks: list  # list of _Landmark objects
    handedness: str  # 'Left' or 'Right'
    confidence: float

    def get(self, index: int) -> tuple:
        lm = self.landmarks[index]
        return (lm.x, lm.y, lm.z)

    def distance(self, a: int, b: int) -> float:
        ax, ay, _ = self.get(a)
        bx, by, _ = self.get(b)
        return float(np.sqrt((ax - bx) ** 2 + (ay - by) ** 2))

    def finger_extended(self, tip: int, pip: int) -> bool:
        """Tip y < pip y in image-space means finger is pointing up (extended)."""
        return self.landmarks[tip].y < self.landmarks[pip].y

    def to_dict(self) -> dict:
        return {
            "handedness": self.handedness,
            "confidence": round(self.confidence, 3),
            "landmarks": [
                {"x": round(lm.x, 4), "y": round(lm.y, 4), "z": round(lm.z, 4)}
                for lm in self.landmarks
            ]
        }


# ─── Drawing helper ───────────────────────────────────────────────────────────
# Connection pairs for hand skeleton (same as MediaPipe's standard connections)
_HAND_CONNECTIONS = [
    (0,1),(1,2),(2,3),(3,4),       # Thumb
    (0,5),(5,6),(6,7),(7,8),       # Index
    (0,9),(9,10),(10,11),(11,12),  # Middle
    (0,13),(13,14),(14,15),(15,16),# Ring
    (0,17),(17,18),(18,19),(19,20),# Pinky
    (5,9),(9,13),(13,17),          # Palm cross-connections
]


class HandTracker:
    """Wraps MediaPipe 1.0 Tasks API for real-time hand landmark detection."""

    def __init__(self, max_hands: int = 1, detection_confidence: float = 0.7, tracking_confidence: float = 0.6):
        _ensure_model()

        options = HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=MODEL_PATH),
            running_mode=RunningMode.VIDEO,
            num_hands=max_hands,
            min_hand_detection_confidence=detection_confidence,
            min_hand_presence_confidence=detection_confidence,
            min_tracking_confidence=tracking_confidence,
        )
        self._landmarker = mp_vision.HandLandmarker.create_from_options(options)
        self._frame_timestamp_ms = 0
        logger.info("HandTracker initialized with MediaPipe 1.0 Tasks API.")

    def process(self, frame) -> List[HandLandmarks]:
        """Process a BGR frame and return detected hand landmarks."""
        if frame is None:
            return []

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)

        self._frame_timestamp_ms += 33  # ~30fps cadence
        result = self._landmarker.detect_for_video(mp_image, self._frame_timestamp_ms)

        hands = []
        if result.hand_landmarks and result.handedness:
            for lm_list, handedness_list in zip(result.hand_landmarks, result.handedness):
                handedness = handedness_list[0].category_name  # 'Left' or 'Right'
                confidence = handedness_list[0].score

                landmarks = [_Landmark(lm.x, lm.y, lm.z) for lm in lm_list]
                hands.append(HandLandmarks(
                    landmarks=landmarks,
                    handedness=handedness,
                    confidence=confidence
                ))
        return hands

    def draw(self, frame, hands: List[HandLandmarks]):
        """Draw hand skeleton overlay onto frame. Returns annotated copy."""
        if not hands:
            return frame
        annotated = frame.copy()
        h, w = frame.shape[:2]

        for hand in hands:
            lms = hand.landmarks
            pts = [(int(lm.x * w), int(lm.y * h)) for lm in lms]

            # Draw connections
            for a, b in _HAND_CONNECTIONS:
                cv2.line(annotated, pts[a], pts[b], (80, 200, 140), 2)

            # Draw landmark dots
            for i, pt in enumerate(pts):
                color = (124, 58, 237) if i in (THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP) else (200, 200, 255)
                cv2.circle(annotated, pt, 5, color, -1)
                cv2.circle(annotated, pt, 5, (255, 255, 255), 1)

            # Handedness label
            wrist_pt = pts[WRIST]
            cv2.putText(annotated, hand.handedness,
                        (wrist_pt[0] - 20, wrist_pt[1] + 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (180, 180, 255), 1)
        return annotated

    def close(self):
        """Release resources."""
        self._landmarker.close()
        logger.info("HandTracker closed.")
