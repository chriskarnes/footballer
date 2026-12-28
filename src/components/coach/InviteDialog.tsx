'use client';
import { useEffect, useRef, useState } from 'react';
import { useBackdropClose } from '@/lib/use-backdrop-close';
import { AddLink, PlusIcon } from './AddLink';
import { InviteLink } from './InviteLink';

/**
 * + Invite player, opening the player invite link where the trainer is: a
 * dialog on a laptop, the whole screen on a phone, with Share, Copy and the
 * code to scan. Someone else looks at it (a parent's camera), so the page
 * behind is washed out and blurred: no other player's name shows
 * (.private-dialog). Always the filled button: inviting is how an
 * academy grows. Replacing the link stays in Settings. Without a link to
 * show (none made yet), it goes to Settings, as it used to.
 */
export function InviteButton({ path, className = '' }: { path: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => setOpen(false);
  const backdrop = useBackdropClose(close);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  if (!path) return <AddLink href="/coach/team#invite" className={className}>Invite player</AddLink>;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
              className={`btn-primary btn-sm pressable gap-1.5 whitespace-nowrap pl-3.5 ${className}`}>
        <PlusIcon />Invite player
      </button>
      <dialog ref={ref} className="note-dialog private-dialog" aria-labelledby="invite-title"
              onCancel={(e) => { e.preventDefault(); close(); }}
              {...backdrop}>
        {open && (
          <div className="note-panel">
            <div className="flex items-center justify-between gap-4">
              <h2 id="invite-title" className="h-card text-display-sm">Invite a player</h2>
              <button type="button" aria-label="Close" onClick={close}
                      className="pressable -mr-2 flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <p className="mt-1 text-body text-on-surface-variant">Text this link to a player or a parent. They sign in with their email and appear here.</p>
            <InviteLink path={path} role="player" canRotate={false} showCode />
          </div>
        )}
      </dialog>
    </>
  );
}
