"""Pydantic request and response schemas for Jeeva Surakshee APIs."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone_number: str = Field(..., min_length=7, max_length=32)
    password: str = Field(..., min_length=6, max_length=128)
    state: str = Field(..., min_length=2, max_length=100)
    district: str = Field(..., min_length=2, max_length=100)
    area: str = Field(..., min_length=2, max_length=180)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone_number: str
    state: str
    district: str
    area: str
    role: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class AreaTelemetryOut(BaseModel):
    area: str
    state: str
    district: str
    latitude: float
    longitude: float
    soil_moisture_avg: float
    weekly_rainfall: float
    monthly_rainfall: float
    historical_slide_count: int
    historical_slide_density: float
    nearest_slide_distance: float
    baseline_risk_score: float
    risk_level: str


class ExplanationFactor(BaseModel):
    factor: str
    value: str
    impact: float
    direction: str  # increasing | reducing
    description: str


class RiskPredictResponse(BaseModel):
    state: str
    district: str
    area: str
    latitude: float
    longitude: float
    xgboost_risk: float
    random_forest_risk: float
    final_risk: float
    risk_level: str
    risk_color: str
    soil_moisture_pct: float
    rainfall_pct: float
    weekly_rainfall_mm: float
    monthly_rainfall_mm: float
    historical_slide_count: int
    nearest_slide_distance_km: float
    historical_slide_density: float
    is_monsoon: bool
    safety_advice: str
    auto_alert_triggered: bool = False
    explanation_factors: list[ExplanationFactor]
    model_metrics_summary: dict[str, Any] = Field(default_factory=dict)
    timestamp: str


class SafeRouteRequest(BaseModel):
    origin: str = Field(..., min_length=2, max_length=200)
    destination: str = Field(..., min_length=2, max_length=200)
    origin_lat: Optional[float] = None
    origin_lon: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lon: Optional[float] = None


class RouteGeometryOut(BaseModel):
    name: str
    route_type: str  # safe | risky
    coordinates: list[list[float]]
    distance_km: float
    estimated_time_min: int
    safety_score: float
    max_risk_pct: float
    nearby_landslides: int
    community_hazards: int
    color: str
    dashed: bool


class NearbyHazardOut(BaseModel):
    slide_name: str
    road_location: str
    district: str
    state: str
    latitude: float
    longitude: float
    material: str
    movement_type: str
    history: str
    distance_to_route_km: float


class SafeRouteResponse(BaseModel):
    origin: str
    destination: str
    route_safety_score: float
    nearby_landslides_count: int
    safe_route: RouteGeometryOut
    risky_route: RouteGeometryOut
    nearby_landslides: list[NearbyHazardOut]
    risk_warnings: list[str]
    travel_advice: str


class CrackReportOut(BaseModel):
    id: int
    reporter_name: str
    reporter_phone: str
    hazard_type: str
    description: str
    image_path: Optional[str] = None
    state: str
    district: str
    area: str
    latitude: float
    longitude: float
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AlertTriggerRequest(BaseModel):
    state: str = Field(..., min_length=2, max_length=100)
    district: str = Field(..., min_length=2, max_length=100)
    area: str = Field(..., min_length=2, max_length=200)
    risk_percentage: float = Field(..., ge=0.0, le=100.0)
    soil_moisture: float = Field(..., ge=0.0, le=100.0)
    rainfall: float = Field(..., ge=0.0)
    recipient_name: Optional[str] = None
    recipient_phone: Optional[str] = None
    recipient_email: Optional[str] = None
    force: bool = False


class AlertLogOut(BaseModel):
    id: int
    recipient_name: str
    recipient_phone: str
    recipient_email: str
    state: str
    district: str
    area: str
    alert_type: str
    risk_percentage: float
    soil_moisture: float
    rainfall: float
    message: str
    safety_advice: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
