import { staffOnly } from '@/components/coach/Gate';
import { loadContent } from '@/lib/academy-data';
import { Pending } from '@/components/coach/Pending';
import { AddLink } from '@/components/coach/AddLink';
import { Empty } from '@/components/coach/Empty';
import { LibraryHead, ProgramTile } from '@/components/coach/LibraryParts';
import { LibraryTable } from '@/components/coach/LibraryTable';

export const metadata = { title: 'Programs', robots: { index: false } };

/**
 * The trainer's programs: runs of weeks of at-home sessions. The first of
 * the Library's three pages; each program's row says how many sessions it's
 * made of, which have the next page (/coach/sessions), as their drills have
 * the one after (/coach/drills).
 */
export default async function ProgramsPage() {
  const gate = await staffOnly('/coach/content');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const [c, { data: members }] = await Promise.all([
    loadContent(db, academy),
    db.from('academy_members').select('user_id').eq('academy_id', academy.id).eq('role', 'player'),
  ]);
  // Current players only: someone removed from the academy no longer has it.
  const current = new Set(((members ?? []) as { user_id: string }[]).map((m) => m.user_id));

  const programs = c.programs.map((p) => {
    const own = c.sessions.filter((s) => s.program_id === p.id);
    const built = new Set(own.map((s) => s.week)).size;
    const groups = c.groups.filter((g) => (g.program_id === p.id || g.next_program_id === p.id) && !g.archived).length;
    // Players given it on their own, as the program's page counts them.
    const solo = c.playerPrograms.filter((x) => x.program_id === p.id && (!members || current.has(x.user_id))).length;
    return {
      ...p,
      // Every session in its built weeks, as the program's page counts them
      // week by week: a count, where a row of names was cut off anyway.
      madeOf: own.length ? `${own.length} ${own.length === 1 ? 'session' : 'sessions'}` : 'No sessions yet',
      length: own.length && built < p.weeks ? `${built} of ${p.weeks} weeks built` : `${p.weeks} ${p.weeks === 1 ? 'week' : 'weeks'}`,
      followed: [groups && `${groups} ${groups === 1 ? 'group' : 'groups'}`, solo && `${solo} ${solo === 1 ? 'player' : 'players'}`].filter(Boolean).join(' · '),
    };
  });

  return (
    <div className="animate-pop">
      <LibraryHead on="/coach/content"
                   counts={{ programs: c.programs.length, sessions: c.libraryReady ? c.library.length : undefined, drills: c.drills.length }}
                   action={<AddLink href="/coach/programs/new">Add program</AddLink>}>
        Weeks of sessions for your players to follow at home.
      </LibraryHead>
      {!c.ready && <Pending />}

      <section className="mt-6">
        {programs.length ? (
          <LibraryTable cols={['Program', 'Sessions', 'Length', 'Followed by']} noun={['program', 'programs']} widths={['w-[36%]', 'w-[16%]', 'w-[22%]']}
                        rows={programs.map((p) => ({
                          id: p.id, href: `/coach/programs/${p.id}`, name: p.name, mark: <ProgramTile key="mark" name={p.name} />,
                          madeOf: p.madeOf,
                          size: p.length, used: p.followed || 'No one yet',
                        }))} />
        ) : (
          // No + of its own: the header's "Add program" is the page's one.
          <Empty title="No programs yet">
            Build week 1 and it repeats until you add week 2.
          </Empty>
        )}
      </section>
    </div>
  );
}
