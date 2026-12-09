'use client';
import { useEffect, useRef, useState } from 'react';
import { previewFor } from '@/app/coach/preview/actions';
import { Runner } from '@/components/Runner';
import { useBackdropClose } from '@/lib/use-backdrop-close';
import type { Preview, PreviewKind } from '@/lib/preview';

export type PreviewAsk = { kind: PreviewKind; id: string; step?: number };

/**
 * A session (or drill) on a player's week as they'd get it, over the page
 * it was opened from: the same runner as /coach/preview, at a phone's
 * width, so closing it is one tap (or Escape, or the backdrop) and the
 * page is where it was. Ticks work; Finish saves nothing.
 *
 * Open while `ask` is set. See .preview-dialog in globals.css.
 */
export function PreviewDialog({ ask, who, onClose }: { ask: PreviewAsk | null; who: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose(onClose);
  const [got, setGot] = useState<{ key: string; preview?: Preview; error?: string } | null>(null);
  const key = ask ? `${ask.kind}:${ask.id}:${ask.step ?? 0}` : '';

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ask && !d.open) d.showModal();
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

  return (
    <dialog ref={ref} className="preview-dialog" aria-label={`Preview: what ${who} sees`}
            onCancel={(e) => { e.preventDefault(); onClose(); }}
            {...backdrop}>
      {ask && (
        <div className="preview-panel">
          <div className="preview-bar">
            <p className="min-w-0 text-body-sm font-semibold text-on-surface-variant">
              Preview: what {who} sees. Nothing here is saved.
            </p>
            <button type="button" aria-label="Close preview" onClick={onClose}
                    className="pressable -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div className="preview-body">
            {now?.preview ? (
              <Runner key={key} title={now.preview.title} note={now.preview.note} drills={now.preview.drills} onBack={onClose} preview />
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
