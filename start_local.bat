@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Created .env. Add your weather API keys to it, then run this file again.
  notepad ".env"
  pause
  exit /b 0
)
if not exist ".venv\Scripts\python.exe" (
  echo Creating Python virtual environment...
  py -3 -m venv .venv
)
call ".venv\Scripts\activate.bat"
python -m pip install -r requirements.txt
start "Jeeva Surakshee Backend" cmd /k "cd /d "%~dp0" ^&^& call .venv\Scripts\activate.bat ^&^& python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"
cd /d "%~dp0frontend"
if not exist "node_modules" npm install
start "Jeeva Surakshee Frontend" cmd /k "cd /d "%~dp0frontend" ^&^& npm run dev"
echo Backend: http://127.0.0.1:8000/docs
echo Frontend: http://localhost:5173
endlocal
