import logging

from sqlalchemy.orm import Session

from models import FriendChatLog
from services.openai_service import chat_completion, resolve_model
from config import get_settings
from prompts.ssp_analysis import build_ssp_prompt

logger = logging.getLogger("ai_clone")


def format_chatlog(messages: list[dict]) -> str:
    lines = []
    for msg in messages:
        role_label = "Хэрэглэгч" if msg["role"] == "user" else "Анди"
        lines.append(f"{role_label}: {msg['content']}")
    return "\n".join(lines)


async def run_ssp_analysis(db: Session, chat_log: FriendChatLog, user_name: str) -> str:
    logger.info(f"[SSP] Starting SSP analysis for user: {user_name}")
    conversation_text = format_chatlog(chat_log.messages)
    logger.info(f"[SSP] Chatlog length: {len(conversation_text)} chars, {len(chat_log.messages)} messages")
    logger.info(f"[SSP] Chatlog:\n{conversation_text}")

    messages = build_ssp_prompt(user_name, conversation_text)
    logger.info(f"[SSP] Sending SSP prompt to OpenAI...")

    result = await chat_completion(
        messages=messages,
        temperature=0.3,
        max_tokens=1000,
        model=resolve_model(get_settings().SSP_MODEL),
    )

    logger.info(f"[SSP] ===== SSP ANALYSIS RESULT =====")
    logger.info(f"[SSP]\n{result}")
    logger.info(f"[SSP] ================================")

    chat_log.ssp_result = {"analysis": result}
    db.commit()

    return result
