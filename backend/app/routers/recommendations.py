from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import Recommendation, User
from app.services.permissions import require_feature
from app.services.recommendation_engine import (generate_recommendations,
                                                  get_active_recommendations)

router = APIRouter(prefix="/api/recommendations", tags=["ai-recommendations"],
                    dependencies=[Depends(require_feature("executive"))])


@router.get("/active")
def active_recommendations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    generate_recommendations(db, user.hospital_id)
    rows = get_active_recommendations(db, user.hospital_id)
    return [
        {"id": r.id, "category": r.category, "urgency": r.urgency, "text": r.text, "created_at": r.created_at}
        for r in rows
    ]


@router.post("/{rec_id}/dismiss")
def dismiss_recommendation(rec_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rec = db.query(Recommendation).filter(
        Recommendation.id == rec_id, Recommendation.hospital_id == user.hospital_id).first()
    if not rec:
        raise HTTPException(404, "Recommendation not found")
    rec.status = "dismissed"
    db.commit()
    return {"id": rec.id, "status": rec.status}


@router.post("/{rec_id}/done")
def mark_recommendation_done(rec_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rec = db.query(Recommendation).filter(
        Recommendation.id == rec_id, Recommendation.hospital_id == user.hospital_id).first()
    if not rec:
        raise HTTPException(404, "Recommendation not found")
    rec.status = "done"
    db.commit()
    return {"id": rec.id, "status": rec.status}
