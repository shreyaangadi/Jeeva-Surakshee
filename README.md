# Jeeva Surakshee — Hill Road Landslide Detection & Early Warning System

> **"Protecting Travelers and Communities Through AI-Powered Landslide Monitoring"**

Jeeva Surakshee is a full-stack, production-grade AI landslide detection, safe hill-road routing, community hazard reporting, and automated early-warning platform built with **React + Vite + TailwindCSS + Leaflet + Chart.js** on the frontend and **FastAPI + SQLAlchemy + SQLite + XGBoost + Random Forest** on the backend.

---

## Project Structure

```text
Mini Project 2/
├── backend/
│   ├── __init__.py
│   ├── alert_service.py     # Twilio SMS + SMTP Email engine with simulation fallback
│   ├── auth.py              # JWT creation/verification + bcrypt password hashing
│   ├── database.py          # SQLAlchemy engine & session setup (SQLite)
│   ├── main.py              # FastAPI REST endpoints & static /uploads serving
│   ├── ml_service.py        # XGBoost + RF inference, SHAP-style factors, safe routing
│   ├── models.py            # ORM tables: users, risk_predictions, landslide_reports, alerts, locations
│   └── schemas.py           # Pydantic v2 request/response contracts
├── datasets/
│   ├── sm_Uttarakhand_2020.csv
│   ├── rainfall_districtwise_daily_imd.csv
│   └── GSI_Landslide_Inventory_2026-11-26.xlsx
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── api/client.js
│       ├── context/AuthContext.jsx
│       ├── components/
│       │   ├── AboutView.jsx
│       │   ├── AlertCenterView.jsx
│       │   ├── AuthModal.jsx
│       │   ├── CommunityReportsView.jsx
│       │   ├── DashboardPanels.jsx
│       │   ├── HeroSection.jsx
│       │   ├── KpiCards.jsx
│       │   ├── LandslideMap.jsx
│       │   ├── LocationSelector.jsx
│       │   ├── Navbar.jsx
│       │   ├── ReportCrackModal.jsx
│       │   ├── RiskAnalysisView.jsx
│       │   └── RoutePlannerView.jsx
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── ml/
│   ├── __init__.py
│   ├── preprocess.py        # Automated cleaning, spatial feature engineering & risk labeling
│   └── train_models.py      # XGBoost & Random Forest training + metrics evaluation
├── models/                  # Saved .joblib pipelines & model_metrics.json
├── uploads/
│   └── cracks/              # Community hazard photo uploads (JPG/PNG/WEBP)
├── .env.example
├── .gitignore
├── requirements.txt
├── setup.ps1                # One-step Windows setup helper
└── README.md
```

---

## Installation

1. **Place the 3 Local Datasets** inside `datasets/`:
   - `datasets/sm_Uttarakhand_2020.csv`
   - `datasets/rainfall_districtwise_daily_imd.csv`
   - `datasets/GSI_Landslide_Inventory_2026-11-26.xlsx`

2. **Create Environment Configuration**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` to set your `JWT_SECRET_KEY` and optional Twilio/SMTP credentials.

---

## Virtual Environment Setup

### Windows (PowerShell)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### Linux / macOS
```bash
python3 -m venv .venv
source .venv/bin/activate
```

---

## Dependency Installation

### Backend & ML Dependencies
```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

### Frontend Dependencies
```powershell
cd frontend
npm install
cd ..
```

*(Alternatively on Windows, run `.\setup.ps1` from the project root to automate environment setup, preprocessing, model training, and frontend installation.)*

---

## Preprocessing Commands

Run the automated preprocessing pipeline to clean column names, standardize states/districts, engineer `month`, `is_monsoon`, `weekly_rainfall`, `monthly_rainfall`, `soil_moisture_average`, `historical_slide_count`, `historical_slide_density`, `nearest_slide_distance`, `landslide_occurred`, `risk_score` (0–100), and `risk_class`, and write `datasets/processed_landslide_dataset.csv` and `datasets/location_telemetry_index.json`:

```powershell
python -m ml.preprocess
```

---

## Model Training Commands

Train both **XGBoost Classifier** and **Random Forest Classifier** (`ColumnTransformer` with `StandardScaler` + `OneHotEncoder`), evaluate Accuracy, Precision, Recall, F1 Score, ROC AUC, and Confusion Matrix, and save `models/xgboost_model.joblib`, `models/random_forest_model.joblib`, and `models/model_metrics.json`:

```powershell
python -m ml.train_models
```

*(Note: `backend/main.py` also automatically invokes preprocessing and training on startup if the models are missing and the raw datasets are present in `datasets/`.)*

---

## Backend Run Commands

Start the FastAPI server on `http://127.0.0.1:8000`:

```powershell
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive Swagger API docs are available at `http://127.0.0.1:8000/docs`.

---

## Frontend Run Commands

Start the Vite development server on `http://localhost:5173` (API and `/uploads` requests proxy automatically to `http://127.0.0.1:8000`):

```powershell
cd frontend
npm run dev
```

For production builds:
```powershell
cd frontend
npm run build
```

---

## SMS Setup (Twilio)

Set the following keys inside `.env` to send live SMS alerts whenever `risk_percentage >= 70%`:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_FROM_NUMBER=+1XXXXXXXXXX
```

If Twilio credentials are omitted or left as placeholders, Jeeva Surakshee automatically **simulates SMS delivery** and records every payload in the `alerts` SQLite table with `status = "SIMULATED"`.

---

## Email Setup (SMTP)

Set the following keys inside `.env` for live early-warning emails (e.g., Gmail App Password):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password
SMTP_FROM_EMAIL=your_email@gmail.com
```

If SMTP credentials are unavailable, email dispatch falls back gracefully to database-logged simulation (`status = "SIMULATED"`).

---

## API Documentation

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Backend health, dataset check, and ML readiness status |
| `POST` | `/api/auth/register` | Public | Register citizen (`full_name`, `email`, `phone_number`, `password`, `state`, `district`, `area`) & return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT bearer token |
| `GET` | `/api/auth/me` | Bearer JWT | Return authenticated user profile |
| `GET` | `/api/locations/states` | Public | List standardized states from datasets |
| `GET` | `/api/locations/districts?state=` | Public | List standardized districts filtered by state |
| `GET` | `/api/locations/areas?state=&district=` | Public | List hill road localities with baseline telemetry |
| `GET` | `/api/locations/slides` | Public | Fetch GSI landslide markers & popup metadata |
| `GET` | `/api/dashboard/summary` | Public | Live KPI metrics, monitoring rows, 7-day trend, and model metrics |
| `GET` | `/api/risk/predict` | Optional JWT | Run XGBoost + Random Forest prediction, log DB entry, auto-alert at >=70% |
| `POST` | `/api/routes/safe` | Public | Compute Green Recommended Safest Route vs Red Dashed Risky Route |
| `POST` | `/api/reports/crack` | Optional JWT | Upload JPG/PNG/WEBP crack photo to `uploads/cracks/` with GPS coordinates |
| `GET` | `/api/reports/crack` | Public | Fetch live community road-crack & hazard feed |
| `POST` | `/api/alerts/trigger` | Optional JWT | Trigger SMS & Email alerts (threshold >=70% or `force=true`) |
| `GET` | `/api/alerts/logs` | Public | List early-warning delivery logs for Alert Center |

---

## Project Screenshots Section

After starting the backend and frontend servers locally, capture screenshots for your final-year CSE project report and save them in `docs/screenshots/`:

- `01_hero_and_kpi_dashboard.png` — Dark-green header, hero banner, KPI summary cards, and interactive Leaflet map.
- `02_ai_explainability_and_alerts.png` — XGBoost vs Random Forest breakdown, diverging factor chart, and Recent Alerts.
- `03_safe_route_planner.png` — Green safest bypass corridor vs Red dashed hazardous corridor.
- `04_community_crack_reporting.png` — Photo upload modal and live community danger feed.
- `05_alert_center_logs.png` — Live SMS/Email early warning delivery table (`SENT` / `SIMULATED`).


## Hardware-Free Live Weather Monitoring

The **Live Monitoring** tab can compare weather data from OpenWeather and Tomorrow.io for Chikkamagaluru, Kodagu, Uttara Kannada and Shivamogga. This is weather-based environmental monitoring, not physical slope-displacement monitoring.

1. Copy `.env.example` to `.env` in the project root.
2. Add your keys:
   ```env
   OPENWEATHER_API_KEY=your_openweather_key
   TOMORROW_API_KEY=your_tomorrow_key
   ```
3. Restart the FastAPI backend.
4. Open the **Live Monitoring** tab in the website.

The backend endpoint is `GET /api/monitoring/live?district=Chikkamagaluru`. Responses are cached for 10 minutes to reduce API usage. Missing keys or provider outages are shown separately; the page still works if only one provider is configured. Never put provider keys in frontend `.env` variables or commit `.env` to source control.

OpenWeather uses its current-weather and 5-day/3-hour forecast endpoints. Tomorrow.io uses its forecast timeline endpoint. Free-tier limits and available fields are controlled by each provider and may change. Weather readings are not official landslide warnings and do not replace field sensors or geotechnical assessment.

### ML dependency compatibility note

The project pins `xgboost==2.1.4` with `scikit-learn==1.6.0`. XGBoost 2.1.4 includes the compatibility fix for scikit-learn 1.6 estimator tags, addressing the `__sklearn_tags__` training error observed with XGBoost 2.1.3.
