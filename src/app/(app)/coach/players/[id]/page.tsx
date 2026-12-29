import { positionName } from '@/lib/positions';
import { PlayerMenu } from '@/components/coach/PlayerMenu';
import { InactiveTag, StatusTag } from '@/components/coach/StatusTag';
import { Avatar } from '@/components/Avatar';
import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { loadPlayers } from '@/lib/coach-data';
import { LoadFailed } from '@/components/coach/LoadFailed';
import { addDays, foldQuiet, localDate, mondayOf, pastWeekLine, pastWeeks, summaryOf, weekdayOf, weekRange } from '@/lib/progress';
import { loadCompletions, loadContent, targetFor } from '@/lib/academy-data';
import { PlayerPlan } from '@/components/coach/PlayerPlan';
import { ProgramSetup, SoccerRow } from '@/components/coach/PlayerTraining';
import { AddToThisWeek } from '@/components/coach/AddToThisWeek';
import { soccerLabel } from '@/lib/soccer-days';
import { buildWeek, firstFreeDay, isBuilt, programWeek, setItems, teamDays } from '@/lib/academy-week';
import { NoteButton, NoteProvider } from '@/components/coach/NoteDialog';
import { nudgeDraft } from '@/lib/nudge';
import { loadNudged } from '@/lib/nudged-server';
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

/** How far back their training is read: History's eight weeks, and a streak longer than that. */
const READ_DAYS = 120;

/**
 * One player, for the trainer, around one question: are they OK, and what
 * do I do? The header answers the first (their tag and a line of numbers);
 * their plan in a line and this week answer the second; History is what
 * came before. What's only there to look up (who they are, their soccer,
 * Speed, membership when it isn't the usual, notes sent) is apart, quieter.
 *
 * On a laptop it's two columns: the work on the left, the rest on the
 * right with About first. On a phone it's one, in the same order, then
 * Notes, then About.
 */
export default async function PlayerPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const gate = await staffOnly(`/coach/players/${id}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;

  // One round for everything: the player is handed the content's promise,
  // and the roster marks no longer wait until the rest is in.
  const contentP = loadContent(db, academy);
  const [content, { players, error }, { data: notes }, { data: runsRaw }, { data: speedRaw }, { terms, marks }, nudged] = await Promise.all([
    contentP,
    loadPlayers(db, academy, { player: id, days: READ_DAYS, content: contentP }),
    db.from('note_recipients')
      .select('seen_at, notes!inner(id, body, kind, author_name, created_at, academy_id)')
      .eq('user_id', id).eq('notes.academy_id', academy.id),
    // This fortnight's finished trainer sessions, with how they felt.
    loadCompletions(db, academy.id, new Date(Date.now() - 15 * 86400000).toISOString(), id),
    // Their Speed test days, from their account (0024). Before that, nothing.
    db.rpc('academy_player_speed_tests', { p_academy: academy.id, p_player: id }).then((r) => r, () => ({ data: null })),
    rosterMarks(db, academy.id),
    loadNudged(db, academy, id),
  ]);
  const tests = (Array.isArray(speedRaw) ? speedRaw : []) as { date: string; values: Record<string, number> }[];
  const runs: Record<string, { feel: 'easy' | 'right' | 'hard' | null }> = {};
  for (const r of ((runsRaw ?? []) as { user_id: string; source: string; source_ref: string | null; feel?: 'easy' | 'right' | 'hard' | null }[]))
    if (r.user_id === id && r.source === 'academy' && r.source_ref) runs[r.source_ref] = { feel: r.feel ?? runs[r.source_ref]?.feel ?? null };
  if (error) return <LoadFailed title="Player" path={`/coach/players/${id}`} back={{ href: '/coach', label: 'Players' }} />;
  const p = players[0];
  if (!p) notFound();
  const mark = marks.get(p.user_id);
  const pr = p.progress;
  const soccer = content.schedules.find((x) => x.user_id === p.user_id);
  const tz = academy.timeZone;
  const today = localDate(new Date(), tz);
  const sentNotes = ((notes ?? []) as unknown as { seen_at: string | null; notes: { id: string; body: string; kind: string; author_name: string; created_at: string } }[])
    .sort((a, b) => b.notes.created_at.localeCompare(a.notes.created_at));
  // Switched off or not paying, they can't train: their reason ("Missed 2
  // sessions") isn't shown beside Inactive, so the line says it all itself.
  const tagged = mark?.canTrain !== false;
  const line = summaryOf(pr, { tagged });
  // Last week built again, as the Players list builds it for what was
  // missed, so History can say "1 of 3" for it. Older weeks aren't kept.
  const lastSet = content.ready
    ? setItems(buildWeek({ userId: p.user_id, today: addDays(today, -7), tz, ...content, completions: runsRaw ?? [] }))
    : [];
  const history = pastWeeks({ done: p.done ?? [], tz, count: 8, joined: p.joined_at,
    since: localDate(new Date(Date.now() - READ_DAYS * 86400000), tz),
    lastWeek: { planned: lastSet.length, done: lastSet.filter((i) => i.done).length } });
  const facts = [
    { k: p.positions?.length === 1 ? 'Position' : 'Positions', v: p.positions?.map(positionName).join(', ') },
    // "Age 10–12" beside "Age" says it twice.
    { k: 'Age', v: p.age_band && (AGE[p.age_band] ?? p.age_band).replace(/^Age /, '') },
    { k: p.groups.length === 1 ? 'Group' : 'Groups', v: p.groups.join(', ') },
  ].filter((f) => f.v);
  // Membership only when it isn't the usual: they can't train, the card
  // failed, they're in their free days, or the trainer's own "Not paid".
  const status = terms && mark && (!mark.canTrain || mark.attention || ['trial', 'past_due', 'locked'].includes(mark.access.state)) && (
    <PlayerStatus first={p.first} active={mark.active} locked={mark.active && !mark.canTrain} mode={terms.mode}
      paid={!!mark.paidMarkedAt} paidOn={mark.paidMarkedAt ? markDay(localDate(mark.paidMarkedAt, tz)) : null}
      line={terms.mode === 'players_pay' && mark.active ? membershipLineFor(terms, mark) : null} label={mark.label} />
  );
  const [latest, ...older] = sentNotes;

  return (
    <NoteProvider only players={[{ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, pr, p.next) }]}>
    <div className="animate-pop">
      <PageHead back={{ href: '/coach', label: 'Players' }}
                title={<span className="flex items-center gap-3.5"><Avatar name={p.name} className="h-12 w-12 text-title" /><span className="min-w-0">{p.name}</span></span>}
                action={<>
                  <NoteButton to={p.user_id} className="btn-ghost btn-sm pressable">Send a note</NoteButton>
                  {pr.status !== 'good' && mark?.canTrain !== false && <NoteButton to={p.user_id} kind="nudge" className="btn-primary btn-sm pressable">Nudge</NoteButton>}
                  <PlayerMenu userId={p.user_id} first={p.first} active={mark?.active !== false} mode={terms?.mode ?? null} paid={!!mark?.paidMarkedAt} />
                </>}>
        {/* Where they stand: a tag, then the numbers behind it in a line. */}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            {/* Switched off or not paying, they can't train: "Missed 2 sessions" beside Inactive was noise.
                Which of the two is said under About. */}
            {/* Nothing set is the trainer's to fix: grey, not the green of on track. */}
            {tagged && <StatusTag status={pr.nothingSet ? 'none' : pr.status}>{pr.reason}</StatusTag>}
            {!tagged && <InactiveTag />}
            {/* A payment that needs seeing to stays up here; the why is under About. */}
            {mark?.canTrain && mark.attention && <span className="inline-block rounded-full border border-on-surface px-2.5 py-0.5 text-caption font-semibold text-on-surface">{mark.label}</span>}
          </span>
          {line && <span>{line}</span>}
          {tagged && nudged.lines.has(p.user_id) && <span>{nudged.lines.get(p.user_id)}</span>}
        </span>
      </PageHead>
     <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)] xl:gap-x-10">
     <div className="min-w-0">

      {content.ready && (() => {
        const t = targetFor(content, p.user_id);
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
          return pr && startsOn && (startsOn > today || programWeek(startsOn, pr.weeks, today) !== null) ? { id: pr.id, name: pr.name, weeks: pr.weeks, startsOn } : null;
        };
        const progs = [
          ...content.groups.filter((g) => !g.archived && content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id))
            .flatMap((g) => [{ program: live(g.program_id, g.starts_on), via: g.name },
              // Lined up for after it (0049): "starts Jan 4".
              { program: live(g.next_program_id ?? null, g.next_starts_on ?? null), via: g.name }]),
          ...content.playerPrograms.filter((x) => x.user_id === p.user_id)
            .map((x) => ({ program: live(x.program_id, x.starts_on), via: null })),
        ].flatMap((x) => (x.program ? [{ ...x.program, via: x.via }] : []));
        // One line a program, read as a sentence on the plan card: "Following
        // Attacker’s Edge with U14 Attackers, week 3 of 8." Program names have
        // "and" in them, so two in one sentence ran together. The same program
        // from two groups on one calendar is one line.
        const lines = new Map<string, { id: string; name: string; weeks: number; startsOn: string; via: string[]; own: boolean }>();
        for (const x of progs) {
          const key = `${x.id}|${x.startsOn}`;
          const e = lines.get(key) ?? { id: x.id, name: x.name, weeks: x.weeks, startsOn: x.startsOn, via: [], own: false };
          if (x.via) e.via.push(x.via); else e.own = true;
          lines.set(key, e);
        }
        const items = [...lines.values()].sort((a, b) => a.startsOn.localeCompare(b.startsOn)).map((x) => ({
          title: x.name, href: `/coach/programs/${x.id}`,
          // The group by its own name, never "U14 Attackers’s". Given to
          // them, not through a group: at their own pace, from their own week 1.
          how: x.via.length ? `with ${x.via.join(' and ')}${x.own ? ' and at their own pace' : ''}` : 'at their own pace',
          when: x.startsOn > today ? `starts ${shortDate(x.startsOn)}` : `week ${programWeek(x.startsOn, x.weeks, today)} of ${x.weeks}`,
        }));
        // None started yet: the first day one does.
        const starts = progs.length && progs.every((x) => x.startsOn > today) ? progs.map((x) => x.startsOn).sort()[0] : null;
        const planLine = items.length ? { items, starts } : null;
        return (
          <PlayerPlan userId={p.user_id} first={p.first} mode={mode} planLine={planLine}
            week={p.week} monday={thisMonday}
            summary={pr.hasPlan && !pr.nothingSet ? '' : `${pr.done} ${pr.done === 1 ? 'session' : 'sessions'} done`}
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
        );
      })()}

      {/* Their weeks before this one, a line each, opening to what they did. */}
      {!!history.length && (
        <section className="mt-10">
          <h2 className="h-card text-display-sm">History</h2>
          <ol className="card mt-4 divide-y divide-hairline overflow-hidden">
            {foldQuiet(history).map((row) => {
              if (!('week' in row)) return (
                <li key={row.to} className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-body text-on-surface-variant">
                  <span>{weekRange(row.from, row.to)}</span>
                  <span className="flex shrink-0 items-center gap-2">No training for {row.weeks} weeks<Chevron className="invisible" /></span>
                </li>
              );
              const w = row.week;
              const head = <>
                <span className="text-body font-semibold text-on-surface">{weekRange(w.monday)}</span>
                <span className="flex shrink-0 items-center gap-2 text-body text-on-surface-variant">
                  {pastWeekLine(w)}
                  <Chevron className={w.sessions.length ? 'group-open:rotate-90' : 'invisible'} />
                </span>
              </>;
              return (
                <li key={w.monday}>
                  {w.sessions.length ? (
                    <details className="group">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 outline-none hover:bg-surface-container focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                        {head}
                      </summary>
                      <ul className="divide-y divide-hairline border-t border-outline-variant">
                        {w.sessions.map((d, i) => (
                          <li key={i} className="flex items-center justify-between gap-4 py-2.5 pl-8 pr-4">
                            <span className="min-w-0">
                              <span className="block truncate text-body font-semibold text-on-surface">{d.title}</span>
                              <span className="text-caption text-on-surface-variant">{dayLabel(d.at, tz)}</span>
                            </span>
                            <span className="shrink-0 text-body-sm text-on-surface-variant">{Math.round(Number(d.minutes) || 0)} min</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-3">{head}</div>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
     </div>

     {/* Beside the work on a laptop, under it on a phone: to look up, not to act on. */}
     <aside className="mt-10 flex min-w-0 flex-col gap-3 xl:mt-0 xl:pt-8">
      {/* None sent, no card. The latest, then the rest folded under it. */}
      {latest && (
        <section className="card p-5">
          <h2 className="eyebrow">Notes sent</h2>
          <Note {...latest} tz={tz} className="pt-2" />
          {!!older.length && (
            <details className="group mt-2">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-body-sm font-semibold text-on-surface [&::-webkit-details-marker]:hidden">
                All notes ({sentNotes.length})
                <Chevron className="group-open:rotate-90" />
              </summary>
              <ul className="divide-y divide-hairline border-t border-outline-variant">
                {older.map((n) => <li key={n.notes.id}><Note {...n} tz={tz} /></li>)}
              </ul>
            </details>
          )}
        </section>
      )}

      {/* First on a laptop; last on a phone, after the notes. */}
      <section className="card px-5 pt-5 xl:order-first">
        <h2 className="eyebrow">About</h2>
        <div className="divide-y divide-hairline">
          {status && <div className="py-4 first:pt-3">{status}</div>}
          {!!facts.length && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 py-4 text-body first:pt-3">
              {facts.map((f) => (
                <div key={f.k} className="contents">
                  <dt className="text-on-surface-variant">{f.k}</dt>
                  <dd className="text-on-surface">{f.v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="py-4 first:pt-3">
            <SoccerRow userId={p.user_id} first={p.first} days={soccer ? teamDays(soccer) : null} line={soccer ? soccerLabel(teamDays(soccer)) : null} />
          </div>
          {content.defaults.playerSpeed && !!tests.length && (() => {
            const last = [...tests].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
            return (
              <div className="py-4">
                <h3 className="text-body font-bold text-on-surface">Speed tests</h3>
                <p className="text-body-sm text-on-surface-variant">
                  {tests.length} test {tests.length === 1 ? 'day' : 'days'} · last on {shortDate(last.date)}
                </p>
                <dl className="mt-2 divide-y divide-hairline">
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
              </div>
            );
          })()}
        </div>
      </section>
     </aside>
     </div>
    </div>
    </NoteProvider>
  );
}

/** One note sent, with whether they've seen it. */
function Note({ seen_at, notes: n, tz, className = 'py-3.5' }: {
  seen_at: string | null; notes: { body: string; author_name: string; created_at: string }; tz: string; className?: string;
}) {
  return (
    <div className={className}>
      <p className="whitespace-pre-line text-body leading-snug text-on-surface">{n.body}</p>
      <p className="mt-1.5 text-caption text-on-surface-variant">
        {n.author_name} · {dayLabel(n.created_at, tz)} · <b className="text-on-surface">{seen_at ? 'Seen' : 'Not seen yet'}</b>
      </p>
    </div>
  );
}

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
         className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform ${className}`}><path d="M9 6l6 6-6 6" /></svg>
  );
}

function dayLabel(at: string, tz: string) {
  const d = localDate(at, tz), today = localDate(new Date(), tz);
  const days = Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(at));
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
