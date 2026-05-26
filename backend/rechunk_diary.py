"""One-time migration: delete old diary chunks and re-create with new chunking strategy."""
import asyncio
import sys
sys.path.insert(0, ".")

from database import SessionLocal, init_db
from models import DiaryEntry, DiaryChunk
from services.diary_service import chunk_text
from services.openai_service import create_embedding


async def main():
    init_db()
    db = SessionLocal()

    try:
        # 1. Count and delete old chunks
        old_count = db.query(DiaryChunk).count()
        print(f"Deleting {old_count} old chunks...")
        db.query(DiaryChunk).delete()
        db.commit()

        # 2. Get all diary entries
        entries = db.query(DiaryEntry).all()
        print(f"Re-chunking {len(entries)} diary entries...")

        total_chunks = 0
        for entry in entries:
            chunks = chunk_text(entry.content)
            print(f"\n  Entry {entry.id} (user={entry.user_id}): {len(entry.content)} chars -> {len(chunks)} chunks")

            for i, chunk_piece in enumerate(chunks):
                try:
                    embedding = await create_embedding(chunk_piece)
                except Exception as e:
                    print(f"    Embedding failed for chunk {i}: {e}")
                    embedding = None

                db_chunk = DiaryChunk(
                    entry_id=entry.id,
                    user_id=entry.user_id,
                    content=chunk_piece,
                    embedding=embedding,
                )
                db.add(db_chunk)
                total_chunks += 1

            db.commit()
            print(f"    Committed {len(chunks)} chunks for entry {entry.id}")

        print(f"\nDone! Created {total_chunks} new chunks from {len(entries)} entries.")

    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
