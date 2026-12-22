import hashlib
import importlib.util
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import get_settings

EDGE_VOICES: Dict[str, Dict[str, str]] = {
    "en": {"voice": "en-IN-NeerjaNeural", "label": "English (India — Neerja)"},
    "te": {"voice": "te-IN-ShrutiNeural", "label": "Telugu (తెలుగు — Shruti)"},
    "hi": {"voice": "hi-IN-SwaraNeural", "label": "Hindi (हिन्दी — Swara)"},
}


class VoiceService:
    """Multilingual TTS (Edge TTS + Piper offline) & STT (Faster Whisper) with SHA-256 audio caching."""

    def status(self) -> Dict[str, Any]:
        settings = get_settings()
        edge_installed = importlib.util.find_spec("edge_tts") is not None
        whisper_installed = importlib.util.find_spec("faster_whisper") is not None
        piper_bin = shutil.which("piper")
        piper_model_exists = bool(settings.PIPER_MODEL_PATH and Path(settings.PIPER_MODEL_PATH).exists())
        offline_voices: List[str] = []
        if piper_bin and piper_model_exists:
            offline_voices.append("en")
        return {
            "edge_tts": {
                "installed": edge_installed,
                "voices": EDGE_VOICES,
            },
            "piper": {
                "installed": bool(piper_bin),
                "model_path": settings.PIPER_MODEL_PATH,
                "model_ready": piper_model_exists,
                "offline_languages": offline_voices,
            },
            "faster_whisper": {
                "installed": whisper_installed,
                "model": settings.WHISPER_MODEL,
            },
            "browser_speech_fallback": True,
        }

    def _cache_path(self, text: str, language: str, voice: str, ext: str) -> Path:
        settings = get_settings()
        audio_dir = settings.media_path / "audio"
        audio_dir.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256(f"{language}|{voice}|{text}".encode("utf-8")).hexdigest()[:24]
        return audio_dir / f"mobot_{language}_{digest}.{ext}"

    async def synthesize(self, text: str, language: str = "en", prefer_offline: bool = False) -> Dict[str, Any]:
        clean = (text or "").strip()
        if not clean:
            return {"ok": False, "error": "Empty text provided.", "engine": "none"}
        lang = language if language in EDGE_VOICES else "en"
        settings = get_settings()
        edge_meta = EDGE_VOICES[lang]

        # 1. Try Piper offline if requested or Edge unavailable
        piper_bin = shutil.which("piper")
        piper_model = Path(settings.PIPER_MODEL_PATH) if settings.PIPER_MODEL_PATH else None
        can_use_piper = bool(piper_bin and piper_model and piper_model.exists())

        if prefer_offline and can_use_piper:
            if lang != "en":
                out_path = self._cache_path(clean, "en", "piper-en", "wav")
                if not out_path.exists():
                    subprocess.run(
                        [str(piper_bin), "--model", str(piper_model), "--output_file", str(out_path)],
                        input=clean.encode("utf-8"),
                        check=True,
                        timeout=30,
                    )
                return {
                    "ok": True,
                    "engine": "piper",
                    "language": "en",
                    "requested_language": lang,
                    "audio_url": f"/api/v1/voice/file/{out_path.name}",
                    "file_path": str(out_path),
                    "cached": True,
                    "notice": (
                        f"Offline {lang.upper()} Piper voice model is not installed. "
                        "Using the installed English offline voice instead."
                    ),
                }
            out_path = self._cache_path(clean, lang, "piper-en", "wav")
            if not out_path.exists():
                subprocess.run(
                    [str(piper_bin), "--model", str(piper_model), "--output_file", str(out_path)],
                    input=clean.encode("utf-8"),
                    check=True,
                    timeout=30,
                )
            return {
                "ok": True,
                "engine": "piper",
                "language": lang,
                "audio_url": f"/api/v1/voice/file/{out_path.name}",
                "file_path": str(out_path),
                "cached": False,
                "notice": None,
            }

        # 2. Try Edge TTS neural voice (supports EN, TE, HI)
        if importlib.util.find_spec("edge_tts") is not None:
            voice = edge_meta["voice"]
            out_path = self._cache_path(clean, lang, voice, "mp3")
            if out_path.exists() and out_path.stat().st_size > 0:
                return {
                    "ok": True,
                    "engine": "edge_tts",
                    "voice": voice,
                    "language": lang,
                    "audio_url": f"/api/v1/voice/file/{out_path.name}",
                    "file_path": str(out_path),
                    "cached": True,
                    "notice": None,
                }
            try:
                import edge_tts

                comm = edge_tts.Communicate(clean, voice)
                await comm.save(str(out_path))
                if out_path.exists() and out_path.stat().st_size > 0:
                    return {
                        "ok": True,
                        "engine": "edge_tts",
                        "voice": voice,
                        "language": lang,
                        "audio_url": f"/api/v1/voice/file/{out_path.name}",
                        "file_path": str(out_path),
                        "cached": False,
                        "notice": None,
                    }
            except Exception as exc:
                pass

        # 3. Transparent fallback message to browser SpeechSynthesis (never pretend server audio was saved)
        lang_notice = None
        if lang in ("te", "hi"):
            lang_notice = (
                f"Server TTS for {edge_meta['label']} is not currently installed or offline. "
                "Using your browser's compatible Speech Synthesis voice as fallback (if available)."
            )
        else:
            lang_notice = (
                "Server TTS (Edge TTS / Piper) is not installed on this host. "
                "Using browser Speech Synthesis for live classroom narration."
            )
        return {
            "ok": False,
            "engine": "browser_speech_fallback",
            "language": lang,
            "voice": edge_meta["voice"],
            "audio_url": None,
            "notice": lang_notice,
        }

    def transcribe_file(self, file_path: Path, language: Optional[str] = None) -> Dict[str, Any]:
        settings = get_settings()
        if importlib.util.find_spec("faster_whisper") is None:
            return {
                "ok": False,
                "error": "Faster Whisper is not installed on this host. Install backend/requirements-ai.txt or use the browser microphone (Web Speech API).",
                "engine": "none",
            }
        try:
            from faster_whisper import WhisperModel

            model = WhisperModel(settings.WHISPER_MODEL, device="cpu", compute_type="int8")
            segments, info = model.transcribe(str(file_path), language=language or None)
            text = " ".join(seg.text.strip() for seg in segments).strip()
            return {
                "ok": True,
                "text": text,
                "language": info.language,
                "engine": "faster_whisper",
            }
        except Exception as exc:
            return {"ok": False, "error": str(exc), "engine": "faster_whisper"}


voice_service = VoiceService()
