import React, { useEffect, useState } from 'react';
import { Server, ShieldCheck, Users } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { LoadingScreen } from '../components/LoadingScreen';
import { apiFetch } from '../lib/api';

export const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    apiFetch('/admin/overview')
      .then(setData)
      .catch((err) => setError(err.message || 'Admin role required.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const changeRole = async (uid: string, role: string) => {
    await apiFetch(`/admin/users/${uid}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
    load();
  };

  if (loading) {
    return (
      <AppShell title="Admin Console">
        <LoadingScreen fullScreen={false} message="Probing live system health..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Admin Console">
        <div className="rounded-3xl bg-white p-8 border border-blush-pink text-center text-sm font-bold text-klh-maroon">
          {error}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Admin Console" subtitle="Live infrastructure health, role governance & audit trail">
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-white p-5 border border-soft-lavender shadow-cute space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-extrabold">
              <Server className="h-4.5 w-4.5 text-klh-red" /> Storage & RAG Engine
            </div>
            <div className="text-xs font-bold">Database: <span className="text-klh-navy">{data.storage_mode}</span></div>
            <div className="text-xs font-bold">Vector Store: <span className="text-klh-navy">{data.vector_backend}</span></div>
            <div className="text-xs font-bold">Chunks Indexed: {data.counts.chunks}</div>
          </div>

          <div className="rounded-3xl bg-white p-5 border border-soft-lavender shadow-cute space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-extrabold">
              <ShieldCheck className="h-4.5 w-4.5 text-purple-600" /> AI & Media Providers
            </div>
            <div className="text-xs font-bold">Active AI Mode: <span className="text-klh-red">{data.ai_providers.active_mode}</span></div>
            <div className="text-xs font-bold">Gemini: {data.ai_providers.gemini.status}</div>
            <div className="text-xs font-bold">Ollama: {data.ai_providers.ollama.status}</div>
            <div className="text-xs font-bold">FFmpeg MP4: {data.ffmpeg_available ? 'Ready' : 'Not installed'}</div>
          </div>

          <div className="rounded-3xl bg-white p-5 border border-soft-lavender shadow-cute space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-extrabold">
              <Users className="h-4.5 w-4.5 text-emerald-600" /> Platform Counts
            </div>
            <div className="text-xs font-bold">Users: {data.counts.users} (S:{data.counts.students} / F:{data.counts.faculty} / A:{data.counts.admins})</div>
            <div className="text-xs font-bold">Courses: {data.counts.courses} • Lessons: {data.counts.lessons}</div>
            <div className="text-xs font-bold">Edge TTS: {data.voice.edge_tts.installed ? 'Installed' : 'Missing'}</div>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
          <h3 className="font-heading text-lg font-extrabold text-dark-plum mb-3">User Accounts & Roles</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-soft-lavender text-xs uppercase text-dark-plum/55">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2">Role</th>
                </tr>
              </thead>
              <tbody>
                {(data.users || []).map((u: any) => (
                  <tr key={u.id} className="border-b border-soft-lavender/40">
                    <td className="py-2.5 pr-4 font-bold">{u.name}</td>
                    <td className="py-2.5 pr-4 text-xs">{u.email}</td>
                    <td className="py-2.5">
                      <select
                        value={u.role}
                        onChange={(e) => changeRole(u.id, e.target.value)}
                        className="rounded-xl border border-soft-lavender bg-warm-cream px-2.5 py-1 text-xs font-bold"
                      >
                        <option value="student">student</option>
                        <option value="faculty">faculty</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 border border-soft-lavender shadow-cute">
          <h3 className="font-heading text-lg font-extrabold text-dark-plum mb-3">Recent Audit Logs</h3>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {(data.audit_logs || []).map((log: any) => (
              <div key={log.id} className="rounded-xl bg-warm-cream/60 px-3 py-2 text-xs flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="text-klh-red">{log.action}</strong> — {log.actor_email} ({log.detail})
                </span>
                <span className="text-dark-plum/50">{log.created_at?.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
