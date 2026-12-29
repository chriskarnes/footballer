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
import { programEnds } from '@/lib/program-end';
import { byAttention, localDate, weekdayOf } from '@/lib/progress';
import { rosterMarks } from '@/lib/membership-server';
import { Empty } from '@/components/coach/Empty';
import { AddLink } from '@/components/coach/AddLink';

export const metadata = { title: 'Groups', robots: { index: false } };

/**
 * The academy's groups, for a trainer deciding where to look: when each
 * meets, which week it's on, and one line of what needs them. A group meeting
 * today is the block of colour, first. What needs them is its program ending,
 * else who's behind, by name rather than a count. The rest is on the group's
 * page.
 *
 * A group is a label: players can be in several, and each one brings its
 * program's week with it. Inactive players (switched off, or nothing paying)
 * don't count as behind: there's nothing to nudge them into.
 */
export default async function GroupsPage() {
  const gate = await staffOnly('/coach/groups');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const [c, { players, error }, { marks }] = await Promise.all([loadContent(db, academy), loadPlayers(db, academy), rosterMarks(db, academy.id)]);
  if (error) return <LoadFailed title="Groups" path="/coach/groups" />;
  const today = localDate(new Date(), academy.timeZone);
  const weekday = weekdayOf(today);
  const active = c.groups.filter((g) => !g.archived)
    // Today's first, then by the day they meet.
    .sort((a, b) => Number(b.meets_weekday === weekday) - Number(a.meets_weekday === weekday)
      || (a.meets_weekday ?? 9) - (b.meets_weekday ?? 9) || a.name.localeCompare(b.name));
  const archived = c.groups.filter((g) => g.archived);
  const meetToday = active.filter((g) => g.meets_weekday === weekday).length;
  const names = (xs: string[]) => xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`;
  const canTrain = (uid: string) => marks.get(uid)?.canTrain !== false;
  // Programs in their last week, or over with players still on them: the
  // same lines the Players page and each group's page show.
  const onBuilt = (uid: string) => ['custom', 'auto'].includes(c.plans.find((x) => x.user_id === uid)?.mode ?? '');
  const ends = programEnds({ today, groups: c.groups, memberships: c.memberships, programs: c.programs, playerPrograms: [], canLineUp: c.canLineUp,
    follows: (uid) => canTrain(uid) && !onBuilt(uid) });

  return (
    <div className="animate-pop">
      {!c.ready && <Pending />}

      <PageHead title="Groups" action={<AddLink href="/coach/groups/new">Add group</AddLink>}>
        Players who train together, and the program they follow at home.
      </PageHead>

      {active.length ? (
        <ul className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {active.map((g) => {
            const members = players.filter((p) => c.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id));
            const behind = members.filter((p) => canTrain(p.user_id) && !p.progress.nothingSet && p.progress.status !== 'good').sort(byAttention);
            const unset = members.filter((p) => canTrain(p.user_id) && p.progress.nothingSet).length;
            const ending = ends.find((e) => e.id === g.id);
            const program = c.programs.find((p) => p.id === g.program_id);
            const n = program && g.starts_on ? programWeek(g.starts_on, program.weeks, today) : null;
            const when = meetingLabel(g);
            const isToday = g.meets_weekday === weekday;
            const size = `${members.length} ${members.length === 1 ? 'player' : 'players'}`;
            const place = !program ? 'No program yet'
              : n ? `Week ${n} of ${program.weeks}`
              : g.starts_on && g.starts_on > today ? `Starts ${shortDate(g.starts_on)}` : 'Program ended';
            // One line of what needs the trainer. A program ending comes
            // first: it's theirs to fix, and who's behind is on the group's page.
            const need = !members.length ? null
              : ending ? (ending.href ? `${ending.short}. Pick what’s next.` : ending.short)
              : behind.length ? `${names(behind.map((p) => p.first))} ${behind.length === 1 ? 'needs' : 'need'} a nudge`
              : unset ? `${unset} with nothing set this week`
              : 'Everyone’s on track';
            // Meeting today: the page's block, the full width when it's the only one.
            if (isToday) return (
              <li key={g.id} className={meetToday === 1 ? 'lg:col-span-2' : ''}>
                <Link href={`/coach/groups/${g.id}`} className="brand-card pressable flex h-full flex-col p-5 lg:p-6">
                  <span className="text-body font-semibold text-on-surface-brand-variant">{when ? when.replace(/^\w{3}/, 'Today') : 'Today'} · {size}</span>
                  <span className="loud mt-1.5 text-[28px]">{g.name}</span>
                  <span className="mt-2 text-body font-semibold text-on-surface-brand-variant">{program ? `${program.name} · ` : ''}{place}</span>
                  {need && <span className="mt-4 text-body-lg font-semibold">{need}</span>}
                </Link>
              </li>
            );
            return (
              <li key={g.id}>
                <Link href={`/coach/groups/${g.id}`} className="card pressable flex h-full flex-col p-5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-title font-bold text-on-surface">{g.name}</span>
                    <span className="shrink-0 text-body-sm text-on-surface-variant">{place}</span>
                  </span>
                  <span className="mt-0.5 text-body-sm text-on-surface-variant">{when ?? 'No set day'} · {size}</span>
                  {need && (
                    <span className="mt-auto flex items-center gap-2 pt-4 text-body-sm font-semibold text-on-surface">
                      <StatusDot status={ending ? 'none' : behind.length ? 'warn' : unset ? 'none' : 'good'} />
                      {/* Names truncate; the ending's call to act wraps rather than lose its end. */}
                      <span className={`min-w-0 ${ending ? '' : 'truncate'}`}>{need}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : archived.length ? (
        // Every group has finished: "No groups yet" would read as if they'd gone.
        <div className="mt-6"><Empty title="No groups running">
          Every group has finished. They&rsquo;re under Finished below, with their players and history.
        </Empty></div>
      ) : (
        <div className="mt-6"><Empty title="No groups yet">
          A group is players who train together, like &ldquo;U12 Tuesday&rdquo;. Give it a program and everyone in it gets that week&rsquo;s homework. A player can be in more than one.
        </Empty></div>
      )}

      {!!archived.length && (
        <section id="finished" className="mt-10">
          <h2 className="h-card">Finished <span className="font-normal text-on-surface-variant">· {archived.length}</span></h2>
          <ul className="card mt-3 divide-y divide-hairline lg:max-w-2xl">
            {archived.map((g) => (
              <li key={g.id}><Link href={`/coach/groups/${g.id}`} className="block px-4 py-3 text-body font-semibold text-on-surface-variant hover:bg-surface-container-low">{g.name}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
