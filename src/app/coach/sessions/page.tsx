import { staffOnly } from '@/components/coach/Gate';
import { loadContent } from '@/lib/academy-data';
import { placesOf } from '@/lib/session-library';
import { AddLink } from '@/components/coach/AddLink';
import { Empty } from '@/components/coach/Empty';
import { AddStarters } from '@/components/coach/ContentButtons';
import { LibraryHead, LibraryTable } from '@/components/coach/LibraryParts';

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
    const names = s.drill_ids.map((d) => drills.get(d)?.name).filter((n): n is string => !!n);
    return {
      id: s.id, href: `/coach/sessions/${s.id}`, name: s.name,
      // Drills since deleted are said, not passed off as an empty session.
      madeOf: names.length ? names.join(', ') : s.drill_ids.length ? 'Its drills were deleted' : 'No drills yet',
      size: `${s.drill_ids.reduce((a, d) => a + (drills.get(d)?.minutes ?? 0), 0)} min`,
      used: placesOf(c, s.id).join(', ') || 'Not in a program yet',
    };
  });

  return (
    <div className="animate-pop">
      <LibraryHead on="/coach/sessions"
                   counts={{ programs: c.programs.length, sessions: c.libraryReady ? c.library.length : undefined, drills: c.drills.length }}
                   action={c.libraryReady && <AddLink href="/coach/sessions/new">Add session</AddLink>}>
        Sessions are drills in order. Each one can go in any week of any program.
      </LibraryHead>

      <section className="mt-6">
        {!c.libraryReady ? (
          <p className="card-flat px-4 py-3 text-body text-on-surface-variant">
            Sessions on their own aren&rsquo;t switched on yet. Until then, build them inside a program.
          </p>
        ) : rows.length ? (
          <LibraryTable cols={['Session', 'Drills', 'Time', 'In programs']} rows={rows} />
        ) : (
          <Empty title="No sessions yet" href="/coach/sessions/new" cta="Add session" extra={<AddStarters />}>
            A session is a few drills in order. Build it once here, then add it to any week of any program.
          </Empty>
        )}
      </section>
    </div>
  );
}
