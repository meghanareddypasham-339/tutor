from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    APP_NAME: str = "MO-Bot — KLH AI Tutor"
    APP_ENV: str = "development"
    API_PREFIX: str = "/api/v1"
    PORT: int = 8000
    ALLOW_LOCAL_FALLBACK: bool = True
    ENABLE_SEED_DEMO: bool = True

    # Auth / Security
    JWT_SECRET_KEY: str = "dev-mobot-klh-change-me-in-production-64chars-minimum-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"

    # Database
    MONGODB_URI: str = ""
    MONGODB_DATABASE: str = "mobot"

    # AI Providers
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "gemma3:4b"

    # Vector Store
    CHROMA_HOST: str = ""
    CHROMA_PORT: int = 8000
    CHROMA_PERSIST_DIRECTORY: str = str(BASE_DIR / "data" / "chroma")

    # Voice & Media
    PIPER_MODEL_PATH: str = ""
    WHISPER_MODEL: str = "base"
    MEDIA_DIRECTORY: str = str(BASE_DIR / "data" / "media")
    ASSETS_DIRECTORY: str = str(BASE_DIR / "assets")
    SAMPLE_COURSES_DIR: str = str(BASE_DIR / "data" / "sample_courses")

    # Optional microservices URLs (Docker Compose mode)
    RAG_SERVICE_URL: str = ""
    LESSON_SERVICE_URL: str = ""
    VOICE_SERVICE_URL: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        if self.FRONTEND_URL and self.FRONTEND_URL.strip() not in origins:
            origins.append(self.FRONTEND_URL.strip())
        return origins

    @property
    def media_path(self) -> Path:
        p = Path(self.MEDIA_DIRECTORY)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def chroma_path(self) -> Path:
        p = Path(self.CHROMA_PERSIST_DIRECTORY)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def assets_path(self) -> Path:
        return Path(self.ASSETS_DIRECTORY)

    @property
    def klh_logo_path(self) -> Path:
        p = self.assets_path / "klh-logo.png"
        if p.exists():
            return p
        return self.assets_path / "klh-logo-campus.png"


@lru_cache
def get_settings() -> Settings:
    return Settings()
