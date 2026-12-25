"""
Praxis Engine — Camera Manager
Handles webcam access, frame capture, and graceful failure.
"""
import cv2
import threading
import time
import logging
from typing import Optional, Tuple

logger = logging.getLogger(__name__)


class CameraManager:
    """Manages webcam access and frame delivery."""

    def __init__(self, camera_index: int = 0, target_fps: int = 30):
        self.camera_index = camera_index
        self.target_fps = target_fps
        self._cap: Optional[cv2.VideoCapture] = None
        self._frame = None
        self._lock = threading.Lock()
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self.connected = False
        self.error: Optional[str] = None

    def get_available_cameras(self) -> list[dict]:
        """Enumerate available cameras."""
        cameras = []
        for i in range(5):  # Check first 5 indexes
            cap = cv2.VideoCapture(i, cv2.CAP_DSHOW)
            if cap.isOpened():
                ret, _ = cap.read()
                if ret:
                    cameras.append({
                        "index": i,
                        "name": f"Camera {i}" if i > 0 else "Default Camera"
                    })
                cap.release()
        return cameras

    def start(self) -> bool:
        """Start the camera capture loop."""
        if self._running:
            return True

        try:
            # Try default first, then DSHOW, then MSMF
            backends = [cv2.CAP_ANY, cv2.CAP_DSHOW, cv2.CAP_MSMF]
            for backend in backends:
                self._cap = cv2.VideoCapture(self.camera_index, backend)
                if self._cap.isOpened():
                    # Test if we can actually read a frame
                    ret, _ = self._cap.read()
                    if ret:
                        logger.info(f"Camera opened with backend: {backend}")
                        break
                    else:
                        self._cap.release()
            
            if not self._cap or not self._cap.isOpened():
                self.error = "Camera unavailable. Check that another application isn't using it."
                self.connected = False
                return False

            # Set camera properties
            self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            self._cap.set(cv2.CAP_PROP_FPS, self.target_fps)

            self.connected = True
            self.error = None
            self._running = True
            self._thread = threading.Thread(target=self._capture_loop, daemon=True)
            self._thread.start()
            logger.info(f"Camera {self.camera_index} started successfully.")
            return True

        except Exception as e:
            self.error = f"Failed to open camera: {str(e)}"
            self.connected = False
            logger.error(self.error)
            return False

    def _capture_loop(self):
        """Background thread: continuously capture frames."""
        interval = 1.0 / self.target_fps
        while self._running:
            t_start = time.monotonic()
            if self._cap and self._cap.isOpened():
                ret, frame = self._cap.read()
                if ret:
                    with self._lock:
                        self._frame = frame
                    self.connected = True
                    self.error = None
                else:
                    self.connected = False
                    self.error = "Camera feed lost. Check your camera connection."
                    logger.warning("Camera read failed.")
            elapsed = time.monotonic() - t_start
            sleep_time = interval - elapsed
            if sleep_time > 0:
                time.sleep(sleep_time)

    def get_frame(self) -> Optional[any]:
        """Get the latest captured frame (thread-safe)."""
        with self._lock:
            return self._frame.copy() if self._frame is not None else None

    def stop(self):
        """Stop the camera and release resources."""
        self._running = False
        if self._thread:
            self._thread.join(timeout=2.0)
        if self._cap:
            self._cap.release()
        self.connected = False
        logger.info("Camera stopped.")
