# Smart IoT-Based Visual Detection System

An end-to-end IoT visual detection and monitoring platform combining an edge camera client (webcam, Raspberry Pi 5, or synthetic simulator), a FastAPI computer vision gateway (YOLOv8n + OpenCV SIFT target matching + optical-flow tamper detection), and a real-time React dashboard over WebSockets.

## Project Structure

- `backend/` — FastAPI server, WebSocket gateway, YOLOv8n / OpenCV Haar + SIFT detection engine, and JSON data store (`backend/app/main.py`, `backend/app/detection.py`, `backend/app/database.py`, `backend/run.py`)
- `frontend/` — React + Vite + Tailwind CSS live monitoring, target database, active learning review, alert logs, and settings dashboard (`frontend/src/`)
- `iot_client/` — Python IoT camera client supporting physical webcams, synthetic simulation (`--synthetic`), remote stream control, `--server` cloud URL override, and HMAC-SHA256 signed edge alerts (`iot_client/client.py`)
- `render.yaml` & `backend/requirements-render.txt` — Free-tier Render configuration (lightweight OpenCV Haar + SIFT mode under 512 MB RAM)
- `start_all.bat`, `run_backend.bat`, `run_frontend.bat`, `run_camera_simulator.bat` — Windows quick-launch scripts

---

## 100% Free Cloud Deployment (Render Free + Vercel Free + Raspberry Pi 5)

### 1. Deploy Backend on Render (Free Tier — $0, No Credit Card)
1. Go to [https://dashboard.render.com](https://dashboard.render.com) and sign in with GitHub.
2. Click **New +** → **Web Service** → select `habibur010/IoT-Visual-Detection-System`.
3. Configure:
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r backend/requirements-render.txt`
   - **Start Command:** `uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`
   - **Instance Type:** **Free**
4. Click **Deploy Web Service** and copy your URL (e.g. `https://iot-visual-detection-backend.onrender.com`).

*(Note: `requirements-render.txt` omits heavy PyTorch/YOLOv8 so the server fits comfortably inside Render's 512 MB RAM free tier using your built-in OpenCV Haar + SIFT + Tamper pipeline. Local runs with `backend/requirements.txt` continue to use full YOLOv8n.)*

### 2. Deploy Frontend on Vercel (Free Tier — $0)
1. Go to [https://vercel.com/new](https://vercel.com/new) and import `habibur010/IoT-Visual-Detection-System`.
2. Set **Root Directory** to `frontend`.
3. Add the environment variable:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com`
4. Click **Deploy**.

### 3. Connect Your Raspberry Pi 5 (or Simulator)
Run `iot_client/client.py` pointing to your Render URL:
```bash
pip install -r iot_client/requirements.txt
python iot_client/client.py --server https://<your-render-service>.onrender.com
```
*(Pass `--synthetic` to test without a physical camera attached.)*

---

## Local Setup & Run (Full YOLOv8n)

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
