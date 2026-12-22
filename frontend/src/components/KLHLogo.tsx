import React from 'react';
import { cn } from '../lib/utils';

interface KLHLogoProps {
  className?: string;
  heightClass?: string;
  withCampus?: boolean;
  showPill?: boolean;
}

/**
 * Displays the official uploaded KLH University logo preserving its exact
 * original colors, proportions, and appearance (never stretched, recolored, or distorted).
 */
export const KLHLogo: React.FC<KLHLogoProps> = ({
  className,
  heightClass = 'h-9',
  withCampus = false,
  showPill = false,
}) => {
  const img = (
    <img
      src={withCampus ? '/klh-logo-campus.png' : '/klh-logo.png'}
      alt="KLH Deemed to be University official logo"
      className={cn(heightClass, 'w-auto max-w-full object-contain select-none', className)}
      draggable={false}
    />
  );

  if (showPill) {
    return (
      <div className="inline-flex items-center rounded-2xl bg-white px-3 py-1.5 shadow-sm border border-soft-lavender/70">
        {img}
      </div>
    );
  }
  return img;
};
