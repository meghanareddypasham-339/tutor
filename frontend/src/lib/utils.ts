import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SupportedLanguage } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const LANGUAGE_META: Record<
  SupportedLanguage,
  { label: string; native: string; bcp47: string; short: string }
> = {
  en: { label: 'English', native: 'English', bcp47: 'en-IN', short: 'EN' },
  te: { label: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN', short: 'TE' },
  hi: { label: 'Hindi', native: 'हिन्दी', bcp47: 'hi-IN', short: 'HI' },
};

export function formatShortDate(iso?: string) {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
