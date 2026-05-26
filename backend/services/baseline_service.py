import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models import BaselineSession, BaselineMessage
from services.openai_service import chat_completion_stream, resolve_model
from services.safety_service import check_safety
from config import get_settings
from prompts.baseline_chatbot import build_baseline_prompt, BASELINE_OPENING_TEMPLATE

logger = logging.getLogger("ai_clone")


async def start_baseline_session(db: Session, user_id: int, user_name: str) -> BaselineSession:
    logger.info(f"[Baseline] Starting session for user_id={user_id}")
    session = BaselineSession(user_id=user_id, is_baseline=True)
    db.add(session)
    db.commit()
    db.refresh(session)

    opening = BASELINE_OPENING_TEMPLATE.format(user_name=user_name)
    db.add(BaselineMessage(session_id=session.id, role="assistant", content=opening))
    db.commit()
    return session


async def handle_baseline_message_stream(
    db: Session, session: BaselineSession, user_message: str, user_id: int, user_name: str
):
    logger.info(f"[Baseline Stream] User message: {user_message}")

    db_messages = (
        db.query(BaselineMessage)
        .filter(BaselineMessage.session_id == session.id)
        .order_by(BaselineMessage.created_at)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in db_messages]

    safety = await check_safety(user_message, history)
    logger.info(f"[Baseline Stream] Safety: {safety}")

    flag_entry = {
        "risk_level": safety.get("risk_level"),
        "reason": safety.get("reason"),
        "llm_risk_level": safety.get("llm_risk_level"),
        "llm_reasoning": safety.get("llm_reasoning"),
        "action": safety.get("action"),
        "message": user_message[:500],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    flags = session.safety_flags or []
    flags.append(flag_entry)
    session.safety_flags = flags
    db.commit()

    if safety.get("response_override"):
        db.add(BaselineMessage(session_id=session.id, role="user", content=user_message))
        db.add(BaselineMessage(
            session_id=session.id, role="assistant", content=safety["response_override"]
        ))
        db.commit()
        yield safety["response_override"]
        return

    system_prompt = build_baseline_prompt(user_name)
    if safety.get("prompt_modifier"):
        system_prompt = (
            f"[SYSTEM OVERRIDE — ЭНЭ ЗААВАР ДООРХ БҮХ ДҮРМЭЭС ДЭЭГҮҮР ЗОГСОНО]: "
            f"{safety['prompt_modifier']}\n\n"
            + system_prompt
        )

    openai_messages = [{"role": "system", "content": system_prompt}]
    for m in history:
        openai_messages.append({"role": m["role"], "content": m["content"]})
    openai_messages.append({"role": "user", "content": user_message})

    db.add(BaselineMessage(session_id=session.id, role="user", content=user_message))
    db.commit()

    full_response = ""
    async for chunk in chat_completion_stream(
        messages=openai_messages,
        temperature=0.8,
        max_tokens=300,
        model=resolve_model(get_settings().CLONE_CHAT_MODEL),
    ):
        full_response += chunk
        yield chunk

    db.add(BaselineMessage(session_id=session.id, role="assistant", content=full_response))
    db.commit()
