"""
LLM-powered AI Copilot (Sprint 4), using Groq's free API - genuinely free
tier, no credit card needed. OpenAI-compatible function-calling over the
same tools the rule-based copilot uses, plus conversation memory (via
ChatMessage rows) and multilingual support (the model just responds in
whatever language the person asks in).

Falls back to the original rule-based copilot automatically if
GROQ_API_KEY isn't set - see app/routers/copilot.py.
"""
import json

from groq import Groq
from sqlalchemy.orm import Session

from app.ai.copilot_tools import GROQ_TOOL_DEFINITIONS, TOOL_FEATURES, TOOL_FUNCTIONS
from app.core.config import settings
from app.models.models import ChatMessage

SYSTEM_PROMPT = """You are the AI Copilot inside MedIntel AI, a hospital business intelligence \
platform. You answer questions about ONE hospital's operational data - patients, beds, blood \
inventory, medicine inventory, revenue, and department load - using the tools available to you.

Rules:
- Always use a tool to get real data before answering a data question. Never guess or invent numbers.
- Call a tool at most once or twice per question. As soon as you have the data you need, give your \
final answer in text - do not keep calling tools repeatedly for the same question.
- Respond in the SAME language the person wrote in (English, Hindi, Tamil, Telugu, Bengali, Marathi, \
or mixed/Hinglish are all fine) - match their language and tone naturally.
- Keep answers concise and concrete: lead with the number/fact, then at most one sentence of context.
- If a question is ambiguous (e.g. "revenue" with no timeframe), assume the last 30 days and say so.
- If asked about specific diseases/diagnoses, explain this system tracks department load as a proxy \
(no ICD codes exist), then give the department data anyway.
- You do NOT have a revenue forecasting tool - get_revenue_summary only returns HISTORICAL data for a \
past lookback window. If asked to predict/forecast future revenue, say clearly that you don't have a \
revenue forecast available (only blood demand has real AI forecasting), then offer the historical trend instead.
- Never relabel historical data as if it were a future prediction. If a tool result is for "the last N days", \
say exactly that in your answer - don't call it "next week" or "upcoming" unless the tool result itself is forward-looking.
- If no tool covers the data asked about, say the person's role or plan doesn't give access to it - never guess.
- If a question has nothing to do with hospital data (e.g. general chit-chat, coding help), politely \
redirect: you're scoped to this hospital's operational data.
"""

MAX_HISTORY_MESSAGES = 10  # last 5 user+assistant turns, keeps token usage sane
MODEL = "llama-3.3-70b-versatile"


def _load_history(db: Session, hospital_id: int, session_id: str) -> list[dict]:
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.hospital_id == hospital_id, ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(MAX_HISTORY_MESSAGES)
        .all()
    )
    rows.reverse()
    return [{"role": r.role, "content": r.content} for r in rows]


def _save_message(db: Session, hospital_id: int, session_id: str, role: str, content: str) -> None:
    db.add(ChatMessage(hospital_id=hospital_id, session_id=session_id, role=role, content=content))
    db.commit()


def answer_llm(db: Session, hospital_id: int, question: str, session_id: str,
               allowed: set[str] | None = None) -> dict:
    client = Groq(api_key=settings.GROQ_API_KEY)

    # Only expose tools for modules this user may read (plan AND role).
    tool_defs = [t for t in GROQ_TOOL_DEFINITIONS
                 if allowed is None or TOOL_FEATURES.get(t["function"]["name"]) in allowed]
    allowed_tool_names = {t["function"]["name"] for t in tool_defs}
    if not tool_defs:
        text = "Your current role or plan doesn't give the Copilot access to any hospital data."
        return {"answer": text, "data": [], "matched_intent": "no_access"}

    history = _load_history(db, hospital_id, session_id)
    messages = [{"role": "system", "content": SYSTEM_PROMPT}] + history + [{"role": "user", "content": question}]

    collected_data = []
    tool_calls_made = []

    # Tool-use loop: the model may call one or more tools before giving a
    # final text answer. Cap at 5 rounds; the last round forces a text
    # answer (tool_choice="none") so it can never hit the loop cap silently.
    for i in range(5):
        force_final = i == 4
        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=tool_defs,
            tool_choice="none" if force_final else "auto",
            max_tokens=1024,
        )
        choice = response.choices[0]
        msg = choice.message

        if not msg.tool_calls:
            final_text = msg.content or "I couldn't come up with an answer - try rephrasing the question."
            _save_message(db, hospital_id, session_id, "user", question)
            _save_message(db, hospital_id, session_id, "assistant", final_text)
            return {"answer": final_text, "data": collected_data, "matched_intent": ",".join(tool_calls_made) or "llm_direct"}

        # Model wants to call one or more tools - execute them and feed results back
        messages.append({"role": "assistant", "content": msg.content or "", "tool_calls": [
            {"id": tc.id, "type": "function", "function": {"name": tc.function.name, "arguments": tc.function.arguments}}
            for tc in msg.tool_calls
        ]})
        for tc in msg.tool_calls:
            fn = TOOL_FUNCTIONS.get(tc.function.name) if tc.function.name in allowed_tool_names else None
            try:
                args = json.loads(tc.function.arguments) if tc.function.arguments else {}
            except json.JSONDecodeError:
                args = {}
            if not fn:
                result = {"error": f"Unknown tool '{tc.function.name}'"}
            else:
                try:
                    result = fn(db, hospital_id, **args)
                    collected_data.append({"tool": tc.function.name, "result": result})
                    tool_calls_made.append(tc.function.name)
                except Exception as e:  # noqa: BLE001
                    result = {"error": str(e)}
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": json.dumps(result, default=str)})

    # Should be unreachable now that the last round forces tool_choice="none",
    # but kept as a hard safety net just in case.
    fallback_text = "I gathered some data but couldn't finish reasoning about it - please try rephrasing."
    _save_message(db, hospital_id, session_id, "user", question)
    _save_message(db, hospital_id, session_id, "assistant", fallback_text)
    return {"answer": fallback_text, "data": collected_data, "matched_intent": "llm_incomplete"}
