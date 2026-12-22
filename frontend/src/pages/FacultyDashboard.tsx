import React, { useEffect, useState } from 'react';
import { BookPlus, FileUp, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';

export const FacultyDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // Create course form
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Upload material form
  const [uploadCourseId, setUploadCourseId] = useState('');
  const [materialTitle, setMaterialTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const load = () => {
    apiFetch('/faculty/overview')
      .then((res) => {
        setData(res);
        if (!uploadCourseId && res.courses?.length) setUploadCourseId(res.courses[0].id);
      })
      .catch((err) => setNotice(err.message || 'Faculty access required.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/courses', {
        method: 'POST',
        body: JSON.stringify({ code, title, description }),
      });
      setCode('');
      setTitle('');
      setDescription('');
      setNotice('Course pack created!');
      load();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const uploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !uploadCourseId) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', materialTitle);
    try {
      const doc = await apiFetch(`/courses/${uploadCourseId}/materials`, {
        method: 'POST',
        body: fd,
      });
      setNotice(`Uploaded & indexed "${doc.title}" (${doc.chunk_count} chunks)!`);
      setMaterialTitle('');
      setFile(null);
      load();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const togglePublish = async (lessonId: string) => {
    await apiFetch(`/lessons/${lessonId}/publish`, { method: 'POST' });
    load();
  };

  if (loading) {
    return (
      <AppShell title="Faculty Studio">
        <LoadingScreen fullScreen={false} message="Loading Faculty Studio..." />
      </AppShell>
    );
  }

  return (
    <AppShell title="Faculty Studio" subtitle="Build course packs, upload PDFs for RAG indexing & publish lessons">
      {notice && (
        <div className="mb-5 rounded-2xl bg-mint-green/70 px-4 py-3 text-xs font-extrabold text-dark-plum">
          {notice}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Courses', value: data.courses_count, bg: 'bg-blush-pink/60' },
              { label: 'Lessons', value: data.lessons_count, bg: 'bg-soft-lavender/60' },
              { label: 'Indexed Docs', value: data.documents_count, bg: 'bg-mint-green/60' },
              { label: 'Cohort Avg Quiz', value: data.quiz_attempts_count ? `${data.avg_cohort_quiz_score}%` : '—', bg: 'bg-peach/60' },
            ].map((k) => (
              <div key={k.label} className={`rounded-3xl ${k.bg} p-5 border border-white shadow-cute`}>
                <div className="text-xs font-extrabold uppercase text-dark-plum/60">{k.label}</div>
                <div className="mt-1 font-heading text-3xl font-extrabold text-dark-plum">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={createCourse} className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute space-y-3">
              <h3 className="font-heading text-lg font-extrabold text-dark-plum flex items-center gap-2">
                <BookPlus className="h-5 w-5 text-klh-red" /> Create New Course Pack
              </h3>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Course code (e.g. 22CS3301)"
                className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
              />
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Course title"
                className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
              />
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Course overview & syllabus summary"
                className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
              />
              <button type="submit" className="rounded-2xl bg-klh-red px-5 py-2.5 text-xs font-extrabold text-white shadow-glow-red">
                Create Course
              </button>
            </form>

            <form onSubmit={uploadMaterial} className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute space-y-3">
              <h3 className="font-heading text-lg font-extrabold text-dark-plum flex items-center gap-2">
                <FileUp className="h-5 w-5 text-klh-navy" /> Upload & Index Course Material
              </h3>
              <select
                value={uploadCourseId}
                onChange={(e) => setUploadCourseId(e.target.value)}
                className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-bold"
              >
                {(data.courses || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                ))}
              </select>
              <input
                value={materialTitle}
                onChange={(e) => setMaterialTitle(e.target.value)}
                placeholder="Document title (optional)"
                className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
              />
              <input
                type="file"
                accept=".pdf,.txt,.md,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs font-semibold"
              />
              <button type="submit" disabled={!file} className="rounded-2xl bg-klh-navy px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">
                Upload & Index into RAG
              </button>
            </form>
          </div>

          <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
            <h3 className="font-heading text-lg font-extrabold text-dark-plum mb-3 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" /> Manage Generated Lessons
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-soft-lavender text-xs uppercase text-dark-plum/55">
                    <th className="py-2 pr-3">Lesson</th>
                    <th className="py-2 pr-3">Course</th>
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.recent_lessons || []).map((l: any) => (
                    <tr key={l.id} className="border-b border-soft-lavender/40">
                      <td className="py-3 pr-3 font-bold">{l.title}</td>
                      <td className="py-3 pr-3 text-xs">{l.course_code || l.course_title}</td>
                      <td className="py-3 pr-3 text-xs">{l.ai_provider}</td>
                      <td className="py-3">
                        <button
                          onClick={() => togglePublish(l.id)}
                          className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                            l.published ? 'bg-mint-green text-emerald-900' : 'bg-peach text-klh-maroon'
                          }`}
                        >
                          {l.published ? 'Published' : 'Draft'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
