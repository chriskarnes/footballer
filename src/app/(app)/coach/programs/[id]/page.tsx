import Link from 'next/link';
import { DuplicateProgram } from '@/components/coach/ContentButtons';
import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { ProgramForm } from '@/components/coach/ProgramForm';
import { CopyWeek } from '@/components/coach/CopyWeek';
import { Disclose } from '@/components/coach/Disclose';
import { ProgramPlayers } from '@/components/coach/ProgramPlayers';
import { loadContent } from '@/lib/academy-data';
import { nameOf } from '@/lib/coach-data';
import { rosterMarks } from '@/lib/membership-server';
import { programWeek, sessionsForWeek } from '@/lib/academy-week';
import { byPlace, programPlace } from '@/lib/program-players';
import { localDate } from '@/lib/progress';
import { PageHead } from '@/components/coach/PageHead';

export const metadata = { title: 'Program', robots: { index: false } };

/** A week's quiet actions. CopyWeek spells out the same. */
const TEXT_ACTION = 'text-tap text-body font-semibold text-on-surface underline underline-offset-4';

/**
 * A program, week by week. Built weeks list their sessions; an unbuilt week
 * says which week it repeats, so a trainer can see exactly what a player in
 * week 5 gets without building weeks 2 to 5. On a laptop the weeks sit two or
 * three across, and the one a group is on is headed in the academy's colour
 * with the group's name.
 *
 * Above the weeks, who's on it: groups following it, and players given it
 * straight, each at their own week, with Add players to give it to more.
 */
export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gate = await staffOnly(`/coach/programs/${id}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const [c, roster, { marks }] = await Promise.all([
    loadContent(db, academy),
    // Names for the Players list. Since now: what they've done isn't needed here.
    db.rpc('academy_players', { p_academy: academy.id, p_since: new Date().toISOString(), p_player: null }),
    rosterMarks(db, academy.id),
  ]);
  const p = c.programs.find((x) => x.id === id);
  if (!p) notFound();

  const drills = new Map(c.drills.map((d) => [d.id, d]));
  const groups = c.groups.filter((g) => g.program_id === p.id && !g.archived);
  const members = roster.error ? null : ((roster.data ?? []) as { user_id: string; display_name: string | null; email: string | null }[]);
  // Current players only: someone removed from the academy no longer has it.
  const current = new Set((members ?? []).map((m) => m.user_id));
  const players = c.playerPrograms.filter((x) => x.program_id === p.id && (!members || current.has(x.user_id))).length;
  const built = new Set(c.sessions.filter((s) => s.program_id === p.id).map((s) => s.week));
  // Who is on which week right now: changing that week swaps the sessions
  // under them, and what they've done of it this week stops showing as done.
  const today = localDate(new Date(), academy.timeZone);
  const groupsOn = (n: number) => groups.filter((g) => g.starts_on && programWeek(g.starts_on, p.weeks, today) === n).map((g) => g.name);
  const onWeek = (n: number) => [
    ...groupsOn(n),
    ...(() => {
      const k = c.playerPrograms.filter((x) => x.program_id === p.id && (!members || current.has(x.user_id))
        && programWeek(x.starts_on, p.weeks, today) === n).length;
      return k ? [`${k} ${k === 1 ? 'player' : 'players'} on their own`] : [];
    })(),
  ];

  // Who's on it, for the Players list. On built weeks, a built week is their
  // week in place of any program, so one given this isn't getting it.
  const names = new Map((members ?? []).map((m) => [m.user_id, nameOf(m)]));
  const modeOf = (uid: string) => c.plans.find((x) => x.user_id === uid)?.mode ?? null;
  const onBuilt = (uid: string) => modeOf(uid) === 'custom' || modeOf(uid) === 'auto';
  const inactive = (uid: string) => marks.get(uid)?.active === false;
  const given = c.playerPrograms.filter((x) => x.program_id === p.id);
  const direct = given.filter((x) => names.has(x.user_id))
    .map((x) => ({ userId: x.user_id, name: names.get(x.user_id)!, place: programPlace(x.starts_on, p.weeks, today) }))
    .sort(byPlace)
    .map((x) => ({
      userId: x.userId, name: x.name,
      line: [x.place.line, x.place.state !== 'finished' && onBuilt(x.userId) && 'On built weeks, so it isn’t in their week', inactive(x.userId) && 'Inactive']
        .filter(Boolean).join(' · '),
    }));
  // Groups with this one lined up for after what they're on (0049).
  const lined = c.groups.filter((g) => !g.archived && g.next_program_id === p.id && g.program_id !== p.id)
    .map((g) => ({ ...g, starts_on: g.next_starts_on ?? null }));
  const groupRows = [...groups, ...lined].map((g) => {
    const k = c.memberships.filter((m) => m.group_id === g.id && (!members || current.has(m.user_id))).length;
    return { id: g.id, name: g.name, line: [g.starts_on ? programPlace(g.starts_on, p.weeks, today).line : null, `${k} ${k === 1 ? 'player' : 'players'}`].filter(Boolean).join(' · ') };
  });
  // Who Add players offers: active players not given it straight. Players
  // with nothing from a group or a program of their own come first; ones
  // who get it already through a group come last, since they'd have it twice.
  const programName = new Map(c.programs.map((x) => [x.id, x.name]));
  const candidates = (members ?? [])
    .filter((m) => !given.some((x) => x.user_id === m.user_id) && !inactive(m.user_id))
    .map((m) => {
      const inGroups = c.groups.filter((g) => !g.archived && c.memberships.some((x) => x.group_id === g.id && x.user_id === m.user_id));
      const withThis = inGroups.filter((g) => g.program_id === p.id).map((g) => g.name);
      const elsewhere = inGroups.filter((g) => g.program_id !== p.id).map((g) => g.name);
      const own = c.playerPrograms.filter((x) => x.user_id === m.user_id).map((x) => programName.get(x.program_id)).filter(Boolean);
      const built = onBuilt(m.user_id);
      const detail = [
        withThis.length ? `Gets it with ${withThis.join(', ')}` : null,
        elsewhere.length ? `In ${elsewhere.join(', ')}` : null,
        own.length ? `${own.join(', ')} on their own` : null,
        built ? 'On built weeks' : null,
      ].filter(Boolean).join(' · ') || 'No group or program';
      const rank = withThis.length ? 2 : inGroups.some((g) => g.program_id) || own.length || built ? 1 : 0;
      return { userId: m.user_id, name: nameOf(m), detail, built, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));

  return (
    <div className="animate-pop">
      {/* Title and what it's for lead. The length is said once, over the weeks. */}
      <PageHead back={{ href: '/coach/content', label: 'Programs' }} title={p.name} action={<DuplicateProgram id={p.id} />}>
        {p.description}
      </PageHead>
      <div className="lg:max-w-2xl">
      <ProgramPlayers programId={p.id} programName={p.name} groups={groupRows} players={direct} candidates={candidates}
                      anyone={!!members?.length} failed={!members} />
      </div>

      <h2 className="h-card mt-10 text-display-sm">{p.weeks} {p.weeks === 1 ? 'week' : 'weeks'}</h2>
      <ol className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: p.weeks }, (_, i) => i + 1).map((n) => {
          const own = built.has(n);
          const shown = sessionsForWeek(c.sessions, p.id, n);
          const repeats = !own && shown.length ? shown[0].week : null;
          const here = groupsOn(n);
          return (
            // A built week is a card; one that only repeats (or is empty) is
            // a dashed slot on the page, so the built ones stand out.
            <li key={n} id={`week-${n}`} className={`flex flex-col overflow-hidden rounded-[24px] ${own ? 'card' : 'border border-dashed border-outline-variant'}`}>
              {/* Where a group is now, as the one block of colour. */}
              <div className={`flex items-baseline justify-between gap-3 px-5 ${here.length ? 'border-b border-brand-edge bg-surface-brand py-4 text-on-surface-brand' : 'pt-5'}`}>
                <div className="min-w-0">
                  <h3 className={here.length ? 'loud text-display' : 'h-card'}>Week {n}</h3>
                  {!!here.length && <p className="mt-1 text-body-sm font-semibold text-on-surface-brand-variant"><span className="sr-only">On it now: </span>{here.join(', ')}</p>}
                </div>
                <span className={`shrink-0 text-body-sm ${here.length ? 'text-on-surface-brand-variant' : 'text-on-surface-variant'}`}>
                  {own ? `${shown.length} ${shown.length === 1 ? 'session' : 'sessions'}` : repeats ? `Repeats week ${repeats}` : 'Nothing yet'}
                </span>
              </div>
              {own && (
                <ul className={`mx-5 divide-y divide-hairline ${here.length ? 'mt-1' : 'mt-3 border-t border-hairline'}`}>
                  {shown.map((s) => {
                    const mins = s.drill_ids.reduce((a, d) => a + (drills.get(d)?.minutes ?? 0), 0);
                    return (
                      <li key={s.id}>
                        {/* Name and length: the drills are a tap away. */}
                        <Link href={`/coach/programs/${p.id}/session?id=${s.id}`} className="group flex min-h-11 items-center justify-between gap-3 py-2.5">
                          <span className="min-w-0 truncate text-body-lg font-semibold text-on-surface group-hover:underline group-hover:underline-offset-4">{s.name}</span>
                          <span className="shrink-0 text-body-sm text-on-surface-variant">{mins} min</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {/* Text, not pills: six weeks of buttons was a column of them.
                  An empty program's week 1 keeps a button: it's where to start. */}
              <div className="mt-auto flex flex-wrap items-center gap-x-6 px-5 pb-2.5 pt-1">
                {repeats
                  ? <CopyWeek programId={p.id} from={repeats} to={n} label={`Change week ${n}`} onNow={onWeek(n)} />
                  : <Link href={`/coach/programs/${p.id}/session?week=${n}`} className={!built.size && n === 1 ? 'btn-ghost btn-sm pressable' : TEXT_ACTION}>
                      {own ? <span><span aria-hidden="true" className="mr-1 inline-block">+</span>Add a session</span> : 'Build this week'}
                    </Link>}
                {own && n < p.weeks && !built.has(n + 1) && <CopyWeek programId={p.id} from={n} to={n + 1} onNow={onWeek(n + 1)} />}
              </div>
            </li>
          );
        })}
      </ol>

      {/* The same opener as a group's settings. */}
      <div className="mt-9 lg:max-w-2xl">
        <Disclose label="Name, length and description"><ProgramForm program={p} solo={players} /></Disclose>
      </div>
    </div>
  );
}
