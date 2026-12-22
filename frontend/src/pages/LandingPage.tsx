import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Accessibility,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  CloudOff,
  Download,
  Globe2,
  GraduationCap,
  Heart,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { KLHLogo } from '../components/KLHLogo';
import { MoBotMascot } from '../components/MoBotMascot';
import { DecorativeDoodles } from '../components/DecorativeDoodles';
import { Footer } from '../components/Footer';
import { apiFetch } from '../lib/api';
import type { MoBotState } from '../types';

const MOOD_LIST: { state: MoBotState; label: string; blurb: string }[] = [
  { state: 'happy', label: 'Happy', blurb: 'Welcomes students warmly into every lesson!' },
  { state: 'teaching', label: 'Teaching', blurb: 'Explains slides with audio-synced expressions.' },
  { state: 'thinking', label: 'Thinking', blurb: 'Searches verified KLH notes with RAG.' },
  { state: 'listening', label: 'Listening', blurb: 'Pauses immediately when you raise your hand!' },
  { state: 'curious', label: 'Curious', blurb: 'Invites follow-up questions & viva answers.' },
  { state: 'celebrating', label: 'Celebrating', blurb: 'Throws stars & confetti for completed lessons!' },
  { state: 'offline', label: 'Offline', blurb: 'Keeps teaching locally via Ollama & Piper!' },
  { state: 'encouraging', label: 'Encouraging', blurb: 'Gives kind, supportive academic feedback.' },
];

export const LandingPage: React.FC = () => {
  const [heroMood, setHeroMood] = useState<MoBotState>('happy');
  const [overview, setOverview] = useState<any>(null);

  useEffect(() => {
    apiFetch('/public/overview')
      .then(setOverview)
      .catch(() => {});
  }, []);

  const currentMoodInfo = MOOD_LIST.find((m) => m.state === heroMood) || MOOD_LIST[0];

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-dark-plum overflow-x-hidden">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-30 border-b border-soft-lavender/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <KLHLogo heightClass="h-9 sm:h-10" />
            <div className="hidden sm:block border-l border-soft-lavender pl-3">
              <div className="font-heading text-sm font-extrabold text-dark-plum leading-tight">
                MO-Bot
              </div>
              <div className="text-[11px] font-bold text-klh-red leading-tight">
                KLH AI Tutor
              </div>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-sm font-bold text-dark-plum/80">
            <a href="#meet-mobot" className="hover:text-klh-red transition">Meet MO-Bot</a>
            <a href="#features" className="hover:text-klh-red transition">Online & Offline</a>
            <a href="#multilingual" className="hover:text-klh-red transition">Languages</a>
            <a href="#how-it-works" className="hover:text-klh-red transition">How It Works</a>
            <a href="#roles" className="hover:text-klh-red transition">Roles</a>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-2xl border border-soft-lavender bg-white px-4 py-2 text-sm font-bold text-dark-plum hover:bg-blush-pink/50 transition"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-2xl bg-klh-red px-4 py-2 text-sm font-bold text-white shadow-glow-red hover:bg-klh-maroon transition"
            >
              Start Learning
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pastel-grid-bg pt-12 pb-20 lg:pt-16 lg:pb-24">
        <DecorativeDoodles />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-soft-lavender px-4 py-1.5 shadow-sm">
              <Sparkles className="h-4 w-4 text-klh-red" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-dark-plum">
                One Tutor. Every Course. Endless Possibilities.
              </span>
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.1] tracking-tight text-dark-plum">
              Meet <span className="text-klh-red">MO-Bot</span>, Your Adorable AI Lecturer!
            </h1>

            <p className="text-lg sm:text-xl text-dark-plum/80 max-w-2xl leading-relaxed">
              Learn any course, anytime, anywhere — with your intelligent KLH learning
              companion. Source-grounded slides, live voice narration, Telugu & Hindi
              support, interactive quizzes, viva practice, and genuine offline mode.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-2xl bg-klh-red px-7 py-3.5 text-base font-extrabold text-white shadow-glow-red hover:bg-klh-maroon hover:-translate-y-0.5 transition-all"
              >
                Start Learning
                <ArrowRight className="h-5 w-5" />
              </Link>
              <a
                href="#meet-mobot"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/95 border-2 border-soft-lavender px-6 py-3.5 text-base font-extrabold text-dark-plum hover:bg-soft-lavender/40 hover:-translate-y-0.5 transition-all shadow-sm"
              >
                <Heart className="h-5 w-5 text-klh-red" />
                Meet MO-Bot
              </a>
            </div>

            {overview && (
              <div className="flex flex-wrap items-center gap-3 pt-3 text-xs font-bold text-dark-plum/75">
                <span className="rounded-full bg-mint-green/80 px-3.5 py-1.5 border border-white">
                  {overview.courses_count} Real KLH Course Packs
                </span>
                <span className="rounded-full bg-soft-lavender/80 px-3.5 py-1.5 border border-white">
                  {overview.lessons_count} Interactive Lessons
                </span>
                <span className="rounded-full bg-blush-pink/90 px-3.5 py-1.5 border border-white">
                  English • తెలుగు • हिन्दी
                </span>
              </div>
            )}
          </motion.div>

          {/* Hero Mascot Stage */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="lg:col-span-5 flex flex-col items-center"
          >
            <div className="glass-card rounded-[2.25rem] p-8 shadow-cute-lg w-full max-w-md flex flex-col items-center text-center relative">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-warm-cream px-3 py-1 text-xs font-bold text-dark-plum border border-soft-lavender">
                <KLHLogo heightClass="h-5" />
                <span>Official Campus AI Companion</span>
              </div>
              <MoBotMascot
                state={heroMood}
                size="xl"
                speaking={heroMood === 'teaching'}
                showBadge
              />
              <p className="mt-3 text-sm font-semibold text-dark-plum/75 min-h-[2.5rem]">
                {currentMoodInfo.blurb}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {MOOD_LIST.slice(0, 5).map((m) => (
                  <button
                    key={m.state}
                    onClick={() => setHeroMood(m.state)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      heroMood === m.state
                        ? 'bg-klh-red text-white shadow-sm'
                        : 'bg-warm-cream text-dark-plum/80 hover:bg-soft-lavender/60'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Meet MO-Bot Interactive Mascot Gallery */}
      <section id="meet-mobot" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush-pink px-3.5 py-1 text-xs font-extrabold text-klh-red">
            <Sparkles className="h-3.5 w-3.5" /> Interactive Mascot
          </span>
          <h2 className="mt-3 font-heading text-3xl sm:text-4xl font-extrabold text-dark-plum">
            Expressive States That React As You Learn
          </h2>
          <p className="mt-2 text-dark-plum/75">
            Tap any mood below to see MO-Bot come alive with pure SVG, CSS, and Framer Motion —
            no prerecorded videos or heavy external animation APIs.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {MOOD_LIST.map((m) => (
            <motion.button
              key={m.state}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setHeroMood(m.state)}
              className={`rounded-3xl p-4 border-2 text-center transition shadow-cute ${
                heroMood === m.state
                  ? 'bg-white border-klh-red'
                  : 'bg-white/80 border-soft-lavender/70 hover:bg-white'
              }`}
            >
              <MoBotMascot state={m.state} size="xs" speaking={m.state === 'teaching'} />
              <div className="mt-2 font-heading text-sm font-extrabold text-dark-plum">
                {m.label}
              </div>
              <div className="mt-0.5 text-xs text-dark-plum/65 leading-snug">{m.blurb}</div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Interactive Classroom Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
        <div className="rounded-[2rem] bg-gradient-to-br from-white via-soft-lavender/35 to-blush-pink/35 border-2 border-soft-lavender p-6 sm:p-10 shadow-cute-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-klh-navy border border-soft-lavender">
                <Play className="h-3.5 w-3.5 text-klh-red" /> Live AI Classroom Preview
              </div>
              <h2 className="font-heading text-3xl font-extrabold text-dark-plum">
                A Virtual Lecture Hall Built for Real Mastery
              </h2>
              <ul className="space-y-2.5 text-sm font-semibold text-dark-plum/80">
                {[
                  'Official KLH Red, Maroon & Navy PowerPoint slides with logo',
                  'Animated MO-Bot teacher with audio-synchronized mouth',
                  'Raise Hand pauses narration immediately & switches to Listening',
                  'Mermaid flowcharts, live captions & verifiable source citations',
                  'One-click .pptx deck & FFmpeg .mp4 lecture video export',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/classroom"
                className="inline-flex items-center gap-2 rounded-2xl bg-klh-navy px-6 py-3 text-sm font-extrabold text-white hover:bg-dark-plum transition"
              >
                Open AI Classroom
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-3xl bg-white border border-soft-lavender shadow-cute overflow-hidden">
                <div className="h-2 bg-klh-red" />
                <div className="h-1 bg-klh-navy" />
                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="font-heading font-extrabold text-klh-navy text-lg">
                      Stacks (LIFO) vs Queues (FIFO)
                    </div>
                    <KLHLogo heightClass="h-6" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                    <div className="sm:col-span-2 rounded-2xl bg-warm-cream p-4 space-y-2 text-xs font-semibold text-dark-plum/85 border border-peach">
                      <div className="rounded-xl bg-white p-2 border-l-4 border-klh-red shadow-xs">
                        Stack = Last-In, First-Out → powers DFS & call frames
                      </div>
                      <div className="rounded-xl bg-white/70 p-2 border-l-4 border-soft-lavender">
                        Queue = First-In, First-Out → powers BFS & scheduling
                      </div>
                      <div className="rounded-xl bg-white/70 p-2 border-l-4 border-mint-green">
                        Both run core insert/remove operations in O(1) time
                      </div>
                    </div>
                    <div className="flex flex-col items-center">
                      <MoBotMascot state="teaching" size="sm" speaking />
                    </div>
                  </div>
                  <div className="mt-4 rounded-xl bg-dark-plum px-4 py-2 text-xs text-white/95 font-medium">
                    Caption: “Notice how stacks naturally drive DFS while queues power BFS!”
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Online & Offline Feature Cards */}
      <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            whileHover={{ y: -4 }}
            className="rounded-3xl bg-white p-7 border-2 border-mint-green shadow-cute space-y-4"
          >
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-green text-emerald-700">
              <Wifi className="h-6 w-6" />
            </div>
            <h3 className="font-heading text-2xl font-extrabold text-dark-plum">
              Hosted Mode — Render + Gemini Flash
            </h3>
            <p className="text-sm text-dark-plum/75 leading-relaxed">
              Accessible from any student laptop or phone over HTTPS. Fast Gemini Flash
              reasoning, MongoDB Atlas persistence, multilingual neural narration, and
              cloud-ready FastAPI gateway with secure JWT + bcrypt authentication.
            </p>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-mint-green/60 px-3 py-1">Gemini Flash</span>
              <span className="rounded-full bg-mint-green/60 px-3 py-1">MongoDB Atlas</span>
              <span className="rounded-full bg-mint-green/60 px-3 py-1">Edge TTS</span>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="rounded-3xl bg-white p-7 border-2 border-soft-lavender shadow-cute space-y-4"
          >
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-lavender text-purple-800">
              <CloudOff className="h-6 w-6" />
            </div>
            <h3 className="font-heading text-2xl font-extrabold text-dark-plum">
              Genuine Local Offline Mode — Docker Compose
            </h3>
            <p className="text-sm text-dark-plum/75 leading-relaxed">
              Run the entire microservices stack locally with zero internet after setup!
              Ollama + Gemma 3 4B, local ChromaDB, MongoDB, Sentence Transformers,
              Piper TTS, Faster Whisper, and local python-pptx generation.
            </p>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-soft-lavender/70 px-3 py-1">Ollama + Gemma</span>
              <span className="rounded-full bg-soft-lavender/70 px-3 py-1">Piper + Whisper</span>
              <span className="rounded-full bg-soft-lavender/70 px-3 py-1">Local ChromaDB</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Multilingual & Accessibility Sections */}
      <section id="multilingual" className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-blush-pink/50 border border-blush-pink p-7 space-y-4 shadow-cute">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-white flex items-center justify-center text-klh-red shadow-xs">
                <Globe2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-heading text-xl font-extrabold text-dark-plum">
                  Multilingual Teaching
                </h3>
                <p className="text-xs font-bold text-dark-plum/65">Learn in the language you think in</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { code: 'English', sample: 'Hello Scholar!' },
                { code: 'తెలుగు', sample: 'నమస్కారం!' },
                { code: 'हिन्दी', sample: 'नमस्ते छात्र!' },
              ].map((l) => (
                <div key={l.code} className="rounded-2xl bg-white p-3.5 text-center border border-white shadow-xs">
                  <div className="font-heading text-base font-extrabold text-klh-red">{l.code}</div>
                  <div className="text-xs text-dark-plum/70 mt-0.5">{l.sample}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-dark-plum/75">
              Compatible neural voices for English, Telugu, and Hindi with transparent
              fallback notices whenever an offline language voice pack is not installed.
            </p>
          </div>

          <div className="rounded-3xl bg-peach/45 border border-peach p-7 space-y-4 shadow-cute">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-white flex items-center justify-center text-klh-navy shadow-xs">
                <Accessibility className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-heading text-xl font-extrabold text-dark-plum">
                  Voice-First Accessibility
                </h3>
                <p className="text-xs font-bold text-dark-plum/65">Inclusive learning for every student</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-bold text-dark-plum/85">
              <div className="rounded-2xl bg-white/90 p-3 flex items-center gap-2">
                <Mic className="h-4 w-4 text-klh-red" /> Microphone Q&A & Viva
              </div>
              <div className="rounded-2xl bg-white/90 p-3 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-purple-600" /> Adjustable Font Scale
              </div>
              <div className="rounded-2xl bg-white/90 p-3 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Live Captions & SRT
              </div>
              <div className="rounded-2xl bg-white/90 p-3 flex items-center gap-2">
                <Download className="h-4 w-4 text-klh-navy" /> High-Contrast & Shortcuts
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
        <h2 className="font-heading text-3xl font-extrabold text-center text-dark-plum mb-8">
          How MO-Bot Turns Notes Into Living Lessons
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { step: '01', title: 'Upload Course Packs', desc: 'Faculty upload PDF, TXT, MD, or CSV materials that get parsed & chunked with metadata.', color: 'bg-blush-pink/60' },
            { step: '02', title: 'Source-Grounded RAG', desc: 'Relevant passages are indexed in ChromaDB / TF-IDF cosine vectors for auditable citations.', color: 'bg-soft-lavender/60' },
            { step: '03', title: '7-Stage Generation', desc: 'MO-Bot plans, writes slides, creates Mermaid diagrams, checks citations & prepares narration.', color: 'bg-mint-green/60' },
            { step: '04', title: 'Teach, Quiz & Export', desc: 'Learn live in the AI Classroom, take quizzes & viva checks, and download PPTX/MP4.', color: 'bg-peach/60' },
          ].map((item) => (
            <div key={item.step} className={`rounded-3xl p-6 ${item.color} border border-white shadow-cute`}>
              <div className="font-heading text-3xl font-extrabold text-klh-red/80">{item.step}</div>
              <h3 className="mt-2 font-heading text-lg font-extrabold text-dark-plum">{item.title}</h3>
              <p className="mt-1.5 text-sm text-dark-plum/75 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Role Cards */}
      <section id="roles" className="mx-auto max-w-7xl px-4 sm:px-6 pb-20">
        <h2 className="font-heading text-3xl font-extrabold text-center text-dark-plum mb-8">
          Built for Every Member of KLH University
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: GraduationCap,
              title: 'Students',
              badge: 'Personalized Learning',
              color: 'border-blush-pink bg-white',
              desc: 'AI Classroom, Ask MO-Bot, Quiz Arena, Viva Room, streaks, badges, certificates & offline decks.',
              cta: 'Open Student Hub',
              to: '/login',
            },
            {
              icon: Briefcase,
              title: 'Faculty',
              badge: 'Course Studio',
              color: 'border-soft-lavender bg-white',
              desc: 'Create courses, upload PDF packs, generate & publish cited lessons, build quizzes & track cohorts.',
              cta: 'Open Faculty Studio',
              to: '/login',
            },
            {
              icon: ShieldCheck,
              title: 'Administrators',
              badge: 'System & Health',
              color: 'border-mint-green bg-white',
              desc: 'Manage user roles, monitor live AI/DB/Voice/FFmpeg engine health, and audit platform activity.',
              cta: 'Open Admin Console',
              to: '/login',
            },
          ].map((role) => {
            const Icon = role.icon;
            return (
              <div key={role.title} className={`rounded-3xl p-7 border-2 ${role.color} shadow-cute flex flex-col`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="h-12 w-12 rounded-2xl bg-warm-cream flex items-center justify-center text-klh-red">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-soft-lavender/60 px-3 py-1 text-xs font-extrabold text-dark-plum">
                    {role.badge}
                  </span>
                </div>
                <h3 className="font-heading text-2xl font-extrabold text-dark-plum">{role.title}</h3>
                <p className="mt-2 text-sm text-dark-plum/75 flex-1">{role.desc}</p>
                <Link
                  to={role.to}
                  className="mt-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-warm-cream border border-soft-lavender py-2.5 text-sm font-extrabold text-dark-plum hover:bg-klh-red hover:text-white hover:border-klh-red transition"
                >
                  {role.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <Footer />
    </div>
  );
};
