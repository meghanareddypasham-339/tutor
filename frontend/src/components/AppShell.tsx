import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Compass,
  FlaskConical,
  Globe,
  Home,
  LogOut,
  Menu,
  MessageCircleHeart,
  Mic,
  Presentation,
  Settings,
  ShieldCheck,
  TrendingUp,
  Trophy,
  WifiOff,
  X,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { KLHLogo } from './KLHLogo';
import { Footer } from './Footer';
import { LANGUAGE_META, cn } from '../lib/utils';
import type { SupportedLanguage } from '../types';

const STUDENT_NAV = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/classroom', label: 'AI Classroom', icon: Presentation },
  { to: '/courses', label: 'Explore Courses', icon: Compass },
  { to: '/ask', label: 'Ask MO-Bot', icon: MessageCircleHeart },
  { to: '/practice', label: 'Practice Lab', icon: FlaskConical },
  { to: '/quizzes', label: 'Quiz Arena', icon: Trophy },
  { to: '/viva', label: 'Viva Room', icon: Mic },
  { to: '/progress', label: 'My Progress', icon: TrendingUp },
  { to: '/lessons', label: 'My Lessons', icon: BookOpen },
  { to: '/achievements', label: 'Achievements', icon: Award },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode; title?: string; subtitle?: string; fullWidth?: boolean }> = ({
  children,
  title,
  subtitle,
  fullWidth = false,
}) => {
  const { user, logout, language, setLanguage, isOffline } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-warm-cream text-dark-plum">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-dark-plum/30 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Pastel Sidebar */}
      <aside
        className={cn(
          'no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 border-r border-soft-lavender/80 bg-gradient-to-b from-white via-blush-pink/25 to-soft-lavender/30 flex flex-col transition-transform duration-200',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="p-5 flex items-center justify-between border-b border-soft-lavender/60">
          <Link to="/" className="flex flex-col gap-1">
            <KLHLogo heightClass="h-8" />
            <span className="font-heading text-xs font-extrabold tracking-wide text-klh-red">
              MO-Bot • KLH AI Tutor
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-xl hover:bg-blush-pink"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {STUDENT_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all',
                    isActive
                      ? 'bg-klh-red text-white shadow-glow-red'
                      : 'text-dark-plum/80 hover:bg-white/90 hover:text-klh-red'
                  )
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {(user?.role === 'faculty' || user?.role === 'admin') && (
            <div className="pt-3 mt-3 border-t border-soft-lavender/70 space-y-1">
              <div className="px-3 text-[11px] font-heading font-bold uppercase tracking-wider text-dark-plum/45">
                Staff Workspaces
              </div>
              <NavLink
                to="/faculty"
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition',
                    isActive
                      ? 'bg-klh-navy text-white'
                      : 'text-dark-plum/80 hover:bg-white/90 hover:text-klh-navy'
                  )
                }
              >
                <Briefcase className="h-4.5 w-4.5" />
                <span>Faculty Studio</span>
              </NavLink>
              {user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition',
                      isActive
                        ? 'bg-klh-maroon text-white'
                        : 'text-dark-plum/80 hover:bg-white/90 hover:text-klh-maroon'
                    )
                  }
                >
                  <ShieldCheck className="h-4.5 w-4.5" />
                  <span>Admin Console</span>
                </NavLink>
              )}
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-soft-lavender/60 bg-white/60">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-heading text-sm font-bold text-dark-plum">
                  {user.name}
                </div>
                <div className="truncate text-xs capitalize text-dark-plum/60">
                  {user.role} • {LANGUAGE_META[language].short}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-xl p-2 text-dark-plum/70 hover:bg-blush-pink hover:text-klh-red transition"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4.5 w-4.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="block w-full rounded-2xl bg-klh-red py-2.5 text-center text-sm font-bold text-white shadow-glow-red"
            >
              Sign In
            </Link>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-soft-lavender/70 bg-white/80 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl p-2 hover:bg-blush-pink transition"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="truncate font-heading text-lg sm:text-xl font-extrabold text-dark-plum">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="truncate text-xs text-dark-plum/65">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-800">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}
            <div className="inline-flex items-center gap-1 rounded-2xl bg-warm-cream border border-soft-lavender px-2 py-1">
              <Globe className="h-3.5 w-3.5 text-klh-red ml-1" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                aria-label="Select teaching language"
                className="bg-transparent text-xs font-bold text-dark-plum focus:outline-none pr-1 cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (TE)</option>
                <option value="hi">हिन्दी (HI)</option>
              </select>
            </div>
          </div>
        </header>

        <main className={cn('flex-1', fullWidth ? 'p-3 sm:p-4' : 'mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8')}>
          {children}
        </main>

        {!fullWidth && <Footer />}
      </div>
    </div>
  );
};
