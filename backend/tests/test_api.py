from pathlib import Path

from fastapi.testclient import TestClient

from app.core.database import reset_db_for_tests
from app.main import app
from app.services.seed_data import ensure_seed_data


def _setup_client(tmp_path: Path) -> TestClient:
    reset_db_for_tests(tmp_path / "test_store.json")
    ensure_seed_data()
    return TestClient(app)


def test_health_and_public_overview(tmp_path: Path):
    client = _setup_client(tmp_path)
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["counts"]["courses"] >= 4
    assert body["counts"]["lessons"] >= 4

    ov = client.get("/api/v1/public/overview")
    assert ov.status_code == 200
    assert "en" in ov.json()["languages"]


def test_auth_login_register_and_protected_routes(tmp_path: Path):
    client = _setup_client(tmp_path)

    # Protected route rejects unauthenticated access
    assert client.get("/api/v1/dashboard/student").status_code == 401

    # Register new student
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Test Student",
            "email": "test.student@klh.edu.in",
            "password": "Password123",
            "role": "student",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "test.student@klh.edu.in"

    # Student cannot access admin overview
    assert client.get("/api/v1/admin/overview", headers=headers).status_code == 403

    # Admin login works
    admin = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@klh.edu.in", "password": "Admin@123"},
    )
    assert admin.status_code == 200
    admin_hdr = {"Authorization": f"Bearer {admin.json()['access_token']}"}
    ov = client.get("/api/v1/admin/overview", headers=admin_hdr)
    assert ov.status_code == 200
    assert ov.json()["counts"]["users"] >= 4


def test_rag_ask_quiz_and_pptx_download(tmp_path: Path):
    client = _setup_client(tmp_path)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@klh.edu.in", "password": "Student@123"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Source-grounded Ask MO-Bot returns real citations
    ask = client.post(
        "/api/v1/ask",
        headers=headers,
        json={"question": "How does BFS find shortest paths?", "course_id": "course-dsa-201", "language": "en"},
    )
    assert ask.status_code == 200
    ask_data = ask.json()
    assert len(ask_data["citations"]) >= 1
    assert ask_data["grounded"] is True

    # Real quiz submission updates XP & achievements
    quizzes = client.get("/api/v1/quizzes?course_id=course-dsa-201").json()
    assert len(quizzes) >= 1
    q = quizzes[0]
    answers = {item["id"]: item["answer_index"] for item in q["questions"]}
    sub = client.post(f"/api/v1/quizzes/{q['id']}/submit", headers=headers, json={"answers": answers})
    assert sub.status_code == 200
    assert sub.json()["attempt"]["score_pct"] == 100
    assert sub.json()["stats"]["total_xp"] > 0

    # Download real KLH-branded PowerPoint (.pptx)
    pptx = client.get("/api/v1/lessons/lesson-dsa-bfs-dfs/pptx", headers=headers)
    assert pptx.status_code == 200
    assert pptx.content[:2] == b"PK"  # Valid OOXML zip signature
    assert len(pptx.content) > 10000

    # Download SRT captions
    srt = client.get("/api/v1/lessons/lesson-dsa-bfs-dfs/srt")
    assert srt.status_code == 200
    assert "-->" in srt.text


def test_chatbot_distinct_answers_and_out_of_scope(tmp_path: Path):
    client = _setup_client(tmp_path)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@klh.edu.in", "password": "Student@123"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # 1. Greeting returns friendly intro, no fake citations
    hi = client.post("/api/v1/ask", headers=headers, json={"question": "hi", "course_id": "course-os-202", "language": "en"}).json()
    assert "MO-Bot" in hi["answer"]
    assert hi["grounded"] is False

    # 2. Out-of-scope ("what is java") returns honest message & ZERO fake OS citations!
    java = client.post("/api/v1/ask", headers=headers, json={"question": "what is java", "course_id": "course-os-202", "language": "en"}).json()
    assert java["grounded"] is False
    assert java["citations"] == []
    assert "java" in java["answer"].lower()
    assert "isn't covered" in java["answer"].lower()

    # 3. Distinct OS questions return DIFFERENT section-specific answers!
    proc = client.post("/api/v1/ask", headers=headers, json={"question": "Processes", "course_id": "course-os-202", "language": "en"}).json()
    dead = client.post("/api/v1/ask", headers=headers, json={"question": "What are deadlocks and Coffman conditions?", "course_id": "course-os-202", "language": "en"}).json()
    page = client.post("/api/v1/ask", headers=headers, json={"question": "How does paging and LRU work?", "course_id": "course-os-202", "language": "en"}).json()
    assert proc["grounded"] is True and dead["grounded"] is True and page["grounded"] is True
    assert proc["answer"] != dead["answer"]
    assert dead["answer"] != page["answer"]
    assert "isolated address space" in proc["answer"].lower()
    assert "coffman" in dead["answer"].lower()
    assert "lru" in page["answer"].lower() or "paging" in page["answer"].lower()

    # 4. Cross-course auto-match finds BFS in DSA even if OS is selected!
    bfs_cross = client.post("/api/v1/ask", headers=headers, json={"question": "How does BFS guarantee shortest paths?", "course_id": "course-os-202", "language": "en"}).json()
    assert bfs_cross["grounded"] is True
    assert bfs_cross["cross_course_match"] is True
    assert "Data Structures & Algorithms" in bfs_cross["answer"]

    # 5. No chunk begins mid-word (e.g. truncated "mutable" -> "utable")
    assert " utable state" not in proc["answer"].lower()
    assert ": utable state" not in dead["answer"].lower()
    assert "mutable state" in dead["answer"].lower()
