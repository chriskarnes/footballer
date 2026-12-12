import { positionName } from '@/lib/positions';
import { PlayerMenu } from '@/components/coach/PlayerMenu';
import { InactiveTag, StatusTag } from '@/components/coach/StatusTag';
import { Avatar } from '@/components/Avatar';
import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { addDays, localDate, mondayOf, sinceLabel, weekdayOf } from '@/lib/progress';
import { loadCompletions, loadContent, targetFor } from '@/lib/academy-data';
import { PlayerPlan } from '@/components/coach/PlayerPlan';
import { ProgramSetup, SoccerRow } from '@/components/coach/PlayerTraining';
import { AddToThisWeek } from '@/components/coach/AddToThisWeek';
import { soccerLabel } from '@/lib/soccer-days';
import { firstFreeDay, isBuilt, programWeek, teamDays } from '@/lib/academy-week';
import { NoteButton, NoteProvider } from '@/components/coach/NoteDialog';
import { nudgeDraft } from '@/lib/nudge';
import { PageHead } from '@/components/coach/PageHead';
import { TESTS, fmtTest } from '@/lib/speed';
import { shortDate } from '@/lib/dates';
// The bands the profile form offers (ProfileSetup).
import { AGE_LABEL as AGE } from '@/lib/positions';
import { rosterMarks } from '@/lib/membership-server';
import { membershipLine } from '@/lib/membership';
import { PlayerStatus } from '@/components/coach/PlayerStatus';
import { shortDate as markDay } from '@/lib/dates';

export const metadata = { title: 'Player', robots: { index: false } };


/**
 * One player, for the trainer: how they're doing, their week and what's on
 * top of it, and every note they've been sent — with whether they've read it.
 *
 * On a laptop it's two columns: their week on the left, under headings of
 * its own, and how they're doing on the right, in cards. On a phone it's
 * one, and how they're doing comes first (progress, then what they last
 * did), since that's what a trainer opens a player to see; their week
 * follows, ruled off. It's one tree either way: below xl the two columns
 * dissolve (`contents`) and each part takes its place by `order`.
 */
export default async function PlayerPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const gate = await staffOnly(`/coach/players/${id}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;

  const content = await loadContent(db, academy.id);
  const [{ players, error }, { data: notes }, { data: runsRaw }, { data: speedRaw }] = await Promise.all([
    loadPlayers(db, academy, { player: id, days: 120, content }),
    db.from('note_recipients')
      .select('seen_at, notes!inner(id, body, kind, author_name, created_at, academy_id)')
      .eq('user_id', id).eq('notes.academy_id', academy.id),
    // This fortnight's finished trainer sessions, with how they felt.
    loadCompletions(db, academy.id, new Date(Date.now() - 15 * 86400000).toISOString(), id),
    // Their Speed test days, from their account (0024). Before that, nothing.
    db.rpc('academy_player_speed_tests', { p_academy: academy.id, p_player: id }).then((r) => r, () => ({ data: null })),
  ]);
  const tests = (Array.isArray(speedRaw) ? speedRaw : []) as { date: string; values: Record<string, number> }[];
  const runs: Record<string, { feel: 'easy' | 'right' | 'hard' | null }> = {};
  for (const r of ((runsRaw ?? []) as { user_id: string; source: string; source_ref: string | null; feel?: 'easy' | 'right' | 'hard' | null }[]))
    if (r.user_id === id && r.source === 'academy' && r.source_ref) runs[r.source_ref] = { feel: r.feel ?? runs[r.source_ref]?.feel ?? null };
  if (error) return <LoadFailed title="Player" path={`/coach/players/${id}`} back={{ href: '/coach', label: 'Players' }} />;
  const p = players[0];
  if (!p) notFound();
  const { terms, marks } = await rosterMarks(db, academy.id);
  const mark = marks.get(p.user_id);
  const pr = p.progress;
  const soccer = content.schedules.find((x) => x.user_id === p.user_id);
  const tz = academy.timeZone;
  const max = Math.max(1, ...pr.weeks.map((w) => Math.max(w.done, w.planned ?? 0)));
  const sentNotes = ((notes ?? []) as unknown as { seen_at: string | null; notes: { id: string; body: string; kind: string; author_name: string; created_at: string } }[])
    .sort((a, b) => b.notes.created_at.localeCompare(a.notes.created_at));
  const about = [p.positions?.map(positionName).join(', '), p.age_band && (AGE[p.age_band] ?? p.age_band)].filter(Boolean).join(' · ');
  const status = terms && mark && (
    <PlayerStatus first={p.first} active={mark.active} locked={mark.active && !mark.canTrain} mode={terms.mode}
      paid={!!mark.paidMarkedAt} paidOn={mark.paidMarkedAt ? markDay(localDate(mark.paidMarkedAt, tz)) : null}
      line={terms.mode === 'players_pay' && mark.active ? membershipLineFor(terms, mark) : null} label={mark.label} />
  );

  return (
    <NoteProvider only players={[{ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, pr) }]}>
    <div className="animate-pop flex flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)] xl:gap-x-10">
     <div className="contents xl:block xl:min-w-0">
      <PageHead back={{ href: '/coach', label: 'Players' }}
                title={<span className="flex items-center gap-3.5"><Avatar name={p.name} className="h-12 w-12 text-title" /><span className="min-w-0">{p.name}</span></span>}
                action={<>
                  <NoteButton to={p.user_id} className="btn-ghost btn-sm pressable">Send a note</NoteButton>
                  {pr.status !== 'good' && mark?.canTrain !== false && <NoteButton to={p.user_id} kind="nudge" className="btn-primary btn-sm pressable">Nudge</NoteButton>}
                  <PlayerMenu userId={p.user_id} first={p.first} active={mark?.active !== false} mode={terms?.mode ?? null} paid={!!mark?.paidMarkedAt} />
                </>}>
        {/* Who they are and where they stand, in one line of tags and one of words. */}
        <span className="flex flex-wrap items-center gap-1.5">
          {/* Switched off or not paying, they can't train: "Missed 2 sessions" beside Inactive was noise.
              Which of the two is said under Membership. */}
          {/* Nothing set is the trainer's to fix: grey, not the green of on track. */}
          {mark?.canTrain !== false && <StatusTag status={pr.nothingSet ? 'none' : pr.status}>{pr.reason}</StatusTag>}
          {mark && !mark.canTrain && <InactiveTag />}
          {/* Paying is a line under Membership; one that needs seeing to stays up here. */}
          {mark?.canTrain && mark.attention && <span className="inline-block rounded-full border border-on-surface px-2.5 py-0.5 text-caption font-semibold text-on-surface">{mark.label}</span>}
          {p.groups.map((g) => <span key={g} className="inline-block rounded-full bg-surface-container-high px-2.5 py-0.5 text-caption font-semibold text-on-surface-variant">{g}</span>)}
        </span>
        <span className="mt-2 block">Last trained {sinceLabel(pr.daysSince)}{about && <> · {about}</>}</span>
      </PageHead>

      {content.ready && (() => {
        const t = targetFor(content, p.user_id);
        const today = localDate(new Date(), tz);
        const thisMonday = mondayOf(today);
        const weeks = { this: thisMonday, next: addDays(thisMonday, 7) };
        // The trainer's built sessions; what the player added is in the week
        // as theirs, and what the trainer added on top is apart (0045).
        const mine = content.custom.filter((x) => x.user_id === p.user_id && isBuilt(x));
        // On the day the player sees it: their own move counts.
        const onDay = <T extends { id: string; weekday: number }>(x: T) => ({ ...x, weekday: p.week.find((i) => i.key === `c:${x.id}`)?.weekday ?? x.weekday });
        const thisWeek = mine.filter((x) => x.week_of === weeks.this).map(onDay);
        const nextWeek = mine.filter((x) => x.week_of === weeks.next);
        const added = content.custom.filter((x) => x.user_id === p.user_id && x.made_by === 'added' && x.week_of === weeks.this).map(onDay);
        // "Add to this week" starts on the first day from today with no
        // session and no game.
        const games = teamDays(soccer).games;
        const taken = p.week.filter((i) => i.kind !== 'addon').map((i) => i.weekday);
        // Never chosen: like a program (buildWeek). Built sessions in a week
        // then are the daily job's, from the trainer's drills, because their
        // programs gave nothing; PlayerPlan says so.
        const mode = t.mode ?? 'program';
        // Their programs running or still to start, by name, with the group
        // each comes from (none: their own). A finished one isn't a plan.
        const live = (programId: string | null, startsOn: string | null) => {
          const pr = content.programs.find((x) => x.id === programId);
          return pr && startsOn && (startsOn > today || programWeek(startsOn, pr.weeks, today) !== null) ? { id: pr.id, name: pr.name, startsOn } : null;
        };
        const progs = [
          ...content.groups.filter((g) => !g.archived && content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id))
            .map((g) => ({ program: live(g.program_id, g.starts_on), via: g.name })),
          ...content.playerPrograms.filter((x) => x.user_id === p.user_id)
            .map((x) => ({ program: live(x.program_id, x.starts_on), via: null })),
        ].flatMap((x) => (x.program ? [{ ...x.program, via: x.via }] : []));
        const names = [...new Set(progs.map((x) => x.name))];
        const via = [...new Set(progs.map((x) => x.via).filter((x): x is string => !!x))];
        // Given to them, not through a group: at their own pace, from their own week 1.
        const own = progs.some((x) => !x.via);
        // None started yet: the first day one does.
        const starts = progs.length && progs.every((x) => x.startsOn > today) ? progs.map((x) => x.startsOn).sort()[0] : null;
        // Where they are in it, from this week's first program session ("Foundations · Week 3 of 8").
        const at = p.week.find((i) => i.kind === 'session' && !i.extra)?.from.match(/Week \d+ of \d+$/)?.[0] ?? null;
        // "Attacker’s Edge", then "From U14 Attackers · Week 3 of 8": the
        // program by its name and the group by its own, never "U14 Attackers’s".
        const when = at ?? (starts ? `starts ${shortDate(starts)}` : 'nothing from it this week');
        const from = via.length ? `From ${via.join(' and ')}${own ? ' and on their own' : ''}` : own ? 'On their own' : null;
        const sub = [from, when].filter(Boolean).join(' · ');
        // One program: its name opens its page, where who's on it is listed.
        const one = new Set(progs.map((x) => x.id)).size === 1 ? progs[0].id : null;
        const planLine = names.length
          ? { title: names.join(' and '), sub: sub.charAt(0).toUpperCase() + sub.slice(1), starts, href: one ? `/coach/programs/${one}` : null }
          : null;
        return (
          <div className="order-2 mt-8 xl:order-none">
            <PlayerPlan userId={p.user_id} first={p.first} mode={mode} planLine={planLine}
              week={p.week} monday={thisMonday}
              summary={pr.hasPlan ? `${pr.done} of ${pr.planned} done` : `${pr.done} ${pr.done === 1 ? 'session' : 'sessions'} done`}
              programSetup={
                <ProgramSetup userId={p.user_id} first={p.first}
                  groups={content.groups.filter((g) => !g.archived).map((g) => ({ id: g.id, name: g.name,
                    member: content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id) }))}
                  finished={content.groups.filter((g) => g.archived).length}
                  programs={content.programs}
                  own={content.playerPrograms.filter((x) => x.user_id === p.user_id).map((x) => ({
                    ...x, label: content.programs.find((pr) => pr.id === x.program_id)?.name ?? 'Program' }))} />
              }
              anyPrograms={content.programs.length > 0}
              add={<AddToThisWeek to={{ userId: p.user_id, first: p.first }} library={content.libraryReady ? content.library : []} drills={content.drills}
                today={weekdayOf(today)} day={firstFreeDay(weekdayOf(today), taken, games)} games={games} taken={taken} />}
              target={t} defaults={content.defaults} own={t.own} ownSessions={t.ownSessions} ownMinutes={t.ownMinutes} focus={t.focus}
              drills={content.drills} library={content.libraryReady ? content.library : []} thisWeek={thisWeek} todayWeekday={weekdayOf(today)} nextWeek={nextWeek} added={added} runs={runs}
              busy={{ ...teamDays(soccer),
                meets: content.groups.filter((g) => !g.archived && g.meets_weekday !== null
                  && content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id)).map((g) => g.meets_weekday as number) }} />
          </div>
        );
      })()}
     </div>

     {/* Beside the week on a laptop, under it on a phone: to read, not to act on. */}
     <aside className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3 xl:pt-[68px]">
      {/* Inactive is why the week reads as it does, so it comes first, above
          the week on a phone. Active, it's a line at the foot. */}
      {terms && mark && !mark.canTrain && <div className="order-1 mt-6 xl:order-none xl:mt-0">{status}</div>}

      <section className="card order-3 mt-10 p-5 xl:order-none xl:mt-0">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="h-card">Last four weeks</h2>
          <span className="text-body-sm text-on-surface-variant">
            {pr.streak ? `${pr.streak}${pr.streakAtLeast ? '+' : ''} ${pr.streak === 1 && !pr.streakAtLeast ? 'week' : 'weeks'} in a row` : 'No streak'}
          </span>
        </div>
        <div className="mt-4 flex h-24 gap-3" role="img"
             aria-label={`All training: ${pr.weeks.map((w, i) => `${weekName(i)}: ${w.done} ${w.done === 1 ? 'session' : 'sessions'}`).join(', ')}`}>
          {pr.weeks.map((w, i) => (
            <div key={w.monday} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-caption font-bold text-on-surface">{w.done}</span>
              <div className="relative w-full flex-1">
                <div className={`absolute inset-x-1 bottom-0 rounded-small ${i === 3 ? 'bg-on-surface' : 'bg-surface-container-highest'}`}
                     style={{ height: `${Math.max(4, (w.done / max) * 100)}%` }} />
              </div>
              <span className="text-label-sm text-on-surface-variant">{weekName(i)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card order-4 mt-3 xl:order-none xl:mt-0">
        <h2 className="h-card px-5 pt-5">Recent sessions</h2>
        {p.done.length ? (
          <ul className="mt-2 divide-y divide-outline-variant pb-1.5">
            {p.done.slice(0, 5).map((d, i) => (
              <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-on-surface">{d.title}</span>
                  <span className="text-caption text-on-surface-variant">{dayLabel(d.at, tz)}</span>
                </span>
                <span className="shrink-0 text-body text-on-surface-variant">{Math.round(Number(d.minutes) || 0)} min</span>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 pb-5 pt-1 text-body text-on-surface-variant">Nothing finished yet.</p>}
      </section>

      <section className="card order-5 mt-3 xl:order-none xl:mt-0">
        <h2 className="h-card px-5 pt-5">Notes sent</h2>
        {sentNotes.length ? (
          <ul className="mt-2 divide-y divide-outline-variant pb-1.5">
            {sentNotes.map(({ seen_at, notes: n }) => (
              <li key={n.id} className="px-5 py-3.5">
                <p className="whitespace-pre-line text-body leading-snug text-on-surface">{n.body}</p>
                <p className="mt-1.5 text-caption text-on-surface-variant">
                  {n.author_name} · {dayLabel(n.created_at, tz)} · <b className="text-on-surface">{seen_at ? 'Seen' : 'Not seen yet'}</b>
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 pb-5 pt-1 text-body text-on-surface-variant">No notes yet.</p>}
      </section>

      {!!tests.length && (() => {
        const last = [...tests].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
        return (
          <section className="card order-6 mt-3 p-5 xl:order-none xl:mt-0">
            <h2 className="h-card">Speed tests</h2>
            <p className="mt-1 text-body text-on-surface-variant">
              {tests.length} test {tests.length === 1 ? 'day' : 'days'} · last on {shortDate(last.date)}
            </p>
            <dl className="mt-3 divide-y divide-outline-variant">
              {TESTS.map((t) => {
                const vals = tests.map((e) => e.values?.[t.id]).filter((v): v is number => typeof v === 'number');
                if (!vals.length) return null;
                const best = t.lowerIsBetter ? Math.min(...vals) : Math.max(...vals);
                return (
                  <div key={t.id} className="flex items-baseline justify-between gap-4 py-2">
                    <dt className="text-body text-on-surface">{t.name}</dt>
                    <dd className="text-body font-semibold text-on-surface">
                      {typeof last.values?.[t.id] === 'number' ? `${fmtTest(last.values[t.id], t.unit)} ${t.unit}` : '—'}
                      <span className="ml-2 font-normal text-on-surface-variant">best {fmtTest(best, t.unit)} {t.unit}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })()}

      {/* The rest, a line each: their soccer, and (active) their membership. */}
      <section className="card order-7 mt-3 divide-y divide-outline-variant px-5 xl:order-none xl:mt-0">
        <div className="py-4">
          <SoccerRow userId={p.user_id} first={p.first} days={soccer ? teamDays(soccer) : null} line={soccer ? soccerLabel(teamDays(soccer)) : null} />
        </div>
        {terms && mark && mark.canTrain && (
          <div className="py-4">
            <PlayerStatus row first={p.first} active={mark.active} mode={terms.mode}
              paid={!!mark.paidMarkedAt} paidOn={mark.paidMarkedAt ? markDay(localDate(mark.paidMarkedAt, tz)) : null}
              line={terms.mode === 'players_pay' ? membershipLineFor(terms, mark) : null} label={mark.label} />
          </div>
        )}
      </section>
     </aside>
    </div>
    </NoteProvider>
  );
}

function dayLabel(at: string, tz: string) {
  const d = localDate(at, tz), today = localDate(new Date(), tz);
  const days = Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(at));
}

/** The four-weeks chart's columns, oldest first. */
function weekName(i: number) {
  return i === 3 ? 'This week' : i === 2 ? 'Last week' : `${3 - i} weeks ago`;
}

/** What a trainer reads about a family's payments: where it stands, without the card talk. */
function membershipLineFor(terms: NonNullable<Awaited<ReturnType<typeof rosterMarks>>['terms']>, mark: { access: import('@/lib/membership').Access }) {
  const a = mark.access;
  return a.state === 'paid' ? 'Their family is paying.'
    : a.state === 'past_due' ? 'Their family’s last payment didn’t go through. Stripe is retrying, and they’ve been asked to update the card.'
    : a.state === 'trial' ? `In their free days: ${a.daysLeft} ${a.daysLeft === 1 ? 'day' : 'days'} left. Their family hasn’t added a card yet.`
    : a.state === 'locked' ? 'Their free days are over and their family hasn’t added a card, so they can’t open their sessions.'
    : membershipLine(terms, a, null);
}
