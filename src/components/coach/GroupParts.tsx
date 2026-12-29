'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import type { GroupRow } from '@/lib/academy-week';
import { setMembership } from '@/app/(app)/coach/content-actions';
import { removeFromGroup } from '@/app/(app)/coach/plan-actions';
import { offline } from '@/lib/plain-error';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { GroupForm } from './GroupForm';
import { ArchiveGroup } from './ArchiveGroup';
import { useToast } from './Toast';

type Person = { userId: string; name: string; detail: string; free: boolean };

/**
 * The group's week, a row a player, with Add players at its foot and Edit
 * players beside it. Taking someone out is rare, so the × waits behind Edit
 * players instead of sitting on every row; while it's on, each row's × takes
 * the place of its Nudge. The page draws the rows.
 */
export function GroupMembers({ groupId, groupName, rows, people, empty, foot }: {
  groupId: string; groupName: string;
  /** `action` is the row's own button (Nudge), if it has one. */
  rows: { userId: string; name: string; faded: boolean; body: React.ReactNode; action?: React.ReactNode }[];
  /** Everyone not in the group, with where else they are. */
  people: Person[];
  /** In place of the list when no one's in it. */
  empty?: React.ReactNode;
  /** In place of Add and Edit players: a finished group, or no one to add. */
  foot?: React.ReactNode;
}) {
  // A group with no one in it is here to be filled, so Add players starts open.
  const [mode, setMode] = useState<'add' | 'edit' | null>(rows.length || foot ? null : 'add');
  const editing = !foot && mode === 'edit' && rows.length > 0;
  const adding = !foot && mode === 'add' && people.length > 0;
  return (
    <>
      {rows.length ? (
        <ul className="divide-y divide-hairline">
          {rows.map((r) => (
            <li key={r.userId} className={`flex items-center justify-between gap-3 px-4 py-3 ${r.faded ? 'opacity-60' : ''}`}>
              {r.body}
              {editing ? <RemoveMember groupId={groupId} groupName={groupName} userId={r.userId} name={r.name} /> : r.action}
            </li>
          ))}
        </ul>
      ) : empty}
      <div className={`px-4 py-3 ${rows.length || empty ? 'border-t border-outline-variant' : ''}`}>
        {foot ?? (adding ? <AddPlayers groupId={groupId} groupName={groupName} people={people} onDone={() => setMode(null)} /> : (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            {people.length ? (
              <button type="button" onClick={() => setMode('add')} className="flex min-h-11 items-center gap-1.5 text-body font-bold text-on-surface">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
                Add players
              </button>
            ) : <p className="py-2.5 text-body text-on-surface-variant">All your players are in {groupName}.</p>}
            {!!rows.length && (
              <button type="button" onClick={() => setMode(editing ? null : 'edit')}
                      className="min-h-11 text-body font-semibold text-on-surface-variant underline underline-offset-4">
                {editing ? 'Done' : 'Edit players'}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Add players by finding them. A search box, not a tick-list of the whole
 * academy: at thirty players the list was a page of checkboxes to scroll.
 * Players in no group come first, since they're the ones most likely to be
 * wanted; each has its own Add.
 */
function AddPlayers({ groupId, groupName, people, onDone }: {
  groupId: string; groupName: string; people: Person[]; onDone: () => void;
}) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [, start] = useTransition();
  const toast = useToast();

  const words = q.trim().toLowerCase();
  const sorted = [...people].sort((a, b) => Number(b.free) - Number(a.free) || a.name.localeCompare(b.name));
  const found = words ? sorted.filter((p) => p.name.toLowerCase().includes(words)) : sorted;
  const LIMIT = 8;
  const shown = words || all ? found : found.slice(0, LIMIT);

  const add = (p: { userId: string; name: string }) => start(async () => {
    setErr(''); setBusy(p.userId);
    const r = await setMembership(groupId, p.userId, true).catch(offline);
    setBusy(null);
    if (!r.ok) { setErr(r.error ?? 'That didn’t work.'); return; }
    toast(`${p.name.split(' ')[0]} is in ${groupName}.`);
  });

  return (
    <div className="py-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-body font-bold text-on-surface">Add players to {groupName}</p>
        <button type="button" onClick={onDone} className="btn-ghost btn-sm pressable">Done</button>
      </div>
      <label className="text-field mt-3">
        <span className="sr-only">Find a player</span>
        <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player by name" autoComplete="off" />
      </label>
      {shown.length ? (
        <ul className="mt-3 divide-y divide-hairline rounded-large border border-outline-variant">
          {shown.map((p) => (
            <li key={p.userId} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-body-lg font-semibold text-on-surface">{p.name}</span>
                <span className="block truncate text-body-sm text-on-surface-variant">{p.detail}</span>
              </span>
              <button type="button" disabled={!!busy} onClick={() => add(p)} className="btn-ghost btn-sm pressable shrink-0">
                {busy === p.userId ? 'Adding…' : 'Add'}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-body text-on-surface-variant">No one called &ldquo;{q.trim()}&rdquo; who isn&rsquo;t in it already.</p>
      )}
      {!words && !all && found.length > LIMIT && (
        <button type="button" onClick={() => setAll(true)} className="mt-2.5 text-body-sm font-semibold text-on-surface underline underline-offset-4">
          Show all {found.length}
        </button>
      )}
      {err && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
    </div>
  );
}

/** Take one player out of the group, from their row while Edit players is on. It asks first: their sessions from it stop. */
function RemoveMember({ groupId, groupName, userId, name }: { groupId: string; groupName: string; userId: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const toast = useToast();
  const first = name.split(' ')[0];
  return (
    <>
      <button type="button" className="icon-btn shrink-0" aria-label={`Take ${first} out of ${groupName}`} title={`Take ${first} out`}
              onClick={() => { setErr(''); setAsking(true); }}>×</button>
      <ConfirmSheet open={asking} busy={busy} title={`Take ${first} out of ${groupName}?`} confirmLabel="Take out"
        body={`${first} stops getting ${groupName}’s sessions. What they’ve done stays in their history, and you can add them back.${err ? ` ${err}` : ''}`}
        onCancel={() => setAsking(false)}
        onConfirm={() => start(async () => {
          const r = await setMembership(groupId, userId, false).catch(offline);
          if (!r.ok) { setErr(r.error ?? 'That didn’t work.'); return; }
          setAsking(false); toast(`${first} is out of ${groupName}.`);
        })} />
    </>
  );
}

/**
 * What was added for everyone in the group this week, a line each: its
 * day, and how many of them have done it. Remove from everyone takes it out
 * of every week it went into, except where it's been done: that stays in
 * the player's history. Asked first.
 */
export function AddedThisWeek({ groupId, groupName, items }: {
  groupId: string; groupName: string;
  items: { key: string; name: string; day: string; ids: string[]; players: number; done: number }[];
}) {
  const [asking, setAsking] = useState<(typeof items)[number] | null>(null);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const toast = useToast();
  return (
    <div className="mt-4">
      <h3 className="text-body-sm font-semibold text-on-surface-variant">Added this week</h3>
      <ul className="mt-1 divide-y divide-hairline border-t border-outline-variant">
        {items.map((it) => (
          <li key={it.key} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="block truncate text-body font-semibold text-on-surface">{it.name}</span>
              <span className="block text-body-sm text-on-surface-variant">
                {it.day} · {it.done} of {it.players} done
              </span>
            </span>
            {it.done < it.players && (
              <button type="button" className="btn-ghost btn-sm pressable shrink-0" onClick={() => { setErr(''); setAsking(it); }}>
                Remove from everyone
              </button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmSheet open={!!asking} busy={busy} title={`Take ${asking?.name ?? 'it'} out of everyone’s week?`} confirmLabel="Remove from everyone"
        body={`It comes out of the week of everyone in ${groupName} who hasn’t done it. Anyone who has keeps it in their history.${err ? ` ${err}` : ''}`}
        onCancel={() => setAsking(null)}
        onConfirm={() => asking && start(async () => {
          const r = await removeFromGroup(groupId, asking.ids).catch(offline);
          if (!r.ok) { setErr(r.error); return; }
          setAsking(null);
          toast(r.removed
            ? `Taken out of ${r.removed} ${r.removed === 1 ? 'week' : 'weeks'}.${r.kept ? ` ${r.kept} already did it, so it stays in theirs.` : ''}`
            : 'They’ve all done it, so it stays in their weeks.');
        })} />
    </div>
  );
}

const PICK = 'forge:pick-program';

/** Opens Group details where its next program is picked, from anywhere else on the page. */
export function PickProgram({ className, children }: { className: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(PICK))}>{children}</button>;
}

/**
 * What the group is, a line each: its program, when it meets, where it is
 * in the program. Edit opens the form in place, with Finish this group at its foot.
 * Keyed by the page on what's saved, so a save that changes anything shuts it.
 */
export function GroupDetails({ group, programs, today, lines, pick = false, canLineUp = false }: {
  group: GroupRow;
  programs: { id: string; name: string; weeks: number }[];
  today: string;
  lines: { label: string; value: string }[];
  /** Here to pick a program: open, in view, at Then while one is running, at Program when none is. */
  pick?: boolean;
  /** Groups can hold a next program (0049). */
  canLineUp?: boolean;
}) {
  const [editing, setEditing] = useState(pick);
  // Counted, not on or off: asked again while it's open still goes to the field.
  const [picks, setPicks] = useState(pick ? 1 : 0);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const open = () => { setEditing(true); setPicks((n) => n + 1); };
    window.addEventListener(PICK, open);
    return () => window.removeEventListener(PICK, open);
  }, []);
  useEffect(() => {
    if (!picks) return;
    box.current?.scrollIntoView({ block: 'start' });
    const field = (n: string) => box.current?.querySelector<HTMLSelectElement>(`select[name="${n}"]`);
    (field('next_program_id') ?? field('program_id'))?.focus({ preventScroll: true });
  }, [picks]);
  return (
    <section ref={box} id="details" className="card scroll-mt-6 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="h-card">Group details</h2>
        {!group.archived && (
          <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)} className="btn-ghost btn-sm pressable">
            {editing ? 'Close' : 'Edit'}
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-4">
          <GroupForm group={group} programs={programs} today={today} canLineUp={canLineUp} />
          <ArchiveGroup id={group.id} name={group.name} archived={false} />
        </div>
      ) : (
        <>
          <dl className="mt-2 divide-y divide-hairline">
            {lines.map((l) => (
              <div key={l.label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-body text-on-surface-variant">{l.label}</dt>
                <dd className="text-right text-body font-semibold text-on-surface">{l.value}</dd>
              </div>
            ))}
          </dl>
          {group.archived && <ArchiveGroup id={group.id} name={group.name} archived />}
        </>
      )}
    </section>
  );
}
