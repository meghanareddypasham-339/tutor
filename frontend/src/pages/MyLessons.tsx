import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, FileText, Play, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { GenerationModal } from '../components/GenerationModal';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { apiFetch, downloadFile } from '../lib/api';
import type { Course, GenerationJob, Lesson } from '../types';

export const MyLessons: React.FC = () => {
  const { language } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [courseId, setCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [slideCount, setSlideCount] = useState(5);
  const [loading, setLoading] = useState(true);
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const pollRef = useRef<number | null>(null);

  const load = () => {
    Promise.all([apiFetch<Course[]>('/courses'), apiFetch<Lesson[]>('/lessons')])
      .then(([cs, ls]) => {
        setCourses(cs);
        setLessons(ls);
        if (!courseId && cs.length) setCourseId(cs[0].id);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !courseId) return;
    const start = await apiFetch<{ job_id: string }>('/lessons/generate', {
      method: 'POST',
      body: JSON.stringify({
        course_id: courseId,
        topic: topic.trim(),
        language,
        slide_count: slideCount,
      }),
    });
    setModalOpen(true);

    const check = async () => {
      const status = await apiFetch<GenerationJob>(`/lessons/jobs/${start.job_id}`);
      setJob(status);
      if (status.status === 'completed' || status.status === 'failed') {
        if (pollRef.current) window.clearInterval(pollRef.current);
        load();
      }
    };
    await check();
    pollRef.current = window.setInterval(check, 600);
    setTopic('');
  };

  return (
    <AppShell title="My Lessons" subtitle="Generate new source-grounded lessons & download KLH PowerPoints">
      <form
        onSubmit={handleGenerate}
        className="mb-8 rounded-3xl bg-gradient-to-r from-blush-pink/60 via-white to-soft-lavender/60 border-2 border-white shadow-cute p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/60">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-white px-3 py-2.5 text-xs font-bold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-5">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/60">
            New Lesson Topic
          </label>
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Dynamic Programming Memoization vs Tabulation"
            className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-white px-4 py-2.5 text-xs font-semibold focus:border-klh-red focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/60">Slides</label>
          <select
            value={slideCount}
            onChange={(e) => setSlideCount(Number(e.target.value))}
            className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-white px-3 py-2.5 text-xs font-bold"
          >
            {[4, 5, 6, 8].map((n) => <option key={n} value={n}>{n} slides</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-klh-red py-2.5 px-4 text-xs font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
          >
            <Sparkles className="h-4 w-4" /> Generate
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingScreen fullScreen={false} message="Loading lessons..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {lessons.map((l) => (
            <div key={l.id} className="rounded-3xl bg-white p-5 border border-soft-lavender shadow-cute flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-warm-cream border border-soft-lavender px-2.5 py-0.5 text-[10px] font-extrabold text-klh-red">
                    {l.course_code || 'KLH'} • {l.language.toUpperCase()}
                  </span>
                  <span className="text-[11px] font-bold text-dark-plum/55">
                    {l.slides?.length || 0} slides
                  </span>
                </div>
                <h3 className="mt-2.5 font-heading text-lg font-extrabold text-dark-plum leading-snug">
                  {l.title}
                </h3>
                <p className="text-xs text-dark-plum/60 mt-1">{l.course_title}</p>
                {l.progress?.completed && (
                  <span className="mt-2 inline-block rounded-full bg-mint-green px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                    Completed ✓
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-soft-lavender/50">
                <Link
                  to={`/classroom/${l.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-klh-navy py-2 px-3 text-xs font-extrabold text-white hover:bg-dark-plum transition"
                >
                  <Play className="h-3.5 w-3.5" /> Open
                </Link>
                <button
                  onClick={() => downloadFile(`/lessons/${l.id}/pptx`, `MO-Bot_KLH_${l.title.replace(/\s+/g, '_')}.pptx`)}
                  className="inline-flex items-center gap-1 rounded-xl bg-warm-cream border border-soft-lavender py-2 px-3 text-xs font-bold hover:bg-soft-lavender/40"
                >
                  <Download className="h-3.5 w-3.5" /> PPT
                </button>
                <button
                  onClick={() => downloadFile(`/lessons/${l.id}/srt`, `mobot_${l.id}.srt`)}
                  className="inline-flex items-center gap-1 rounded-xl bg-warm-cream border border-soft-lavender py-2 px-3 text-xs font-bold hover:bg-soft-lavender/40"
                  title="Download SRT captions"
                >
                  <FileText className="h-3.5 w-3.5" /> SRT
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GenerationModal
        job={job}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onOpenLesson={(id) => {
          setModalOpen(false);
          navigate(`/classroom/${id}`);
        }}
      />
    </AppShell>
  );
};
