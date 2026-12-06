"""
AI Recommendation Engine: rule-based (no external LLM call needed - same
philosophy as the existing Copilot's intent matcher) suggestions for
hospital management, generated fresh each time the Executive Dashboard
loads.

Each rule produces 0+ Recommendation rows with a stable `dedupe_key` so
re-running the scan doesn't create duplicates - it upserts by key instead.
Dismissing a recommendation sticks until the underlying situation actually
changes (the dedupe_key encodes the specific batch/license/etc, so a NEW
issue gets a new key and shows up again even if an old one was dismissed).
"""
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (Admission, BloodInventory, LicenseRecord,
                                MedicineInventory, Recommendation,
                                RevenueTransaction)

BED_CAPACITY = {"General Medicine": 20, "Surgery": 12, "ICU": 8, "Orthopedics": 10,
                "Pediatrics": 10, "Cardiology": 8, "Emergency": 12}


def _rule_expiring_medicine(db: Session, hid: int, today: date) -> list[dict]:
    soon = today + timedelta(days=7)
    batches = db.query(MedicineInventory).filter(
        MedicineInventory.hospital_id == hid, MedicineInventory.expiry_date <= soon,
        MedicineInventory.expiry_date >= today, MedicineInventory.quantity > 0,
    ).all()
    out = []
    for b in batches:
        value = round((b.quantity or 0) * (b.unit_price or 0))
        days_left = (b.expiry_date - today).days
        out.append({
            "dedupe_key": f"medicine_expiry_{b.medicine_id}",
            "category": "cost_optimization",
            "urgency": "high" if days_left <= 3 else "medium",
            "text": (f"{b.medicine_name} (batch {b.batch_number}) expires in {days_left} day"
                     f"{'s' if days_left != 1 else ''} with ₹{value:,} of stock at risk — "
                     f"consider a discount promotion or priority dispensing."),
        })
    return out


def _rule_blood_shortage(db: Session, hid: int, today: date) -> list[dict]:
    out = []
    groups = db.query(BloodInventory.blood_group).filter(
        BloodInventory.hospital_id == hid, BloodInventory.status == "Available"
    ).distinct()
    for (bg,) in groups:
        available_ml = db.query(func.sum(BloodInventory.quantity_ml)).filter(
            BloodInventory.hospital_id == hid, BloodInventory.blood_group == bg,
            BloodInventory.status == "Available").scalar() or 0
        if available_ml < 500:  # under ~1 unit's worth
            out.append({
                "dedupe_key": f"blood_shortage_{bg}",
                "category": "risk_alert",
                "urgency": "high",
                "text": f"Blood group {bg} is critically low ({available_ml}ml available) — recommend ordering more units now.",
            })
    return out


def _rule_bed_occupancy(db: Session, hid: int, today: date) -> list[dict]:
    active = db.query(Admission).filter(
        Admission.hospital_id == hid, Admission.discharge_date.is_(None)).all()
    occupied_by_dept = {}
    for a in active:
        occupied_by_dept[a.department] = occupied_by_dept.get(a.department, 0) + 1

    out = []
    for dept, capacity in BED_CAPACITY.items():
        occ = min(occupied_by_dept.get(dept, 0), capacity)
        pct = occ / capacity * 100 if capacity else 0
        if pct >= 95:
            out.append({
                "dedupe_key": f"bed_overcrowd_{dept}",
                "category": "revenue_opportunity",
                "urgency": "high",
                "text": f"{dept} bed occupancy is at {round(pct)}% — consider adding temporary capacity or expediting discharges.",
            })
    return out


def _rule_license_expiry(db: Session, hid: int, today: date) -> list[dict]:
    soon = today + timedelta(days=21)
    licenses = db.query(LicenseRecord).filter(
        LicenseRecord.hospital_id == hid, LicenseRecord.expiry_date <= soon,
        LicenseRecord.expiry_date >= today, LicenseRecord.status != "renewal_pending",
    ).all()
    out = []
    for lic in licenses:
        days_left = (lic.expiry_date - today).days
        out.append({
            "dedupe_key": f"license_expiry_{lic.id}",
            "category": "compliance",
            "urgency": "high" if days_left <= 7 else "medium",
            "text": f"{lic.license_type} license expires in {days_left} days — renewal required to avoid penalty.",
        })
    return out


def _rule_revenue_decline(db: Session, hid: int, today: date) -> list[dict]:
    since_30 = today - timedelta(days=30)
    since_60 = today - timedelta(days=60)
    current = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since_30).scalar() or 0
    prev = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since_60,
        RevenueTransaction.transaction_date < since_30).scalar() or 0
    if prev > 0:
        change_pct = (current - prev) / prev * 100
        if change_pct <= -15:
            return [{
                "dedupe_key": f"revenue_decline_{today.isocalendar()[1]}",  # one per calendar week
                "category": "revenue_opportunity",
                "urgency": "medium",
                "text": f"Revenue is down {abs(round(change_pct))}% vs. the prior 30 days — worth reviewing department-level trends.",
            }]
    return []


RULES = [_rule_expiring_medicine, _rule_blood_shortage, _rule_bed_occupancy,
         _rule_license_expiry, _rule_revenue_decline]


def generate_recommendations(db: Session, hospital_id: int) -> None:
    """Runs all rules and upserts results by dedupe_key. Existing 'dismissed'
    or 'done' rows are left untouched (their status isn't reset), so the
    person's action on a recommendation persists across dashboard reloads."""
    today = date.today()
    fresh: list[dict] = []
    for rule in RULES:
        fresh.extend(rule(db, hospital_id, today))

    existing_by_key = {
        r.dedupe_key: r for r in db.query(Recommendation).filter(Recommendation.hospital_id == hospital_id).all()
    }

    for item in fresh:
        existing = existing_by_key.get(item["dedupe_key"])
        if existing:
            # Refresh the text/urgency in case the underlying numbers moved
            # (e.g. days-left counted down), but don't touch a status the
            # user already set (dismissed/done).
            existing.text = item["text"]
            existing.urgency = item["urgency"]
        else:
            db.add(Recommendation(hospital_id=hospital_id, **item))
    db.commit()


def get_active_recommendations(db: Session, hospital_id: int) -> list[Recommendation]:
    rows = (
        db.query(Recommendation)
        .filter(Recommendation.hospital_id == hospital_id, Recommendation.status == "active")
        .order_by(Recommendation.created_at.desc())
        .all()
    )
    # Sort by urgency priority in Python - alphabetical DB ordering would
    # incorrectly put "medium" before "high" ("h" < "m" < "l" isn't the
    # priority we want).
    priority = {"high": 0, "medium": 1, "low": 2}
    return sorted(rows, key=lambda r: priority.get(r.urgency, 1))
