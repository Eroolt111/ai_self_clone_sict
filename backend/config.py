from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/ai_self_clone"
    OPENAI_API_KEY: str = ""
    JWT_SECRET: str = "change-this-secret-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_HOURS: int = 24
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    # LLM backend: "openai", "gemini", "claude", or "egune"
    LLM_BACKEND: str = "openai"
    EGUNE_API_KEY: str = ""
    EGUNE_MODEL: str = "egune1-14b"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    ANTHROPIC_API_KEY: str = ""
    CLAUDE_MODEL: str = "claude-opus-4-6"
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_REASONING: bool = False  # Pass {reasoning: {enabled: True}} for OpenRouter models
    # OpenRouter max_tokens is the TOTAL budget (reasoning + answer). Floor it so the answer
    # has headroom after the model spends tokens on internal thinking.
    OPENROUTER_MAX_TOKENS: int = 1200
    # Cap the reasoning portion so the rest of the budget is reserved for the answer.
    OPENROUTER_REASONING_MAX_TOKENS: int = 800

    # Per-feature model overrides (leave empty to use LLM_BACKEND default)
    FRIEND_CHAT_MODEL: str = ""
    SSP_MODEL: str = ""
    PROFILING_MODEL: str = ""
    CLONE_CHAT_MODEL: str = ""
    DIARY_MODEL: str = "gpt-4.1"  # always OpenAI
    SAFETY_MODEL: str = "gpt-4.1-mini"  # Fast model for safety checks

    model_config = {"env_file": ".env", "extra": "ignore"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
