@echo off
title Smart IoT - Camera Client Simulator
cd /d "%~dp0"
echo ===================================================
echo Starting IoT Camera Client Simulator...
echo Keyboard Controls in camera preview window:
echo   - Press 'f' : Toggle synthetic face target
echo   - Press 'o' : Toggle lens obstruction tamper
echo   - Press 't' : Toggle optical shake / displacement
echo   - Press 'q' : Quit simulator
echo ===================================================
if exist ".\.venv\Scripts\python.exe" (
    ".\.venv\Scripts\python.exe" iot_client\client.py
) else (
    python iot_client\client.py
)
pause

