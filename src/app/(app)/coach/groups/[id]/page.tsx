import Link from 'next/link';
import { shortDate } from '@/lib/dates';
import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { AddedThisWeek, GroupDetails, GroupMembers, PickProgram } from '@/components/coach/GroupParts';
import { AddToThisWeek } from '@/components/coach/AddToThisWeek';
import { NoteButton, NoteProvider } from '@/components/coach/NoteDialog';
import { NudgeAll } from '@/components/coach/NudgeAll';
import { InactiveTag, StatusTag } from '@/components/coach/StatusTag';
import { loadContent } from '@/lib/academy-data';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { groupAddDay, isBuilt, meetingLabel, programWeek, sessionsForWeek, teamDays } from '@/lib/academy-week';
import { PICK_LATER, programEnds } from '@/lib/program-end';
import { addDays, detailOf, localDate, byAttention, mondayOf, weekdayOf } from '@/lib/progress';
import { Avatar } from '@/components/Avatar';
import { PageHead } from '@/components/coach/PageHead';
import { rosterMarks } from '@/lib/membership-server';
import { nudgeDraft } from '@/lib/nudge';
import { loadNudged } from '@/lib/nudged-server';

export const metadata = { title: 'Group', robots: { index: false } };

/**
 * One group, around what a trainer comes to it for:
 *
 *   - This week: everyone in it, who's on track and who's behind. Nudge
 *     sits on the red rows only; Nudge all, in the header, covers the
 *     amber ones too. Adding is at the foot, by finding a player, with Edit
 *     players beside it for taking someone out.
 *   - Beside it, what the group does at home this week: its program's
 *     sessions, what was added for everyone on top (homework after the
 *     session they just had), each with Remove from everyone, and Add to
 *     this week. Then the group's details, a line each, with Edit.
 *
 * Inactive players (switched off, or nothing paying) sit last and faded, as
 * they do on the player list: "Hasn't started" in red beside someone who
 * can't open their training was noise.
 */
export default async function GroupPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  /** next=1: here to pick its next program, so the form opens at it. */
  searchParams: Promise<{ next?: string }>;
}) {
  const { id } = await params;
  const pick = (await searchParams).next === '1';
  const gate = await staffOnly(`/coach/groups/${id}${pick ? '?next=1' : ''}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  // One round: loadPlayers is handed the content's promise (on its own it
  // loaded a second copy), and this week's group pushes are read alongside.
  const thisMonday = mondayOf(localDate(new Date(), academy.timeZone));
  const contentP = loadContent(db, academy);
  // What was added for the whole group this week (0045), one entry for each
  // time it was added: one insert, so one created_at. Before 0045, none.
  const [c, { players, error }, { marks }, { data: pushedRaw }, nudged] = await Promise.all([
    contentP, loadPlayers(db, academy, { content: contentP }), rosterMarks(db, academy.id),
    db.from('player_week_sessions').select('id, user_id, name, weekday, created_at')
      .eq('academy_id', academy.id).eq('group_id', id).eq('made_by', 'added').eq('week_of', thisMonday).order('created_at'),
    loadNudged(db, academy),
  ]);
  const g = c.groups.find((x) => x.id === id);
  if (!g) notFound();
  if (error) return <LoadFailed title={g.name} path={`/coach/groups/${id}`} back={{ href: '/coach/groups', label: 'Groups' }} />;

  const today = localDate(new Date(), academy.timeZone);
  const program = c.programs.find((p) => p.id === g.program_id);
  const n = program && g.starts_on ? programWeek(g.starts_on, program.weeks, today) : null;
  // A finished group gives no one its sessions, so it has no week at home to show.
  const homework = program && n && !g.archived ? sessionsForWeek(c.sessions, program.id, n) : [];
  const ids = new Set(c.memberships.filter((m) => m.group_id === g.id).map((m) => m.user_id));
  const off = (uid: string) => marks.get(uid)?.canTrain === false;
  const members = players.filter((p) => ids.has(p.user_id))
    .sort((a, b) => Number(off(a.user_id)) - Number(off(b.user_id)) || byAttention(a, b));
  const training = members.filter((p) => !off(p.user_id));
  // Nothing set for them isn't on track, and isn't behind either: the trainer's to set.
  const onTrack = training.filter((p) => p.progress.status === 'good' && !p.progress.nothingSet).length;
  const others = players.filter((p) => !ids.has(p.user_id)).sort((a, b) => a.name.localeCompare(b.name));
  const when = meetingLabel(g);
  // On built weeks, a week built for a player replaces their programs, this
  // group's included. Not one built because their programs gave nothing:
  // then there's nothing of this group's for it to replace.
  const monday = mondayOf(today);
  const modeOf = (uid: string) => c.plans.find((x) => x.user_id === uid)?.mode ?? null;
  const onBuilt = (uid: string) => modeOf(uid) === 'custom' || modeOf(uid) === 'auto';
  const onCustom = new Set(c.custom.filter((x) => x.week_of === monday && isBuilt(x) && onBuilt(x.user_id)).map((x) => x.user_id));
  const CUSTOM_NOTE = 'On built weeks, so this group’s sessions aren’t in their week';
  // Its program in its last week, or over with players still on it.
  const ending = programEnds({ today, groups: [g], memberships: c.memberships, programs: c.programs, playerPrograms: [], canLineUp: c.canLineUp,
    follows: (uid) => !off(uid) && !onBuilt(uid) })[0];
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(Date.parse(d)));
  const sunday = addDays(monday, 6);
  const range = `${fmt(monday, { month: 'short', day: 'numeric' })} – ${fmt(sunday, monday.slice(5, 7) === sunday.slice(5, 7) ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}`;
  const startsLater = !!g.starts_on && g.starts_on > today;
  // What's lined up for after, and when it starts (0049).
  const next = g.next_program_id && g.next_starts_on ? c.programs.find((p) => p.id === g.next_program_id) : undefined;
  // Nothing to follow: no program, or one that's over.
  const needsProgram = !g.archived && !n && !startsLater;
  const PICK = 'font-semibold text-on-surface underline underline-offset-4';
  // When its program runs, first day to last: "Nov 9 – Dec 20". Which week
  // it's on is in At home this week, so this row adds the dates, not that.
  const dates = program && g.starts_on
    ? `${shortDate(g.starts_on)} – ${shortDate(addDays(mondayOf(g.starts_on), program.weeks * 7 - 1))}` : null;

  // Everyone behind on what was set, amber and red. A Nudge on every one of
  // those rows was a column of pills: red rows keep theirs, and the header's
  // Nudge all (or Nudge, for one amber) reaches the rest. Picking its next
  // program is the filled button when that's due; one at a time.
  const behind = g.archived ? [] : training.filter((p) => !p.progress.nothingSet && p.progress.status !== 'good');
  const LOUD = `${ending?.ended ? 'btn-ghost' : 'btn-primary'} btn-sm pressable`;
  const nudgeAll = behind.length > 1
    ? <NudgeAll people={behind.map((p) => ({ id: p.user_id, name: p.name, body: nudgeDraft(p.first, p.progress, p.next), nudged: nudged.lines.get(p.user_id), fresh: nudged.fresh.has(p.user_id) }))} className={LOUD} />
    : behind.length && behind[0].progress.status === 'warn'
      ? <NoteButton to={behind[0].user_id} kind="nudge" className={LOUD}>Nudge {behind[0].first}</NoteButton>
      : null;
  // A word, not a pill: a column of pills read as one more set of buttons.
  const NUDGE = 'inline-flex min-h-11 shrink-0 items-center px-2 text-body-sm font-semibold text-on-surface underline underline-offset-4 hover:decoration-2';

  const batches = new Map<string, { id: string; user_id: string; name: string; weekday: number }[]>();
  for (const r of (pushedRaw ?? []) as { id: string; user_id: string; name: string; weekday: number; created_at: string }[])
    batches.set(r.created_at, [...(batches.get(r.created_at) ?? []), r]);
  const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const pushed = [...batches.entries()].map(([key, rows]) => {
    // The day most of them have it on: one moved by hand doesn't change it.
    const count = new Map<number, number>();
    for (const r of rows) count.set(r.weekday, (count.get(r.weekday) ?? 0) + 1);
    const day = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const done = rows.filter((r) => players.find((p) => p.user_id === r.user_id)?.week.some((i) => i.key === `c:${r.id}` && i.done)).length;
    return { key, name: rows[0].name, day: DAY[day], ids: rows.map((r) => r.id), players: rows.length, done };
  });
  // "Add to this week" starts the day after they meet, while that's to
  // come; else the first day left that's free for the most of them.
  const addDay = groupAddDay(weekdayOf(today), g.meets_weekday, training.map((p) => ({
    taken: p.week.filter((i) => i.kind !== 'addon').map((i) => i.weekday),
    games: teamDays(c.schedules.find((x) => x.user_id === p.user_id)).games,
  })));

  // This group stays on the list even when finished: Send a note here is to it,
  // and without it the note fell back to Everyone.
  const noteGroups = c.groups.filter((x) => !x.archived || x.id === g.id).map((x) => ({
    id: x.id, name: x.name,
    members: c.memberships.filter((m) => m.group_id === x.id && players.some((p) => p.user_id === m.user_id)).map((m) => m.user_id),
  }));

  return (
    <NoteProvider players={players.map((p) => ({ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, p.progress, p.next) }))} groups={noteGroups}>
    <div className="animate-pop">
      <PageHead back={{ href: '/coach/groups', label: 'Groups' }}
                title={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{g.name}{g.archived && <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-caption font-semibold text-on-surface-variant">Finished</span>}</span>}
                action={!!members.length && <><NoteButton group={g.id} className="btn-ghost btn-sm pressable">Send a note</NoteButton>{nudgeAll}</>} actionRow>
        {[when && `Meets ${when}`, `${members.length} ${members.length === 1 ? 'player' : 'players'}`,
          !g.archived && !!training.length && `${onTrack} of ${training.length} on track`].filter(Boolean).join(' · ')}
        {ending && (
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span role="status"><b className="font-semibold text-on-surface">{ending.short}.</b>{!ending.ended && !ending.href && ` ${PICK_LATER}`}</span>
            {ending.href && <PickProgram className={`${ending.ended ? 'btn-primary' : 'btn-ghost'} btn-sm pressable`}>Pick what&rsquo;s next</PickProgram>}
          </span>
        )}
      </PageHead>
     <div className="flex flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)] xl:gap-x-10">
     <div className="contents xl:block xl:min-w-0">

      <section className="order-2 mt-8 xl:order-none">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="h-card text-display-sm">This week</h2>
          <p className="text-body text-on-surface-variant">{range}</p>
        </div>
        <div className="card mt-4 overflow-hidden">
          <GroupMembers groupId={g.id} groupName={g.name}
            rows={members.map((p) => {
              const out = off(p.user_id);
              const detail = detailOf(p.progress);
              return {
                userId: p.user_id, name: p.name, faded: out,
                body: (
                  <Link key="body" href={`/coach/players/${p.user_id}`} className="group flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={p.name} soft className="size-10 text-body-lg" />
                    <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-lg font-bold text-on-surface group-hover:underline group-hover:underline-offset-4">{p.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-on-surface-variant">
                      {out ? <InactiveTag /> : <><StatusTag status={p.progress.nothingSet ? 'none' : p.progress.status}>{p.progress.reason}</StatusTag>{detail && <span>{detail}</span>}</>}
                    </span>
                    {!out && nudged.lines.has(p.user_id) && <span className="mt-1 block text-body-sm text-on-surface-variant">{nudged.lines.get(p.user_id)}</span>}
                    {!out && onCustom.has(p.user_id) && <span className="mt-1 block text-body-sm text-on-surface-variant">{CUSTOM_NOTE}</span>}
                    </span>
                  </Link>
                ),
                // Red only: never on nothing set (the trainer's to fix) or inactive.
                action: !out && !g.archived && !p.progress.nothingSet && p.progress.status === 'bad'
                  ? <NoteButton key="action" to={p.user_id} kind="nudge" className={NUDGE}>Nudge<span className="sr-only"> {p.name}</span></NoteButton>
                  : null,
              };
            })}
            empty={!g.archived && <p className="px-4 py-4 text-body text-on-surface-variant">No one in it yet. Add players below, and they get its program&rsquo;s sessions from their next one.</p>}
            foot={g.archived ? <p className="py-2.5 text-body text-on-surface-variant">Finished, so no one gets its sessions. Bring it back under Group details to change who&rsquo;s in it.</p>
              : !players.length ? <p className="py-2.5 text-body text-on-surface-variant">No players yet. <Link href="/coach" className="font-semibold text-on-surface underline underline-offset-4">Invite them from Players</Link>.</p>
              : undefined}
            people={g.archived ? [] : others.map((p) => {
              const elsewhere = c.groups.filter((x) => !x.archived
                && c.memberships.some((m) => m.group_id === x.id && m.user_id === p.user_id)).map((x) => x.name);
              const detail = [off(p.user_id) ? 'Inactive' : '', elsewhere.length ? `In ${elsewhere.join(', ')}` : 'Not in a group', onCustom.has(p.user_id) ? 'on built weeks' : '']
                .filter(Boolean).join(' · ');
              return { userId: p.user_id, name: p.name, detail, free: !elsewhere.length && !off(p.user_id) };
            })} />
        </div>
      </section>
     </div>

     {/* Beside the week on a laptop, under it on a phone. */}
     <aside className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3 xl:pt-8">
      <section className="card order-3 mt-10 p-5 xl:order-none xl:mt-0">
        <h2 className="h-card">At home this week</h2>
        <p className="mt-0.5 text-body-sm leading-snug text-on-surface-variant">
          {g.archived ? 'Finished, so no one gets its sessions.'
            : !program ? <>{pushed.length ? 'No program yet.' : 'No program yet, so players get nothing at home.'} <PickProgram className={PICK}>Choose one</PickProgram></>
            : n ? `${program.name} · Week ${n} of ${program.weeks}${next && n === program.weeks ? `. Then ${next.name}, from ${shortDate(g.next_starts_on!)}` : ''}`
            : startsLater ? `${program.name} starts ${shortDate(g.starts_on!)}`
            : <>{program.name} has ended.{!ending && <> <PickProgram className={PICK}>Choose another</PickProgram></>}</>}
        </p>
        {!!homework.length && (
          <ul className="mt-3 divide-y divide-hairline border-t border-outline-variant">
            {homework.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-2.5 text-body">
                <span className="min-w-0 truncate font-semibold text-on-surface">{s.name}</span>
                <span className="shrink-0 text-body-sm text-on-surface-variant">{s.drill_ids.length} {s.drill_ids.length === 1 ? 'drill' : 'drills'}</span>
              </li>
            ))}
          </ul>
        )}
        {/* No link into the program from here: its sessions are every group's
            on it, not this one's, and a "Change week 1" link read as this group's. */}
        {!!pushed.length && <AddedThisWeek groupId={g.id} groupName={g.name} items={pushed} />}
        {!g.archived && !!members.length && (
          <div className="mt-3 border-t border-outline-variant pt-3">
            <AddToThisWeek to={{ groupId: g.id, name: g.name }} library={c.libraryReady ? c.library : []} drills={c.drills}
              today={weekdayOf(today)} day={addDay} />
          </div>
        )}
      </section>

      <div className="order-4 mt-3 xl:order-none xl:mt-0">
        <GroupDetails key={[g.name, g.program_id, g.meets_weekday, g.meets_time, g.starts_on, g.next_program_id, g.next_starts_on, g.archived].join('|')}
          group={g} programs={c.programs} today={today} canLineUp={c.canLineUp} pick={pick && (needsProgram || !!ending?.href)}
          // Only what the page doesn't say above: the program is in At home
          // this week unless it's finished, and the day is in the header line.
          lines={[
            ...(!program || g.archived || !dates ? [{ label: 'Program', value: program ? program.name : 'None yet' }] : []),
            ...(when ? [] : [{ label: 'Meets', value: 'No set day' }]),
            ...(dates ? [{ label: 'Dates', value: dates }] : []),
            ...(next && !g.archived ? [{ label: 'Then', value: `${next.name}, from ${shortDate(g.next_starts_on!)}` }] : []),
          ]} />
      </div>
     </aside>
     </div>
    </div>
    </NoteProvider>
  );
}
