'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { CheckIcon } from '@/components/Chip';

/** Past this many running groups the chips are a select: they wrapped into a second toolbar. */
const MAX_CHIPS = 5;

/**
 * Who the Players views show: everyone, or one group, kept in ?group= so
 * the List and This week tabs carry it across. Chips while there are a few
 * groups; a native select once there are more, which opens the phone's own
 * picker. On a phone the chips scroll sideways, edge to edge.
 */
export function GroupFilter({ path, groups, on }: {
  path: '/coach' | '/coach/week';
  /** Running groups only. */
  groups: { id: string; name: string }[];
  /** The group the page is narrowed to. */
  on?: string;
}) {
  const router = useRouter();
  // What's typed in the search over the list stays, in the address as well.
  const typed = useSearchParams().get('q');
  const q = path === '/coach' ? typed : null;
  const [going, start] = useTransition();
  if (!groups.length) return null;
  const href = (id?: string) => { const s = [id && `group=${id}`, q && `q=${encodeURIComponent(q)}`].filter(Boolean).join('&'); return s ? `${path}?${s}` : path; };

  if (groups.length > MAX_CHIPS) return (
    <label className={`relative block lg:w-64 lg:shrink-0 ${going ? 'opacity-60' : ''}`}>
      <span className="sr-only">Filter by group</span>
      {/* Keyed by the group shown, so it resets to the page's own when the page changes. */}
      <select key={on ?? ''} defaultValue={on ?? ''} onChange={(e) => { const to = href(e.target.value || undefined); start(() => router.push(to)); }}
              className="min-h-11 w-full cursor-pointer appearance-none truncate rounded-full border border-outline-variant bg-surface-container-lowest pl-4 pr-10 text-[16px] font-semibold text-on-surface">
        <option value="">Everyone</option>
        {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
      <svg viewBox="0 0 12 8" className="pointer-events-none absolute right-4 top-1/2 h-2 w-2.5 -translate-y-1/2 text-on-surface-variant" aria-hidden="true">
        <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );

  return (
    <nav className="scroll-x -mx-5 flex gap-2 px-5 lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Filter by group">
      <Link href={href()} aria-current={!on ? 'page' : undefined} className={`chip shrink-0 ${!on ? 'chip-on' : ''}`}><CheckIcon />Everyone</Link>
      {groups.map((g) => (
        <Link key={g.id} href={href(g.id)} aria-current={on === g.id ? 'page' : undefined} className={`chip shrink-0 ${on === g.id ? 'chip-on' : ''}`}><CheckIcon />{g.name}</Link>
      ))}
    </nav>
  );
}
