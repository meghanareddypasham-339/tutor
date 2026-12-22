export type UserRole = 'student' | 'faculty' | 'admin';
export type SupportedLanguage = 'en' | 'te' | 'hi';

export type MoBotState =
  | 'happy'
  | 'thinking'
  | 'teaching'
  | 'listening'
  | 'curious'
  | 'celebrating'
  | 'offline'
  | 'loading'
  | 'encouraging';

export interface AccessibilityPrefs {
  captions_default: boolean;
  font_scale: 'normal' | 'large' | 'xlarge';
  high_contrast: boolean;
  reduced_motion: boolean;
  voice_speed: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  preferred_language: SupportedLanguage;
  daily_goal_minutes: number;
  avatar_color: string;
  enrolled_courses: string[];
  accessibility: AccessibilityPrefs;
  created_at?: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  department: string;
  semester: string;
  level: string;
  accent: string;
  description: string;
  instructor_name: string;
  tags: string[];
  published?: boolean;
  enrolled?: boolean;
  lesson_count?: number;
  document_count?: number;
  completed_lessons?: number;
  progress_pct?: number;
}

export interface SlideItem {
  slide_number: number;
  title: string;
  bullets: string[];
  narration: string;
  caption: string;
  mermaid?: string;
  citations: string[];
}

export interface LessonProgress {
  lesson_id: string;
  course_id: string;
  current_slide: number;
  total_slides: number;
  completed: boolean;
  minutes_spent?: number;
  updated_at?: string;
}

export interface Lesson {
  id: string;
  course_id: string;
  course_title: string;
  course_code?: string;
  title: string;
  topic: string;
  language: SupportedLanguage;
  slides: SlideItem[];
  ai_provider?: string;
  published?: boolean;
  created_at?: string;
  course?: Course;
  progress?: LessonProgress | null;
}

export interface Citation {
  document_title: string;
  filename: string;
  page: number;
  section: string;
  score: number;
  snippet: string;
}

export interface Achievement {
  id: string;
  name: string;
  icon: string;
  description: string;
  xp_reward: number;
  unlocked: boolean;
}

export interface StudentStats {
  total_xp: number;
  level: number;
  next_level_xp: number;
  streak_days: number;
  total_active_days: number;
  completed_lessons_count: number;
  started_lessons_count: number;
  quizzes_taken: number;
  avg_quiz_score: number;
  best_quiz_score: number;
  questions_asked: number;
  viva_sessions_count: number;
  downloads_count: number;
  achievements: Achievement[];
  weekly_activity: { date: string; day: string; minutes: number }[];
  study_calendar: { date: string; label: string; minutes: number; active: boolean }[];
  strong_topics: { topic: string; avg_score: number; attempts: number }[];
  weak_topics: { topic: string; avg_score: number; attempts: number }[];
  recent_quizzes: any[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer_index: number;
  explanation?: string;
}

export interface Quiz {
  id: string;
  course_id: string;
  course_title: string;
  title: string;
  topic: string;
  questions: QuizQuestion[];
}

export interface GenerationStage {
  index: number;
  label: string;
  status: 'pending' | 'active' | 'completed';
}

export interface GenerationJob {
  id: string;
  status: 'running' | 'completed' | 'failed';
  completed_stages: number;
  total_stages: number;
  message: string;
  stages: GenerationStage[];
  lesson_id: string | null;
  error: string | null;
}
