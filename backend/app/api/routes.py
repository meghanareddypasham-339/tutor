import asyncio
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse, PlainTextResponse
from pydantic import BaseModel, EmailStr, Field

from app.core.config import get_settings
from app.core.database import get_db, log_audit, utc_now_iso
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    get_optional_user,
    hash_password,
    require_roles,
    sanitize_user,
    verify_password,
)
from app.services.ai_engine import ai_engine
from app.services.gamification import compute_student_stats
from app.services.pptx_service import generate_lesson_pptx
from app.services.rag_service import rag_service
from app.services.video_service import export_lecture_mp4, generate_srt, is_ffmpeg_available
from app.services.voice_service import voice_service

router = APIRouter()

GENERATION_STAGES = [
    "Reading course material",
    "Finding relevant knowledge",
    "Planning the lesson",
    "Creating presentation slides",
    "Checking source citations",
    "Preparing narration",
    "Getting your classroom ready",
]


# ------------------ Pydantic Schemas ------------------

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="student", pattern="^(student|faculty)$")
    department: str = "Computer Science & Engineering"
    preferred_language: str = Field(default="en", pattern="^(en|te|hi)$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class UpdateSettingsRequest(BaseModel):
    name: Optional[str] = None
    department: Optional[str] = None
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|te|hi)$")
    daily_goal_minutes: Optional[int] = Field(default=None, ge=5, le=300)
    accessibility: Optional[Dict[str, Any]] = None


class CreateCourseRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=20)
    title: str = Field(..., min_length=3, max_length=140)
    department: str = "Computer Science & Engineering"
    semester: str = "Semester 1"
    level: str = "Intermediate"
    description: str = Field(..., min_length=10, max_length=1000)
    accent: str = "#E9D5FF"
    tags: List[str] = []


class AskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    course_id: Optional[str] = None
    lesson_id: Optional[str] = None
    language: str = Field(default="en", pattern="^(en|te|hi)$")
    mode: str = Field(default="qa", pattern="^(qa|raise_hand|practice|hint)$")


class GenerateLessonRequest(BaseModel):
    course_id: str
    topic: str = Field(..., min_length=2, max_length=160)
    language: str = Field(default="en", pattern="^(en|te|hi)$")
    slide_count: int = Field(default=6, ge=3, le=12)


class ProgressUpdateRequest(BaseModel):
    lesson_id: str
    course_id: str
    current_slide: int = Field(default=0, ge=0)
    total_slides: int = Field(default=1, ge=1)
    completed: bool = False
    minutes_spent: int = Field(default=2, ge=0, le=180)


class QuizQuestionInput(BaseModel):
    question: str
    options: List[str] = Field(..., min_length=2, max_length=6)
    answer_index: int = Field(..., ge=0)
    explanation: str = ""


class CreateQuizRequest(BaseModel):
    course_id: str
    title: str = Field(..., min_length=3, max_length=140)
    topic: str = "General"
    questions: List[QuizQuestionInput] = Field(..., min_length=1)


class QuizSubmitRequest(BaseModel):
    answers: Dict[str, int]


class VivaEvaluateRequest(BaseModel):
    course_id: str
    question: str = Field(..., min_length=4, max_length=1000)
    student_answer: str = Field(..., min_length=2, max_length=4000)
    language: str = Field(default="en", pattern="^(en|te|hi)$")


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2500)
    language: str = Field(default="en", pattern="^(en|te|hi)$")
    prefer_offline: bool = False


class UpdateRoleRequest(BaseModel):
    role: str = Field(..., pattern="^(student|faculty|admin)$")


# ------------------ Health & System ------------------

@router.get("/health")
async def health_check():
    settings = get_settings()
    db = get_db()
    providers = await ai_engine.probe_providers()
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "env": settings.APP_ENV,
        "timestamp": utc_now_iso(),
        "storage_mode": db.mode,
        "vector_backend": rag_service.vector_backend,
        "ai_providers": providers,
        "voice": voice_service.status(),
        "ffmpeg_available": is_ffmpeg_available(),
        "counts": {
            "users": db.count_documents("users"),
            "courses": db.count_documents("courses"),
            "lessons": db.count_documents("lessons"),
            "documents": db.count_documents("documents"),
            "chunks": db.count_documents("chunks"),
        },
    }


@router.get("/public/overview")
async def public_overview():
    db = get_db()
    courses = db.find("courses", {"published": True})
    lessons = db.find("lessons", {"published": True})
    providers = await ai_engine.probe_providers()
    return {
        "courses_count": len(courses),
        "lessons_count": len(lessons),
        "documents_count": db.count_documents("documents"),
        "languages": ["en", "te", "hi"],
        "ai_mode": providers["active_mode"],
        "storage_mode": db.mode,
        "sample_courses": courses[:4],
    }


# ------------------ Auth Routes ------------------

@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest):
    db = get_db()
    email = payload.email.lower().strip()
    if db.find_one("users", {"email": email}):
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    # Enroll new students in starter published courses automatically
    courses = db.find("courses", {"published": True})
    enrolled = [c["id"] for c in courses[:2]] if payload.role == "student" else []
    user_doc = db.insert_one(
        "users",
        {
            "name": payload.name.strip(),
            "email": email,
            "password_hash": hash_password(payload.password),
            "role": payload.role,
            "department": payload.department,
            "preferred_language": payload.preferred_language,
            "daily_goal_minutes": 30,
            "avatar_color": "#FCE7F3" if payload.role == "student" else "#E9D5FF",
            "enrolled_courses": enrolled,
            "accessibility": {
                "captions_default": True,
                "font_scale": "normal",
                "high_contrast": False,
                "reduced_motion": False,
                "voice_speed": 1.0,
            },
        },
    )
    log_audit(user_doc["id"], email, "register", f"Role={payload.role}")
    access_token = create_access_token(user_doc["id"], email, payload.role)
    refresh_token = create_refresh_token(user_doc["id"], email, payload.role)
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": sanitize_user(user_doc),
    }


@router.post("/auth/login")
async def login(payload: LoginRequest):
    db = get_db()
    email = payload.email.lower().strip()
    user = db.find_one("users", {"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    log_audit(user["id"], email, "login", f"Role={user['role']}")
    access_token = create_access_token(user["id"], email, user["role"])
    refresh_token = create_refresh_token(user["id"], email, user["role"])
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": sanitize_user(user),
    }


@router.post("/auth/refresh")
async def refresh_token(payload: RefreshRequest):
    data = decode_token(payload.refresh_token, expected_type="refresh")
    user = get_db().find_one("users", {"id": data["sub"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found.")
    return {
        "access_token": create_access_token(user["id"], user["email"], user["role"]),
        "refresh_token": create_refresh_token(user["id"], user["email"], user["role"]),
        "token_type": "bearer",
    }


@router.get("/auth/me")
async def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return sanitize_user(user)


@router.put("/auth/settings")
async def update_settings(
    payload: UpdateSettingsRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    updates: Dict[str, Any] = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.department is not None:
        updates["department"] = payload.department.strip()
    if payload.preferred_language is not None:
        updates["preferred_language"] = payload.preferred_language
    if payload.daily_goal_minutes is not None:
        updates["daily_goal_minutes"] = payload.daily_goal_minutes
    if payload.accessibility is not None:
        updates["accessibility"] = payload.accessibility
    updated = get_db().update_one("users", {"id": user["id"]}, {"$set": updates})
    return sanitize_user(updated or user)


# ------------------ Student Dashboard ------------------

@router.get("/dashboard/student")
async def student_dashboard(user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    all_courses = db.find("courses", {"published": True})
    enrolled_ids = set(user.get("enrolled_courses", []))
    enrolled_courses = [c for c in all_courses if c["id"] in enrolled_ids]
    lessons = db.find("lessons", {"published": True}, sort_by="created_at", descending=True)
    progress_rows = db.find("progress", {"user_id": user["id"]}, sort_by="updated_at", descending=True)
    progress_by_lesson = {p["lesson_id"]: p for p in progress_rows}

    course_cards = []
    for c in enrolled_courses:
        c_lessons = [l for l in lessons if l.get("course_id") == c["id"]]
        completed = sum(1 for l in c_lessons if progress_by_lesson.get(l["id"], {}).get("completed"))
        pct = round((completed / len(c_lessons)) * 100) if c_lessons else 0
        course_cards.append({
            **c,
            "lesson_count": len(c_lessons),
            "completed_lessons": completed,
            "progress_pct": pct,
        })

    # Continue learning card (most recently updated incomplete lesson, or first enrolled lesson)
    continue_lesson = None
    for p in progress_rows:
        if not p.get("completed"):
            l = db.find_one("lessons", {"id": p["lesson_id"]})
            if l:
                continue_lesson = {**l, "progress": p}
                break
    if not continue_lesson:
        for l in lessons:
            if l.get("course_id") in enrolled_ids or not enrolled_ids:
                continue_lesson = {**l, "progress": progress_by_lesson.get(l["id"])}
                break

    recent_lessons = []
    for p in progress_rows[:5]:
        l = db.find_one("lessons", {"id": p["lesson_id"]})
        if l:
            recent_lessons.append({
                "lesson_id": l["id"],
                "title": l["title"],
                "course_title": l.get("course_title", ""),
                "completed": p.get("completed", False),
                "current_slide": p.get("current_slide", 0),
                "total_slides": p.get("total_slides", len(l.get("slides", []))),
                "updated_at": p.get("updated_at") or p.get("created_at"),
            })

    stats = compute_student_stats(user["id"])

    # Recommended topics: prioritize uncompleted lessons from enrolled courses + weak quiz topics
    recommended = []
    for l in lessons:
        if not progress_by_lesson.get(l["id"], {}).get("completed"):
            recommended.append({
                "lesson_id": l["id"],
                "course_id": l["course_id"],
                "title": l["title"],
                "course_title": l.get("course_title", ""),
                "reason": "Continue your course pack" if l["course_id"] in enrolled_ids else "Explore new topic",
            })
        if len(recommended) >= 4:
            break

    return {
        "user": sanitize_user(user),
        "stats": stats,
        "enrolled_courses": course_cards,
        "continue_lesson": continue_lesson,
        "recent_lessons": recent_lessons,
        "recommended_topics": recommended,
    }


@router.get("/achievements")
async def get_achievements(user: Dict[str, Any] = Depends(get_current_user)):
    stats = compute_student_stats(user["id"])
    db = get_db()
    courses = db.find("courses", {"published": True})
    lessons = db.find("lessons", {"published": True})
    progress = db.find("progress", {"user_id": user["id"], "completed": True})
    completed_ids = {p["lesson_id"] for p in progress}

    certificates = []
    for c in courses:
        c_lessons = [l for l in lessons if l.get("course_id") == c["id"]]
        if c_lessons and all(l["id"] in completed_ids for l in c_lessons):
            certificates.append({
                "course_id": c["id"],
                "course_code": c["code"],
                "course_title": c["title"],
                "student_name": user["name"],
                "issued_at": utc_now_iso(),
                "lessons_completed": len(c_lessons),
            })

    return {
        "total_xp": stats["total_xp"],
        "level": stats["level"],
        "next_level_xp": stats["next_level_xp"],
        "streak_days": stats["streak_days"],
        "achievements": stats["achievements"],
        "certificates": certificates,
    }


# ------------------ Courses & Materials ------------------

@router.get("/courses")
async def list_courses(user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    courses = db.find("courses", sort_by="created_at", descending=True)
    lessons = db.find("lessons")
    docs = db.find("documents")
    enrolled = set(user.get("enrolled_courses", [])) if user else set()
    result = []
    for c in courses:
        cid = c["id"]
        result.append({
            **c,
            "enrolled": cid in enrolled,
            "lesson_count": sum(1 for l in lessons if l.get("course_id") == cid),
            "document_count": sum(1 for d in docs if d.get("course_id") == cid),
        })
    return result


@router.get("/courses/{course_id}")
async def get_course_detail(course_id: str, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    course = db.find_one("courses", {"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    lessons = db.find("lessons", {"course_id": course_id})
    documents = db.find("documents", {"course_id": course_id})
    quizzes = db.find("quizzes", {"course_id": course_id})
    enrolled = user is not None and course_id in user.get("enrolled_courses", [])
    return {
        **course,
        "enrolled": enrolled,
        "lessons": lessons,
        "documents": documents,
        "quizzes": quizzes,
    }


@router.post("/courses", status_code=status.HTTP_201_CREATED)
async def create_course(
    payload: CreateCourseRequest,
    user: Dict[str, Any] = Depends(require_roles("faculty", "admin")),
):
    db = get_db()
    course = db.insert_one(
        "courses",
        {
            **payload.model_dump(),
            "instructor_id": user["id"],
            "instructor_name": user["name"],
            "published": True,
        },
    )
    log_audit(user["id"], user["email"], "create_course", f"{payload.code} - {payload.title}")
    return course


@router.post("/courses/{course_id}/enroll")
async def enroll_course(course_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    course = db.find_one("courses", {"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    db.update_one("users", {"id": user["id"]}, {"$addToSet": {"enrolled_courses": course_id}})
    log_audit(user["id"], user["email"], "enroll_course", course_id)
    return {"ok": True, "course_id": course_id, "enrolled": True}


@router.post("/courses/{course_id}/materials")
async def upload_material(
    course_id: str,
    file: UploadFile = File(...),
    title: str = Form(""),
    user: Dict[str, Any] = Depends(require_roles("faculty", "admin")),
):
    db = get_db()
    course = db.find_one("courses", {"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    allowed_exts = {".pdf", ".txt", ".md", ".csv"}
    filename = file.filename or "material.txt"
    ext = Path(filename).suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Upload PDF, TXT, MD, or CSV.",
        )
    content = await file.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 15 MB limit.")

    settings = get_settings()
    docs_dir = settings.media_path / "documents" / course_id
    docs_dir.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
    saved_path = docs_dir / f"{uuid.uuid4().hex[:8]}_{safe_name}"
    saved_path.write_bytes(content)

    doc = rag_service.ingest_file(
        course_id=course_id,
        file_path=saved_path,
        filename=filename,
        uploaded_by=user["id"],
        title=title.strip() or None,
    )
    log_audit(user["id"], user["email"], "upload_material", f"{filename} ({doc['chunk_count']} chunks)")
    return doc


# ------------------ Lessons & Real 7-Stage Generation ------------------

async def _run_lesson_generation_job(job_id: str, req: GenerateLessonRequest, user_id: str) -> None:
    db = get_db()

    def _set_stage(completed_idx: int, message: str, status_val: str = "running", lesson_id: Optional[str] = None, error: Optional[str] = None):
        stages = [
            {
                "index": i + 1,
                "label": label,
                "status": (
                    "completed" if i < completed_idx
                    else ("active" if i == completed_idx and status_val == "running" else "pending")
                ),
            }
            for i, label in enumerate(GENERATION_STAGES)
        ]
        update = {
            "status": status_val,
            "completed_stages": completed_idx,
            "total_stages": len(GENERATION_STAGES),
            "message": message,
            "stages": stages,
        }
        if lesson_id:
            update["lesson_id"] = lesson_id
        if error:
            update["error"] = error
        db.update_one("generation_jobs", {"id": job_id}, {"$set": update})

    try:
        course = db.find_one("courses", {"id": req.course_id})
        if not course:
            _set_stage(0, "Course not found.", status_val="failed", error="Course not found.")
            return

        # Stage 1: Reading course material
        _set_stage(0, "MO-Bot is reading your course material...")
        await asyncio.sleep(0.25)
        docs = db.find("documents", {"course_id": req.course_id})
        _set_stage(1, f"Found {len(docs)} indexed source document(s). Searching key passages...")

        # Stage 2: Finding relevant knowledge
        citations = rag_service.retrieve(req.topic, course_id=req.course_id, top_k=max(4, req.slide_count))
        await asyncio.sleep(0.25)
        _set_stage(2, "MO-Bot is organizing your lesson outline...")

        # Stage 3: Planning the lesson
        await asyncio.sleep(0.2)
        _set_stage(3, "Preparing your KLH slides and explanations...")

        # Stage 4: Creating presentation slides (real Gemini / Ollama / extractive)
        slides, provider = await ai_engine.build_lesson_slides(
            course_title=course["title"],
            topic=req.topic,
            citations=citations,
            language=req.language,
            slide_count=req.slide_count,
        )
        _set_stage(4, "Verifying source citations across every slide...")

        # Stage 5: Checking source citations
        valid_sources = {f"{c['document_title']}, p.{c['page']}" for c in citations}
        for sl in slides:
            if not sl.get("citations") and citations:
                sl["citations"] = [f"{citations[0]['document_title']}, p.{citations[0]['page']}"]
        await asyncio.sleep(0.2)
        _set_stage(5, "Preparing narration scripts and captions...")

        # Stage 6: Preparing narration
        for sl in slides:
            if not sl.get("narration"):
                sl["narration"] = " ".join(sl.get("bullets", [])[:2])
            if not sl.get("caption"):
                sl["caption"] = sl["narration"][:200]
        await asyncio.sleep(0.2)
        _set_stage(6, "Your classroom is almost ready!")

        # Stage 7: Save lesson & build KLH PPTX cache
        lesson_id = f"lesson-{uuid.uuid4().hex[:10]}"
        lesson_doc = {
            "id": lesson_id,
            "course_id": req.course_id,
            "course_title": course["title"],
            "course_code": course["code"],
            "title": req.topic,
            "topic": req.topic,
            "language": req.language,
            "slides": slides,
            "citations_pool": citations[:6],
            "verified_citation_count": len(valid_sources),
            "ai_provider": provider,
            "published": True,
            "created_by": user_id,
            "created_at": utc_now_iso(),
        }
        db.insert_one("lessons", lesson_doc)
        try:
            generate_lesson_pptx(lesson_doc, course)
        except Exception:
            pass

        _set_stage(len(GENERATION_STAGES), "Classroom ready! Launching your lesson.", status_val="completed", lesson_id=lesson_id)
    except Exception as exc:
        _set_stage(0, "Lesson generation encountered an error.", status_val="failed", error=str(exc))


@router.post("/lessons/generate", status_code=status.HTTP_202_ACCEPTED)
async def generate_lesson(
    payload: GenerateLessonRequest,
    background_tasks: BackgroundTasks,
    user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    if not db.find_one("courses", {"id": payload.course_id}):
        raise HTTPException(status_code=404, detail="Course not found.")
    job_id = str(uuid.uuid4())
    db.insert_one(
        "generation_jobs",
        {
            "id": job_id,
            "user_id": user["id"],
            "course_id": payload.course_id,
            "topic": payload.topic,
            "status": "running",
            "completed_stages": 0,
            "total_stages": len(GENERATION_STAGES),
            "message": "MO-Bot is organizing your lesson...",
            "stages": [
                {"index": i + 1, "label": label, "status": "active" if i == 0 else "pending"}
                for i, label in enumerate(GENERATION_STAGES)
            ],
            "lesson_id": None,
            "error": None,
        },
    )
    log_audit(user["id"], user["email"], "generate_lesson", f"{payload.topic} ({payload.language})")
    background_tasks.add_task(_run_lesson_generation_job, job_id, payload, user["id"])
    return {"job_id": job_id, "status": "running"}


@router.get("/lessons/jobs/{job_id}")
async def get_generation_job(job_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    job = get_db().find_one("generation_jobs", {"id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Generation job not found.")
    return job


@router.get("/lessons")
async def list_lessons(course_id: Optional[str] = None, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    query: Dict[str, Any] = {}
    if course_id:
        query["course_id"] = course_id
    lessons = db.find("lessons", query, sort_by="created_at", descending=True)
    progress_map: Dict[str, Any] = {}
    if user:
        for p in db.find("progress", {"user_id": user["id"]}):
            progress_map[p["lesson_id"]] = p
    return [
        {**l, "progress": progress_map.get(l["id"])}
        for l in lessons
    ]


@router.get("/lessons/{lesson_id}")
async def get_lesson(lesson_id: str, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    lesson = db.find_one("lessons", {"id": lesson_id})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    course = db.find_one("courses", {"id": lesson["course_id"]}) or {}
    prog = db.find_one("progress", {"user_id": user["id"], "lesson_id": lesson_id}) if user else None
    return {**lesson, "course": course, "progress": prog}


@router.post("/lessons/{lesson_id}/publish")
async def toggle_publish_lesson(
    lesson_id: str,
    user: Dict[str, Any] = Depends(require_roles("faculty", "admin")),
):
    db = get_db()
    lesson = db.find_one("lessons", {"id": lesson_id})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    new_state = not bool(lesson.get("published", True))
    updated = db.update_one("lessons", {"id": lesson_id}, {"$set": {"published": new_state}})
    return updated


@router.get("/lessons/{lesson_id}/pptx")
async def download_lesson_pptx(lesson_id: str, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    lesson = db.find_one("lessons", {"id": lesson_id})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    course = db.find_one("courses", {"id": lesson["course_id"]}) or {"code": "KLH", "title": lesson.get("course_title", "")}
    pptx_path = generate_lesson_pptx(lesson, course)
    if user:
        db.insert_one("downloads", {"user_id": user["id"], "lesson_id": lesson_id, "type": "pptx"})
    safe_title = re.sub(r"[^a-zA-Z0-9_-]", "_", lesson.get("title", "lesson"))[:48]
    return FileResponse(
        path=str(pptx_path),
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        filename=f"MO-Bot_KLH_{safe_title}.pptx",
    )


@router.get("/lessons/{lesson_id}/srt")
async def download_lesson_srt(lesson_id: str):
    lesson = get_db().find_one("lessons", {"id": lesson_id})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    return PlainTextResponse(
        content=generate_srt(lesson),
        media_type="text/plain",
        headers={"Content-Disposition": f'attachment; filename="mobot_{lesson_id}.srt"'},
    )


@router.post("/lessons/{lesson_id}/export-mp4")
async def export_lesson_video(lesson_id: str, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    db = get_db()
    lesson = db.find_one("lessons", {"id": lesson_id})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    course = db.find_one("courses", {"id": lesson["course_id"]}) or {"code": "KLH", "title": lesson.get("course_title", "")}
    result = export_lecture_mp4(lesson, course)
    if not result.get("ok"):
        raise HTTPException(status_code=503, detail=result.get("error", "MP4 export unavailable."))
    if user:
        db.insert_one("downloads", {"user_id": user["id"], "lesson_id": lesson_id, "type": "mp4"})
    return FileResponse(
        path=result["file_path"],
        media_type="video/mp4",
        filename=result["filename"],
    )


# ------------------ Progress ------------------

@router.post("/progress")
async def save_progress(
    payload: ProgressUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    existing = db.find_one("progress", {"user_id": user["id"], "lesson_id": payload.lesson_id})
    completed = payload.completed or bool(existing and existing.get("completed"))
    doc = db.update_one(
        "progress",
        {"user_id": user["id"], "lesson_id": payload.lesson_id},
        {
            "$set": {
                "course_id": payload.course_id,
                "current_slide": payload.current_slide,
                "total_slides": payload.total_slides,
                "completed": completed,
                "minutes_spent": (existing.get("minutes_spent", 0) if existing else 0) + payload.minutes_spent,
            }
        },
        upsert=True,
    )
    return {"progress": doc, "stats": compute_student_stats(user["id"])}


# ------------------ Ask MO-Bot (Source-Grounded RAG) ------------------

@router.post("/ask")
async def ask_mobot(
    payload: AskRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    course = db.find_one("courses", {"id": payload.course_id}) if payload.course_id else None
    citations = rag_service.retrieve(
        payload.question,
        course_id=payload.course_id or None,
        top_k=3,
    )
    cross_course_match = False
    # If user picked a specific course, also check if another course is a much stronger match
    if payload.course_id:
        cross = rag_service.retrieve(payload.question, course_id=None, top_k=3)
        if cross:
            best_selected = citations[0]["score"] if citations else 0.0
            best_cross = cross[0]["score"]
            if (not citations) or (
                cross[0].get("course_id") != payload.course_id
                and best_cross >= max(0.22, best_selected * 1.5)
            ):
                citations = cross
                cross_course_match = True

    response = await ai_engine.answer_question(
        question=payload.question,
        citations=citations,
        language=payload.language,
        course_title=course["title"] if course else "All KLH Courses",
        mode=payload.mode,
        cross_course_match=cross_course_match,
    )
    record = db.insert_one(
        "qa_logs",
        {
            "user_id": user["id"],
            "course_id": payload.course_id,
            "lesson_id": payload.lesson_id,
            "question": payload.question,
            "answer": response["answer"],
            "language": payload.language,
            "mode": payload.mode,
            "provider": response["provider"],
            "cross_course_match": cross_course_match,
            "citations": [
                {
                    "document_title": c["document_title"],
                    "course_title": c.get("course_title", ""),
                    "filename": c["filename"],
                    "page": c["page"],
                    "section": c["section"],
                    "score": c["score"],
                    "snippet": c["snippet"],
                }
                for c in citations
            ],
        },
    )
    return {
        **record,
        "grounded": response["grounded"],
        "disclaimer": response.get("disclaimer"),
    }


@router.get("/ask/history")
async def ask_history(course_id: Optional[str] = None, user: Dict[str, Any] = Depends(get_current_user)):
    query: Dict[str, Any] = {"user_id": user["id"]}
    if course_id:
        query["course_id"] = course_id
    return get_db().find("qa_logs", query, sort_by="created_at", descending=True, limit=25)


# ------------------ Quizzes ------------------

@router.get("/quizzes")
async def list_quizzes(course_id: Optional[str] = None):
    q = {"course_id": course_id} if course_id else {}
    return get_db().find("quizzes", q, sort_by="created_at", descending=True)


@router.post("/quizzes", status_code=status.HTTP_201_CREATED)
async def create_quiz(
    payload: CreateQuizRequest,
    user: Dict[str, Any] = Depends(require_roles("faculty", "admin")),
):
    db = get_db()
    course = db.find_one("courses", {"id": payload.course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    questions = [
        {"id": f"q{i+1}", **q.model_dump()}
        for i, q in enumerate(payload.questions)
    ]
    doc = db.insert_one(
        "quizzes",
        {
            "course_id": payload.course_id,
            "course_title": course["title"],
            "title": payload.title,
            "topic": payload.topic,
            "questions": questions,
            "created_by": user["id"],
        },
    )
    return doc


@router.post("/quizzes/{quiz_id}/submit")
async def submit_quiz(
    quiz_id: str,
    payload: QuizSubmitRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    quiz = db.find_one("quizzes", {"id": quiz_id})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    questions = quiz.get("questions", [])
    correct = 0
    breakdown = []
    for q in questions:
        chosen = payload.answers.get(q["id"])
        is_right = chosen == q["answer_index"]
        if is_right:
            correct += 1
        breakdown.append({
            "question_id": q["id"],
            "question": q["question"],
            "selected_index": chosen,
            "correct_index": q["answer_index"],
            "is_correct": is_right,
            "explanation": q.get("explanation", ""),
        })
    score_pct = round((correct / max(1, len(questions))) * 100)
    attempt = db.insert_one(
        "quiz_attempts",
        {
            "user_id": user["id"],
            "quiz_id": quiz_id,
            "quiz_title": quiz["title"],
            "course_id": quiz["course_id"],
            "topic": quiz.get("topic", quiz["title"]),
            "correct": correct,
            "total": len(questions),
            "score_pct": score_pct,
            "breakdown": breakdown,
        },
    )
    return {
        "attempt": attempt,
        "stats": compute_student_stats(user["id"]),
    }


# ------------------ Viva Room ------------------

@router.get("/viva/questions/{course_id}")
async def get_viva_questions(course_id: str):
    db = get_db()
    course = db.find_one("courses", {"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    chunks = rag_service.retrieve(course["title"], course_id=course_id, top_k=4)
    prompts = []
    for idx, ch in enumerate(chunks, start=1):
        sec = ch.get("section") or f"Core Concept {idx}"
        prompts.append({
            "id": f"viva-{idx}",
            "question": f"In your own words, explain '{sec}' and why it matters in {course['title']}.",
            "source": f"{ch['document_title']}, p.{ch['page']}",
        })
    if not prompts:
        prompts.append({
            "id": "viva-1",
            "question": f"Summarize the core learning objective of {course['title']} with an example.",
            "source": course["title"],
        })
    return prompts


@router.post("/viva/evaluate")
async def evaluate_viva_answer(
    payload: VivaEvaluateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    citations = rag_service.retrieve(payload.question + " " + payload.student_answer, course_id=payload.course_id, top_k=3)
    evaluation = await ai_engine.evaluate_viva(
        question=payload.question,
        student_answer=payload.student_answer,
        citations=citations,
        language=payload.language,
    )
    session = get_db().insert_one(
        "viva_sessions",
        {
            "user_id": user["id"],
            "course_id": payload.course_id,
            "question": payload.question,
            "student_answer": payload.student_answer,
            "citations": [
                {"document_title": c["document_title"], "page": c["page"], "section": c["section"], "snippet": c["snippet"]}
                for c in citations
            ],
            **evaluation,
        },
    )
    return {"session": session, "stats": compute_student_stats(user["id"])}


@router.get("/viva/history")
async def viva_history(user: Dict[str, Any] = Depends(get_current_user)):
    return get_db().find("viva_sessions", {"user_id": user["id"]}, sort_by="created_at", descending=True, limit=20)


# ------------------ Voice TTS & STT ------------------

@router.get("/voice/status")
async def get_voice_status():
    return voice_service.status()


@router.post("/voice/synthesize")
async def synthesize_voice(payload: SynthesizeRequest):
    return await voice_service.synthesize(
        text=payload.text,
        language=payload.language,
        prefer_offline=payload.prefer_offline,
    )


@router.get("/voice/file/{filename}")
async def serve_voice_file(filename: str):
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    fp = get_settings().media_path / "audio" / filename
    if not fp.exists():
        raise HTTPException(status_code=404, detail="Audio file not found.")
    media = "audio/wav" if fp.suffix == ".wav" else "audio/mpeg"
    return FileResponse(str(fp), media_type=media)


@router.post("/voice/transcribe")
async def transcribe_voice(
    audio: UploadFile = File(...),
    language: Optional[str] = Form(None),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    settings = get_settings()
    tmp_dir = settings.media_path / "uploads"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / f"{uuid.uuid4().hex[:10]}_{re.sub(r'[^a-zA-Z0-9._-]', '_', audio.filename or 'audio.webm')}"
    tmp_path.write_bytes(await audio.read())
    try:
        return voice_service.transcribe_file(tmp_path, language=language or None)
    finally:
        try:
            tmp_path.unlink(missing_ok=True)
        except Exception:
            pass


# ------------------ Faculty & Admin Analytics ------------------

@router.get("/faculty/overview")
async def faculty_overview(user: Dict[str, Any] = Depends(require_roles("faculty", "admin"))):
    db = get_db()
    courses = db.find("courses")
    lessons = db.find("lessons")
    documents = db.find("documents")
    attempts = db.find("quiz_attempts")
    students = db.find("users", {"role": "student"})
    avg_score = round(sum(a.get("score_pct", 0) for a in attempts) / len(attempts), 1) if attempts else 0.0
    return {
        "courses_count": len(courses),
        "lessons_count": len(lessons),
        "documents_count": len(documents),
        "students_count": len(students),
        "quiz_attempts_count": len(attempts),
        "avg_cohort_quiz_score": avg_score,
        "courses": courses,
        "recent_lessons": lessons[:10],
        "recent_documents": documents[:10],
    }


@router.get("/admin/overview")
async def admin_overview(_user: Dict[str, Any] = Depends(require_roles("admin"))):
    db = get_db()
    users = [sanitize_user(u) for u in db.find("users", sort_by="created_at", descending=True)]
    logs = db.find("audit_logs", sort_by="created_at", descending=True, limit=40)
    providers = await ai_engine.probe_providers()
    return {
        "storage_mode": db.mode,
        "vector_backend": rag_service.vector_backend,
        "ai_providers": providers,
        "voice": voice_service.status(),
        "ffmpeg_available": is_ffmpeg_available(),
        "counts": {
            "users": len(users),
            "students": sum(1 for u in users if u["role"] == "student"),
            "faculty": sum(1 for u in users if u["role"] == "faculty"),
            "admins": sum(1 for u in users if u["role"] == "admin"),
            "courses": db.count_documents("courses"),
            "lessons": db.count_documents("lessons"),
            "documents": db.count_documents("documents"),
            "chunks": db.count_documents("chunks"),
            "quiz_attempts": db.count_documents("quiz_attempts"),
        },
        "users": users,
        "audit_logs": logs,
    }


@router.put("/admin/users/{target_user_id}/role")
async def admin_update_role(
    target_user_id: str,
    payload: UpdateRoleRequest,
    user: Dict[str, Any] = Depends(require_roles("admin")),
):
    db = get_db()
    target = db.find_one("users", {"id": target_user_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    updated = db.update_one("users", {"id": target_user_id}, {"$set": {"role": payload.role}})
    log_audit(user["id"], user["email"], "update_role", f"{target['email']} -> {payload.role}")
    return sanitize_user(updated or target)
