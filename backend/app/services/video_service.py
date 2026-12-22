import re
import shutil
import subprocess
import textwrap
from pathlib import Path
from typing import Any, Dict, List

from PIL import Image, ImageDraw, ImageFont

from app.core.config import get_settings


def _load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
        if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _paste_logo(img: Image.Image, logo_path: Path, xy: tuple[int, int], max_h: int) -> None:
    if not logo_path.exists():
        return
    with Image.open(logo_path).convert("RGBA") as lg:
        ratio = lg.width / max(1, lg.height)
        nh = max_h
        nw = int(nh * ratio)
        resized = lg.resize((nw, nh), Image.Resampling.LANCZOS)
        # Draw crisp white rounded pill backing for visibility on dark frames
        img.paste(resized, xy, resized)


def _draw_mini_mobot(draw: ImageDraw.ImageDraw, cx: int, cy: int) -> None:
    # Antenna
    draw.line([(cx, cy - 38), (cx, cy - 52)], fill="#B80019", width=3)
    draw.ellipse([(cx - 6, cy - 60), (cx + 6, cy - 48)], fill="#E9D5FF", outline="#B80019", width=2)
    # Rounded head
    draw.rounded_rectangle([(cx - 38, cy - 38), (cx + 38, cy + 20)], radius=20, fill="#FFFFFF", outline="#31243E", width=3)
    # Face screen
    draw.rounded_rectangle([(cx - 28, cy - 26), (cx + 28, cy + 10)], radius=12, fill="#31243E")
    # Eyes
    draw.ellipse([(cx - 17, cy - 16), (cx - 7, cy - 6)], fill="#E9D5FF")
    draw.ellipse([(cx + 7, cy - 16), (cx + 17, cy - 6)], fill="#E9D5FF")
    # Cheeks
    draw.ellipse([(cx - 26, cy - 2), (cx - 18, cy + 4)], fill="#FCE7F3")
    draw.ellipse([(cx + 18, cy - 2), (cx + 26, cy + 4)], fill="#FCE7F3")
    # Smile
    draw.arc([(cx - 9, cy - 6), (cx + 9, cy + 5)], start=0, end=180, fill="#FFFFFF", width=2)
    # Body
    draw.rounded_rectangle([(cx - 26, cy + 24), (cx + 26, cy + 64)], radius=14, fill="#FFFFFF", outline="#31243E", width=3)
    draw.rounded_rectangle([(cx - 14, cy + 36), (cx + 14, cy + 52)], radius=5, fill="#B80019")


def _render_frame(out_path: Path, title: str, bullets: List[str], caption: str, footer: str, slide_label: str, is_cover: bool = False) -> None:
    settings = get_settings()
    W, H = 1280, 720
    bg = "#14213D" if is_cover else "#FFF8ED"
    img = Image.new("RGB", (W, H), bg)
    draw = ImageDraw.Draw(img)

    if is_cover:
        draw.rectangle([(0, 0), (36, H)], fill="#B80019")
        draw.rectangle([(0, H - 72), (W, H)], fill="#7A0010")
        draw.rounded_rectangle([(86, 56), (370, 148)], radius=16, fill="#FFFFFF")
        _paste_logo(img, settings.klh_logo_path, (108, 68), 68)
        f_title = _load_font(48, bold=True)
        f_sub = _load_font(24)
        y = 240
        for line in textwrap.wrap(title, width=32)[:3]:
            draw.text((88, y), line, font=f_title, fill="#FFFFFF")
            y += 62
        draw.text((88, y + 20), footer, font=f_sub, fill="#FCE7F3")
        _draw_mini_mobot(draw, 1080, 360)
    else:
        draw.rectangle([(0, 0), (W, 18)], fill="#B80019")
        draw.rectangle([(0, 18), (W, 26)], fill="#14213D")
        f_hdr = _load_font(34, bold=True)
        f_body = _load_font(24)
        f_cap = _load_font(20)
        f_sm = _load_font(18, bold=True)
        draw.text((64, 52), title[:54], font=f_hdr, fill="#14213D")
        _paste_logo(img, settings.klh_logo_path, (1030, 44), 56)
        draw.line([(64, 118), (1216, 118)], fill="#B80019", width=4)

        draw.rounded_rectangle([(64, 144), (1010, 560)], radius=24, fill="#FFFFFF", outline="#E9D5FF", width=3)
        y = 178
        for b in bullets[:5]:
            wrapped = textwrap.wrap(b, width=56)[:2]
            for i, line in enumerate(wrapped):
                prefix = "•  " if i == 0 else "    "
                draw.text((96, y), prefix + line, font=f_body, fill="#31243E")
                y += 34
            y += 14
            if y > 520:
                break

        _draw_mini_mobot(draw, 1126, 360)

        # Captions bar
        draw.rounded_rectangle([(64, 580), (1216, 650)], radius=16, fill="#31243E")
        cap_line = textwrap.wrap(caption or "", width=96)[:2]
        cy = 594 if len(cap_line) > 1 else 604
        for cl in cap_line:
            draw.text((88, cy), cl, font=f_cap, fill="#FFFFFF")
            cy += 24

        # Footer
        draw.rectangle([(0, 668), (W, H)], fill="#14213D")
        draw.text((64, 682), footer[:95], font=f_sm, fill="#E2E8F0")
        draw.text((1110, 682), slide_label, font=f_sm, fill="#FCE7F3")

    img.save(str(out_path), "PNG")


def is_ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def generate_srt(lesson: Dict[str, Any], seconds_per_slide: int = 8) -> str:
    def _fmt(sec: int) -> str:
        h = sec // 3600
        m = (sec % 3600) // 60
        s = sec % 60
        return f"{h:02d}:{m:02d}:{s:02d},000"

    entries = []
    t = 0
    slides = lesson.get("slides", [])
    # Intro
    entries.append(f"1\n{_fmt(t)} --> {_fmt(t + 4)}\n{lesson.get('title', 'MO-Bot Lesson')}\n")
    t += 4
    for i, sl in enumerate(slides, start=2):
        cap = (sl.get("caption") or sl.get("narration") or sl.get("title") or "").strip()
        entries.append(f"{i}\n{_fmt(t)} --> {_fmt(t + seconds_per_slide)}\n{cap}\n")
        t += seconds_per_slide
    return "\n".join(entries)


def export_lecture_mp4(lesson: Dict[str, Any], course: Dict[str, Any]) -> Dict[str, Any]:
    """Exports a real H.264 MP4 lecture video using FFmpeg (KLH logo, slides, captions, opening/closing screens)."""
    settings = get_settings()
    if not is_ffmpeg_available():
        return {
            "ok": False,
            "error": (
                "FFmpeg is not installed on this server/machine. Install FFmpeg (or run via Docker Compose) "
                "to enable MP4 lecture video export. PowerPoint (.pptx) export and SRT captions remain available!"
            ),
            "ffmpeg_available": False,
        }

    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "_", lesson.get("id", "lesson"))
    work_dir = settings.media_path / "video" / safe_id
    work_dir.mkdir(parents=True, exist_ok=True)
    frames: List[tuple[Path, int]] = []

    cover_path = work_dir / "00_cover.png"
    _render_frame(
        cover_path,
        lesson.get("title", "MO-Bot Lesson"),
        [],
        "",
        f"{course.get('code', 'KLH')} • {course.get('title', '')}  |  MO-Bot KLH AI Tutor",
        "Intro",
        is_cover=True,
    )
    frames.append((cover_path, 4))

    slides = lesson.get("slides", [])
    for idx, sd in enumerate(slides, start=1):
        fp = work_dir / f"{idx:02d}_slide.png"
        _render_frame(
            fp,
            sd.get("title", f"Slide {idx}"),
            sd.get("bullets") or [],
            sd.get("caption") or sd.get("narration") or "",
            "Sources: " + (", ".join(sd.get("citations") or []) or "KLH Course Pack"),
            f"Slide {idx}/{len(slides)}",
        )
        frames.append((fp, 8))

    outro_path = work_dir / "99_outro.png"
    _render_frame(
        outro_path,
        "Thank You for Learning with MO-Bot!",
        [],
        "",
        "KLH University  •  One Tutor. Every Course. Endless Possibilities.",
        "Outro",
        is_cover=True,
    )
    frames.append((outro_path, 4))

    concat_file = work_dir / "concat.txt"
    lines = []
    for path, dur in frames:
        escaped = str(path.resolve()).replace("\\", "/")
        lines.append(f"file '{escaped}'\nduration {dur}")
    last_escaped = str(frames[-1][0].resolve()).replace("\\", "/")
    lines.append(f"file '{last_escaped}'")
    concat_file.write_text("\n".join(lines), encoding="utf-8")

    out_mp4 = settings.media_path / "video" / f"mobot_klh_{safe_id}.mp4"
    cmd = [
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0", "-i", str(concat_file),
        "-vsync", "vfr", "-pix_fmt", "yuv420p",
        "-c:v", "libx264", "-preset", "veryfast",
        "-r", "24",
        str(out_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if res.returncode != 0 or not out_mp4.exists():
        return {
            "ok": False,
            "error": f"FFmpeg failed: {res.stderr[-300:]}",
            "ffmpeg_available": True,
        }

    return {
        "ok": True,
        "file_path": str(out_mp4),
        "filename": out_mp4.name,
        "ffmpeg_available": True,
    }
