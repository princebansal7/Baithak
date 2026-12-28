import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Minus, Plus, Users, VenetianMask } from 'lucide-react';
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
  /** shown in a tile on the left, laid out to line up with the shared "How many players?" row */
  icon?: React.ReactNode;
}> = ({ label, hint, value, min, max, step = 1, format, onChange, icon }) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    {icon && (
      <span className="w-10 h-10 rounded-xl bg-crimson-600 text-white flex items-center justify-center flex-shrink-0" aria-hidden>
        {icon}
      </span>
    )}
    <span className="flex-1 min-w-0">
      <span className="block font-semibold text-stone-800 dark:text-stone-100 leading-snug">{label}</span>
      {hint && <span className="block text-sm text-stone-500 dark:text-stone-400 leading-snug">{hint}</span>}
    </span>
    <div className="flex items-center gap-1 flex-shrink-0">
      <button className="icon-btn !w-11 !h-11 bg-[var(--raised)]" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label={`Fewer: ${label}`}>
        <Minus size={16} />
      </button>
      <span className={`text-center font-display pt-1 tabular-nums text-stone-900 dark:text-stone-50 ${icon ? 'w-10 text-2xl' : 'min-w-[3.5rem] text-xl'}`} aria-live="polite">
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

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** red confirm button, for actions that end or wipe something */
  danger?: boolean;
  /** a notice with a single button */
  alertOnly?: boolean;
  /** a second, quieter way to go ahead; picking it resolves to 'alt' */
  altLabel?: string;
}
export type Ask = (o: ConfirmOptions) => Promise<boolean | 'alt'>;

/**
 * The game's own confirm dialog, instead of the browser's prompt.
 * `const { ask, dialog } = useConfirm()`, render `dialog`, then `if (await ask({...})) …`.
 */
export function useConfirm(): { ask: Ask; dialog: React.ReactNode } {
  const [req, setReq] = useState<(ConfirmOptions & { resolve: (ok: boolean | 'alt') => void }) | null>(null);
  const ask = useCallback<Ask>((o) => new Promise((resolve) => setReq({ ...o, resolve })), []);
  const close = useCallback((ok: boolean | 'alt') => {
    setReq((r) => {
      r?.resolve(ok);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [req, close]);

  const dialog = (
    <AnimatePresence>
      {req && (
        <motion.div
          key="confirm"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <button className="absolute inset-0 bg-stone-950/60 backdrop-blur-[2px] cursor-default" aria-hidden tabIndex={-1} onClick={() => close(false)} />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="imp-confirm-title"
            aria-describedby={req.message ? 'imp-confirm-msg' : undefined}
            className="relative w-full max-w-sm glass-card p-5 sm:p-6 !shadow-[0_18px_50px_rgba(5,4,20,0.45)]"
            initial={{ y: 24, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 24, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <div className="flex items-start gap-3.5">
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${req.danger ? 'bg-red-600 text-white' : 'bg-crimson-600 text-white'}`}>
                {req.danger ? <AlertTriangle size={21} /> : <VenetianMask size={21} />}
              </span>
              <div className="min-w-0 pt-0.5">
                <h2 id="imp-confirm-title" className="font-display text-2xl leading-tight text-stone-900 dark:text-stone-50">{req.title}</h2>
                {req.message && <p id="imp-confirm-msg" className="mt-1.5 text-stone-600 dark:text-stone-300 leading-snug">{req.message}</p>}
              </div>
            </div>
            <div className={`mt-5 flex gap-2.5 ${req.altLabel ? 'flex-col' : ''}`}>
              {!req.alertOnly && (
                <button className={`btn-secondary flex-1 !min-h-[52px] ${req.altLabel ? 'order-3' : ''}`} onClick={() => close(false)} autoFocus>
                  {req.cancelLabel ?? 'Cancel'}
                </button>
              )}
              <button
                className={`flex-1 !min-h-[52px] ${req.altLabel ? 'order-1' : ''} ${req.danger ? 'btn !bg-red-600 hover:!bg-red-700 text-white' : 'btn-primary'}`}
                style={req.danger ? { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 3px 0 #991b1b' } : undefined}
                onClick={() => close(true)}
                autoFocus={req.alertOnly}
              >
                {req.confirmLabel}
              </button>
              {req.altLabel && (
                <button className="btn-ghost order-2 !min-h-[44px] text-red-600 dark:text-red-400" onClick={() => close('alt')}>
                  {req.altLabel}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return { ask, dialog };
}

export const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
};
