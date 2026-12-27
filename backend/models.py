"""SQLAlchemy ORM models for Jeeva Surakshee."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from backend.database import Base


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class User(Base):
    """Registered citizen, official, or responder account."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    phone_number = Column(String(32), nullable=False)
    password_hash = Column(String(255), nullable=False)
    state = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False)
    area = Column(String(180), nullable=False)
    role = Column(String(40), default="citizen", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    predictions = relationship("RiskPrediction", back_populates="user")
    reports = relationship("LandslideReport", back_populates="user")
    alerts = relationship("Alert", back_populates="user")


class Location(Base):
    """Monitored state, district, and hill road locality telemetry metadata."""

    __tablename__ = "locations"

    id = Column(Integer, primary_key=True, index=True)
    state = Column(String(100), index=True, nullable=False)
    district = Column(String(100), index=True, nullable=False)
    area = Column(String(200), index=True, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    soil_moisture_avg = Column(Float, default=35.0, nullable=False)
    weekly_rainfall = Column(Float, default=20.0, nullable=False)
    monthly_rainfall = Column(Float, default=80.0, nullable=False)
    historical_slide_count = Column(Integer, default=0, nullable=False)
    historical_slide_density = Column(Float, default=0.0, nullable=False)
    nearest_slide_distance = Column(Float, default=25.0, nullable=False)
    baseline_risk_score = Column(Float, default=25.0, nullable=False)
    risk_level = Column(String(24), default="LOW", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class RiskPrediction(Base):
    """Audit log of AI risk inference runs requested by users or automated checks."""

    __tablename__ = "risk_predictions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    state = Column(String(100), index=True, nullable=False)
    district = Column(String(100), index=True, nullable=False)
    area = Column(String(200), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    xgboost_risk = Column(Float, nullable=False)
    random_forest_risk = Column(Float, nullable=False)
    final_risk = Column(Float, nullable=False)
    risk_level = Column(String(24), nullable=False)
    soil_moisture = Column(Float, nullable=False)
    weekly_rainfall = Column(Float, nullable=False)
    monthly_rainfall = Column(Float, nullable=False)
    historical_slide_count = Column(Integer, default=0, nullable=False)
    explanation_factors = Column(Text, default="[]", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="predictions")


class LandslideReport(Base):
    """Community-submitted road crack, seepage, subsidence, or rockfall report."""

    __tablename__ = "landslide_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reporter_name = Column(String(120), nullable=False)
    reporter_phone = Column(String(32), default="N/A", nullable=False)
    hazard_type = Column(String(80), nullable=False)
    description = Column(Text, nullable=False)
    image_path = Column(String(500), nullable=True)
    state = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False)
    area = Column(String(200), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    status = Column(String(40), default="Pending Verification", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="reports")


class Alert(Base):
    """Early warning SMS/Email dispatch logs."""

    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    recipient_name = Column(String(120), nullable=False)
    recipient_phone = Column(String(32), nullable=False)
    recipient_email = Column(String(180), nullable=False)
    state = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False)
    area = Column(String(200), nullable=False)
    alert_type = Column(String(32), nullable=False)  # SMS, EMAIL, SMS+EMAIL
    risk_percentage = Column(Float, nullable=False)
    soil_moisture = Column(Float, nullable=False)
    rainfall = Column(Float, nullable=False)
    message = Column(Text, nullable=False)
    safety_advice = Column(Text, nullable=False)
    status = Column(String(32), nullable=False)  # SENT, SIMULATED, FAILED
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="alerts")
