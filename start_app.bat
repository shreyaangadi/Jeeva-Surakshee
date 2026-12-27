@echo off
title Jeeva Surakshee - Launcher
cd /d "%~dp0"

echo ==================================================
echo   Jeeva Surakshee - Starting Local Application
echo ==================================================

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH. Install Python 3.10+ and retry.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm is not installed or not in PATH. Install Node.js 18+ and retry.
    pause
    exit /b 1
)

if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo [1/5] Created .env from .env.example
)

if not exist ".venv\Scripts\python.exe" (
    echo [2/5] Creating Python virtual environment (.venv)...
    python -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment.
        pause
        exit /b 1
    )
)

if not exist ".venv\Scripts\uvicorn.exe" (
    echo [3/5] Installing Python dependencies from requirements.txt...
    ".venv\Scripts\python.exe" -m pip install --upgrade pip
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Failed to install Python dependencies.
        pause
        exit /b 1
    )
) else (
    echo [3/5] Python dependencies already installed.
)

if not exist "models\xgboost_model.joblib" (
    echo [4/5] Running dataset preprocessing and ML model training...
    ".venv\Scripts\python.exe" -m ml.preprocess
    if errorlevel 1 (
        echo [ERROR] Preprocessing failed. Check datasets/ files.
        pause
        exit /b 1
    )
    ".venv\Scripts\python.exe" -m ml.train_models
    if errorlevel 1 (
        echo [ERROR] Model training failed.
        pause
        exit /b 1
    )
) else (
    echo [4/5] ML models already present in models/.
)

if not exist "frontend\node_modules" (
    echo [5/5] Installing frontend npm dependencies...
    pushd frontend
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
    popd
) else (
    echo [5/5] Frontend node_modules already installed.
)

echo.
echo Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "Jeeva Surakshee Backend" cmd /k "cd /d "%~dp0" && ".venv\Scripts\uvicorn.exe" backend.main:app --host 0.0.0.0 --port 8000 --reload"

echo Starting Vite Frontend on http://localhost:5173 ...
start "Jeeva Surakshee Frontend" cmd /k "cd /d "%~dp0\frontend" && npm run dev"

timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo Both servers were launched in separate windows!
echo Frontend: http://localhost:5173
echo Backend:  http://127.0.0.1:8000/docs
pause
