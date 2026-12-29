'use client';
import { Avatar } from '@/components/Avatar';
import { SearchBox } from '@/components/SearchBox';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Progress, Status } from '@/lib/progress';
import { StatusDot, WeekDots, WeekLetters } from './WeekDots';
import { NoteButton } from './NoteDialog';

export type RosterRow = {
  id: string; name: string; groups: string[];
  status: Status; reason: string; detail: string | null;
  /** "1 of 4": done of what was set, in a column of its own on a laptop. Null with nothing to count. */
  count: string | null;
  /** Nothing from the trainer this week: a grey "Nothing set", never a Nudge. */
  nothingSet: boolean;
  /** Their last nudge, this week or last: "Nudged Tue · seen". */
  nudged: string | null;
  week: Progress['week'];
  /** Where payment stands, or that they're switched off: null with nothing to say.
   *  Shown only when it's the trainer's to act on (`attention`) or they're off. */
  /** `active` is whether they can train: switched on, and not past their
   *  free days with nothing paying. Either "can't" reads Inactive. */
  pay: { label: string; active: boolean; attention: boolean } | null;
};

const active = (r: RosterRow) => r.pay?.active !== false;
/** In red on what was set: the ones a row's own Nudge is for. One behind
 *  (amber) is left to Nudge all, or every row of a mid-week roster had one. */
const nudgeable = (r: RosterRow) => active(r) && !r.nothingSet && r.status === 'bad';
/** A word, not a pill: a column of pills read as one more set of buttons. */
const NUDGE = 'inline-flex min-h-11 shrink-0 items-center px-2 text-body-sm font-semibold text-on-surface underline underline-offset-4 hover:decoration-2';

/**
 * The trainer's players: worst first, switched-off players last. Over it one
 * toolbar: a search box, once the list is long enough to need finding in,
 * and the group filter (`filter`) beside it. Colour is kept for what needs a
 * look: a dot beside the words, never a filled tag on every row. Cards on a phone, a table in a card
 * on a laptop.
 * The week's dots are in the table only: on a card they were seven circles
 * with no day letters, and the words beside them already say it. The
 * table's letters are said once, over the dots. No "Last trained" column:
 * a quiet player's status says how long, and "Nothing set" has it under it.
 */
export function Roster({ rows, showGroups, filter }: {
  rows: RosterRow[]; showGroups: boolean;
  /** <GroupFilter>, on the search box's row. */
  filter?: React.ReactNode;
}) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  // Kept in the address, as the Library's lists do: the way back from a player finds the same list.
  const find = (next: string) => {
    setQ(next);
    const p = new URLSearchParams(window.location.search);
    if (next.trim()) p.set('q', next); else p.delete('q');
    window.history.replaceState(null, '', p.size ? `?${p}` : window.location.pathname);
  };
  const shown = useMemo(() => {
    const word = q.trim().toLowerCase();
    const out = rows.filter((r) => (!word || r.name.toLowerCase().includes(word) || r.groups.some((g) => g.toLowerCase().includes(word))));
    // Switched off: still on the list, at the end of it.
    return [...out.filter(active), ...out.filter((r) => !active(r))];
  }, [rows, q]);

  // With a handful of players there's nothing to find.
  const search = rows.length > 8;
  // Today's letter over the dots: the same day on every row.
  const today = rows[0]?.week.findIndex((d) => d.today);

  return (
    <div className="mt-6">
      {/* One row on a laptop, search filling it; stacked on a phone, search first. */}
      {(search || filter) && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
          {search && (
            <SearchBox value={q} onChange={find} label="Search players by name or group" placeholder="Search players" className="lg:min-w-64 lg:flex-1" />
          )}
          {filter}
        </div>
      )}

      {/* Only when a search found no one: an empty group says so in the line under Players. */}
      {!shown.length && !!rows.length && <p role="status" className="mt-6 text-body text-on-surface-variant">No one matches.</p>}

      {/* Phone: cards. */}
      <ul className="mt-4 space-y-2 lg:hidden">
        {shown.map((p) => (
          // The name's link covers the card; Nudge sits over it. How they're
          // doing has the full width under both, or "No training in 17 days"
          // broke over two lines beside the button.
          <li key={p.id} className={`card relative grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3 pl-4 pr-3 ${active(p) ? '' : 'opacity-60'}`}>
            <Avatar name={p.name} soft className="size-10 text-body-lg" />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link href={`/coach/players/${p.id}`} className="truncate text-body-lg font-bold text-on-surface after:absolute after:inset-0 after:rounded-[inherit]">{p.name}</Link>
                <PayTag pay={p.pay} />
              </span>
              {showGroups && !!p.groups.length && (
                <span className="block truncate text-caption font-semibold text-on-surface-variant">{p.groups.join(' · ')}</span>
              )}
            </span>
            <span className="-my-1 flex items-center">
              {nudgeable(p) && (
                <span className="relative z-10"><NoteButton to={p.id} kind="nudge" className={NUDGE}>Nudge<span className="sr-only"> {p.name}</span></NoteButton></span>
              )}
              <span className="flex size-7 items-center justify-center text-on-surface-variant"><Chevron /></span>
            </span>
            {active(p) && <div className="col-span-2 col-start-2 mt-1 text-body text-on-surface-variant"><Standing p={p} stacked /></div>}
          </li>
        ))}
      </ul>

      {/* Laptop: a table, in a card so it reads as one surface on the page. */}
      {!!shown.length && (
        <div className="card mt-4 hidden overflow-hidden lg:block">
          <table className="w-full text-left text-body">
            <thead className="eyebrow border-b border-outline-variant">
              <tr><Th>Player</Th>{/* Below a full laptop the status needs the room; the chips above have the groups. */}{showGroups && <Th className="hidden xl:table-cell">Groups</Th>}<Th><span className="sr-only">This week</span><WeekLetters today={today} /></Th><Th>Done</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {shown.map((p) => (
                <tr key={p.id} className={`group relative cursor-pointer hover:bg-surface-container-low ${active(p) ? '' : 'opacity-60'}`}>
                  <td className="py-3 pl-5 pr-3">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {/* Kept together: with a longer name the initial went on a line of its own. */}
                      <span className="flex items-center gap-3 whitespace-nowrap">
                        <Avatar name={p.name} soft className="size-8 text-body" />
                        <Link href={`/coach/players/${p.id}`} className="font-bold text-on-surface underline-offset-4 after:absolute after:inset-0 group-hover:underline">{p.name}</Link>
                      </span>
                      <PayTag pay={p.pay} />
                    </span>
                  </td>
                  {showGroups && <td className="hidden max-w-[14rem] truncate px-3 py-3 text-on-surface-variant xl:table-cell">{p.groups.join(', ') || '—'}</td>}
                  <td className="px-3 py-3">{active(p) && <WeekDots week={p.week} />}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-on-surface">{(active(p) && p.count) || <span className="text-on-surface-variant">—</span>}</td>
                  <td className="px-3 py-3 text-on-surface">{active(p) ? <Standing p={p} /> : '—'}</td>
                  <td className="py-1 pl-3 pr-5 text-right">
                    <span className="flex min-h-11 items-center justify-end gap-3">
                      {nudgeable(p) && (
                        <span className="relative z-10"><NoteButton to={p.id} kind="nudge" className={NUDGE}>Nudge<span className="sr-only"> {p.name}</span></NoteButton></span>
                      )}
                      <span className="text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-on-surface"><Chevron /></span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Where their week stands: a coloured dot and the words. On a phone card
 * (`stacked`) the count and the last nudge follow on the same line while
 * they fit; on a laptop the count has a column.
 */
function Standing({ p, stacked }: { p: RosterRow; stacked?: boolean }) {
  const detail = stacked || !p.count ? p.detail : null;
  return (
    <>
      <span className="flex items-baseline gap-2">
        <StatusDot status={p.nothingSet ? 'none' : p.status} />
        <span className="font-medium text-on-surface">{p.reason}
          {detail && <span className="font-normal text-on-surface-variant"> · {detail}</span>}
          {stacked && p.nudged && <span className="font-normal text-on-surface-variant"> · {p.nudged}</span>}
        </span>
      </span>
      {p.nudged && !stacked && <span className="mt-0.5 block pl-[18px] text-body-sm text-on-surface-variant">{p.nudged}</span>}
    </>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th scope="col" className={`px-3 py-3 font-semibold first:pl-5 last:pr-5 ${className}`}>{children}</th>;
}

/**
 * A player's payment, only when it wants a look (not paid, a failed
 * payment), or that they're Inactive (the one in rose). Paid and
 * paying say nothing: a tag on every row is a tag nobody reads. Not paying
 * (free days over, no card) reads Inactive here: either way they can't
 * train, and why is on the player's page and on Billing.
 */
function PayTag({ pay }: { pay: RosterRow['pay'] }) {
  if (!pay?.label || (pay.active && !pay.attention)) return null;
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-caption font-semibold
      ${!pay.active ? 'border-[#E8A0B4] bg-[#FCE4EC] text-[#9B1C45] dark:border-[#8E3A55] dark:bg-[#4A1F2D] dark:text-[#FFC2D4]'
        : 'border-on-surface text-on-surface'}`}>{pay.label}</span>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
         className="size-4.5" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
  );
}
