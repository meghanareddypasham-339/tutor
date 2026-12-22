import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import type { SupportedLanguage } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, updatePreferences } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.preferred_language || 'en');
  const [dailyGoal, setDailyGoal] = useState(user?.daily_goal_minutes || 30);
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xlarge'>(
    user?.accessibility?.font_scale || 'normal'
  );
  const [highContrast, setHighContrast] = useState(Boolean(user?.accessibility?.high_contrast));
  const [captionsDefault, setCaptionsDefault] = useState(
    user?.accessibility?.captions_default ?? true
  );
  const [reducedMotion, setReducedMotion] = useState(Boolean(user?.accessibility?.reduced_motion));
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePreferences({
      name,
      department,
      preferred_language: language,
      daily_goal_minutes: dailyGoal,
      accessibility: {
        font_scale: fontScale,
        high_contrast: highContrast,
        captions_default: captionsDefault,
        reduced_motion: reducedMotion,
        voice_speed: 1.0,
      },
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <AppShell title="Settings" subtitle="Personalize language, daily goal, and voice-first accessibility">
      <form onSubmit={handleSave} className="max-w-2xl rounded-3xl bg-white p-7 border border-soft-lavender shadow-cute space-y-5">
        {saved && (
          <div className="rounded-2xl bg-mint-green px-4 py-3 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> Settings saved to your account!
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">Department</label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">Teaching Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-bold"
            >
              <option value="en">English</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-dark-plum/60">
              Optional Daily Study Goal (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={300}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-soft-lavender/60 space-y-3">
          <h3 className="font-heading text-base font-extrabold text-dark-plum">Accessibility</h3>
          <div>
            <label className="text-xs font-extrabold text-dark-plum/70">Text Size</label>
            <select
              value={fontScale}
              onChange={(e) => setFontScale(e.target.value as any)}
              className="mt-1 w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-bold"
            >
              <option value="normal">Normal</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>
          {[
            { label: 'Show live captions by default', val: captionsDefault, set: setCaptionsDefault },
            { label: 'High-contrast accessible mode', val: highContrast, set: setHighContrast },
            { label: 'Reduce decorative animations', val: reducedMotion, set: setReducedMotion },
          ].map((opt) => (
            <label key={opt.label} className="flex items-center justify-between rounded-2xl bg-warm-cream/60 px-4 py-3 cursor-pointer">
              <span className="text-sm font-bold text-dark-plum">{opt.label}</span>
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-5 w-5 accent-klh-red"
              />
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-2xl bg-klh-red px-6 py-3 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon transition"
        >
          <Save className="h-4 w-4" /> Save Preferences
        </button>
      </form>
    </AppShell>
  );
};
