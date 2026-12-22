'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Chip } from '@/components/Chip';
import { SearchBox } from '@/components/SearchBox';
import { FOCUS_LABELS } from '@/lib/types';

type Row = { id: string; href: string; name: string; mark?: React.ReactNode; madeOf: string; size: string;
  /** Names (the sessions or programs it's in), or a line said as is. */
  used: string | string[];
  /** A drill's focuses, for the chips over the list. */
  tags?: string[] };

/** With a handful there's nothing to find: the player list's rule too. */
const SEARCH_FROM = 8;

/**
 * Where a thing is used, in a line that fits: the first name and how many
 * more, "Foundations +2". The +2 stays when a long name is cut short, so a
 * row never passes for one place. The item's own page has the full list.
 */
function Used({ used, lead = '' }: { used: string | string[]; lead?: string }) {
  const [first, more] = typeof used === 'string' ? [used, 0] : [used[0], used.length - 1];
  return (
    <>
      <span className="truncate">{lead}{first}</span>
      {/* A real space, so it reads "Foundations +2" aloud too. */}
      {more > 0 && <span className="shrink-0">&nbsp;+{more}</span>}
    </>
  );
}

/**
 * A Library page's list. All three share their columns (the name, what it's
 * made of, how big, where it's used), so programs, sessions and drills read
 * alike, each pointing at the next. On a phone, a list with the same facts
 * under each name.
 *
 * Past eight of them, a search box; on drills, a chip for each focus in use.
 * Both are kept in the address, so Back from a drill is the same list.
 */
export function LibraryTable({ cols, rows, noun, widths }: {
  cols: [string, string, string, string]; rows: Row[];
  /** One, and more than one: "drill", "drills". */
  noun: [string, string];
  /** The first three columns' widths; the last takes what's left. */
  widths: [string, string, string];
}) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const tags = Object.keys(FOCUS_LABELS).filter((t) => rows.some((r) => r.tags?.includes(t)));
  const asked = params.get('focus') ?? '';
  const [focus, setFocus] = useState(tags.includes(asked) ? asked : '');

  const find = (nextQ: string, nextFocus: string) => {
    setQ(nextQ); setFocus(nextFocus);
    const p = new URLSearchParams(window.location.search);
    if (nextQ.trim()) p.set('q', nextQ); else p.delete('q');
    if (nextFocus) p.set('focus', nextFocus); else p.delete('focus');
    window.history.replaceState(null, '', p.size ? `?${p}` : window.location.pathname);
  };

  const word = q.trim().toLowerCase();
  const shown = rows.filter((r) => (!focus || r.tags?.includes(focus))
    && (!word || r.name.toLowerCase().includes(word) || r.madeOf.toLowerCase().includes(word)));
  const searching = rows.length > SEARCH_FROM;

  return (
    <>
      {searching && (
        <div className="mb-4 space-y-3">
          <SearchBox value={q} onChange={(v) => find(v, focus)} label={`Find a ${noun[0]}`} placeholder={`Find a ${noun[0]}`} className="lg:max-w-md" />
          {tags.length > 1 && (
            <div className="scroll-x -mx-5 px-5 py-1 lg:mx-0 lg:px-0">
              <div role="group" aria-label="What it works on" className="flex w-max gap-2 lg:w-auto lg:flex-wrap">
                <Chip on={!focus} onClick={() => find(q, '')}>All</Chip>
                {tags.map((t) => <Chip key={t} on={focus === t} onClick={() => find(q, focus === t ? '' : t)}>{FOCUS_LABELS[t as keyof typeof FOCUS_LABELS]}</Chip>)}
              </div>
            </div>
          )}
          <p role="status" className="sr-only">{shown.length} {shown.length === 1 ? noun[0] : noun[1]}</p>
        </div>
      )}
      {!shown.length ? (
        <p className="text-body text-on-surface-variant">
          No {noun[1]} match. <button type="button" onClick={() => find('', '')} className="font-semibold text-on-surface underline underline-offset-4">Clear</button>
        </p>
      ) : (
        <>
          <ul className="card divide-y divide-outline-variant lg:hidden">
            {shown.map((r) => (
              <li key={r.id}>
                <Link href={r.href} className="flex items-center gap-3.5 px-4 py-3.5">
                  {r.mark}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-lg font-semibold text-on-surface">{r.name}</span>
                    <span className="mt-0.5 block truncate text-body-sm text-on-surface">{r.madeOf}</span>
                    <span className="mt-0.5 flex text-body-sm text-on-surface-variant"><Used used={r.used} lead={`${r.size} · `} /></span>
                  </span>
                  <span aria-hidden="true" className="text-on-surface-variant">›</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="card hidden overflow-hidden lg:block">
            <table className="w-full table-fixed text-left text-body">
              <colgroup>{widths.map((w, i) => <col key={i} className={w} />)}<col /></colgroup>
              <thead className="border-b border-outline-variant eyebrow">
                <tr>{cols.map((c) => <th key={c} scope="col" className="px-5 py-3 font-semibold">{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {shown.map((r) => (
                  <tr key={r.id} className="relative hover:bg-surface-container-low">
                    <td className="px-5 py-3 font-semibold text-on-surface">
                      <span className="flex min-h-10 items-center gap-3.5">
                        {r.mark}
                        <Link href={r.href} className="truncate after:absolute after:inset-0">{r.name}</Link>
                      </span>
                    </td>
                    <td className="truncate px-5 py-3 text-on-surface-variant">{r.madeOf}</td>
                    {/* Wraps: "3 × 40 each foot" cut short is the part you came for. */}
                    <td className="px-5 py-3 text-on-surface-variant">{r.size}</td>
                    <td className="px-5 py-3 text-on-surface-variant"><span className="flex"><Used used={r.used} /></span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
