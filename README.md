---
title: Smart IoT Visual Detection System
emoji: 📷
colorFrom: indigo
colorTo: cyan
sdk: docker
app_port: 7860
---

# Smart IoT-Based Visual Detection System

An end-to-end IoT visual detection and monitoring platform combining an edge camera client (webcam, Raspberry Pi 5, or synthetic simulator), a FastAPI computer vision gateway (YOLOv8n + OpenCV SIFT target matching + optical-flow tamper detection), and a real-time React dashboard over WebSockets.

## Project Structure

- `backend/` — FastAPI server, WebSocket gateway, YOLOv8n + OpenCV SIFT detection engine, and JSON data store (`backend/app/main.py`, `backend/app/detection.py`, `backend/app/database.py`, `backend/run.py`)
- `frontend/` — React + Vite + Tailwind CSS live monitoring, target database, active learning review, alert logs, and settings dashboard (`frontend/src/`)
- `iot_client/` — Python IoT camera client supporting physical webcams, synthetic simulation (`--synthetic`), remote stream control, `--server` cloud URL override, and HMAC-SHA256 signed edge alerts (`iot_client/client.py`)
- `Dockerfile` — Docker image for deploying the FastAPI + YOLOv8n backend on Hugging Face Spaces (port `7860`)
- `start_all.bat`, `run_backend.bat`, `run_frontend.bat`, `run_camera_simulator.bat` — Windows quick-launch scripts

---

## Cloud Deployment (Vercel + Hugging Face Spaces + Raspberry Pi 5)

### 1. Deploy Backend on Hugging Face Spaces (Docker)
1. Create a new Space on [Hugging Face Spaces](https://huggingface.co/new-space) and choose **Docker** (`Blank` template).
2. Connect or push this repository to your Space (`README.md` already includes `sdk: docker` and `app_port: 7860`, and `Dockerfile` runs FastAPI + YOLOv8n on port `7860`).
3. Wait for the Space status to show **Running**, then copy your Space's direct URL:
   `https://<your-hf-username>-<your-space-name>.hf.space`

### 2. Deploy Frontend on Vercel
1. Import this GitHub repository in [Vercel](https://vercel.com/new).
2. Set **Root Directory** to `frontend` (Framework: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
3. Add the environment variable:
   - `VITE_API_URL` = `https://<your-hf-username>-<your-space-name>.hf.space`
4. Deploy. The frontend automatically switches WebSockets to `wss://`.

### 3. Connect Your Raspberry Pi 5 (or Simulator)
Run `iot_client/client.py` on the Raspberry Pi 5 pointing to your Hugging Face Space URL:
```bash
pip install -r iot_client/requirements.txt
python iot_client/client.py --server https://<your-hf-username>-<your-space-name>.hf.space
```
*(Or pass `--synthetic` to test without a camera connected.)*

---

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
- On Windows, run `start_all.bat` to launch backend, frontend, and camera simulator together.
