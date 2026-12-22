import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, CheckCircle2, Loader2, Sparkles, X } from 'lucide-react';
import type { GenerationJob } from '../types';
import { MoBotMascot } from './MoBotMascot';
import { KLHLogo } from './KLHLogo';

interface GenerationModalProps {
  job: GenerationJob | null;
  open: boolean;
  onClose: () => void;
  onOpenLesson: (lessonId: string) => void;
}

export const GenerationModal: React.FC<GenerationModalProps> = ({
  job,
  open,
  onClose,
  onOpenLesson,
}) => {
  return (
    <AnimatePresence>
      {open && job && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-dark-plum/45 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.92, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="w-full max-w-xl rounded-3xl bg-white p-6 md:p-8 shadow-cute-lg border-2 border-soft-lavender relative"
          >
            {(job.status === 'completed' || job.status === 'failed') && (
              <button
                onClick={onClose}
                className="absolute right-4 top-4 rounded-full p-2 text-dark-plum/60 hover:bg-blush-pink transition"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            )}

            <div className="flex flex-col items-center text-center">
              <KLHLogo heightClass="h-8" className="mb-3" />
              <div className="relative flex items-center justify-center">
                <BookOpen className="h-7 w-7 text-klh-red absolute -left-10 top-6 animate-float-slow opacity-70" />
                <MoBotMascot
                  state={
                    job.status === 'completed'
                      ? 'celebrating'
                      : job.status === 'failed'
                      ? 'encouraging'
                      : 'loading'
                  }
                  size="sm"
                />
                <Sparkles className="h-6 w-6 text-purple-500 absolute -right-10 top-4 animate-twinkle" />
              </div>

              <h3 className="mt-2 font-heading text-xl font-extrabold text-dark-plum">
                {job.status === 'completed'
                  ? 'Your Classroom Is Ready!'
                  : job.status === 'failed'
                  ? 'Let’s Try That Again'
                  : 'MO-Bot is organizing your lesson.'}
              </h3>
              <p className="mt-1 text-sm text-dark-plum/75">{job.message}</p>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-warm-cream px-3 py-1 text-xs font-bold text-dark-plum border border-soft-lavender">
                Completed {job.completed_stages} of {job.total_stages} real backend stages
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              {job.stages.map((st) => (
                <div
                  key={st.index}
                  className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm border transition ${
                    st.status === 'completed'
                      ? 'bg-mint-green/45 border-emerald-200 text-dark-plum'
                      : st.status === 'active'
                      ? 'bg-soft-lavender/45 border-purple-300 text-dark-plum font-bold'
                      : 'bg-warm-cream/60 border-transparent text-dark-plum/55'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {st.status === 'completed' ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                    ) : st.status === 'active' ? (
                      <Loader2 className="h-4.5 w-4.5 text-klh-red animate-spin shrink-0" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border-2 border-dark-plum/20 shrink-0" />
                    )}
                    <span>
                      {st.index}. {st.label}
                    </span>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider font-bold opacity-70">
                    {st.status === 'completed' ? 'Done' : st.status === 'active' ? 'Running' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>

            {job.error && (
              <div className="mt-4 rounded-2xl bg-blush-pink px-4 py-3 text-xs font-semibold text-klh-maroon">
                {job.error}
              </div>
            )}

            <div className="mt-6 flex items-center justify-center gap-3">
              {job.status === 'completed' && job.lesson_id && (
                <button
                  onClick={() => onOpenLesson(job.lesson_id!)}
                  className="rounded-2xl bg-klh-red px-6 py-3 text-sm font-bold text-white shadow-glow-red hover:bg-klh-maroon transition"
                >
                  Open AI Classroom →
                </button>
              )}
              {(job.status === 'failed' || job.status === 'completed') && (
                <button
                  onClick={onClose}
                  className="rounded-2xl bg-warm-cream border border-soft-lavender px-5 py-3 text-sm font-bold text-dark-plum hover:bg-soft-lavender/40 transition"
                >
                  Close
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
