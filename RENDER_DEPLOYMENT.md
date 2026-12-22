# Render Deployment & Local Offline Mode Guide — MO-Bot (KLH AI Tutor)

This guide walks through deploying **MO-Bot — KLH AI Tutor** to **Render** (Hosted Mode) with **MongoDB Atlas** and **Gemini Flash**, as well as running the **separate genuine Local Offline Mode** via Docker Compose for disconnected hackathon demonstrations.

> **Honest Architecture Note:** Render hosts the public frontend and backend when users have internet access. A Render-hosted URL cannot stay reachable when a student's internet is disconnected. For a genuinely offline classroom demo, run the local Docker Compose stack described in Step 20.

---

## Prerequisites & Tier / Cost Reality Check

| Component | Free Tier Possible? | Limitations & Recommendations |
|---|---|---|
| Render Static Site (`mobot-frontend`) | Yes (Free) | Global CDN, SPA rewrite (`/* -> /index.html`), free HTTPS. |
| Render Web Service (`mobot-api`) | Free or Starter ($7/mo) | Free tier sleeps after 15 min idle (~30–60s cold start), 512 MB RAM, **ephemeral filesystem** (no persistent disk). Starter ($7/mo) unlocks persistent disk (`5 GB`) for `/var/data/media` and `/var/data/chroma`. |
| MongoDB Atlas | Yes (M0 Free) | 512 MB storage, sufficient for hackathon demos and student progress persistence. |
| Gemini Flash API | Yes (Free quota) | Rate-limited; keep `GEMINI_API_KEY` secret in backend env vars only. |
| Heavy AI models (`Sentence Transformers`, `Faster Whisper`, `Ollama Gemma`) | **No on Render Free** | Require 2–8 GB+ RAM (use Render Standard/Pro or run locally via Docker Compose). |

---

## 20-Step Render Deployment Checklist

### 1. Create a GitHub Repository
Create a new repository on GitHub (e.g., `mobot-klh-ai-tutor`).

### 2. Push the Complete Application
```bash
git init
git add .
git commit -m "Initial MO-Bot KLH AI Tutor release"
git branch -M main
git remote add origin https://github.com/<your-username>/mobot-klh-ai-tutor.git
git push -u origin main
```

### 3. Create a MongoDB Atlas Database
1. Sign up at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create an **M0 Free** cluster in a region close to Singapore (or your Render region).
3. Create database `mobot` (auto-created on first write).

### 4. Configure Secure Database Access
1. Under **Database Access**, create a strong user & password (avoid special URL characters or URL-encode them).
2. Under **Network Access**, allow Render outbound IPs (or `0.0.0.0/0` temporarily for hackathon setup with strong credentials, then tighten for production).
3. Copy your connection string:
   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/mobot?retryWrites=true&w=majority
   ```

### 5. Create the Gemini API Key
1. Open [Google AI Studio](https://aistudio.google.com/).
2. Generate an API key.
3. **Never** put this key in any `VITE_` variable or commit it to Git!

### 6. Connect GitHub to Render
1. Log in to [Render](https://render.com/).
2. Connect your GitHub account and grant access to your MO-Bot repository.

### 7. Configure the Render Blueprint or Individual Services
- **Blueprint (Recommended):** Click **New → Blueprint**, select your repo, and Render will automatically detect `mo-bot/render.yaml` (or copy `render.yaml` to repo root and adjust `rootDir`).
- **Consolidated vs Microservices:** By default `render.yaml` deploys:
  - `mobot-api` (Consolidated FastAPI gateway Web Service)
  - `mobot-frontend` (React Static Site)
  - Commented optional `pserv` definitions are included for separate private `rag-service` and `voice-service` when upgrading to a paid Render plan with private networking.

### 8. Add Backend Environment Variables (`mobot-api`)
Set these securely in Render's Environment tab:
- `GEMINI_API_KEY` = your Google AI Studio key
- `GEMINI_MODEL` = `gemini-2.0-flash`
- `MONGODB_URI` = your Atlas SRV connection string
- `MONGODB_DATABASE` = `mobot`
- `JWT_SECRET_KEY` = auto-generated strong random secret
- `ALLOW_LOCAL_FALLBACK` = `false` (forces real MongoDB Atlas in production!)
- `FRONTEND_URL` = `https://<your-frontend>.onrender.com` (update after Step 10)
- `CORS_ORIGINS` = `https://<your-frontend>.onrender.com`

### 9. Deploy the Backend
Trigger deploy on `mobot-api`. Render builds `mo-bot/backend/Dockerfile` (includes `ffmpeg`, `graphviz`, `python-pptx`, FastAPI) and runs:
```sh
uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
```
Wait for status **Live** and note your URL, e.g. `https://mobot-api.onrender.com`.

### 10. Deploy the Frontend
Set the single public env var on `mobot-frontend`:
- `VITE_API_BASE_URL` = `https://mobot-api.onrender.com/api/v1`

Deploy `mobot-frontend`. Render runs `npm ci && npm run build`, publishes `./dist`, and applies SPA rewrite `/* -> /index.html` so refreshing nested routes like `/classroom` or `/dashboard` never returns 404.

### 11. Configure Production Backend URL & CORS
Update `FRONTEND_URL` and `CORS_ORIGINS` on `mobot-api` with the exact final HTTPS URL of `mobot-frontend` (no trailing slash), then redeploy `mobot-api`.

### 12. Verify Health Endpoints
Open `https://mobot-api.onrender.com/api/v1/health`. Confirm:
- `"status": "ok"`
- `"storage_mode": "mongodb"`
- `"ai_providers.gemini.configured": true`
- `"ffmpeg_available": true`

### 13. Test Authentication
Log in on the deployed site with a newly registered student account or the seeded demo accounts:
- Student: `ananya@klh.edu.in` / `Student@123`
- Faculty: `dr.rajesh@klh.edu.in` / `Faculty@123`
- Admin: `admin@klh.edu.in` / `Admin@123`

*(Change or disable seeded demo accounts before any open institutional rollout.)*

### 14. Test AI Lesson Generation
From **AI Classroom** or **My Lessons**, generate a new lesson on a course topic. Verify the 7 real backend stages advance accurately and the generated slides cite real indexed documents.

### 15. Test PowerPoint Downloads
Click **Download PPT** in the AI Classroom. Open the downloaded `.pptx` in PowerPoint/LibreOffice and confirm KLH Red/Maroon/Navy styling, the real KLH University logo (un-distorted), citations, Mermaid flow summary, and embedded speaker notes.

### 16. Test Voice Narration
Click **Play** in the AI Classroom and switch between **English**, **Telugu**, and **Hindi**. Confirm narration plays cleanly and MO-Bot's mouth animates in sync with speaking audio.

### 17. Verify Database Persistence
Complete a lesson or quiz, refresh the browser, sign out, and sign back in. Confirm XP, quiz score, streak, and achievements persist from MongoDB Atlas.

### 18. Configure Persistent Storage (If Using Generated Media)
On Render Starter+ plans, `render.yaml` mounts a 5 GB disk at `/var/data` (`CHROMA_PERSIST_DIRECTORY=/var/data/chroma`, `MEDIA_DIRECTORY=/var/data/media`). On Render's Free plan (no persistent disks), generated PPTX files regenerate on demand and MongoDB Atlas persists all core records.

### 19. Test the Final Public URL
Verify HTTPS, mobile responsiveness, refreshing `/classroom`, `/dashboard`, `/faculty`, `/admin`, and checking browser DevTools console for zero CORS or mixed-content errors.

### 20. Start & Test the Separate Local Offline Deployment
For a genuine disconnected hackathon demonstration:
```bash
cd mo-bot
cp .env.example .env
# Start all microservices + MongoDB + ChromaDB + Ollama
docker compose up --build -d
# Pull Gemma 3 4B model once while connected to Wi-Fi
docker exec -it mobot-ollama ollama pull gemma3:4b
# Verify full local stack
curl http://localhost:8000/api/v1/health
```
Now **disconnect Wi-Fi** and open `http://localhost:5173`. Local Ollama Gemma, MongoDB, ChromaDB, Piper TTS (when `.onnx` model is mounted under `./backend/models/piper/`), Faster Whisper, and python-pptx continue teaching offline.
