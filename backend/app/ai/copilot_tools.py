"""
Data-fetching functions exposed to the LLM as tools for the AI Copilot.
Each function takes (db, hospital_id, **kwargs) and returns a JSON-safe
dict. These mirror the rule-based intents in app/ai/copilot.py exactly -
the LLM gets the same data access, we're just letting it decide which
tool(s) fit a question instead of regex matching.
"""
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.blood_forecast import forecast_blood_demand
from app.models.models import (Admission, BloodInventory,
                                MedicineInventory, Patient,
                                RevenueTransaction)

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]


def get_patient_count(db: Session, hospital_id: int) -> dict:
    total = db.query(Patient).filter(Patient.hospital_id == hospital_id).count()
    return {"total_patients": total}


def get_medicine_expiry(db: Session, hospital_id: int, window_days: int = 30) -> dict:
    cutoff = date.today() + timedelta(days=window_days)
    rows = (
        db.query(MedicineInventory)
        .filter(MedicineInventory.hospital_id == hospital_id,
                MedicineInventory.expiry_date <= cutoff, MedicineInventory.quantity > 0)
        .order_by(MedicineInventory.expiry_date)
        .limit(15)
        .all()
    )
    return {"window_days": window_days, "batches": [
        {"medicine_name": r.medicine_name, "batch": r.batch_number,
         "quantity": r.quantity, "expiry_date": r.expiry_date.isoformat()} for r in rows
    ]}


def get_blood_forecast(db: Session, hospital_id: int, blood_group: str | None = None, horizon_days: int = 7) -> dict:
    if blood_group:
        fc = forecast_blood_demand(db, hospital_id, blood_group, horizon_days=horizon_days)
        if fc.get("error"):
            return {"error": f"Not enough history to forecast {blood_group}."}
        return {"blood_group": blood_group, "total_predicted_units": fc["total_predicted_units"],
                "model": fc["model"], "forecast": fc["forecast"]}
    summary = []
    for group in BLOOD_GROUPS:
        fc = forecast_blood_demand(db, hospital_id, group, horizon_days=horizon_days)
        if not fc.get("error"):
            summary.append({"blood_group": group, "predicted_units": fc["total_predicted_units"]})
    return {"horizon_days": horizon_days, "forecast_by_group": summary}


def get_blood_stock(db: Session, hospital_id: int) -> dict:
    rows = (db.query(BloodInventory.blood_group, func.sum(BloodInventory.quantity_ml).label("ml"))
            .filter(BloodInventory.hospital_id == hospital_id, BloodInventory.status == "Available")
            .group_by(BloodInventory.blood_group).all())
    return {"stock_by_group": [
        {"blood_group": r.blood_group, "available_ml": r.ml, "available_units": round(r.ml / 450, 1)} for r in rows
    ]}


def get_revenue_summary(db: Session, hospital_id: int, days: int = 30) -> dict:
    since = date.today() - timedelta(days=days)
    rows = (
        db.query(RevenueTransaction.department, func.sum(RevenueTransaction.amount).label("revenue"),
                  func.count(RevenueTransaction.transaction_id).label("count"))
        .filter(RevenueTransaction.hospital_id == hospital_id, RevenueTransaction.transaction_date >= since)
        .group_by(RevenueTransaction.department)
        .order_by(func.sum(RevenueTransaction.amount).desc())
        .all()
    )
    data = [{"department": r.department, "revenue": round(r.revenue, 2), "transactions": r.count} for r in rows]
    return {"period_days": days, "total_revenue": round(sum(d["revenue"] for d in data), 2), "by_department": data}


def get_bed_occupancy(db: Session, hospital_id: int) -> dict:
    active = db.query(Admission).filter(
        Admission.hospital_id == hospital_id, Admission.discharge_date.is_(None)).all()
    by_dept: dict[str, int] = {}
    for a in active:
        by_dept[a.department] = by_dept.get(a.department, 0) + 1
    return {"total_occupied_beds": len(active), "by_department": by_dept}


def get_department_load(db: Session, hospital_id: int, days: int = 90) -> dict:
    """Proxy for disease/condition trends - this schema has no ICD codes,
    so department load over time is the closest available signal."""
    since = date.today() - timedelta(days=days)
    rows = (
        db.query(Admission.department, func.count(Admission.admission_id).label("cnt"))
        .filter(Admission.hospital_id == hospital_id, Admission.admission_date >= since)
        .group_by(Admission.department)
        .order_by(func.count(Admission.admission_id).desc())
        .all()
    )
    return {"period_days": days, "note": "No ICD/diagnosis codes exist in this schema - this is department load, a proxy for illness trends.",
            "by_department": [{"department": r.department, "admissions": r.cnt} for r in rows]}


TOOL_DEFINITIONS = [
    {"name": "get_patient_count", "description": "Get the total number of patients in the hospital's database.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "get_medicine_expiry", "description": "List medicine batches expiring soon, with quantity and value at risk.",
     "input_schema": {"type": "object", "properties": {
         "window_days": {"type": "integer", "description": "How many days ahead to check, default 30"}}}},
    {"name": "get_blood_forecast", "description": "AI-predicted blood demand for the next N days, optionally for one blood group.",
     "input_schema": {"type": "object", "properties": {
         "blood_group": {"type": "string", "description": "e.g. 'O+', 'AB-'. Omit for all groups."},
         "horizon_days": {"type": "integer", "description": "Days ahead to forecast, default 7"}}}},
    {"name": "get_blood_stock", "description": "Current available blood stock by blood group.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "get_revenue_summary", "description": "HISTORICAL revenue totals and breakdown by department over a past lookback window. Cannot predict future revenue.",
     "input_schema": {"type": "object", "properties": {
         "days": {"type": "integer", "description": "Lookback window in days, default 30"}}}},
    {"name": "get_bed_occupancy", "description": "Current bed occupancy / active admissions by department.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "get_department_load", "description": "Admissions by department over time - proxy for disease/illness trend questions (no ICD codes exist in this system).",
     "input_schema": {"type": "object", "properties": {
         "days": {"type": "integer", "description": "Lookback window in days, default 90"}}}},
]

TOOL_FUNCTIONS = {
    "get_patient_count": get_patient_count,
    "get_medicine_expiry": get_medicine_expiry,
    "get_blood_forecast": get_blood_forecast,
    "get_blood_stock": get_blood_stock,
    "get_revenue_summary": get_revenue_summary,
    "get_bed_occupancy": get_bed_occupancy,
    "get_department_load": get_department_load,
}

# Which module (feature key) each tool reads from - used to only offer the
# LLM tools the current user is allowed to use.
TOOL_FEATURES = {
    "get_patient_count": "patients",
    "get_medicine_expiry": "medicine",
    "get_blood_forecast": "blood",
    "get_blood_stock": "blood",
    "get_revenue_summary": "revenue",
    "get_bed_occupancy": "beds",
    "get_department_load": "patients",
}

# Groq's API is OpenAI-compatible, which wraps tool schemas differently than
# the format above (nested under "function"/"parameters" instead of
# "input_schema"). Generated once here so the two formats never drift apart.
GROQ_TOOL_DEFINITIONS = [
    {"type": "function", "function": {"name": t["name"], "description": t["description"], "parameters": t["input_schema"]}}
    for t in TOOL_DEFINITIONS
]
