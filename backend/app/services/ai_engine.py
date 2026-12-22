import json
import re
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings
from app.services.rag_service import extract_best_sentences

LANGUAGE_NAMES = {
    "en": "English",
    "te": "Telugu (తెలుగు)",
    "hi": "Hindi (हिन्दी)",
}


def _strip_json_fences(text: str) -> str:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _detect_small_talk(question: str) -> Optional[str]:
    q = re.sub(r"[^a-zA-Z0-9\s]", "", question.lower()).strip()
    if q in {"hi", "hello", "hey", "hii", "hiii", "good morning", "good afternoon", "good evening", "namaste", "hello mobot", "hi mobot", "hey mobot"}:
        return (
            "Hello! I'm **MO-Bot**, your KLH AI Tutor. Ask me anything about your indexed courses — "
            "like **Data Structures & Algorithms** (BFS, DFS, stacks, queues, BST, DP), "
            "**Distributed Caching & Redis** (TTL, cache-aside, persistence), "
            "**Applied ML & RAG** (chunking, embeddings, ChromaDB), or "
            "**Operating Systems** (processes, threads, scheduling, deadlocks, paging)!"
        )
    if q in {"who are you", "what are you", "what can you do", "help"}:
        return (
            "I'm **MO-Bot**, KLH University's source-grounded AI Tutor! Here's what I can do:\n"
            "- Answer doubts directly from your indexed course notes with page & section citations\n"
            "- Switch to **All KLH Courses** mode to automatically find the right subject\n"
            "- Generate structured lessons, Mermaid flowcharts, and official KLH PowerPoint (`.pptx`) decks\n"
            "- Quiz you in **Quiz Arena** and evaluate spoken answers in the **Viva Room**"
        )
    if q in {"thanks", "thank you", "thankyou", "ty", "awesome", "great", "nice", "ok", "okay"}:
        return "You're very welcome! Ask me another concept whenever you're ready, or hop into **Quiz Arena** to earn XP!"
    if q in {"bye", "goodbye", "see you"}:
        return "See you next study session! Remember, rest days are always okay — MO-Bot will be right here when you return."
    return None


class AIEngine:
    """Unified AI engine: Gemini Flash (hosted) -> Ollama Gemma (local offline) -> smart extractive grounded synthesizer."""

    async def probe_providers(self) -> Dict[str, Any]:
        settings = get_settings()
        gemini_configured = bool(settings.GEMINI_API_KEY.strip())
        ollama_ok = False
        ollama_models: List[str] = []
        try:
            async with httpx.AsyncClient(timeout=1.5) as client:
                r = await client.get(f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/tags")
                if r.status_code == 200:
                    ollama_ok = True
                    data = r.json()
                    ollama_models = [m.get("name", "") for m in data.get("models", [])]
        except Exception:
            ollama_ok = False
        resolved_ollama = await self._resolve_ollama_model(
            settings.OLLAMA_BASE_URL.rstrip("/"), settings.OLLAMA_MODEL or "gemma3:4b"
        ) if ollama_ok else None
        return {
            "gemini": {
                "configured": gemini_configured,
                "model": settings.GEMINI_MODEL,
                "status": "ready" if gemini_configured else "missing_api_key",
            },
            "ollama": {
                "configured": bool(settings.OLLAMA_BASE_URL.strip()),
                "base_url": settings.OLLAMA_BASE_URL,
                "model": resolved_ollama or settings.OLLAMA_MODEL,
                "configured_model": settings.OLLAMA_MODEL,
                "reachable": ollama_ok,
                "installed_models": ollama_models,
                "status": "ready" if (ollama_ok and resolved_ollama) else "unreachable",
            },
            "active_mode": (
                "gemini" if gemini_configured else ("ollama" if (ollama_ok and resolved_ollama) else "extractive_offline")
            ),
        }

    async def _call_gemini(self, prompt: str, system: str = "", json_mode: bool = False) -> Optional[str]:
        settings = get_settings()
        api_key = settings.GEMINI_API_KEY.strip()
        if not api_key:
            return None
        model = settings.GEMINI_MODEL.strip() or "gemini-2.0-flash"
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload: Dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 2048},
        }
        if system:
            payload["systemInstruction"] = {"parts": [{"text": system}]}
        if json_mode:
            payload["generationConfig"]["responseMimeType"] = "application/json"
        try:
            async with httpx.AsyncClient(timeout=35.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    candidates = data.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        text = "".join(p.get("text", "") for p in parts).strip()
                        if text:
                            return text
        except Exception:
            return None
        return None

    async def _resolve_ollama_model(self, base: str, preferred: str) -> Optional[str]:
        """Returns preferred model if installed, else auto-selects a real installed local Ollama model."""
        try:
            async with httpx.AsyncClient(timeout=0.8) as client:
                ping = await client.get(f"{base}/api/tags")
                if ping.status_code != 200:
                    return None
                models = [m.get("name", "") for m in ping.json().get("models", []) if m.get("name")]
                if not models:
                    return None
                if preferred and preferred in models:
                    return preferred
                # Prefer strong fast instruct models if preferred (e.g. gemma3:4b) is not pulled
                for prefix in ("gemma", "llama3.2", "llama3", "qwen2.5", "qwen", "mistral"):
                    for m in models:
                        if m.lower().startswith(prefix):
                            return m
                return models[0]
        except Exception:
            return None

    async def _call_ollama(self, prompt: str, system: str = "", json_mode: bool = False) -> Optional[str]:
        settings = get_settings()
        base = settings.OLLAMA_BASE_URL.rstrip("/")
        if not base:
            return None
        chosen_model = await self._resolve_ollama_model(base, settings.OLLAMA_MODEL or "gemma3:4b")
        if not chosen_model:
            return None
        url = f"{base}/api/generate"
        full_prompt = f"{system}\n\n{prompt}".strip() if system else prompt
        payload: Dict[str, Any] = {
            "model": chosen_model,
            "prompt": full_prompt,
            "stream": False,
        }
        if json_mode:
            payload["format"] = "json"
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    text = (resp.json().get("response") or "").strip()
                    if text:
                        return text
        except Exception:
            return None
        return None

    async def generate(self, prompt: str, system: str = "", json_mode: bool = False) -> Tuple[Optional[str], str]:
        text = await self._call_gemini(prompt, system=system, json_mode=json_mode)
        if text:
            return text, "gemini"
        text = await self._call_ollama(prompt, system=system, json_mode=json_mode)
        if text:
            return text, "ollama"
        return None, "extractive_offline"

    async def answer_question(
        self,
        question: str,
        citations: List[Dict[str, Any]],
        language: str = "en",
        course_title: str = "",
        mode: str = "qa",
        cross_course_match: bool = False,
    ) -> Dict[str, Any]:
        lang_label = LANGUAGE_NAMES.get(language, "English")
        context_block = "\n\n".join(
            f"[Source {i+1}: {c['document_title']}, p.{c['page']}, {c['section']}]\n{c['text']}"
            for i, c in enumerate(citations)
        )
        if citations:
            system = (
                "You are MO-Bot, KLH University's friendly, encouraging, academically rigorous AI Tutor. "
                f"Respond in {lang_label}. "
                "Ground EVERY factual claim strictly in the provided course sources and cite them as [Source N]. "
                "Keep your answer concise, clear, and well-structured with bullet points."
            )
            prompt = (
                f"Course: {course_title}\nMode: {mode}\nStudent question: {question}\n\n"
                f"Indexed course sources:\n{context_block}\n\n"
                "Provide a clear, accurate, encouraging answer tailored directly to the student's question."
            )
        else:
            system = (
                "You are MO-Bot, KLH University's friendly, encouraging AI Tutor. "
                f"Respond in {lang_label}. "
                "The student asked a general question not found in the indexed course notes. "
                "Briefly note it is outside the uploaded notes, then give a clear, accurate, concise explanation (with 2-4 helpful bullet points)."
            )
            prompt = f"Student question: {question}\nMode: {mode}\nGive a helpful university-level answer."

        raw, provider = await self.generate(prompt, system=system)
        if raw:
            return {
                "answer": raw,
                "provider": provider,
                "language": language,
                "grounded": bool(citations),
                "disclaimer": (
                    None
                    if citations
                    else "General AI tutor answer (this topic was not in your currently indexed KLH course notes)."
                ),
            }

        # Check greetings / meta questions first in offline mode
        small_talk = _detect_small_talk(question)
        if small_talk and mode == "qa":
            return {
                "answer": small_talk,
                "provider": "extractive_offline",
                "language": language,
                "grounded": False,
                "disclaimer": "Friendly offline greeting — no Gemini/Ollama call needed.",
            }

        # Honest out-of-scope response when NO source passages actually match!
        if not citations:
            scope = f"**{course_title}**" if course_title else "your indexed KLH course notes"
            if language == "te":
                msg = (
                    f"నేను {scope} మరియు ఇతర కోర్సు నోట్స్ అన్నింటిలో వెతికాను, కానీ **\"{question}\"** "
                    "అనే అంశం ప్రస్తుతం ఇండెక్స్ చేసిన నోట్స్‌లో లేదు. తప్పుడు సమాచారం ఇవ్వకుండా స్పష్టంగా చెప్తున్నాను!\n\n"
                    "- ఈ అంశం నోట్స్‌ను **Faculty Studio** లో అప్‌లోడ్ చేయవచ్చు.\n"
                    "- లేదా `GEMINI_API_KEY` / స్థానిక `Ollama` (`gemma3:4b`) కనెక్ట్ చేస్తే ఏ అంశానికైనా తెలుగులో సమాధానం ఇస్తాను."
                )
            elif language == "hi":
                msg = (
                    f"मैंने {scope} और बाकी सभी कोर्स नोट्स में खोजा, लेकिन **\"{question}\"** "
                    "अभी इंडेक्स किए गए नोट्स में नहीं है। इसलिए मैं गलत या असंबद्ध जानकारी नहीं दूँगा!\n\n"
                    "- आप इस विषय के नोट्स **Faculty Studio** में अपलोड कर सकते हैं।\n"
                    "- या किसी भी सामान्य प्रश्न के उत्तर के लिए `GEMINI_API_KEY` / लोकल `Ollama` (`gemma3:4b`) कनेक्ट करें।"
                )
            else:
                msg = (
                    f"I searched {scope} (and checked all other indexed KLH courses), and **\"{question}\"** "
                    "isn't covered in your currently indexed notes yet — so I won't return unrelated passages!\n\n"
                    "**What you can do:**\n"
                    "- Try asking about your indexed topics: **Processes & Threads**, **CPU Scheduling**, **Deadlocks**, **Paging**, **BFS / DFS**, **Stacks / Queues**, **BST**, **Dynamic Programming**, **Redis & TTL**, or **RAG & Embeddings**.\n"
                    "- Upload lecture notes for this topic in **Faculty Studio** so I can answer with real citations.\n"
                    "- Connect `GEMINI_API_KEY` (hosted) or local `Ollama` (`gemma3:4b`) for open-ended answers on any topic."
                )
            return {
                "answer": msg,
                "provider": "extractive_offline",
                "language": language,
                "grounded": False,
                "disclaimer": "No matching passages found in indexed notes (Gemini/Ollama not currently connected).",
            }

        # Smart sentence-level extractive synthesis (distinct & tailored to the user's exact query!)
        extracted = extract_best_sentences(question, citations[:3], max_per_chunk=2)
        lines: List[str] = []
        if cross_course_match:
            matched_course = citations[0].get("course_title") or "another KLH course"
            lines.append(
                f"I didn't find that in **{course_title}**, so I checked your other courses and found a match in **{matched_course}**:"
            )
        else:
            top_sec = extracted[0]["section"] if extracted else "your course notes"
            lines.append(f"Here's what **{top_sec}** says about your question:")
        lines.append("")

        for idx, item in enumerate(extracted, start=1):
            label = f"**[{idx}] {item['document_title']} (p.{item['page']} — {item['section']})**"
            if mode == "hint":
                first_sent = re.split(r"(?<=[.!?])\s+", item["excerpt"])[0]
                lines.append(f"- Hint {label}: {first_sent}")
            else:
                lines.append(f"- {label}: {item['excerpt']}")

        if mode == "practice":
            sec_name = extracted[0]["section"] if extracted else "this concept"
            lines.extend([
                "",
                "**Quick Practice Check:**",
                f"1. In your own words, define **{sec_name}** and give one scenario where it applies.",
                f"2. Compare the main trade-off highlighted in **{extracted[0]['document_title']}**.",
            ])

        if language == "te":
            lines.extend([
                "",
                "గమనిక: పూర్తి తెలుగు వివరణకు `GEMINI_API_KEY` లేదా స్థానిక Ollama ను కనెక్ట్ చేయండి.",
            ])
        elif language == "hi":
            lines.extend([
                "",
                "नोट: पूर्ण हिन्दी व्याख्या के लिए `GEMINI_API_KEY` या लोकल Ollama कनेक्ट करें।",
            ])

        return {
            "answer": "\n".join(lines),
            "provider": "extractive_offline",
            "language": language,
            "grounded": True,
            "disclaimer": "Sentence-level grounded answer from your indexed notes (connect Gemini/Ollama for conversational synthesis).",
        }

    async def build_lesson_slides(
        self,
        course_title: str,
        topic: str,
        citations: List[Dict[str, Any]],
        language: str = "en",
        slide_count: int = 6,
    ) -> Tuple[List[Dict[str, Any]], str]:
        lang_label = LANGUAGE_NAMES.get(language, "English")
        context = "\n\n".join(
            f"[S{i+1}] {c['document_title']} (p.{c['page']}): {c['text']}"
            for i, c in enumerate(citations)
        )
        system = (
            "You are MO-Bot creating a university-level KLH lecture deck. "
            f"Write all visible text and narration in {lang_label}. "
            "Return STRICT JSON array of slides only. Each slide object MUST have: "
            "slide_number (int), title (str), bullets (list of 3-5 short strings), "
            "narration (str, natural teacher script 2-3 sentences), "
            "caption (str, concise subtitle), mermaid (str or empty string, simple flowchart TD), "
            "citations (list of strings like 'Source Title, p.1')."
        )
        prompt = (
            f"Course: {course_title}\nLesson Topic: {topic}\nSlide count: {slide_count}\n\n"
            f"Source material:\n{context}\n\n"
            "Create an engaging, logically sequenced lesson with at least one Mermaid flowchart diagram."
        )
        raw, provider = await self.generate(prompt, system=system, json_mode=True)
        if raw:
            try:
                parsed = json.loads(_strip_json_fences(raw))
                slides_data = parsed.get("slides") if isinstance(parsed, dict) else parsed
                if isinstance(slides_data, list) and len(slides_data) >= 2:
                    cleaned = []
                    for i, s in enumerate(slides_data, start=1):
                        cleaned.append({
                            "slide_number": i,
                            "title": str(s.get("title", f"Section {i}")),
                            "bullets": [str(b) for b in (s.get("bullets") or [])][:5],
                            "narration": str(s.get("narration", "")),
                            "caption": str(s.get("caption") or s.get("narration", ""))[:220],
                            "mermaid": str(s.get("mermaid") or ""),
                            "citations": [str(c) for c in (s.get("citations") or [])][:3],
                        })
                    return cleaned, provider
            except Exception:
                pass

        # Real extractive slide builder grounded directly in indexed chunks
        slides: List[Dict[str, Any]] = [
            {
                "slide_number": 1,
                "title": f"{topic}: Overview & Objectives",
                "bullets": [
                    f"Course: {course_title}",
                    "Understand the core principles directly from indexed KLH course material",
                    "Trace real examples, workflows, and architectural flowcharts",
                    "Verify mastery with source-grounded knowledge checks",
                ],
                "narration": (
                    f"Welcome to this MO-Bot lesson on {topic} in {course_title}. "
                    "We will walk through each key idea grounded in your official course notes and finish with a quick knowledge check."
                ),
                "caption": f"Welcome! Today we are exploring {topic} in {course_title}.",
                "mermaid": (
                    f"flowchart LR\n  A[\"{topic[:24]}\"] --> B[\"Core Concepts\"]\n"
                    "  B --> C[\"Architecture & Flow\"]\n  C --> D[\"Knowledge Check\"]"
                ),
                "citations": [f"{citations[0]['document_title']}, p.{citations[0]['page']}"] if citations else [],
            }
        ]
        for idx, ch in enumerate(citations[: max(1, slide_count - 2)], start=2):
            sentences = [
                s.strip() for s in re.split(r"(?<=[.!?])\s+", ch["text"].replace("\n", " "))
                if len(s.strip()) > 18
            ]
            bullets = sentences[:4] if sentences else [ch["text"][:140]]
            mermaid = ""
            if idx == 2:
                mermaid = (
                    "flowchart TD\n"
                    f"  N1[\"Input / Concept\"] --> N2[\"{ch['section'][:26]}\"]\n"
                    "  N2 --> N3[\"Applied Behavior\"]\n"
                    "  N3 --> N4[\"Verified Outcome\"]"
                )
            narration = " ".join(bullets[:2])
            slides.append({
                "slide_number": idx,
                "title": ch["section"][:65] if ch.get("section") else f"Core Idea {idx - 1}",
                "bullets": [b[:155] for b in bullets],
                "narration": narration[:420],
                "caption": (bullets[0] if bullets else ch["text"])[:200],
                "mermaid": mermaid,
                "citations": [f"{ch['document_title']}, p.{ch['page']}"],
            })
        slides.append({
            "slide_number": len(slides) + 1,
            "title": "Summary & Knowledge Check",
            "bullets": [
                f"Reviewed {max(0, len(slides) - 1)} grounded source sections on {topic}",
                "Use Ask MO-Bot or Raise Hand to revisit any concept with citations",
                "Take the Quiz Arena challenge to unlock XP and achievement badges",
                "Download the official KLH-branded PPTX deck for offline revision",
            ],
            "narration": (
                f"Wonderful work completing {topic}! "
                "Let's celebrate this milestone and test your understanding in the Knowledge Check."
            ),
            "caption": "Great job completing the lesson! Ready for the Knowledge Check?",
            "mermaid": "",
            "citations": [f"{c['document_title']}, p.{c['page']}" for c in citations[:2]],
        })
        return slides, "extractive_offline"

    async def evaluate_viva(
        self,
        question: str,
        student_answer: str,
        citations: List[Dict[str, Any]],
        language: str = "en",
    ) -> Dict[str, Any]:
        context = "\n".join(f"- {c['document_title']} p.{c['page']}: {c['text'][:300]}" for c in citations[:3])
        prompt = (
            f"Viva Question: {question}\nStudent Answer: {student_answer}\n\n"
            f"Reference Material:\n{context}\n\n"
            "Return JSON with keys: score (0-100 int), feedback (encouraging academic string), "
            "strengths (list of short strings), improvements (list of short strings), "
            "follow_up_question (str)."
        )
        raw, provider = await self.generate(
            prompt,
            system="You are MO-Bot conducting a supportive university viva voce exam. Return strict JSON.",
            json_mode=True,
        )
        if raw:
            try:
                data = json.loads(_strip_json_fences(raw))
                return {
                    "score": max(0, min(100, int(data.get("score", 70)))),
                    "feedback": str(data.get("feedback", "")),
                    "strengths": [str(x) for x in data.get("strengths", [])],
                    "improvements": [str(x) for x in data.get("improvements", [])],
                    "follow_up_question": str(data.get("follow_up_question", "")),
                    "provider": provider,
                }
            except Exception:
                pass

        ans_words = set(re.findall(r"[a-zA-Z]{3,}", student_answer.lower()))
        ref_text = " ".join(c["text"] for c in citations).lower()
        ref_words = set(re.findall(r"[a-zA-Z]{4,}", ref_text))
        overlap = sorted(ans_words & ref_words)
        length_bonus = min(30, len(ans_words) * 2)
        concept_score = min(70, len(overlap) * 10)
        score = min(98, max(20 if ans_words else 0, length_bonus + concept_score))
        missing = [w for w in list(ref_words)[:20] if w not in ans_words and len(w) > 5][:3]
        return {
            "score": score,
            "feedback": (
                "Great effort explaining the concept clearly! "
                if score >= 65
                else "Nice start — try weaving in a couple more key terms from your course notes to make your answer stronger."
            ),
            "strengths": [f"Correctly referenced concept: {w}" for w in overlap[:3]] or ["Clear attempt in your own words"],
            "improvements": [f"Consider mentioning '{w}' from the source notes" for w in missing] or ["Add a concise real-world example"],
            "follow_up_question": "Can you give one practical example where this concept improves system behavior or performance?",
            "provider": "extractive_offline",
        }


ai_engine = AIEngine()
