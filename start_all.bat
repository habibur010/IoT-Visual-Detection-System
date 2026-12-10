@echo off
title Smart IoT - Visual Detection System Launcher
cd /d "%~dp0"
echo ========================================================
echo   Smart IoT-Based Visual Detection System Launcher
echo ========================================================
echo.
echo [1/3] Launching FastAPI Backend Server...
start "Smart IoT - Backend" cmd /c "run_backend.bat"
timeout /t 3 /nobreak >nul

echo [2/3] Launching React Web Dashboard...
start "Smart IoT - Frontend" cmd /c "run_frontend.bat"
timeout /t 2 /nobreak >nul

echo [3/3] Launching IoT Camera Simulator...
start "Smart IoT - Camera" cmd /c "run_camera_simulator.bat"

echo.
echo ========================================================
echo All modules started in separate windows!
echo   * Web Dashboard:  http://localhost:5173
echo   * Backend API:    http://127.0.0.1:8000
echo   * API Docs:       http://127.0.0.1:8000/docs
echo ========================================================
echo.

