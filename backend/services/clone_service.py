import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models import CloneSession, CloneMessage, FriendChatLog, DiaryEntry
from services.openai_service import chat_completion_stream, resolve_model
from config import get_settings
from services.diary_service import get_relevant_diary_context
from services.safety_service import check_safety
from services.ssp_service import format_chatlog
from prompts.clone_chatbot import build_clone_prompt, CLONE_OPENING_TEMPLATE

logger = logging.getLogger("ai_clone")


async def start_clone_session(db: Session, user_id: int, user_name: str) -> CloneSession:
    logger.info(f"[Clone] Starting new clone session for user_id={user_id}, name={user_name}")
    friend_chat = (
        db.query(FriendChatLog)
        .filter(FriendChatLog.user_id == user_id, FriendChatLog.is_complete == True)
        .order_by(FriendChatLog.created_at.desc())
        .first()
    )

    if not friend_chat or not friend_chat.ssp_result:
        raise ValueError("Friend chat not completed or SSP analysis not available")

    has_diary = db.query(DiaryEntry).filter(DiaryEntry.user_id == user_id).first() is not None

    chatlog_text = format_chatlog(friend_chat.messages)
    ssp_text = friend_chat.ssp_result.get("analysis", "")

    user_profile = friend_chat.user_profile

    system_prompt = build_clone_prompt(
        user_name=user_name,
        chatlog=chatlog_text,
        ssp_result=ssp_text,
        user_profile=user_profile,
    )

    session = CloneSession(
        user_id=user_id,
        clone_prompt_used=system_prompt,
        has_diary_data=has_diary,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    # Add opening message
    opening = CLONE_OPENING_TEMPLATE.format(user_name=user_name)
    opening_msg = CloneMessage(session_id=session.id, role="assistant", content=opening)
    db.add(opening_msg)
    db.commit()

    return session


async def handle_clone_message_stream(
    db: Session, session: CloneSession, user_message: str, user_id: int, user_name: str
):
    """Streaming version — yields chunks and saves the full response at the end."""
    logger.info(f"[Clone Stream] User message: {user_message}")
    db_messages = (
        db.query(CloneMessage)
        .filter(CloneMessage.session_id == session.id)
        .order_by(CloneMessage.created_at)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in db_messages]

    safety = await check_safety(user_message, history)
    logger.info(f"[Clone Stream] Safety check: {safety}")

    # Persist every safety check so admins can audit the full LLM output trail.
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
        user_msg = CloneMessage(session_id=session.id, role="user", content=user_message)
        assistant_msg = CloneMessage(
            session_id=session.id, role="assistant", content=safety["response_override"]
        )
        db.add_all([user_msg, assistant_msg])
        db.commit()
        yield safety["response_override"]
        return

    if safety.get("risk_level") == "MEDIUM_RISK":
        logger.warning(f"[Clone Stream] MEDIUM_RISK detected: {safety.get('reason')}")

    diary_analysis = None
    diary_snippets = None
    has_diary = db.query(DiaryEntry).filter(DiaryEntry.user_id == user_id).first() is not None
    logger.info(f"[Clone Stream] Has diary: {has_diary}")
    if has_diary:
        diary_analysis, diary_snippets = await get_relevant_diary_context(
            db, user_id, user_message, top_k=3
        )
        logger.info(f"[Clone Stream] Diary RAG:\n{diary_snippets if diary_snippets else 'None'}")

    friend_chat = (
        db.query(FriendChatLog)
        .filter(FriendChatLog.user_id == user_id, FriendChatLog.is_complete == True)
        .order_by(FriendChatLog.created_at.desc())
        .first()
    )
    chatlog_text = format_chatlog(friend_chat.messages)
    ssp_text = friend_chat.ssp_result.get("analysis", "")
    logger.info(f"[Clone Stream] SSP result:\n{ssp_text}")

    user_profile = friend_chat.user_profile
    logger.info(f"[Clone Stream] User profile available: {user_profile is not None}")

    system_prompt = build_clone_prompt(
        user_name=user_name,
        chatlog=chatlog_text,
        ssp_result=ssp_text,
        user_profile=user_profile,
        diary_analysis=diary_analysis,
        relevant_diary_snippets=diary_snippets,
    )
    logger.info(f"[Clone Stream] ===== CLONE SYSTEM PROMPT =====")
    logger.info(f"[Clone Stream]\n{system_prompt}")
    logger.info(f"[Clone Stream] =================================")

    if safety.get("prompt_modifier"):
        system_prompt = (
            f"[SYSTEM OVERRIDE — ЭНЭ ЗААВАР ДООРХ БҮХ ДҮРМЭЭС ДЭЭГҮҮР БАЙНА]: "
            f"{safety['prompt_modifier']}\n\n"
            + system_prompt
        )

    openai_messages = [{"role": "system", "content": system_prompt}]
    for m in history:
        openai_messages.append({"role": m["role"], "content": m["content"]})
    openai_messages.append({"role": "user", "content": user_message})
    logger.info(f"[Clone Stream] Total messages: {len(openai_messages)}")

    # Save user message
    user_msg = CloneMessage(session_id=session.id, role="user", content=user_message)
    db.add(user_msg)
    db.commit()

    # Stream response
    full_response = ""
    async for chunk in chat_completion_stream(
        messages=openai_messages, temperature=0.7, max_tokens=300,
        model=resolve_model(get_settings().CLONE_CHAT_MODEL),
    ):
        full_response += chunk
        yield chunk

    logger.info(f"[Clone Stream] Full response:\n{full_response}")
    # Save assistant message
    assistant_msg = CloneMessage(session_id=session.id, role="assistant", content=full_response)
    db.add(assistant_msg)
    db.commit()
