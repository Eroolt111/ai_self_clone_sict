import json
import logging
import re

from sqlalchemy import text
from sqlalchemy.orm import Session

from models import DiaryEntry, DiaryChunk
from services.openai_service import openai_chat_completion, create_embedding
from config import get_settings
from prompts.diary_analysis import build_diary_analysis_messages

logger = logging.getLogger("ai_clone")

# --- Chunking ---

# Sentence boundaries: period, !, ?, …, or newline followed by optional whitespace
_SENTENCE_END = re.compile(r'(?<=[.!?…。])\s+|\n+')

# Minimum chunk size in characters — avoid tiny useless chunks
_MIN_CHUNK_CHARS = 100
# Max chunk size before force-splitting a paragraph into sentences
_MAX_PARAGRAPH_CHARS = 800


def _split_sentences(text: str) -> list[str]:
    """Split text into sentences, keeping each sentence intact."""
    parts = [s.strip() for s in _SENTENCE_END.split(text) if s.strip()]
    return parts


def _merge_small_chunks(chunks: list[str], min_chars: int = _MIN_CHUNK_CHARS) -> list[str]:
    """Merge chunks that are too small with their neighbor."""
    if not chunks:
        return chunks
    merged = [chunks[0]]
    for chunk in chunks[1:]:
        if len(merged[-1]) < min_chars:
            merged[-1] = merged[-1] + " " + chunk
        else:
            merged.append(chunk)
    # If the last chunk is too small, merge it back
    if len(merged) > 1 and len(merged[-1]) < min_chars:
        merged[-2] = merged[-2] + " " + merged[-1]
        merged.pop()
    return merged


def chunk_text(
    text: str,
    sentences_per_chunk: int = 5,
    overlap: int = 1,
) -> list[str]:
    """
    Split diary text into overlapping chunks.

    Strategy:
    1. Split by paragraphs (double newlines) first — natural topic boundaries
    2. If a paragraph is too long, split into sentence groups
    3. Add sentence overlap between chunks for context continuity
    4. Merge tiny chunks with neighbors
    """
    text = text.strip()
    if not text:
        return []

    # Step 1: Split into paragraphs
    paragraphs = [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]

    # Step 2: Process each paragraph
    all_chunks = []
    for para in paragraphs:
        if len(para) <= _MAX_PARAGRAPH_CHARS:
            # Paragraph is small enough — keep as one chunk
            all_chunks.append(para)
        else:
            # Paragraph is too long — split into overlapping sentence groups
            sentences = _split_sentences(para)
            if len(sentences) <= sentences_per_chunk:
                all_chunks.append(para)
            else:
                step = max(1, sentences_per_chunk - overlap)
                for i in range(0, len(sentences), step):
                    group = sentences[i:i + sentences_per_chunk]
                    if group:
                        all_chunks.append(" ".join(group))
                    # Stop if we've included the last sentence
                    if i + sentences_per_chunk >= len(sentences):
                        break

    # Step 3: Merge tiny chunks
    all_chunks = _merge_small_chunks(all_chunks)

    logger.info(
        f"[Diary] Chunked text: {len(paragraphs)} paragraphs → {len(all_chunks)} chunks "
        f"(overlap={overlap}, sens/chunk={sentences_per_chunk})"
    )
    return all_chunks


# --- JSON parsing ---

def _parse_llm_json(raw: str) -> dict:
    """Parse JSON from LLM response, handling markdown wrappers and truncation."""
    cleaned = raw.strip()

    # Strip markdown code block wrapper
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned
        if "```" in cleaned:
            cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Try to find a JSON object
    start = cleaned.find("{")
    if start == -1:
        logger.warning("[Diary] No JSON object found in LLM response")
        return {"error": "JSON parse failed", "raw_preview": raw[:200]}

    txt = cleaned[start:]
    open_braces = 0
    open_brackets = 0
    in_string = False
    escape_next = False

    for i, ch in enumerate(txt):
        if escape_next:
            escape_next = False
            continue
        if ch == "\\":
            escape_next = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            open_braces += 1
        elif ch == "}":
            open_braces -= 1
        elif ch == "[":
            open_brackets += 1
        elif ch == "]":
            open_brackets -= 1

        if open_braces == 0 and open_brackets == 0 and i > 0:
            try:
                return json.loads(txt[:i + 1])
            except json.JSONDecodeError:
                break

    # Last resort: close open structures
    repair = txt.rstrip().rstrip(",")
    repair += "]" * max(open_brackets, 0) + "}" * max(open_braces, 0)
    try:
        return json.loads(repair)
    except json.JSONDecodeError:
        logger.warning("[Diary] Could not repair truncated JSON")
        return {"error": "JSON parse failed (truncated)", "raw_preview": raw[:300]}


# --- Main processing ---

async def process_diary_entry(db: Session, user_id: int, diary_text: str) -> DiaryEntry:
    logger.info(f"[Diary] Processing diary entry for user_id={user_id}")

    # Step 1: Analyze self-talk patterns (on full text)
    messages = build_diary_analysis_messages(diary_text)
    analysis_raw = await openai_chat_completion(
        messages=messages,
        temperature=0.3,
        max_tokens=1500,
        model=get_settings().DIARY_MODEL,
    )
    analysis_json = _parse_llm_json(analysis_raw)

    logger.info(f"[Diary] Analysis: {json.dumps(analysis_json, ensure_ascii=False, indent=2)[:500]}")

    # Step 2: Store the full entry
    entry = DiaryEntry(
        user_id=user_id,
        content=diary_text,
        analysis=analysis_json,
    )
    db.add(entry)
    db.flush()  # get entry.id before creating chunks

    # Step 3: Chunk text and embed each chunk
    chunks = chunk_text(diary_text)
    chunk_count = 0
    for chunk_text_piece in chunks:
        try:
            embedding = await create_embedding(chunk_text_piece)
        except Exception as e:
            logger.warning(f"[Diary] Embedding failed for chunk: {e}")
            embedding = None

        db_chunk = DiaryChunk(
            entry_id=entry.id,
            user_id=user_id,
            content=chunk_text_piece,
            embedding=embedding,
        )
        db.add(db_chunk)
        chunk_count += 1

    db.commit()
    db.refresh(entry)
    logger.info(f"[Diary] Stored entry id={entry.id} with {chunk_count} chunks")

    return entry


# --- RAG retrieval ---

async def get_relevant_diary_context(
    db: Session, user_id: int, user_message: str, top_k: int = 5
) -> tuple[dict | None, str | None]:
    """Retrieve the most relevant diary chunks for a user message."""

    # Try vector similarity search on chunks
    try:
        query_embedding = await create_embedding(user_message)
        results = db.execute(
            text("""
                SELECT dc.content, de.analysis,
                       1 - (dc.embedding <=> CAST(:query_embedding AS vector)) AS similarity
                FROM diary_chunks dc
                JOIN diary_entries de ON dc.entry_id = de.id
                WHERE dc.user_id = :user_id AND dc.embedding IS NOT NULL
                ORDER BY dc.embedding <=> CAST(:query_embedding AS vector)
                LIMIT :top_k
            """),
            {
                "query_embedding": str(query_embedding),
                "user_id": user_id,
                "top_k": top_k,
            },
        ).fetchall()

        # Filter by similarity threshold
        results = [r for r in results if r.similarity > 0.3]

        if results:
            logger.info(
                f"[Diary RAG] Chunk search returned {len(results)} results "
                f"(similarities: {[round(r.similarity, 3) for r in results]})"
            )

            snippets = "\n\n".join(
                f"[Хэсэг {i + 1}]: {r.content}" for i, r in enumerate(results)
            )

            # Collect unique analyses from parent entries
            analyses = []
            for r in results:
                if r.analysis:
                    a = r.analysis if isinstance(r.analysis, dict) else json.loads(r.analysis)
                    if a not in analyses:
                        analyses.append(a)

            merged = merge_diary_analyses(analyses)
            return merged, snippets

        logger.info("[Diary RAG] No chunks above similarity threshold, falling back to recency")
    except Exception as e:
        logger.warning(f"[Diary RAG] Chunk search failed ({e}), falling back to recency")
        db.rollback()

    # Fallback: return most recent chunks
    chunks = (
        db.query(DiaryChunk)
        .filter(DiaryChunk.user_id == user_id)
        .order_by(DiaryChunk.created_at.desc())
        .limit(top_k)
        .all()
    )

    if not chunks:
        return None, None

    snippets = "\n\n".join(
        f"[Хэсэг {i + 1}]: {c.content}" for i, c in enumerate(chunks)
    )

    # Get analyses from parent entries
    entry_ids = list({c.entry_id for c in chunks})
    entries = db.query(DiaryEntry).filter(DiaryEntry.id.in_(entry_ids)).all()
    analyses = [e.analysis for e in entries if e.analysis]
    merged = merge_diary_analyses(analyses)

    return merged, snippets


def merge_diary_analyses(analyses: list[dict]) -> dict:
    all_emotions = []
    all_coping = []
    all_strengths = []
    all_themes = []

    instructional_count = 0
    motivational_count = 0
    negative_count = 0

    for a in analyses:
        if not a:
            continue
        st = a.get("self_talk_analysis", {})
        if st.get("instructional", {}).get("present"):
            instructional_count += 1
        if st.get("motivational", {}).get("present"):
            motivational_count += 1
        if st.get("negative", {}).get("present"):
            negative_count += 1

        all_emotions.extend(a.get("primary_emotions", []))
        all_coping.extend(a.get("coping_strategies", []))
        all_strengths.extend(a.get("strengths", []))
        all_themes.extend(a.get("recurring_themes", []))

    total = len(analyses) or 1
    return {
        "self_talk_summary": {
            "instructional": "HIGH" if instructional_count / total > 0.5 else "LOW",
            "motivational": "HIGH" if motivational_count / total > 0.5 else "LOW",
            "negative": "HIGH" if negative_count / total > 0.5 else "LOW",
        },
        "primary_emotions": list(set(all_emotions)),
        "coping_strategies": list(set(all_coping)),
        "strengths": list(set(all_strengths)),
        "recurring_themes": list(set(all_themes)),
    }
