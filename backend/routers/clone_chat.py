import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sse_starlette.sse import EventSourceResponse

from database import get_db
from models import User, CloneSession, CloneMessage
from routers.auth import get_current_user
from services.clone_service import (
    start_clone_session,
    handle_clone_message_stream,
)

router = APIRouter(prefix="/api/clone-chat", tags=["clone-chat"])


class MessageRequest(BaseModel):
    message: str
    session_id: int


class StartResponse(BaseModel):
    session_id: int
    opening_message: str


class MessageItem(BaseModel):
    id: int
    role: str
    content: str
    created_at: str

    model_config = {"from_attributes": True}


class SessionItem(BaseModel):
    id: int
    has_diary_data: bool
    created_at: str

    model_config = {"from_attributes": True}


@router.post("/start", response_model=StartResponse)
async def start_session(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.is_eligible:
        raise HTTPException(status_code=403, detail="User is not eligible")

    try:
        session = await start_clone_session(db, current_user.id, current_user.name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    opening = (
        db.query(CloneMessage)
        .filter(CloneMessage.session_id == session.id)
        .first()
    )

    return StartResponse(
        session_id=session.id,
        opening_message=opening.content if opening else "",
    )


@router.post("/message/stream")
async def send_message_stream(
    req: MessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = (
        db.query(CloneSession)
        .filter(CloneSession.id == req.session_id, CloneSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    async def event_generator():
        async for chunk in handle_clone_message_stream(
            db, session, req.message, current_user.id, current_user.name
        ):
            yield {"data": json.dumps({"content": chunk})}
        yield {"data": json.dumps({"done": True})}

    return EventSourceResponse(event_generator())


@router.get("/sessions", response_model=list[SessionItem])
def get_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = (
        db.query(CloneSession)
        .filter(CloneSession.user_id == current_user.id)
        .order_by(CloneSession.created_at.desc())
        .all()
    )
    return [
        SessionItem(
            id=s.id,
            has_diary_data=s.has_diary_data,
            created_at=s.created_at.isoformat(),
        )
        for s in sessions
    ]


@router.get("/session/{session_id}", response_model=list[MessageItem])
def get_session_messages(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = (
        db.query(CloneSession)
        .filter(CloneSession.id == session_id, CloneSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = (
        db.query(CloneMessage)
        .filter(CloneMessage.session_id == session_id)
        .order_by(CloneMessage.created_at)
        .all()
    )
    return [
        MessageItem(
            id=m.id,
            role=m.role,
            content=m.content,
            created_at=m.created_at.isoformat(),
        )
        for m in messages
    ]
