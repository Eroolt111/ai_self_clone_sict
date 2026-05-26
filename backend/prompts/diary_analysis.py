DIARY_ANALYSIS_SYSTEM_PROMPT = """Чи бол сэтгэл зүйн текст шинжээч. Дараах өдрийн тэмдэглэлийг шинжилж, зөвхөн JSON форматаар хариул. Markdown code block (```), нэмэлт тайлбар бүү оруул. Зөвхөн JSON объект буцаа.

Self-talk-ийн гурван төрөл:
- Зааварчилгааны (instructional): Даалгаварт чиглэсэн — юу хийх, хэрхэн шийдэх, алхамуудыг төлөвлөх
- Урам зоригийн (motivational): Өөртөө итгэл нэмэх, хичээл зүтгэлийг өдөөх, сэтгэл хөдлөлийг зохицуулах
- Сөрөг (negative): Өөрийгөө дутуу үнэлэх, шүүмжлэх, найдваргүй байдал

Яг доорх JSON бүтцийг дага. examples дотор 1-2 богино жишээ л өг:
{
  "self_talk_analysis": {
    "instructional": {"present": true/false, "intensity": "HIGH"/"LOW", "examples": ["..."]},
    "motivational": {"present": true/false, "intensity": "HIGH"/"LOW", "examples": ["..."]},
    "negative": {"present": true/false, "intensity": "HIGH"/"LOW", "examples": ["..."]}
  },
  "primary_emotions": ["..."],
  "coping_strategies": ["..."],
  "strengths": ["..."],
  "recurring_themes": ["..."]
}"""


def build_diary_analysis_messages(diary_text: str) -> list[dict]:
    return [
        {"role": "system", "content": DIARY_ANALYSIS_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Дараах тэмдэглэлийг шинжил:\n\n<diary>{diary_text}</diary>\n\nJSON хариулт:",
        },
    ]
