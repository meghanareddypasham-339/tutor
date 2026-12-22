import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Hand,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { KLHLogo } from '../components/KLHLogo';
import { MoBotMascot } from '../components/MoBotMascot';
import { MermaidDiagram } from '../components/MermaidDiagram';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, apiFetch, downloadFile } from '../lib/api';
import { LANGUAGE_META, cn } from '../lib/utils';
import type { Citation, Course, Lesson, MoBotState } from '../types';

export const AIClassroom: React.FC = () => {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { language, isOffline } = useAuth();

  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);

  // Playback state
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [activeBullet, setActiveBullet] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lessonCompletedModal, setLessonCompletedModal] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  // Ask MO-Bot panel state
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);
  const [chatItems, setChatItems] = useState<
    { role: 'user' | 'bot'; text: string; citations?: Citation[]; provider?: string; disclaimer?: string | null }[]
  >([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const bulletTimerRef = useRef<number | null>(null);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (bulletTimerRef.current) {
      window.clearInterval(bulletTimerRef.current);
      bulletTimerRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  // Load courses & lessons
  useEffect(() => {
    Promise.all([apiFetch<Course[]>('/courses'), apiFetch<Lesson[]>('/lessons')])
      .then(([cs, ls]) => {
        setCourses(cs);
        setLessons(ls);
        let target: Lesson | undefined;
        if (lessonId) target = ls.find((l) => l.id === lessonId);
        if (!target && ls.length) target = ls[0];
        if (target) {
          setSelectedCourseId(target.course_id);
          setLesson(target);
          setSlideIdx(target.progress?.current_slide ? Math.min(target.progress.current_slide, target.slides.length - 1) : 0);
        } else if (cs.length) {
          setSelectedCourseId(cs[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [lessonId]);

  // Save real progress when slide changes
  useEffect(() => {
    if (!lesson) return;
    apiFetch('/progress', {
      method: 'POST',
      body: JSON.stringify({
        lesson_id: lesson.id,
        course_id: lesson.course_id,
        current_slide: slideIdx,
        total_slides: lesson.slides.length,
        completed: slideIdx === lesson.slides.length - 1 && lessonCompletedModal,
        minutes_spent: 1,
      }),
    }).catch(() => {});
  }, [slideIdx, lesson, lessonCompletedModal]);

  const currentSlide = lesson?.slides?.[slideIdx];

  // Clean up on unmount
  useEffect(() => () => stopAudio(), [stopAudio]);

  // Animate bullet highlight while playing
  const startBulletTicker = useCallback((bulletCount: number) => {
    if (bulletTimerRef.current) window.clearInterval(bulletTimerRef.current);
    setActiveBullet(0);
    if (bulletCount <= 1) return;
    let cur = 0;
    bulletTimerRef.current = window.setInterval(() => {
      cur = (cur + 1) % bulletCount;
      setActiveBullet(cur);
    }, Math.max(1800, 3200 / speed));
  }, [speed]);

  const playCurrentSlide = useCallback(async () => {
    if (!currentSlide) return;
    stopAudio();
    setHandRaised(false);
    setVoiceNotice(null);
    setIsPlaying(true);
    const text = currentSlide.narration || currentSlide.caption || currentSlide.title;
    startBulletTicker(currentSlide.bullets?.length || 0);

    try {
      const res = await apiFetch('/voice/synthesize', {
        method: 'POST',
        body: JSON.stringify({
          text,
          language,
          prefer_offline: isOffline,
        }),
      });
      if (res.notice) setVoiceNotice(res.notice);

      if (res.ok && res.audio_url) {
        const audio = new Audio(`${API_BASE_URL.replace(/\/api\/v1$/, '')}${res.audio_url}`);
        audio.crossOrigin = 'anonymous';
        audio.playbackRate = speed;
        audio.volume = muted ? 0 : volume;
        audioRef.current = audio;

        // Real Web Audio API analyser for audio-synced mouth movement!
        try {
          const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
          const ctx = audioCtxRef.current || new Ctx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          src.connect(analyser);
          analyser.connect(ctx.destination);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length / 255;
            setAudioLevel(Math.min(1, avg * 2.6));
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        } catch {
          // Graceful fallback if analyser blocked
        }

        audio.onended = () => {
          setIsPlaying(false);
          setAudioLevel(0);
          if (bulletTimerRef.current) window.clearInterval(bulletTimerRef.current);
          if (rafRef.current) cancelAnimationFrame(rafRef.current);
          if (lesson && slideIdx === lesson.slides.length - 1) {
            triggerCompletion();
          }
        };
        await audio.play();
        return;
      }
    } catch {
      setVoiceNotice('Using browser speech synthesis for classroom narration.');
    }

    // Fallback: Browser SpeechSynthesis with gentle simulated syllable mouth sync
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANGUAGE_META[language].bcp47;
      utter.rate = speed;
      utter.volume = muted ? 0 : volume;
      const lvlTimer = window.setInterval(() => {
        setAudioLevel(0.25 + Math.random() * 0.65);
      }, 120);
      utter.onend = () => {
        window.clearInterval(lvlTimer);
        setIsPlaying(false);
        setAudioLevel(0);
        if (bulletTimerRef.current) window.clearInterval(bulletTimerRef.current);
        if (lesson && slideIdx === lesson.slides.length - 1) {
          triggerCompletion();
        }
      };
      utter.onerror = () => {
        window.clearInterval(lvlTimer);
        setIsPlaying(false);
        setAudioLevel(0);
      };
      window.speechSynthesis.speak(utter);
    } else {
      setIsPlaying(false);
    }
  }, [currentSlide, isOffline, language, lesson, muted, slideIdx, speed, startBulletTicker, stopAudio, volume]);

  const triggerCompletion = useCallback(() => {
    setLessonCompletedModal(true);
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#B80019', '#E9D5FF', '#FCE7F3', '#D1FAE5', '#F59E0B'],
    });
    if (lesson) {
      apiFetch('/progress', {
        method: 'POST',
        body: JSON.stringify({
          lesson_id: lesson.id,
          course_id: lesson.course_id,
          current_slide: lesson.slides.length - 1,
          total_slides: lesson.slides.length,
          completed: true,
          minutes_spent: 5,
        }),
      }).catch(() => {});
    }
  }, [lesson]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopAudio();
      setIsPlaying(false);
    } else {
      playCurrentSlide();
    }
  };

  const handleRaiseHand = () => {
    stopAudio();
    setIsPlaying(false);
    setHandRaised(true);
  };

  const handleResumeLesson = () => {
    setHandRaised(false);
    playCurrentSlide();
  };

  const goSlide = useCallback(
    (next: number) => {
      if (!lesson) return;
      const clamped = Math.max(0, Math.min(lesson.slides.length - 1, next));
      stopAudio();
      setIsPlaying(false);
      setActiveBullet(0);
      setSlideIdx(clamped);
    },
    [lesson, stopAudio]
  );

  // Keyboard shortcuts for accessibility
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'ArrowRight') goSlide(slideIdx + 1);
      if (e.code === 'ArrowLeft') goSlide(slideIdx - 1);
      if (e.code === 'KeyC') setShowCaptions((v) => !v);
      if (e.code === 'KeyR') handleRaiseHand();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goSlide, slideIdx]);

  const handleAsk = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = question.trim();
    if (!q || !lesson) return;
    stopAudio();
    setIsPlaying(false);
    setHandRaised(true);
    setQuestion('');
    setChatItems((prev) => [...prev, { role: 'user', text: q }]);
    setAsking(true);
    try {
      const res = await apiFetch('/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          course_id: lesson.course_id,
          lesson_id: lesson.id,
          language,
          mode: 'raise_hand',
        }),
      });
      setChatItems((prev) => [
        ...prev,
        {
          role: 'bot',
          text: res.answer,
          citations: res.citations || [],
          provider: res.provider,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err: any) {
      setChatItems((prev) => [
        ...prev,
        { role: 'bot', text: err.message || 'Could not reach MO-Bot right now.' },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const toggleMic = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice('Browser speech recognition is unavailable here. Please type your question or use Chrome/Edge.');
      return;
    }
    if (listeningMic && recognitionRef.current) {
      recognitionRef.current.stop();
      setListeningMic(false);
      return;
    }
    handleRaiseHand();
    const rec = new SpeechRec();
    rec.lang = LANGUAGE_META[language].bcp47;
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListeningMic(false);
    rec.onerror = () => setListeningMic(false);
    recognitionRef.current = rec;
    setListeningMic(true);
    rec.start();
  };

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleDownloadPpt = async () => {
    if (!lesson) return;
    setExportStatus('Preparing official KLH PowerPoint (.pptx)...');
    try {
      await downloadFile(`/lessons/${lesson.id}/pptx`, `MO-Bot_KLH_${lesson.title.replace(/\s+/g, '_')}.pptx`);
      setExportStatus('PowerPoint downloaded!');
    } catch (err: any) {
      setExportStatus(err.message || 'PPTX export failed.');
    }
    setTimeout(() => setExportStatus(null), 4000);
  };

  const handleDownloadMp4 = async () => {
    if (!lesson) return;
    setExportStatus('Rendering lecture video (MP4)...');
    try {
      await downloadFile(`/lessons/${lesson.id}/export-mp4`, `MO-Bot_KLH_${lesson.title.replace(/\s+/g, '_')}.mp4`, 'POST');
      setExportStatus('Lecture MP4 downloaded!');
    } catch (err: any) {
      setExportStatus(err.message || 'FFmpeg not available on this host.');
    }
    setTimeout(() => setExportStatus(null), 7000);
  };

  const handleCourseChange = (cid: string) => {
    setSelectedCourseId(cid);
    const match = lessons.find((l) => l.course_id === cid);
    if (match) {
      stopAudio();
      setIsPlaying(false);
      setLesson(match);
      setSlideIdx(0);
      setLessonCompletedModal(false);
      navigate(`/classroom/${match.id}`);
    }
  };

  const mascotState: MoBotState = lessonCompletedModal
    ? 'celebrating'
    : asking
    ? 'thinking'
    : listeningMic || handRaised
    ? 'listening'
    : isOffline
    ? 'offline'
    : isPlaying
    ? 'teaching'
    : 'curious';

  if (loading) {
    return (
      <AppShell title="AI Classroom" fullWidth>
        <LoadingScreen fullScreen={false} message="Setting up your KLH AI Classroom..." />
      </AppShell>
    );
  }

  if (!lesson || !currentSlide) {
    return (
      <AppShell title="AI Classroom">
        <div className="rounded-3xl bg-white p-10 text-center border border-soft-lavender shadow-cute">
          <MoBotMascot state="curious" size="md" />
          <h2 className="mt-3 font-heading text-xl font-extrabold text-dark-plum">
            No lessons ready yet
          </h2>
          <p className="mt-1 text-sm text-dark-plum/70">
            Head to My Lessons to generate your first AI lesson!
          </p>
          <Link
            to="/lessons"
            className="mt-4 inline-block rounded-2xl bg-klh-red px-5 py-2.5 text-sm font-bold text-white"
          >
            Go to My Lessons
          </Link>
        </div>
      </AppShell>
    );
  }

  const courseLessons = lessons.filter((l) => l.course_id === selectedCourseId);
  const progressPct = Math.round(((slideIdx + 1) / lesson.slides.length) * 100);

  return (
    <AppShell
      title="AI Classroom"
      subtitle={`${lesson.course_code || 'KLH'} • ${lesson.title}`}
      fullWidth
    >
      <div ref={stageRef} className="space-y-3 bg-warm-cream">
        {exportStatus && (
          <div className="rounded-2xl bg-soft-lavender/70 border border-purple-200 px-4 py-2 text-xs font-extrabold text-dark-plum flex items-center justify-between">
            <span>{exportStatus}</span>
            <button onClick={() => setExportStatus(null)} className="underline">Dismiss</button>
          </div>
        )}

        {/* 3-Column Premium Desktop Classroom */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          {/* LEFT PANEL: Course, Outline & Progress */}
          <aside className="xl:col-span-3 rounded-3xl bg-white/95 border border-soft-lavender shadow-cute p-4 flex flex-col gap-4 max-h-[68vh] xl:max-h-[72vh] overflow-y-auto">
            <div>
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
                Course Pack
              </label>
              <select
                value={selectedCourseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream px-3 py-2 text-xs font-bold text-dark-plum focus:border-klh-red focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            {courseLessons.length > 1 && (
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55 mb-1">
                  Lessons
                </div>
                <div className="space-y-1">
                  {courseLessons.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => {
                        stopAudio();
                        setIsPlaying(false);
                        setLesson(l);
                        setSlideIdx(0);
                        navigate(`/classroom/${l.id}`);
                      }}
                      className={cn(
                        'w-full text-left rounded-xl px-2.5 py-1.5 text-xs font-bold transition',
                        l.id === lesson.id ? 'bg-soft-lavender text-dark-plum' : 'hover:bg-warm-cream text-dark-plum/70'
                      )}
                    >
                      {l.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
                <span>Lesson Progress</span>
                <span className="text-klh-red">{progressPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-soft-lavender/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-klh-red transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
                Slide Outline
              </div>
              {lesson.slides.map((sl, idx) => {
                const status = idx < slideIdx ? 'done' : idx === slideIdx ? 'current' : 'upcoming';
                return (
                  <button
                    key={idx}
                    onClick={() => goSlide(idx)}
                    className={cn(
                      'w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left text-xs font-bold transition border',
                      status === 'current'
                        ? 'bg-blush-pink/80 border-klh-red text-dark-plum shadow-xs'
                        : status === 'done'
                        ? 'bg-mint-green/45 border-emerald-200 text-dark-plum/85'
                        : 'bg-warm-cream/60 border-transparent text-dark-plum/60 hover:bg-soft-lavender/35'
                    )}
                  >
                    {status === 'done' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <span
                        className={cn(
                          'h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0',
                          status === 'current' ? 'bg-klh-red text-white' : 'bg-white text-dark-plum/70'
                        )}
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span className="truncate">{sl.title}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* CENTER PANEL: KLH Branded Slide + MO-Bot Teacher + Captions */}
          <section className="xl:col-span-6 flex flex-col gap-3">
            <div className="rounded-3xl bg-white border-2 border-soft-lavender shadow-cute-lg overflow-hidden flex flex-col">
              {/* Official KLH Slide Header Bar */}
              <div className="h-2 bg-klh-red" />
              <div className="h-1 bg-klh-navy" />
              <div className="px-5 py-3 flex items-center justify-between border-b border-soft-lavender/50">
                <div className="min-w-0">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-klh-red">
                    {lesson.course_code || 'KLH'} • Slide {slideIdx + 1} of {lesson.slides.length}
                  </span>
                  <h2 className="font-heading text-lg sm:text-xl font-extrabold text-klh-navy truncate">
                    {currentSlide.title}
                  </h2>
                </div>
                <KLHLogo heightClass="h-8" />
              </div>

              {/* Slide Content + Animated MO-Bot */}
              <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start bg-gradient-to-br from-white via-warm-cream/40 to-soft-lavender/20 min-h-[340px]">
                <div className="md:col-span-8 space-y-2.5">
                  {(currentSlide.bullets || []).map((b, i) => (
                    <div
                      key={i}
                      className={cn(
                        'rounded-2xl px-4 py-3 text-sm font-semibold border-l-4 transition-all',
                        isPlaying && i === activeBullet
                          ? 'bg-blush-pink/75 border-klh-red text-dark-plum shadow-sm scale-[1.01]'
                          : 'bg-white/90 border-soft-lavender text-dark-plum/85'
                      )}
                    >
                      {b}
                    </div>
                  ))}

                  {currentSlide.mermaid && (
                    <div className="pt-1">
                      <MermaidDiagram code={currentSlide.mermaid} />
                    </div>
                  )}
                </div>

                {/* MO-Bot teacher column */}
                <div className="md:col-span-4 flex flex-col items-center justify-center text-center">
                  <MoBotMascot
                    state={mascotState}
                    size="md"
                    speaking={isPlaying && !handRaised}
                    audioLevel={audioLevel}
                    showBadge
                  />
                  {/* Sound wave visualizer while speaking */}
                  {isPlaying && !handRaised && (
                    <div className="mt-2 flex items-end gap-1 h-5" aria-label="MO-Bot speaking">
                      {[0, 120, 240, 80, 180].map((delay, idx) => (
                        <span
                          key={idx}
                          className="sound-bar w-1.5 rounded-full bg-klh-red h-5"
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                  )}
                  {handRaised && (
                    <button
                      onClick={handleResumeLesson}
                      className="mt-3 rounded-xl bg-mint-green px-3 py-1.5 text-xs font-extrabold text-dark-plum hover:bg-emerald-200 transition"
                    >
                      Resume Lesson
                    </button>
                  )}
                </div>
              </div>

              {/* Citations strip */}
              <div className="px-5 py-2 bg-klh-navy text-white text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2">
                <span className="truncate">
                  Sources: {(currentSlide.citations || []).join(' • ') || 'KLH Course Material'}
                </span>
                <span className="text-blush-pink shrink-0">
                  {LANGUAGE_META[language].native} • {lesson.ai_provider || 'grounded'}
                </span>
              </div>

              {/* Live Captions */}
              {showCaptions && (
                <div className="px-5 py-3 bg-dark-plum text-white text-sm font-medium">
                  <span className="text-blush-pink font-extrabold mr-2">[CC]</span>
                  {currentSlide.caption || currentSlide.narration}
                </div>
              )}

              {voiceNotice && (
                <div className="px-5 py-2 bg-peach/50 text-[11px] font-bold text-klh-maroon">
                  {voiceNotice}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT PANEL: Ask MO-Bot + Raise Hand + Mic + Citations */}
          <aside className="xl:col-span-3 rounded-3xl bg-white/95 border border-soft-lavender shadow-cute p-4 flex flex-col max-h-[68vh] xl:max-h-[72vh]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-soft-lavender/60">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5 text-klh-red" />
                <h3 className="font-heading text-sm font-extrabold text-dark-plum">
                  Ask MO-Bot
                </h3>
              </div>
              <button
                onClick={handleRaiseHand}
                className={cn(
                  'inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition',
                  handRaised
                    ? 'bg-blush-pink text-klh-red border border-klh-red/40'
                    : 'bg-warm-cream text-dark-plum hover:bg-peach'
                )}
              >
                <Hand className="h-3.5 w-3.5" /> Raise Hand
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-3 min-h-[200px]">
              {chatItems.length === 0 ? (
                <div className="rounded-2xl bg-warm-cream/70 p-4 text-center text-xs text-dark-plum/70">
                  <p className="font-bold text-dark-plum">Have a doubt on this slide?</p>
                  <p className="mt-1">
                    Raise your hand, tap the mic, or ask below. MO-Bot pauses the lecture
                    and answers strictly from your course sources with citations!
                  </p>
                </div>
              ) : (
                chatItems.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      'rounded-2xl p-3 text-xs leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-soft-lavender/60 ml-4 text-dark-plum font-bold'
                        : 'bg-warm-cream border border-soft-lavender/70 mr-2 text-dark-plum'
                    )}
                  >
                    <div className="whitespace-pre-wrap">
                      {msg.text.split(/(\*\*[^*]+\*\*)/g).map((part, pi) =>
                        part.startsWith('**') && part.endsWith('**') ? (
                          <strong key={pi} className="font-extrabold text-klh-navy">
                            {part.slice(2, -2)}
                          </strong>
                        ) : (
                          <span key={pi}>{part}</span>
                        )
                      )}
                    </div>
                    {msg.disclaimer && (
                      <div className="mt-1.5 text-[10px] italic text-dark-plum/55">
                        {msg.disclaimer}
                      </div>
                    )}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {msg.citations.slice(0, 2).map((cit, ci) => (
                          <div
                            key={ci}
                            className="rounded-xl bg-white p-2 border border-mint-green text-[10px]"
                          >
                            <div className="font-extrabold text-klh-navy">
                              📄 {cit.document_title} (p.{cit.page}) • {Math.round(cit.score * 100)}% match
                            </div>
                            <div className="text-dark-plum/65 line-clamp-2 mt-0.5">
                              {cit.snippet}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {asking && (
                <div className="rounded-2xl bg-soft-lavender/35 p-3 text-xs font-bold text-dark-plum/75 animate-pulse">
                  MO-Bot is checking your course notes...
                </div>
              )}
            </div>

            <form onSubmit={handleAsk} className="pt-2 border-t border-soft-lavender/60 flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMic}
                className={cn(
                  'rounded-xl p-2.5 transition shrink-0',
                  listeningMic ? 'bg-klh-red text-white animate-pulse' : 'bg-blush-pink text-klh-red hover:bg-peach'
                )}
                title="Speak your question"
                aria-label="Speak your question"
              >
                {listeningMic ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="flex-1 min-w-0 rounded-xl border-2 border-soft-lavender bg-warm-cream/40 px-3 py-2 text-xs font-semibold focus:border-klh-red focus:outline-none"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="rounded-xl bg-klh-red p-2.5 text-white hover:bg-klh-maroon disabled:opacity-50 shrink-0"
                aria-label="Send question"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </aside>
        </div>

        {/* BOTTOM PANEL: Full Classroom Controls */}
        <div className="rounded-3xl bg-white border border-soft-lavender shadow-cute px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => goSlide(slideIdx - 1)}
              disabled={slideIdx === 0}
              className="rounded-xl bg-warm-cream p-2.5 hover:bg-soft-lavender/50 disabled:opacity-40 transition"
              title="Previous slide"
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-klh-red px-5 py-2.5 text-xs font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => {
                if (slideIdx === lesson.slides.length - 1) triggerCompletion();
                else goSlide(slideIdx + 1);
              }}
              className="rounded-xl bg-warm-cream p-2.5 hover:bg-soft-lavender/50 transition"
              title={slideIdx === lesson.slides.length - 1 ? 'Complete lesson' : 'Next slide'}
              aria-label="Next slide"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => {
                goSlide(0);
                setTimeout(() => playCurrentSlide(), 150);
              }}
              className="rounded-xl bg-warm-cream p-2.5 hover:bg-soft-lavender/50 transition"
              title="Replay lesson"
              aria-label="Replay lesson"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Playback timeline scrubber */}
          <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-sm">
            <span className="text-[11px] font-bold text-dark-plum/60 w-8 text-right">
              {slideIdx + 1}/{lesson.slides.length}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0, lesson.slides.length - 1)}
              value={slideIdx}
              onChange={(e) => goSlide(Number(e.target.value))}
              aria-label="Slide timeline"
              className="flex-1 accent-klh-red cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              aria-label="Playback speed"
              className="rounded-xl bg-warm-cream border border-soft-lavender px-2 py-1.5 text-xs font-bold"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
            </select>

            <div className="hidden sm:flex items-center gap-1.5 bg-warm-cream rounded-xl px-2 py-1 border border-soft-lavender">
              <button onClick={() => setMuted((m) => !m)} aria-label="Toggle mute">
                {muted ? <VolumeX className="h-4 w-4 text-klh-red" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                aria-label="Volume"
                className="w-16 accent-klh-red"
              />
            </div>

            <button
              onClick={() => setShowCaptions((c) => !c)}
              className={cn(
                'rounded-xl p-2 border transition',
                showCaptions ? 'bg-dark-plum text-white border-dark-plum' : 'bg-warm-cream border-soft-lavender'
              )}
              title="Toggle captions (C)"
              aria-label="Toggle captions"
            >
              <Subtitles className="h-4 w-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="rounded-xl p-2 bg-warm-cream border border-soft-lavender hover:bg-soft-lavender/40 transition"
              title="Fullscreen"
              aria-label="Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              onClick={handleDownloadPpt}
              className="inline-flex items-center gap-1.5 rounded-xl bg-klh-navy px-3 py-2 text-xs font-extrabold text-white hover:bg-dark-plum transition"
            >
              <Download className="h-3.5 w-3.5" /> PPT
            </button>
            <button
              onClick={handleDownloadMp4}
              className="inline-flex items-center gap-1.5 rounded-xl bg-soft-lavender px-3 py-2 text-xs font-extrabold text-dark-plum hover:bg-purple-300 transition"
            >
              <Film className="h-3.5 w-3.5" /> MP4
            </button>
          </div>
        </div>

        {/* Lesson Complete Congratulatory Modal */}
        {lessonCompletedModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-plum/45 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-[2rem] bg-white p-8 text-center shadow-cute-lg border-2 border-mint-green">
              <KLHLogo heightClass="h-8" className="mx-auto mb-3" />
              <MoBotMascot state="celebrating" size="md" showBadge label="Lesson Complete!" />
              <h3 className="mt-4 font-heading text-2xl font-extrabold text-dark-plum">
                Amazing Work! 🎉
              </h3>
              <p className="mt-2 text-sm text-dark-plum/75">
                You completed <strong>{lesson.title}</strong> and earned real XP! Ready
                for your quick Knowledge Check in the Quiz Arena?
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/quizzes"
                  className="rounded-2xl bg-klh-red px-5 py-2.5 text-sm font-extrabold text-white shadow-glow-red"
                >
                  Start Knowledge Check →
                </Link>
                <button
                  onClick={() => setLessonCompletedModal(false)}
                  className="rounded-2xl bg-warm-cream px-5 py-2.5 text-sm font-bold text-dark-plum border border-soft-lavender"
                >
                  Stay in Classroom
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};
