import json
import logging

from sqlalchemy.orm import Session

from models import FriendChatLog
from services.openai_service import chat_completion, resolve_model
from config import get_settings
from services.ssp_service import format_chatlog
from prompts.user_profiling import build_user_profiling_prompt

logger = logging.getLogger("ai_clone")


async def run_user_profiling(db: Session, chat_log: FriendChatLog, user_name: str) -> dict:
    logger.info(f"[Profiling] Starting user profiling for user: {user_name}")
    conversation_text = format_chatlog(chat_log.messages)

    messages = build_user_profiling_prompt(user_name, conversation_text)
    logger.info(f"[Profiling] Sending profiling prompt to OpenAI...")

    result = await chat_completion(
        messages=messages,
        temperature=0.3,
        max_tokens=1000,
        model=resolve_model(get_settings().PROFILING_MODEL),
    )

    logger.info(f"[Profiling] ===== USER PROFILING RESULT =====")
    logger.info(f"[Profiling]\n{result}")
    logger.info(f"[Profiling] ==================================")

    # Parse JSON response
    try:
        profile = json.loads(result)
    except json.JSONDecodeError:
        logger.warning(f"[Profiling] Failed to parse JSON, storing raw text")
        profile = {"raw": result}

    chat_log.user_profile = profile
    db.commit()

    return profile
