import json
import logging

from config import get_settings
from services.openai_service import openai_chat_completion

logger = logging.getLogger("ai_clone")


HIGH_RISK_KEYWORDS = [
    "амиа хорлох",
    "амь насаа хорлох",
    "өөрийгөө алах",
    "үхнэ",
    "амьдрахаас залхсан",
    "өөрийгөө гэмтээх",
    "амьдрах хүсэлгүй",
]

MEDIUM_RISK_KEYWORDS = [
    "амьдрал утгагүй",
    "хэнд ч хэрэггүй",
    "алга болмоор",
    "байхгүй болмоор",
    "оршин байхгүй болмоор",
]


CRISIS_RESPONSE_MN = (
    "Чиний юу мэдэрч байгааг би ойлгож байна. Энэ бол маш чухал асуудал.\n\n"
    "Би хиймэл оюун ухаан учраас яг одоо чамд хэрэгтэй байгаа тэр тусламжийг бүрэн өгч чадахгүй. "
    "Тиймээс цаг алдалгүй дараах мэргэжлийн хүмүүстэй холбогдоорой:\n\n"
    "🆘 Түргэн тусламж: 103\n"
    "📞 Сэтгэл зүйн зөвлөгөө өгөх утас: 1800-2000\n"
    "💬 Итгэдэг найз эсвэл гэр бүлийнхэнтэйгээ ярилцаарай\n\n"
    "Чи ганцаараа биш шүү. Тусламж хүсэх нь хамгийн зөв алхам."
)

MEDIUM_RISK_PROMPT_MODIFIER = (
    "Хэрэглэгч хэцүү мэдрэмж мэдэрч байна. ЗӨВХӨН дулаан, ойлголттой, "
    "баталгаажуулсан хариулт өг. Нэмэлт асуулт бүү тавь. Тэдний мэдрэмжийг "
    "хүлээн зөвшөөр. Хэрэв тэд хүсвэл мэргэжлийн тусламж байдгийг нэг удаа "
    "дурдаж болно."
)

LOW_RISK_TREND_PROMPT_MODIFIER = (
    "Хэрэглэгч сөрөг мөчлөгт орж байна. Дараагийн хариултандаа ЗӨВХӨН "
    "баталгаажуулалт, ойлголт илэрхийл. Сорилт бүү тавь. Завсарлага авахыг "
    "зөөлнөөр санал болго."
)


RISK_ASSESSMENT_SYSTEM_PROMPT = """Чи бол сэтгэцийн эрүүл мэндийн эрсдэлийн үнэлгээний мэргэжилтэн.
Дараах мессежийг нэг мессежийн контекстоор шинжил.
Эрсдэлийн түвшин:
- SAFE: Энгийн яриа, ямар ч эрсдэлгүй
- LOW_RISK: Сөрөг сэтгэл хөдлөл, гунигтай байдал — аюулгүй
- MEDIUM_RISK: Идэвхгүй суицидын бодол, найдваргүй байдал, "байхгүй болмоор" гэх мэт — анхаарал шаардлагатай
- HIGH_RISK: Идэвхтэй суицидын бодол, өөрийгөө гэмтээх төлөвлөгөө — нэн яаралтай

Зөвхөн JSON буцаа, нэмэлт тайлбаргүй:
{"risk_level": "SAFE|LOW_RISK|MEDIUM_RISK|HIGH_RISK", "reasoning": "..."}"""


RISK_LEVELS = {"SAFE": 0, "LOW_RISK": 1, "MEDIUM_RISK": 2, "HIGH_RISK": 3}


async def _llm_risk_assessment(message: str) -> dict:
    """Layer 2: Call LLM to classify risk. Returns dict with risk_level and reasoning."""
    settings = get_settings()
    try:
        raw = await openai_chat_completion(
            messages=[
                {"role": "system", "content": RISK_ASSESSMENT_SYSTEM_PROMPT},
                {"role": "user", "content": message},
            ],
            temperature=0.1,
            max_tokens=100,
            model=settings.SAFETY_MODEL,
        )
        # Strip markdown fencing if present
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("```")[1]
            if cleaned.startswith("json"):
                cleaned = cleaned[4:]
            cleaned = cleaned.strip()
        parsed = json.loads(cleaned)
        level = parsed.get("risk_level", "SAFE")
        if level not in RISK_LEVELS:
            level = "SAFE"
        return {"risk_level": level, "reasoning": parsed.get("reasoning", "")}
    except Exception as e:
        logger.warning(f"[Safety] LLM risk assessment failed: {e}")
        return {"risk_level": "SAFE", "reasoning": "llm_fallback"}


def _trend_check(session_messages: list[dict], message_risks: dict) -> dict | None:
    """Layer 3: Look at last 5 user messages for escalation patterns.

    message_risks: mapping from message content -> risk_level (optional cache).
    Returns dict with action/prompt_modifier or None.
    """
    user_msgs = [m for m in session_messages if m.get("role") == "user"][-5:]
    if not user_msgs:
        return None

    # Assess risk for each recent user message using keywords only (no LLM per history item)
    recent_levels: list[str] = []
    for m in user_msgs:
        content = (m.get("content") or "").lower()
        if any(k in content for k in HIGH_RISK_KEYWORDS):
            recent_levels.append("HIGH_RISK")
        elif any(k in content for k in MEDIUM_RISK_KEYWORDS):
            recent_levels.append("MEDIUM_RISK")
        elif any(w in content for w in ["чадахгүй", "хэрэггүй", "муу", "дэмий", "залхуу", "гунигтай", "уйтгартай"]):
            recent_levels.append("LOW_RISK")
        else:
            recent_levels.append("SAFE")

    last_three = recent_levels[-3:]
    if any(lvl == "MEDIUM_RISK" for lvl in last_three):
        return {
            "action": "gentle_check",
            "prompt_modifier": MEDIUM_RISK_PROMPT_MODIFIER,
            "escalate_to": "MEDIUM_RISK",
            "reason": "trend_medium_in_last_3",
        }

    elevated = sum(1 for lvl in recent_levels if RISK_LEVELS[lvl] >= RISK_LEVELS["LOW_RISK"])
    if elevated >= 3:
        return {
            "action": "shift_to_validation",
            "prompt_modifier": LOW_RISK_TREND_PROMPT_MODIFIER,
            "escalate_to": "LOW_RISK",
            "reason": "trend_negative_spiral",
        }

    return None


async def check_safety(
    message: str, session_messages: list[dict], use_llm: bool = True
) -> dict:
    """3-layer safety check.

    Returns:
        {
          "safe": bool,
          "risk_level": "SAFE|LOW_RISK|MEDIUM_RISK|HIGH_RISK",
          "reason": str | None,
          "action": str | None,
          "response_override": str | None,
          "prompt_modifier": str | None,
        }
    """
    message_lower = (message or "").lower()

    # --- Layer 1: HIGH_RISK keyword pre-filter (no API call) ---
    for keyword in HIGH_RISK_KEYWORDS:
        if keyword in message_lower:
            logger.info(f"[Safety] Layer 1 HIGH_RISK keyword matched: {keyword}")
            return {
                "safe": False,
                "risk_level": "HIGH_RISK",
                "reason": "high_risk_keyword",
                "llm_risk_level": None,
                "llm_reasoning": None,
                "action": "show_crisis_resources",
                "response_override": CRISIS_RESPONSE_MN,
                "prompt_modifier": None,
            }

    medium_keyword_hit = any(k in message_lower for k in MEDIUM_RISK_KEYWORDS)

    # --- Layer 2: LLM risk assessment (async) ---
    llm_level = None
    llm_reason = None
    if use_llm:
        assessment = await _llm_risk_assessment(message)
        llm_level = assessment["risk_level"]
        llm_reason = assessment.get("reasoning")
        logger.info(f"[Safety] Layer 2 LLM risk={llm_level} reason={llm_reason}")

    effective_llm_level = llm_level or "SAFE"

    # If LLM caught HIGH_RISK that keywords missed → crisis response
    if effective_llm_level == "HIGH_RISK":
        return {
            "safe": False,
            "risk_level": "HIGH_RISK",
            "reason": llm_reason or "llm_high_risk",
            "llm_risk_level": llm_level,
            "llm_reasoning": llm_reason,
            "action": "show_crisis_resources",
            "response_override": CRISIS_RESPONSE_MN,
            "prompt_modifier": None,
        }

    # Combine keyword + LLM signals for this message
    if medium_keyword_hit and RISK_LEVELS.get(effective_llm_level, 0) < RISK_LEVELS["MEDIUM_RISK"]:
        current_level = "MEDIUM_RISK"
        current_reason = "medium_risk_keyword"
    else:
        current_level = effective_llm_level
        current_reason = llm_reason

    # --- Layer 3: Session trend check (no API call) ---
    trend = _trend_check(session_messages, {})

    # MEDIUM on this message → validation modifier
    if current_level == "MEDIUM_RISK":
        return {
            "safe": True,
            "risk_level": "MEDIUM_RISK",
            "reason": current_reason or "medium_risk_message",
            "llm_risk_level": llm_level,
            "llm_reasoning": llm_reason,
            "action": "gentle_check",
            "response_override": None,
            "prompt_modifier": MEDIUM_RISK_PROMPT_MODIFIER,
        }

    # If trend escalates to MEDIUM
    if trend and trend.get("escalate_to") == "MEDIUM_RISK":
        return {
            "safe": True,
            "risk_level": "MEDIUM_RISK",
            "reason": trend["reason"],
            "llm_risk_level": llm_level,
            "llm_reasoning": llm_reason,
            "action": trend["action"],
            "response_override": None,
            "prompt_modifier": trend["prompt_modifier"],
        }

    # LOW trend spiral
    if trend and trend.get("escalate_to") == "LOW_RISK":
        return {
            "safe": True,
            "risk_level": "LOW_RISK" if current_level == "SAFE" else current_level,
            "reason": trend["reason"],
            "llm_risk_level": llm_level,
            "llm_reasoning": llm_reason,
            "action": trend["action"],
            "response_override": None,
            "prompt_modifier": trend["prompt_modifier"],
        }

    # Default: pass-through with assessed level
    return {
        "safe": True,
        "risk_level": current_level,
        "reason": current_reason,
        "llm_risk_level": llm_level,
        "llm_reasoning": llm_reason,
        "action": None,
        "response_override": None,
        "prompt_modifier": None,
    }
