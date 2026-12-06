"""
Keeps the built-in demo hospital's synthetic data current.

seed_data.seed() generates 18 months of history ending on the day it runs.
Once that day is a few weeks in the past, every "last 30 days" view (revenue,
footfall, disease trends, health score, recommendations) goes empty, and
forecasts start predicting dates that have already passed.

refresh_demo_dates() fixes that without re-seeding: it finds how many days
old the newest demo record is and shifts every date in the demo hospital's
data forward by that gap. Relative patterns (weekday/seasonality, expiry
windows, active admissions) are preserved, and users/settings/compliance
progress are untouched.

It ONLY ever touches the hospital named DEMO_HOSPITAL_NAME - real hospitals'
imported data is never modified.
"""
import logging
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (Admission, BloodInventory, DailyConsumption,
                                Hospital, LicenseRecord, MedicineInventory,
                                Patient, RevenueTransaction)

DEMO_HOSPITAL_NAME = "Demo Hospital"

logger = logging.getLogger("medintel.demo_refresh")

# (model, [date/datetime columns to shift])
_SHIFT_TARGETS = [
    (DailyConsumption, ["date"]),
    (RevenueTransaction, ["transaction_date"]),
    (Admission, ["admission_date", "discharge_date"]),
    (Patient, ["registration_date"]),
    (BloodInventory, ["collection_date", "expiry_date"]),
    (MedicineInventory, ["expiry_date"]),
    (LicenseRecord, ["issue_date", "expiry_date"]),
]


def refresh_demo_dates(db: Session) -> int:
    """Returns the number of days the demo data was shifted (0 if already current)."""
    hospital = db.query(Hospital).filter(Hospital.name == DEMO_HOSPITAL_NAME).first()
    if not hospital:
        return 0

    latest = db.query(func.max(DailyConsumption.date)).filter(
        DailyConsumption.hospital_id == hospital.id).scalar()
    if latest is None:
        return 0
    if isinstance(latest, str):  # SQLite can hand back a plain string
        latest = date.fromisoformat(latest[:10])

    # Seed data ends "yesterday"; only shift once it's more than a day stale.
    gap_days = (date.today() - timedelta(days=1) - latest).days
    if gap_days <= 0:
        return 0

    delta = timedelta(days=gap_days)
    for model, columns in _SHIFT_TARGETS:
        for row in db.query(model).filter(model.hospital_id == hospital.id).all():
            for col in columns:
                value = getattr(row, col)
                if value is not None:
                    setattr(row, col, value + delta)
    db.commit()
    logger.info(f"Shifted demo hospital data forward by {gap_days} days")
    return gap_days


_last_checked: date | None = None


def maybe_refresh_demo_dates(db: Session) -> None:
    """Cheap once-per-day guard so a long-running server also stays current
    (startup alone isn't enough if the process runs for days)."""
    global _last_checked
    today = date.today()
    if _last_checked == today:
        return
    _last_checked = today
    try:
        refresh_demo_dates(db)
    except Exception as e:  # noqa: BLE001 - never block a request on this
        db.rollback()
        logger.error(f"Demo date refresh failed: {e}")
