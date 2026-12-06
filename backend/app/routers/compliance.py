from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import ComplianceChecklistItem, LicenseRecord
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/compliance", tags=["compliance"],
                    dependencies=[Depends(require_feature("compliance"))])


@router.get("/checklist")
def get_checklist(standard: str | None = None, db: Session = Depends(get_db), user=Depends(get_current_user)):
    q = db.query(ComplianceChecklistItem).filter(ComplianceChecklistItem.hospital_id == user.hospital_id)
    if standard:
        q = q.filter(ComplianceChecklistItem.standard == standard)
    rows = q.order_by(ComplianceChecklistItem.standard, ComplianceChecklistItem.category).all()
    return [
        {
            "id": r.id, "standard": r.standard, "category": r.category, "item": r.item,
            "status": r.status, "last_reviewed": r.last_reviewed.isoformat() if r.last_reviewed else None,
            "notes": r.notes,
        }
        for r in rows
    ]


@router.get("/summary")
def get_summary(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.query(ComplianceChecklistItem).filter(ComplianceChecklistItem.hospital_id == user.hospital_id).all()
    by_standard = {}
    for r in rows:
        by_standard.setdefault(r.standard, {"total": 0, "compliant": 0})
        by_standard[r.standard]["total"] += 1
        if r.status == "compliant":
            by_standard[r.standard]["compliant"] += 1

    summary = []
    for std, counts in by_standard.items():
        pct = round(counts["compliant"] / counts["total"] * 100, 1) if counts["total"] else 0
        summary.append({"standard": std, "total_items": counts["total"],
                         "compliant_items": counts["compliant"], "readiness_pct": pct})

    overall_pct = round(sum(s["readiness_pct"] for s in summary) / len(summary), 1) if summary else 0
    return {"overall_readiness_pct": overall_pct, "by_standard": summary}


@router.patch("/checklist/{item_id}")
def update_checklist_item(item_id: int, status: str, notes: str | None = None,
                           db: Session = Depends(get_db), user=Depends(get_current_user)):
    item = db.query(ComplianceChecklistItem).filter(
        ComplianceChecklistItem.id == item_id, ComplianceChecklistItem.hospital_id == user.hospital_id).first()
    if not item:
        raise HTTPException(404, "Checklist item not found")
    if status not in ("pending", "compliant", "non_compliant"):
        raise HTTPException(400, "Invalid status")
    item.status = status
    item.last_reviewed = date.today()
    if notes is not None:
        item.notes = notes
    db.commit()
    db.refresh(item)
    return {"id": item.id, "status": item.status, "last_reviewed": item.last_reviewed.isoformat()}


@router.get("/licenses")
def get_licenses(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.query(LicenseRecord).filter(
        LicenseRecord.hospital_id == user.hospital_id).order_by(LicenseRecord.expiry_date).all()
    result = []
    for r in rows:
        days_left = (r.expiry_date - date.today()).days
        if days_left < 0:
            urgency = "EXPIRED"
        elif days_left <= 30:
            urgency = "CRITICAL"
        elif days_left <= 90:
            urgency = "WARNING"
        else:
            urgency = "OK"
        result.append({
            "id": r.id, "license_type": r.license_type, "license_number": r.license_number,
            "issuing_authority": r.issuing_authority, "issue_date": r.issue_date.isoformat(),
            "expiry_date": r.expiry_date.isoformat(), "days_to_expiry": days_left, "urgency": urgency,
        })
    return result