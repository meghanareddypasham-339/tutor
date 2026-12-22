# MO-Bot — KLH AI Tutor

**One Tutor. Every Course. Endless Possibilities.**

MO-Bot is KLH University's source-grounded AI tutor combining **official KLH University branding** (KLH logo + Red/Maroon/Navy slide decks) with a warm pastel, accessible, gamified learning experience and an expressive custom **SVG + Framer Motion MO-Bot mascot**.

## Key Features
- **Official KLH Branding:** Real KLH University logo preserved in original proportions across landing, auth, dashboards, AI Classroom, loading screens, footer, generated PowerPoints, and MP4 exports.
- **Custom Animated MO-Bot Mascot:** 9 states (`happy`, `thinking`, `teaching`, `listening`, `curious`, `celebrating`, `offline`, `loading`, `encouraging`) + live audio-synchronized mouth movement via Web Audio API.
- **Interactive AI Classroom:** 4-panel desktop classroom with course outline, KLH slides, Mermaid diagrams, live captions (English / Telugu / Hindi), Raise Hand (pauses real audio!), microphone input, source citation cards, full playback controls, `.pptx` export, `.srt` export, and FFmpeg `.mp4` export.
- **Real Backend & Dual Deployment Modes:**
  - **Hosted Mode (Render):** FastAPI gateway + React Static Site + MongoDB Atlas + Gemini Flash + Edge TTS (`render.yaml` & `RENDER_DEPLOYMENT.md`).
  - **Local Offline Mode (Docker Compose):** Full microservices stack (`gateway`, `rag-service`, `lesson-service`, `voice-service`, `mongodb`, `chromadb`, `ollama` Gemma 3 4B, `frontend`).
- **Role-Based Platform:** Student Dashboard, Faculty Studio, Admin Console (with live engine health probe & audit logs).
- **Gamification:** XP, levels, kind learning streaks (no break penalties), 7 achievement badges (*First Steps*, *Curious Learner*, *Quiz Explorer*, *Concept Champion*, *Viva Star*, *Offline Explorer*, *Knowledge Master*), confetti celebrations, and printable course completion certificates.

## Quick Local Start (Dev)

### Backend
```bash
cd mo-bot/backend
.\.venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend
```bash
cd mo-bot/frontend
npm install
npm run dev
```

### Seeded Demo Accounts
- **Student:** `ananya@klh.edu.in` / `Student@123`
- **Faculty:** `dr.rajesh@klh.edu.in` / `Faculty@123`
- **Admin:** `admin@klh.edu.in` / `Admin@123`

## Deployment
- **Render (Hosted):** See [RENDER_DEPLOYMENT.md](./RENDER_DEPLOYMENT.md) and [render.yaml](./render.yaml).
- **Docker Compose (Local Offline):** `docker compose up --build -d` (see Step 20 in `RENDER_DEPLOYMENT.md`).

## Tests
```bash
cd mo-bot/backend
.\.venv\Scripts\pytest.exe -v
```
