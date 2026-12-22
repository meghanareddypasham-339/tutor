import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, FileText, Search, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';
import type { Course } from '../types';

export const ExploreCourses: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const load = () => {
    apiFetch<Course[]>('/courses')
      .then(setCourses)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleEnroll = async (cid: string) => {
    try {
      await apiFetch(`/courses/${cid}/enroll`, { method: 'POST' });
      setNotice('Enrolled! Your course pack is ready in Home & AI Classroom.');
      load();
      setTimeout(() => setNotice(''), 3500);
    } catch (err: any) {
      setNotice(err.message || 'Sign in to enroll.');
    }
  };

  const filtered = courses.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      (c.tags || []).some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <AppShell title="Explore Courses" subtitle="Official KLH dynamic course packs powered by RAG">
      {notice && (
        <div className="mb-4 rounded-2xl bg-mint-green/70 px-4 py-3 text-sm font-bold text-dark-plum">
          {notice}
        </div>
      )}

      <div className="mb-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4.5 w-4.5 text-dark-plum/45 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course title, code, or topic..."
            className="w-full rounded-2xl border-2 border-soft-lavender bg-white pl-10 pr-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
          />
        </div>
        <span className="text-xs font-extrabold text-dark-plum/60">
          {filtered.length} course pack{filtered.length === 1 ? '' : 's'} available
        </span>
      </div>

      {loading ? (
        <LoadingScreen fullScreen={false} message="Fetching KLH course packs..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute flex flex-col justify-between gap-4 hover:-translate-y-1 transition"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-3 py-1 text-xs font-extrabold text-dark-plum"
                    style={{ backgroundColor: c.accent || '#E9D5FF' }}
                  >
                    {c.code} • {c.level}
                  </span>
                  <span className="text-xs font-bold text-dark-plum/55">{c.semester}</span>
                </div>
                <h3 className="mt-3 font-heading text-xl font-extrabold text-dark-plum">
                  {c.title}
                </h3>
                <p className="mt-1.5 text-sm text-dark-plum/75 leading-relaxed">
                  {c.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(c.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-warm-cream px-2.5 py-0.5 text-[11px] font-bold text-dark-plum/75 border border-soft-lavender/70"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-soft-lavender/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-bold text-dark-plum/65">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-klh-red" /> {c.lesson_count || 0} lessons
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-purple-600" /> {c.document_count || 0} source docs
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {c.enrolled ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-mint-green px-3 py-2 text-xs font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Enrolled
                    </span>
                  ) : (
                    <button
                      onClick={() => handleEnroll(c.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-klh-red px-4 py-2 text-xs font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Enroll
                    </button>
                  )}
                  <Link
                    to="/classroom"
                    className="rounded-xl bg-warm-cream border border-soft-lavender px-3 py-2 text-xs font-extrabold text-dark-plum hover:bg-soft-lavender/50 transition"
                  >
                    Classroom
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
};
