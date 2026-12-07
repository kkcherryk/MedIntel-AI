from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import hash_password
from app.models.models import Hospital, OnboardingStep, User, UserRole
from app.models.schemas import StaffCreate, StaffUpdate
from app.services.permissions import require_admin

router = APIRouter(prefix="/api/hospital", tags=["hospital-settings"])


class AlertContactUpdate(BaseModel):
    alert_phone: str | None = None
    alert_email: str | None = None


@router.get("/settings")
def get_settings(db: Session = Depends(get_db), user=Depends(get_current_user)):
    hospital = db.query(Hospital).filter(Hospital.id == user.hospital_id).first()
    if not hospital:
        raise HTTPException(404, "Hospital not found")
    return {"name": hospital.name, "alert_phone": hospital.alert_phone, "alert_email": hospital.alert_email}


@router.patch("/settings")
def update_settings(payload: AlertContactUpdate, db: Session = Depends(get_db), user=Depends(require_admin)):
    hospital = db.query(Hospital).filter(Hospital.id == user.hospital_id).first()
    if not hospital:
        raise HTTPException(404, "Hospital not found")
    if payload.alert_phone is not None:
        hospital.alert_phone = payload.alert_phone.strip() or None
    if payload.alert_email is not None:
        hospital.alert_email = payload.alert_email.strip() or None
    db.commit()
    db.refresh(hospital)
    return {"name": hospital.name, "alert_phone": hospital.alert_phone, "alert_email": hospital.alert_email}


# ---------------- Team / staff management (admin only) ----------------

def _staff_out(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role.value,
            "is_active": u.is_active, "sign_in": "google" if u.oauth_provider == "google" else "password",
            "created_at": u.created_at}


@router.get("/users")
def list_users(db: Session = Depends(get_db), user: User = Depends(require_admin)):
    rows = db.query(User).filter(User.hospital_id == user.hospital_id).order_by(User.created_at).all()
    return [_staff_out(u) for u in rows]


@router.post("/users")
def add_user(payload: StaffCreate, db: Session = Depends(get_db), user: User = Depends(require_admin)):
    """How staff join a hospital: the admin creates their account here and
    shares the temporary password with them."""
    if db.query(User).filter(func.lower(User.email) == payload.email.lower()).first():
        raise HTTPException(400, "A user with this email already exists")
    new_user = User(name=payload.name, email=payload.email, hashed_password=hash_password(payload.password),
                    role=payload.role, hospital_id=user.hospital_id)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return _staff_out(new_user)


@router.patch("/users/{user_id}")
def update_user(user_id: int, payload: StaffUpdate, db: Session = Depends(get_db),
                user: User = Depends(require_admin)):
    target = db.query(User).filter(User.id == user_id, User.hospital_id == user.hospital_id).first()
    if not target:
        raise HTTPException(404, "User not found")
    if target.id == user.id and (payload.is_active is False or
                                 (payload.role is not None and payload.role != UserRole.admin)):
        raise HTTPException(400, "You can't deactivate yourself or remove your own admin role")
    if payload.role is not None:
        target.role = payload.role
    if payload.is_active is not None:
        target.is_active = payload.is_active
    db.commit()
    db.refresh(target)
    return _staff_out(target)


@router.get("/onboarding")
def onboarding_status(db: Session = Depends(get_db), user=Depends(get_current_user)):
    """What a new hospital has set up so far, for the "Get started" checklist."""
    from app.models.models import Admission, BloodInventory, MedicineInventory, Patient, RevenueTransaction

    hid = user.hospital_id

    def count(model):
        return db.query(model).filter(model.hospital_id == hid).count()

    datasets = {
        "patients": count(Patient),
        "admissions": count(Admission),
        "medicine_inventory": count(MedicineInventory),
        "blood_inventory": count(BloodInventory),
        "revenue_transactions": count(RevenueTransaction),
    }
    team = db.query(User).filter(User.hospital_id == hid).count()
    marked = [r.step for r in db.query(OnboardingStep).filter(OnboardingStep.hospital_id == hid)]
    return {"datasets": datasets, "team_size": team,
            "has_any_data": any(datasets.values()), "marked_done": marked}


ONBOARDING_STEPS = {"patients", "admissions", "medicine_inventory", "blood_inventory",
                    "revenue_transactions", "team"}


class OnboardingMarks(BaseModel):
    steps: list[str]


@router.put("/onboarding")
def save_onboarding_marks(payload: OnboardingMarks, db: Session = Depends(get_db), user=Depends(require_admin)):
    """Replace the set of steps the admin ticked by hand."""
    unknown = set(payload.steps) - ONBOARDING_STEPS
    if unknown:
        raise HTTPException(422, f"Unknown step(s): {', '.join(sorted(unknown))}")
    hid = user.hospital_id
    db.query(OnboardingStep).filter(OnboardingStep.hospital_id == hid).delete()
    for step in sorted(set(payload.steps)):
        db.add(OnboardingStep(hospital_id=hid, step=step, marked_by=user.id))
    db.commit()
    return {"marked_done": sorted(set(payload.steps))}
