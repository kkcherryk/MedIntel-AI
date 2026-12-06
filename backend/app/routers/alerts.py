from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import Alert
from app.services.alert_scan import run_all_checks
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/alerts", tags=["alerts"],
                    dependencies=[Depends(require_feature("alerts"))])


@router.get("")
def list_alerts(limit: int = 50, db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.query(Alert).filter(Alert.hospital_id == user.hospital_id).order_by(
        Alert.created_at.desc()).limit(limit).all()
    return [{"id": a.id, "alert_type": a.alert_type, "severity": a.severity, "message": a.message,
             "channel": a.channel, "sent_status": a.sent_status, "created_at": a.created_at.isoformat()}
            for a in rows]


@router.post("/scan")
def scan_now(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return run_all_checks(db, user.hospital_id)