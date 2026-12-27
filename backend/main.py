"""FastAPI application entrypoint and REST API routes for Jeeva Surakshee."""

from __future__ import annotations
from dotenv import load_dotenv
load_dotenv()

import json
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

import requests

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from backend.database import BASE_DIR, SessionLocal, get_db, init_db
from backend.alert_service import ALERT_RISK_THRESHOLD, trigger_alert_dispatch
from backend.auth import (
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    verify_password,
)
from backend.ml_service import ml_service
from backend.models import Alert, LandslideReport, RiskPrediction, User
from backend.schemas import (
    AlertLogOut,
    AlertTriggerRequest,
    AreaTelemetryOut,
    CrackReportOut,
    LoginRequest,
    RegisterRequest,
    RiskPredictResponse,
    SafeRouteRequest,
    SafeRouteResponse,
    TokenResponse,
    UserOut,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s - %(message)s")
logger = logging.getLogger("jeeva_surakshee.api")

UPLOADS_DIR = BASE_DIR / "uploads"
CRACKS_UPLOAD_DIR = UPLOADS_DIR / "cracks"
CRACKS_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_HAZARD_TYPES = {
    "Minor Surface Crack",
    "Road Subsidence",
    "Rockfall",
    "Debris Flow",
    "Water Seepage",
}


def _seed_initial_reports_and_alerts(db: Session) -> None:
    """Seed initial realistic alert/report entries from loaded dataset telemetry if empty."""
    if not ml_service.ready:
        return

    areas = ml_service.get_areas()
    if not areas:
        return

    ranked = sorted(areas, key=lambda a: float(a.get("baseline_risk_score", 0.0)), reverse=True)

    high_risk_candidates = [a for a in ranked if float(a.get("baseline_risk_score", 0.0)) >= ALERT_RISK_THRESHOLD]
    if db.query(Alert).count() == 0 and high_risk_candidates:
        for item in high_risk_candidates[:3]:
            score = float(item.get("baseline_risk_score", ALERT_RISK_THRESHOLD))
            trigger_alert_dispatch(
                db,
                state=item["state"],
                district=item["district"],
                area=item["area"],
                risk_percentage=score,
                soil_moisture=float(item.get("soil_moisture_avg", 0.0)),
                rainfall=float(item.get("weekly_rainfall", 0.0)),
                recipient_name=f"{item['district']} DDMA Control Desk",
                recipient_phone="+911077000108",
                recipient_email=f"alerts.{item['district'].lower().replace(' ', '')}@jeevasurakshee.local",
                force=True,
            )

    if db.query(LandslideReport).count() == 0:
        patrol_types = ["Minor Surface Crack", "Debris Flow", "Water Seepage"]
        for idx, item in enumerate(ranked[:3]):
            mat = item.get("material_involved", "Rock & Debris")
            mov = item.get("movement_type", "Slide")
            db.add(
                LandslideReport(
                    reporter_name="District Road Patrol Unit",
                    reporter_phone="+911077000112",
                    hazard_type=patrol_types[idx % len(patrol_types)],
                    description=(
                        f"Initial baseline patrol log for {item['area']} corridor "
                        f"({mat} strata, historical {mov}; baseline risk {item.get('baseline_risk_score', 0):.1f}%)."
                    ),
                    image_path=None,
                    state=item["state"],
                    district=item["district"],
                    area=item["area"],
                    latitude=float(item["latitude"]),
                    longitude=float(item["longitude"]),
                    status="Verified" if idx == 0 else "Pending Verification",
                )
            )
        db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite schema, ML models/telemetry index, and baseline database seed."""
    init_db()
    ml_service.initialize()
    db = SessionLocal()
    try:
        ml_service.sync_locations_table(db)
        _seed_initial_reports_and_alerts(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Jeeva Surakshee API",
    description="Hill Road Landslide Detection & Early Warning System REST API",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://0.0.0.0:5173,http://localhost:3000",
)
cors_origins = [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


def _require_ml_ready() -> None:
    if not ml_service.index_ready and not ml_service.ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=ml_service.status_error
            or "Location index & datasets are not initialized. Ensure datasets exist in /datasets and run ml/preprocess.py and ml/train_models.py.",
        )


@app.get("/")
def root() -> dict[str, Any]:
    """Root service status endpoint."""
    return {
        "service": "Jeeva Surakshee API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    """Return backend health, database readiness, and ML pipeline status."""
    datasets_ok, missing = ml_service.datasets_available()
    return {
        "status": "ok",
        "ml_ready": ml_service.ready,
        "index_ready": ml_service.index_ready,
        "models_ready": ml_service.models_ready,
        "datasets_available": datasets_ok,
        "missing_datasets": missing,
        "error": ml_service.status_error,
        "total_states": len(ml_service.get_states()),
        "total_slides": len(ml_service.index.get("slides", [])),
    }



# ---------------------------------------------------------------------------
# Hardware-free weather monitoring (OpenWeather + Tomorrow.io)
# API keys stay on the backend and are never sent to the browser.
# Responses are cached for 10 minutes to respect free-tier quotas.
# ---------------------------------------------------------------------------
_WEATHER_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_WEATHER_CACHE_TTL = 600
_WEATHER_LOCATIONS = {
    "Chikkamagaluru": {"lat": 13.3161, "lon": 75.7720},
    "Kodagu": {"lat": 12.3375, "lon": 75.8069},
    "Uttara Kannada": {"lat": 14.8182, "lon": 74.1416},
    "Shivamogga": {"lat": 13.9299, "lon": 75.5681},
}


@app.get("/api/monitoring/geocode")
def search_monitoring_locations(q: str = Query(..., min_length=2, max_length=120)) -> list[dict[str, Any]]:
    """Find Indian cities, districts, villages and landmarks for weather monitoring."""
    try:
        response = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": q, "format": "jsonv2", "addressdetails": 1, "limit": 7, "countrycodes": "in"},
            headers={"User-Agent": "JeevaSurakshee/1.0 (educational landslide monitoring prototype)"},
            timeout=12,
        )
        response.raise_for_status()
        results = response.json()
    except requests.RequestException as exc:
        logger.warning("Location search failed: %s", exc)
        raise HTTPException(status_code=502, detail="Location search is temporarily unavailable. Please try again.")
    output = []
    for item in results:
        address = item.get("address", {})
        output.append({
            "name": item.get("name") or item.get("display_name", q).split(",")[0],
            "display_name": item.get("display_name", q),
            "latitude": float(item["lat"]),
            "longitude": float(item["lon"]),
            "state": address.get("state"),
            "district": address.get("state_district") or address.get("county"),
        })
    return output


def _safe_float(value: Any) -> Optional[float]:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _fetch_openweather(lat: float, lon: float, api_key: str) -> dict[str, Any]:
    current_resp = requests.get(
        "https://api.openweathermap.org/data/2.5/weather",
        params={"lat": lat, "lon": lon, "appid": api_key, "units": "metric"},
        timeout=12,
    )
    current_resp.raise_for_status()
    current = current_resp.json()

    forecast_resp = requests.get(
        "https://api.openweathermap.org/data/2.5/forecast",
        params={"lat": lat, "lon": lon, "appid": api_key, "units": "metric"},
        timeout=12,
    )
    forecast_resp.raise_for_status()
    forecast = forecast_resp.json()
    next_24h_rain = sum(
        float(item.get("rain", {}).get("3h", 0) or 0)
        for item in forecast.get("list", [])[:8]
    )
    return {
        "provider": "OpenWeather",
        "status": "ok",
        "observed_at": current.get("dt"),
        "temperature_c": _safe_float(current.get("main", {}).get("temp")),
        "feels_like_c": _safe_float(current.get("main", {}).get("feels_like")),
        "humidity_pct": _safe_float(current.get("main", {}).get("humidity")),
        "wind_speed_mps": _safe_float(current.get("wind", {}).get("speed")),
        "rain_last_hour_mm": _safe_float(current.get("rain", {}).get("1h")) or 0.0,
        "rain_next_24h_mm": round(next_24h_rain, 2),
        "weather": (current.get("weather") or [{}])[0].get("description", "Unavailable"),
        "source_note": "Current conditions plus next-24-hour rainfall summed from 3-hour forecast intervals.",
    }


def _fetch_tomorrow(lat: float, lon: float, api_key: str) -> dict[str, Any]:
    headers = {"accept": "application/json", "apikey": api_key}
    location = f"{lat},{lon}"
    current_resp = requests.get(
        "https://api.tomorrow.io/v4/weather/realtime",
        params={"location": location, "units": "metric"},
        headers=headers,
        timeout=12,
    )
    current_resp.raise_for_status()
    current = current_resp.json().get("data", {})
    values = current.get("values", {})

    forecast_resp = requests.get(
        "https://api.tomorrow.io/v4/weather/forecast",
        params={
            "location": location,
            "timesteps": "1h",
            "units": "metric",
            "apikey": api_key,
        },
        headers={"accept": "application/json"},
        timeout=12,
    )
    forecast_resp.raise_for_status()
    timelines = forecast_resp.json().get("timelines", {})
    hourly = timelines.get("hourly") or []
    rain_24h = sum(
        float(item.get("values", {}).get("rainAccumulation", 0) or 0)
        for item in hourly[:24]
    )
    return {
        "provider": "Tomorrow.io",
        "status": "ok",
        "observed_at": current.get("time"),
        "temperature_c": _safe_float(values.get("temperature")),
        "humidity_pct": _safe_float(values.get("humidity")),
        "wind_speed_mps": _safe_float(values.get("windSpeed")),
        "precipitation_intensity_mm_hr": _safe_float(values.get("precipitationIntensity")),
        "precipitation_probability_pct": _safe_float(values.get("precipitationProbability")),
        "rain_next_24h_mm": round(rain_24h, 2) if hourly else None,
        "source_note": "Realtime conditions plus hourly forecast; next-24-hour rain is summed from hourly rain accumulation.",
    }


@app.get("/api/monitoring/live")
def live_weather_monitoring(
    district: str = Query("Chikkamagaluru", min_length=2, max_length=80),
    lat: Optional[float] = Query(None, ge=-90, le=90),
    lon: Optional[float] = Query(None, ge=-180, le=180),
    refresh: bool = Query(False),
) -> dict[str, Any]:
    """Return cached live weather from configured providers for a selected location."""
    # Explicit coordinates always take precedence, including locations outside the
    # small built-in defaults dictionary. Geocoding is country-restricted to India.
    location = _WEATHER_LOCATIONS.get(district, _WEATHER_LOCATIONS["Chikkamagaluru"])
    use_lat = lat if lat is not None else location["lat"]
    use_lon = lon if lon is not None else location["lon"]
    cache_key = f"{district}:{use_lat:.4f}:{use_lon:.4f}"
    now = time.time()
    cached = _WEATHER_CACHE.get(cache_key)
    if cached and not refresh and now - cached[0] < _WEATHER_CACHE_TTL:
        result = dict(cached[1])
        result["cached"] = True
        return result

    providers: dict[str, Any] = {}
    ow_key = os.getenv("OPENWEATHER_API_KEY", "").strip()
    tomorrow_key = os.getenv("TOMORROW_API_KEY", "").strip()

    for name, key, fetcher in (
        ("openweather", ow_key, _fetch_openweather),
        ("tomorrow", tomorrow_key, _fetch_tomorrow),
    ):
        if not key:
            providers[name] = {"status": "not_configured", "message": "API key not configured"}
            continue
        try:
            providers[name] = fetcher(use_lat, use_lon, key)
        except requests.HTTPError as exc:
            code = exc.response.status_code if exc.response is not None else "unknown"
            providers[name] = {"status": "error", "message": f"Provider returned HTTP {code}"}
        except requests.RequestException:
            providers[name] = {"status": "error", "message": "Provider unavailable or request timed out"}
        except (ValueError, TypeError, KeyError):
            providers[name] = {"status": "error", "message": "Provider returned an unexpected response"}

    result = {
        "location": district,
        "latitude": use_lat,
        "longitude": use_lon,
        "fetched_at": int(now),
        "refresh_interval_seconds": _WEATHER_CACHE_TTL,
        "providers": providers,
        "monitoring_note": "Weather observations and forecasts are environmental indicators, not direct measurements of slope movement or an official landslide warning.",
    }
    _WEATHER_CACHE[cache_key] = (now, result)
    return result


@app.post("/api/ml/train")
def retrain_models(current_user: User = Depends(get_current_user)) -> dict[str, Any]:
    """Protected endpoint to trigger model training & reload pipelines on demand."""
    from ml.train_models import train_and_save_models

    metrics = train_and_save_models()
    ml_service.initialize()
    return {"status": "trained", "triggered_by": current_user.email, "metrics": metrics}


# ---------------------------------------------------------------------------
# Authentication Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Register a new citizen/traveler/responder account and return a JWT token."""
    existing = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        phone_number=payload.phone_number.strip(),
        password_hash=hash_password(payload.password),
        state=payload.state.strip(),
        district=payload.district.strip(),
        area=payload.area.strip(),
        role="citizen",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, email=user.email)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@app.post("/api/auth/login", response_model=TokenResponse)
def login_user(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Authenticate an existing user via email + password and issue a JWT token."""
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user_id=user.id, email=user.email)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@app.get("/api/auth/me", response_model=UserOut)
def get_authenticated_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return the currently authenticated user's profile."""
    return UserOut.model_validate(current_user)


# ---------------------------------------------------------------------------
# Location Hierarchy & Geospatial Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/locations/states", response_model=list[str])
def list_states() -> list[str]:
    """List standardized hill-road states present in the datasets."""
    _require_ml_ready()
    return ml_service.get_states()


@app.get("/api/locations/districts", response_model=list[str])
def list_districts(state: Optional[str] = Query(default=None)) -> list[str]:
    """List standardized districts optionally filtered by state."""
    _require_ml_ready()
    return ml_service.get_districts(state=state)


@app.get("/api/locations/areas", response_model=list[AreaTelemetryOut])
def list_areas(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
) -> list[dict[str, Any]]:
    """List monitored road areas / localities with baseline telemetry."""
    _require_ml_ready()
    return ml_service.get_areas(state=state, district=district)


@app.get("/api/locations/slides")
def list_gsi_slides(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    limit: int = Query(default=300, ge=1, le=2000),
) -> list[dict[str, Any]]:
    """Return GSI historical landslide coordinates and popup attributes for Leaflet."""
    _require_ml_ready()
    return ml_service.get_slides(state=state, district=district, limit=limit)


# ---------------------------------------------------------------------------
# Dashboard Overview & AI Risk Prediction Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/dashboard/summary")
def dashboard_summary(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    area: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return aggregated live KPIs, monitoring rows, 7-day trend, and active prediction."""
    _require_ml_ready()
    return ml_service.get_dashboard_summary(state=state, district=district, area=area, db=db)


@app.get("/api/risk/predict", response_model=RiskPredictResponse)
def predict_landslide_risk(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    area: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None, ge=-90.0, le=90.0),
    lon: Optional[float] = Query(default=None, ge=-180.0, le=180.0),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    soil_moisture: Optional[float] = Query(default=None, ge=0.0, le=100.0),
    weekly_rainfall: Optional[float] = Query(default=None, ge=0.0, le=2500.0),
    monthly_rainfall: Optional[float] = Query(default=None, ge=0.0, le=5000.0),
    trigger_alerts: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
) -> RiskPredictResponse:
    """Predict real-time landslide risk using XGBoost + Random Forest ensemble and log results."""
    _require_ml_ready()
    result = ml_service.predict_risk(
        state=state,
        district=district,
        area=area,
        lat=lat,
        lon=lon,
        month=month,
        soil_moisture=soil_moisture,
        weekly_rainfall=weekly_rainfall,
        monthly_rainfall=monthly_rainfall,
    )

    prediction_row = RiskPrediction(
        user_id=current_user.id if current_user else None,
        state=result["state"],
        district=result["district"],
        area=result["area"],
        latitude=result["latitude"],
        longitude=result["longitude"],
        xgboost_risk=result["xgboost_risk"],
        random_forest_risk=result["random_forest_risk"],
        final_risk=result["final_risk"],
        risk_level=result["risk_level"],
        soil_moisture=result["soil_moisture_pct"],
        weekly_rainfall=result["weekly_rainfall_mm"],
        monthly_rainfall=result["monthly_rainfall_mm"],
        historical_slide_count=result["historical_slide_count"],
        explanation_factors=json.dumps(result["explanation_factors"]),
    )
    db.add(prediction_row)
    db.commit()

    auto_triggered = False
    if trigger_alerts and result["final_risk"] >= ALERT_RISK_THRESHOLD:
        dispatched = trigger_alert_dispatch(
            db,
            state=result["state"],
            district=result["district"],
            area=result["area"],
            risk_percentage=result["final_risk"],
            soil_moisture=result["soil_moisture_pct"],
            rainfall=result["weekly_rainfall_mm"],
            current_user=current_user,
            force=False,
        )
        auto_triggered = len(dispatched) > 0

    result["auto_alert_triggered"] = auto_triggered
    return RiskPredictResponse(**result)


# ---------------------------------------------------------------------------
# Safe Route Planner
# ---------------------------------------------------------------------------
@app.post("/api/routes/safe", response_model=SafeRouteResponse)
def compute_safe_route(
    payload: SafeRouteRequest,
    db: Session = Depends(get_db),
) -> SafeRouteResponse:
    """Compute recommended safest hill route (Green) vs risky corridor (Red Dashed)."""
    _require_ml_ready()
    route_data = ml_service.plan_safe_route(
        origin=payload.origin,
        destination=payload.destination,
        origin_lat=payload.origin_lat,
        origin_lon=payload.origin_lon,
        destination_lat=payload.destination_lat,
        destination_lon=payload.destination_lon,
        db=db,
    )
    return SafeRouteResponse(**route_data)


# ---------------------------------------------------------------------------
# Community Crack & Hazard Reporting
# ---------------------------------------------------------------------------
@app.post("/api/reports/crack", response_model=CrackReportOut, status_code=status.HTTP_201_CREATED)
async def submit_crack_report(
    hazard_type: str = Form(...),
    description: str = Form(...),
    state: str = Form(...),
    district: str = Form(...),
    area: str = Form(...),
    latitude: float = Form(..., ge=-90.0, le=90.0),
    longitude: float = Form(..., ge=-180.0, le=180.0),
    reporter_name: Optional[str] = Form(default=None),
    reporter_phone: Optional[str] = Form(default=None),
    photo: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
) -> CrackReportOut:
    """Accept community hazard photo (JPG/PNG/WEBP), GPS coordinates, and store report."""
    clean_hazard = hazard_type.strip()
    if clean_hazard not in ALLOWED_HAZARD_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid hazard_type. Must be one of: {', '.join(sorted(ALLOWED_HAZARD_TYPES))}",
        )

    saved_image_url: Optional[str] = None
    if photo is not None and photo.filename:
        ext = Path(photo.filename).suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only JPG, PNG, and WEBP image uploads are accepted.",
            )
        content = await photo.read()
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Image exceeds 10 MB upload size limit.",
            )
        unique_name = f"crack_{uuid.uuid4().hex[:12]}{ext}"
        target_path = CRACKS_UPLOAD_DIR / unique_name
        target_path.write_bytes(content)
        saved_image_url = f"/uploads/cracks/{unique_name}"

    final_reporter = (
        reporter_name.strip()
        if reporter_name and reporter_name.strip()
        else (current_user.full_name if current_user else "Anonymous Road User")
    )
    final_phone = (
        reporter_phone.strip()
        if reporter_phone and reporter_phone.strip()
        else (current_user.phone_number if current_user else "N/A")
    )

    report = LandslideReport(
        user_id=current_user.id if current_user else None,
        reporter_name=final_reporter,
        reporter_phone=final_phone,
        hazard_type=clean_hazard,
        description=description.strip(),
        image_path=saved_image_url,
        state=state.strip(),
        district=district.strip(),
        area=area.strip(),
        latitude=float(latitude),
        longitude=float(longitude),
        status="Pending Verification",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return CrackReportOut.model_validate(report)


@app.get("/api/reports/crack", response_model=list[CrackReportOut])
def list_crack_reports(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[CrackReportOut]:
    """Return live feed of community-reported cracks, rockfalls, and seepage events."""
    query = db.query(LandslideReport)
    if state:
        query = query.filter(LandslideReport.state.ilike(state.strip()))
    if district:
        query = query.filter(LandslideReport.district.ilike(district.strip()))
    rows = query.order_by(LandslideReport.created_at.desc()).limit(limit).all()
    return [CrackReportOut.model_validate(r) for r in rows]


@app.post("/api/reports/crack/{report_id}/verify", response_model=CrackReportOut)
def verify_crack_report(
    report_id: int,
    new_status: str = Query(default="Verified"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CrackReportOut:
    """Protected route allowing authenticated users/officials to verify a community report."""
    report = db.query(LandslideReport).filter(LandslideReport.id == report_id).first()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    if new_status not in {"Pending Verification", "Verified", "Resolved"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid status.")
    report.status = new_status
    db.commit()
    db.refresh(report)
    return CrackReportOut.model_validate(report)


# ---------------------------------------------------------------------------
# Alert Engine & Logs
# ---------------------------------------------------------------------------
@app.post("/api/alerts/trigger", response_model=list[AlertLogOut])
def trigger_manual_or_threshold_alert(
    payload: AlertTriggerRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
) -> list[AlertLogOut]:
    """Dispatch SMS & Email alerts when Risk >= 70% (or forced) and record delivery logs."""
    if payload.risk_percentage < ALERT_RISK_THRESHOLD and not payload.force:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Risk percentage ({payload.risk_percentage:.1f}%) is below the automatic "
                f"threshold of {ALERT_RISK_THRESHOLD:.0f}%. Set force=true to dispatch a manual drill/advisory."
            ),
        )

    logs = trigger_alert_dispatch(
        db,
        state=payload.state.strip(),
        district=payload.district.strip(),
        area=payload.area.strip(),
        risk_percentage=payload.risk_percentage,
        soil_moisture=payload.soil_moisture,
        rainfall=payload.rainfall,
        recipient_name=payload.recipient_name,
        recipient_phone=payload.recipient_phone,
        recipient_email=payload.recipient_email,
        current_user=current_user,
        force=True,
    )
    return [AlertLogOut.model_validate(item) for item in logs]


@app.get("/api/alerts/logs", response_model=list[AlertLogOut])
def get_alert_logs(
    district: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[AlertLogOut]:
    """Fetch chronological early warning delivery logs for the Alert Center."""
    query = db.query(Alert)
    if district:
        query = query.filter(Alert.district.ilike(district.strip()))
    logs = query.order_by(Alert.created_at.desc()).limit(limit).all()
    return [AlertLogOut.model_validate(item) for item in logs]
