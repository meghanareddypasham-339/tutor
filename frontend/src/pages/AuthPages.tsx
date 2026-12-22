import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Mail, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { KLHLogo } from '../components/KLHLogo';
import { MoBotMascot } from '../components/MoBotMascot';
import { Footer } from '../components/Footer';
import type { MoBotState, SupportedLanguage } from '../types';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mood, setMood] = useState<MoBotState>('happy');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setMood('thinking');
    try {
      const user = await login(email, password);
      setMood('celebrating');
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'faculty') navigate('/faculty');
      else navigate('/dashboard');
    } catch (err: any) {
      setMood('encouraging');
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
    setError('');
    setMood('curious');
  };

  return (
    <div className="min-h-screen flex flex-col pastel-grid-bg">
      <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-2xl bg-white/85 px-4 py-2 text-sm font-bold text-dark-plum border border-soft-lavender hover:bg-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        <KLHLogo heightClass="h-9" showPill />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 pb-12">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-[2rem] bg-white shadow-cute-lg border-2 border-soft-lavender overflow-hidden">
          <div className="md:col-span-5 bg-gradient-to-br from-blush-pink/60 via-soft-lavender/50 to-warm-cream p-8 flex flex-col items-center justify-center text-center">
            <KLHLogo heightClass="h-10" className="mb-4" />
            <MoBotMascot state={mood} size="lg" showBadge />
            <h2 className="mt-4 font-heading text-2xl font-extrabold text-dark-plum">
              Welcome back!
            </h2>
            <p className="mt-1.5 text-sm text-dark-plum/75">
              One Tutor. Every Course. Endless Possibilities.
            </p>
          </div>

          <div className="md:col-span-7 p-8 sm:p-10">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-dark-plum">
              Sign in to MO-Bot
            </h1>
            <p className="mt-1 text-sm text-dark-plum/65">
              Access your KLH AI Classroom, progress, quizzes, and exports.
            </p>

            {error && (
              <div className="mt-4 rounded-2xl bg-blush-pink border border-klh-red/30 px-4 py-3 text-sm font-semibold text-klh-maroon">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1.5">
                  University Email
                </label>
                <div className="relative">
                  <Mail className="h-4.5 w-4.5 text-dark-plum/45 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onFocus={() => setMood('listening')}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@klh.edu.in"
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 pl-10 pr-4 py-3 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4.5 w-4.5 text-dark-plum/45 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onFocus={() => setMood('thinking')}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 pl-10 pr-4 py-3 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-klh-red py-3.5 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon disabled:opacity-60 transition"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {/* Demo quick-fill buttons */}
            <div className="mt-6 pt-5 border-t border-soft-lavender/70">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-dark-plum/60 mb-2.5">
                <Sparkles className="h-3.5 w-3.5 text-klh-red" />
                Seeded Hackathon Demo Accounts (click to fill)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => quickFill('ananya@klh.edu.in', 'Student@123')}
                  className="rounded-xl bg-blush-pink/70 px-2.5 py-2 text-xs font-bold text-dark-plum hover:bg-blush-pink transition"
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('dr.rajesh@klh.edu.in', 'Faculty@123')}
                  className="rounded-xl bg-soft-lavender/70 px-2.5 py-2 text-xs font-bold text-dark-plum hover:bg-soft-lavender transition"
                >
                  Faculty
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('admin@klh.edu.in', 'Admin@123')}
                  className="rounded-xl bg-mint-green/80 px-2.5 py-2 text-xs font-bold text-dark-plum hover:bg-mint-green transition"
                >
                  Admin
                </button>
              </div>
            </div>

            <p className="mt-5 text-center text-sm text-dark-plum/70">
              New to MO-Bot?{' '}
              <Link to="/register" className="font-extrabold text-klh-red hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'faculty'>('student');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register({
        name,
        email,
        password,
        role,
        department,
        preferred_language: language,
      });
      if (user.role === 'faculty') navigate('/faculty');
      else navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col pastel-grid-bg">
      <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-2xl bg-white/85 px-4 py-2 text-sm font-bold text-dark-plum border border-soft-lavender hover:bg-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        <KLHLogo heightClass="h-9" showPill />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 pb-12">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-[2rem] bg-white shadow-cute-lg border-2 border-soft-lavender overflow-hidden">
          <div className="md:col-span-5 bg-gradient-to-br from-mint-green/50 via-soft-lavender/45 to-blush-pink/45 p-8 flex flex-col items-center justify-center text-center">
            <KLHLogo heightClass="h-10" className="mb-4" />
            <MoBotMascot state="encouraging" size="lg" showBadge />
            <h2 className="mt-4 font-heading text-2xl font-extrabold text-dark-plum">
              Join KLH’s AI Classroom
            </h2>
            <p className="mt-1.5 text-sm text-dark-plum/75">
              Start earning XP, exploring courses, and learning in your preferred language.
            </p>
          </div>

          <div className="md:col-span-7 p-8 sm:p-10">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-dark-plum">
              Create your MO-Bot account
            </h1>
            {error && (
              <div className="mt-4 rounded-2xl bg-blush-pink border border-klh-red/30 px-4 py-3 text-sm font-semibold text-klh-maroon">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4.5 w-4.5 text-dark-plum/45 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 pl-10 pr-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@klh.edu.in"
                  className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'student' | 'faculty')}
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-dark-plum/70 mb-1">
                    Preferred Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    className="w-full rounded-2xl border-2 border-soft-lavender bg-warm-cream/40 px-4 py-2.5 text-sm font-semibold focus:border-klh-red focus:outline-none"
                  >
                    <option value="en">English</option>
                    <option value="te">Telugu (తెలుగు)</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-klh-red py-3 text-sm font-extrabold text-white shadow-glow-red hover:bg-klh-maroon disabled:opacity-60 transition mt-2"
              >
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>

            <p className="mt-4 text-center text-sm text-dark-plum/70">
              Already registered?{' '}
              <Link to="/login" className="font-extrabold text-klh-red hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};
