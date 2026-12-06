from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.anomaly_detection import detect_anomalies
from app.ai.blood_forecast import backtest_mape, forecast_blood_demand
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import BloodInventory
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/blood", tags=["blood-inventory"],
                    dependencies=[Depends(require_feature("blood"))])
BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]


@router.get("/stock")
def blood_stock(db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    result = []
    soon = date.today() + timedelta(days=7)
    for bg in BLOOD_GROUPS:
        available = db.query(func.sum(BloodInventory.quantity_ml)).filter(
            BloodInventory.hospital_id == hid, BloodInventory.blood_group == bg,
            BloodInventory.status == "Available").scalar() or 0
        expiring = db.query(func.sum(BloodInventory.quantity_ml)).filter(
            BloodInventory.hospital_id == hid, BloodInventory.blood_group == bg,
            BloodInventory.status == "Available", BloodInventory.expiry_date <= soon).scalar() or 0
        units = available / 450
        status = "CRITICAL" if units < 5 else ("LOW" if units < 15 else "OK")
        result.append({
            "blood_group": bg, "available_ml": available, "available_units": round(units, 1),
            "expiring_within_7_days_ml": expiring, "status": status,
        })
    return result


@router.get("/forecast/{blood_group}")
def blood_forecast(blood_group: str, horizon_days: int = 7,
                    db: Session = Depends(get_db), user=Depends(get_current_user)):
    if blood_group not in BLOOD_GROUPS:
        raise HTTPException(400, "Invalid blood group")
    return forecast_blood_demand(db, user.hospital_id, blood_group, horizon_days)


@router.get("/forecast/{blood_group}/accuracy")
def blood_forecast_accuracy(blood_group: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    mape = backtest_mape(db, user.hospital_id, blood_group)
    if mape is None:
        return {"blood_group": blood_group, "mape_pct": None, "note": "insufficient history for backtest"}
    return {"blood_group": blood_group, "mape_pct": mape, "accuracy_pct": round(100 - mape, 1)}


@router.get("/anomalies/{blood_group}")
def blood_anomalies(blood_group: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return detect_anomalies(db, user.hospital_id, "blood", blood_group)