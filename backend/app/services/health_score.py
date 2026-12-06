"""
AI Hospital Health Score: a single 0-100 number summarizing overall
operational health, computed as a weighted composite of 5 sub-scores.

Weights (must sum to 1.0):
    Financial Health        0.25  - revenue trend vs previous period
    Operational Efficiency  0.25  - bed occupancy in a healthy band (70-90%)
    Inventory Management    0.20  - blood/medicine stockout & near-expiry risk
    Compliance Readiness    0.15  - NABH/NABL/etc checklist readiness %
    Patient Care Quality    0.15  - readmission rate (lower is better)

Each sub-score is 0-100. All are computed directly from the same tables the
existing dashboards already query, so this stays consistent with what the
user sees on those pages - no separate/duplicated business logic.
"""
import json
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (Admission, BloodInventory,
                                ComplianceChecklistItem, HealthScoreSnapshot,
                                MedicineInventory, RevenueTransaction)

WEIGHTS = {
    "financial": 0.25,
    "operational": 0.25,
    "inventory": 0.20,
    "compliance": 0.15,
    "patient_care": 0.15,
}

BED_CAPACITY_TOTAL = 80  # sum of BED_CAPACITY in routers/beds.py - kept in sync manually


def _clamp(x: float, lo: float = 0, hi: float = 100) -> float:
    return max(lo, min(hi, x))


def _financial_score(db: Session, hid: int) -> float:
    since_30 = date.today() - timedelta(days=30)
    since_60 = date.today() - timedelta(days=60)
    current = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since_30).scalar() or 0
    prev = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since_60,
        RevenueTransaction.transaction_date < since_30).scalar() or 0
    if prev == 0:
        return 70  # neutral-ish default when there's no prior period to compare against
    trend_pct = (current - prev) / prev * 100
    # 0% growth -> 70 (steady is fine), +20% growth -> 100, -20% decline -> 40
    return _clamp(70 + trend_pct * 1.5)


def _operational_score(db: Session, hid: int) -> float:
    active = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.discharge_date.is_(None)).scalar() or 0
    occupancy_pct = (active / BED_CAPACITY_TOTAL * 100) if BED_CAPACITY_TOTAL else 0
    # Healthy band is 70-90% occupancy. Too empty = revenue loss, too full = strain.
    if 70 <= occupancy_pct <= 90:
        return 100
    if occupancy_pct < 70:
        return _clamp(100 - (70 - occupancy_pct) * 1.5)
    return _clamp(100 - (occupancy_pct - 90) * 3)  # overcrowding penalized harder


def _inventory_score(db: Session, hid: int) -> float:
    soon = date.today() + timedelta(days=7)
    low_blood_groups = db.query(BloodInventory.blood_group).filter(
        BloodInventory.hospital_id == hid, BloodInventory.status == "Available"
    ).group_by(BloodInventory.blood_group).having(func.sum(BloodInventory.quantity_ml) < 500).count()
    expiring_blood = db.query(func.count(BloodInventory.blood_id)).filter(
        BloodInventory.hospital_id == hid, BloodInventory.status == "Available",
        BloodInventory.expiry_date <= soon).scalar() or 0
    expiring_medicine = db.query(func.count(MedicineInventory.medicine_id)).filter(
        MedicineInventory.hospital_id == hid, MedicineInventory.expiry_date <= soon,
        MedicineInventory.quantity > 0).scalar() or 0

    penalty = low_blood_groups * 8 + expiring_blood * 3 + expiring_medicine * 2
    return _clamp(100 - penalty)


def _compliance_score(db: Session, hid: int) -> float:
    rows = db.query(ComplianceChecklistItem).filter(ComplianceChecklistItem.hospital_id == hid).all()
    if not rows:
        return 50  # no checklist data at all - neutral, not a false "perfect"
    compliant = sum(1 for r in rows if r.status == "compliant")
    return _clamp(compliant / len(rows) * 100)


def _patient_care_score(db: Session, hid: int) -> float:
    since_30 = date.today() - timedelta(days=30)
    total = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30).scalar() or 0
    readmits = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30,
        Admission.readmission == True).scalar() or 0  # noqa: E712
    if total == 0:
        return 70
    readmission_rate = readmits / total * 100
    # 5% readmission -> ~90, 15% -> ~60, 25%+ -> low
    return _clamp(100 - readmission_rate * 3)


def calculate_health_score(db: Session, hospital_id: int) -> dict:
    sub_scores = {
        "financial": round(_financial_score(db, hospital_id)),
        "operational": round(_operational_score(db, hospital_id)),
        "inventory": round(_inventory_score(db, hospital_id)),
        "compliance": round(_compliance_score(db, hospital_id)),
        "patient_care": round(_patient_care_score(db, hospital_id)),
    }
    overall = round(sum(sub_scores[k] * WEIGHTS[k] for k in WEIGHTS))

    # Lightweight rule-based explanation - flags the weakest sub-score(s)
    # rather than needing an LLM call for a simple "what's dragging this down".
    weakest_key = min(sub_scores, key=sub_scores.get)
    weakest_label = {
        "financial": "revenue trend", "operational": "bed occupancy balance",
        "inventory": "blood/medicine stock risk", "compliance": "compliance checklist readiness",
        "patient_care": "readmission rate",
    }[weakest_key]
    insight = (
        f"Your weakest area right now is {weakest_label} ({sub_scores[weakest_key]}/100). "
        f"Improving it would raise your overall score the most."
        if sub_scores[weakest_key] < 70 else
        "All areas are in a healthy range - no urgent concerns right now."
    )

    return {"overall_score": overall, "sub_scores": sub_scores, "insight": insight}


def save_snapshot(db: Session, hospital_id: int, result: dict) -> None:
    """Upsert today's snapshot so viewing the dashboard repeatedly in one day
    doesn't create duplicate history rows."""
    today = date.today()
    existing = db.query(HealthScoreSnapshot).filter(
        HealthScoreSnapshot.hospital_id == hospital_id, HealthScoreSnapshot.snapshot_date == today).first()
    if existing:
        existing.overall_score = result["overall_score"]
        existing.sub_scores = json.dumps(result["sub_scores"])
    else:
        db.add(HealthScoreSnapshot(
            hospital_id=hospital_id, snapshot_date=today,
            overall_score=result["overall_score"], sub_scores=json.dumps(result["sub_scores"]),
        ))
    db.commit()


def get_history(db: Session, hospital_id: int, days: int = 30) -> list[dict]:
    since = date.today() - timedelta(days=days)
    rows = (
        db.query(HealthScoreSnapshot)
        .filter(HealthScoreSnapshot.hospital_id == hospital_id, HealthScoreSnapshot.snapshot_date >= since)
        .order_by(HealthScoreSnapshot.snapshot_date)
        .all()
    )
    return [{"date": r.snapshot_date.isoformat(), "score": r.overall_score} for r in rows]
