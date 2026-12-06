"""
Seeds the 3 default subscription plans (Starter / Professional / Enterprise)
if they don't already exist. Called once on app startup, same pattern as
seed_data.py for demo hospital data.

`features` is a comma-separated list of module keys. "*" means "all modules,
current and future" (used for Enterprise). The keys here must match the keys
used in app/services/permissions.py's FEATURE_KEYS.
"""
from sqlalchemy.orm import Session

from app.models.models import Plan

DEFAULT_PLANS = [
    {
        "key": "starter",
        "name": "Starter",
        "price_inr_per_month": 500,
        "features": "patients,beds,revenue",
    },
    {
        "key": "professional",
        "name": "Professional",
        "price_inr_per_month": 2500,
        "features": "patients,beds,revenue,blood,medicine,compliance,copilot,upload,alerts,executive",
    },
    {
        "key": "enterprise",
        "name": "Enterprise",
        "price_inr_per_month": 8000,
        "features": "*",
    },
]


def seed_plans(db: Session) -> None:
    for p in DEFAULT_PLANS:
        existing = db.query(Plan).filter(Plan.key == p["key"]).first()
        if existing:
            # keep price/features in sync if this file is edited later
            existing.name = p["name"]
            existing.price_inr_per_month = p["price_inr_per_month"]
            existing.features = p["features"]
        else:
            db.add(Plan(**p))
    db.commit()
