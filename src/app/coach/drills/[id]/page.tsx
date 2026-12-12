import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { DeleteDrill, DrillForm, DrillTitle } from '@/components/coach/DrillForm';
import { DrillSessions, type ProgramWeeks } from '@/components/coach/DrillSessions';
import { loadContent } from '@/lib/academy-data';
import type { DrillRow } from '@/lib/academy-week';
import { PageHead } from '@/components/coach/PageHead';

export const metadata = { title: 'Drill', robots: { index: false } };

/**
 * One drill: what it is, and which sessions it's in. The title is the name,
 * and renames it. Straight after making a drill (?new=1) the sessions come
 * first, as the next step, with Skip. Delete is last, and quiet.
 */
export default async function DrillPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const fresh = (await searchParams).new === '1';
  const gate = await staffOnly(`/coach/drills/${id}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const c = await loadContent(db, academy.id);
  const drill = c.drills.find((d) => d.id === id) as DrillRow | undefined;
  if (!drill) notFound();

  // Library sessions first: a change there follows the session into every
  // program week it's in. Then any program session that stands alone (built
  // before the library, or inside a program).
  const library = c.library.map((s) => ({ id: s.id, name: s.name, has: s.drill_ids.includes(drill.id) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const programs: ProgramWeeks[] = c.programs.map((p) => {
    const mine = c.sessions.filter((s) => s.program_id === p.id && !s.library_id);
    const weeks = [...new Set(mine.map((s) => s.week))].sort((a, b) => a - b);
    return {
      id: p.id, name: p.name,
      weeks: weeks.map((w) => ({
        week: w,
        sessions: mine.filter((s) => s.week === w).sort((a, b) => a.position - b.position)
          .map((s) => ({ id: s.id, name: s.name, has: s.drill_ids.includes(drill.id) })),
      })),
    };
  });
  // Just made, it's a question to answer, so it says so in the card; after
  // that, a section like any other.
  const sessions = fresh ? (
    <section className="card p-5">
      <div className="h-card">Add it to sessions?</div>
      <p className="mb-4 mt-1 text-body leading-snug text-on-surface-variant">It goes at the end of each.</p>
      <DrillSessions drillId={drill.id} library={library} programs={programs} fresh />
    </section>
  ) : (
    <section className="mt-9">
      <p className="eyebrow mb-3">In sessions</p>
      <div className="card p-5">
        <DrillSessions drillId={drill.id} library={library} programs={programs} />
      </div>
    </section>
  );

  return (
    <div className="animate-pop">
      <PageHead back={{ href: '/coach/drills', label: 'Drills' }} title={<DrillTitle name={drill.name} />} />
      <div className="mt-6" />
      {fresh && sessions}
      <section className={fresh ? 'mt-9' : ''}>
        {fresh && <p className="eyebrow mb-3">The drill</p>}
        <div className="card p-5">
          <DrillForm drill={drill} back="/coach/drills" titled
            others={c.drills.filter((d) => d.id !== drill.id).map((d) => ({ id: d.id, name: d.name })).sort((a, b) => a.name.localeCompare(b.name))} />
        </div>
      </section>
      {!fresh && sessions}
      <div className="mt-9"><DeleteDrill id={drill.id} back="/coach/drills" /></div>
    </div>
  );
}
