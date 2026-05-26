from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import User, SurveyResponse
from routers.auth import get_current_user

router = APIRouter(prefix="/api/survey", tags=["survey"])


class SubmitRequest(BaseModel):
    arm: str | None = None
    tweets: dict[str, Any] | None = None
    cmots: dict[str, Any] | None = None
    utaut: dict[str, Any] | None = None
    believability: dict[str, Any] | None = None
    open_answers: dict[str, Any] | None = None


class SurveyItem(BaseModel):
    id: int
    arm: str | None
    tweets: dict[str, Any] | None
    cmots: dict[str, Any] | None
    utaut: dict[str, Any] | None
    believability: dict[str, Any] | None
    open_answers: dict[str, Any] | None
    created_at: str


@router.post("/submit", response_model=SurveyItem)
def submit_survey(
    req: SubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = SurveyResponse(
        user_id=current_user.id,
        arm=req.arm,
        tweets=req.tweets,
        cmots=req.cmots,
        utaut=req.utaut,
        believability=req.believability,
        open_answers=req.open_answers,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return SurveyItem(
        id=entry.id,
        arm=entry.arm,
        tweets=entry.tweets,
        cmots=entry.cmots,
        utaut=entry.utaut,
        believability=entry.believability,
        open_answers=entry.open_answers,
        created_at=entry.created_at.isoformat(),
    )


@router.get("/mine", response_model=list[SurveyItem])
def my_surveys(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(SurveyResponse)
        .filter(SurveyResponse.user_id == current_user.id)
        .order_by(SurveyResponse.created_at.desc())
        .all()
    )
    return [
        SurveyItem(
            id=r.id,
            arm=r.arm,
            tweets=r.tweets,
            cmots=r.cmots,
            utaut=r.utaut,
            believability=r.believability,
            open_answers=r.open_answers,
            created_at=r.created_at.isoformat(),
        )
        for r in rows
    ]
