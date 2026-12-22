from fastapi import FastAPI
from pydantic import BaseModel

from app.services.ai_engine import ai_engine
from app.services.rag_service import rag_service

app = FastAPI(title="MO-Bot Lesson Microservice", version="1.0.0")


class LessonBuildBody(BaseModel):
    course_title: str
    course_id: str
    topic: str
    language: str = "en"
    slide_count: int = 6


@app.get("/health")
async def health():
    return {"service": "lesson-service", "status": "ok"}


@app.post("/build")
async def build(body: LessonBuildBody):
    citations = rag_service.retrieve(body.topic, course_id=body.course_id, top_k=max(4, body.slide_count))
    slides, provider = await ai_engine.build_lesson_slides(
        course_title=body.course_title,
        topic=body.topic,
        citations=citations,
        language=body.language,
        slide_count=body.slide_count,
    )
    return {"slides": slides, "provider": provider, "citations": citations}
