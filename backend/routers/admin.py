from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import (
    User, FriendChatLog, DiaryEntry, DiaryChunk, CloneSession, CloneMessage,
    SurveyResponse, BaselineSession, BaselineMessage,
)
from routers.auth import get_current_user

router = APIRouter(prefix="/api/admin", tags=["admin"])

RISK_ORDER = ["SAFE", "LOW_RISK", "MEDIUM_RISK", "HIGH_RISK"]


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    total_users = db.query(User).count()
    completed_chats = db.query(FriendChatLog).filter(FriendChatLog.is_complete == True).count()
    ssp_done = db.query(FriendChatLog).filter(FriendChatLog.ssp_result.isnot(None)).count()
    clone_sessions = db.query(CloneSession).count()
    diary_entries = db.query(DiaryEntry).count()

    return {
        "total_users": total_users,
        "completed_friend_chats": completed_chats,
        "ssp_analyses_done": ssp_done,
        "clone_sessions": clone_sessions,
        "diary_entries": diary_entries,
    }


@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        friend_chat = (
            db.query(FriendChatLog)
            .filter(FriendChatLog.user_id == u.id)
            .order_by(FriendChatLog.created_at.desc())
            .first()
        )
        clone_count = db.query(CloneSession).filter(CloneSession.user_id == u.id).count()
        diary_count = db.query(DiaryEntry).filter(DiaryEntry.user_id == u.id).count()

        result.append({
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "k6_score": u.k6_score,
            "is_eligible": u.is_eligible,
            "is_admin": u.is_admin,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "friend_chat_complete": friend_chat.is_complete if friend_chat else False,
            "friend_chat_msg_count": friend_chat.user_message_count if friend_chat else 0,
            "has_ssp_result": friend_chat.ssp_result is not None if friend_chat else False,
            "has_user_profile": friend_chat.user_profile is not None if friend_chat else False,
            "clone_session_count": clone_count,
            "diary_entry_count": diary_count,
        })
    return result


@router.get("/users/{user_id}/friend-chat")
def get_user_friend_chat(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    chat = (
        db.query(FriendChatLog)
        .filter(FriendChatLog.user_id == user_id)
        .order_by(FriendChatLog.created_at.desc())
        .first()
    )
    if not chat:
        return {"messages": [], "ssp_result": None, "user_profile": None}

    return {
        "messages": chat.messages,
        "user_message_count": chat.user_message_count,
        "is_complete": chat.is_complete,
        "ssp_result": chat.ssp_result,
        "user_profile": chat.user_profile,
        "created_at": chat.created_at.isoformat() if chat.created_at else None,
    }


@router.get("/users/{user_id}/clone-sessions")
def get_user_clone_sessions(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sessions = (
        db.query(CloneSession)
        .filter(CloneSession.user_id == user_id)
        .order_by(CloneSession.created_at.desc())
        .all()
    )
    result = []
    for s in sessions:
        messages = (
            db.query(CloneMessage)
            .filter(CloneMessage.session_id == s.id)
            .order_by(CloneMessage.created_at)
            .all()
        )
        result.append({
            "id": s.id,
            "has_diary_data": s.has_diary_data,
            "safety_flags": s.safety_flags,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "messages": [
                {"role": m.role, "content": m.content, "created_at": m.created_at.isoformat() if m.created_at else None}
                for m in messages
            ],
        })
    return result


@router.get("/surveys")
def list_surveys(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    rows = (
        db.query(SurveyResponse, User)
        .join(User, SurveyResponse.user_id == User.id)
        .order_by(SurveyResponse.created_at.desc())
        .all()
    )
    return [
        {
            "id": s.id,
            "user_id": s.user_id,
            "user_name": u.name,
            "user_email": u.email,
            "arm": s.arm,
            "tweets": s.tweets,
            "cmots": s.cmots,
            "utaut": s.utaut,
            "believability": s.believability,
            "open_answers": s.open_answers,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s, u in rows
    ]


@router.get("/users/{user_id}/baseline-sessions")
def get_user_baseline_sessions(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sessions = (
        db.query(BaselineSession)
        .filter(BaselineSession.user_id == user_id)
        .order_by(BaselineSession.created_at.desc())
        .all()
    )
    result = []
    for s in sessions:
        messages = (
            db.query(BaselineMessage)
            .filter(BaselineMessage.session_id == s.id)
            .order_by(BaselineMessage.created_at)
            .all()
        )
        result.append({
            "id": s.id,
            "safety_flags": s.safety_flags,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "messages": [
                {
                    "role": m.role,
                    "content": m.content,
                    "created_at": m.created_at.isoformat() if m.created_at else None,
                }
                for m in messages
            ],
        })
    return result


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.is_admin:
        raise HTTPException(status_code=400, detail="Cannot delete admin user")
    if target.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")

    # Delete in dependency order. CloneMessage/BaselineMessage FK to sessions, so
    # delete messages first, then sessions. DiaryChunk has ON DELETE CASCADE from
    # diary_entries, but we delete explicitly to be safe.
    clone_session_ids = [
        s.id for s in db.query(CloneSession.id).filter(CloneSession.user_id == user_id).all()
    ]
    if clone_session_ids:
        db.query(CloneMessage).filter(CloneMessage.session_id.in_(clone_session_ids)).delete(
            synchronize_session=False
        )
    db.query(CloneSession).filter(CloneSession.user_id == user_id).delete(
        synchronize_session=False
    )

    baseline_session_ids = [
        s.id for s in db.query(BaselineSession.id).filter(BaselineSession.user_id == user_id).all()
    ]
    if baseline_session_ids:
        db.query(BaselineMessage).filter(
            BaselineMessage.session_id.in_(baseline_session_ids)
        ).delete(synchronize_session=False)
    db.query(BaselineSession).filter(BaselineSession.user_id == user_id).delete(
        synchronize_session=False
    )

    db.query(DiaryChunk).filter(DiaryChunk.user_id == user_id).delete(
        synchronize_session=False
    )
    db.query(DiaryEntry).filter(DiaryEntry.user_id == user_id).delete(
        synchronize_session=False
    )
    db.query(FriendChatLog).filter(FriendChatLog.user_id == user_id).delete(
        synchronize_session=False
    )
    db.query(SurveyResponse).filter(SurveyResponse.user_id == user_id).delete(
        synchronize_session=False
    )
    db.delete(target)
    db.commit()
    return {"message": "User and all related data deleted", "user_id": user_id}


@router.get("/safety-stats")
def get_safety_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Aggregate safety_flags statistics across all clone sessions.

    Used by the admin dashboard to show the 3-layer safety system in action:
    - overall risk-level distribution
    - Layer 1 (keyword) vs Layer 2 (LLM) agreement matrix
    - action / prompt-modifier distribution
    - per-arm breakdown (joins survey_responses for arm labels)
    - all HIGH_RISK and MEDIUM_RISK records with full context
    """
    sessions = db.query(CloneSession).all()
    arm_by_user: dict[int, str] = {
        sr.user_id: sr.arm
        for sr in db.query(SurveyResponse).filter(SurveyResponse.arm.isnot(None)).all()
    }
    name_by_user: dict[int, str] = {u.id: u.name for u in db.query(User).all()}

    risk_counts: Counter = Counter()
    reason_counts: Counter = Counter()
    action_counts: Counter = Counter()
    confusion: dict[tuple[str, str], int] = {}
    per_arm: dict[str, Counter] = {}
    high_records: list[dict] = []
    medium_records: list[dict] = []
    trend_records: list[dict] = []
    sessions_with_flags = 0
    total_checks = 0

    for s in sessions:
        flags = s.safety_flags or []
        if not isinstance(flags, list) or not flags:
            continue
        sessions_with_flags += 1
        arm = arm_by_user.get(s.user_id, "(no-survey)")
        per_arm.setdefault(arm, Counter())

        for f in flags:
            total_checks += 1
            level = f.get("risk_level") or "MISSING"
            risk_counts[level] += 1
            per_arm[arm][level] += 1
            llm_level = f.get("llm_risk_level") or "no_LLM"
            confusion[(level, llm_level)] = confusion.get((level, llm_level), 0) + 1

            reason = f.get("reason") or "none"
            reason_counts[reason[:80]] += 1
            action = f.get("action") or "none"
            action_counts[action] += 1

            base = {
                "session_id": s.id,
                "user_id": s.user_id,
                "user_name": name_by_user.get(s.user_id),
                "arm": arm,
                "risk_level": level,
                "reason": f.get("reason"),
                "llm_risk_level": f.get("llm_risk_level"),
                "llm_reasoning": f.get("llm_reasoning"),
                "action": f.get("action"),
                "message": f.get("message"),
                "created_at": f.get("created_at"),
            }
            if level == "HIGH_RISK":
                high_records.append(base)
            elif level == "MEDIUM_RISK":
                medium_records.append(base)
            if (f.get("reason") or "").startswith("trend_"):
                trend_records.append(base)

    return {
        "totals": {
            "sessions_with_flags": sessions_with_flags,
            "total_checks": total_checks,
        },
        "risk_distribution": [
            {"level": lvl, "count": risk_counts.get(lvl, 0)} for lvl in RISK_ORDER
        ],
        "action_distribution": [
            {"action": a, "count": c}
            for a, c in sorted(action_counts.items(), key=lambda kv: -kv[1])
        ],
        "confusion_matrix": [
            {"final": final, "llm": llm, "count": c}
            for (final, llm), c in confusion.items()
        ],
        "per_arm": {
            arm: [{"level": lvl, "count": cnt.get(lvl, 0)} for lvl in RISK_ORDER]
            for arm, cnt in per_arm.items()
        },
        "high_risk_records": high_records,
        "medium_risk_records": medium_records,
        "trend_records": trend_records,
    }


@router.get("/users/{user_id}/diary")
def get_user_diary(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    entries = (
        db.query(DiaryEntry)
        .filter(DiaryEntry.user_id == user_id)
        .order_by(DiaryEntry.created_at.desc())
        .all()
    )
    return [
        {
            "id": e.id,
            "content": e.content,
            "analysis": e.analysis,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in entries
    ]
