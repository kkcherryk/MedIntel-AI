from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.permissions import require_feature
from app.models.models import RevenueTransaction

router = APIRouter(prefix="/api/revenue", tags=["revenue-analytics"],
                    dependencies=[Depends(require_feature("revenue"))])


@router.get("/summary")
def revenue_summary(days: int = 30, db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    since = date.today() - timedelta(days=days)
    prev_since = date.today() - timedelta(days=days * 2)

    current_total = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since).scalar() or 0
    prev_total = db.query(func.sum(RevenueTransaction.amount)).filter(
        RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= prev_since,
        RevenueTransaction.transaction_date < since).scalar() or 0
    trend = ((current_total - prev_total) / prev_total * 100) if prev_total else 0

    by_service = (
        db.query(RevenueTransaction.service_type, func.sum(RevenueTransaction.amount).label("amt"),
                  func.count(RevenueTransaction.transaction_id).label("cnt"))
        .filter(RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since)
        .group_by(RevenueTransaction.service_type).all()
    )
    by_dept = (
        db.query(RevenueTransaction.department, func.sum(RevenueTransaction.amount).label("amt"),
                  func.count(RevenueTransaction.transaction_id).label("cnt"))
        .filter(RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since)
        .group_by(RevenueTransaction.department).order_by(func.sum(RevenueTransaction.amount).desc()).all()
    )
    by_payment = (
        db.query(RevenueTransaction.payment_mode, func.sum(RevenueTransaction.amount).label("amt"))
        .filter(RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since)
        .group_by(RevenueTransaction.payment_mode).all()
    )

    return {
        "period_days": days,
        "total_revenue": round(current_total, 0),
        "trend_pct_vs_prior_period": round(trend, 1),
        "by_service_type": [{"service_type": s, "revenue": round(a, 0), "count": c} for s, a, c in by_service],
        "by_department": [{"department": d, "revenue": round(a, 0), "count": c} for d, a, c in by_dept],
        "by_payment_mode": [{"payment_mode": p, "revenue": round(a, 0)} for p, a in by_payment],
    }


@router.get("/daily-trend")
def daily_trend(days: int = 30, db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    since = date.today() - timedelta(days=days)
    rows = (
        db.query(func.date(RevenueTransaction.transaction_date).label("d"),
                  func.sum(RevenueTransaction.amount).label("amt"))
        .filter(RevenueTransaction.hospital_id == hid, RevenueTransaction.transaction_date >= since)
        .group_by(func.date(RevenueTransaction.transaction_date))
        .order_by(func.date(RevenueTransaction.transaction_date)).all()
    )
    return [{"date": str(r.d), "revenue": round(r.amt, 0)} for r in rows]