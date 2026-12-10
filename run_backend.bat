@echo off
title Smart IoT - Backend Gateway
cd /d "%~dp0"
echo ===================================================
echo Starting FastAPI Gateway Server...
echo URL: http://127.0.0.1:8000
echo API Docs: http://127.0.0.1:8000/docs
echo ===================================================
if exist ".\.venv\Scripts\python.exe" (
    ".\.venv\Scripts\python.exe" backend\run.py
) else (
    python backend\run.py
)
pause

