"""
Praxis Engine — Custom Gesture Template Matcher
Stores normalized hand landmark "fingerprints" for user-trained gestures.
Uses Euclidean distance in normalized landmark space to match new frames.
"""
import numpy as np
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# Distance threshold below which we consider a gesture matched
MATCH_THRESHOLD = 0.28

# Minimum number of samples needed before a template is usable
MIN_SAMPLES = 3


def _normalize(landmarks: list) -> np.ndarray:
    """
    Convert a list of _Landmark objects into a normalized 63-element vector.
    Normalization:
      1. Translate so wrist (index 0) is at origin.
      2. Scale so the distance from wrist to middle MCP (index 9) equals 1.
    """
    pts = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)
    pts -= pts[0]  # wrist to origin
    ref_dist = np.linalg.norm(pts[9])  # MIDDLE_MCP as scale reference
    if ref_dist < 1e-6:
        ref_dist = 1.0
    pts /= ref_dist
    return pts.flatten()


class CustomGestureTemplate:
    """Holds the averaged landmark template for a single custom gesture."""

    def __init__(self, name: str):
        self.name = name
        self._samples: list = []
        self.template: Optional[np.ndarray] = None

    def add_sample(self, landmarks: list):
        vec = _normalize(landmarks)
        self._samples.append(vec)
        self.template = np.mean(self._samples, axis=0)
        logger.info(f"[Template:{self.name}] {len(self._samples)} sample(s) captured.")

    @property
    def is_ready(self) -> bool:
        return len(self._samples) >= MIN_SAMPLES

    def match(self, landmarks: list) -> float:
        if self.template is None or not self.is_ready:
            return 0.0
        vec = _normalize(landmarks)
        dist = float(np.linalg.norm(vec - self.template))
        return max(0.0, 1.0 - dist / MATCH_THRESHOLD)

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "samples": [s.tolist() for s in self._samples],
        }

    @classmethod
    def from_dict(cls, data: dict) -> "CustomGestureTemplate":
        t = cls(data["name"])
        for s in data.get("samples", []):
            arr = np.array(s, dtype=np.float32)
            t._samples.append(arr)
        if t._samples:
            t.template = np.mean(t._samples, axis=0)
        return t


class CustomGestureMatcher:
    """Manages all user-trained gesture templates."""

    def __init__(self):
        self._templates: dict = {}
        logger.info("CustomGestureMatcher initialized.")

    def add_template(self, template: CustomGestureTemplate):
        self._templates[template.name] = template

    def remove_template(self, name: str):
        self._templates.pop(name, None)

    def has_template(self, name: str) -> bool:
        return name in self._templates

    def get_template(self, name: str) -> Optional[CustomGestureTemplate]:
        return self._templates.get(name)

    def match(self, landmarks: list) -> tuple:
        best_name = None
        best_score = 0.0
        for name, template in self._templates.items():
            if not template.is_ready:
                continue
            score = template.match(landmarks)
            if score > best_score:
                best_score = score
                best_name = name
        if best_score >= 0.5:
            return best_name, best_score
        return None, 0.0

    def all_templates(self) -> dict:
        return dict(self._templates)

    def to_dict(self) -> dict:
        return {name: t.to_dict() for name, t in self._templates.items()}

    @classmethod
    def from_dict(cls, data: dict) -> "CustomGestureMatcher":
        matcher = cls()
        for name, tdata in data.items():
            template = CustomGestureTemplate.from_dict(tdata)
            matcher.add_template(template)
        return matcher
