from datetime import date

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.ai.medicine_forecast import forecast_medicine_demand
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import MedicineInventory, MedicineTransaction
from app.services.medicine_stock import stock_in, stock_out
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/medicine", tags=["medicine-inventory"],
                    dependencies=[Depends(require_feature("medicine"))])


@router.get("/stock")
def medicine_stock(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.query(MedicineInventory).filter(
        MedicineInventory.hospital_id == user.hospital_id).order_by(MedicineInventory.expiry_date).all()
    result = []
    for r in rows:
        days_left = (r.expiry_date - date.today()).days
        if days_left <= 7:
            status = "CRITICAL"
        elif days_left <= 30:
            status = "EXPIRING_SOON"
        elif r.quantity <= r.reorder_level:
            status = "LOW_STOCK"
        else:
            status = "OK"
        result.append({
            "medicine_id": r.medicine_id, "medicine_name": r.medicine_name, "batch_number": r.batch_number,
            "quantity": r.quantity, "reorder_level": r.reorder_level,
            "unit_price": r.unit_price, "expiry_date": r.expiry_date.isoformat(),
            "days_to_expiry": days_left, "status": status,
        })
    return result


@router.get("/abc-analysis")
def abc_analysis(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.query(MedicineInventory).filter(MedicineInventory.hospital_id == user.hospital_id).all()
    agg = {}
    for r in rows:
        agg.setdefault(r.medicine_name, {"quantity": 0, "value": 0.0})
        agg[r.medicine_name]["quantity"] += r.quantity
        agg[r.medicine_name]["value"] += r.quantity * r.unit_price
    ranked = sorted(agg.items(), key=lambda kv: kv[1]["value"], reverse=True)
    total_value = sum(v["value"] for _, v in ranked) or 1
    result, cum = [], 0
    for name, v in ranked:
        cum += v["value"]
        cum_pct = cum / total_value * 100
        category = "A" if cum_pct <= 70 else ("B" if cum_pct <= 90 else "C")
        result.append({"medicine_name": name, "quantity": v["quantity"],
                        "inventory_value": round(v["value"], 0), "category": category})
    return result


@router.get("/forecast/{medicine_name}")
def medicine_forecast(medicine_name: str, horizon_days: int = 30,
                       db: Session = Depends(get_db), user=Depends(get_current_user)):
    return forecast_medicine_demand(db, user.hospital_id, medicine_name, horizon_days)


class StockInRequest(BaseModel):
    barcode: str
    quantity: int
    medicine_name: str | None = None
    batch_number: str | None = None
    expiry_date: date | None = None
    unit_price: float | None = None


class StockOutRequest(BaseModel):
    barcode: str
    quantity: int


@router.post("/scan/stock-in")
def scan_stock_in(payload: StockInRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Called when a barcode scanner reads a bulk-delivery box (medicine
    arriving at the pharmacy/store). Known barcodes just add quantity to
    the existing batch; a brand-new barcode needs the extra fields to
    register itself for the first time."""
    batch = stock_in(
        db, user.hospital_id, user.id, payload.barcode, payload.quantity,
        payload.medicine_name, payload.batch_number, payload.expiry_date, payload.unit_price,
    )
    return {"medicine_id": batch.medicine_id, "medicine_name": batch.medicine_name,
            "batch_number": batch.batch_number, "quantity": batch.quantity, "barcode": batch.barcode}


@router.post("/scan/stock-out")
def scan_stock_out(payload: StockOutRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Called when a barcode scanner reads a unit being dispensed to a
    patient at the counter - decrements quantity, same as a supermarket
    checkout scan reducing shelf stock."""
    batch = stock_out(db, user.hospital_id, user.id, payload.barcode, payload.quantity)
    return {"medicine_id": batch.medicine_id, "medicine_name": batch.medicine_name,
            "batch_number": batch.batch_number, "quantity": batch.quantity, "barcode": batch.barcode}


@router.get("/transactions")
def list_transactions(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = (
        db.query(MedicineTransaction)
        .filter(MedicineTransaction.hospital_id == user.hospital_id)
        .order_by(MedicineTransaction.created_at.desc())
        .limit(50)
        .all()
    )
    # Join medicine name in Python rather than a SQL join - simpler here
    # since this is a small, recent-history list, not a hot path.
    names = {m.medicine_id: m.medicine_name for m in
              db.query(MedicineInventory).filter(MedicineInventory.hospital_id == user.hospital_id).all()}
    return [{"id": r.id, "medicine_id": r.medicine_id, "medicine_name": names.get(r.medicine_id, "Unknown"),
              "type": r.transaction_type, "quantity": r.quantity, "barcode": r.barcode_scanned,
              "created_at": r.created_at} for r in rows]