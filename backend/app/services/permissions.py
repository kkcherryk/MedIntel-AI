"""
Feature gating. Two independent checks decide whether a user can use a module:

  1. PLAN  - does the hospital's active subscription include it?  -> 402 if not
  2. ROLE  - is the user's job role allowed to see it?            -> 403 if not

How to gate a router:
    from app.services.permissions import require_feature
    router = APIRouter(prefix="/api/blood", dependencies=[Depends(require_feature("blood"))])

FEATURE_KEYS is the source of truth for valid module keys - keep this in
sync with app/services/plan_seed.py's DEFAULT_PLANS.
"""
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.models import Plan, Subscription, User, UserRole

FEATURE_KEYS = [
    "patients", "beds", "revenue",              # Starter
    "blood", "medicine", "compliance", "copilot", "upload", "alerts", "executive",  # Professional
]

STARTER_FEATURES = ("patients", "beds", "revenue")

# What each job role is allowed to see, independent of plan. Admin sees
# everything; other roles only see the modules relevant to their job.
ROLE_FEATURES: dict[str, set[str]] = {
    UserRole.admin.value: set(FEATURE_KEYS),
    UserRole.cfo.value: {"patients", "beds", "revenue", "executive", "compliance", "alerts", "copilot"},
    UserRole.pharmacy_manager.value: {"medicine", "alerts", "copilot"},
    UserRole.blood_bank_manager.value: {"blood", "alerts", "copilot"},
    UserRole.doctor.value: {"patients", "beds", "blood", "medicine", "copilot"},
}


def _role_value(user: User) -> str:
    return user.role.value if hasattr(user.role, "value") else str(user.role)


def get_hospital_plan(db: Session, hospital_id: int) -> Plan | None:
    sub = (
        db.query(Subscription)
        .filter(Subscription.hospital_id == hospital_id, Subscription.status == "active")
        .first()
    )
    if not sub:
        return None
    return sub.plan


def plan_allows(plan: Plan | None, feature_key: str) -> bool:
    if plan is None:
        # No subscription row at all = treat as Starter-level access so
        # existing/demo hospitals aren't locked out unexpectedly.
        return feature_key in STARTER_FEATURES
    if plan.features == "*":
        return True
    allowed = {f.strip() for f in (plan.features or "").split(",")}
    return feature_key in allowed


def role_allows(user: User, feature_key: str) -> bool:
    return feature_key in ROLE_FEATURES.get(_role_value(user), set())


def allowed_features_for(db: Session, user: User) -> list[str]:
    """Features this user can actually use right now (plan AND role)."""
    plan = get_hospital_plan(db, user.hospital_id)
    return [f for f in FEATURE_KEYS if plan_allows(plan, f) and role_allows(user, f)]


def require_feature(feature_key: str):
    """FastAPI dependency factory - 403 if the user's role can't use this
    module, 402 if the hospital's plan doesn't include it."""

    def checker(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        if not role_allows(user, feature_key):
            raise HTTPException(
                status_code=403,
                detail=f"Your role ({_role_value(user).replace('_', ' ')}) doesn't have access to '{feature_key}'.",
            )
        plan = get_hospital_plan(db, user.hospital_id)
        if not plan_allows(plan, feature_key):
            plan_name = plan.name if plan else "Starter"
            raise HTTPException(
                status_code=402,
                detail=f"This feature requires a higher plan than your current '{plan_name}' plan. "
                       f"Upgrade to unlock '{feature_key}'.",
            )
        return user

    return checker


def require_admin(user: User = Depends(get_current_user)) -> User:
    if _role_value(user) != UserRole.admin.value:
        raise HTTPException(status_code=403, detail="Only hospital admins can do this.")
    return user
