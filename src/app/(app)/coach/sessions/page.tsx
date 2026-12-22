import { staffOnly } from '@/components/coach/Gate';
import { loadContent } from '@/lib/academy-data';
import { AddLink } from '@/components/coach/AddLink';
import { Empty } from '@/components/coach/Empty';
import { AddStarters } from '@/components/coach/ContentButtons';
import { LibraryHead } from '@/components/coach/LibraryParts';
import { LibraryTable } from '@/components/coach/LibraryTable';

export const metadata = { title: 'Sessions', robots: { index: false } };

/**
 * The trainer's sessions: drills in an order, built once and used in any
 * week of any program. Between Programs (what sessions make up) and Drills
 * (what a session is made of).
 */
export default async function SessionsPage() {
  const gate = await staffOnly('/coach/sessions');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const c = await loadContent(db, academy.id);
  const drills = new Map(c.drills.map((d) => [d.id, d]));
  const rows = c.library.map((s) => {
    const n = s.drill_ids.filter((d) => drills.has(d)).length;
    // The programs it's placed in, in the Programs page's order; which weeks
    // is on the session's own page.
    const programs = c.programs.filter((p) => c.sessions.some((x) => x.library_id === s.id && x.program_id === p.id)).map((p) => p.name);
    return {
      id: s.id, href: `/coach/sessions/${s.id}`, name: s.name,
      // Drills since deleted are said, not passed off as an empty session.
      madeOf: n ? `${n} ${n === 1 ? 'drill' : 'drills'}` : s.drill_ids.length ? 'Its drills were deleted' : 'No drills yet',
      size: `${s.drill_ids.reduce((a, d) => a + (drills.get(d)?.minutes ?? 0), 0)} min`,
      used: programs.length ? programs : 'Not in a program yet',
    };
  });

  return (
    <div className="animate-pop">
      <LibraryHead on="/coach/sessions"
                   counts={{ programs: c.programs.length, sessions: c.libraryReady ? c.library.length : undefined, drills: c.drills.length }}
                   action={c.libraryReady && <AddLink href="/coach/sessions/new">Add session</AddLink>}>
        Drills in order. Each one can go in any week of any program.
      </LibraryHead>

      <section className="mt-6">
        {!c.libraryReady ? (
          <p className="card-flat px-4 py-3 text-body text-on-surface-variant">
            Sessions on their own aren&rsquo;t switched on yet. Until then, build them inside a program.
          </p>
        ) : rows.length ? (
          <LibraryTable cols={['Session', 'Drills', 'Time', 'In programs']} noun={['session', 'sessions']} widths={['w-[36%]', 'w-[13%]', 'w-[13%]']} rows={rows} />
        ) : (
          // No + of its own: the header's "Add session" is the page's one.
          <Empty title="No sessions yet" extra={<AddStarters />}>
            Build your first one, or start from two examples.
          </Empty>
        )}
      </section>
    </div>
  );
}
