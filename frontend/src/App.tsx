import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoadingScreen } from './components/LoadingScreen';
import type { UserRole } from './types';

// Lazy-loaded routes for snappy hackathon performance
const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const AIClassroom = lazy(() => import('./pages/AIClassroom').then((m) => ({ default: m.AIClassroom })));
const ExploreCourses = lazy(() => import('./pages/ExploreCourses').then((m) => ({ default: m.ExploreCourses })));
const AskMoBotPage = lazy(() => import('./pages/AskMoBotPage').then((m) => ({ default: m.AskMoBotPage })));
const PracticeLab = lazy(() => import('./pages/PracticeLab').then((m) => ({ default: m.PracticeLab })));
const QuizArena = lazy(() => import('./pages/QuizArena').then((m) => ({ default: m.QuizArena })));
const VivaRoom = lazy(() => import('./pages/VivaRoom').then((m) => ({ default: m.VivaRoom })));
const MyProgress = lazy(() => import('./pages/MyProgress').then((m) => ({ default: m.MyProgress })));
const MyLessons = lazy(() => import('./pages/MyLessons').then((m) => ({ default: m.MyLessons })));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const FacultyDashboard = lazy(() => import('./pages/FacultyDashboard').then((m) => ({ default: m.FacultyDashboard })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));

const ProtectedRoute: React.FC<{ children: React.ReactElement; roles?: UserRole[] }> = ({
  children,
  roles,
}) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen message="Checking your KLH session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();
  return (
    <MotionConfig reducedMotion={user?.accessibility?.reduced_motion ? 'always' : 'user'}>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/dashboard" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
          <Route path="/classroom" element={<ProtectedRoute><AIClassroom /></ProtectedRoute>} />
          <Route path="/classroom/:lessonId" element={<ProtectedRoute><AIClassroom /></ProtectedRoute>} />
          <Route path="/courses" element={<ExploreCourses />} />
          <Route path="/ask" element={<ProtectedRoute><AskMoBotPage /></ProtectedRoute>} />
          <Route path="/practice" element={<ProtectedRoute><PracticeLab /></ProtectedRoute>} />
          <Route path="/quizzes" element={<ProtectedRoute><QuizArena /></ProtectedRoute>} />
          <Route path="/viva" element={<ProtectedRoute><VivaRoom /></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><MyProgress /></ProtectedRoute>} />
          <Route path="/lessons" element={<ProtectedRoute><MyLessons /></ProtectedRoute>} />
          <Route path="/achievements" element={<ProtectedRoute><AchievementsPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          <Route
            path="/faculty"
            element={
              <ProtectedRoute roles={['faculty', 'admin']}>
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </MotionConfig>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
