import cv2
import numpy as np
import asyncio
import websockets
import json
import time
import hmac
import hashlib
import sys
import os
from datetime import datetime

# Connection config
DEFAULT_SERVER_WS_URL = os.environ.get("SERVER_WS_URL", "ws://localhost:8000/ws/stream/")
DEFAULT_CAM_ID = "cam_sim_01"
DEFAULT_SECRET_KEY = "secret_key_sim_01"

# Initial streaming parameters (will be controlled by server)
fps = 10
quality = 80
mode = "stream" # 'stream' (cloud) or 'edge'

# Global state controls for synthetic test frame overlays
show_simulated_face = False
tamper_blackout = False
tamper_shake = False

def build_stream_url(server_url: str, camera_id: str) -> str:
    """Normalize HTTP/WS base URL and append /ws/stream/<camera_id>."""
    base = server_url.strip().rstrip("/")
    if base.startswith("https://"):
        base = "wss://" + base[len("https://"):]
    elif base.startswith("http://"):
        base = "ws://" + base[len("http://"):]
    if not base.endswith("/ws/stream"):
        base = f"{base}/ws/stream"
    return f"{base}/{camera_id}"

async def stream_camera(camera_id, secret_key, force_synthetic=False, server_ws_url=DEFAULT_SERVER_WS_URL):
    global fps, quality, mode, show_simulated_face, tamper_blackout, tamper_shake
    
    # Try opening webcam if not forced synthetic
    cap = None
    webcam_available = False
    if force_synthetic:
        print("[*] Force Synthetic Mode enabled. Bypassing physical webcam.")
    else:
        cap = cv2.VideoCapture(0)
        webcam_available = cap.isOpened()
        if not webcam_available:
            print("[-] Webcam not detected. Initializing Synthetic Video Simulator...")
        else:
            print("[+] Webcam connected successfully.")
    
    url = build_stream_url(server_ws_url, camera_id)
    print(f"[*] Connecting to central server WebSocket: {url}")
    
    while True:
        try:
            async with websockets.connect(url, ping_interval=None, ping_timeout=None) as websocket:
                print("[+] Connection established! Stream active.")
                print("[*] Keyboard Controls (focus on OpenCV window if open):")
                print("    [f] - Toggle simulated face (tests matching)")
                print("    [o] - Toggle lens obstruction (tests dark tamper)")
                print("    [t] - Toggle camera displacement (tests optical shake)")
                print("    [q] - Quit simulator")

                # Create background task to receive commands from server
                async def receive_commands():
                    global fps, quality, mode, show_simulated_face, tamper_blackout, tamper_shake
                    try:
                        async for message in websocket:
                            data = json.loads(message)
                            # Handle latency pings
                            if data.get("type") == "ping":
                                # Respond with pong immediately
                                await websocket.send(json.dumps({"type": "pong"}))
                            # Handle bandwidth control signals
                            elif data.get("type") == "stream_control":
                                new_quality = data.get("quality", quality)
                                new_fps = data.get("fps", fps)
                                print(f"[Bandwidth Protocol] Adjusting parameters: Quality={new_quality}%, FPS={new_fps}")
                                quality = new_quality
                                fps = new_fps
                            # Handle remote feature toggles
                            elif data.get("type") == "toggle_feature":
                                feature = data.get("feature")
                                if feature == "face":
                                    show_simulated_face = not show_simulated_face
                                    print(f"[*] Simulated Face toggled remotely: {show_simulated_face}")
                                elif feature == "tamper_blackout":
                                    tamper_blackout = not tamper_blackout
                                    print(f"[*] Lens obstruction toggled remotely: {tamper_blackout}")
                                elif feature == "tamper_shake":
                                    tamper_shake = not tamper_shake
                                    print(f"[*] Camera displacement toggled remotely: {tamper_shake}")
                    except Exception as e:
                        print(f"[-] Receive loop disconnected: {e}")

                # Start command receiver in background
                recv_task = asyncio.create_task(receive_commands())

                # Bouncing ball state for simulator animation
                bx, by = 150, 150
                bdx, bdy = 8, 6

                quit_requested = False
                while True:
                    start_time = time.time()
                    
                    # 1. Capture/Generate frame
                    if webcam_available and not tamper_blackout:
                        ret, frame = cap.read()
                        if not ret:
                            print("[-] Failed to grab frame from webcam. Switching to synthetic simulator.")
                            webcam_available = False
                            frame = np.zeros((480, 640, 3), dtype=np.uint8)
                        else:
                            # Resize frame if needed to standard size
                            if frame.shape[1] != 640 or frame.shape[0] != 480:
                                frame = cv2.resize(frame, (640, 480))
                            
                            # Draw simulated face overlay on top of webcam feed if toggled
                            if show_simulated_face:
                                cx, cy = 320, 240
                                cv2.circle(frame, (cx, cy), 80, (0, 255, 0), 3) # Head contour
                                cv2.circle(frame, (cx - 25, cy - 25), 10, (255, 255, 255), -1) # Left eye outer
                                cv2.circle(frame, (cx - 25, cy - 25), 4, (0, 0, 0), -1) # Left pupil
                                cv2.circle(frame, (cx + 25, cy - 25), 10, (255, 255, 255), -1) # Right eye outer
                                cv2.circle(frame, (cx + 25, cy - 25), 4, (0, 0, 0), -1) # Right pupil
                                cv2.ellipse(frame, (cx, cy + 15), (35, 25), 0, 0, 180, (0, 255, 0), 3) # Smile
                            
                            # Apply realistic camera displacement shake if toggled
                            if tamper_shake:
                                shake_x = np.random.randint(-25, 25)
                                shake_y = np.random.randint(-25, 25)
                                M = np.float32([[1, 0, shake_x], [0, 1, shake_y]])
                                frame = cv2.warpAffine(frame, M, (640, 480), borderMode=cv2.BORDER_REFLECT)
                    else:
                        # Generate synthetic digital canvas
                        frame = np.zeros((480, 640, 3), dtype=np.uint8)
                        
                        # Obstruction check
                        if tamper_blackout:
                            # Draw full black screen (low mean/std dev)
                            frame[:, :] = (8, 8, 8)
                        else:
                            # Draw a bright warm gray background to avoid false "Lens Obstruction" alerts
                            frame[:, :] = (100, 95, 90)
                            
                            # Draw grid background with textured gridlines
                            for y in range(0, 480, 40):
                                cv2.line(frame, (0, y), (640, y), (120, 115, 110), 1)
                            for x in range(0, 640, 40):
                                cv2.line(frame, (x, 0), (x, 480), (120, 115, 110), 1)

                            # Draw bouncing target
                            bx += bdx
                            by += bdy
                            if bx < 40 or bx > 600: bdx = -bdx
                            if by < 40 or by > 440: bdy = -bdy
                            
                            cv2.circle(frame, (bx, by), 30, (0, 180, 255), -1)
                            cv2.circle(frame, (bx, by), 15, (0, 0, 0), -1)
                            cv2.putText(frame, "TARGET", (bx - 20, by - 40),
                                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 180, 255), 1)
                            
                            # Draw face overlay if toggled
                            if show_simulated_face:
                                cx, cy = 320, 240
                                cv2.circle(frame, (cx, cy), 80, (0, 255, 0), 3) # Head contour
                                cv2.circle(frame, (cx - 25, cy - 25), 10, (255, 255, 255), -1) # Left eye
                                cv2.circle(frame, (cx - 25, cy - 25), 4, (0, 0, 0), -1)
                                cv2.circle(frame, (cx + 25, cy - 25), 10, (255, 255, 255), -1) # Right eye
                                cv2.circle(frame, (cx + 25, cy - 25), 4, (0, 0, 0), -1)
                                cv2.ellipse(frame, (cx, cy + 15), (35, 25), 0, 0, 180, (0, 255, 0), 3)

                            # Write timestamp and details
                            t_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
                            cv2.putText(frame, f"SMART IOT VISUAL DETECTION V1.0 // {t_str}", (20, 30),
                                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 1)
                            cv2.putText(frame, f"FPS: {fps} | Quality: {quality}% | Mode: {mode.upper()}", (20, 50),
                                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (240, 240, 240), 1)
                            
                            # Apply realistic camera displacement shake if toggled
                            if tamper_shake:
                                shake_x = np.random.randint(-25, 25)
                                shake_y = np.random.randint(-25, 25)
                                M = np.float32([[1, 0, shake_x], [0, 1, shake_y]])
                                frame = cv2.warpAffine(frame, M, (640, 480), borderMode=cv2.BORDER_REFLECT)
                    
                    # Handle keyboard inputs from cv2 window
                    try:
                        cv2.imshow("Smart IoT Visual Detection Camera", frame)
                        key = cv2.waitKey(1) & 0xFF
                        if key == ord('q'):
                            print("[*] Terminating camera stream...")
                            quit_requested = True
                            break
                        elif key == ord('f'):
                            show_simulated_face = not show_simulated_face
                            print(f"[*] Simulated Face overlay: {show_simulated_face}")
                        elif key == ord('o'):
                            tamper_blackout = not tamper_blackout
                            print(f"[*] Lens obstruction toggle: {tamper_blackout}")
                        elif key == ord('t'):
                            tamper_shake = not tamper_shake
                            print(f"[*] Camera displacement toggle: {tamper_shake}")
                    except Exception:
                        pass

                    # 2. Encode and transmit frame based on mode
                    if mode == "stream":
                        # Cloud mode: Stream raw JPEGs over WebSocket
                        _, buffer = cv2.imencode('.jpg', frame, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
                        await websocket.send(buffer.tobytes())
                    else:
                        # Edge mode: (Demo implementation)
                        # Sends signed metadata only when simulated face is active
                        if show_simulated_face:
                            metadata = {
                                "target_id": "tgt_mock_01",
                                "target_label": "Simulated Intruder Face",
                                "confidence": 0.88,
                                "priority": "Critical",
                                "bbox": [240, 160, 400, 320],
                                "timestamp": datetime.now().isoformat()
                            }
                            # Cryptographically sign target metadata using HMAC-SHA256
                            serialized_meta = json.dumps(metadata, sort_keys=True)
                            signature = hmac.new(
                                secret_key.encode(),
                                serialized_meta.encode(),
                                hashlib.sha256
                            ).hexdigest()
                            
                            payload = {
                                "type": "edge_alert",
                                "signature": signature,
                                "metadata": metadata
                            }
                            await websocket.send(json.dumps(payload))
                            print("[Edge ML] Target recognized locally. signed alert payload sent secure.")
                            await asyncio.sleep(3.0) # avoid spamming edge triggers

                    # Sleep to maintain FPS
                    elapsed = time.time() - start_time
                    delay = max(0.01, (1.0 / fps) - elapsed)
                    await asyncio.sleep(delay)
                    
                recv_task.cancel()
                if quit_requested:
                    break
                
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[-] Connection lost: {e}. Reconnecting in 2 seconds...")
            await asyncio.sleep(2)
    
    if cap is not None and cap.isOpened():
        cap.release()
    cv2.destroyAllWindows()
 
if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="=== SMART IOT-BASED VISUAL DETECTION CLIENT ===")
    parser.add_argument("camera_id", nargs="?", default=DEFAULT_CAM_ID, help="Camera ID")
    parser.add_argument("secret_key", nargs="?", default=DEFAULT_SECRET_KEY, help="Secret Key")
    parser.add_argument("--server", default=DEFAULT_SERVER_WS_URL, help="Backend base or WebSocket URL (e.g. wss://<space>.hf.space/ws/stream/)")
    parser.add_argument("--synthetic", action="store_true", help="Force synthetic streaming mode, bypassing webcam")
    args = parser.parse_args()
    
    print(f"=== SMART IOT-BASED VISUAL DETECTION CLIENT ===")
    print(f"Camera ID: {args.camera_id}")
    print(f"Secret key: {args.secret_key}")
    print(f"Server URL: {args.server}")
    if args.synthetic:
        print("Mode: FORCED SYNTHETIC")
    
    # Run event loop
    try:
        asyncio.run(stream_camera(args.camera_id, args.secret_key, args.synthetic, args.server))
    except KeyboardInterrupt:
        print("\n[*] Closed by user.")
