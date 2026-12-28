'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { sendNudges } from '@/app/(app)/coach/actions';
import { offline } from '@/lib/plain-error';
import { useBackdropClose } from '@/lib/use-backdrop-close';
import { useToast } from './Toast';

/**
 * One button for everyone who's behind this week: each gets their
 * own note, written from their own week, shown here first so nothing goes
 * out unread. Untick anyone it shouldn't go to. It sits beside the words
 * that say who's behind (a row of the Players page's Needs you card, the
 * week's line under the title), so `className` styles it to fit there.
 */
export function NudgeAll({ people, className = 'btn-ghost btn-sm pressable', label }: {
  people: { id: string; name: string; body: string;
    /** "Nudged Tue · seen", if they were lately. */
    nudged?: string | null;
    /** Nudged today or yesterday: starts unticked, so nobody gets two in a row by accident. */
    fresh?: boolean }[]; className?: string;
  /** "Nudge all" by default, with the count. */
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const rested = () => new Set(people.filter((p) => p.fresh).map((p) => p.id));
  const [skip, setSkip] = useState<Set<string>>(rested);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const ref = useRef<HTMLDialogElement>(null);
  const toast = useToast();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const going = people.filter((p) => !skip.has(p.id));
  const close = () => { setOpen(false); setErr(''); };
  const backdrop = useBackdropClose(close);
  const send = () => start(async () => {
    setErr('');
    const r = await sendNudges(going.map((p) => ({ to: p.id, body: p.body }))).catch(offline);
    if (!r.ok) {
      // The ones that went come off the list, so trying again can't send twice.
      const gone = 'sent' in r ? r.sent : [];
      if (gone.length) setSkip((s) => new Set([...s, ...gone]));
      setErr(r.error);
      return;
    }
    close();
    toast(`Nudged ${r.sent} ${r.sent === 1 ? 'player' : 'players'}.`);
  });

  if (people.length < 2) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => { setSkip(rested()); setOpen(true); }}>{label ?? `Nudge all ${people.length}`}</button>
      <dialog ref={ref} className="note-dialog" aria-labelledby="nudge-all-title"
              onCancel={(e) => { e.preventDefault(); close(); }}
              {...backdrop}>
        {open && (
          // The list scrolls, not the panel: Send stays in view however many there are.
          <div className="note-panel flex flex-col overflow-hidden">
            <h2 id="nudge-all-title" className="h-card text-display-sm">Nudge {going.length} {going.length === 1 ? 'player' : 'players'}</h2>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <p className="text-body text-on-surface-variant">{people.some((p) => p.fresh) ? 'Anyone nudged since yesterday starts unticked.' : 'Each gets their own note. Untick anyone to leave out.'}</p>
              <button type="button" onClick={() => setSkip(going.length ? new Set(people.map((p) => p.id)) : new Set())}
                      className="min-h-11 text-body-sm font-semibold text-on-surface underline underline-offset-4">
                {going.length ? 'Untick all' : 'Tick all'}
              </button>
            </div>
            <ul tabIndex={0} aria-label="Players to nudge" className="mt-2 min-h-0 flex-1 divide-y divide-hairline overflow-y-auto border-y border-outline-variant">
              {people.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-start gap-3 py-3">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" checked={!skip.has(p.id)}
                           onChange={() => setSkip((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                    <span className={`min-w-0 ${skip.has(p.id) ? 'opacity-50' : ''}`}>
                      <span className="block text-body font-bold text-on-surface">{p.name}{p.nudged && <span className="font-medium text-on-surface-variant"> · {p.nudged}</span>}</span>
                      <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">{p.body}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {err && <p role="alert" className="mt-3 shrink-0 text-body-sm font-semibold text-on-surface">{err}</p>}
            <div className="mt-5 flex shrink-0 gap-2.5">
              <button type="button" className="btn-ghost min-h-13 flex-1" onClick={close}>Cancel</button>
              <button type="button" disabled={busy || !going.length} className="btn-primary pressable flex-1" onClick={send}>
                {busy ? 'Sending…' : `Send ${going.length}`}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
