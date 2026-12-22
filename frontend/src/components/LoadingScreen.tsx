import React from 'react';
import { KLHLogo } from './KLHLogo';
import { MoBotMascot } from './MoBotMascot';

interface LoadingScreenProps {
  message?: string;
  submessage?: string;
  fullScreen?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'MO-Bot is warming up your classroom...',
  submessage = 'One Tutor. Every Course. Endless Possibilities.',
  fullScreen = true,
}) => {
  return (
    <div
      className={
        fullScreen
          ? 'min-h-screen w-full pastel-grid-bg flex flex-col items-center justify-center p-6'
          : 'w-full py-16 flex flex-col items-center justify-center p-6'
      }
    >
      <div className="glass-card rounded-3xl shadow-cute-lg px-10 py-9 flex flex-col items-center text-center max-w-md w-full">
        <KLHLogo heightClass="h-10" className="mb-4" />
        <MoBotMascot state="loading" size="md" />
        <h2 className="mt-4 font-heading text-xl font-bold text-dark-plum">{message}</h2>
        <p className="mt-1.5 text-sm text-dark-plum/70">{submessage}</p>
        <div className="mt-5 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-klh-red animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="h-2.5 w-2.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="h-2.5 w-2.5 rounded-full bg-pink-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
};
