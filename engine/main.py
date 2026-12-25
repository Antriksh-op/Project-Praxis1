"""
Praxis Engine — Main Entry Point
Orchestrates Camera → Tracker → Recognizer → Action → WebSocket broadcast loop.
"""
import logging
import sys
import time
import signal
import argparse
import cv2

# Configure logging before any imports that use it
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S"
)
logger = logging.getLogger("praxis")

from core.camera import CameraManager
from core.tracker import HandTracker
from core.recognizer import GestureRecognizer, GestureType
from core.action import ActionEngine, DEFAULT_GESTURE_ACTIONS
from core.matcher import CustomGestureMatcher, CustomGestureTemplate
from server import PraxisServer


import json
import os

class ConfigManager:
    """Manages loading and saving user configurations to disk."""
    CONFIG_PATH = os.path.join(os.path.dirname(__file__), "config.json")

    @classmethod
    def load_mappings(cls) -> dict:
        if not os.path.exists(cls.CONFIG_PATH):
            return DEFAULT_GESTURE_ACTIONS.copy()
        try:
            with open(cls.CONFIG_PATH, "r") as f:
                data = json.load(f)
                mappings = data.get("mappings", {})
                loaded = {}
                for g_str, act in mappings.items():
                    try:
                        g_enum = GestureType(g_str)
                        loaded[g_enum] = act
                    except ValueError:
                        loaded[g_str] = act
                final_map = DEFAULT_GESTURE_ACTIONS.copy()
                final_map.update(loaded)
                return final_map
        except Exception as e:
            logger.error(f"Failed to load config: {e}")
            return DEFAULT_GESTURE_ACTIONS.copy()

    @classmethod
    def save_mappings(cls, mappings: dict):
        try:
            serializable = { (g.value if hasattr(g, 'value') else g): act for g, act in mappings.items() }
            # Preserve templates if they exist
            existing = {}
            if os.path.exists(cls.CONFIG_PATH):
                with open(cls.CONFIG_PATH, "r") as f:
                    existing = json.load(f)
            existing["mappings"] = serializable
            with open(cls.CONFIG_PATH, "w") as f:
                json.dump(existing, f, indent=4)
        except Exception as e:
            logger.error(f"Failed to save config: {e}")

    @classmethod
    def load_templates(cls) -> CustomGestureMatcher:
        if not os.path.exists(cls.CONFIG_PATH):
            return CustomGestureMatcher()
        try:
            with open(cls.CONFIG_PATH, "r") as f:
                data = json.load(f)
            templates_data = data.get("templates", {})
            return CustomGestureMatcher.from_dict(templates_data)
        except Exception as e:
            logger.error(f"Failed to load templates: {e}")
            return CustomGestureMatcher()

    @classmethod
    def save_templates(cls, matcher: CustomGestureMatcher):
        try:
            existing = {}
            if os.path.exists(cls.CONFIG_PATH):
                with open(cls.CONFIG_PATH, "r") as f:
                    existing = json.load(f)
            existing["templates"] = matcher.to_dict()
            with open(cls.CONFIG_PATH, "w") as f:
                json.dump(existing, f, indent=4)
        except Exception as e:
            logger.error(f"Failed to save templates: {e}")


def build_action_map():
    """Build the default action map and return a readable label map for display."""
    action_labels = {
        GestureType.PINCH: "LEFT CLICK",
        GestureType.TWO_FINGERS: "RIGHT CLICK",
        GestureType.OPEN_PALM: "PLAY / PAUSE",
        GestureType.FIST: "ALT + TAB",
        GestureType.SWIPE_RIGHT: "NEXT TRACK",
        GestureType.SWIPE_LEFT: "PREV TRACK",
        GestureType.SWIPE_UP: "VOLUME UP",
        GestureType.SWIPE_DOWN: "VOLUME DOWN",
    }
    return action_labels


def run_engine(camera_index: int = 0, headless: bool = False, enable_ws: bool = True):
    """Main engine loop."""
    logger.info("═══════════════════════════════════════")
    logger.info("         PRAXIS ENGINE v0.1.0          ")
    logger.info("═══════════════════════════════════════")

    # Load persistent config
    current_mappings = ConfigManager.load_mappings()

    # ── Boot subsystems ───────────────────────────────────────────────────────
    ws_server = None
    if enable_ws:
        ws_server = PraxisServer()
        ws_server.start()
        time.sleep(0.5)  # Give the server a moment to bind

    camera = CameraManager(camera_index=camera_index, target_fps=30)
    tracker = HandTracker(max_hands=1, detection_confidence=0.7, tracking_confidence=0.6)
    recognizer = GestureRecognizer()
    action_labels = build_action_map()

    last_action_name = ""

    def on_action(gesture_name: str, action_type: str):
        nonlocal last_action_name
        last_action_name = action_type

    action_engine = ActionEngine(gesture_map=current_mappings, on_action=on_action)
    actions_paused = False

    # ── Load custom gesture templates ─────────────────────────────────────────
    custom_matcher = ConfigManager.load_templates()
    recognizer.custom_matcher = custom_matcher
    logger.info(f"Loaded {len(custom_matcher.all_templates())} custom gesture template(s).")

    # ── Training state ────────────────────────────────────────────────────────
    training_active = False
    training_gesture_name = ""
    training_template: CustomGestureTemplate = None
    training_samples_target = 5

    # Register callbacks for WebSocket server to update ActionEngine
    if ws_server:
        ws_server.on_get_mappings = lambda: action_engine.get_mappings()
        def handle_update_mapping(gesture_str: str, config: dict):
            try:
                gesture = GestureType(gesture_str)
            except ValueError:
                gesture = gesture_str
            action_engine.update_mapping(gesture, config)
            ConfigManager.save_mappings(action_engine._map)

        ws_server.on_update_mapping = handle_update_mapping
        
        def handle_delete_mapping(gesture_str: str):
            try:
                gesture = GestureType(gesture_str)
            except ValueError:
                gesture = gesture_str
            if gesture in action_engine._map:
                del action_engine._map[gesture]
                ConfigManager.save_mappings(action_engine._map)
            # Also remove template if it exists
            custom_matcher.remove_template(gesture_str)
            ConfigManager.save_templates(custom_matcher)
        ws_server.on_delete_mapping = handle_delete_mapping

        def handle_start_training(gesture_name: str):
            nonlocal training_active, training_gesture_name, training_template
            training_active = True
            training_gesture_name = gesture_name
            training_template = CustomGestureTemplate(gesture_name)
            logger.info(f"Training started for gesture: '{gesture_name}'")
            ws_server.broadcast({"type": "training_status", "active": True, "gesture": gesture_name, "samples": 0, "target": training_samples_target})
        ws_server.on_start_training = handle_start_training

        def handle_stop_training(snapshot_b64=None):
            nonlocal training_active, training_gesture_name, training_template
            if training_template and training_template.is_ready:
                custom_matcher.add_template(training_template)
                ConfigManager.save_templates(custom_matcher)
                logger.info(f"Training complete for '{training_gesture_name}' — {len(training_template._samples)} samples saved.")
                
                if snapshot_b64:
                    existing_config = action_engine._map.get(training_gesture_name, {"type": ActionType.NONE})
                    if isinstance(existing_config, dict):
                        existing_config["thumbnail"] = snapshot_b64
                    action_engine.update_mapping(training_gesture_name, existing_config)
                    ConfigManager.save_mappings(action_engine._map)
                    ws_server.broadcast({"type": "mappings", "data": action_engine.get_mappings()})

                ws_server.broadcast({"type": "training_status", "active": False, "gesture": training_gesture_name, "samples": len(training_template._samples), "complete": True})
            else:
                samples = len(training_template._samples) if training_template else 0
                logger.warning(f"Training stopped early for '{training_gesture_name}' — only {samples} sample(s).")
                ws_server.broadcast({"type": "training_status", "active": False, "gesture": training_gesture_name, "samples": samples, "complete": False})
            training_active = False
            training_gesture_name = ""
            training_template = None
        ws_server.on_stop_training = handle_stop_training
        
        def handle_set_actions_paused(paused: bool):
            nonlocal actions_paused
            actions_paused = paused
            logger.info(f"Actions paused state set to: {paused}")
        ws_server.on_set_actions_paused = handle_set_actions_paused

    # ── Start camera ──────────────────────────────────────────────────────────
    logger.info(f"Starting camera (index {camera_index})...")
    if not camera.start():
        logger.error(f"Camera error: {camera.error}")
        if ws_server:
            ws_server.broadcast_status({
                "camera_ok": False,
                "engine_ok": False,
                "error": camera.error
            })
        sys.exit(1)

    logger.info("Camera started. Engine running. Press Q in preview window to quit.")
    if ws_server:
        ws_server.broadcast_status({"camera_ok": True, "engine_ok": True, "error": None})

    # ── Graceful shutdown ─────────────────────────────────────────────────────
    running = True
    def shutdown(sig=None, frame=None):
        nonlocal running
        running = False
    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    # ── Main loop ─────────────────────────────────────────────────────────────
    frame_count = 0
    status_interval = 30  # broadcast status every N frames
    preview_interval = 3  # broadcast preview frame every N frames (perf)

    while running:
        frame = camera.get_frame()
        if frame is None:
            time.sleep(0.01)
            continue

        frame_count += 1

        # Detect hands
        hands = tracker.process(frame)

        # ── Capture training sample if training active ─────────────────────────
        if training_active and training_template is not None and hands:
            training_template.add_sample(hands[0].landmarks)
            sample_count = len(training_template._samples)
            if ws_server and frame_count % 10 == 0:  # broadcast every 10 frames
                ws_server.broadcast({"type": "training_status", "active": True, "gesture": training_gesture_name, "samples": sample_count, "target": training_samples_target})
            # Auto-stop when enough samples collected
            if sample_count >= 30:  # collect 30 frames worth of samples
                # Capture a base64 snapshot of the unannotated frame
                import base64
                import cv2
                _, buffer = cv2.imencode('.jpg', frame)
                snapshot_b64 = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')
                handle_stop_training(snapshot_b64=snapshot_b64)

        # Recognize gesture
        event = recognizer.update(hands)

        # Execute action if gesture confirmed
        if event:
            # Resolve the gesture key: custom gestures use their string name
            if event.gesture == GestureType.CUSTOM:
                gesture_key = event.custom_name
                action_label = event.custom_name
            else:
                gesture_key = event.gesture
                action_label = action_labels.get(event.gesture, event.gesture.value)

            if not actions_paused:
                action_engine.execute_by_key(gesture_key, event)
                logger.info(f"  ▶ {gesture_key} → {action_label} ({event.confidence:.0%})")
            else:
                logger.info(f"  ⏸ {gesture_key} detected, but actions are paused.")

            if ws_server:
                ws_server.broadcast_gesture(
                    gesture=gesture_key,
                    confidence=event.confidence,
                    action=action_label,
                    hand_data=hands[0].to_dict() if hands else None
                )

        # Periodically broadcast status
        if ws_server and frame_count % status_interval == 0:
            status = recognizer.get_status()
            status.update({
                "type": "status",
                "camera_ok": camera.connected,
                "engine_ok": True,
                "hand_detected": len(hands) > 0,
                "hand_count": len(hands),
                "last_action": last_action_name,
            })
            ws_server.broadcast_status(status)

        # Annotate frame and broadcast preview
        annotated = tracker.draw(frame, hands)

        # Draw gesture overlay on preview
        if hands:
            status = recognizer.get_status()
            candidate = status["candidate"]
            state = status["state"]
            frames_done = status["candidate_frames"]
            frames_needed = status["confirm_frames_needed"]

            if candidate != "NONE":
                progress = int((frames_done / frames_needed) * 100)
                cv2.putText(annotated, f"{candidate} {progress}%",
                            (10, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 120), 2)
        if event:
            action_label = action_labels.get(event.gesture, event.gesture.value)
            cv2.putText(annotated, f"! {event.gesture.value} - {action_label}",
                        (10, 80), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 200, 255), 2)

        # Always stream preview to UI regardless of headless mode
        if ws_server and frame_count % preview_interval == 0:
            ws_server.broadcast_frame(annotated)
            print("SENT FRAME TO WS SERVER", flush=True)

        # Show local preview window only if not headless
        if not headless:
            cv2.imshow("Praxis — Engine Preview (Q to quit)", annotated)
            if cv2.waitKey(1) & 0xFF == ord('q'):
                running = False

    # ── Cleanup ───────────────────────────────────────────────────────────────
    logger.info("Shutting down Praxis engine...")
    camera.stop()
    tracker.close()
    cv2.destroyAllWindows()
    if ws_server:
        ws_server.stop()
    logger.info("Praxis engine stopped cleanly.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Praxis Gesture Engine")
    parser.add_argument("--camera", type=int, default=0, help="Camera device index (default: 0)")
    parser.add_argument("--headless", action="store_true", help="Run without preview window")
    parser.add_argument("--no-ws", action="store_true", help="Disable WebSocket server")
    args = parser.parse_args()

    run_engine(
        camera_index=args.camera,
        headless=args.headless,
        enable_ws=not args.no_ws
    )
