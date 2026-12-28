'use client';
import { useEffect, useRef } from 'react';
import { useBackdropClose } from '@/lib/use-backdrop-close';

/**
 * A second tap for an action that changes something you'd notice and can't
 * take straight back — deleting a plan, leaving a trainer. A sentence saying what will happen,
 * Cancel, and the action named as itself rather than "OK".
 *
 * Open while `open` is true. Escape, the backdrop and Cancel all call
 * onCancel; nothing closes it silently. See .confirm-sheet in globals.css.
 */
export function ConfirmSheet({
  open, title, body, confirmLabel, cancelLabel = 'Cancel', busy, onConfirm, onCancel,
}: {
  open: boolean; title: string; body?: React.ReactNode; confirmLabel: string;
  /** What not doing it is called, when Cancel could be read as either. */
  cancelLabel?: string;
  busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose(onCancel);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="confirm-sheet" aria-labelledby="confirm-sheet-title"
            onCancel={(e) => { e.preventDefault(); onCancel(); }}
            {...backdrop}>
      {open && (
        <div className="sheet-in card !rounded-[28px] p-6 shadow-level3">
          <h2 id="confirm-sheet-title" className="h-card text-display-sm">{title}</h2>
          {body && <div className="mt-2 text-body leading-snug text-on-surface-variant">{body}</div>}
          <div className="mt-5 flex gap-2.5">
            <button type="button" onClick={onCancel} className="btn-ghost min-h-13 flex-1">{cancelLabel}</button>
            <button type="button" onClick={onConfirm} disabled={busy}
                    className="btn-primary pressable flex-1">
              {busy ? 'One moment…' : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
