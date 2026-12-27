"""Early warning SMS & Email alert engine with simulation fallback and DB logging."""

from __future__ import annotations

import logging
import os
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from sqlalchemy.orm import Session

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from backend.models import Alert, User

logger = logging.getLogger("jeeva_surakshee.alerts")

ALERT_RISK_THRESHOLD = float(os.getenv("ALERT_RISK_THRESHOLD", "70.0"))


def _is_configured(val: Optional[str], placeholder_tokens: tuple[str, ...]) -> bool:
    """Return True if an environment credential appears to be genuinely configured."""
    if not val:
        return False
    lowered = val.strip().lower()
    if not lowered:
        return False
    return not any(token in lowered for token in placeholder_tokens)


def generate_safety_advice(risk_percentage: float, soil_moisture: float, rainfall: float) -> str:
    """Build actionable hill-road traveler safety advice from current telemetry."""
    if risk_percentage >= 75.0:
        return (
            "CRITICAL HAZARD: Avoid non-essential travel on steep ghat and hill stretches. "
            "Follow District Disaster Management Authority (DDMA) diversions immediately and "
            "stay clear of toe-cut slopes and drainage channels."
        )
    if risk_percentage >= 70.0:
        return (
            "HIGH RISK WARNING: Heavy slope saturation detected "
            f"(soil moisture {soil_moisture:.1f}%, weekly rainfall {rainfall:.1f} mm). "
            "Use recommended safe bypass routes, avoid night driving, and watch for road cracks or falling pebbles."
        )
    if risk_percentage >= 50.0:
        return (
            "MODERATE ADVISORY: Drive cautiously along hillside bends, maintain safe stopping distance, "
            "and report fresh seepage or surface cracks via Jeeva Surakshee."
        )
    return (
        "LOW RISK ADVISORY: Slope telemetry is within normal bounds. Continue observing local traffic advisories."
    )


def format_alert_message(
    area: str,
    district: str,
    state: str,
    risk_percentage: float,
    soil_moisture: float,
    rainfall: float,
    safety_advice: str,
) -> str:
    """Compose standardized early-warning alert body required across SMS and Email."""
    return (
        f"[JEEVA SURAKSHEE EARLY WARNING]\n"
        f"Area: {area}\n"
        f"District: {district}, {state}\n"
        f"Risk Score: {risk_percentage:.1f}%\n"
        f"Soil Moisture: {soil_moisture:.1f}%\n"
        f"Rainfall (7-Day): {rainfall:.1f} mm\n"
        f"Safety Advice: {safety_advice}"
    )


def _send_twilio_sms(to_phone: str, body: str) -> tuple[bool, str]:
    """Attempt live SMS delivery via Twilio; simulate gracefully if credentials are unavailable."""
    sid = os.getenv("TWILIO_ACCOUNT_SID")
    token = os.getenv("TWILIO_AUTH_TOKEN")
    from_number = os.getenv("TWILIO_FROM_NUMBER")

    placeholders = ("your_twilio", "xxxxxxxx", "example", "changeme")
    if not (
        _is_configured(sid, placeholders)
        and _is_configured(token, placeholders)
        and _is_configured(from_number, placeholders)
        and to_phone
        and not to_phone.startswith("N/A")
    ):
        logger.info("[SIMULATED SMS] To=%s | Body=%s", to_phone, body.replace("\n", " | "))
        return False, "SIMULATED"

    try:
        from twilio.rest import Client

        client = Client(sid, token)
        client.messages.create(body=body, from_=from_number, to=to_phone)
        logger.info("[LIVE SMS SENT] To=%s", to_phone)
        return True, "SENT"
    except Exception as exc:
        logger.warning("Twilio SMS failed (%s); falling back to FAILED log.", exc)
        return False, "FAILED"


def _send_smtp_email(to_email: str, subject: str, body: str) -> tuple[bool, str]:
    """Attempt live email delivery via SMTP; simulate gracefully if credentials are unavailable."""
    host = os.getenv("SMTP_HOST")
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    from_email = os.getenv("SMTP_FROM_EMAIL") or user

    placeholders = ("your_email", "your_smtp", "app_password", "example.com")
    if not (
        _is_configured(host, placeholders)
        and _is_configured(user, placeholders)
        and _is_configured(password, placeholders)
        and to_email
        and "@" in to_email
    ):
        logger.info("[SIMULATED EMAIL] To=%s | Subject=%s", to_email, subject)
        return False, "SIMULATED"

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = from_email
        msg["To"] = to_email
        msg.set_content(body)

        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            server.login(user, password)
            server.send_message(msg)
        logger.info("[LIVE EMAIL SENT] To=%s", to_email)
        return True, "SENT"
    except Exception as exc:
        logger.warning("SMTP Email failed (%s); falling back to FAILED log.", exc)
        return False, "FAILED"


def trigger_alert_dispatch(
    db: Session,
    *,
    state: str,
    district: str,
    area: str,
    risk_percentage: float,
    soil_moisture: float,
    rainfall: float,
    recipient_name: Optional[str] = None,
    recipient_phone: Optional[str] = None,
    recipient_email: Optional[str] = None,
    current_user: Optional[User] = None,
    force: bool = False,
) -> list[Alert]:
    """
    Trigger SMS + Email early warnings when risk_percentage >= ALERT_RISK_THRESHOLD (70%),
    or when force=True, and persist delivery logs in the alerts table.
    """
    if risk_percentage < ALERT_RISK_THRESHOLD and not force:
        return []

    safety_advice = generate_safety_advice(risk_percentage, soil_moisture, rainfall)
    message_body = format_alert_message(
        area=area,
        district=district,
        state=state,
        risk_percentage=risk_percentage,
        soil_moisture=soil_moisture,
        rainfall=rainfall,
        safety_advice=safety_advice,
    )
    subject = f"Jeeva Surakshee Alert: {risk_percentage:.1f}% Landslide Risk in {area}, {district}"

    targets: list[tuple[Optional[int], str, str, str]] = []

    if recipient_name or recipient_phone or recipient_email:
        targets.append(
            (
                current_user.id if current_user else None,
                recipient_name or (current_user.full_name if current_user else "Regional Control Room"),
                recipient_phone or (current_user.phone_number if current_user else "+919000000112"),
                recipient_email or (current_user.email if current_user else "ddma-alerts@jeevasurakshee.local"),
            )
        )
    else:
        # Notify registered users in the affected district first, plus current user if logged in.
        matched_users = (
            db.query(User)
            .filter(User.district.ilike(district))
            .limit(10)
            .all()
        )
        seen_emails: set[str] = set()
        for u in matched_users:
            if u.email not in seen_emails:
                targets.append((u.id, u.full_name, u.phone_number, u.email))
                seen_emails.add(u.email)

        if current_user and current_user.email not in seen_emails:
            targets.append((current_user.id, current_user.full_name, current_user.phone_number, current_user.email))
            seen_emails.add(current_user.email)

        if not targets:
            targets.append(
                (
                    None,
                    f"{district} DDMA Emergency Desk",
                    "+911070000112",
                    f"ddma.{district.lower().replace(' ', '')}@jeevasurakshee.local",
                )
            )

    created_logs: list[Alert] = []
    cooldown_cutoff = datetime.now(timezone.utc) - timedelta(minutes=20)

    for user_id, name, phone, email in targets:
        if not force:
            recent_existing = (
                db.query(Alert)
                .filter(
                    Alert.area == area,
                    Alert.district == district,
                    Alert.recipient_email == email,
                    Alert.created_at >= cooldown_cutoff,
                )
                .first()
            )
            if recent_existing is not None:
                continue

        _, sms_status = _send_twilio_sms(phone, message_body)
        _, email_status = _send_smtp_email(email, subject, message_body)

        sms_log = Alert(
            user_id=user_id,
            recipient_name=name,
            recipient_phone=phone,
            recipient_email=email,
            state=state,
            district=district,
            area=area,
            alert_type="SMS",
            risk_percentage=round(risk_percentage, 2),
            soil_moisture=round(soil_moisture, 2),
            rainfall=round(rainfall, 2),
            message=message_body,
            safety_advice=safety_advice,
            status=sms_status,
        )
        email_log = Alert(
            user_id=user_id,
            recipient_name=name,
            recipient_phone=phone,
            recipient_email=email,
            state=state,
            district=district,
            area=area,
            alert_type="EMAIL",
            risk_percentage=round(risk_percentage, 2),
            soil_moisture=round(soil_moisture, 2),
            rainfall=round(rainfall, 2),
            message=message_body,
            safety_advice=safety_advice,
            status=email_status,
        )
        db.add(sms_log)
        db.add(email_log)
        created_logs.extend([sms_log, email_log])

    if created_logs:
        db.commit()
        for row in created_logs:
            db.refresh(row)

    return created_logs
