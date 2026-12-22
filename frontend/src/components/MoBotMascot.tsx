import React from 'react';
import { motion } from 'framer-motion';
import type { MoBotState } from '../types';
import { cn } from '../lib/utils';

interface MoBotMascotProps {
  state?: MoBotState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Normalized 0..1 audio amplitude from real narration audio to sync mouth movement */
  audioLevel?: number;
  speaking?: boolean;
  className?: string;
  label?: string;
  showBadge?: boolean;
}

const SIZE_MAP = {
  xs: 64,
  sm: 96,
  md: 148,
  lg: 210,
  xl: 270,
};

const STATE_BADGE: Record<MoBotState, { text: string; bg: string; dot: string }> = {
  happy: { text: 'Happy to help!', bg: 'bg-mint-green/90', dot: 'bg-emerald-500' },
  thinking: { text: 'Thinking...', bg: 'bg-soft-lavender/90', dot: 'bg-purple-600' },
  teaching: { text: 'Teaching live', bg: 'bg-blush-pink/90', dot: 'bg-klh-red' },
  listening: { text: 'Listening...', bg: 'bg-peach/90', dot: 'bg-rose-500' },
  curious: { text: 'Got a question?', bg: 'bg-soft-lavender/90', dot: 'bg-indigo-500' },
  celebrating: { text: 'Woohoo! Great job!', bg: 'bg-mint-green/95', dot: 'bg-amber-500' },
  offline: { text: 'Offline mode ready', bg: 'bg-amber-100', dot: 'bg-amber-600' },
  loading: { text: 'Preparing magic...', bg: 'bg-soft-lavender/90', dot: 'bg-purple-500' },
  encouraging: { text: 'You got this!', bg: 'bg-blush-pink/95', dot: 'bg-klh-red' },
};

/**
 * Custom animated MO-Bot robot mascot built with pure SVG, CSS, and Framer Motion.
 * Zero external animation APIs required.
 */
export const MoBotMascot: React.FC<MoBotMascotProps> = ({
  state = 'happy',
  size = 'md',
  audioLevel = 0,
  speaking = false,
  className,
  label,
  showBadge = false,
}) => {
  const px = SIZE_MAP[size];
  const badge = STATE_BADGE[state];
  const isMouthActive = speaking || state === 'teaching' || audioLevel > 0.08;
  const mouthOpen = Math.min(1, Math.max(isMouthActive ? 0.25 : 0, audioLevel));

  // Head subtle tilt per state
  const headRotate =
    state === 'curious'
      ? -8
      : state === 'thinking'
      ? 6
      : state === 'listening'
      ? -4
      : state === 'celebrating'
      ? [0, -6, 6, 0]
      : 0;

  // Floating vertical animation
  const floatY =
    state === 'celebrating'
      ? [0, -14, 0, -10, 0]
      : state === 'loading'
      ? [0, -11, 0]
      : [0, -6, 0];

  const leftArmAnim =
    state === 'teaching'
      ? { rotate: [0, -28, -12, -28, 0], y: [0, -5, 0] }
      : state === 'celebrating'
      ? { rotate: [-45, -75, -45], y: [-6, -12, -6] }
      : state === 'happy'
      ? { rotate: [0, -14, 0], y: [0, -3, 0] }
      : state === 'thinking'
      ? { rotate: [0, 12, 12, 0], y: [0, -4, 0] }
      : { rotate: [0, -5, 0], y: [0, -2, 0] };

  const rightArmAnim =
    state === 'teaching'
      ? { rotate: [0, 26, 40, 26, 0], y: [0, -6, 0] }
      : state === 'celebrating'
      ? { rotate: [45, 75, 45], y: [-6, -12, -6] }
      : state === 'encouraging'
      ? { rotate: [0, 24, 10, 24, 0], y: [0, -5, 0] }
      : { rotate: [0, 6, 0], y: [0, -2, 0] };

  const eyeColor =
    state === 'offline'
      ? '#FCD34D'
      : state === 'listening'
      ? '#FDA4AF'
      : state === 'celebrating'
      ? '#A7F3D0'
      : state === 'thinking'
      ? '#DDD6FE'
      : '#FFFFFF';

  const antennaColor =
    state === 'listening'
      ? '#FB7185'
      : state === 'offline'
      ? '#F59E0B'
      : state === 'celebrating'
      ? '#10B981'
      : '#B80019';

  return (
    <div className={cn('relative inline-flex flex-col items-center select-none', className)}>
      <motion.div
        animate={{ y: floatY }}
        transition={{
          duration: state === 'celebrating' ? 1.4 : state === 'loading' ? 2.2 : 3.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative"
        style={{ width: px, height: px }}
        role="img"
        aria-label={label || `MO-Bot mascot in ${state} state`}
      >
        <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="mobotBodyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F5EEFC" />
            </linearGradient>
            <linearGradient id="mobotScreenGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B2B4C" />
              <stop offset="100%" stopColor="#261B33" />
            </linearGradient>
            <radialGradient id="mobotShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(49, 36, 62, 0.22)" />
              <stop offset="100%" stopColor="rgba(49, 36, 62, 0)" />
            </radialGradient>
            <linearGradient id="mobotAccentLav" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E9D5FF" />
              <stop offset="100%" stopColor="#C4B5FD" />
            </linearGradient>
          </defs>

          {/* Soft floating shadow */}
          <ellipse cx="110" cy="206" rx="54" ry="11" fill="url(#mobotShadow)" />

          {/* Celebration stars & sparkles */}
          {(state === 'celebrating' || state === 'encouraging') && (
            <g>
              <motion.path
                d="M32 52 L36 60 L44 62 L36 66 L32 74 L28 66 L20 62 L28 60 Z"
                fill="#F59E0B"
                animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.1, repeat: Infinity }}
                style={{ transformOrigin: '32px 62px' }}
              />
              <motion.path
                d="M188 44 L191 51 L198 53 L191 56 L188 63 L185 56 L178 53 L185 51 Z"
                fill="#B80019"
                animate={{ scale: [0.7, 1.2, 0.7], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.3, repeat: Infinity, delay: 0.3 }}
                style={{ transformOrigin: '188px 53px' }}
              />
              <motion.circle
                cx="194"
                cy="92"
                r="5"
                fill="#E9D5FF"
                animate={{ y: [0, -8, 0], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <motion.circle
                cx="28"
                cy="102"
                r="4.5"
                fill="#D1FAE5"
                animate={{ y: [0, -7, 0], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: 0.2 }}
              />
            </g>
          )}

          {/* Thinking bubbles */}
          {state === 'thinking' && (
            <g>
              <motion.circle
                cx="176"
                cy="62"
                r="5"
                fill="#E9D5FF"
                stroke="#31243E"
                strokeWidth="2"
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <motion.circle
                cx="190"
                cy="45"
                r="8"
                fill="#FFFFFF"
                stroke="#E9D5FF"
                strokeWidth="2.5"
                animate={{ scale: [0.9, 1.12, 0.9] }}
                transition={{ duration: 1.4, repeat: Infinity, delay: 0.25 }}
                style={{ transformOrigin: '190px 45px' }}
              />
            </g>
          )}

          {/* Curious question mark */}
          {state === 'curious' && (
            <motion.text
              x="176"
              y="56"
              fontSize="26"
              fontWeight="800"
              fill="#B80019"
              fontFamily="Plus Jakarta Sans, sans-serif"
              animate={{ y: [56, 48, 56], rotate: [-6, 6, -6] }}
              transition={{ duration: 1.8, repeat: Infinity }}
            >
              ?
            </motion.text>
          )}

          {/* Listening sound waves */}
          {state === 'listening' && (
            <g stroke="#FB7185" strokeWidth="3" fill="none" strokeLinecap="round">
              <motion.path
                d="M28 84 Q18 98 28 112"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.9, repeat: Infinity }}
              />
              <motion.path
                d="M192 84 Q202 98 192 112"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.9, repeat: Infinity, delay: 0.25 }}
              />
            </g>
          )}

          {/* Tiny floating left arm */}
          <motion.g
            animate={leftArmAnim}
            transition={{ duration: state === 'celebrating' ? 0.7 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '60px 144px' }}
          >
            <ellipse cx="48" cy="154" rx="14" ry="11" fill="url(#mobotBodyGrad)" stroke="#31243E" strokeWidth="3" />
            <ellipse cx="48" cy="154" rx="6" ry="5" fill="#FCE7F3" />
          </motion.g>

          {/* Tiny floating right arm */}
          <motion.g
            animate={rightArmAnim}
            transition={{ duration: state === 'celebrating' ? 0.7 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '160px 144px' }}
          >
            <ellipse cx="172" cy="154" rx="14" ry="11" fill="url(#mobotBodyGrad)" stroke="#31243E" strokeWidth="3" />
            <ellipse cx="172" cy="154" rx="6" ry="5" fill="#E9D5FF" />
          </motion.g>

          {/* Rounded white body */}
          <rect
            x="66"
            y="128"
            width="88"
            height="60"
            rx="30"
            fill="url(#mobotBodyGrad)"
            stroke="#31243E"
            strokeWidth="3.5"
          />
          {/* Lavender collar accent */}
          <rect x="78" y="128" width="64" height="10" rx="5" fill="url(#mobotAccentLav)" />

          {/* Small official KLH branding badge on chest */}
          <rect x="86" y="148" width="48" height="22" rx="8" fill="#B80019" />
          <text
            x="110"
            y="163"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="800"
            fill="#FFFFFF"
            letterSpacing="0.8"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            KLH
          </text>

          {/* Head group */}
          <motion.g
            animate={{ rotate: headRotate }}
            transition={{ duration: state === 'celebrating' ? 0.9 : 1.2, repeat: state === 'celebrating' ? Infinity : 0, ease: 'easeInOut' }}
            style={{ transformOrigin: '110px 124px' }}
          >
            {/* Friendly Antenna */}
            <line x1="110" y1="36" x2="110" y2="18" stroke="#31243E" strokeWidth="3.5" strokeLinecap="round" />
            <motion.circle
              cx="110"
              cy="15"
              r="8"
              fill={antennaColor}
              stroke="#31243E"
              strokeWidth="2.5"
              animate={{ scale: isMouthActive || state === 'listening' ? [1, 1.22, 1] : [1, 1.08, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
              style={{ transformOrigin: '110px 15px' }}
            />
            <circle cx="107.5" cy="12.5" r="2.2" fill="#FFFFFF" opacity="0.85" />

            {/* Side ear headphones / accents */}
            <rect x="33" y="69" width="16" height="32" rx="8" fill="#E9D5FF" stroke="#31243E" strokeWidth="3" />
            <rect x="171" y="69" width="16" height="32" rx="8" fill="#FCE7F3" stroke="#31243E" strokeWidth="3" />
            <circle cx="41" cy="85" r="3.5" fill="#B80019" />
            <circle cx="179" cy="85" r="3.5" fill="#B80019" />

            {/* Oversized rounded head */}
            <rect
              x="44"
              y="36"
              width="132"
              height="96"
              rx="42"
              fill="url(#mobotBodyGrad)"
              stroke="#31243E"
              strokeWidth="3.5"
            />
            {/* Glossy head highlight */}
            <path d="M74 50 Q110 42 146 50" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.9" fill="none" />

            {/* Expressive digital face visor */}
            <rect x="59" y="54" width="102" height="62" rx="26" fill="url(#mobotScreenGrad)" />

            {/* Soft pink cheeks */}
            <ellipse cx="75" cy="96" rx="9" ry="5.5" fill="#F9A8D4" opacity="0.72" />
            <ellipse cx="145" cy="96" rx="9" ry="5.5" fill="#F9A8D4" opacity="0.72" />

            {/* Digital Eyes by state */}
            {state === 'celebrating' || state === 'happy' || state === 'encouraging' ? (
              <g>
                {state === 'celebrating' ? (
                  <>
                    <path d="M78 82 Q88 71 98 82" stroke={eyeColor} strokeWidth="5" strokeLinecap="round" fill="none" />
                    <path d="M122 82 Q132 71 142 82" stroke={eyeColor} strokeWidth="5" strokeLinecap="round" fill="none" />
                  </>
                ) : (
                  <>
                    <motion.ellipse
                      cx="88"
                      cy="81"
                      rx="9.5"
                      ry="11"
                      fill={eyeColor}
                      initial={{ scaleY: 1 }}
                      animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
                      transition={{ duration: 4.2, repeat: Infinity, times: [0, 0.46, 0.5, 0.54, 1] }}
                      style={{ transformOrigin: '88px 81px' }}
                    />
                    <circle cx="91" cy="77" r="3.2" fill="#31243E" />
                    <motion.ellipse
                      cx="132"
                      cy="81"
                      rx="9.5"
                      ry="11"
                      fill={eyeColor}
                      initial={{ scaleY: 1 }}
                      animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
                      transition={{ duration: 4.2, repeat: Infinity, times: [0, 0.46, 0.5, 0.54, 1] }}
                      style={{ transformOrigin: '132px 81px' }}
                    />
                    <circle cx="135" cy="77" r="3.2" fill="#31243E" />
                  </>
                )}
              </g>
            ) : state === 'thinking' ? (
              <g>
                <ellipse cx="90" cy="78" rx="9" ry="9" fill={eyeColor} />
                <circle cx="93" cy="74" r="3" fill="#31243E" />
                <ellipse cx="134" cy="76" rx="9" ry="10.5" fill={eyeColor} />
                <circle cx="137" cy="72" r="3" fill="#31243E" />
              </g>
            ) : (
              <g>
                <motion.ellipse
                  cx="88"
                  cy="81"
                  rx="9.5"
                  ry={state === 'listening' ? 12 : 10.5}
                  fill={eyeColor}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: state === 'loading' ? [0.65, 1, 0.65] : 1 }}
                  transition={{ duration: 1.1, repeat: state === 'loading' ? Infinity : 0 }}
                />
                <circle cx="90.5" cy="77.5" r="3.2" fill="#31243E" />
                <motion.ellipse
                  cx="132"
                  cy="81"
                  rx="9.5"
                  ry={state === 'listening' ? 12 : 10.5}
                  fill={eyeColor}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: state === 'loading' ? [0.65, 1, 0.65] : 1 }}
                  transition={{ duration: 1.1, repeat: state === 'loading' ? Infinity : 0, delay: 0.15 }}
                />
                <circle cx="134.5" cy="77.5" r="3.2" fill="#31243E" />
              </g>
            )}

            {/* Audio-synchronized mouth (uses CSS scaleY to avoid SVG ry attribute glitches) */}
            {isMouthActive ? (
              <motion.ellipse
                cx="110"
                cy="98"
                rx="11"
                ry="8"
                fill="#FCE7F3"
                initial={{ scaleY: 0.55 }}
                animate={
                  audioLevel > 0.08
                    ? { scaleY: 0.35 + mouthOpen * 0.85, scaleX: 0.88 + mouthOpen * 0.2 }
                    : { scaleY: [0.35, 1.0, 0.48, 1.1, 0.4] }
                }
                transition={
                  audioLevel > 0.08
                    ? { duration: 0.08 }
                    : { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }
                }
                style={{ transformOrigin: '110px 98px' }}
              />
            ) : state === 'thinking' ? (
              <path d="M101 99 Q110 95 119 99" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
            ) : state === 'curious' ? (
              <ellipse cx="110" cy="99" rx="5.5" ry="5" fill="#FCE7F3" />
            ) : (
              <path
                d={state === 'celebrating' ? 'M96 94 Q110 110 124 94' : 'M99 95 Q110 105 121 95'}
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </motion.g>
        </svg>
      </motion.div>

      {showBadge && (
        <span
          className={cn(
            'mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-dark-plum border border-white shadow-sm',
            badge.bg
          )}
        >
          <span className={cn('h-2 w-2 rounded-full', badge.dot)} />
          {label || badge.text}
        </span>
      )}
    </div>
  );
};
