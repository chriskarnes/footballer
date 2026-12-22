import { staffOnly } from '@/components/coach/Gate';
import { Pending } from '@/components/coach/Pending';
import { loadContent } from '@/lib/academy-data';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { drillTags } from '@/lib/academy-week';
import { AddLink } from '@/components/coach/AddLink';
import { Empty } from '@/components/coach/Empty';
import { AddStarters } from '@/components/coach/ContentButtons';
import { LibraryHead, Thumb } from '@/components/coach/LibraryParts';
import { LibraryTable } from '@/components/coach/LibraryTable';

export const metadata = { title: 'Drills', robots: { index: false } };

/**
 * The trainer's drills: the pieces their sessions are built from. The last
 * of the Library's three pages.
 */
export default async function DrillsPage() {
  const gate = await staffOnly('/coach/drills');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const c = await loadContent(db, academy.id);
  // Sessions as the trainer knows them, the way the drill's own page lists
  // them: each library session once (however many weeks it's placed in),
  // plus program sessions that stand on their own.
  const usedIn = (id: string) => [...new Set([
    ...c.library.filter((s) => s.drill_ids.includes(id)).map((s) => s.name),
    ...c.sessions.filter((s) => !s.library_id && s.drill_ids?.includes(id)).map((s) => s.name),
  ])];
  // With no video anywhere (Kestrel's drills have none), no thumbnail slot at
  // all; with some, an empty one keeps the names in line.
  const filmed = c.drills.some((d) => d.video_url);

  return (
    <div className="animate-pop">
      <LibraryHead on="/coach/drills"
                   counts={{ programs: c.programs.length, sessions: c.libraryReady ? c.library.length : undefined, drills: c.drills.length }}
                   action={<AddLink href="/coach/drills/new">Add drill</AddLink>}>
        The pieces your sessions are made of.
      </LibraryHead>
      {!c.ready && <Pending />}

      <section className="mt-6">
        {c.drills.length ? (
          <LibraryTable cols={['Drill', 'Focus', 'Amount', 'In sessions']} noun={['drill', 'drills']} widths={['w-[30%]', 'w-[22%]', 'w-[26%]']}
                        rows={c.drills.map((d) => {
                          const sessions = usedIn(d.id);
                          return {
                            id: d.id, href: `/coach/drills/${d.id}`, name: d.name, mark: filmed ? <Thumb key="mark" url={d.video_url} /> : undefined,
                            madeOf: drillTags(d).map((t) => FOCUS_LABELS[t as FocusArea] ?? t).join(', ') || 'No focus set',
                            tags: drillTags(d),
                            size: [d.amount, `${d.minutes} min`].filter(Boolean).join(' · '),
                            used: sessions.length ? sessions : 'Not in a session yet',
                          };
                        })} />
        ) : (
          // No + of its own: the header's "Add drill" is the page's one.
          <Empty title="No drills yet" extra={c.libraryReady && !c.library.length ? <AddStarters /> : undefined}>
            A name and &ldquo;3 × 50 each foot&rdquo; is enough to start; a YouTube link is a bonus.
          </Empty>
        )}
      </section>
    </div>
  );
}
