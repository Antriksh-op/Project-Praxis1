# Praxis — Project Root README

<div align="center">
  <h1>🔮 Praxis</h1>
  <p><strong>Gesture-Controlled Computer Interface</strong></p>
  <p>AntVerse Pro Tier · v0.1.0</p>
</div>

---

> **Praxis** is a standalone Windows application that uses computer vision to turn natural hand gestures into customizable computer actions.

## Architecture

```
Project-Praxis/
├── engine/          Python gesture recognition engine
│   ├── core/
│   │   ├── camera.py      Camera manager + capture thread
│   │   ├── tracker.py     MediaPipe hand tracking wrapper
│   │   ├── recognizer.py  Rule-based gesture state machine
│   │   └── action.py      OS action executor (pyautogui)
│   ├── server.py          WebSocket bridge → Electron UI
│   ├── main.py            Engine entry point
│   └── requirements.txt
│
└── app/             Electron + React/TypeScript desktop UI
    ├── electron/
    │   ├── main.cjs       Electron main process
    │   └── preload.cjs    Context bridge (IPC)
    └── src/
        ├── hooks/
        │   └── usePraxisEngine.ts  WebSocket hook
        ├── components/
        │   ├── TitleBar.tsx
        │   ├── Sidebar.tsx
        │   └── Shared.tsx
        ├── pages/
        │   ├── Dashboard.tsx
        │   ├── GesturesPage.tsx
        │   ├── ActivityPage.tsx
        │   ├── CreatePage.tsx
        │   └── SettingsPage.tsx
        └── App.tsx
```

## Quick Start

### 1. Python Engine

```bash
cd engine
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Run with preview window (recommended for testing)
python main.py

# Run headless (for use with Electron UI)
python main.py --headless
```

### 2. Desktop UI (Dev Mode)

```bash
cd app
npm install
npm run dev
```

This opens the Vite dev server **and** launches Electron automatically.
The Electron window will connect to the Python engine via WebSocket on `ws://localhost:8765`.

## Built-in Gestures

| Gesture     | Trigger                        | Default Action  |
|-------------|--------------------------------|-----------------|
| Pinch       | Thumb + index finger close     | Left Click      |
| Two Fingers | Index + middle extended        | Right Click     |
| Open Palm   | All 4 fingers extended         | Play / Pause    |
| Fist        | No fingers extended            | Alt + Tab       |
| Swipe Right | Fast hand move rightward       | Next Track      |
| Swipe Left  | Fast hand move leftward        | Previous Track  |
| Swipe Up    | Fast hand move upward          | Volume Up       |
| Swipe Down  | Fast hand move downward        | Volume Down     |

## Technology Stack

| Layer         | Technology                          |
|---------------|-------------------------------------|
| Hand Tracking | MediaPipe 1.0 + OpenCV 5            |
| OS Control    | pyautogui                           |
| IPC           | WebSocket (localhost:8765)          |
| UI Framework  | Electron + React 18 + TypeScript    |
| Build Tool    | Vite 5                              |

## Privacy

All gesture processing runs **locally on your device**. No camera frames are ever recorded, uploaded, or sent anywhere. Praxis works fully offline.

---

*AntVerse Pro Tier Product · Build it properly.*
