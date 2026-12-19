@echo off
cd /d "%~dp0backend"
echo Starting TraceX Dark Web Threat Actor De-anonymization Server...
echo PC Browser:     http://127.0.0.1:8000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do echo Mobile Same-WiFi: http:%%a:8000
"..\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
