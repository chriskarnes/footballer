'use client';
import { useEffect, useRef } from 'react';
import { useBackdropClose } from '@/lib/use-backdrop-close';

const WATCH = 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 2.5M10 2h4M19 5l1.5 1.5';
const Icon = ({ d, className }: { d: string; className: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
export const SpeedIcon = ({ className }: { className: string }) => <Icon d={WATCH} className={className} />;

/**
 * What Speed is, before it starts: a year long, so every Start button opens
 * this first. With no trainer to speak of (signed out, or training without
 * one), the line about their sessions is left out.
 */
export function SpeedSheet({ open, onClose, onStart, trainer }: {
  open: boolean; onClose: () => void; onStart: () => void;
  /** Null for no trainer; a trainer without a name is "your trainer". */
  trainer: { name: string | null } | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose(onClose);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="confirm-sheet" aria-labelledby="speed-invite-title"
            onCancel={(e) => { e.preventDefault(); onClose(); }}
            {...backdrop}>
      {open && (
        <div className="sheet-in card p-5 shadow-level3">
          <span className="flex h-12 w-12 items-center justify-center rounded-large bg-surface-container-high text-on-surface">
            <SpeedIcon className="h-7 w-7" />
          </span>
          <h2 id="speed-invite-title" className="mt-4 text-display font-extrabold leading-tight tracking-tight text-on-surface">
            Speed is its own program
          </h2>
          {trainer && (
            <p className="mt-1.5 text-title-sm leading-snug text-on-surface-variant">
              It&rsquo;s extra, on top of {trainer.name ? `${trainer.name}’s` : 'your trainer’s'} sessions, not instead of them.
            </p>
          )}
          <ul className="mt-4 space-y-2.5 text-title-sm leading-snug text-on-surface">
            <li className="flex gap-3"><Icon d="M4 5h16v16H4zM16 3v4M8 3v4M4 11h16" className="mt-px h-5 w-5 shrink-0" />A year long, up to five sessions a week</li>
            <li className="flex gap-3"><Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2" className="mt-px h-5 w-5 shrink-0" />Most are 20 to 45 minutes</li>
            <li className="flex gap-3"><Icon d="M5 21V4M5 4h11l-2 4 2 4H5" className="mt-px h-5 w-5 shrink-0" />A test day every four weeks, to see your times drop</li>
          </ul>
          <button type="button" onClick={onStart} className="btn-primary btn-big pressable mt-5 w-full">
            Start Speed
          </button>
          <button type="button" onClick={onClose}
                  className="pressable mt-1.5 min-h-12 w-full rounded-full text-title-sm font-bold text-on-surface-variant">
            Not now
          </button>
        </div>
      )}
    </dialog>
  );
}
