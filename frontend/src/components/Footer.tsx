import React from 'react';
import { Link } from 'react-router-dom';
import { KLHLogo } from './KLHLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="no-print border-t border-soft-lavender/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <KLHLogo heightClass="h-10" />
            <div className="font-heading font-extrabold text-lg text-dark-plum">
              MO-Bot <span className="text-klh-red">• KLH AI Tutor</span>
            </div>
            <p className="text-sm text-dark-plum/70 max-w-md">
              One Tutor. Every Course. Endless Possibilities. Source-grounded university
              learning powered by Gemini Flash, local Ollama Gemma, ChromaDB RAG,
              multilingual narration, and official KLH PowerPoint & lecture exports.
            </p>
          </div>
          <div>
            <h4 className="font-heading font-bold text-sm text-dark-plum mb-3">Platform</h4>
            <ul className="space-y-2 text-sm text-dark-plum/70">
              <li><Link to="/courses" className="hover:text-klh-red transition">Explore Courses</Link></li>
              <li><Link to="/classroom" className="hover:text-klh-red transition">AI Classroom</Link></li>
              <li><Link to="/quizzes" className="hover:text-klh-red transition">Quiz Arena</Link></li>
              <li><Link to="/viva" className="hover:text-klh-red transition">Viva Room</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-heading font-bold text-sm text-dark-plum mb-3">Roles & Access</h4>
            <ul className="space-y-2 text-sm text-dark-plum/70">
              <li><Link to="/dashboard" className="hover:text-klh-red transition">Student Dashboard</Link></li>
              <li><Link to="/faculty" className="hover:text-klh-red transition">Faculty Studio</Link></li>
              <li><Link to="/admin" className="hover:text-klh-red transition">Admin Console</Link></li>
              <li><Link to="/login" className="hover:text-klh-red transition">Sign In / Register</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-soft-lavender/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-dark-plum/60">
          <span>© {new Date().getFullYear()} KLH Deemed to be University • MO-Bot AI Tutor</span>
          <span>Dual-Mode: Render Hosted (Gemini + Atlas) & Local Offline (Ollama + Docker)</span>
        </div>
      </div>
    </footer>
  );
};
