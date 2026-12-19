@echo off
cd /d "%~dp0backend"
echo Starting TraceX Dark Web Threat Actor De-anonymization Server...
echo Open http://127.0.0.1:8000 in your browser.
"..\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
