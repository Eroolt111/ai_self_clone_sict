import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import init_db
from routers import auth, friend_chat, diary, clone_chat, admin, baseline_chat, survey

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("ai_clone")
logger.setLevel(logging.INFO)

settings = get_settings()

app = FastAPI(title="AI Self-Clone Mental Health Support")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(friend_chat.router)
app.include_router(diary.router)
app.include_router(clone_chat.router)
app.include_router(baseline_chat.router)
app.include_router(survey.router)
app.include_router(admin.router)


@app.on_event("startup")
def on_startup():
    init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}
