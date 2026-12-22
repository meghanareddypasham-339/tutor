import React from 'react';
import { BookOpen, GraduationCap, Sparkles, Star } from 'lucide-react';

export const DecorativeDoodles: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {/* Soft pastel cloud top-left */}
    <svg
      viewBox="0 0 180 70"
      className="absolute top-14 left-6 w-32 text-white/80 animate-float-slow opacity-90"
      fill="currentColor"
    >
      <path d="M40 60h100c18 0 32-12 32-27s-14-27-32-27c-3 0-6 .4-9 1C124 2 110-1 96 4 86-3 69-1 62 11c-20-2-38 11-40 28-1 12 7 21 18 21z" />
    </svg>
    {/* Soft pastel cloud right */}
    <svg
      viewBox="0 0 180 70"
      className="hidden md:block absolute top-44 right-10 w-36 text-blush-pink/75 animate-float-alt opacity-85"
      fill="currentColor"
    >
      <path d="M40 60h100c18 0 32-12 32-27s-14-27-32-27c-3 0-6 .4-9 1C124 2 110-1 96 4 86-3 69-1 62 11c-20-2-38 11-40 28-1 12 7 21 18 21z" />
    </svg>

    <Star className="h-6 w-6 text-amber-400 fill-amber-300 absolute top-24 left-[18%] animate-twinkle" />
    <Sparkles className="h-7 w-7 text-purple-400 absolute top-20 right-[22%] animate-twinkle" />
    <BookOpen className="hidden sm:block h-8 w-8 text-klh-red/25 absolute bottom-20 left-[10%] animate-float-alt" />
    <GraduationCap className="hidden sm:block h-9 w-9 text-dark-plum/20 absolute bottom-24 right-[12%] animate-float-slow" />
  </div>
);
