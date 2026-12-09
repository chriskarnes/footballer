import Link from 'next/link';
import { shortDate } from '@/lib/dates';
import { staffOnly } from '@/components/coach/Gate';
import { Pending } from '@/components/coach/Pending';
import { StatusDot } from '@/components/coach/WeekDots';
import { PageHead } from '@/components/coach/PageHead';
import { loadContent } from '@/lib/academy-data';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { meetingLabel, programWeek } from '@/lib/academy-week';
import { byAttention, localDate, weekdayOf } from '@/lib/progress';
import { rosterMarks } from '@/lib/membership-server';
import { Empty } from '@/components/coach/Empty';
import { AddLink } from '@/components/coach/AddLink';

export const metadata = { title: 'Groups', robots: { index: false } };

/**
 * The academy's groups, for a trainer deciding where to look: when each
 * meets (today's says so), where it is in its program, and who in it is
 * behind, by name rather than a count.
 *
 * A group is a label: players can be in several, and each one brings its
 * program's week with it. Inactive players (switched off, or nothing paying)
 * don't count as behind: there's nothing to nudge them into.
 */
export default async function GroupsPage() {
  const gate = await staffOnly('/coach/groups');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const [c, { players, error }, { marks }] = await Promise.all([loadContent(db, academy.id), loadPlayers(db, academy), rosterMarks(db, academy.id)]);
  if (error) return <LoadFailed title="Groups" path="/coach/groups" />;
  const today = localDate(new Date(), academy.timeZone);
  const weekday = weekdayOf(today);
  const active = c.groups.filter((g) => !g.archived)
    // Today's first, then by the day they meet.
    .sort((a, b) => Number(b.meets_weekday === weekday) - Number(a.meets_weekday === weekday)
      || (a.meets_weekday ?? 9) - (b.meets_weekday ?? 9) || a.name.localeCompare(b.name));
  const archived = c.groups.filter((g) => g.archived);
  const names = (xs: string[]) => xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`;

  return (
    <div className="animate-pop">
      {!c.ready && <Pending />}

      <PageHead title="Groups" action={<AddLink href="/coach/groups/new">Add group</AddLink>}>
        Players who train together, and the program they follow at home.
      </PageHead>

      {active.length ? (
        <ul className="mt-6 grid gap-3 lg:grid-cols-2">
          {active.map((g) => {
            const members = players.filter((p) => c.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id));
            const behind = members.filter((p) => marks.get(p.user_id)?.canTrain !== false && p.progress.status !== 'good').sort(byAttention);
            const program = c.programs.find((p) => p.id === g.program_id);
            const n = program && g.starts_on ? programWeek(g.starts_on, program.weeks, today) : null;
            const when = meetingLabel(g);
            const isToday = g.meets_weekday === weekday;
            return (
              <li key={g.id}>
                <Link href={`/coach/groups/${g.id}`} className="card pressable block h-full p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-title-sm font-bold text-on-surface">{g.name}</span>
                      <span className="block text-body-sm text-on-surface-variant">
                        {[when ? `Meets ${when}` : 'No set day', `${members.length} ${members.length === 1 ? 'player' : 'players'}`].join(' · ')}
                      </span>
                    </span>
                    {isToday && <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-caption font-bold text-on-primary">Today</span>}
                  </div>
                  <p className="mt-3 text-body text-on-surface">
                    {program
                      ? n ? <>{program.name} <span className="text-on-surface-variant">· Week {n} of {program.weeks}</span></>
                        : <>{program.name} <span className="text-on-surface-variant">· {g.starts_on && g.starts_on > today ? `starts ${shortDate(g.starts_on)}` : 'ended'}</span></>
                      : <span className="font-semibold">No program yet, so they get nothing at home</span>}
                  </p>
                  {!!members.length && (
                    <p className="mt-3 flex items-center gap-2 border-t border-outline-variant pt-3 text-body font-semibold text-on-surface">
                      <StatusDot status={behind.length ? 'warn' : 'good'} />
                      <span className="min-w-0 truncate">
                        {behind.length
                          ? `${names(behind.map((p) => p.first))} ${behind.length === 1 ? 'needs' : 'need'} a nudge`
                          : 'Everyone’s on track'}
                      </span>
                    </p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : archived.length ? (
        // Every group has finished: "No groups yet" would read as if they'd gone.
        <div className="mt-6"><Empty title="No groups running" href="/coach/groups/new" cta="Add group">
          Every group has finished. They&rsquo;re under Finished below, with their players and history.
        </Empty></div>
      ) : (
        <div className="mt-6"><Empty title="No groups yet" href="/coach/groups/new" cta="Add group">
          A group is players who train together, like &ldquo;U12 Tuesday&rdquo;. Give it a program and everyone in it gets that week&rsquo;s homework. A player can be in more than one.
        </Empty></div>
      )}

      {!!archived.length && (
        <section id="finished" className="mt-10">
          <h2 className="h-card">Finished <span className="font-normal text-on-surface-variant">· {archived.length}</span></h2>
          <ul className="card mt-3 divide-y divide-outline-variant lg:max-w-2xl">
            {archived.map((g) => (
              <li key={g.id}><Link href={`/coach/groups/${g.id}`} className="block px-4 py-3 text-body font-semibold text-on-surface-variant hover:bg-surface-container-low">{g.name}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
