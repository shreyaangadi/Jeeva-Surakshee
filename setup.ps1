$ErrorActionPreference = "Stop"

Write-Host "=== Jeeva Surakshee: Automated Local Setup ===" -ForegroundColor Green

if (-Not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[1/5] Created .env from .env.example"
}

if (-Not (Test-Path ".venv")) {
    Write-Host "[2/5] Creating Python virtual environment (.venv)..."
    python -m venv .venv
}

Write-Host "[3/5] Installing Python dependencies..."
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

$requiredDatasets = @(
    "datasets/sm_Uttarakhand_2020.csv",
    "datasets/rainfall_districtwise_daily_imd.csv",
    "datasets/GSI_Landslide_Inventory_2026-11-26.xlsx"
)
$missing = $requiredDatasets | Where-Object { -Not (Test-Path $_) }

if ($missing.Count -gt 0) {
    Write-Warning "Missing dataset files: $($missing -join ', '). Place them in datasets/ and re-run preprocessing & training."
} else {
    Write-Host "[4/5] Running ml/preprocess.py and ml/train_models.py..."
    .\.venv\Scripts\python.exe -m ml.preprocess
    .\.venv\Scripts\python.exe -m ml.train_models
}

Write-Host "[5/5] Installing frontend npm packages..."
Push-Location frontend
npm install
Pop-Location

Write-Host "`nSetup complete! Start backend and frontend in two terminals:" -ForegroundColor Cyan
Write-Host "  Terminal 1: .\.venv\Scripts\uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
Write-Host "  Terminal 2: cd frontend; npm run dev"
