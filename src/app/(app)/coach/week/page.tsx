import Link from 'next/link';
import { InactiveTag, WEEK_TONE } from '@/components/coach/StatusTag';
import { rosterMarks } from '@/lib/membership-server';
import { GroupFilter } from '@/components/coach/GroupFilter';
import { GroupGone } from '@/components/coach/GroupGone';
import { staffOnly } from '@/components/coach/Gate';
import { PlayersHead } from '@/components/coach/PlayersHead';
import { NoteProvider } from '@/components/coach/NoteDialog';
import { NudgeAll } from '@/components/coach/NudgeAll';
import { nudgeDraft } from '@/lib/nudge';
import { loadNudged } from '@/lib/nudged-server';
import { StatusDot } from '@/components/coach/WeekDots';
import { loadContent } from '@/lib/academy-data';
import { setItems, teamDays } from '@/lib/academy-week';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { Empty } from '@/components/coach/Empty';
import { addDays, byAttention, detailOf, localDate, mondayOf, trainedCount, weekdayOf } from '@/lib/progress';

export const metadata = { title: 'This week', robots: { index: false } };

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPOKEN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const monthDay = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
/** "Dec 7 – 13", or "Dec 29 – Jan 4" across a month. */
const weekRange = (monday: string) => {
  const sunday = addDays(monday, 6);
  return `${monthDay(monday)} – ${monday.slice(0, 7) === sunday.slice(0, 7) ? Number(sunday.slice(8)) : monthDay(sunday)}`;
};
const NO_DAYS = 'Their sessions are spread through the week until they say. They’re asked on their home screen.';

/**
 * Everyone's week on one screen: players down the side, days across. On a
 * phone seven columns don't fit, so each player is a card with their
 * sessions listed under their name, in words. Nothing here is set by hand.
 * Each player's sessions sit where the app put them, around the club and
 * game days they told it, or where they moved them. The trainer reads it;
 * they don't keep it up to date.
 *
 * Kept quiet on purpose: the finished sessions are the only filled shapes; a missed one is a dashed
 * outline, and the dot by the name says who needs a look. Practice,
 * games and days with the trainer are a word in grey, today is the one
 * tinted column, and rows are split by a hairline, not boxed.
 */
export default async function WeekPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const gate = await staffOnly('/coach/week');
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const { group } = await searchParams;
  // One round: the players are handed the content's promise.
  const contentP = loadContent(db, academy);
  const [content, { players: all, error }, { marks }, { data: invite }, nudged] = await Promise.all([
    contentP, loadPlayers(db, academy, { content: contentP }), rosterMarks(db, academy.id),
    db.from('academy_invites').select('code').eq('academy_id', academy.id).eq('role', 'player').maybeSingle(),
    loadNudged(db, academy),
  ]);
  if (error) return <LoadFailed title="This week" path="/coach/week" />;
  // Inactive (switched off, or free days over with nothing paying), as on
  // the list: last, faded, and without a week, since they can't open it.
  const off = (id: string) => marks.get(id)?.canTrain === false;
  all.sort((a, b) => Number(off(a.user_id)) - Number(off(b.user_id)) || byAttention(a, b));
  const groups = content.groups.filter((g) => !g.archived);
  const inGroup = groups.find((g) => g.id === group);
  const players = inGroup
    ? all.filter((p) => content.memberships.some((m) => m.group_id === inGroup.id && m.user_id === p.user_id))
    : all;
  const date = localDate(new Date(), academy.timeZone);
  const today = weekdayOf(date);
  const monday = mondayOf(date);
  // Players who haven't said their soccer days: said on their own row, where it matters.
  const noDays = new Set(players.filter((p) => !off(p.user_id) && !content.schedules.some((s) => s.user_id === p.user_id)).map((p) => p.user_id));
  // Only what was set can be missed: a "just for you" drill or an extra isn't due.
  const missed = (it: (typeof players)[number]['week'][number]) => !it.done && it.weekday < today && setItems([it]).length > 0;
  const count = (p: (typeof players)[number]) =>
    p.progress.nothingSet ? 'Nothing set' : p.progress.hasPlan ? `${p.progress.done} of ${p.progress.planned} done` : detailOf(p.progress) ?? 'Nothing set';
  // Nothing set: a grey dot, the trainer's to fix, not the player's.
  const dot = (p: (typeof players)[number]) => (p.progress.nothingSet ? 'none' as const : p.progress.status);

  // As on the list: Nudge all goes to those behind on what was set (the
  // line's action), a note to anyone who can open the app.
  const training = players.filter((p) => !off(p.user_id));
  const behind = training.filter((p) => !p.progress.nothingSet && p.progress.status !== 'good');
  const { trained, when } = trainedCount(training.map((p) => p.progress));
  const reach = all.filter((p) => !off(p.user_id));
  const notePlayers = reach.map((p) => ({ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, p.progress, p.next) }));
  const noteGroups = groups.map((g) => ({
    id: g.id, name: g.name,
    members: content.memberships.filter((m) => m.group_id === g.id && reach.some((p) => p.user_id === m.user_id)).map((m) => m.user_id),
  }));

  return (
    <NoteProvider players={notePlayers} groups={noteGroups}>
    <div className="animate-pop">
      <PlayersHead on="/coach/week" group={inGroup?.id} listed={!!players.length} anyone={!!all.length}
                   invite={invite?.code ? `/join/${invite.code}` : null}>
        <b className="font-semibold text-on-surface">{weekRange(monday)}.</b>
        {!!training.length && <> {trained} of {training.length} trained {when === 'this week' ? 'so far' : when}.</>}
        {behind.length > 1 && <> <NudgeAll people={behind.map((p) => ({ id: p.user_id, name: p.name, body: nudgeDraft(p.first, p.progress, p.next), nudged: nudged.lines.get(p.user_id), fresh: nudged.fresh.has(p.user_id) }))}
          className="text-tap -my-3 font-semibold text-on-surface underline underline-offset-4" /></>}
      </PlayersHead>

      {/* The same filter as the list, a select past five groups. No search here. */}
      {!!groups.length && (
        <div className="mt-5">
          <GroupFilter path="/coach/week" groups={groups.map((g) => ({ id: g.id, name: g.name }))} on={inGroup?.id} />
        </div>
      )}
      <GroupGone group={group} groups={content.groups} />

      {!players.length ? (
        <div className="mt-6">
          {inGroup
            ? <Empty title={`No one in ${inGroup.name} yet`}>
                <Link href={`/coach/groups/${inGroup.id}`} className="font-semibold text-on-surface underline underline-offset-4">Add players to the group</Link> and their week shows here.
              </Empty>
            : <Empty title="No players yet">
                Once players join, their week shows here, day by day.
              </Empty>}
        </div>
      ) : <>
      {/* Phone: a card a player, their sessions in the order of the week.
          Practice, game and with-you days aren't listed: there's nothing on
          them to do. Only done and missed are marked; the rest are to do. */}
      <ul className="mt-5 space-y-2.5 lg:hidden">
        {players.map((p) => {
          const items = [...p.week].sort((a, b) => a.weekday - b.weekday);
          if (off(p.user_id)) return (
            <li key={p.user_id} className="card p-4 opacity-60">
              <Link href={`/coach/players/${p.user_id}`} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-body-lg font-bold text-on-surface">{p.name}</span>
                <InactiveTag />
              </Link>
            </li>
          );
          return (
            <li key={p.user_id} className="card p-4">
              <Link href={`/coach/players/${p.user_id}`} className="-my-2.5 flex min-h-11 items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-body-lg font-bold text-on-surface">
                  <StatusDot status={dot(p)} /><span className="truncate">{p.name}</span>
                </span>
                <span className="shrink-0 text-body-sm text-on-surface-variant">{count(p)}</span>
              </Link>
              {noDays.has(p.user_id) && <p className="mt-0.5 pl-[18px] text-caption text-on-surface-variant" title={NO_DAYS}>No soccer days yet</p>}
              {items.length ? (
                <ul className="mt-2 divide-y divide-hairline">
                  {items.map((it) => (
                    <li key={it.key} className="flex items-baseline gap-3 py-2 text-body">
                      <span className={`w-9 shrink-0 text-body-sm ${it.weekday === today ? 'font-bold text-on-surface' : 'font-semibold text-on-surface-variant'}`}>{DAYS[it.weekday]}</span>
                      <span className="min-w-0 flex-1 text-on-surface">{it.title}</span>
                      {it.done ? <span className="shrink-0 text-body-sm font-semibold text-on-surface"><span aria-hidden="true">✓ </span>Done</span>
                        : missed(it) ? <span className={`shrink-0 rounded-full border px-2.5 text-caption font-semibold leading-5 ${WEEK_TONE.missed}`}>Missed</span>
                        : null}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-body-sm text-on-surface-variant">Nothing to do this week.</p>}
            </li>
          );
        })}
      </ul>

      {/* Laptop: seven days fit from a 1024px screen up (the name column
          narrows there). */}
      <div className="card mt-5 hidden overflow-hidden lg:block">
        <table className="w-full table-fixed border-collapse text-left text-body-sm">
          <colgroup><col className="w-36 xl:w-48" />{DAYS.map((d) => <col key={d} />)}</colgroup>
          <thead>
            <tr className="border-b border-outline-variant">
              <th scope="col" className="px-4 py-3 text-caption font-semibold text-on-surface-variant">Player</th>
              {DAYS.map((d, i) => (
                <th key={d} scope="col" className={`px-1.5 py-2.5 ${i === today ? 'bg-surface-container-low' : ''}`}>
                  <span className={`inline-flex items-baseline gap-1 rounded-full px-2 py-0.5 text-caption ${i === today ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}`}>
                    <span className="sr-only">{SPOKEN[i]}</span><span aria-hidden="true" className="font-semibold">{d}</span>
                    <span>{Number(addDays(monday, i).slice(8))}</span>
                    {i === today && <span className="sr-only">, today</span>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {players.map((p) => {
              const s = teamDays(content.schedules.find((x) => x.user_id === p.user_id));
              const meets = new Set(content.groups.filter((g) => !g.archived && g.meets_weekday !== null
                && content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id)).map((g) => g.meets_weekday as number));
              if (off(p.user_id)) return (
                <tr key={p.user_id} className="align-top opacity-60">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link href={`/coach/players/${p.user_id}`} className="block truncate font-bold text-on-surface hover:underline">{p.name}</Link>
                    <span className="mt-1 block"><InactiveTag /></span>
                  </th>
                  {DAYS.map((_, d) => <td key={d} className={d === today ? 'bg-surface-container-low' : ''} />)}
                </tr>
              );
              return (
                <tr key={p.user_id} className="align-top">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link href={`/coach/players/${p.user_id}`} className="flex items-center gap-2 font-bold text-on-surface hover:underline">
                      <StatusDot status={dot(p)} /><span className="truncate">{p.name}</span>
                    </Link>
                    <span className="mt-0.5 block pl-[18px] text-caption text-on-surface-variant">{count(p)}</span>
                    {noDays.has(p.user_id) && <span className="block pl-[18px] text-caption text-on-surface-variant" title={NO_DAYS}>No soccer days yet</span>}
                  </th>
                  {DAYS.map((_, d) => {
                    const items = p.week.filter((w) => w.weekday === d);
                    // A day with their trainer is "With you": it's the trainer reading this.
                    const tag = s.games.includes(d) ? 'Game' : s.trainer.includes(d) ? 'With you' : s.practice.includes(d) ? 'Practice' : meets.has(d) ? 'With you' : null;
                    return (
                      <td key={d} className={`px-1 py-2.5 xl:px-1.5 ${d === today ? 'bg-surface-container-low' : ''}`}>
                        {tag && <span className="block px-1 py-1 text-caption text-on-surface-variant">{tag}</span>}
                        {items.map((it) => {
                          const late = missed(it);
                          return (
                            <span key={it.key} title={`${it.title} · ${it.minutes} min${it.moved ? ' · moved by player' : ''}`}
                                  className={`mb-1 line-clamp-3 break-words rounded-small border px-1.5 py-1 text-caption xl:px-2 font-semibold leading-snug
                                    ${it.done ? WEEK_TONE.done : late ? WEEK_TONE.missed : WEEK_TONE.todo}`}>
                              {it.done && <span aria-hidden="true">✓ </span>}
                              {/* The mark and the border carry these by sight; say them too. */}
                              <span className="sr-only">{it.done ? 'Done: ' : late ? 'Missed: ' : ''}</span>
                              {it.title}{it.moved && <><span aria-hidden="true"> ↷</span><span className="sr-only"> (moved by player)</span></>}
                            </span>
                          );
                        })}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* The legend is the table's: the cards say done and missed in words. */}
      <p className="mt-3 hidden flex-wrap justify-end gap-x-5 gap-y-1 text-caption text-on-surface-variant lg:flex">
        <span><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-extra-small border align-middle ${WEEK_TONE.todo}`} />To do</span>
        <span><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-extra-small border align-middle ${WEEK_TONE.done}`} />Done</span>
        <span><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-extra-small border align-middle ${WEEK_TONE.missed}`} />Missed</span>
        <span>↷ Moved by the player</span>
      </p>
      </>}
    </div>
    </NoteProvider>
  );
}
