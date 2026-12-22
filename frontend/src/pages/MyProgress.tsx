import React, { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '../components/AppShell';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';
import { formatShortDate } from '../lib/utils';
import type { StudentStats } from '../types';

export const MyProgress: React.FC = () => {
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/dashboard/student')
      .then((d) => setStats(d.stats))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <AppShell title="My Progress">
        <LoadingScreen fullScreen={false} message="Calculating your real analytics..." />
      </AppShell>
    );
  }

  return (
    <AppShell title="My Progress" subtitle="Transparent learning analytics from your real MongoDB activity">
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total XP', value: stats.total_xp, color: 'bg-blush-pink/60' },
            { label: 'Active Days', value: stats.total_active_days, color: 'bg-mint-green/60' },
            { label: 'Questions Asked', value: stats.questions_asked, color: 'bg-soft-lavender/60' },
            { label: 'Viva Sessions', value: stats.viva_sessions_count, color: 'bg-peach/60' },
          ].map((k) => (
            <div key={k.label} className={`rounded-3xl ${k.color} p-5 border border-white shadow-cute`}>
              <div className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">{k.label}</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-dark-plum">{k.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
          <h3 className="font-heading text-lg font-extrabold text-dark-plum mb-4">
            Weekly Learning Minutes
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weekly_activity}>
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="minutes" fill="#B80019" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
          <h3 className="font-heading text-lg font-extrabold text-dark-plum mb-4">
            Recent Quiz Attempts
          </h3>
          {stats.recent_quizzes.length === 0 ? (
            <p className="text-sm text-dark-plum/60">No quiz attempts recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-soft-lavender text-xs uppercase text-dark-plum/55">
                    <th className="py-2 pr-4">Quiz</th>
                    <th className="py-2 pr-4">Topic</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recent_quizzes.map((qz: any) => (
                    <tr key={qz.id} className="border-b border-soft-lavender/40">
                      <td className="py-3 pr-4 font-bold">{qz.quiz_title}</td>
                      <td className="py-3 pr-4 text-xs">{qz.topic}</td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full bg-mint-green px-2.5 py-0.5 text-xs font-extrabold">
                          {qz.score_pct}% ({qz.correct}/{qz.total})
                        </span>
                      </td>
                      <td className="py-3 text-xs text-dark-plum/60">{formatShortDate(qz.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
