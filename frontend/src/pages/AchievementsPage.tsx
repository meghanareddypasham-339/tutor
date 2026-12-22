import React, { useEffect, useState } from 'react';
import { Award, Crown, Compass, Download, HelpCircle, Mic, Printer, Sparkles, Trophy } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { KLHLogo } from '../components/KLHLogo';
import { MoBotMascot } from '../components/MoBotMascot';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';
import type { Achievement } from '../types';

const ICON_MAP: Record<string, any> = {
  sparkles: Sparkles,
  'help-circle': HelpCircle,
  compass: Compass,
  trophy: Trophy,
  mic: Mic,
  download: Download,
  crown: Crown,
};

export const AchievementsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/achievements')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <AppShell title="Achievements">
        <LoadingScreen fullScreen={false} message="Checking your real earned badges..." />
      </AppShell>
    );
  }

  const pct = Math.min(100, Math.round(((data.total_xp % 200) / 200) * 100));

  return (
    <AppShell title="Achievements" subtitle="Earned strictly from your real completed lessons, quizzes, viva & downloads">
      <div className="space-y-8">
        <div className="rounded-[2rem] bg-gradient-to-r from-soft-lavender/70 via-blush-pink/60 to-mint-green/60 border-2 border-white shadow-cute p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-klh-red">
              <Award className="h-4 w-4" /> Level {data.level} Scholar
            </div>
            <h2 className="font-heading text-3xl font-extrabold text-dark-plum">
              {data.total_xp} XP Earned
            </h2>
            <div className="w-64 h-3 rounded-full bg-white/80 overflow-hidden">
              <div className="h-full bg-klh-red rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs font-bold text-dark-plum/70">
              {data.next_level_xp - data.total_xp} XP to Level {data.level + 1} • Streak: {data.streak_days} day(s)
            </p>
          </div>
          <MoBotMascot state="celebrating" size="md" showBadge label="Proud of you!" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {(data.achievements || []).map((a: Achievement) => {
            const Icon = ICON_MAP[a.icon] || Award;
            return (
              <div
                key={a.id}
                className={`rounded-3xl p-5 border-2 transition ${
                  a.unlocked
                    ? 'bg-white border-emerald-300 shadow-cute'
                    : 'bg-warm-cream/60 border-soft-lavender/60 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`h-11 w-11 rounded-2xl flex items-center justify-center ${
                      a.unlocked ? 'bg-mint-green text-emerald-800' : 'bg-white text-dark-plum/40'
                    }`}
                  >
                    <Icon className="h-5.5 w-5.5" />
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      a.unlocked ? 'bg-mint-green text-emerald-900' : 'bg-white text-dark-plum/50'
                    }`}
                  >
                    {a.unlocked ? 'Unlocked!' : `+${a.xp_reward} XP`}
                  </span>
                </div>
                <h3 className="mt-3 font-heading text-base font-extrabold text-dark-plum">{a.name}</h3>
                <p className="mt-1 text-xs text-dark-plum/70">{a.description}</p>
              </div>
            );
          })}
        </div>

        {/* Course Completion Certificates */}
        <section>
          <h3 className="font-heading text-xl font-extrabold text-dark-plum mb-4">
            Course Completion Certificates
          </h3>
          {data.certificates?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.certificates.map((cert: any) => (
                <div
                  key={cert.course_id}
                  className="rounded-3xl bg-white p-7 border-4 border-klh-maroon shadow-cute-lg text-center space-y-3"
                >
                  <KLHLogo heightClass="h-10" className="mx-auto" />
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-klh-red">
                    Certificate of Completion
                  </div>
                  <div className="font-heading text-2xl font-extrabold text-dark-plum">
                    {cert.student_name}
                  </div>
                  <p className="text-sm text-dark-plum/75">
                    has completed all <strong>{cert.lessons_completed}</strong> lessons of{' '}
                    <strong>{cert.course_code} — {cert.course_title}</strong> with MO-Bot.
                  </p>
                  <button
                    onClick={() => window.print()}
                    className="no-print inline-flex items-center gap-1.5 rounded-xl bg-klh-navy px-4 py-2 text-xs font-extrabold text-white"
                  >
                    <Printer className="h-4 w-4" /> Print / Save PDF
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl bg-white p-8 border border-soft-lavender text-center text-sm text-dark-plum/70">
              Complete all lessons inside any course pack in the AI Classroom to unlock an
              official printable KLH Certificate of Completion!
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
