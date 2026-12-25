"""
Praxis Engine — WebSocket Server
Bridges the Python engine with the Electron desktop application.
Streams gesture events, camera status, and tracking data to the UI in real time.
"""
import asyncio
import json
import logging
import subprocess
import sys
import threading
import base64
import time
from typing import Optional, Set
import websockets
from websockets.server import WebSocketServerProtocol
import cv2
import numpy as np

logger = logging.getLogger(__name__)

DEFAULT_PORT = 8765


class PraxisServer:
    """
    Lightweight WebSocket server.
    The Electron app connects to ws://localhost:8765 to receive live data.
    """

    def __init__(self, port: int = DEFAULT_PORT):
        self.port = port
        self._clients: Set[WebSocketServerProtocol] = set()
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self._server = None
        self._thread: Optional[threading.Thread] = None
        self._running = False
        self.on_get_mappings = None
        self.on_update_mapping = None
        self.on_delete_mapping = None
        self.on_set_actions_paused = None
        self.on_start_training = None
        self.on_stop_training = None

    def start(self):
        """Start the WebSocket server in a background thread."""
        self._thread = threading.Thread(target=self._run_loop, daemon=True, name="PraxisWSServer")
        self._thread.start()
        logger.info(f"WebSocket server starting on ws://localhost:{self.port}")

    @staticmethod
    def _free_port(port: int):
        """Kill any process holding the given port so we can bind cleanly."""
        if sys.platform != "win32":
            return
        try:
            result = subprocess.check_output(
                f'netstat -ano | findstr ":{port} "',
                shell=True, text=True, stderr=subprocess.DEVNULL
            )
            pids = set()
            for line in result.strip().splitlines():
                parts = line.split()
                # Only kill processes in LISTEN or TIME_WAIT state on our port
                if len(parts) >= 5 and f":{port}" in parts[1]:
                    pid = parts[-1]
                    if pid.isdigit() and pid != '0':
                        pids.add(pid)
            for pid in pids:
                subprocess.call(
                    f"taskkill /pid {pid} /t /f",
                    shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
                )
                logger.info(f"Freed port {port} by killing PID {pid}")
            if pids:
                time.sleep(0.5)  # Give Windows time to release the port
        except Exception:
            pass  # Non-fatal — just attempt to bind anyway

    def _run_loop(self):
        self._free_port(self.port)
        self._loop = asyncio.new_event_loop()
        asyncio.set_event_loop(self._loop)
        self._running = True
        self._loop.run_until_complete(self._serve())

    async def _serve(self):
        async with websockets.serve(self._handler, "localhost", self.port):
            logger.info(f"Praxis WebSocket server listening on port {self.port}")
            while self._running:
                await asyncio.sleep(0.1)

    async def _handler(self, websocket: WebSocketServerProtocol):
        """Handle a new client connection."""
        self._clients.add(websocket)
        logger.info(f"UI client connected: {websocket.remote_address}")
        # Send initial mappings upon connection
        if self.on_get_mappings:
            mappings = self.on_get_mappings()
            await websocket.send(json.dumps({"type": "mappings", "data": mappings}))
            
        try:
            async for message in websocket:
                await self._handle_command(websocket, message)
        except websockets.exceptions.ConnectionClosed:
            pass
        finally:
            self._clients.discard(websocket)
            logger.info(f"UI client disconnected.")

    async def _handle_command(self, ws: WebSocketServerProtocol, raw: str):
        """Handle messages from the Electron UI."""
        try:
            msg = json.loads(raw)
            cmd = msg.get("cmd")
            logger.debug(f"Command from UI: {cmd}")
            
            if cmd == "get_mappings":
                if self.on_get_mappings:
                    mappings = self.on_get_mappings()
                    await ws.send(json.dumps({"type": "mappings", "data": mappings}))
            
            elif cmd == "update_mapping":
                if self.on_update_mapping:
                    gesture = msg.get("gesture")
                    config = msg.get("action")
                    if gesture and config:
                        self.on_update_mapping(gesture, config)
                        mappings = self.on_get_mappings()
                        self.broadcast({"type": "mappings", "data": mappings})

            elif cmd == "delete_mapping":
                if self.on_delete_mapping:
                    gesture = msg.get("gesture")
                    if gesture:
                        self.on_delete_mapping(gesture)
                        if self.on_get_mappings:
                            mappings = self.on_get_mappings()
                            self.broadcast({"type": "mappings", "data": mappings})

            elif cmd == "start_training":
                if self.on_start_training:
                    gesture_name = msg.get("gesture")
                    if gesture_name:
                        self.on_start_training(gesture_name)

            elif cmd == "stop_training":
                if self.on_stop_training:
                    self.on_stop_training()

            elif cmd == "set_actions_paused":
                if self.on_set_actions_paused:
                    paused = msg.get("paused", False)
                    self.on_set_actions_paused(paused)
                        
        except Exception as e:
            logger.warning(f"Invalid command from UI: {e}")

    def broadcast(self, data: dict):
        """Thread-safe: send a JSON message to all connected UI clients."""
        if not self._clients or not self._loop:
            return
        message = json.dumps(data)
        asyncio.run_coroutine_threadsafe(self._broadcast_async(message), self._loop)

    async def _broadcast_async(self, message: str):
        if not self._clients:
            return
        dead = set()
        for ws in self._clients.copy():
            try:
                await ws.send(message)
            except Exception:
                dead.add(ws)
        self._clients -= dead

    def broadcast_gesture(self, gesture: str, confidence: float, action: str, hand_data: Optional[dict] = None):
        """Shorthand: broadcast a gesture event to the UI."""
        self.broadcast({
            "type": "gesture",
            "gesture": gesture,
            "confidence": round(confidence, 3),
            "action": action,
            "timestamp": time.time(),
            "hand": hand_data
        })

    def broadcast_status(self, status: dict):
        """Broadcast engine/camera status."""
        self.broadcast({"type": "status", **status})

    def broadcast_frame(self, frame, max_width: int = 320):
        """
        Broadcast a JPEG-encoded frame to the UI for live preview.
        Downscaled and compressed for performance over local WebSocket.
        """
        if frame is None:
            return
        h, w = frame.shape[:2]
        if w > max_width:
            scale = max_width / w
            frame = cv2.resize(frame, (max_width, int(h * scale)))

        _, buffer = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
        b64 = base64.b64encode(buffer).decode("utf-8")
        self.broadcast({"type": "frame", "data": b64})
        # logger.debug("Broadcasted frame")

    def stop(self):
        """Shut down the server."""
        self._running = False
        logger.info("WebSocket server stopping.")
