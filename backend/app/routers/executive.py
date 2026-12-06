from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import (Admission, Alert, LicenseRecord, Patient,
                                RevenueTransaction, User)
from app.services.health_score import (calculate_health_score, get_history,
                                        save_snapshot)
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/executive", tags=["executive-dashboard"],
                    dependencies=[Depends(require_feature("executive"))])


@router.get("/dashboard")
def executive_dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """One aggregated payload for the Executive command-center page, instead
    of the frontend making 5+ separate calls to build the same view."""
    hid = user.hospital_id
    today = date.today()

    # --- Health score (also writes/updates today's history snapshot) ---
    score_result = calculate_health_score(db, hid)
    save_snapshot(db, hid, score_result)
    history = get_history(db, hid, days=30)

    # --- Top KPI cards ---
    patients_today = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, func.date(Admission.admission_date) == today).scalar() or 0
    total_patients = db.query(func.count(Patient.patient_id)).filter(Patient.hospital_id == hid).scalar() or 0

    month_start = today.replace(day=1)
    revenue_mtd = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= month_start).scalar() or 0

    active_admissions = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.discharge_date.is_(None)).scalar() or 0

    critical_alerts_count = db.query(func.count(Alert.id)).filter(
        Alert.hospital_id == hid, Alert.severity == "critical").scalar() or 0

    # --- 30-day revenue trend for the chart ---
    # transaction_date is a DateTime column, so group by func.date(...) to
    # bucket by calendar day - grouping on the raw column would fragment
    # rows by exact timestamp instead of by day.
    since_30 = today - timedelta(days=30)
    daily_revenue = (
        db.query(func.date(RevenueTransaction.transaction_date).label("day"),
                  func.sum(RevenueTransaction.amount).label("amt"))
        .filter(RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since_30)
        .group_by("day")
        .order_by("day")
        .all()
    )
    # SQLite's func.date() returns a plain string ("2026-07-15"), not a date
    # object, so just pass it through rather than calling .isoformat() on it.
    revenue_trend = [{"date": str(d), "amount": float(amt)} for d, amt in daily_revenue]

    # --- Recent alerts feed (most recent 10) ---
    recent_alerts = (
        db.query(Alert).filter(Alert.hospital_id == hid).order_by(Alert.created_at.desc()).limit(10).all()
    )
    alerts_feed = [
        {"id": a.id, "type": a.alert_type, "severity": a.severity, "message": a.message,
         "created_at": a.created_at.isoformat()}
        for a in recent_alerts
    ]

    # --- Upcoming license expirations (next 30 days) ---
    soon = today + timedelta(days=30)
    expiring_licenses = (
        db.query(LicenseRecord)
        .filter(LicenseRecord.hospital_id == hid, LicenseRecord.expiry_date <= soon,
                LicenseRecord.expiry_date >= today)
        .order_by(LicenseRecord.expiry_date)
        .all()
    )
    upcoming_expirations = [
        {"type": lic.license_type, "expiry_date": lic.expiry_date.isoformat(),
         "days_left": (lic.expiry_date - today).days}
        for lic in expiring_licenses
    ]

    return {
        "health_score": {**score_result, "history": history},
        "kpis": {
            "patients_today": patients_today,
            "total_patients": total_patients,
            "revenue_mtd": revenue_mtd,
            "active_admissions": active_admissions,
            "critical_alerts_count": critical_alerts_count,
        },
        "revenue_trend": revenue_trend,
        "alerts_feed": alerts_feed,
        "upcoming_expirations": upcoming_expirations,
    }
