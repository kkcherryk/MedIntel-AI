from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.permissions import require_feature
from app.models.models import Admission

router = APIRouter(prefix="/api/beds", tags=["bed-occupancy"],
                    dependencies=[Depends(require_feature("beds"))])

BED_CAPACITY = {"General Medicine": 20, "Surgery": 12, "ICU": 8, "Orthopedics": 10,
                "Pediatrics": 10, "Cardiology": 8, "Emergency": 12}


@router.get("/status")
def bed_status(db: Session = Depends(get_db), user=Depends(get_current_user)):
    active = db.query(Admission).filter(
        Admission.hospital_id == user.hospital_id, Admission.discharge_date.is_(None)).all()
    occupied_by_dept = {}
    for a in active:
        occupied_by_dept[a.department] = occupied_by_dept.get(a.department, 0) + 1

    result = []
    total_beds, total_occupied = 0, 0
    for dept, capacity in BED_CAPACITY.items():
        occ = min(occupied_by_dept.get(dept, 0), capacity)
        total_beds += capacity
        total_occupied += occ
        result.append({
            "department": dept, "total_beds": capacity, "occupied": occ,
            "available": capacity - occ,
            "occupancy_pct": round(occ / capacity * 100, 1) if capacity else 0,
        })

    return {
        "overall_occupancy_pct": round(total_occupied / total_beds * 100, 1) if total_beds else 0,
        "total_beds": total_beds, "total_occupied": total_occupied,
        "by_department": result,
    }


@router.get("/revenue-loss")
def empty_bed_revenue_loss(db: Session = Depends(get_db), user=Depends(get_current_user)):
    active = db.query(Admission).filter(
        Admission.hospital_id == user.hospital_id, Admission.discharge_date.is_(None)).all()
    occupied_by_dept = {}
    for a in active:
        occupied_by_dept[a.department] = occupied_by_dept.get(a.department, 0) + 1

    avg_daily_revenue_per_bed = {"General Medicine": 2500, "Surgery": 8000, "ICU": 12000,
                                  "Orthopedics": 5000, "Pediatrics": 3000, "Cardiology": 7000, "Emergency": 4000}
    result, total_loss = [], 0
    for dept, capacity in BED_CAPACITY.items():
        empty = capacity - min(occupied_by_dept.get(dept, 0), capacity)
        daily_loss = empty * avg_daily_revenue_per_bed.get(dept, 3000)
        total_loss += daily_loss
        result.append({"department": dept, "empty_beds": empty, "estimated_daily_revenue_loss": daily_loss})

    return {"total_estimated_daily_revenue_loss": total_loss, "by_department": result}