from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.models.models import Hospital, Plan, Subscription, User, UserRole
from app.models.schemas import GoogleAuthRequest, Token, UserCreate
from pydantic import BaseModel
from app.services.demo import demo_user_for_role, is_demo_hospital, is_reserved_hospital_name

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _hospital_name_taken(db: Session, name: str) -> bool:
    # "Demo Hospital" is reserved for the built-in demo, even when it isn't seeded.
    if is_reserved_hospital_name(name):
        return True
    return db.query(Hospital).filter(func.lower(Hospital.name) == name.strip().lower()).first() is not None


def _create_hospital(db: Session, hospital_name: str) -> Hospital:
    """Always creates a NEW hospital. Signing up can never attach you to an
    existing hospital - otherwise anyone could type "Demo Hospital" (or a
    competitor's name) and read that hospital's data."""
    hospital = Hospital(name=hospital_name.strip())
    db.add(hospital)
    db.commit()
    db.refresh(hospital)

    # New hospitals start on the Starter plan; they upgrade from the Pricing page.
    starter = db.query(Plan).filter(Plan.key == "starter").first()
    if starter:
        db.add(Subscription(hospital_id=hospital.id, plan_id=starter.id, status="active"))
        db.commit()
    return hospital


def _token_for(db: Session, user: User) -> Token:
    hospital = db.query(Hospital).filter(Hospital.id == user.hospital_id).first()
    return Token(access_token=create_access_token({"sub": str(user.id)}), role=user.role.value,
                 name=user.name, hospital_name=hospital.name if hospital else None,
                 is_demo=is_demo_hospital(db, user.hospital_id))


@router.post("/register", response_model=Token)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(func.lower(User.email) == payload.email.lower()).first():
        raise HTTPException(400, "Email already registered")
    if _hospital_name_taken(db, payload.hospital_name):
        raise HTTPException(400, "A hospital with this name already exists. If you work there, "
                                 "ask its admin to add you from the Team page.")

    hospital = _create_hospital(db, payload.hospital_name)
    user = User(name=payload.name, email=payload.email,
                hashed_password=hash_password(payload.password),
                role=UserRole.admin, hospital_id=hospital.id)
    db.add(user); db.commit(); db.refresh(user)
    return _token_for(db, user)


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(func.lower(User.email) == form_data.username.lower()).first()
    if not user or not user.hashed_password or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(401, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(403, "This account has been deactivated")
    return _token_for(db, user)


@router.post("/google", response_model=Token)
def google_login(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    """Verifies the ID token Google's Identity Services library returned in
    the browser, then either logs in the matching user or creates a new one
    (with their own new hospital, same as /register)."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(500, "Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).")

    try:
        idinfo = google_id_token.verify_oauth2_token(
            payload.credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID
        )
    except ValueError:
        raise HTTPException(401, "Invalid Google credential")

    google_sub = idinfo["sub"]
    email = idinfo.get("email")
    name = idinfo.get("name") or email

    if not email or not idinfo.get("email_verified", False):
        raise HTTPException(401, "Google account email is not verified")

    # 1) Existing user already linked to this Google account
    user = db.query(User).filter(User.oauth_provider == "google", User.oauth_id == google_sub).first()

    # 2) Existing email/password user signing in with Google for the first
    #    time -> link the accounts instead of creating a duplicate
    if not user:
        user = db.query(User).filter(func.lower(User.email) == email.lower()).first()
        if user:
            user.oauth_provider = "google"
            user.oauth_id = google_sub
            db.commit()

    # 3) Brand new user -> create their own hospital + admin user
    if not user:
        hospital_name = (payload.hospital_name or "").strip()
        if hospital_name:
            if _hospital_name_taken(db, hospital_name):
                raise HTTPException(400, "A hospital with this name already exists. If you work there, "
                                         "ask its admin to add you from the Team page.")
        else:
            base = f"{name}'s Hospital"
            hospital_name, n = base, 2
            while _hospital_name_taken(db, hospital_name):
                hospital_name, n = f"{base} {n}", n + 1
        hospital = _create_hospital(db, hospital_name)
        user = User(name=name, email=email, hashed_password=None, role=UserRole.admin,
                    oauth_provider="google", oauth_id=google_sub, hospital_id=hospital.id)
        db.add(user)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(403, "This account has been deactivated")

    return _token_for(db, user)


class DemoLoginRequest(BaseModel):
    role: str = "admin"


@router.post("/demo", response_model=Token)
def demo_login(payload: DemoLoginRequest | None = None, db: Session = Depends(get_db)):
    """One-click sign-in to the read-only demo hospital. No password involved:
    the demo users' passwords are random and never shown anywhere."""
    if not settings.SEED_DEMO:
        raise HTTPException(404, "The demo isn't available on this server.")
    role = (payload.role if payload else "admin") or "admin"
    user = demo_user_for_role(db, role)
    if not user:
        raise HTTPException(404, f"No demo account for the role '{role}'.")
    return _token_for(db, user)


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from app.services.permissions import allowed_features_for

    hospital = db.query(Hospital).filter(Hospital.id == user.hospital_id).first()
    return {"id": user.id, "name": user.name, "email": user.email,
            "role": user.role.value, "hospital_name": hospital.name if hospital else None,
            "is_demo": is_demo_hospital(db, user.hospital_id),
            "allowed_features": allowed_features_for(db, user)}
