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
import { AddExtra, ProgramSetup, SoccerRow } from '@/components/coach/PlayerTraining';
import { soccerLabel } from '@/lib/soccer-days';
import { teamDays } from '@/lib/academy-week';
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
          {mark?.canTrain !== false && <StatusTag status={pr.status}>{pr.reason}</StatusTag>}
          {mark && !mark.canTrain && <InactiveTag />}
          {/* Paying is a line under Membership; one that needs seeing to stays up here. */}
          {mark?.canTrain && mark.attention && <span className="inline-block rounded-full border border-on-surface px-2.5 py-0.5 text-caption font-semibold text-on-surface">{mark.label}</span>}
          {p.groups.map((g) => <span key={g} className="inline-block rounded-full bg-surface-container-high px-2.5 py-0.5 text-caption font-semibold text-on-surface-variant">{g}</span>)}
        </span>
        <span className="mt-2 block">Last trained {sinceLabel(pr.daysSince)}{about && <> · {about}</>}</span>
      </PageHead>

      {content.ready && (() => {
        const t = targetFor(content, p.user_id);
        const thisMonday = mondayOf(localDate(new Date(), tz));
        const weeks = { this: thisMonday, next: addDays(thisMonday, 7) };
        // The trainer's built sessions; what the player added is in the week as theirs.
        const mine = content.custom.filter((x) => x.user_id === p.user_id && x.made_by !== 'player');
        // On the day the player sees it: their own move counts.
        const thisWeek = mine.filter((x) => x.week_of === weeks.this)
          .map((x) => ({ ...x, weekday: p.week.find((i) => i.key === `c:${x.id}`)?.weekday ?? x.weekday }));
        const nextWeek = mine.filter((x) => x.week_of === weeks.next);
        // Never chosen (before 0014, or never touched): custom if they have a custom week.
        const mode = t.mode ?? (thisWeek.length || nextWeek.length ? 'custom' : 'program');
        // Their programs, by name: what a week not built falls back to, and
        // on a program, what their plan is.
        const progNames = [
          ...content.groups.filter((g) => !g.archived && g.program_id
            && content.memberships.some((m) => m.group_id === g.id && m.user_id === p.user_id)).map((g) => `${g.name}’s program`),
          ...content.playerPrograms.filter((x) => x.user_id === p.user_id)
            .map((x) => content.programs.find((pr) => pr.id === x.program_id)?.name).filter((x): x is string => !!x),
        ];
        const fallback = progNames.length ? progNames.join(' and ') : null;
        // Where they are in it: "Foundations · Week 3 of 8", from this week's first program session.
        const from = p.week.find((i) => i.kind === 'session' && !i.extra)?.from ?? null;
        return (
          <div className="order-2 mt-8 xl:order-none">
            <PlayerPlan userId={p.user_id} first={p.first} mode={mode} fallback={fallback}
              planLine={fallback ? { title: fallback.charAt(0).toUpperCase() + fallback.slice(1), sub: from } : null}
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
              addExtra={<AddExtra userId={p.user_id} first={p.first} drills={content.drills} />}
              target={t} defaults={content.defaults} own={t.own} ownSessions={t.ownSessions} ownMinutes={t.ownMinutes} focus={t.focus} progress={t.progress} ownProgress={t.ownProgress}
              drills={content.drills} library={content.libraryReady ? content.library : []} thisWeek={thisWeek} todayWeekday={weekdayOf(localDate(new Date(), tz))} nextWeek={nextWeek} runs={runs}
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
