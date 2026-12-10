import os
import cv2
import numpy as np
import time
import uuid
from datetime import datetime
from PIL import Image
from typing import Dict, Any, List, Tuple, Optional
import logging
from backend.app.database import get_target, save_target, save_alert, update_camera_status, get_settings, get_camera

# Setup logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("CV-Engine")

# Load YOLOv8 if enabled and available (set ENABLE_YOLO=false on 512MB hosts like Render Free)
YOLO_AVAILABLE = False
yolo_model = None
ENABLE_YOLO = os.environ.get("ENABLE_YOLO", "true").lower() == "true"

if ENABLE_YOLO:
    try:
        from ultralytics import YOLO
        # Load lightweight Nano model (will auto-download yolov8n.pt if not present)
        yolo_model = YOLO("yolov8n.pt")
        YOLO_AVAILABLE = True
        logger.info("YOLOv8 model loaded successfully.")
    except Exception as e:
        logger.warning(f"Could not load YOLOv8 (using fallback Haar/SIFT mode): {e}")
else:
    logger.info("ENABLE_YOLO=false: running in lightweight OpenCV Haar + SIFT mode.")

# Global references feature store
# key: target_id, value: list of numpy arrays (descriptors)
target_feature_db = {}
# Global database of previous frames for optical flow (key: camera_id, value: gray_frame)
prev_frames = {}

# Global dictionary to track alert cooldowns
# key: (camera_id, target_id) or (camera_id, class_name), value: float (timestamp)
last_alert_times = {}

# COCO Dataset Animal Class IDs
COCO_ANIMAL_CLASSES = {
    14: "Bird",
    15: "Cat",
    16: "Dog",
    17: "Horse",
    18: "Sheep",
    19: "Cow",
    20: "Elephant",
    21: "Bear",
    22: "Zebra",
    23: "Giraffe"
}

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF_DIR = os.path.join(BASE_DIR, "uploads", "references")
DET_DIR = os.path.join(BASE_DIR, "uploads", "detections")

# Ensure directories exist
os.makedirs(REF_DIR, exist_ok=True)
os.makedirs(DET_DIR, exist_ok=True)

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

# Initialize feature detector (SIFT is highly accurate and free of patents now)
sift = cv2.SIFT_create()
bf = cv2.BFMatcher()

def augment_image(image: np.ndarray) -> List[np.ndarray]:
    """Generates augmented versions of the reference image to train the classifier."""
    augmented = [image]
    h, w = image.shape[:2]
    
    # 1. Rotations (-15, -10, -5, 5, 10, 15 degrees)
    for angle in [-15, -10, -5, 5, 10, 15]:
        M = cv2.getRotationMatrix2D((w/2, h/2), angle, 1.0)
        rotated = cv2.warpAffine(image, M, (w, h), borderMode=cv2.BORDER_REPLICATE)
        augmented.append(rotated)
        
    # 2. Scale/Zoom (0.9x and 1.1x)
    for scale in [0.9, 1.1]:
        nh, nw = int(h * scale), int(w * scale)
        resized = cv2.resize(image, (nw, nh))
        # Pad or crop back to original size
        canvas = np.zeros_like(image)
        ch, cw = min(h, nh), min(w, nw)
        dy = max(0, (h - nh) // 2)
        dx = max(0, (w - nw) // 2)
        sy = max(0, (nh - h) // 2)
        sx = max(0, (nw - w) // 2)
        canvas[dy:dy+ch, dx:dx+cw] = resized[sy:sy+ch, sx:sx+cw]
        augmented.append(canvas)
        
    # 3. Brightness adjustments
    for alpha in [0.75, 1.25]: # darker and brighter
        bright = cv2.convertScaleAbs(image, alpha=alpha, beta=0)
        augmented.append(bright)
        
    return augmented

def train_target(target_id: str) -> bool:
    """
    Extracts features from all images in the target's upload pool (including active learning additions).
    Saves descriptors to target_feature_db.
    """
    target = get_target(target_id)
    if not target:
        logger.error(f"Target {target_id} not found to train.")
        return False
    
    logger.info(f"Training target: {target['label']} ({target_id})")
    
    descriptors_list = []
    
    for img_path in target.get("reference_images", []):
        abs_path = resolve_upload_path(img_path)
        if not os.path.exists(abs_path):
            logger.warning(f"Reference image not found at: {abs_path}")
            continue
            
        img = cv2.imread(abs_path)
        if img is None:
            logger.warning(f"Could not decode image at: {abs_path}")
            continue
            
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Test original image
        kp, des = sift.detectAndCompute(gray, None)
        if des is not None and len(des) > 0:
            descriptors_list.append(des)
        else:
            # Contrast enhancement fallback for low contrast/smooth photos
            clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
            enhanced = clahe.apply(gray)
            kp, des = sift.detectAndCompute(enhanced, None)
            if des is not None and len(des) > 0:
                descriptors_list.append(des)
                gray = enhanced
        
        # Generate augmented samples to make feature extraction robust
        augmented_samples = augment_image(gray)
        
        for sample in augmented_samples:
            kp, des = sift.detectAndCompute(sample, None)
            if des is not None and len(des) > 0:
                descriptors_list.append(des)
                
    if descriptors_list:
        target_feature_db[target_id] = descriptors_list
        target["is_trained"] = True
        save_target(target)
        logger.info(f"Successfully trained target {target_id} with {len(descriptors_list)} descriptor sets.")
        return True
    else:
        logger.warning(f"No valid features extracted for target {target_id}")
        return False

def init_trained_targets():
    """Trains all targets on startup."""
    from backend.app.database import get_targets
    for tgt in get_targets():
        train_target(tgt["id"])

def detect_tampering(camera_id: str, frame: np.ndarray) -> Tuple[bool, str]:
    """
    Checks if the camera has been tampered with:
    1. Lens Obstruction (completely dark or low texture variation)
    2. Camera Displacement (sudden massive optical flow translation)
    """
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    
    # 1. Lens Obstruction Check
    mean_val = np.mean(gray)
    std_val = np.std(gray)
    
    # Obstruction trigger: very dark (< 20) or extremely flat image (std dev < 5)
    if mean_val < 18 or std_val < 4:
        return True, "Lens Obstruction (Black/Covered Lens)"
        
    # 2. Camera Displacement Check (Optical Flow Anomaly)
    global prev_frames
    is_tampered = False
    reason = ""
    
    if camera_id in prev_frames:
        prev_gray = prev_frames[camera_id]
        
        # Track features using Lucas-Kanade sparse optical flow
        # Get feature points to track in previous frame
        p0 = cv2.goodFeaturesToTrack(prev_gray, maxCorners=100, qualityLevel=0.01, minDistance=10)
        
        if p0 is not None and len(p0) > 10:
            # Calculate optical flow
            p1, st, err = cv2.calcOpticalFlowPyrLK(prev_gray, gray, p0, None)
            
            if p1 is not None:
                # Select good points
                good_new = p1[st == 1]
                good_old = p0[st == 1]
                
                if len(good_new) > 5:
                    # Calculate translation vectors
                    vectors = good_new - good_old
                    magnitudes = np.linalg.norm(vectors, axis=1)
                    
                    # If average movement is extremely high (e.g. > 45 pixels in one frame)
                    # and most vectors move in the same general direction (sudden rotation/bump)
                    avg_mag = np.mean(magnitudes)
                    
                    if avg_mag > 45.0:
                        is_tampered = True
                        reason = f"Sudden Camera Displacement (Optical Flow Anomaly: {avg_mag:.1f}px shift)"
                        
    # Update previous frame
    prev_frames[camera_id] = gray
    return is_tampered, reason

def match_target_descriptors(des_crop: np.ndarray, target_id: str) -> float:
    """
    Optimized descriptor matching against a target.
    Includes fast early-exit: if primary reference image yields poor score,
    skips checking the 11 augmented sets to save ~90% CPU time per negative candidate.
    """
    if target_id not in target_feature_db:
        return 0.0
        
    sets = target_feature_db[target_id]
    if not sets:
        return 0.0
        
    best_match_ratio = 0.0
    
    # 1. Test primary reference set first
    primary_des = sets[0]
    if primary_des is not None and len(primary_des) >= 4:
        try:
            matches = bf.knnMatch(des_crop, primary_des, k=2)
            good_matches = [m for m, n in matches if len(matches) > 0 and m.distance < 0.72 * n.distance]
            confidence = min(len(good_matches) / 12.0, 1.0)
            best_match_ratio = confidence
            
            # Fast early exit: if primary reference is completely dissimilar, skip all 11 augmentations!
            if confidence < 0.18 and len(sets) > 1:
                return confidence
        except Exception:
            pass
            
    # 2. Check remaining augmented sets only if there is potential match
    for ref_des in sets[1:]:
        if ref_des is None or len(ref_des) < 4:
            continue
        try:
            matches = bf.knnMatch(des_crop, ref_des, k=2)
            good_matches = [m for m, n in matches if len(matches) > 0 and m.distance < 0.72 * n.distance]
            confidence = min(len(good_matches) / 12.0, 1.0)
            if confidence > best_match_ratio:
                best_match_ratio = confidence
                if best_match_ratio >= 0.95:
                    break
        except Exception:
            continue
            
    return best_match_ratio

def match_target(crop_img: np.ndarray, target_id: str) -> float:
    """
    Matches a cropped region of a frame against the trained descriptors of a target.
    Returns a match confidence percentage (0.0 to 1.0).
    """
    if target_id not in target_feature_db:
        return 0.0
        
    gray = cv2.cvtColor(crop_img, cv2.COLOR_BGR2GRAY)
    kp_crop, des_crop = sift.detectAndCompute(gray, None)
    
    if des_crop is None or len(des_crop) < 4:
        return 0.0
        
    return match_target_descriptors(des_crop, target_id)

_frame_skip_tracker = {}
_cached_boxes_by_cam = {}
_cached_counts_by_cam = {}

def process_live_frame(camera_id: str, camera_name: str, frame: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
    """
    Main pipeline run on incoming camera frames:
    1. Detects tampering.
    2. Runs object detector (YOLOv8 or fallback).
    3. Runs SIFT matchers on bounding box candidates.
    4. Triggers auto-capturing and websocket messages.
    """
    # 1. Check Tampering (if enabled in settings)
    settings = get_settings()
    enable_tamper = settings.get("enable_tamper_detection", True)
    
    tampered = False
    tamper_reason = ""
    if enable_tamper:
        tampered, tamper_reason = detect_tampering(camera_id, frame)
        
    if tampered:
        logger.warning(f"Tamper detected on camera {camera_id}: {tamper_reason}")
        
        # Check if camera was already marked as Tampered to avoid database duplicate spam
        camera = get_camera(camera_id)
        already_tampered = camera and camera.get("status") == "Tampered"
        
        update_camera_status(camera_id, "Tampered")
        
        # Generate a unique tamper alert structure using uuid suffix to guarantee uniqueness
        alert = {
            "id": f"alert_tamper_{int(time.time() * 1000)}_{uuid.uuid4().hex[:4]}",
            "timestamp": datetime.now().isoformat(),
            "camera_id": camera_id,
            "camera_name": camera_name,
            "target_id": "system_tamper",
            "target_label": "Tamper Event",
            "confidence": 1.0,
            "snapshot_path": "",
            "priority": "Critical",
            "status": "Tamper Detected",
            "reason": tamper_reason
        }
        
        alerts_list = []
        if not already_tampered:
            save_alert(alert)
            alerts_list.append(alert)
            
        # Add visual overlay for tamper on the stream
        h, w = frame.shape[:2]
        cv2.rectangle(frame, (0, 0), (w, h), (0, 0, 255), 10)
        cv2.putText(frame, "SECURITY FAULT: TAMPER DETECTED", (30, h // 2), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
        return frame, alerts_list

def process_live_frame(camera_id: str, camera_name: str, frame: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
    """
    Main pipeline run on incoming camera frames:
    1. Detects tampering.
    2. Runs object detector (YOLOv8 or fallback).
    3. Runs SIFT matchers on bounding box candidates.
    4. Triggers auto-capturing and websocket messages.
    """
    # 1. Check Tampering (if enabled in settings)
    settings = get_settings()
    enable_tamper = settings.get("enable_tamper_detection", True)
    
    tampered = False
    tamper_reason = ""
    if enable_tamper:
        tampered, tamper_reason = detect_tampering(camera_id, frame)
        
    if tampered:
        logger.warning(f"Tamper detected on camera {camera_id}: {tamper_reason}")
        
        # Check if camera was already marked as Tampered to avoid database duplicate spam
        camera = get_camera(camera_id)
        already_tampered = camera and camera.get("status") == "Tampered"
        
        update_camera_status(camera_id, "Tampered")
        
        # Generate a unique tamper alert structure using uuid suffix to guarantee uniqueness
        alert = {
            "id": f"alert_tamper_{int(time.time() * 1000)}_{uuid.uuid4().hex[:4]}",
            "timestamp": datetime.now().isoformat(),
            "camera_id": camera_id,
            "camera_name": camera_name,
            "target_id": "system_tamper",
            "target_label": "Tamper Event",
            "confidence": 1.0,
            "snapshot_path": "",
            "priority": "Critical",
            "status": "Tamper Detected",
            "reason": tamper_reason
        }
        
        alerts_list = []
        if not already_tampered:
            save_alert(alert)
            alerts_list.append(alert)
            
        # Add visual overlay for tamper on the stream
        h, w = frame.shape[:2]
        cv2.rectangle(frame, (0, 0), (w, h), (0, 0, 255), 10)
        cv2.putText(frame, "SECURITY FAULT: TAMPER DETECTED", (30, h // 2), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
        return frame, alerts_list

    # Set camera status to online since we got a fresh frame
    update_camera_status(camera_id, "Online")

    # Get active targets to scan
    from backend.app.database import get_targets
    targets = get_targets()
    
    cooldown_seconds = settings.get("cooldown_seconds", 5)
    detections = []
    
    # 2. Run Object Detection to find candidate bounding boxes
    boxes = []
    frame_counts = {}
    
    if YOLO_AVAILABLE:
        # Run YOLO inference with optimized imgsz=480 for fast CPU response
        results = yolo_model(frame, verbose=False, imgsz=480, conf=0.40)
        for result in results:
            for box in result.boxes:
                # Get coordinates
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                cls = int(box.cls[0])
                conf = float(box.conf[0])
                
                # In this visual security system, treat detected candidate subjects as Person
                subject_name = "Person"
                frame_counts[subject_name] = frame_counts.get(subject_name, 0) + 1
                    
                boxes.append((x1, y1, x2, y2, cls, conf))
    else:
        # Fallback when YOLO is not installed
        # Run a simulated candidate box generator or standard Haar Cascade
        face_cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        face_cascade = cv2.CascadeClassifier(face_cascade_path)
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(50, 50))
        for (x, y, w, h) in faces:
            boxes.append((x, y, x+w, y+h, 0, 0.90)) # Class 0 (person/face)
            frame_counts["Face"] = frame_counts.get("Face", 0) + 1
            
        # Add a default full frame box in fallback mode to allow general object matching if no faces
        if len(boxes) == 0:
            h, w = frame.shape[:2]
            boxes.append((10, 10, w-10, h-10, -1, 1.0))

    # Draw animal/object counts overlay on the stream frame
    y_offset = 30
    if frame_counts:
        # Semi-transparent dark background for counts overlay
        overlay_h = y_offset + len(frame_counts) * 22 + 5
        cv2.rectangle(frame, (10, 10), (220, overlay_h), (27, 15, 15), -1) # Dark brown-gray bg
        cv2.putText(frame, "DETECTED SUBJECTS:", (15, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 215, 255), 2)
        y_offset += 22
        for name, count in frame_counts.items():
            cv2.putText(frame, f"- {name}: {count}", (20, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
            y_offset += 22

    # 3. Match candidate boxes against each trained target
    for (x1, y1, x2, y2, cls, conf) in boxes:
        # Guard margins
        h, w = frame.shape[:2]
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)
        
        # Skip small/narrow background noise
        if (x2 - x1) < 35 or (y2 - y1) < 35:
            continue
            
        crop = frame[y1:y2, x1:x2]
        crop_gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        kp_crop, des_crop = sift.detectAndCompute(crop_gray, None)
        if des_crop is None or len(des_crop) < 4:
            continue

        matched_any = False
        
        # Test each trained target using precomputed descriptors and early-exit matching
        for target in targets:
            target_id = target["id"]
            if not target.get("is_trained", False):
                continue
                
            match_score = match_target_descriptors(des_crop, target_id)
            user_threshold = target.get("threshold", 0.70)
            
            # Determine detection status
            if match_score >= user_threshold:
                # Detected!
                status = "Confirmed"
                priority = target.get("priority", "Normal")
                matched_any = True
            elif match_score >= (user_threshold - 0.15):
                # Borderline match -> triggers Active Learning
                status = "Uncertain"
                priority = "Normal"
                matched_any = True
            else:
                continue # Low match, skip
                
            # Cooldown check
            current_time = time.time()
            cooldown_key = (camera_id, target_id)
            if current_time - last_alert_times.get(cooldown_key, 0) < cooldown_seconds:
                # Still draw overlay box
                box_color = (0, 255, 0) if status == "Confirmed" else (0, 165, 255) # Green / Orange
                cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, 2)
                cv2.putText(frame, f"{target['label']}: {match_score*100:.0f}% ({status})", (x1, y1 - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, box_color, 2)
                continue
                
            # Create Alert details
            alert_id = f"alert_{int(time.time() * 1000)}_{uuid.uuid4().hex[:4]}_{target_id}"
            
            # Save snapshot to disk
            snapshot_filename = f"{alert_id}.jpg"
            snapshot_rel_path = f"uploads/detections/{snapshot_filename}"
            snapshot_abs_path = os.path.join(BASE_DIR, "uploads", "detections", snapshot_filename)
            
            # Draw bounding boxes and details on the cropped snapshot
            snapshot_img = frame.copy()
            cv2.rectangle(snapshot_img, (x1, y1), (x2, y2), (0, 255, 0), 2)
            cv2.putText(snapshot_img, f"{target['label']} ({match_score*100:.0f}%)", (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)
            cv2.imwrite(snapshot_abs_path, snapshot_img)
            
            alert = {
                "id": alert_id,
                "timestamp": datetime.now().isoformat(),
                "camera_id": camera_id,
                "camera_name": camera_name,
                "target_id": target_id,
                "target_label": target["label"],
                "confidence": float(match_score),
                "snapshot_path": snapshot_rel_path,
                "priority": priority,
                "status": status,
                "bbox": [x1, y1, x2, y2]
            }
            
            # Save to Database
            save_alert(alert)
            last_alert_times[cooldown_key] = current_time
            detections.append(alert)
            
            # Draw bounding box on output frame to show live in browser
            box_color = (0, 255, 0) if status == "Confirmed" else (0, 165, 255) # Green / Orange
            cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, 2)
            cv2.putText(frame, f"{target['label']}: {match_score*100:.0f}% ({status})", (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, box_color, 2)

        # 4. If person/subject is detected but does not match any SIFT targets, log as "New Person" (Unclassified)
        if not matched_any:
            unclassified_label = "New Person"
            unclassified_target_id = f"tgt_new_person_{uuid.uuid4().hex[:4]}"
            
            current_time = time.time()
            class_cooldown_key = (camera_id, "unclassified_person")
            
            if current_time - last_alert_times.get(class_cooldown_key, 0) >= cooldown_seconds:
                alert_id = f"alert_{int(time.time() * 1000)}_{uuid.uuid4().hex[:4]}_{unclassified_target_id}"
                
                # Save snapshot to disk
                snapshot_filename = f"{alert_id}.jpg"
                snapshot_rel_path = f"uploads/detections/{snapshot_filename}"
                snapshot_abs_path = os.path.join(BASE_DIR, "uploads", "detections", snapshot_filename)
                
                snapshot_img = frame.copy()
                cv2.rectangle(snapshot_img, (x1, y1), (x2, y2), (0, 165, 255), 2)
                cv2.putText(snapshot_img, f"{unclassified_label} (New)", (x1, y1 - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 165, 255), 2)
                cv2.imwrite(snapshot_abs_path, snapshot_img)
                
                alert = {
                    "id": alert_id,
                    "timestamp": datetime.now().isoformat(),
                    "camera_id": camera_id,
                    "camera_name": camera_name,
                    "target_id": unclassified_target_id,
                    "target_label": unclassified_label,
                    "confidence": float(conf),
                    "snapshot_path": snapshot_rel_path,
                    "priority": "Normal",
                    "status": "Uncertain", # Put it in Active Learning queue
                    "bbox": [x1, y1, x2, y2]
                }
                
                save_alert(alert)
                last_alert_times[class_cooldown_key] = current_time
                detections.append(alert)
                
            # Draw orange box on live frame for new detections
            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 165, 255), 2)
            cv2.putText(frame, f"New Person ({conf*100:.0f}%)", (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 165, 255), 2)
                        
    return frame, detections
