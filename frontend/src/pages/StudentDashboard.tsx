import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Flame,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '../components/AppShell';
import { MoBotMascot } from '../components/MoBotMascot';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';
import { formatShortDate } from '../lib/utils';
import type { Course, StudentStats } from '../types';

const ProgressRing: React.FC<{ value: number; color?: string; size?: number }> = ({
  value,
  color = '#B80019',
  size = 64,
}) => {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F3E8FF" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-all duration-500"
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        transform={`rotate(90 ${size / 2} ${size / 2})`}
        className="fill-dark-plum font-heading font-extrabold text-[13px]"
      >
        {value}%
      </text>
    </svg>
  );
};

export const StudentDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/dashboard/student')
      .then(setData)
      .catch((err) => setError(err.message || 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppShell title="Home" subtitle="Your personalized KLH learning dashboard">
        <LoadingScreen fullScreen={false} message="Loading your real learning stats..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Home">
        <div className="rounded-3xl bg-white p-8 text-center border border-blush-pink">
          <MoBotMascot state="encouraging" size="md" />
          <p className="mt-3 text-sm font-bold text-klh-maroon">{error}</p>
        </div>
      </AppShell>
    );
  }

  const stats: StudentStats = data.stats;
  const user = data.user;
  const courses: Course[] = data.enrolled_courses || [];
  const continueLesson = data.continue_lesson;
  const unlockedBadges = stats.achievements.filter((a) => a.unlocked);

  return (
    <AppShell
      title={`Hi, ${user.name.split(' ')[0]}!`}
      subtitle="All statistics below reflect your real database activity"
    >
      <div className="space-y-6">
        {/* Friendly Welcome Banner with MO-Bot */}
        <section className="rounded-[2rem] bg-gradient-to-r from-blush-pink/80 via-soft-lavender/70 to-mint-green/60 border-2 border-white shadow-cute-lg p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 text-xs font-extrabold text-klh-red">
              <Sparkles className="h-3.5 w-3.5" /> Level {stats.level} • {stats.total_xp} XP
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-dark-plum">
              Ready to learn something amazing today?
            </h2>
            <p className="text-sm text-dark-plum/80 max-w-xl">
              Your daily goal is <span className="font-extrabold">{user.daily_goal_minutes} min</span>.
              Take breaks whenever you need — MO-Bot never penalizes rest days!
            </p>
            <div className="flex flex-wrap justify-center md:justify-start gap-2.5 pt-1">
              <Link
                to={continueLesson ? `/classroom/${continueLesson.id}` : '/classroom'}
                className="inline-flex items-center gap-2 rounded-2xl bg-klh-red px-5 py-2.5 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
              >
                <Play className="h-4 w-4" /> Open AI Classroom
              </Link>
              <Link
                to="/ask"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-sm font-extrabold text-dark-plum hover:bg-warm-cream transition"
              >
                Ask MO-Bot
              </Link>
            </div>
          </div>
          <MoBotMascot state="happy" size="md" showBadge label={`Level ${stats.level} Tutor Ready!`} />
        </section>

        {/* Key Real Stat Pills */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Flame, label: 'Learning Streak', value: `${stats.streak_days} day${stats.streak_days === 1 ? '' : 's'}`, bg: 'bg-peach/55', iconColor: 'text-orange-600' },
            { icon: BookOpen, label: 'Completed Lessons', value: `${stats.completed_lessons_count}`, bg: 'bg-mint-green/60', iconColor: 'text-emerald-700' },
            { icon: Trophy, label: 'Avg Quiz Score', value: stats.quizzes_taken ? `${stats.avg_quiz_score}%` : '—', bg: 'bg-soft-lavender/65', iconColor: 'text-purple-700' },
            { icon: Award, label: 'Unlocked Badges', value: `${unlockedBadges.length} / ${stats.achievements.length}`, bg: 'bg-blush-pink/70', iconColor: 'text-klh-red' },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className={`rounded-3xl ${s.bg} p-5 border border-white shadow-cute`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/65">
                    {s.label}
                  </span>
                  <Icon className={`h-5 w-5 ${s.iconColor}`} />
                </div>
                <div className="mt-2 font-heading text-3xl font-extrabold text-dark-plum">
                  {s.value}
                </div>
              </div>
            );
          })}
        </section>

        {/* Continue Learning + Weekly Activity Chart */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading text-lg font-extrabold text-dark-plum">
                  Continue Learning
                </h3>
                <Link to="/lessons" className="text-xs font-extrabold text-klh-red hover:underline">
                  All lessons →
                </Link>
              </div>
              {continueLesson ? (
                <div className="rounded-2xl bg-warm-cream p-5 border border-peach flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-klh-red border border-blush-pink">
                      {continueLesson.course_code || 'KLH'} • {continueLesson.course_title}
                    </span>
                    <h4 className="font-heading text-xl font-extrabold text-dark-plum">
                      {continueLesson.title}
                    </h4>
                    <p className="text-xs text-dark-plum/70">
                      {continueLesson.slides?.length || 0} interactive slides with Mermaid diagrams & citations
                    </p>
                  </div>
                  <Link
                    to={`/classroom/${continueLesson.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-klh-navy px-5 py-3 text-sm font-extrabold text-white shrink-0 hover:bg-dark-plum transition"
                  >
                    <Play className="h-4 w-4" /> Resume
                  </Link>
                </div>
              ) : (
                <div className="rounded-2xl bg-warm-cream p-6 text-center text-sm text-dark-plum/70">
                  Enroll in a course pack to start your first lesson!
                </div>
              )}
            </div>

            {/* Recommended topics */}
            <div className="mt-5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/55 mb-2.5">
                Recommended Next Topics
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(data.recommended_topics || []).map((rec: any) => (
                  <Link
                    key={rec.lesson_id}
                    to={`/classroom/${rec.lesson_id}`}
                    className="rounded-2xl bg-warm-cream/60 hover:bg-soft-lavender/35 border border-soft-lavender/60 p-3 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-heading text-sm font-bold text-dark-plum">
                        {rec.title}
                      </div>
                      <div className="truncate text-[11px] text-dark-plum/60">{rec.reason}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-klh-red shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading text-lg font-extrabold text-dark-plum flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-klh-red" /> Weekly Activity
              </h3>
              <span className="text-xs font-bold text-dark-plum/60">Minutes / day</span>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.weekly_activity}>
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#31243E' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#31243E' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #E9D5FF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="minutes" fill="#B80019" radius={[8, 8, 4, 4]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {stats.total_active_days === 0 && (
              <p className="mt-2 text-center text-xs text-dark-plum/60">
                Complete a slide, ask a question, or take a quiz to light up your chart!
              </p>
            )}
          </div>
        </section>

        {/* Enrolled Courses with Progress Rings */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-xl font-extrabold text-dark-plum">
              Your Enrolled Courses
            </h3>
            <Link to="/courses" className="text-sm font-extrabold text-klh-red hover:underline">
              Explore all courses →
            </Link>
          </div>
          {courses.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 border border-soft-lavender text-center">
              <p className="text-sm font-bold text-dark-plum/70 mb-3">
                You haven’t enrolled in any courses yet.
              </p>
              <Link to="/courses" className="inline-block rounded-2xl bg-klh-red px-5 py-2.5 text-sm font-bold text-white">
                Browse Course Packs
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {courses.map((c) => (
                <div
                  key={c.id}
                  className="rounded-3xl bg-white p-5 border border-soft-lavender shadow-cute flex flex-col justify-between gap-4 hover:-translate-y-1 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-dark-plum"
                        style={{ backgroundColor: c.accent || '#E9D5FF' }}
                      >
                        {c.code}
                      </span>
                      <h4 className="mt-2 font-heading text-lg font-extrabold text-dark-plum leading-snug">
                        {c.title}
                      </h4>
                      <p className="text-xs text-dark-plum/60 mt-0.5">{c.instructor_name}</p>
                    </div>
                    <ProgressRing value={c.progress_pct || 0} />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-dark-plum/70 pt-2 border-t border-soft-lavender/50">
                    <span>
                      {c.completed_lessons || 0} / {c.lesson_count || 0} lessons done
                    </span>
                    <Link to="/classroom" className="text-klh-red hover:underline">
                      Study →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Study Calendar + Strong/Weak Topics + Recent Lessons */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
            <h3 className="font-heading text-base font-extrabold text-dark-plum flex items-center gap-2 mb-4">
              <Calendar className="h-4.5 w-4.5 text-klh-red" /> 28-Day Study Calendar
            </h3>
            <div className="grid grid-cols-7 gap-2">
              {stats.study_calendar.map((day) => (
                <div
                  key={day.date}
                  title={`${day.label}: ${day.minutes} min`}
                  className={`aspect-square rounded-lg border text-[10px] font-bold flex items-center justify-center ${
                    day.minutes >= 20
                      ? 'bg-klh-red text-white border-klh-red'
                      : day.active
                      ? 'bg-blush-pink text-klh-maroon border-klh-red/30'
                      : 'bg-warm-cream text-dark-plum/35 border-soft-lavender/40'
                  }`}
                >
                  {day.label.split(' ')[1]}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-dark-plum/60">
              Rest days are healthy — pick up whenever you feel ready!
            </p>
          </div>

          <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
            <h3 className="font-heading text-base font-extrabold text-dark-plum flex items-center gap-2 mb-4">
              <Target className="h-4.5 w-4.5 text-purple-600" /> Strong & Focus Topics
            </h3>
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 mb-1.5">
                  Strong Topics (≥ 70%)
                </div>
                {stats.strong_topics.length ? (
                  stats.strong_topics.map((t) => (
                    <div key={t.topic} className="flex items-center justify-between rounded-xl bg-mint-green/45 px-3 py-2 text-xs font-bold mb-1.5">
                      <span>{t.topic}</span>
                      <span className="text-emerald-800">{t.avg_score}%</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-dark-plum/55">Take a quiz in Quiz Arena to discover your strengths.</p>
                )}
              </div>
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-klh-red mb-1.5">
                  Topics to Revisit (&lt; 70%)
                </div>
                {stats.weak_topics.length ? (
                  stats.weak_topics.map((t) => (
                    <div key={t.topic} className="flex items-center justify-between rounded-xl bg-peach/50 px-3 py-2 text-xs font-bold mb-1.5">
                      <span>{t.topic}</span>
                      <span className="text-klh-maroon">{t.avg_score}%</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-dark-plum/55">No weak topics flagged from real quiz attempts yet.</p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
            <h3 className="font-heading text-base font-extrabold text-dark-plum flex items-center gap-2 mb-4">
              <BookOpen className="h-4.5 w-4.5 text-klh-navy" /> Recent Lessons
            </h3>
            {data.recent_lessons?.length ? (
              <div className="space-y-2.5">
                {data.recent_lessons.map((rl: any) => (
                  <Link
                    key={rl.lesson_id}
                    to={`/classroom/${rl.lesson_id}`}
                    className="block rounded-2xl bg-warm-cream/70 hover:bg-soft-lavender/40 p-3 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-heading text-xs font-extrabold text-dark-plum">
                        {rl.title}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white shrink-0">
                        {rl.completed ? 'Done' : `${rl.current_slide + 1}/${rl.total_slides}`}
                      </span>
                    </div>
                    <div className="text-[11px] text-dark-plum/55 mt-0.5">
                      {rl.course_title} • {formatShortDate(rl.updated_at)}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-warm-cream/70 p-4 text-xs text-dark-plum/65">
                Your watched lessons will appear here as soon as you open the AI Classroom!
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
