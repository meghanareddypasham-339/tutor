from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from app.core.database import get_db

ACHIEVEMENT_DEFS = [
    {
        "id": "first_steps",
        "name": "First Steps",
        "icon": "sparkles",
        "description": "Complete your very first MO-Bot lesson.",
        "xp_reward": 50,
    },
    {
        "id": "curious_learner",
        "name": "Curious Learner",
        "icon": "help-circle",
        "description": "Ask MO-Bot at least 3 source-grounded questions.",
        "xp_reward": 60,
    },
    {
        "id": "quiz_explorer",
        "name": "Quiz Explorer",
        "icon": "compass",
        "description": "Attempt your first quiz in the Quiz Arena.",
        "xp_reward": 50,
    },
    {
        "id": "concept_champion",
        "name": "Concept Champion",
        "icon": "trophy",
        "description": "Score 80% or higher on a quiz.",
        "xp_reward": 120,
    },
    {
        "id": "viva_star",
        "name": "Viva Star",
        "icon": "mic",
        "description": "Complete a viva practice session with MO-Bot.",
        "xp_reward": 100,
    },
    {
        "id": "offline_explorer",
        "name": "Offline Explorer",
        "icon": "download",
        "description": "Download a KLH-branded PPTX lesson deck for offline study.",
        "xp_reward": 40,
    },
    {
        "id": "knowledge_master",
        "name": "Knowledge Master",
        "icon": "crown",
        "description": "Earn 500+ total XP across lessons, quizzes, and viva.",
        "xp_reward": 150,
    },
]


def _date_str(iso_str: str) -> str:
    try:
        return datetime.fromisoformat(iso_str.replace("Z", "+00:00")).date().isoformat()
    except Exception:
        return datetime.now(timezone.utc).date().isoformat()


def compute_student_stats(user_id: str) -> Dict[str, Any]:
    db = get_db()
    progress_rows = db.find("progress", {"user_id": user_id})
    quiz_attempts = db.find("quiz_attempts", {"user_id": user_id}, sort_by="created_at", descending=True)
    qa_logs = db.find("qa_logs", {"user_id": user_id})
    viva_sessions = db.find("viva_sessions", {"user_id": user_id})
    downloads = db.find("downloads", {"user_id": user_id})

    completed_lessons = [p for p in progress_rows if p.get("completed")]
    # Calculate honest XP from real records
    base_xp = (
        len(completed_lessons) * 80
        + len(progress_rows) * 10
        + len(qa_logs) * 15
        + len(viva_sessions) * 50
        + len(downloads) * 20
        + sum(int(q.get("score_pct", 0) * 0.8) for q in quiz_attempts)
    )

    best_quiz = max((q.get("score_pct", 0) for q in quiz_attempts), default=0)
    avg_quiz = (
        round(sum(q.get("score_pct", 0) for q in quiz_attempts) / len(quiz_attempts), 1)
        if quiz_attempts
        else 0.0
    )

    unlocked_map = {
        "first_steps": len(completed_lessons) >= 1,
        "curious_learner": len(qa_logs) >= 3,
        "quiz_explorer": len(quiz_attempts) >= 1,
        "concept_champion": best_quiz >= 80,
        "viva_star": len(viva_sessions) >= 1,
        "offline_explorer": len(downloads) >= 1,
        "knowledge_master": base_xp >= 500,
    }

    bonus_xp = sum(a["xp_reward"] for a in ACHIEVEMENT_DEFS if unlocked_map.get(a["id"]))
    total_xp = base_xp + bonus_xp
    level = max(1, (total_xp // 200) + 1)

    achievements = [
        {
            **a,
            "unlocked": unlocked_map.get(a["id"], False),
        }
        for a in ACHIEVEMENT_DEFS
    ]

    # Activity days & streak (kind streak — NEVER penalizes breaks; shows active days clearly)
    active_dates = set()
    daily_minutes: Dict[str, int] = defaultdict(int)
    for p in progress_rows:
        ds = _date_str(p.get("updated_at") or p.get("created_at") or "")
        active_dates.add(ds)
        daily_minutes[ds] += int(p.get("minutes_spent", 5))
    for q in quiz_attempts:
        ds = _date_str(q.get("created_at") or "")
        active_dates.add(ds)
        daily_minutes[ds] += 6
    for qa in qa_logs:
        ds = _date_str(qa.get("created_at") or "")
        active_dates.add(ds)
        daily_minutes[ds] += 2
    for vs in viva_sessions:
        ds = _date_str(vs.get("created_at") or "")
        active_dates.add(ds)
        daily_minutes[ds] += 8

    today = datetime.now(timezone.utc).date()
    streak = 0
    cursor = today
    while cursor.isoformat() in active_dates:
        streak += 1
        cursor -= timedelta(days=1)

    # Weekly activity (last 7 days)
    weekly_activity = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        ds = d.isoformat()
        weekly_activity.append({
            "date": ds,
            "day": d.strftime("%a"),
            "minutes": daily_minutes.get(ds, 0),
        })

    # 28-day study calendar heatmap
    study_calendar = []
    for i in range(27, -1, -1):
        d = today - timedelta(days=i)
        ds = d.isoformat()
        mins = daily_minutes.get(ds, 0)
        study_calendar.append({
            "date": ds,
            "label": d.strftime("%b %d"),
            "minutes": mins,
            "active": mins > 0,
        })

    # Real strong & weak topics from quiz attempts
    topic_scores: Dict[str, List[float]] = defaultdict(list)
    for qa in quiz_attempts:
        topic = qa.get("topic") or qa.get("quiz_title") or "General"
        topic_scores[topic].append(float(qa.get("score_pct", 0)))
    topic_avgs = [
        {"topic": t, "avg_score": round(sum(sc) / len(sc), 1), "attempts": len(sc)}
        for t, sc in topic_scores.items()
    ]
    topic_avgs.sort(key=lambda x: x["avg_score"], reverse=True)
    strong_topics = [t for t in topic_avgs if t["avg_score"] >= 70][:3]
    weak_topics = [t for t in reversed(topic_avgs) if t["avg_score"] < 70][:3]

    return {
        "total_xp": total_xp,
        "level": level,
        "next_level_xp": level * 200,
        "streak_days": streak,
        "total_active_days": len(active_dates),
        "completed_lessons_count": len(completed_lessons),
        "started_lessons_count": len(progress_rows),
        "quizzes_taken": len(quiz_attempts),
        "avg_quiz_score": avg_quiz,
        "best_quiz_score": best_quiz,
        "questions_asked": len(qa_logs),
        "viva_sessions_count": len(viva_sessions),
        "downloads_count": len(downloads),
        "achievements": achievements,
        "weekly_activity": weekly_activity,
        "study_calendar": study_calendar,
        "strong_topics": strong_topics,
        "weak_topics": weak_topics,
        "recent_quizzes": quiz_attempts[:5],
    }
