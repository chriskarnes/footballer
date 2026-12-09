import Link from 'next/link';

/**
 * Two or three views of one place, as the last line of its header: the
 * player list and the week; programs, sessions and drills. Underlined tabs,
 * not a button group: they sit under the title and its buttons instead of
 * floating above them, and they don't look like the chips (filters) below.
 */
export function ViewTabs({ tabs, on, query }: {
  tabs: { href: string; label: string; count?: number }[]; on: string;
  /** Kept across the switch, e.g. ?group=: the list narrowed to a group stays narrowed. */
  query?: string;
}) {
  return (
    <nav className="scroll-x -mx-5 mt-5 flex gap-x-7 border-b border-outline-variant px-5 lg:mx-0 lg:px-0" aria-label="Views">
      {tabs.map((t) => (
        <Link key={t.href} href={query ? `${t.href}?${query}` : t.href} aria-current={t.href === on ? 'page' : undefined}
              className={`tab -mb-px whitespace-nowrap border-b-[3px] pb-2.5 pt-1 text-body font-semibold ${
                t.href === on ? 'border-on-surface text-on-surface' : 'border-transparent text-on-surface-variant'}`}>
          {t.label}{t.count != null && <>{' '}<span className="font-normal text-on-surface-variant">{t.count}</span></>}
        </Link>
      ))}
    </nav>
  );
}

export const PLAYER_VIEWS = [{ href: '/coach', label: 'List' }, { href: '/coach/week', label: 'This week' }];
export const LIBRARY_VIEWS = [{ href: '/coach/content', label: 'Programs' }, { href: '/coach/sessions', label: 'Sessions' }, { href: '/coach/drills', label: 'Drills' }];
