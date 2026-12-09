import Link from 'next/link';
import { shortDate } from '@/lib/dates';
import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { AddPlayers, GroupDetails, RemoveMember } from '@/components/coach/GroupParts';
import { NoteButton, NoteProvider } from '@/components/coach/NoteDialog';
import { InactiveTag, StatusTag } from '@/components/coach/StatusTag';
import { loadContent } from '@/lib/academy-data';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { meetingLabel, programWeek, sessionsForWeek } from '@/lib/academy-week';
import { addDays, detailOf, localDate, byAttention, mondayOf } from '@/lib/progress';
import { PageHead } from '@/components/coach/PageHead';
import { rosterMarks } from '@/lib/membership-server';
import { nudgeDraft } from '@/lib/nudge';

export const metadata = { title: 'Group', robots: { index: false } };

/**
 * One group, around what a trainer comes to it for:
 *
 *   - This week: everyone in it, who's on track and who's behind, with Nudge
 *     beside the ones behind and a way out on each row. Adding is at the
 *     foot of that list, by finding a player, not ticking a page of names.
 *   - Beside it, what the group does at home this week (its program's
 *     sessions), and the group's details, a line each, with Edit.
 *
 * Inactive players (switched off, or nothing paying) sit last and faded, as
 * they do on the player list: "Hasn't started" in red beside someone who
 * can't open their training was noise.
 */
export default async function GroupPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const gate = await staffOnly(`/coach/groups/${id}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const [c, { players, error }, { marks }] = await Promise.all([loadContent(db, academy.id), loadPlayers(db, academy), rosterMarks(db, academy.id)]);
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
  const onTrack = training.filter((p) => p.progress.status === 'good').length;
  const others = players.filter((p) => !ids.has(p.user_id)).sort((a, b) => a.name.localeCompare(b.name));
  const when = meetingLabel(g);
  // A week built for a player replaces their programs, this group's included.
  const monday = mondayOf(today);
  const onCustom = new Set(c.custom.filter((x) => x.week_of === monday && x.made_by !== 'player').map((x) => x.user_id));
  const CUSTOM_NOTE = 'On weeks built for them, so this group’s sessions aren’t in their week';
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(Date.parse(d)));
  const sunday = addDays(monday, 6);
  const range = `${fmt(monday, { month: 'short', day: 'numeric' })} – ${fmt(sunday, monday.slice(5, 7) === sunday.slice(5, 7) ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}`;
  const startsLater = !!g.starts_on && g.starts_on > today;

  // This group stays on the list even when finished: Send a note here is to it,
  // and without it the note fell back to Everyone.
  const noteGroups = c.groups.filter((x) => !x.archived || x.id === g.id).map((x) => ({
    id: x.id, name: x.name,
    members: c.memberships.filter((m) => m.group_id === x.id && players.some((p) => p.user_id === m.user_id)).map((m) => m.user_id),
  }));

  return (
    <NoteProvider players={players.map((p) => ({ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, p.progress) }))} groups={noteGroups}>
    <div className="animate-pop flex flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)] xl:gap-x-10">
     <div className="contents xl:block xl:min-w-0">
      <PageHead back={{ href: '/coach/groups', label: 'Groups' }}
                title={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{g.name}{g.archived && <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-caption font-semibold text-on-surface-variant">Finished</span>}</span>}
                action={!!members.length && <NoteButton group={g.id} className="btn-ghost btn-sm pressable">Send a note</NoteButton>}>
        {[when && `Meets ${when}`, `${members.length} ${members.length === 1 ? 'player' : 'players'}`].filter(Boolean).join(' · ')}
      </PageHead>

      <section className="order-2 mt-8 xl:order-none">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="h-card text-display-sm">This week</h2>
          <p className="text-body text-on-surface-variant">
            {range}{!!training.length && ` · ${onTrack} of ${training.length} on track`}
          </p>
        </div>
        <div className="card mt-4 overflow-hidden">
          {members.length ? (
            <ul className="divide-y divide-outline-variant">
              {members.map((p) => {
                const out = off(p.user_id);
                const detail = detailOf(p.progress);
                return (
                  <li key={p.user_id} className={`flex items-center justify-between gap-3 px-4 py-3 ${out ? 'opacity-60' : ''}`}>
                    <Link href={`/coach/players/${p.user_id}`} className="group min-w-0 flex-1">
                      <span className="block truncate text-body-lg font-bold text-on-surface group-hover:underline group-hover:underline-offset-4">{p.name}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-on-surface-variant">
                        {out ? <InactiveTag /> : <><StatusTag status={p.progress.status}>{p.progress.reason}</StatusTag>{detail && <span>{detail}</span>}</>}
                      </span>
                      {!out && onCustom.has(p.user_id) && <span className="mt-1 block text-body-sm text-on-surface-variant">{CUSTOM_NOTE}</span>}
                    </Link>
                    {!out && !g.archived && p.progress.status !== 'good' && (
                      <NoteButton to={p.user_id} kind="nudge" className="btn-ghost btn-sm pressable shrink-0">Nudge</NoteButton>
                    )}
                    {!g.archived && <RemoveMember groupId={g.id} groupName={g.name} userId={p.user_id} name={p.name} />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-4 text-body text-on-surface-variant">No one in it yet. Add players below, and they get its program&rsquo;s sessions from their next one.</p>
          )}
          <div className="border-t border-outline-variant px-4 py-3">
            {g.archived ? (
              <p className="text-body text-on-surface-variant">Finished, so no one gets its sessions. Bring it back under Group details to change who&rsquo;s in it.</p>
            ) : players.length ? (
              <AddPlayers groupId={g.id} groupName={g.name} startOpen={!members.length} people={others.map((p) => {
                const elsewhere = c.groups.filter((x) => !x.archived
                  && c.memberships.some((m) => m.group_id === x.id && m.user_id === p.user_id)).map((x) => x.name);
                const detail = [off(p.user_id) ? 'Inactive' : '', elsewhere.length ? `In ${elsewhere.join(', ')}` : 'Not in a group', onCustom.has(p.user_id) ? 'on weeks built for them' : '']
                  .filter(Boolean).join(' · ');
                return { userId: p.user_id, name: p.name, detail, free: !elsewhere.length && !off(p.user_id) };
              })} />
            ) : (
              <p className="text-body text-on-surface-variant">No players in the academy yet. <Link href="/coach/team" className="font-semibold text-on-surface underline underline-offset-4">Invite them from Settings</Link>.</p>
            )}
          </div>
        </div>
      </section>
     </div>

     {/* Beside the week on a laptop, under it on a phone. */}
     <aside className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3 xl:pt-[68px]">
      <section className="card order-3 mt-10 p-5 xl:order-none xl:mt-0">
        <h2 className="h-card">At home this week</h2>
        <p className="mt-0.5 text-body-sm leading-snug text-on-surface-variant">
          {g.archived ? 'Finished, so no one gets its sessions.'
            : !program ? 'No program yet, so players get nothing at home. Choose one under Group details.'
            : n ? `${program.name} · Week ${n} of ${program.weeks}`
            : startsLater ? `${program.name} starts ${shortDate(g.starts_on!)}`
            : `${program.name} has ended. Choose another under Group details.`}
        </p>
        {!!homework.length && (
          <ul className="mt-3 divide-y divide-outline-variant border-t border-outline-variant">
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
      </section>

      <div className="order-4 mt-3 xl:order-none xl:mt-0">
        <GroupDetails key={[g.name, g.program_id, g.meets_weekday, g.meets_time, g.starts_on, g.archived].join('|')}
          group={g} programs={c.programs} today={today}
          lines={[
            { label: 'Program', value: program ? program.name : 'None yet' },
            { label: 'Meets', value: when ?? 'No set day' },
            { label: 'Week 1', value: g.starts_on ? `${startsLater ? 'Starts' : 'Started'} ${shortDate(g.starts_on)}` : '—' },
          ]} />
      </div>
     </aside>
    </div>
    </NoteProvider>
  );
}
