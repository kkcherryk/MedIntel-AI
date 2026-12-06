"""Runs the threshold checks that decide when an alert fires, and sends
them via WhatsApp/email if the hospital has configured contact details."""
from datetime import date, datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.anomaly_detection import detect_anomalies
from app.ai.blood_forecast import forecast_blood_demand
from app.core.config import settings
from app.models.models import (Alert, BloodInventory, Hospital, LicenseRecord,
                                MedicineInventory)
from app.services.alerts import raise_alert

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]


def _get_contact(db: Session, hospital_id: int) -> Hospital | None:
    return db.query(Hospital).filter(Hospital.id == hospital_id).first()


DEDUPE_WINDOW = timedelta(hours=24)


def _expiry_phrase(days_left: int) -> str:
    if days_left < 0:
        return f"EXPIRED {-days_left} day{'s' if days_left != -1 else ''} ago"
    if days_left == 0:
        return "expires TODAY"
    if days_left == 1:
        return "expires tomorrow"
    return f"expires in {days_left} days"


def _already_alerted(db: Session, hospital_id: int, alert_type: str, msg: str) -> bool:
    """Same alert (type + exact text) already raised in the last 24h? Then
    don't store it again or re-send the WhatsApp/email. Messages contain the
    day count, so a still-unresolved problem re-alerts once per day."""
    since = datetime.utcnow() - DEDUPE_WINDOW
    return db.query(Alert.id).filter(
        Alert.hospital_id == hospital_id, Alert.alert_type == alert_type,
        Alert.message == msg, Alert.created_at >= since).first() is not None


def _dispatch(db: Session, hospital_id: int, alert_type: str, severity: str, msg: str) -> list:
    """Sends the same alert on every configured channel (WhatsApp + email if both
    are set), falling back to log-only if neither is configured. Skips alerts
    already raised in the last 24 hours so repeated scans don't pile up duplicates."""
    if _already_alerted(db, hospital_id, alert_type, msg):
        return []
    hospital = _get_contact(db, hospital_id)
    fired = []
    sent_anywhere = False

    if hospital and hospital.alert_phone:
        fired.append(raise_alert(db, hospital_id, alert_type, severity, msg, channel="whatsapp", to=hospital.alert_phone))
        sent_anywhere = True
    if hospital and hospital.alert_email:
        fired.append(raise_alert(db, hospital_id, alert_type, severity, msg, channel="email", to=hospital.alert_email))
        sent_anywhere = True
    if not sent_anywhere:
        fired.append(raise_alert(db, hospital_id, alert_type, severity, msg, channel="log"))

    return fired


def check_blood_low_stock(db: Session, hospital_id: int) -> list:
    fired = []
    for bg in BLOOD_GROUPS:
        available_ml = (
            db.query(func.sum(BloodInventory.quantity_ml))
            .filter(BloodInventory.hospital_id == hospital_id, BloodInventory.blood_group == bg,
                    BloodInventory.status == "Available")
            .scalar()
        ) or 0
        available_units = available_ml / 450

        fc = forecast_blood_demand(db, hospital_id, bg, horizon_days=settings.BLOOD_LOW_STOCK_DAYS)
        if fc.get("error"):
            continue
        predicted_units = fc["total_predicted_units"]

        if predicted_units > available_units:
            msg = (f"{bg} blood stock ({available_units:.1f} units) is projected to fall short of "
                   f"{settings.BLOOD_LOW_STOCK_DAYS}-day demand ({predicted_units:.1f} units). "
                   f"Recommend ordering {max(0, predicted_units - available_units):.0f} more units.")
            fired.extend(_dispatch(db, hospital_id, "blood_low_stock", "critical", msg))
    return fired


def check_medicine_expiry(db: Session, hospital_id: int) -> list:
    fired = []
    cutoff = date.today() + timedelta(days=settings.MEDICINE_EXPIRY_ALERT_DAYS)
    rows = (
        db.query(MedicineInventory)
        .filter(MedicineInventory.hospital_id == hospital_id,
                MedicineInventory.expiry_date <= cutoff, MedicineInventory.quantity > 0)
        .all()
    )
    for r in rows:
        days_left = (r.expiry_date - date.today()).days
        severity = "critical" if days_left <= 7 else "warning"
        msg = (f"{r.medicine_name} (batch {r.batch_number}, qty {r.quantity}) {_expiry_phrase(days_left)} "
               f"({r.expiry_date.isoformat()}).")
        fired.extend(_dispatch(db, hospital_id, "medicine_expiry", severity, msg))
    return fired


def check_medicine_low_stock(db: Session, hospital_id: int) -> list:
    fired = []
    rows = db.query(MedicineInventory).filter(
        MedicineInventory.hospital_id == hospital_id,
        MedicineInventory.quantity <= MedicineInventory.reorder_level).all()
    for r in rows:
        msg = f"{r.medicine_name} stock ({r.quantity}) is at/below reorder level ({r.reorder_level})."
        fired.extend(_dispatch(db, hospital_id, "medicine_low_stock", "warning", msg))
    return fired


def check_consumption_anomalies(db: Session, hospital_id: int) -> list:
    fired = []
    for bg in BLOOD_GROUPS[:4]:
        anomalies = detect_anomalies(db, hospital_id, "blood", bg)
        for a in anomalies[-1:]:
            msg = f"Unusual {bg} blood consumption on {a['date']}: {a['quantity_used']} units used (outside normal pattern)."
            fired.extend(_dispatch(db, hospital_id, "anomaly", "warning", msg))
    return fired


def check_license_expiry(db: Session, hospital_id: int) -> list:
    fired = []
    cutoff = date.today() + timedelta(days=90)
    rows = db.query(LicenseRecord).filter(
        LicenseRecord.hospital_id == hospital_id, LicenseRecord.expiry_date <= cutoff).all()
    for r in rows:
        days_left = (r.expiry_date - date.today()).days
        severity = "critical" if days_left <= 30 else "warning"
        msg = f"{r.license_type} (#{r.license_number}) {_expiry_phrase(days_left)} ({r.expiry_date.isoformat()})."
        fired.extend(_dispatch(db, hospital_id, "license_expiry", severity, msg))
    return fired


def run_all_checks(db: Session, hospital_id: int) -> dict:
    return {
        "blood_low_stock": len(check_blood_low_stock(db, hospital_id)),
        "medicine_expiry": len(check_medicine_expiry(db, hospital_id)),
        "medicine_low_stock": len(check_medicine_low_stock(db, hospital_id)),
        "anomalies": len(check_consumption_anomalies(db, hospital_id)),
        "license_expiry": len(check_license_expiry(db, hospital_id)),
    }