import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Trophy, XCircle } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MoBotMascot } from '../components/MoBotMascot';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';
import type { Quiz } from '../types';

export const QuizArena: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [active, setActive] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Quiz[]>('/quizzes')
      .then(setQuizzes)
      .finally(() => setLoading(false));
  }, []);

  const submit = async () => {
    if (!active) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/quizzes/${active.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setResult(res.attempt);
      if (res.attempt.score_pct >= 60) {
        confetti({
          particleCount: 95,
          spread: 75,
          origin: { y: 0.55 },
          colors: ['#B80019', '#E9D5FF', '#FCE7F3', '#D1FAE5', '#F59E0B'],
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Quiz Arena">
        <LoadingScreen fullScreen={false} message="Loading quizzes..." />
      </AppShell>
    );
  }

  return (
    <AppShell title="Quiz Arena" subtitle="Real MongoDB quiz scoring, instant feedback & XP rewards">
      {!active ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quizzes.map((q) => (
            <div
              key={q.id}
              className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute flex flex-col justify-between gap-4 hover:-translate-y-1 transition"
            >
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-blush-pink px-3 py-1 text-xs font-extrabold text-klh-red">
                  <Trophy className="h-3.5 w-3.5" /> {q.topic}
                </span>
                <h3 className="mt-3 font-heading text-xl font-extrabold text-dark-plum">
                  {q.title}
                </h3>
                <p className="text-xs text-dark-plum/65 mt-1">
                  {q.course_title} • {q.questions.length} questions
                </p>
              </div>
              <button
                onClick={() => {
                  setActive(q);
                  setAnswers({});
                  setResult(null);
                }}
                className="w-full rounded-2xl bg-klh-red py-3 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
              >
                Start Quiz →
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-dark-plum">{active.title}</h2>
              <p className="text-xs text-dark-plum/65">{active.course_title}</p>
            </div>
            <button
              onClick={() => {
                setActive(null);
                setResult(null);
              }}
              className="rounded-xl bg-white border border-soft-lavender px-4 py-2 text-xs font-bold"
            >
              ← Back to Quizzes
            </button>
          </div>

          {result && (
            <div className="rounded-3xl bg-gradient-to-r from-mint-green/70 via-white to-blush-pink/60 border-2 border-white shadow-cute-lg p-6 flex flex-col sm:flex-row items-center gap-5">
              <MoBotMascot state={result.score_pct >= 60 ? 'celebrating' : 'encouraging'} size="sm" />
              <div>
                <h3 className="font-heading text-2xl font-extrabold text-dark-plum">
                  You scored {result.score_pct}% ({result.correct}/{result.total})
                </h3>
                <p className="text-sm text-dark-plum/75 mt-1">
                  {result.score_pct >= 80
                    ? 'Woohoo! Concept Champion energy right there!'
                    : result.score_pct >= 60
                    ? 'Great job! Review the explanations below to reach 100%!'
                    : 'Nice try! Every attempt builds real XP — review the explanations and try again!'}
                </p>
              </div>
            </div>
          )}

          {active.questions.map((q, idx) => {
            const breakdown = result?.breakdown?.find((b: any) => b.question_id === q.id);
            return (
              <div key={q.id} className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute space-y-3">
                <div className="font-heading text-base font-extrabold text-dark-plum">
                  {idx + 1}. {q.question}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {q.options.map((opt, oi) => {
                    const selected = answers[q.id] === oi;
                    const isRight = breakdown && q.answer_index === oi;
                    const isWrong = breakdown && selected && !breakdown.is_correct;
                    return (
                      <button
                        key={oi}
                        disabled={Boolean(result)}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                        className={`text-left rounded-2xl px-4 py-3 text-sm font-semibold border-2 transition flex items-center justify-between gap-2 ${
                          isRight
                            ? 'bg-mint-green/60 border-emerald-500 text-dark-plum'
                            : isWrong
                            ? 'bg-blush-pink border-klh-red text-klh-maroon'
                            : selected
                            ? 'bg-soft-lavender/60 border-purple-500 text-dark-plum'
                            : 'bg-warm-cream/40 border-transparent hover:border-soft-lavender'
                        }`}
                      >
                        <span>{opt}</span>
                        {isRight && <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700 shrink-0" />}
                        {isWrong && <XCircle className="h-4.5 w-4.5 text-klh-red shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {breakdown && q.explanation && (
                  <div className="rounded-xl bg-warm-cream px-4 py-2.5 text-xs text-dark-plum/80">
                    <strong>Why:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!result && (
            <button
              onClick={submit}
              disabled={submitting || Object.keys(answers).length < active.questions.length}
              className="w-full rounded-2xl bg-klh-red py-3.5 text-sm font-extrabold text-white shadow-glow-red disabled:opacity-50 transition"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz & Earn XP'}
            </button>
          )}
        </div>
      )}
    </AppShell>
  );
};
