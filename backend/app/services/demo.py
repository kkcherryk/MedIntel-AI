"""
The built-in demo hospital: who it is, and keeping it safe to show publicly.

- It only exists when SEED_DEMO=true (see config.py).
- Its users have random passwords nobody knows; visitors get in through the
  one-click demo sign-in (POST /api/auth/demo) instead.
- It is read-only: deps.get_current_user refuses changes from demo users.
"""
import secrets

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import Hospital, User
from app.services.demo_refresh import DEMO_HOSPITAL_NAME

# Requests that use POST but don't change anything, so demo visitors can still use them.
DEMO_ALLOWED_WRITES = ("/api/copilot/ask", "/api/upload/preview/")


def get_demo_hospital(db: Session) -> Hospital | None:
    return db.query(Hospital).filter(Hospital.name == DEMO_HOSPITAL_NAME).first()


def is_demo_hospital(db: Session, hospital_id: int | None) -> bool:
    if hospital_id is None:
        return False
    demo = get_demo_hospital(db)
    return demo is not None and demo.id == hospital_id


def is_reserved_hospital_name(name: str) -> bool:
    return name.strip().lower() == DEMO_HOSPITAL_NAME.lower()


def random_password_hash() -> str:
    return hash_password(secrets.token_urlsafe(32))


def lock_demo_passwords(db: Session) -> None:
    """Give every demo user a fresh random password, so old published demo
    passwords stop working and nobody can sign in to the demo with a password."""
    demo = get_demo_hospital(db)
    if not demo:
        return
    for user in db.query(User).filter(User.hospital_id == demo.id).all():
        user.hashed_password = random_password_hash()
    db.commit()


def demo_user_for_role(db: Session, role: str) -> User | None:
    demo = get_demo_hospital(db)
    if not demo:
        return None
    users = db.query(User).filter(User.hospital_id == demo.id, User.is_active.is_(True)).all()
    return next((u for u in users if u.role.value == role), None)
