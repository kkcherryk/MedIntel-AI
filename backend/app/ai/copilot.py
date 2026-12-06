"""
AI Copilot (blueprint Module 6): natural-language queries against hospital data.
"""
import re
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import MedicineInventory, RevenueTransaction, BloodInventory, Admission, Patient
from app.ai.blood_forecast import forecast_blood_demand

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]


def _extract_blood_group(text: str) -> str | None:
    for bg in BLOOD_GROUPS:
        if bg.lower().replace("+", " positive").replace("-", " negative") in text.lower() or bg.lower() in text.lower():
            return bg
    return None


FEATURE_LABELS = {"patients": "patient", "medicine": "medicine inventory", "blood": "blood bank",
                  "revenue": "revenue", "beds": "bed occupancy"}


def _no_access(feature: str) -> dict:
    return {"answer": f"You don't have access to {FEATURE_LABELS.get(feature, feature)} data with your "
                      f"current role or plan, so I can't answer that.",
            "data": [], "matched_intent": f"no_access_{feature}"}


def answer(db: Session, hospital_id: int, question: str, allowed: set[str] | None = None) -> dict:
    """`allowed` = feature keys this user may read (plan AND role). None = no restriction."""
    q = question.lower().strip()

    def blocked(feature: str) -> bool:
        return allowed is not None and feature not in allowed

    # --- Intent: total patient count ---
    if re.search(r"how many patient|total patient|patient count|number of patient", q):
        if blocked("patients"):
            return _no_access("patients")
        total = db.query(Patient).filter(Patient.hospital_id == hospital_id).count()
        return {
            "answer": f"There are {total:,} patients in the database.",
            "data": [{"total_patients": total}], "matched_intent": "patient_count",
        }

    if re.search(r"expir", q) and re.search(r"medicine|stock|inventory|drug", q) or (re.search(r"expir", q) and not re.search(r"blood", q)):
        if blocked("medicine"):
            return _no_access("medicine")
        window_days = 30
        cutoff = date.today() + timedelta(days=window_days)
        rows = (
            db.query(MedicineInventory)
            .filter(MedicineInventory.hospital_id == hospital_id,
                    MedicineInventory.expiry_date <= cutoff, MedicineInventory.quantity > 0)
            .order_by(MedicineInventory.expiry_date)
            .limit(15)
            .all()
        )
        data = [{"medicine_name": r.medicine_name, "batch": r.batch_number,
                 "quantity": r.quantity, "expiry_date": r.expiry_date.isoformat()} for r in rows]
        if not data:
            return {"answer": f"No medicines are expiring within the next {window_days} days.",
                     "data": [], "matched_intent": "medicine_expiry"}
        return {
            "answer": f"{len(data)} batches expiring within {window_days} days. Top of the list: "
                      f"{data[0]['medicine_name']} (batch {data[0]['batch']}) expires {data[0]['expiry_date']}.",
            "data": data, "matched_intent": "medicine_expiry",
        }

    if re.search(r"predict|forecast", q) and re.search(r"blood", q):
        if blocked("blood"):
            return _no_access("blood")
        bg = _extract_blood_group(q)
        if bg:
            fc = forecast_blood_demand(db, hospital_id, bg, horizon_days=7)
            if fc.get("error"):
                return {"answer": f"Not enough history yet to forecast {bg}.", "data": [], "matched_intent": "blood_forecast"}
            return {
                "answer": f"Predicted {bg} demand for the next 7 days: {fc['total_predicted_units']} units "
                          f"(model: {fc['model']}).",
                "data": fc["forecast"], "matched_intent": "blood_forecast",
            }
        summary = []
        for group in BLOOD_GROUPS:
            fc = forecast_blood_demand(db, hospital_id, group, horizon_days=7)
            if not fc.get("error"):
                summary.append({"blood_group": group, "predicted_units_7d": fc["total_predicted_units"]})
        return {"answer": "7-day blood demand forecast by group (units):",
                "data": summary, "matched_intent": "blood_forecast_all"}

    if re.search(r"revenue|income|earning", q):
        if blocked("revenue"):
            return _no_access("revenue")
        if re.search(r"today", q):
            days = 1
        elif re.search(r"week", q):
            days = 7
        elif re.search(r"month", q):
            days = 30
        elif re.search(r"quarter", q):
            days = 90
        else:
            days = 30  # sensible default instead of silently jumping to 90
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
        total = sum(d["revenue"] for d in data)
        top = data[0]["department"] if data else "N/A"
        return {
            "answer": f"Total revenue over the last {days} days: ₹{total:,.0f}. Top department: {top}.",
            "data": data, "matched_intent": "revenue_summary",
        }

    if re.search(r"bed|occupan|capacity", q):
        if blocked("beds"):
            return _no_access("beds")
        active = db.query(Admission).filter(
            Admission.hospital_id == hospital_id, Admission.discharge_date.is_(None)).all()
        by_dept = {}
        for a in active:
            by_dept[a.department] = by_dept.get(a.department, 0) + 1
        data = [{"department": k, "occupied_beds": v} for k, v in by_dept.items()]
        return {
            "answer": f"{len(active)} patients currently admitted across {len(by_dept)} departments.",
            "data": data, "matched_intent": "bed_occupancy",
        }
    # --- Intent: disease/condition trends (proxied by department load, since this schema has no ICD codes) ---
    if re.search(r"disease|condition|diagnos|illness|sick", q):
        if blocked("patients"):
            return _no_access("patients")
        since = date.today() - timedelta(days=90)
        rows = (
            db.query(Admission.department, func.count(Admission.admission_id).label("cnt"))
            .filter(Admission.hospital_id == hospital_id, Admission.admission_date >= since)
            .group_by(Admission.department)
            .order_by(func.count(Admission.admission_id).desc())
            .all()
        )
        data = [{"department": r.department, "admissions_90d": r.cnt} for r in rows]
        top = data[0]["department"] if data else "N/A"
        return {
            "answer": (f"This system doesn't track specific diagnoses (no ICD codes in the current schema), "
                       f"but by department load over the last 90 days, {top} sees the most admissions."),
            "data": data, "matched_intent": "department_load_proxy",
        }

    # --- Intent: medicine low stock / reorder ---
    if re.search(r"medicine|drug|pharmac|tablet|stock|reorder", q) and re.search(r"low|short|reorder|running out|out of stock|refill", q)             and not re.search(r"blood", q):
        if blocked("medicine"):
            return _no_access("medicine")
        rows = (
            db.query(MedicineInventory)
            .filter(MedicineInventory.hospital_id == hospital_id,
                    MedicineInventory.quantity <= MedicineInventory.reorder_level)
            .order_by(MedicineInventory.quantity)
            .limit(15)
            .all()
        )
        data = [{"medicine_name": r.medicine_name, "batch": r.batch_number,
                 "quantity": r.quantity, "reorder_level": r.reorder_level} for r in rows]
        if not data:
            return {"answer": "No medicines are at or below their reorder level right now.",
                    "data": [], "matched_intent": "medicine_low_stock"}
        return {"answer": f"{len(data)} medicine batches are at or below their reorder level. "
                          f"Lowest: {data[0]['medicine_name']} ({data[0]['quantity']} left).",
                "data": data, "matched_intent": "medicine_low_stock"}

    # --- Intent: blood stock (any other blood question) ---
    if re.search(r"blood|\b(ab|a|b|o)[+-]", q):
        if blocked("blood"):
            return _no_access("blood")
        rows = db.query(BloodInventory.blood_group,
                         func.sum(BloodInventory.quantity_ml).label("ml"))             .filter(BloodInventory.hospital_id == hospital_id, BloodInventory.status == "Available")             .group_by(BloodInventory.blood_group).all()
        data = [{"blood_group": r.blood_group, "available_ml": r.ml, "available_units": round(r.ml / 450, 1)} for r in rows]
        low = [d["blood_group"] for d in sorted(data, key=lambda d: d["available_units"]) if d["available_units"] < 5]
        summary = (f"Critically low (under 5 units): {', '.join(low)}. " if low else "No group is critically low. ")
        return {"answer": summary + "Current blood stock by group (1 unit ≈ 450ml):",
                "data": data, "matched_intent": "blood_stock"}

    return {
        "answer": ("I can answer questions about: patients, medicine expiry and low stock, blood stock and "
                   "demand forecasts, revenue by department, and bed occupancy. "
                   "Try: \"Which medicines expire this month?\" or \"Predict O+ blood demand\"."),
        "data": [], "matched_intent": "unmatched",
    }