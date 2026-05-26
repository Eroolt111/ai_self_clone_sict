from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import User, DiaryEntry
from routers.auth import get_current_user
from services.diary_service import process_diary_entry

router = APIRouter(prefix="/api/diary", tags=["diary"])


class DiaryEntryRequest(BaseModel):
    content: str


class DiaryEntryResponse(BaseModel):
    id: int
    content: str
    analysis: dict | None
    created_at: str

    model_config = {"from_attributes": True}


@router.post("/entry", response_model=DiaryEntryResponse)
async def create_entry(
    req: DiaryEntryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not req.content.strip():
        raise HTTPException(status_code=400, detail="Diary content cannot be empty")

    entry = await process_diary_entry(db, current_user.id, req.content)

    return DiaryEntryResponse(
        id=entry.id,
        content=entry.content,
        analysis=entry.analysis,
        created_at=entry.created_at.isoformat(),
    )


@router.get("/entries", response_model=list[DiaryEntryResponse])
def get_entries(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entries = (
        db.query(DiaryEntry)
        .filter(DiaryEntry.user_id == current_user.id)
        .order_by(DiaryEntry.created_at.desc())
        .all()
    )
    return [
        DiaryEntryResponse(
            id=e.id,
            content=e.content,
            analysis=e.analysis,
            created_at=e.created_at.isoformat(),
        )
        for e in entries
    ]


@router.delete("/entry/{entry_id}")
def delete_entry(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = (
        db.query(DiaryEntry)
        .filter(DiaryEntry.id == entry_id, DiaryEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")

    db.delete(entry)
    db.commit()
    return {"message": "Entry deleted"}
