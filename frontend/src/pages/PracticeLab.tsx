import React, { useEffect, useState } from 'react';
import { FlaskConical, Lightbulb, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MoBotMascot } from '../components/MoBotMascot';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Citation, Course } from '../types';

export const PracticeLab: React.FC = () => {
  const { language } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ answer: string; citations: Citation[]; provider?: string } | null>(null);

  useEffect(() => {
    apiFetch<Course[]>('/courses').then((cs) => {
      setCourses(cs);
      if (cs.length) setCourseId(cs[0].id);
    });
  }, []);

  const generatePractice = async (mode: 'practice' | 'hint') => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const prompt =
        mode === 'hint'
          ? `Give me a gentle step-by-step hint and analogy to solve problems about: ${topic}`
          : `Create 2 short practice problems and worked takeaways grounded in the course notes about: ${topic}`;
      const res = await apiFetch('/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: prompt,
          course_id: courseId,
          language,
          mode,
        }),
      });
      setResult({ answer: res.answer, citations: res.citations || [], provider: res.provider });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Practice Lab" subtitle="Multimodal practice prompts & guided hints from your courses">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute space-y-4">
          <div className="flex items-center gap-3">
            <FlaskConical className="h-6 w-6 text-klh-red" />
            <h2 className="font-heading text-lg font-extrabold text-dark-plum">
              Practice Problem Builder
            </h2>
          </div>

          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">Course</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream px-3 py-2.5 text-sm font-bold"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">
              Topic to Practice
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Binary Search Trees, TTL caching, Deadlocks..."
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => generatePractice('practice')}
              disabled={loading || !topic.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-klh-red px-4 py-3 text-xs font-extrabold text-white shadow-glow-red disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" /> Practice Set
            </button>
            <button
              onClick={() => generatePractice('hint')}
              disabled={loading || !topic.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-soft-lavender px-4 py-3 text-xs font-extrabold text-dark-plum disabled:opacity-50"
            >
              <Lightbulb className="h-4 w-4" /> Guided Hint
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute min-h-[360px] flex flex-col">
          {!result && !loading ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <MoBotMascot state="encouraging" size="md" />
              <p className="mt-3 font-heading text-base font-extrabold text-dark-plum">
                Pick a topic to spin up hands-on practice!
              </p>
              <p className="text-xs text-dark-plum/65 mt-1 max-w-sm">
                Everything stays grounded in your actual uploaded KLH course documents.
              </p>
            </div>
          ) : loading ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              <MoBotMascot state="thinking" size="md" showBadge />
              <p className="mt-2 text-sm font-bold text-dark-plum/70">Crafting your practice lab...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-extrabold text-dark-plum">
                  Practice for “{topic}”
                </h3>
                <span className="rounded-full bg-mint-green px-2.5 py-0.5 text-[10px] font-extrabold">
                  {result?.provider}
                </span>
              </div>
              <div className="rounded-2xl bg-warm-cream p-5 text-sm leading-relaxed whitespace-pre-wrap border border-peach">
                {result?.answer}
              </div>
              {result?.citations && result.citations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.citations.map((c, i) => (
                    <div key={i} className="rounded-xl bg-white border border-soft-lavender p-2.5 text-xs">
                      <div className="font-extrabold text-klh-navy">{c.document_title} • p.{c.page}</div>
                      <div className="text-[11px] text-dark-plum/65 line-clamp-2">{c.snippet}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
