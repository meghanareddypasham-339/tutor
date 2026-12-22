import React, { useEffect, useState } from 'react';
import { Mic, Send, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MoBotMascot } from '../components/MoBotMascot';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { LANGUAGE_META } from '../lib/utils';
import type { Citation, Course } from '../types';

function renderInlineMarkdown(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold text-klh-navy">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-white/90 border border-soft-lavender px-1.5 py-0.5 text-[12px] font-mono text-klh-red">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

const SUGGESTED_PROMPTS = [
  { text: 'How does BFS guarantee shortest paths?', courseId: 'course-dsa-201' },
  { text: 'What is cache-aside with Redis?', courseId: 'course-redis-301' },
  { text: 'Why use overlapping chunks in RAG?', courseId: 'course-ai-401' },
  { text: 'What are the four Coffman conditions?', courseId: 'course-os-202' },
  { text: 'Explain processes vs threads', courseId: 'course-os-202' },
  { text: 'How does paging and LRU work?', courseId: 'course-os-202' },
];

export const AskMoBotPage: React.FC = () => {
  const { language } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  // Empty string means "All KLH Courses (Auto-detect)"!
  const [courseId, setCourseId] = useState('');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeAiMode, setActiveAiMode] = useState<string>('');
  const [activeModel, setActiveModel] = useState<string>('');
  const [messages, setMessages] = useState<
    { role: 'user' | 'bot'; text: string; citations?: (Citation & { course_title?: string })[]; provider?: string; disclaimer?: string | null }[]
  >([]);

  useEffect(() => {
    apiFetch<Course[]>('/courses').then(setCourses);
    apiFetch<any>('/health')
      .then((h) => {
        const mode = h?.ai_providers?.active_mode || '';
        setActiveAiMode(mode);
        if (mode === 'ollama') setActiveModel(h?.ai_providers?.ollama?.model || '');
        else if (mode === 'gemini') setActiveModel(h?.ai_providers?.gemini?.model || '');
      })
      .catch(() => {});
  }, []);

  const submitQuestion = async (rawQ: string, targetCourseId?: string) => {
    const q = rawQ.trim();
    if (!q) return;
    const chosenCourse = targetCourseId !== undefined ? targetCourseId : courseId;
    if (targetCourseId !== undefined) setCourseId(targetCourseId);
    setQuestion('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await apiFetch('/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          course_id: chosenCourse || null,
          language,
          mode: 'qa',
        }),
      });
      setMessages((m) => [
        ...m,
        {
          role: 'bot',
          text: res.answer,
          citations: res.citations,
          provider: res.provider,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err: any) {
      setMessages((m) => [...m, { role: 'bot', text: err.message || 'Error asking MO-Bot.' }]);
    } finally {
      setLoading(false);
    }
  };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQuestion(question);
  };

  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = LANGUAGE_META[language].bcp47;
    r.onresult = (e: any) => setQuestion(e.results?.[0]?.[0]?.transcript || '');
    r.start();
  };

  const modeBadge =
    activeAiMode === 'gemini'
      ? { label: `Gemini • ${activeModel || 'Flash'}`, cls: 'bg-mint-green text-emerald-900' }
      : activeAiMode === 'ollama'
      ? { label: `Ollama • ${activeModel || 'Local LLM'}`, cls: 'bg-soft-lavender text-purple-900' }
      : { label: 'Offline Course RAG', cls: 'bg-peach/70 text-klh-maroon' };

  return (
    <AppShell title="Ask MO-Bot" subtitle="Source-grounded RAG tutoring with auditable citations">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute flex flex-col items-center text-center">
          <MoBotMascot state={loading ? 'thinking' : 'curious'} size="md" showBadge />
          <h2 className="mt-3 font-heading text-lg font-extrabold text-dark-plum">
            Grounded Doubt Solver
          </h2>
          <p className="mt-1 text-xs text-dark-plum/70">
            Searches clean section-level course passages and answers strictly from verified
            KLH materials with page & section citations.
          </p>
          {activeAiMode && (
            <span className={`mt-2.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${modeBadge.cls}`}>
              {modeBadge.label}
            </span>
          )}
          <div className="mt-4 w-full text-left">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
              Select Course Context
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream px-3 py-2.5 text-xs font-bold"
            >
              <option value="">✨ All KLH Courses (Auto-detect)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4 w-full space-y-1.5 text-left">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-dark-plum/55">
              Try Asking
            </div>
            {SUGGESTED_PROMPTS.map((item) => (
              <button
                key={item.text}
                type="button"
                onClick={() => submitQuestion(item.text, item.courseId)}
                className="w-full text-left rounded-xl bg-warm-cream/80 hover:bg-soft-lavender/40 px-3 py-2 text-xs font-bold text-dark-plum transition"
              >
                “{item.text}”
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-3xl bg-white border border-soft-lavender shadow-cute flex flex-col min-h-[540px]">
          <div className="p-4 border-b border-soft-lavender/60 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-heading text-sm font-extrabold text-dark-plum">
              <Sparkles className="h-4 w-4 text-klh-red" /> Live RAG Conversation ({LANGUAGE_META[language].native})
            </span>
            {activeAiMode === 'extractive_offline' && (
              <span className="text-[11px] font-bold text-dark-plum/55 hidden sm:inline">
                Answers from indexed course notes only
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-dark-plum/60 py-12">
                <p className="font-heading text-base font-extrabold text-dark-plum">
                  Ask anything from your course materials!
                </p>
                <p className="text-xs mt-1 max-w-md">
                  Leave context on <strong>All KLH Courses (Auto-detect)</strong> to search
                  across DSA, Redis, RAG, and Operating Systems automatically.
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-4 text-sm ${
                    m.role === 'user'
                      ? 'bg-soft-lavender/60 ml-auto max-w-[82%] font-bold text-dark-plum'
                      : 'bg-warm-cream border border-soft-lavender/70 mr-auto max-w-[92%]'
                  }`}
                >
                  <div className="space-y-1.5 leading-relaxed">
                    {m.text.split('\n').map((line, li) =>
                      line.trim() === '' ? (
                        <div key={li} className="h-1" />
                      ) : (
                        <p key={li} className={line.trim().startsWith('-') ? 'pl-2' : ''}>
                          {renderInlineMarkdown(line)}
                        </p>
                      )
                    )}
                  </div>
                  {m.provider && (
                    <div className="mt-2.5 inline-block rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-klh-navy border border-soft-lavender">
                      Provider: {m.provider}
                    </div>
                  )}
                  {m.disclaimer && (
                    <p className="mt-1 text-[11px] italic text-dark-plum/60">{m.disclaimer}</p>
                  )}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {m.citations.map((cit, ci) => (
                        <div key={ci} className="rounded-xl bg-white p-2.5 border border-mint-green text-xs">
                          <div className="font-extrabold text-klh-navy">
                            📄 {cit.document_title} • p.{cit.page}
                          </div>
                          <div className="text-[11px] text-emerald-700 font-bold">
                            {cit.section} • {Math.round(cit.score * 100)}% relevance
                          </div>
                          <div className="text-[11px] text-dark-plum/70 mt-1 line-clamp-2">
                            {cit.snippet}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={ask} className="p-4 border-t border-soft-lavender/60 flex items-center gap-2">
            <button
              type="button"
              onClick={listen}
              className="rounded-2xl bg-blush-pink p-3 text-klh-red hover:bg-peach transition"
              title="Voice input"
              aria-label="Voice input"
            >
              <Mic className="h-5 w-5" />
            </button>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about Processes, Deadlocks, BFS, Redis, RAG..."
              className="flex-1 rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-3 text-sm font-semibold focus:border-klh-red focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-klh-red px-5 py-3 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon disabled:opacity-50 transition"
            >
              <Send className="h-4 w-4" /> Ask
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
};
