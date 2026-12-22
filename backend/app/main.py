from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.database import get_db
from app.services.seed_data import ensure_seed_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Initialize database connection & idempotent seed records
    get_db()
    ensure_seed_data()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="Official KLH University AI Tutor Platform — Source-grounded RAG, AI Classroom, PPTX/MP4 export, Quizzes, Viva & Offline Fallback.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/")
    async def root():
        return {
            "app": "MO-Bot — KLH AI Tutor",
            "tagline": "One Tutor. Every Course. Endless Possibilities.",
            "docs": "/docs",
            "health": f"{settings.API_PREFIX}/health",
        }

    app.include_router(api_router, prefix=settings.API_PREFIX)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    s = get_settings()
    uvicorn.run("app.main:app", host="0.0.0.0", port=s.PORT, reload=(s.APP_ENV == "development"))
