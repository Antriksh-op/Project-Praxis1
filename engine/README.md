# Praxis Engine

The core gesture recognition service for Praxis.

## Tech Stack
- Python 3.10+
- MediaPipe (hand tracking)
- OpenCV (camera + preview)
- pyautogui (OS control)
- websockets (bridge to Electron UI)

## Setup

```bash
# Create virtual environment
python -m venv .venv
.venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

## Run

```bash
# With preview window (recommended for testing)
python main.py

# Specify a different camera
python main.py --camera 1

# Headless (background, no preview window)
python main.py --headless

# Disable WebSocket (standalone test)
python main.py --no-ws
```

## Architecture

```
main.py          — Orchestration loop
core/
  camera.py      — CameraManager: webcam access + background capture thread
  tracker.py     — HandTracker: MediaPipe wrapper, landmark extraction
  recognizer.py  — GestureRecognizer: rule-based state machine
  action.py      — ActionEngine: gesture → OS action execution
server.py        — WebSocket server (broadcasts data to Electron UI)
```

## Built-in Gestures (V1)

| Gesture     | Default Action     |
|-------------|-------------------|
| Pinch       | Left Click        |
| Two Fingers | Right Click       |
| Open Palm   | Play / Pause      |
| Fist        | Alt + Tab         |
| Swipe Right | Next Track        |
| Swipe Left  | Previous Track    |
| Swipe Up    | Volume Up         |
| Swipe Down  | Volume Down       |
