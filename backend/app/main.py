import os
import base64
import uuid
import json
import time
import asyncio
import hmac
import hashlib
import httpx
from datetime import datetime
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict, List, Any, Set
import cv2
import numpy as np
import logging

# Set up logging configuration
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("Server-Core")


from backend.app.database import (
    get_cameras, save_camera, get_camera, update_camera_status,
    get_targets, save_target, delete_target, get_target,
    get_alerts, save_alert, update_alert_status,
    get_settings, save_settings
)
from backend.app.detection import process_live_frame, train_target, init_trained_targets

app = FastAPI(title="Smart IoT-Based Visual Detection System Server", version="1.0.0")

# CORS middleware for React app connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Active connections track
class ConnectionManager:
    def __init__(self):
        # Dashboard connections
        self.dashboard_connections: Set[WebSocket] = set()
        # Camera connections {camera_id: websocket}
        self.camera_connections: Dict[str, WebSocket] = {}

    async def connect_dashboard(self, websocket: WebSocket):
        await websocket.accept()
        self.dashboard_connections.add(websocket)

    def disconnect_dashboard(self, websocket: WebSocket):
        self.dashboard_connections.discard(websocket)

    async def connect_camera(self, camera_id: str, websocket: WebSocket):
        await websocket.accept()
        self.camera_connections[camera_id] = websocket

    def disconnect_camera(self, camera_id: str):
        if camera_id in self.camera_connections:
            del self.camera_connections[camera_id]

    async def broadcast_to_dashboards(self, message: Dict[str, Any]):
        dead_connections = set()
        for connection in self.dashboard_connections:
            try:
                await connection.send_json(message)
            except Exception:
                dead_connections.add(connection)
        
        for dead in dead_connections:
            self.dashboard_connections.discard(dead)

    async def send_to_camera(self, camera_id: str, message: Dict[str, Any]):
        if camera_id in self.camera_connections:
            try:
                await self.camera_connections[camera_id].send_json(message)
            except Exception:
                logger.error(f"Error sending command to camera {camera_id}")

manager = ConnectionManager()

# Static directories mounting
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")
app.mount("/backend/uploads", StaticFiles(directory=UPLOADS_DIR), name="backend_uploads")

def resolve_upload_path(path: str) -> str:
    if not path:
        return ""
    if os.path.isabs(path):
        return path
    norm_path = path.replace("\\", "/")
    if norm_path.startswith("backend/"):
        norm_path = norm_path[len("backend/"):]
    p1 = os.path.join(BASE_DIR, norm_path)
    if os.path.exists(p1):
        return p1
    p2 = os.path.join(os.path.dirname(BASE_DIR), path)
    if os.path.exists(p2):
        return p2
    return p1

@app.on_event("startup")
async def startup_event():
    # Pre-train all targets existing in database
    init_trained_targets()

@app.get("/")
async def root():
    return {
        "status": "ok",
        "service": "Smart IoT-Based Visual Detection System Server",
        "docs": "/docs"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}

# REST Endpoints
@app.get("/api/cameras")
async def api_get_cameras():
    return get_cameras()

@app.post("/api/cameras")
async def api_register_camera(camera: Dict[str, Any]):
    # Ensure camera has necessary properties
    if "id" not in camera:
        camera["id"] = f"cam_{uuid.uuid4().hex[:8]}"
    if "secret_key" not in camera or not camera["secret_key"]:
        camera["secret_key"] = f"key_{uuid.uuid4().hex[:12]}"
    camera["status"] = "Offline"
    camera["last_seen"] = None
    return save_camera(camera)

@app.get("/api/targets")
async def api_get_targets():
    return get_targets()

@app.post("/api/targets")
async def api_create_target(
    label: str = Form(...),
    priority: str = Form(...),
    threshold: float = Form(...),
    file: UploadFile = File(...)
):
    target_id = f"tgt_{uuid.uuid4().hex[:8]}"
    
    # Save the reference file
    filename = f"{target_id}_{file.filename.replace(' ', '_')}"
    rel_path = f"uploads/references/{filename}"
    abs_path = os.path.join(BASE_DIR, "uploads", "references", filename)
    
    with open(abs_path, "wb") as buffer:
        buffer.write(await file.read())
        
    target = {
        "id": target_id,
        "label": label,
        "priority": priority,
        "threshold": threshold,
        "reference_images": [rel_path],
        "is_trained": False
    }
    
    save_target(target)
    
    # Run training (extract descriptors) in a background thread
    train_success = await asyncio.to_thread(train_target, target_id)
    if not train_success:
        delete_target(target_id)
        raise HTTPException(status_code=400, detail="Failed to extract features from target image. Please upload a clear image.")
        
    return get_target(target_id)

@app.delete("/api/targets/{target_id}")
async def api_delete_target(target_id: str):
    target = get_target(target_id)
    if not target:
        raise HTTPException(status_code=404, detail="Target not found")
        
    # Delete references files
    for path in target.get("reference_images", []):
        abs_path = resolve_upload_path(path)
        if os.path.exists(abs_path):
            try:
                os.remove(abs_path)
            except Exception:
                pass
                
    delete_target(target_id)
    return {"message": "Target deleted successfully"}
                
    delete_target(target_id)
    return {"message": "Target deleted successfully"}

@app.get("/api/alerts")
async def api_get_alerts():
    return get_alerts()

@app.post("/api/alerts/{alert_id}/action")
async def api_alert_action(alert_id: str, action: Dict[str, str], background_tasks: BackgroundTasks):
    """
    Active Learning API:
    User reviews an 'Uncertain' detection.
    If 'Confirmed' (True Positive): crop the bounding box, add it as a new reference image for the target, and retrain.
    If 'Rejected' (False Positive): mark alert status as Rejected.
    """
    status = action.get("status")
    if status not in ["Confirmed", "Rejected"]:
        raise HTTPException(status_code=400, detail="Invalid status action")
        
    # Find alert
    alerts = get_alerts()
    target_alert = None
    for alert in alerts:
        if alert["id"] == alert_id:
            target_alert = alert
            break
            
    if not target_alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    update_alert_status(alert_id, status)
    
    if status == "Confirmed":
        target_id = target_alert["target_id"]
        target = get_target(target_id)
        if not target:
            # Dynamically register the unclassified target detected in the wild!
            target = {
                "id": target_id,
                "label": target_alert["target_label"],
                "priority": "Normal",
                "threshold": 0.70,
                "reference_images": [],
                "is_trained": False
            }
            save_target(target)
            
        # Get matching alert snapshot and crop the target out
        snapshot_rel = target_alert.get("snapshot_path")
        if snapshot_rel:
            snapshot_abs = resolve_upload_path(snapshot_rel)
            if os.path.exists(snapshot_abs):
                img = cv2.imread(snapshot_abs)
                if img is not None:
                    # Bounding Box format [x1, y1, x2, y2]
                    bbox = target_alert.get("bbox")
                    if bbox:
                        x1, y1, x2, y2 = bbox
                        crop = img[y1:y2, x1:x2]
                        
                        # Save crop to references folder
                        crop_filename = f"active_{uuid.uuid4().hex[:8]}_{target_id}.jpg"
                        crop_rel = f"uploads/references/{crop_filename}"
                        crop_abs = os.path.join(BASE_DIR, "uploads", "references", crop_filename)
                        
                        cv2.imwrite(crop_abs, crop)
                        
                        # Append to target references
                        if "reference_images" not in target:
                            target["reference_images"] = []
                        target["reference_images"].append(crop_rel)
                        save_target(target)
                        
                        # Trigger retraining in the background
                        background_tasks.add_task(train_target, target_id)
                        
                        # Notify dashboard of model update
                        await manager.broadcast_to_dashboards({
                            "type": "model_trained",
                            "target_id": target_id,
                            "target_label": target["label"]
                        })
                        
    return {"message": f"Alert marked as {status}."}

@app.get("/api/settings")
async def api_get_settings():
    return get_settings()

@app.post("/api/settings")
async def api_save_settings(settings: Dict[str, Any]):
    return save_settings(settings)

# External Discord/Telegram Webhook Sender
async def send_external_webhook(alert: Dict[str, Any]):
    settings = get_settings()
    discord_url = settings.get("discord_webhook_url")
    telegram_token = settings.get("telegram_token")
    telegram_chat = settings.get("telegram_chat_id")
    
    payload = {
        "content": f"🚨 **{alert['priority']} ALERT**: **{alert['target_label']}** detected on camera **{alert['camera_name']}**! Confidence: {alert['confidence']*100:.0f}%."
    }
    
    # Send Discord
    if discord_url:
        try:
            async with httpx.AsyncClient() as client:
                await client.post(discord_url, json=payload)
        except Exception:
            pass
            
    # Send Telegram
    if telegram_token and telegram_chat:
        try:
            url = f"https://api.telegram.org/bot{telegram_token}/sendMessage"
            tel_payload = {
                "chat_id": telegram_chat,
                "text": payload["content"],
                "parse_mode": "Markdown"
            }
            async with httpx.AsyncClient() as client:
                await client.post(url, json=tel_payload)
        except Exception:
            pass

@app.post("/api/test-webhook")
async def api_test_webhook():
    test_alert = {
        "priority": "Critical (TEST)",
        "target_label": "System Test Node",
        "camera_name": "Webcam Simulator",
        "confidence": 0.99
    }
    await send_external_webhook(test_alert)
    return {"message": "Test webhook dispatched."}

@app.post("/api/cameras/{camera_id}/toggle")
async def api_toggle_camera_feature(camera_id: str, payload: Dict[str, str]):
    feature = payload.get("feature")
    if feature not in ["face", "tamper_blackout", "tamper_shake"]:
        raise HTTPException(status_code=400, detail="Invalid feature")
    await manager.send_to_camera(camera_id, {
        "type": "toggle_feature",
        "feature": feature
    })
    return {"message": f"Feature {feature} toggled successfully on camera {camera_id}."}

# WebSockets Definitions
@app.websocket("/ws/dashboard")
async def websocket_dashboard(websocket: WebSocket):
    await manager.connect_dashboard(websocket)
    try:
        while True:
            # Keep alive and handle actions from dashboard if any
            data = await websocket.receive_text()
            # Respond to ping
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect_dashboard(websocket)

@app.websocket("/ws/stream/{camera_id}")
async def websocket_stream(websocket: WebSocket, camera_id: str):
    # Retrieve camera to check secret key
    camera = get_camera(camera_id)
    if not camera:
        await websocket.close(code=4003)
        return
        
    await manager.connect_camera(camera_id, websocket)
    logger.info(f"Camera {camera['name']} connected.")
    # Clear previous frame for optical flow to prevent false displacement triggers on reconnect
    from backend.app.detection import prev_frames
    if camera_id in prev_frames:
        del prev_frames[camera_id]
    
    try:
        # Bandwidth control parameters
        frame_counter = 0
        rtt_sample_interval = 10
        ping_sent_time = 0.0
        
        while True:
            # 1. Bandwidth latency measurement (Ping/Pong every rtt_sample_interval frames)
            if frame_counter % rtt_sample_interval == 0:
                ping_sent_time = time.time()
                await websocket.send_json({"type": "ping", "server_time": ping_sent_time})
                
            # Read frame payload from camera
            # Format: can be raw binary JPEG frame OR JSON payload
            # In edge mode: sends JSON alert metadata. In cloud mode: sends binary image
            message_type = await websocket.receive()
            
            if "bytes" in message_type:
                # Binary JPEG Frame (Cloud mode stream)
                frame_bytes = message_type["bytes"]
                
                try:
                    # Convert bytes to cv2 image
                    nparr = np.frombuffer(frame_bytes, np.uint8)
                    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                    
                    if frame is not None:
                        # Process frame through CV engine in a background thread to prevent blocking the event loop
                        processed_frame, alerts = await asyncio.to_thread(process_live_frame, camera_id, camera["name"], frame)
                        
                        # Compress back to JPEG
                        _, buffer = cv2.imencode('.jpg', processed_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
                        processed_bytes = buffer.tobytes()
                        
                        # Broadcast stream frame to all dashboards
                        encoded_frame = base64.b64encode(processed_bytes).decode('utf-8')
                        await manager.broadcast_to_dashboards({
                            "type": "stream_frame",
                            "camera_id": camera_id,
                            "frame": f"data:image/jpeg;base64,{encoded_frame}" 
                        })
                        
                        # Broadcast alerts if found
                        for alert in alerts:
                            await manager.broadcast_to_dashboards({
                                "type": "alert",
                                "alert": alert
                            })
                            # Trigger webhook in background task
                            if alert.get("priority") in ["Critical", "Normal"]:
                                asyncio.create_task(send_external_webhook(alert))
                except Exception as e:
                    logger.error(f"Error processing live frame from camera {camera_id}: {e}")
                            
            elif "text" in message_type:
                # Text payload (can be metadata alert in edge mode, or pong response)
                text_data = message_type["text"]
                try:
                    payload = json.loads(text_data)
                    
                    # Handle Pong response to calculate RTT latency
                    if payload.get("type") == "pong":
                        latency_ms = (time.time() - ping_sent_time) * 1000
                        logger.info(f"Camera {camera_id} latency: {latency_ms:.1f}ms")
                        
                        # Adjust stream quality commands based on latency
                        # If RTT is high (> 300ms), reduce client quality and FPS
                        # If RTT is low (< 100ms), increase client quality and FPS
                        if latency_ms > 300:
                            await manager.send_to_camera(camera_id, {
                                "type": "stream_control",
                                "quality": 40,
                                "fps": 5,
                                "message": "Low network bandwidth: quality adjusted"
                            })
                            await manager.broadcast_to_dashboards({
                                "type": "camera_network_warning",
                                "camera_id": camera_id,
                                "latency": latency_ms
                            })
                        elif latency_ms < 100:
                            await manager.send_to_camera(camera_id, {
                                "type": "stream_control",
                                "quality": 80,
                                "fps": 15,
                                "message": "Optimal network bandwidth"
                            })
                    
                    # Handle Edge Detection Alerts
                    elif payload.get("type") == "edge_alert":
                        # Validate HMAC Signature for security
                        signature = payload.get("signature")
                        metadata = payload.get("metadata", {})
                        
                        # Re-calculate hash using HMAC-SHA256 and camera's secret key
                        serialized_meta = json.dumps(metadata, sort_keys=True)
                        computed_signature = hmac.new(
                            camera["secret_key"].encode(),
                            serialized_meta.encode(),
                            hashlib.sha256
                        ).hexdigest()
                        
                        if hmac.compare_digest(computed_signature, signature):
                            # Authorized alert
                            logger.info(f"Edge alert verified securely from {camera['name']}: {metadata.get('target_label')}")
                            # Edge alert has metadata details. Let's create server alert
                            alert_id = f"edge_{int(time.time() * 1000)}_{camera_id}"
                            server_alert = {
                                "id": alert_id,
                                "timestamp": datetime.now().isoformat(),
                                "camera_id": camera_id,
                                "camera_name": camera["name"],
                                "target_id": metadata.get("target_id"),
                                "target_label": metadata.get("target_label"),
                                "confidence": metadata.get("confidence"),
                                "snapshot_path": metadata.get("snapshot_path", ""), # Client sends location or URL
                                "priority": metadata.get("priority", "Normal"),
                                "status": "Confirmed",
                                "bbox": metadata.get("bbox", [])
                            }
                            save_alert(server_alert)
                            # Broadcast to dashboards
                            await manager.broadcast_to_dashboards({
                                "type": "alert",
                                "alert": server_alert
                            })
                            asyncio.create_task(send_external_webhook(server_alert))
                        else:
                            logger.warning(f"SECURITY FAULT: Tampered/invalid HMAC signature from camera ID: {camera_id}")
                            # Trigger security alarm
                            tamper_alert = {
                                "id": f"security_fault_{int(time.time() * 1000)}",
                                "timestamp": datetime.now().isoformat(),
                                "camera_id": camera_id,
                                "camera_name": camera["name"],
                                "target_id": "security_tamper",
                                "target_label": "Signature Mismatch (Spoofing Attempt)",
                                "confidence": 1.0,
                                "snapshot_path": "",
                                "priority": "Critical",
                                "status": "Security Alert"
                            }
                            save_alert(tamper_alert)
                            await manager.broadcast_to_dashboards({
                                "type": "alert",
                                "alert": tamper_alert
                            })
                            
                except Exception as e:
                    logger.error(f"Error parsing websocket text message: {e}")
                    
            frame_counter += 1
            
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect_camera(camera_id)
        update_camera_status(camera_id, "Offline")
        logger.info(f"Camera {camera['name']} disconnected.")
        # Clear previous frame for optical flow to prevent false displacement triggers on reconnect
        from backend.app.detection import prev_frames
        if camera_id in prev_frames:
            del prev_frames[camera_id]
        # Broadcast offline status
        await manager.broadcast_to_dashboards({
            "type": "camera_status_change",
            "camera_id": camera_id,
            "status": "Offline"
        })
