import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import User, FriendChatLog, CloneSession, CloneMessage
from routers.auth import get_current_user
from services.openai_service import chat_completion, resolve_model
from services.ssp_service import run_ssp_analysis
from config import get_settings
from services.profiling_service import run_user_profiling
from prompts.friend_chatbot import FRIEND_CHATBOT_SYSTEM_PROMPT, FRIEND_CHATBOT_OPENING

logger = logging.getLogger("ai_clone")

router = APIRouter(prefix="/api/friend-chat", tags=["friend-chat"])


class MessageRequest(BaseModel):
    message: str


class MessageResponse(BaseModel):
    reply: str
    user_message_count: int
    is_complete: bool


class StatusResponse(BaseModel):
    user_message_count: int
    is_complete: bool
    has_ssp_result: bool


def get_or_create_chat(db: Session, user_id: int) -> FriendChatLog:
    chat = (
        db.query(FriendChatLog)
        .filter(FriendChatLog.user_id == user_id)
        .order_by(FriendChatLog.created_at.desc())
        .first()
    )
    if not chat:
        chat = FriendChatLog(
            user_id=user_id,
            messages=[{"role": "assistant", "content": FRIEND_CHATBOT_OPENING}],
            user_message_count=0,
        )
        db.add(chat)
        db.commit()
        db.refresh(chat)
    return chat


@router.post("/message", response_model=MessageResponse)
async def send_message(
    req: MessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.is_eligible:
        raise HTTPException(status_code=403, detail="User is not eligible")

    chat = get_or_create_chat(db, current_user.id)

    # Add user message
    messages = list(chat.messages)
    messages.append({"role": "user", "content": req.message})

    user_msg_count = chat.user_message_count + 1
    logger.info(f"[FriendChat] User '{current_user.name}' message #{user_msg_count}: {req.message[:100]}")

    # Build OpenAI messages
    openai_messages = [{"role": "system", "content": FRIEND_CHATBOT_SYSTEM_PROMPT}]
    for m in messages:
        openai_messages.append({"role": m["role"], "content": m["content"]})

    reply = await chat_completion(
        messages=openai_messages,
        temperature=0.6,
        max_tokens=200,
        model=resolve_model(get_settings().FRIEND_CHAT_MODEL),
    )
    logger.info(f"[FriendChat] Түшиг reply: {reply[:100]}")

    messages.append({"role": "assistant", "content": reply})

    is_complete = user_msg_count >= 10
    if is_complete:
        logger.info(f"[FriendChat] Chat complete! User has {user_msg_count} messages.")

    chat.messages = messages
    chat.user_message_count = user_msg_count
    chat.is_complete = is_complete
    db.commit()

    return MessageResponse(
        reply=reply,
        user_message_count=user_msg_count,
        is_complete=is_complete,
    )


@router.get("/status", response_model=StatusResponse)
def get_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chat = get_or_create_chat(db, current_user.id)
    return StatusResponse(
        user_message_count=chat.user_message_count,
        is_complete=chat.is_complete,
        has_ssp_result=chat.ssp_result is not None,
    )


@router.post("/complete")
async def complete_chat(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chat = (
        db.query(FriendChatLog)
        .filter(FriendChatLog.user_id == current_user.id, FriendChatLog.is_complete == True)
        .order_by(FriendChatLog.created_at.desc())
        .first()
    )
    if not chat:
        raise HTTPException(status_code=400, detail="Chat not completed yet (need 10+ messages)")

    if chat.ssp_result and chat.user_profile:
        logger.info(f"[FriendChat] SSP and profiling already done for user '{current_user.name}'")
        return {
            "message": "SSP analysis and user profiling already completed",
            "ssp_result": chat.ssp_result,
            "user_profile": chat.user_profile,
        }

    logger.info(f"[FriendChat] Running SSP analysis and user profiling for user '{current_user.name}'...")

    ssp_result = None
    user_profile = None

    if not chat.ssp_result:
        ssp_result = await run_ssp_analysis(db, chat, current_user.name)
    else:
        ssp_result = chat.ssp_result.get("analysis", "")

    if not chat.user_profile:
        user_profile = await run_user_profiling(db, chat, current_user.name)
    else:
        user_profile = chat.user_profile

    return {
        "message": "SSP analysis and user profiling completed",
        "ssp_result": {"analysis": ssp_result} if isinstance(ssp_result, str) else chat.ssp_result,
        "user_profile": user_profile,
    }


@router.post("/reset")
async def reset_chat(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete all previous friend chats and clone sessions, start fresh."""
    logger.info(f"[FriendChat] ===== RESETTING friend chat for user '{current_user.name}' =====")

    # Delete clone messages and sessions first (they depend on friend chat SSP)
    clone_sessions = db.query(CloneSession).filter(CloneSession.user_id == current_user.id).all()
    for cs in clone_sessions:
        db.query(CloneMessage).filter(CloneMessage.session_id == cs.id).delete()
    db.query(CloneSession).filter(CloneSession.user_id == current_user.id).delete()
    logger.info(f"[FriendChat] Deleted {len(clone_sessions)} clone session(s)")

    # Delete all friend chat logs
    deleted = db.query(FriendChatLog).filter(FriendChatLog.user_id == current_user.id).delete()
    logger.info(f"[FriendChat] Deleted {deleted} friend chat log(s)")

    db.commit()

    # Create fresh chat
    chat = FriendChatLog(
        user_id=current_user.id,
        messages=[{"role": "assistant", "content": FRIEND_CHATBOT_OPENING}],
        user_message_count=0,
    )
    db.add(chat)
    db.commit()
    logger.info(f"[FriendChat] New chat created for user '{current_user.name}'")

    return {
        "message": "Chat reset successfully",
        "opening_message": FRIEND_CHATBOT_OPENING,
    }
