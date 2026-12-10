# Smart IoT-Based Visual Detection System

An end-to-end IoT visual detection and monitoring platform combining an edge camera client (webcam, Raspberry Pi, or synthetic simulator), a FastAPI computer vision gateway (YOLOv8n + OpenCV SIFT target matching + tamper detection), and a real-time React dashboard over WebSockets.

## Project Structure

- `backend/` — FastAPI server, WebSocket gateway, YOLOv8n + OpenCV SIFT detection engine, and JSON data store (`backend/app/main.py`, `backend/app/detection.py`, `backend/app/database.py`, `backend/run.py`)
- `frontend/` — React + Vite + Tailwind CSS live monitoring, target database, active learning review, alert logs, and settings dashboard (`frontend/src/`)
- `iot_client/` — Python IoT camera client supporting physical webcams, synthetic simulation (`--synthetic`), remote stream control, and HMAC-SHA256 signed edge alerts (`iot_client/client.py`)
- `start_all.bat`, `run_backend.bat`, `run_frontend.bat`, `run_camera_simulator.bat` — Windows quick-launch scripts

## Local Setup & Run

### 1. Backend
```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
python backend/run.py
```
- API server: `http://127.0.0.1:8000`
- Interactive API docs: `http://127.0.0.1:8000/docs`
- Note: `yolov8n.pt`, `backend/db.json`, and `backend/uploads/` are created automatically at runtime.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
- Dashboard: `http://localhost:5173`

### 3. IoT Camera Client (or Simulator)
```bash
pip install -r iot_client/requirements.txt
python iot_client/client.py
```
- Pass `--synthetic` to force synthetic test frames without a webcam.
- On Windows, you can also run `start_all.bat` to launch backend, frontend, and camera simulator together.
