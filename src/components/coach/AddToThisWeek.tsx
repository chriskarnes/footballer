'use client';
import { offline } from '@/lib/plain-error';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addToGroupWeek, addToWeek, type AddPick } from '@/app/coach/plan-actions';
import { useToast } from './Toast';
import type { DrillRow, LibrarySession } from '@/lib/academy-week';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * "+ Add to this week": a session from the Library, or a single drill, on
 * top of one player's week or everyone's in a group, however each week is
 * set. It counts as set (the trainer asked for it), and once in it's moved,
 * swapped or taken out from the player's week like a built session.
 *
 * One day for everyone, today or later; it starts on `day`, worked out by
 * the page from the week (firstFreeDay, groupAddDay). A note goes with it,
 * said where they start it.
 */
export function AddToThisWeek({ to, library, drills, today, day, games = [], taken = [] }: {
  /** One player, or everyone in a group who can train. */
  to: { userId: string; first: string } | { groupId: string; name: string };
  library: LibrarySession[];
  drills: DrillRow[];
  /** Today, 0 = Monday: the days before it can't be picked. */
  today: number;
  day: number;
  /** For one player: their games, and the days that already have a session. */
  games?: number[]; taken?: number[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [what, setWhat] = useState<'session' | 'drill'>(library.length ? 'session' : 'drill');
  const [pick, setPick] = useState('');
  const [on, setOn] = useState(day);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const close = () => { setOpen(false); setPick(''); setNote(''); setErr(''); };
  const whose = 'groupId' in to ? `${to.name}’s` : `${to.first}’s`;

  if (!library.length && !drills.length) return (
    <p className="text-body text-on-surface-variant">
      Make sessions or drills under <Link href="/coach/sessions" className="font-semibold text-on-surface underline underline-offset-4">Library</Link> to add them to {whose} week.
    </p>
  );
  if (!open) return (
    <button type="button" onClick={() => { setOn(day); setOpen(true); }} className="flex items-center gap-1.5 text-body font-bold text-on-surface">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
      Add to this week
    </button>
  );

  const minutes = new Map(drills.map((d) => [d.id, d.minutes]));
  const options = what === 'session'
    ? library.map((l) => ({ id: l.id, name: l.name, label: `${l.name} · ${l.drill_ids.reduce((a, id) => a + (minutes.get(id) ?? 0), 0)} min` }))
    : drills.map((d) => ({ id: d.id, name: d.name, label: `${d.name}${d.amount ? ` · ${d.amount}` : ''}` }));
  const chosen = options.find((o) => o.id === pick);

  const add = () => chosen && start(async () => {
    setErr('');
    const p: AddPick = what === 'session' ? { library: chosen.id } : { drill: chosen.id };
    if ('groupId' in to) {
      const r = await addToGroupWeek(to.groupId, p, on, note).catch(offline);
      if (!r.ok) { setErr(r.error); return; }
      toast(`Added to ${r.added} ${r.added === 1 ? 'player’s week' : 'players’ weeks'}.${r.held ? ` ${r.held} can’t train right now, so they don’t get it.` : ''}`);
    } else {
      const r = await addToWeek(to.userId, p, on, note).catch(offline);
      if (!r.ok) { setErr(r.error ?? 'That didn’t work.'); return; }
      toast(`${chosen.name} added to ${LONG[on]}.`);
    }
    close();
    router.refresh();
  });

  return (
    <div className="space-y-4 py-1">
      <div>
        <p className="text-body font-bold text-on-surface">On top of {'groupId' in to ? `everyone’s week in ${to.name}` : `${to.first}’s week`}</p>
        <p className="text-body-sm text-on-surface-variant">
          {'groupId' in to ? 'Everyone in it who can train gets it, on the same day.' : 'It counts toward their week, whatever their plan.'}
        </p>
      </div>
      {library.length > 0 && drills.length > 0 && (
        <div className="segmented" role="group" aria-label="What to add">
          {(['session', 'drill'] as const).map((w) => (
            <button key={w} type="button" aria-pressed={what === w} onClick={() => { setWhat(w); setPick(''); }}
                    className={`segment pressable ${what === w ? 'segment-on' : ''}`}>{w === 'session' ? 'A session' : 'A drill'}</button>
          ))}
        </div>
      )}
      <label className="text-field">
        <span>{what === 'session' ? 'Session' : 'Drill'}</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">{what === 'session' ? 'Choose a session' : 'Choose a drill'}</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="text-field">
        <span>Day</span>
        <select value={on} onChange={(e) => setOn(Number(e.target.value))}>
          {DAYS.map((d, i) => {
            const tags = [i === today && 'today', games.includes(i) && 'game', taken.includes(i) && 'has a session'].filter(Boolean);
            return <option key={d} value={i} disabled={i < today}>{d}{tags.length ? ` (${tags.join(', ')})` : ''}</option>;
          })}
        </select>
      </label>
      <label className="text-field">
        <span>Note to {'groupId' in to ? 'them' : to.first} (optional)</span>
        <textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Left foot only this time." />
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn-ghost btn-sm pressable" onClick={close}>Cancel</button>
        <button type="button" disabled={busy || !chosen} className="btn-primary btn-sm pressable" onClick={add}>
          {busy ? 'Adding…' : 'Add to week'}
        </button>
      </div>
      {err && <p role="alert" className="text-body font-semibold text-on-surface">{err}</p>}
    </div>
  );
}
