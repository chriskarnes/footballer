'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { haptic } from '@/lib/haptics';
import { ToastProvider } from './Toast';

/**
 * The trainer area's frame. Not the player app with a Coach tab: its own
 * places, in a sidebar on a laptop (where rosters and programs get built) and
 * a bottom bar on a phone (where a trainer checks in and nudges).
 *
 * Lists get the full width on desktop; forms and editors keep a readable
 * column, since a 1200px-wide text field is harder to use, not easier. Both
 * start at the sidebar, so a page's title is in the same place on all of them.
 */
const PLACES = [
  // Players holds the list and the calendar (Week); Library, programs and
  // drills (an open book: it had the calendar's glyph, which said Week);
  // Settings, the academy's trainers, invite links and defaults (a gear: it
  // was "Academy", which didn't say what was in it).
  { href: '/coach',         label: 'Players',  match: ['/coach', '/coach/players', '/coach/week'],
    d: 'M4 21v-1a6 6 0 0 1 12 0v1M10 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z' },
  { href: '/coach/groups',  label: 'Groups',   match: ['/coach/groups'],
    d: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 20a5.5 5.5 0 0 1 11 0M10.5 20a5.5 5.5 0 0 1 11 0' },
  { href: '/coach/content', label: 'Library',  match: ['/coach/content', '/coach/programs', '/coach/sessions', '/coach/drills'],
    d: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
  { href: '/coach/team',    label: 'Settings', match: ['/coach/team', '/coach/billing', '/coach/brand'],
    d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z' },
] as const;

// Pages that use the width: tables and two-column views.
const WIDE = [/^\/coach$/, /^\/coach\/week$/, /^\/coach\/groups$/, /^\/coach\/content$/, /^\/coach\/sessions$/, /^\/coach\/drills$/, /^\/coach\/players\/[^/]+$/,
  // One group: its week beside its details, as a player's page is. Not /new, which is a form.
  /^\/coach\/groups\/(?!new$)[^/]+$/,
  // Colors and logo: the choices beside the preview of them.
  /^\/coach\/brand$/,
  // The session builder: the session beside the drills to put in it.
  /^\/coach\/sessions\/[^/]+$/,
  // A program: its weeks in columns.
  /^\/coach\/programs\/(?!new$)[^/]+$/, /^\/coach\/programs\/[^/]+\/session$/];

function isOn(path: string, match: readonly string[]) {
  return match.some((m) => m === '/coach' ? path === '/coach' : path === m || path.startsWith(`${m}/`));
}

export function CoachFrame({ brand, rail, children }: { brand: React.ReactNode; rail: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const wide = WIDE.some((r) => r.test(path));

  return (
    <ToastProvider>
      <a href="#main" className="skip-link">Skip to the page</a>
      {/* Desktop: the sidebar, solid in the academy's colour. */}
      <aside className="chrome fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto px-3.5 py-7 lg:flex">
        <div className="px-2">{rail}</div>
        <nav className="coach-nav mt-7 flex flex-col gap-1" aria-label="Trainer area">
          {PLACES.map((p) => {
            const on = isOn(path, p.match);
            return (
              <Link key={p.href} href={p.href} aria-current={on ? 'page' : undefined}
                    className={`loud flex min-h-12 items-center rounded-full px-[18px] text-[18px] !tracking-[.02em] transition-colors ${on ? 'chrome-on' : ''}`}>
                {p.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/" className="mt-auto flex min-h-11 items-center gap-2 rounded-full px-3.5 text-body font-semibold">
          <Icon d="M15 18l-6-6 6-6" />Player view
        </Link>
      </aside>

      {/* coach-canvas: section headings are plain here (globals.css). */}
      <div className="coach-canvas lg:pl-60">
        {/* Phone: the academy's name, and the way back to training. */}
        <header className="chrome pt-[env(safe-area-inset-top)] lg:hidden">
          <div className="safe-x mx-auto flex min-h-14 max-w-lg items-center justify-between gap-4 px-5">
            {brand}
            <Link href="/" className="-mr-3 inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-body font-semibold">Player view</Link>
          </div>
        </header>
        <main id="main" tabIndex={-1} className={`outline-none safe-x mx-auto w-full max-w-lg px-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))]
                          lg:mx-0 lg:px-10 lg:pb-16 ${wide ? 'lg:max-w-6xl' : 'lg:max-w-2xl'}`}>
          {children}
        </main>
      </div>

      {/* Phone: the trainer's own bar, not the player's, drawn the way the
          player's is (TabBar): every place named under its icon, the one
          you're on in a capsule. */}
      <nav className="coach-nav safe-b safe-x pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center lg:hidden" aria-label="Trainer area">
        <div className="chrome pointer-events-auto flex items-center gap-0.5 rounded-full p-1.5 [filter:drop-shadow(0_10px_18px_rgb(0_0_0_/_.22))]">
          {PLACES.map((p) => {
            const on = isOn(path, p.match);
            return (
              <Link key={p.href} href={p.href} aria-current={on ? 'page' : undefined}
                    onClick={() => { if (!on) haptic('tap'); }}
                    className={`pressable flex min-h-13 min-w-[68px] flex-col items-center justify-center rounded-full px-2.5
                                text-caption font-semibold tracking-tight ${on ? 'chrome-on' : ''}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.3 : 1.9}
                     strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d={p.d} /></svg>
                <span className="mt-0.5">{p.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </ToastProvider>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
         strokeLinejoin="round" className="size-4.5 shrink-0" aria-hidden="true"><path d={d} /></svg>
  );
}
