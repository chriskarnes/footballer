'use client';
import { offline } from '@/lib/plain-error';
import { useUnsaved } from '@/lib/unsaved';
import { useState, useTransition } from 'react';
import { placeSessions } from '@/app/(app)/coach/content-actions';
import { SearchBox } from '@/components/SearchBox';
import { TickMark } from '@/components/TickMark';
import { SaveBar } from './SaveBar';

type Row = { id: string; name: string; drills: number; minutes: number; here: boolean };

/**
 * The trainer's sessions, to tick for this program week. Nothing is added
 * until the button at the bottom is pressed: tapping one used to add it and
 * leave for the program page, mid-way through picking. The button floats
 * at the bottom while the list runs on, so a long library needs no scroll.
 */
export function PickSession({ programId, week, sessions }: { programId: string; week: number; sessions: Row[] }) {
  const [busy, start] = useTransition();
  // In the order ticked: that's the order they go into the week.
  const [picked, setPicked] = useState<string[]>([]);
  useUnsaved(!!picked.length);
  const [err, setErr] = useState('');
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const [q, setQ] = useState('');
  const word = q.trim().toLowerCase();
  // One the search hides stays ticked, and counted in the bar.
  const shown = sessions.filter((s) => !word || s.name.toLowerCase().includes(word));
  const n = picked.length;
  const minutes = sessions.filter((s) => picked.includes(s.id)).reduce((t, s) => t + s.minutes, 0);
  return (
    <>
      {sessions.length > 8 && <SearchBox value={q} onChange={setQ} label="Find a session" placeholder="Find a session" className="mb-4" />}
      {sessions.length > 8 && <p role="status" className={shown.length ? 'sr-only' : 'text-body text-on-surface-variant'}>
        {shown.length ? `${shown.length} ${shown.length === 1 ? 'session' : 'sessions'}` : <>No sessions match. <button type="button" onClick={() => setQ('')} className="font-semibold text-on-surface underline underline-offset-4">Clear</button></>}
      </p>}
      <ul className="space-y-2.5">
        {shown.map((s) => {
          const on = picked.includes(s.id);
          return (
            <li key={s.id}>
              <button type="button" role="checkbox" aria-checked={on} disabled={busy} onClick={() => { setErr(''); flip(s.id); }}
                      className={`card pressable flex w-full items-center gap-3 p-3 text-left ${on ? 'ring-2 ring-inset ring-primary' : ''}`}>
                <span className="shrink-0 scale-75"><TickMark on={on} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-lg font-semibold text-on-surface">{s.name}</span>
                  <span className="block truncate text-body-sm text-on-surface-variant">
                    {s.drills} {s.drills === 1 ? 'drill' : 'drills'} · {s.minutes} min{s.here && ' · already in this week'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* In view while the list runs on (SaveBar): it used to be under the last session. */}
      <SaveBar className="mt-6" error={err}
               summary={n ? `${n} ${n === 1 ? 'session' : 'sessions'} · ${minutes} min` : 'Tick the sessions to add'}
               note={n > 1 ? 'In the order ticked' : undefined}>
        <button type="button" disabled={busy || !n} className="btn-primary btn-sm pressable shrink-0 px-7"
                onClick={() => start(async () => {
                  setErr('');
                  // On success the action goes back to the program, at this week.
                  const r = await placeSessions(picked, programId, week).catch(offline);
                  if (r && !r.ok) setErr(r.error);
                })}>
          {busy ? 'Adding…' : `Add to week ${week}`}
        </button>
      </SaveBar>
    </>
  );
}
