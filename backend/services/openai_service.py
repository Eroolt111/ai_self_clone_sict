import logging

from openai import AsyncOpenAI
from config import get_settings

logger = logging.getLogger("ai_clone")

settings = get_settings()

# --- Initialize clients based on LLM_BACKEND ---

LLM_BACKEND = settings.LLM_BACKEND.lower()
logger.info(f"[LLM] Backend: {LLM_BACKEND}")

claude_client = None
egune_client = None

if settings.EGUNE_API_KEY:
    from egune import AsyncEgune as _AsyncEgune
    egune_client = _AsyncEgune(api_key=settings.EGUNE_API_KEY)
    logger.info("[LLM] Egune client initialized (per-feature override enabled)")

if LLM_BACKEND == "egune":
    if egune_client is None:
        from egune import AsyncEgune as _AsyncEgune
        egune_client = _AsyncEgune(api_key=settings.EGUNE_API_KEY)
    llm_client = egune_client
    DEFAULT_MODEL = settings.EGUNE_MODEL
    USE_MAX_COMPLETION_TOKENS = False
    logger.info(f"[LLM] Using Egune, model={DEFAULT_MODEL}")
elif LLM_BACKEND == "gemini":
    llm_client = AsyncOpenAI(
        api_key=settings.GEMINI_API_KEY,
        base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
    )
    DEFAULT_MODEL = settings.GEMINI_MODEL
    USE_MAX_COMPLETION_TOKENS = False
    logger.info(f"[LLM] Using Gemini, model={DEFAULT_MODEL}")
elif LLM_BACKEND == "claude":
    from anthropic import AsyncAnthropic
    claude_client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
    llm_client = None
    DEFAULT_MODEL = settings.CLAUDE_MODEL
    USE_MAX_COMPLETION_TOKENS = False
    logger.info(f"[LLM] Using Claude, model={DEFAULT_MODEL}")
else:
    llm_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    DEFAULT_MODEL = "gpt-4.1"
    USE_MAX_COMPLETION_TOKENS = True
    logger.info(f"[LLM] Using OpenAI, model={DEFAULT_MODEL}")

openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None

openrouter_client = (
    AsyncOpenAI(api_key=settings.OPENROUTER_API_KEY, base_url=settings.OPENROUTER_BASE_URL)
    if settings.OPENROUTER_API_KEY
    else None
)
if openrouter_client:
    logger.info(
        f"[LLM] OpenRouter client initialized (reasoning={'on' if settings.OPENROUTER_REASONING else 'off'})"
    )


def _is_openai_model(model: str) -> bool:
    """Check if a model name belongs to OpenAI (not Claude/Gemini/Egune/OpenRouter)."""
    return model.startswith(("gpt-", "o1", "o3", "o4"))


def _is_egune_model(model: str) -> bool:
    """Check if a model name belongs to Egune."""
    return model.startswith("egune")


def _is_openrouter_model(model: str) -> bool:
    """OpenRouter models use `provider/model` format, e.g. google/gemini-3.1-pro-preview."""
    return "/" in model


def _openrouter_extra_body() -> dict:
    if settings.OPENROUTER_REASONING:
        return {
            "reasoning": {
                "enabled": True,
                "max_tokens": settings.OPENROUTER_REASONING_MAX_TOKENS,
            }
        }
    return {"reasoning": {"enabled": False}}


def _openrouter_max_tokens(max_tokens: int) -> int:
    """Floor the total budget for OpenRouter calls — it covers reasoning + answer."""
    return max(max_tokens, settings.OPENROUTER_MAX_TOKENS)


def resolve_model(feature_model: str) -> str:
    """Resolve a per-feature model override, falling back to DEFAULT_MODEL."""
    return feature_model if feature_model else DEFAULT_MODEL


def _split_system_and_messages(messages: list[dict]) -> tuple[str, list[dict]]:
    """Extract system prompt from messages list (for Claude API)."""
    system = ""
    chat_messages = []
    for msg in messages:
        if msg["role"] == "system":
            system = msg["content"]
        else:
            chat_messages.append({"role": msg["role"], "content": msg["content"]})
    return system, chat_messages


def _build_params(model, messages, temperature, max_tokens, stream=False):
    """Build API params, using the correct token limit key per backend."""
    params = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
    }
    if USE_MAX_COMPLETION_TOKENS:
        params["max_completion_tokens"] = max_tokens
    else:
        params["max_tokens"] = max_tokens
    if stream:
        params["stream"] = True
    return params


async def chat_completion(
    messages: list[dict],
    temperature: float = 0.6,
    max_tokens: int = 300,
    model: str | None = None,
) -> str:
    model = model or DEFAULT_MODEL
    logger.info(f"[LLM] backend={LLM_BACKEND} model={model} temp={temperature} max_tokens={max_tokens}")
    logger.info(f"[LLM] System prompt:\n{messages[0]['content']}")
    logger.info(f"[LLM] Total messages: {len(messages)}")
    for i, msg in enumerate(messages[1:], 1):
        logger.info(f"[LLM] Message [{i}] {msg['role']}: {msg['content']}")

    # Route to correct client based on model name
    if _is_openrouter_model(model):
        if openrouter_client is None:
            raise RuntimeError("OPENROUTER_API_KEY required for model: " + model)
        response = await openrouter_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=_openrouter_max_tokens(max_tokens),
            extra_body=_openrouter_extra_body(),
        )
        result = response.choices[0].message.content
    elif _is_openai_model(model):
        # Use OpenAI client directly
        if not openai_client:
            raise RuntimeError("OpenAI API key required for model: " + model)
        response = await openai_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_completion_tokens=max_tokens,
        )
        result = response.choices[0].message.content
    elif _is_egune_model(model):
        if egune_client is None:
            raise RuntimeError("EGUNE_API_KEY required for model: " + model)
        response = await egune_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        result = response.choices[0].message.content
    elif claude_client and model.startswith("claude"):
        system, chat_messages = _split_system_and_messages(messages)
        response = await claude_client.messages.create(
            model=model,
            system=system,
            messages=chat_messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        result = response.content[0].text
    else:
        # Gemini, Egune, or default OpenAI backend
        params = _build_params(model, messages, temperature, max_tokens)
        response = await llm_client.chat.completions.create(**params)
        result = response.choices[0].message.content

    logger.info(f"[LLM] Response:\n{result}")
    return result


async def chat_completion_stream(
    messages: list[dict],
    temperature: float = 0.8,
    max_tokens: int = 300,
    model: str | None = None,
):
    model = model or DEFAULT_MODEL
    logger.info(f"[LLM Stream] backend={LLM_BACKEND} model={model} temp={temperature} max_tokens={max_tokens}")
    logger.info(f"[LLM Stream] System prompt:\n{messages[0]['content']}")
    logger.info(f"[LLM Stream] Total messages: {len(messages)}")
    for i, msg in enumerate(messages[1:], 1):
        logger.info(f"[LLM Stream] Message [{i}] {msg['role']}: {msg['content']}")

    # Route to correct client based on model name
    if _is_openrouter_model(model):
        if openrouter_client is None:
            raise RuntimeError("OPENROUTER_API_KEY required for model: " + model)
        stream = await openrouter_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=_openrouter_max_tokens(max_tokens),
            stream=True,
            extra_body=_openrouter_extra_body(),
        )
        async for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta
            # Reasoning tokens arrive on delta.reasoning (or reasoning_content) —
            # skip them for the user-facing stream and only yield the answer.
            if getattr(delta, "content", None):
                yield delta.content
    elif _is_openai_model(model):
        if not openai_client:
            raise RuntimeError("OpenAI API key required for model: " + model)
        stream = await openai_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_completion_tokens=max_tokens,
            stream=True,
        )
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content is not None:
                yield chunk.choices[0].delta.content
    elif _is_egune_model(model):
        if egune_client is None:
            raise RuntimeError("EGUNE_API_KEY required for model: " + model)
        stream = await egune_client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
        )
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta and chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content
    elif claude_client and model.startswith("claude"):
        system, chat_messages = _split_system_and_messages(messages)
        async with claude_client.messages.stream(
            model=model,
            system=system,
            messages=chat_messages,
            temperature=temperature,
            max_tokens=max_tokens,
        ) as stream:
            async for text in stream.text_stream:
                yield text
    else:
        params = _build_params(model, messages, temperature, max_tokens, stream=True)
        stream = await llm_client.chat.completions.create(**params)
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content is not None:
                yield chunk.choices[0].delta.content


async def openai_chat_completion(
    messages: list[dict],
    temperature: float = 0.6,
    max_tokens: int = 300,
    model: str = " ",
) -> str:
    """Chat completion that always uses OpenAI, regardless of LLM_BACKEND setting."""
    if not openai_client:
        raise RuntimeError("OpenAI API key required for openai_chat_completion")
    logger.info(f"[LLM-OpenAI] model={model} temp={temperature} max_tokens={max_tokens}")
    response = await openai_client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        max_completion_tokens=max_tokens,
    )
    result = response.choices[0].message.content
    logger.info(f"[LLM-OpenAI] Response:\n{result}")
    return result


async def create_embedding(text: str) -> list[float]:
    """Embeddings always use OpenAI (Egune/Claude don't have embeddings)."""
    if not openai_client:
        raise RuntimeError("OpenAI API key required for embeddings")
    response = await openai_client.embeddings.create(
        model="text-embedding-3-small",
        input=text,
    )
    return response.data[0].embedding
