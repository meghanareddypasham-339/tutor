import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MoBotMascot } from '../components/MoBotMascot';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { LANGUAGE_META } from '../lib/utils';
import type { Course } from '../types';

export const VivaRoom: React.FC = () => {
  const { language } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [prompts, setPrompts] = useState<{ id: string; question: string; source: string }[]>([]);
  const [selectedQ, setSelectedQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<any>(null);

  useEffect(() => {
    apiFetch<Course[]>('/courses').then((cs) => {
      setCourses(cs);
      if (cs.length) setCourseId(cs[0].id);
    });
  }, []);

  useEffect(() => {
    if (!courseId) return;
    apiFetch<{ id: string; question: string; source: string }[]>(`/viva/questions/${courseId}`).then((qs) => {
      setPrompts(qs);
      setSelectedQ(qs[0]?.question || '');
      setEvaluation(null);
    });
  }, [courseId]);

  const toggleMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = LANGUAGE_META[language].bcp47;
    rec.onstart = () => setListening(true);
    rec.onresult = (e: any) => {
      const t = e.results?.[0]?.[0]?.transcript || '';
      setAnswer((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const evaluate = async () => {
    if (!selectedQ || !answer.trim()) return;
    setEvaluating(true);
    try {
      const res = await apiFetch('/viva/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          course_id: courseId,
          question: selectedQ,
          student_answer: answer,
          language,
        }),
      });
      setEvaluation(res.session);
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <AppShell title="Viva Room" subtitle="Friendly mock viva voce with voice input & rubric feedback">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute flex flex-col items-center text-center gap-4">
          <MoBotMascot
            state={evaluating ? 'thinking' : listening ? 'listening' : evaluation ? 'encouraging' : 'curious'}
            size="md"
            showBadge
          />
          <div className="w-full text-left">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
              Course
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream px-3 py-2 text-xs font-bold"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full space-y-2 text-left">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
              Viva Prompts
            </div>
            {prompts.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedQ(p.question);
                  setEvaluation(null);
                }}
                className={`w-full text-left rounded-2xl p-3 text-xs font-bold border transition ${
                  selectedQ === p.question
                    ? 'bg-blush-pink/70 border-klh-red text-dark-plum'
                    : 'bg-warm-cream/60 border-transparent hover:bg-soft-lavender/40'
                }`}
              >
                <div>{p.question}</div>
                <div className="text-[10px] text-dark-plum/55 mt-1">Source: {p.source}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-soft-lavender/60 px-3 py-1 text-xs font-extrabold text-dark-plum">
              <Sparkles className="h-3.5 w-3.5 text-klh-red" /> Examiner Question
            </div>
            <h2 className="font-heading text-xl font-extrabold text-dark-plum">
              {selectedQ || 'Select a course to get started'}
            </h2>

            <textarea
              rows={5}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Speak with the microphone or type your viva answer here..."
              className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 p-4 text-sm font-semibold focus:border-klh-red focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition ${
                  listening ? 'bg-klh-red text-white animate-pulse' : 'bg-blush-pink text-klh-red hover:bg-peach'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {listening ? 'Listening...' : 'Answer by Voice'}
              </button>
              <button
                onClick={evaluate}
                disabled={evaluating || !answer.trim()}
                className="inline-flex items-center gap-2 rounded-2xl bg-klh-red px-6 py-3 text-sm font-extrabold text-white shadow-glow-red disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {evaluating ? 'Evaluating...' : 'Submit for Feedback'}
              </button>
            </div>
          </div>

          {evaluation && (
            <div className="rounded-3xl bg-white p-6 border-2 border-mint-green shadow-cute space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-2xl font-extrabold text-dark-plum">
                  Score: {evaluation.score} / 100
                </h3>
                <span className="rounded-full bg-mint-green px-3 py-1 text-xs font-extrabold">
                  {evaluation.provider}
                </span>
              </div>
              <p className="text-sm font-semibold text-dark-plum/85">{evaluation.feedback}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl bg-mint-green/40 p-4">
                  <div className="font-extrabold text-emerald-900 mb-1.5">Strengths</div>
                  <ul className="space-y-1 list-disc list-inside">
                    {(evaluation.strengths || []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
                <div className="rounded-2xl bg-peach/45 p-4">
                  <div className="font-extrabold text-klh-maroon mb-1.5">How to Level Up</div>
                  <ul className="space-y-1 list-disc list-inside">
                    {(evaluation.improvements || []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              </div>
              {evaluation.follow_up_question && (
                <div className="rounded-2xl bg-soft-lavender/40 p-4 text-xs font-bold text-dark-plum">
                  Follow-up question: {evaluation.follow_up_question}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
