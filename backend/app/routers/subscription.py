from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import Plan, Subscription, User
from app.services.permissions import require_admin

router = APIRouter(prefix="/api/subscription", tags=["subscription"])


@router.get("/plans")
def list_plans(db: Session = Depends(get_db)):
    """Public-ish plan list for the pricing page. No auth required so the
    pricing page can be shown to logged-out visitors."""
    plans = db.query(Plan).order_by(Plan.price_inr_per_month).all()
    return [
        {
            "key": p.key,
            "name": p.name,
            "price_inr_per_month": p.price_inr_per_month,
            "features": [] if not p.features else (["*"] if p.features == "*" else p.features.split(",")),
        }
        for p in plans
    ]


@router.get("/current")
def current_subscription(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sub = db.query(Subscription).filter(Subscription.hospital_id == user.hospital_id).first()
    if not sub:
        return {"plan": "starter", "status": "active", "note": "No subscription row yet - defaulting to Starter access."}
    return {
        "plan": sub.plan.key,
        "plan_name": sub.plan.name,
        "status": sub.status,
        "start_date": sub.start_date,
        "end_date": sub.end_date,
        "auto_renew": sub.auto_renew,
    }


class SetPlanRequest(BaseModel):
    plan_key: str  # "starter" / "professional" / "enterprise"


@router.post("/set-plan")
def set_plan(payload: SetPlanRequest, db: Session = Depends(get_db), user: User = Depends(require_admin)):
    """Manual plan change, admin only.

    - Payments NOT configured (demo mode): any plan can be activated, so the
      demo works without a payment gateway.
    - Payments configured: only downgrades (same or cheaper plan) go through
      here. Upgrades MUST go through Razorpay checkout + /api/payment/verify,
      otherwise anyone could unlock Enterprise for free."""
    plan = db.query(Plan).filter(Plan.key == payload.plan_key).first()
    if not plan:
        raise HTTPException(404, f"Unknown plan '{payload.plan_key}'")

    sub = db.query(Subscription).filter(Subscription.hospital_id == user.hospital_id).first()
    if settings.payments_live:
        current_price = sub.plan.price_inr_per_month if sub and sub.plan else 0
        if plan.price_inr_per_month > current_price:
            raise HTTPException(402, f"Upgrading to {plan.name} requires payment. Use the Pay & Activate button.")
    if sub:
        sub.plan_id = plan.id
        sub.status = "active"
        sub.start_date = datetime.utcnow()
    else:
        sub = Subscription(hospital_id=user.hospital_id, plan_id=plan.id, status="active")
        db.add(sub)
    db.commit()
    db.refresh(sub)
    return {"plan": plan.key, "plan_name": plan.name, "status": sub.status}


@router.get("/my-permissions")
def my_permissions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Frontend calls this once after login to know which sidebar items to
    show, without needing to re-implement the plan/feature logic in JS."""
    """- allowed_features: usable right now (plan AND role)
    - role_features: what this user's role may ever see (hide the rest)
    - plan_features: what the plan unlocks (role-allowed but not here = show a lock)"""
    from app.services.permissions import (FEATURE_KEYS, get_hospital_plan,
                                          plan_allows, role_allows)

    plan = get_hospital_plan(db, user.hospital_id)
    plan_features = [f for f in FEATURE_KEYS if plan_allows(plan, f)]
    role_features = [f for f in FEATURE_KEYS if role_allows(user, f)]
    return {
        "plan": plan.key if plan else "starter",
        "role": user.role.value,
        "allowed_features": [f for f in plan_features if f in role_features],
        "plan_features": plan_features,
        "role_features": role_features,
        "payments_live": settings.payments_live,
    }
