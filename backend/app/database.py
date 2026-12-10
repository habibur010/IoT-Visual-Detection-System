import os
import json
import threading
from datetime import datetime
from typing import List, Dict, Any, Optional

DB_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "db.json")
lock = threading.Lock()

DEFAULT_DB = {
    "cameras": [
        {
            "id": "cam_sim_01",
            "name": "Simulated Camera 1",
            "location": "Front Door Gate",
            "type": "Simulated",
            "status": "Offline",
            "last_seen": None,
            "secret_key": "secret_key_sim_01"
        }
    ],
    "targets": [],
    "alerts": [],
    "settings": {
        "cooldown_seconds": 5,
        "discord_webhook_url": "",
        "telegram_token": "",
        "telegram_chat_id": "",
        "enable_tamper_detection": True
    }
}

def init_db():
    """Initializes the database file if it does not exist."""
    with lock:
        if not os.path.exists(DB_FILE):
            os.makedirs(os.path.dirname(DB_FILE), exist_ok=True)
            with open(DB_FILE, "w") as f:
                json.dump(DEFAULT_DB, f, indent=4)
        else:
            # Ensure all default keys exist
            try:
                with open(DB_FILE, "r") as f:
                    data = json.load(f)
                updated = False
                for k, v in DEFAULT_DB.items():
                    if k not in data:
                        data[k] = v
                        updated = True
                
                # Check for settings subkeys migration
                if "settings" in data:
                    for sk, sv in DEFAULT_DB["settings"].items():
                        if sk not in data["settings"]:
                            data["settings"][sk] = sv
                            updated = True
                            
                if updated:
                    with open(DB_FILE, "w") as f:
                        json.dump(data, f, indent=4)
            except Exception:
                with open(DB_FILE, "w") as f:
                    json.dump(DEFAULT_DB, f, indent=4)

        # Create uploads directories
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        os.makedirs(os.path.join(base_dir, "uploads", "references"), exist_ok=True)
        os.makedirs(os.path.join(base_dir, "uploads", "detections"), exist_ok=True)

def read_db() -> Dict[str, Any]:
    with lock:
        if not os.path.exists(DB_FILE):
            return DEFAULT_DB
        try:
            with open(DB_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return DEFAULT_DB

def write_db(data: Dict[str, Any]):
    with lock:
        with open(DB_FILE, "w") as f:
            json.dump(data, f, indent=4)

# Camera CRUD Operations
def get_cameras() -> List[Dict[str, Any]]:
    return read_db().get("cameras", [])

def get_camera(camera_id: str) -> Optional[Dict[str, Any]]:
    for cam in get_cameras():
        if cam["id"] == camera_id:
            return cam
    return None

def save_camera(camera: Dict[str, Any]) -> Dict[str, Any]:
    db = read_db()
    # Check if exists, update or append
    cameras = db.get("cameras", [])
    exists = False
    for i, cam in enumerate(cameras):
        if cam["id"] == camera["id"]:
            cameras[i] = camera
            exists = True
            break
    if not exists:
        cameras.append(camera)
    db["cameras"] = cameras
    write_db(db)
    return camera

def update_camera_status(camera_id: str, status: str) -> bool:
    db = read_db()
    cameras = db.get("cameras", [])
    for cam in cameras:
        if cam["id"] == camera_id:
            cam["status"] = status
            cam["last_seen"] = datetime.now().isoformat()
            write_db(db)
            return True
    return False

# Target CRUD Operations
def get_targets() -> List[Dict[str, Any]]:
    return read_db().get("targets", [])

def get_target(target_id: str) -> Optional[Dict[str, Any]]:
    for tgt in get_targets():
        if tgt["id"] == target_id:
            return tgt
    return None

def save_target(target: Dict[str, Any]) -> Dict[str, Any]:
    db = read_db()
    targets = db.get("targets", [])
    exists = False
    for i, tgt in enumerate(targets):
        if tgt["id"] == target["id"]:
            targets[i] = target
            exists = True
            break
    if not exists:
        targets.append(target)
    db["targets"] = targets
    write_db(db)
    return target

def delete_target(target_id: str) -> bool:
    db = read_db()
    targets = db.get("targets", [])
    new_targets = [tgt for tgt in targets if tgt["id"] != target_id]
    if len(targets) != len(new_targets):
        db["targets"] = new_targets
        write_db(db)
        return True
    return False

# Alert CRUD Operations
def get_alerts() -> List[Dict[str, Any]]:
    return read_db().get("alerts", [])

def save_alert(alert: Dict[str, Any]) -> Dict[str, Any]:
    db = read_db()
    alerts = db.get("alerts", [])
    # Insert at the beginning to act as a log stack
    alerts.insert(0, alert)
    # Cap at 500 alerts in the JSON to keep it lightweight
    if len(alerts) > 500:
        alerts = alerts[:500]
    db["alerts"] = alerts
    write_db(db)
    return alert

def update_alert_status(alert_id: str, status: str) -> bool:
    db = read_db()
    alerts = db.get("alerts", [])
    for alert in alerts:
        if alert["id"] == alert_id:
            alert["status"] = status
            write_db(db)
            return True
    return False

# Settings Operations
def get_settings() -> Dict[str, Any]:
    return read_db().get("settings", DEFAULT_DB["settings"])

def save_settings(settings: Dict[str, Any]) -> Dict[str, Any]:
    db = read_db()
    db["settings"] = settings
    write_db(db)
    return settings

# Initialize database on import
init_db()
