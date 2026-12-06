from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.models import User
from app.services.demo import DEMO_ALLOWED_WRITES, is_demo_hospital
from app.services.demo_refresh import maybe_refresh_demo_dates

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(request: Request, token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception
    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None or not user.is_active:
        raise credentials_exception
    # The public demo hospital is read-only: look around, but change nothing.
    if (request.method not in ("GET", "HEAD", "OPTIONS")
            and not request.url.path.startswith(DEMO_ALLOWED_WRITES)
            and is_demo_hospital(db, user.hospital_id)):
        raise HTTPException(status_code=403, detail="This is the read-only demo hospital. "
                                                    "Create your own free workspace to add or change data.")
    maybe_refresh_demo_dates(db)
    return user


def require_roles(*roles):
    def checker(user: User = Depends(get_current_user)) -> User:
        if roles and user.role not in roles and user.role.value not in roles:
            raise HTTPException(status_code=403, detail="Not authorized for this action")
        return user
    return checker
