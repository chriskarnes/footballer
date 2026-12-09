'use client';
import { offline } from '@/lib/plain-error';
import Link from 'next/link';
import { shortDate } from '@/lib/dates';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addAddon, assignProgram, setMembership, unassignProgram } from '@/app/coach/content-actions';
import { suggestAddon } from '@/app/coach/suggest';
import { Chip } from '@/components/Chip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { useToast } from './Toast';
import type { DrillRow, TeamDays } from '@/lib/academy-week';
import { SoccerDays } from '@/components/SoccerDays';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Runs an action, shows its error, refreshes the page when it worked. */
function useRun() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [err, setErr] = useState('');
  const toast = useToast();
  // `close` runs either way: a confirm sheet left open on failure would hide
  // the error, which is drawn on the page behind it.
  const run = (f: () => Promise<{ ok: boolean; error?: string }>, after?: () => void, said = 'Saved.', close?: () => void) => start(async () => {
    setErr('');
    const r = await f().catch(offline);
    close?.();
    if (!r.ok) setErr(r.error ?? 'That didn’t work.'); else { after?.(); toast(said); router.refresh(); }
  });
  return { busy, start, err, setErr, run };
}

const Err = ({ err }: { err: string }) => err ? <p role="alert" className="mt-2 text-body font-semibold text-on-surface">{err}</p> : null;

/** Where a program comes from: their groups (tap to change), and programs of their own. */
export function ProgramSetup({ userId, first, groups, finished = 0, programs, own }: {
  userId: string; first: string;
  groups: { id: string; name: string; member: boolean }[];
  /** How many groups have finished: with none running, they're where to look. */
  finished?: number;
  programs: { id: string; name: string; weeks: number }[];
  own: { program_id: string; starts_on: string; label: string }[];
}) {
  const { busy, err, run } = useRun();
  const [program, setProgram] = useState('');
  // Stopping takes their sessions away from this week on: asked first.
  const [stopping, setStopping] = useState<{ program_id: string; label: string } | null>(null);
  const left = programs.filter((p) => !own.some((o) => o.program_id === p.id));

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 text-body font-bold text-on-surface">Groups <span className="font-medium text-on-surface-variant">· tap to add or take out</span></div>
        {groups.length ? (
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <Chip key={g.id} on={g.member} disabled={busy} onClick={() => run(() => setMembership(g.id, userId, !g.member), undefined,
                g.member ? `${first} is out of ${g.name}.` : `${first} is in ${g.name}.`)}>{g.name}</Chip>
            ))}
          </div>
        ) : finished ? (
          <p className="text-body text-on-surface-variant">
            Every group has finished. <Link href="/coach/groups#finished" className="font-semibold text-on-surface underline underline-offset-4">See finished groups</Link> or <Link href="/coach/groups/new" className="font-semibold text-on-surface underline underline-offset-4">make a new one</Link>.
          </p>
        ) : <p className="text-body text-on-surface-variant">No groups yet. <Link href="/coach/groups/new" className="font-semibold text-on-surface underline underline-offset-4">Make one</Link>.</p>}
      </section>

      <section>
        <div className="mb-2 text-body font-bold text-on-surface">Own program</div>
        {!!own.length && (
          <ul className="mb-3 divide-y divide-outline-variant rounded-large border border-outline-variant">
            {own.map((o) => (
              <li key={o.program_id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-body-lg font-semibold text-on-surface">{o.label}</span>
                  <span className="block text-body-sm text-on-surface-variant">Started {shortDate(o.starts_on)}</span>
                </span>
                <button type="button" disabled={busy} className="btn-ghost btn-sm pressable" onClick={() => setStopping(o)}>Stop</button>
              </li>
            ))}
          </ul>
        )}
        {left.length ? (
          <div className="flex gap-2">
            <label className="text-field flex-1">
              <select value={program} onChange={(e) => setProgram(e.target.value)} aria-label="Program">
                <option value="">Give {first} a program…</option>
                {left.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.weeks} {p.weeks === 1 ? 'week' : 'weeks'})</option>)}
              </select>
            </label>
            <button type="button" disabled={busy || !program} className="btn-primary btn-sm pressable self-center"
                    onClick={() => run(() => assignProgram(userId, program), () => setProgram(''))}>Start</button>
          </div>
        ) : !programs.length && <p className="text-body text-on-surface-variant">Just for {first}, apart from any group. <Link href="/coach/programs/new" className="font-semibold text-on-surface underline underline-offset-4">Make a program</Link> first.</p>}
      </section>
      <Err err={err} />
      <ConfirmSheet open={!!stopping} busy={busy} title={`Stop ${stopping?.label ?? ''}?`} confirmLabel="Stop program"
        body={`${first} stops getting its sessions from this week on. What they’ve done stays in their history.`}
        onCancel={() => setStopping(null)}
        onConfirm={() => stopping && run(() => unassignProgram(userId, stopping.program_id), undefined, 'Program stopped.', () => setStopping(null))} />
    </div>
  );
}

/**
 * The foot of a player's week: a drill on top of it, however the week is
 * set, with a note if you like. Suggest can pick one. What's been added sits
 * on its day in the week above, with its own remove.
 */
export function AddExtra({ userId, first, drills }: { userId: string; first: string; drills: DrillRow[] }) {
  const { busy, start, err, setErr, run } = useRun();
  // Its own flag: "Thinking…" while Add to week is saving read as a second job.
  const [suggesting, setSuggesting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [drill, setDrill] = useState('');
  const [note, setNote] = useState('');
  const [why, setWhy] = useState('');
  const reset = () => { setAdding(false); setDrill(''); setNote(''); setWhy(''); };

  if (!drills.length) return (
    <p className="text-body text-on-surface-variant">
      Add drills under <Link href="/coach/drills" className="font-semibold text-on-surface underline underline-offset-4">Library</Link> to give {first} extras.
    </p>
  );
  if (!adding) return (
    <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 text-body font-bold text-on-surface">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
      Add a drill to this week
    </button>
  );
  return (
    <div className="space-y-4 py-1">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body font-bold text-on-surface">A drill on top of {first}&rsquo;s week</p>
        <button type="button" disabled={busy} className="text-body-sm font-semibold text-on-surface underline underline-offset-4"
                onClick={() => start(async () => {
                  setErr(''); setSuggesting(true);
                  const r = await suggestAddon(userId).catch(offline).finally(() => setSuggesting(false));
                  if (!r.ok) { setErr(r.error); return; }
                  setDrill(r.drillId); setNote(r.note); setWhy(`${r.by === 'ai' ? 'Suggested' : 'Picked'}: ${r.why}`);
                })}>
          {suggesting ? 'Thinking…' : 'Suggest one'}
        </button>
      </div>
      {why && <p className="text-body-sm font-semibold text-on-surface-variant">{why}</p>}
      <label className="text-field">
        <span>Drill</span>
        <select value={drill} onChange={(e) => setDrill(e.target.value)}>
          <option value="">Choose a drill</option>
          {drills.map((d) => <option key={d.id} value={d.id}>{d.name}{d.amount ? ` · ${d.amount}` : ''}</option>)}
        </select>
      </label>
      <label className="text-field">
        <span>Note to {first} (optional)</span>
        <textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Left foot only this time." />
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn-ghost btn-sm pressable" onClick={reset}>Cancel</button>
        <button type="button" disabled={busy || !drill} className="btn-primary btn-sm pressable"
                onClick={() => run(() => addAddon(userId, drill, note), reset, 'Added to their week.')}>Add to week</button>
      </div>
      <Err err={err} />
    </div>
  );
}

/** Their soccer in a line, with the day picker one tap away. */
export function SoccerRow({ userId, first, days, line }: { userId: string; first: string; days: TeamDays | null; line: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-body font-bold text-on-surface">Soccer</div>
          <div className="text-body-sm leading-snug text-on-surface-variant">{days ? line ?? 'All days free' : `${first} hasn’t said yet`}</div>
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn-ghost btn-sm pressable shrink-0">{open ? 'Close' : 'Edit'}</button>
      </div>
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-body-sm text-on-surface-variant">Sessions go on the free days.</p>
          <SoccerDays days={days} userId={userId} />
        </div>
      )}
    </div>
  );
}
