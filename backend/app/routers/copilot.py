import logging
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.copilot import answer as answer_rule_based
from app.ai.copilot_llm import answer_llm
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.schemas import CopilotQuery, CopilotResponse
from app.services.permissions import allowed_features_for, require_feature

router = APIRouter(prefix="/api/copilot", tags=["ai-copilot"],
                    dependencies=[Depends(require_feature("copilot"))])

logger = logging.getLogger(__name__)


@router.post("/ask", response_model=CopilotResponse)
def ask(payload: CopilotQuery, db: Session = Depends(get_db), user=Depends(get_current_user)):
    session_id = payload.session_id or str(uuid.uuid4())
    # The copilot can only read data from modules this user's plan AND role
    # allow - e.g. a blood bank manager can't ask it for revenue figures.
    allowed = set(allowed_features_for(db, user))

    if settings.copilot_llm_live:
        try:
            result = answer_llm(db, user.hospital_id, payload.question, session_id, allowed)
            return CopilotResponse(**result, source="llm")
        except Exception as e:  # noqa: BLE001
            logger.error(f"LLM copilot failed, falling back to rule-based: {e}")

    result = answer_rule_based(db, user.hospital_id, payload.question, allowed)
    return CopilotResponse(**result, source="rule_based")
