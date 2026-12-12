'use client';
import { useEffect, useRef, useState } from 'react';
import { previewFor } from '@/app/(app)/coach/preview/actions';
import { Runner } from '@/components/Runner';
import { useBackdropClose } from '@/lib/use-backdrop-close';
import type { Preview, PreviewKind } from '@/lib/preview';

export type PreviewAsk = { kind: PreviewKind; id: string; step?: number };

/** How far the sheet has to be pulled down before letting go closes it. */
const PULL_TO_CLOSE = 110;
/** As long as .preview-leaving's slide in globals.css. */
const LEAVE_MS = 220;

/**
 * A session (or drill) on a player's week as they'd get it, in a sheet that
 * rises from the bottom over the page it was opened from: the same runner
 * as /coach/preview, at a phone's width on any screen. Pull it down by its
 * handle, tap ×, the backdrop or Escape, or press Done at the end, and it
 * slides away with the page where it was. Ticks work; Finish saves nothing.
 *
 * Open while `ask` is set. See .preview-dialog in globals.css.
 */
export function PreviewDialog({ ask, who, onClose }: { ask: PreviewAsk | null; who: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [got, setGot] = useState<{ key: string; preview?: Preview; error?: string } | null>(null);
  const key = ask ? `${ask.kind}:${ask.id}:${ask.step ?? 0}` : '';
  // Sliding away: the sheet goes down first, then the dialog closes.
  const [leaving, setLeaving] = useState(false);
  // Pulled down by its handle, in pixels; null when it isn't being pulled.
  const [pull, setPull] = useState<number | null>(null);
  const from = useRef(0);

  const dismiss = () => {
    if (leaving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
    setLeaving(true);
    window.setTimeout(onClose, LEAVE_MS);
  };
  const backdrop = useBackdropClose(dismiss);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ask && !d.open) { setLeaving(false); setPull(null); d.showModal(); }
    if (!ask && d.open) d.close();
  }, [ask]);

  useEffect(() => {
    if (!ask) return;
    let live = true;
    previewFor(ask.kind, ask.id, ask.step ?? 0)
      .then((r) => { if (live) setGot(r.ok ? { key, preview: r.preview } : { key, error: r.error }); })
      .catch(() => { if (live) setGot({ key, error: 'Couldn’t open the preview. Check your connection and try again.' }); });
    return () => { live = false; };
    // The ask, by what it is: a new object for the same thing doesn't load it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Only what was loaded for this ask: the last one's never shows while the next loads.
  const now = got?.key === key ? got : null;

  // Pulling the top of the sheet down: it follows the finger, and past
  // PULL_TO_CLOSE it goes; short of that it springs back. Only the top: the
  // session under it scrolls as usual. Not from the × (that's a tap).
  const grab = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || leaving || (e.target as Element).closest('button')) return;
      from.current = e.clientY;
      setPull(0);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (pull === null) return;
      setPull(Math.max(0, e.clientY - from.current));
    },
    onPointerUp: () => {
      if (pull === null) return;
      if (pull > PULL_TO_CLOSE) dismiss();
      setPull(null);
    },
    onPointerCancel: () => setPull(null),
  };

  return (
    <dialog ref={ref} className="preview-dialog" aria-label={`Preview: what ${who} sees`}
            onCancel={(e) => { e.preventDefault(); dismiss(); }}
            {...backdrop}>
      {ask && (
        <div className={`preview-panel ${leaving ? 'preview-leaving' : ''} ${pull !== null ? 'preview-pulling' : ''}`}
             style={pull ? { transform: `translateY(${pull}px)` } : undefined}>
          <div className="preview-top" {...grab}>
            <span className="preview-handle" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 rounded-full bg-surface-container-high px-3.5 py-1.5 text-body-sm font-semibold text-on-surface-variant">
                Preview: what {who} sees. Nothing is saved.
              </p>
              <button type="button" aria-label="Close preview" onClick={dismiss}
                      className="pressable -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </div>
          <div className="preview-body">
            {now?.preview ? (
              <Runner key={key} title={now.preview.title} note={now.preview.note} drills={now.preview.drills} onBack={dismiss} preview />
            ) : now?.error ? (
              <p role="alert" className="py-8 text-body font-semibold text-on-surface">{now.error}</p>
            ) : (
              <p role="status" className="py-8 text-body text-on-surface-variant">Opening…</p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
