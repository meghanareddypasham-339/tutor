from fastapi import FastAPI
from pydantic import BaseModel

from app.services.voice_service import voice_service

app = FastAPI(title="MO-Bot Voice Microservice", version="1.0.0")


class SpeakBody(BaseModel):
    text: str
    language: str = "en"
    prefer_offline: bool = False


@app.get("/health")
async def health():
    return {"service": "voice-service", "voice": voice_service.status(), "status": "ok"}


@app.post("/synthesize")
async def synthesize(body: SpeakBody):
    return await voice_service.synthesize(body.text, language=body.language, prefer_offline=body.prefer_offline)
