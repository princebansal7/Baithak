import React from 'react';
import { Minus, Plus, Users, VenetianMask } from 'lucide-react';
import { Role } from './engine/types';

/** The mark: a domino mask, rani with a marigold edge. */
export const MaskLogo: React.FC<{ size?: number; className?: string }> = ({ size = 64, className }) => (
  <svg width={size} height={size * 0.62} viewBox="0 0 100 62" className={className} aria-hidden>
    <path
      d="M50 14C40 4 22 2 8 8 2 11 0 17 2 25c4 17 14 31 28 33 9 1 14-5 20-14 6 9 11 15 20 14 14-2 24-16 28-33 2-8 0-14-6-17C78 2 60 4 50 14Z"
      fill="#c2185b" stroke="#f2a516" strokeWidth="3" strokeLinejoin="round"
    />
    <path d="M14 26c6-6 17-6 24 1-6 7-18 7-24-1Z" fill="#100e2c" />
    <path d="M86 26c-6-6-17-6-24 1 6 7 18 7 24-1Z" fill="#100e2c" />
    <path d="M10 15c8-5 20-6 30-1" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);

/**
 * The stage: a dark, low-glare panel for everything secret (reveals, ballots, handoffs).
 * It carries the `dark` class so buttons and fields inside switch to their night colours
 * even when the rest of the app is in light mode.
 */
export const Stage: React.FC<{ children: React.ReactNode; className?: string; tone?: 'neutral' | 'danger' | 'black' }> = ({ children, className = '', tone = 'neutral' }) => (
  <div
    className={`dark relative overflow-hidden rounded-[1.75rem] text-stone-100 ${className}`}
    style={{
      background:
        tone === 'black'
          ? '#05040f'
          : tone === 'danger'
          ? 'radial-gradient(120% 80% at 50% 0%, rgba(194,24,91,0.38), transparent 60%), #100e2c'
          : 'radial-gradient(120% 80% at 50% 0%, rgba(58,71,158,0.45), transparent 60%), #100e2c',
      boxShadow: '0 4px 0 rgba(5,4,20,0.45)',
    }}
  >
    {children}
  </div>
);

export const RoleBadge: React.FC<{ role: Role; size?: 'sm' | 'md' }> = ({ role, size = 'sm' }) => {
  const imp = role === 'imposter';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide flex-shrink-0
        ${size === 'sm' ? 'text-[0.7rem] px-2 py-0.5' : 'text-sm px-3 py-1'}
        ${imp ? 'bg-crimson-600 text-white' : 'bg-mor-600 text-white'}`}
    >
      {imp ? <VenetianMask size={size === 'sm' ? 12 : 15} /> : <Users size={size === 'sm' ? 12 : 15} />}
      {imp ? 'Imposter' : 'Crew'}
    </span>
  );
};

export const Toggle: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}> = ({ label, hint, checked, onChange, disabled }) => (
  <label className={`flex items-center justify-between gap-4 py-3 cursor-pointer ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
    <span className="min-w-0">
      <span className="block font-semibold text-stone-800 dark:text-stone-100 leading-snug">{label}</span>
      {hint && <span className="block text-sm text-stone-500 dark:text-stone-400 leading-snug">{hint}</span>}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-12 h-7 rounded-full flex-shrink-0 transition-colors ${checked ? 'bg-crimson-600' : 'bg-stone-300 dark:bg-stone-600'}`}
    >
      <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      <span className="sr-only">{label}</span>
    </button>
  </label>
);

export const Stepper: React.FC<{
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (n: number) => string;
  onChange: (n: number) => void;
}> = ({ label, hint, value, min, max, step = 1, format, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <span className="min-w-0">
      <span className="block font-semibold text-stone-800 dark:text-stone-100 leading-snug">{label}</span>
      {hint && <span className="block text-sm text-stone-500 dark:text-stone-400 leading-snug">{hint}</span>}
    </span>
    <div className="flex items-center gap-1 flex-shrink-0">
      <button className="icon-btn !w-11 !h-11 bg-[var(--raised)]" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label={`Fewer: ${label}`}>
        <Minus size={16} />
      </button>
      <span className="min-w-[3.5rem] text-center font-display text-xl pt-1 tabular-nums text-stone-900 dark:text-stone-50" aria-live="polite">
        {format ? format(value) : value}
      </span>
      <button className="icon-btn !w-11 !h-11 bg-[var(--raised)]" onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max} aria-label={`More: ${label}`}>
        <Plus size={16} />
      </button>
    </div>
  </div>
);

export function Seg<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg w-full" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className="seg-item !px-2">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Player colour by seat, so names stay recognisable across screens. */
const SEAT_COLORS = ['#c2185b', '#3a479e', '#0e7c7b', '#b45309', '#7b2d8e', '#c0392b', '#2563eb', '#65a30d', '#db2777', '#0891b2'];
export const seatColor = (index: number) => SEAT_COLORS[((index % SEAT_COLORS.length) + SEAT_COLORS.length) % SEAT_COLORS.length];

export const Avatar: React.FC<{ name: string; index: number; size?: number; muted?: boolean }> = ({ name, index, size = 36, muted }) => (
  <span
    className={`inline-flex items-center justify-center rounded-full font-bold text-white flex-shrink-0 select-none ${muted ? 'grayscale opacity-50' : ''}`}
    style={{ width: size, height: size, background: seatColor(index), fontSize: size * 0.42 }}
    aria-hidden
  >
    {Array.from(name.trim())[0]?.toUpperCase() ?? '?'}
  </span>
);

export const fmtTime = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const confirmAction = (message: string) => window.confirm(message);

export const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
};
