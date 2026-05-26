from sqlalchemy import Column, Integer, String, Text, Boolean, Float, DateTime, ForeignKey, JSON
from sqlalchemy.ext.mutable import MutableList
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector
from datetime import datetime, timezone

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    k6_score = Column(Integer)
    k6_responses = Column(JSON)
    is_eligible = Column(Boolean, default=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    friend_chats = relationship("FriendChatLog", back_populates="user")
    diary_entries = relationship("DiaryEntry", back_populates="user")
    clone_sessions = relationship("CloneSession", back_populates="user")


class FriendChatLog(Base):
    __tablename__ = "friend_chat_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    messages = Column(JSON, nullable=False, default=list)
    user_message_count = Column(Integer, default=0)
    is_complete = Column(Boolean, default=False)
    ssp_result = Column(JSON)
    user_profile = Column(JSON)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="friend_chats")


class DiaryEntry(Base):
    __tablename__ = "diary_entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    analysis = Column(JSON)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="diary_entries")
    chunks = relationship("DiaryChunk", back_populates="entry", cascade="all, delete-orphan")


class DiaryChunk(Base):
    __tablename__ = "diary_chunks"

    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("diary_entries.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(Vector(1536))
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    entry = relationship("DiaryEntry", back_populates="chunks")


class CloneSession(Base):
    __tablename__ = "clone_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    clone_prompt_used = Column(Text)
    has_diary_data = Column(Boolean, default=False)
    safety_flags = Column(MutableList.as_mutable(JSON), default=list)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="clone_sessions")
    messages = relationship("CloneMessage", back_populates="session", order_by="CloneMessage.created_at")


class CloneMessage(Base):
    __tablename__ = "clone_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("clone_sessions.id"), nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    sentiment_score = Column(Float)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    session = relationship("CloneSession", back_populates="messages")


class BaselineSession(Base):
    __tablename__ = "baseline_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_baseline = Column(Boolean, default=True)
    safety_flags = Column(MutableList.as_mutable(JSON), default=list)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    messages = relationship(
        "BaselineMessage", back_populates="session", order_by="BaselineMessage.created_at"
    )


class BaselineMessage(Base):
    __tablename__ = "baseline_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("baseline_sessions.id"), nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    session = relationship("BaselineSession", back_populates="messages")


class SurveyResponse(Base):
    __tablename__ = "survey_responses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    arm = Column(String(20))  # "A" baseline, "B" clone, "C" clone+diary, etc.
    tweets = Column(JSON)  # section 1 — engagement scores
    cmots = Column(JSON)  # section 2 — motivation scores
    utaut = Column(JSON)  # section 3 — technology acceptance
    believability = Column(JSON)  # section 4 — clone groups only
    open_answers = Column(JSON)  # section 5 — free text
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
