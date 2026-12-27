import { NeedIcon, type NeedKind } from '@/components/coach/NeedIcon';
import { rosterMarks } from '@/lib/membership-server';
import { billingOn } from '@/lib/billing-server';
import { dollars, isLive, monthlyCents } from '@/lib/billing';
import { Roster, type RosterRow } from '@/components/coach/Roster';
import Link from 'next/link';
import { GroupFilter } from '@/components/coach/GroupFilter';
import { GroupGone } from '@/components/coach/GroupGone';
import { staffOnly } from '@/components/coach/Gate';
import { InviteLink } from '@/components/coach/InviteLink';
import { JoinRequests, type JoinRequest } from '@/components/coach/JoinRequests';
import { loadContent } from '@/lib/academy-data';
import { loadPlayers } from '@/lib/coach-data';
import { ago } from '@/lib/notes';
import { byAttention, detailOf, localDate } from '@/lib/progress';
import { NoteButton, NoteProvider } from '@/components/coach/NoteDialog';
import { nudgeDraft } from '@/lib/nudge';
import { nudgedLines, type NudgeRow } from '@/lib/nudged';
import { finishDay, PICK_LATER, programEnds, type ProgramEnd } from '@/lib/program-end';
import { NudgeAll } from '@/components/coach/NudgeAll';
import { PlayersHead } from '@/components/coach/PlayersHead';
import { TickMark } from '@/components/TickMark';
import { readSetup, setupSteps } from '@/lib/setup';
import { YourName } from '@/components/coach/YourName';

export const metadata = { title: 'Players', robots: { index: false } };

/**
 * The trainer's front page. Under the title, one line: how many trained
 * this week, or that everyone's on track. Then one Needs you card, a row
 * for each thing that's theirs to do, in the order it needs them: players
 * with nothing set, a program ending, people asking to join, players who
 * need a nudge. Each is said once, there, with its action; no card when
 * there's nothing. Then the list.
 *
 * "Need a nudge" counts the ones in red, who have gone quiet, never started
 * or missed two sessions, on what was set. A player one session behind
 * isn't counted: mid-week that's most of a roster, and "15 players need a
 * nudge" of 17 says nothing. Nudge all still goes to everyone behind. A
 * player given nothing is never counted or nudged: they're the trainer's
 * row. The list is sorted worst first, so the red rows, the only ones with
 * a Nudge of their own, are at the top.
 */
export default async function CoachPage({ searchParams }: { searchParams: Promise<{ group?: string; ready?: string; unset?: string }> }) {
  const gate = await staffOnly('/coach');
  if ('page' in gate) return gate.page;
  const { db, academy, role, user } = gate.viewer;
  const { group, ready, unset: unsetOnly } = await searchParams;
  // Everything this page reads, asked at once: none of it needs another's
  // answer. It used to be seven rounds to the database, one after another.
  // The players are built from the content, so they're handed its promise.
  const today = localDate(new Date(), academy.timeZone);
  const contentP = loadContent(db, academy.id);
  const [content, setup, { terms, marks }, billingRow, { players: all, error }, { data: invite }, { data: asking }, { data: me }, { data: nudges }] = await Promise.all([
    contentP,
    readSetup(db, academy.id),
    // Who's paying, who isn't, and who's switched off (0038, 0040).
    rosterMarks(db, academy.id),
    // Where the trainer pays (0037): the owner's own billing, to say when a
    // card is due. Read for any owner, kept below only when the trainer pays.
    role === 'owner' && billingOn()
      ? db.from('academy_billing').select('status, free_until').eq('academy_id', academy.id).maybeSingle()
          .then((r: { data: { status: string | null; free_until: string | null } | null; error: unknown }) => (r.error ? null : r.data ?? { status: null, free_until: null }), () => null)
      : Promise.resolve(null),
    loadPlayers(db, academy, { content: contentP }),
    db.from('academy_invites').select('code').eq('academy_id', academy.id).eq('role', 'player').maybeSingle(),
    // Before 0006 runs the table isn't there; that's an error, read as none.
    db.from('join_requests').select('*').eq('academy_id', academy.id)
      .order('created_at', { ascending: true }),
    user ? db.from('profiles').select('display_name').eq('id', user.id).maybeSingle() : Promise.resolve({ data: null }),
    // Nudges sent since last Monday, and whether each was opened: "Nudged Tue · seen".
    db.from('note_recipients').select('user_id, seen_at, notes!inner(kind, created_at, academy_id)')
      .eq('notes.academy_id', academy.id).eq('notes.kind', 'nudge')
      .gte('notes.created_at', new Date(Date.now() - 15 * 86400000).toISOString())
      .then((r: { data: unknown }) => r, () => ({ data: null })),
  ]);
  const billing = terms?.mode === 'trainer_pays' ? billingRow : null;
  // A new academy's owner is led back to the checklist until it's done.
  const steps = role === 'owner' && setup.ready && !setup.done ? setupSteps(setup, content) : null;
  const nudged = nudgedLines((nudges ?? []) as NudgeRow[], today, academy.timeZone);
  // A trainer invited in has no name yet; the owner gives theirs in setup.
  const askName = !steps && !me?.display_name;
  all.sort(byAttention);
  // Declined ones are kept (0027) so the asker is told; they aren't asking.
  // A trainer already here who asked through the trainer link still is.
  const waiting = ((asking ?? []) as (Omit<JoinRequest, 'when'> & { declined_at?: string | null })[])
    .filter((r) => !r.declined_at && (r.role === 'trainer' || !all.some((p) => p.user_id === r.user_id)));
  // A group narrows the list (and the headline) to its players.
  const groups = content.groups.filter((g) => !g.archived);
  const inGroup = groups.find((g) => g.id === group);
  const players = inGroup
    ? all.filter((p) => content.memberships.some((m) => m.group_id === inGroup.id && m.user_id === p.user_id))
    : all;

  // Switched off (0040): on the list, not training, so not behind either.
  // Not paying (free days over, no card) counts as off too: they can't open their sessions either.
  const isActive = (id: string) => marks.get(id)?.canTrain !== false;
  const training = players.filter((p) => isActive(p.user_id));
  // Given nothing this week: the trainer's to set, never a nudge.
  const unset = training.filter((p) => p.progress.nothingSet);
  const behind = training.filter((p) => !p.progress.nothingSet && p.progress.status !== 'good');
  // The owner is told when their card is due: free time over (or never
  // given), players training, and nothing on file. Nothing is locked.
  const freeLeft = !!billing?.free_until && Date.parse(`${billing.free_until}T23:59:59Z`) > Date.now();
  const cardDue = !billing || inGroup ? null
    : ['past_due', 'unpaid'].includes(billing.status ?? '') ? 'failed' as const
    : !isLive(billing.status) && !freeLeft && all.some((p) => isActive(p.user_id)) ? 'add' as const : null;
  // The headline's count is the red ones. Nudge all still goes to everyone
  // behind, and says how many that is.
  const needs = behind.filter((p) => p.progress.status === 'bad').length;
  // "A session behind" is only true of players with a week set; a player
  // with none who's gone a few days without training is amber too.
  const oneBehind = behind.every((p) => p.progress.hasPlan);
  // Any training this week counts (set sessions, Speed, their own).
  const thisWeek = (p: (typeof players)[number]) => p.progress.weeks[3]?.done ?? 0;
  const trained = training.filter((p) => thisWeek(p) > 0 || p.progress.minutesThisWeek > 0).length;
  // "Show them": the list narrowed to the players with nothing set.
  const shown = unsetOnly && unset.length ? unset : players;
  const rows: RosterRow[] = shown.map((p) => {
    const m = marks.get(p.user_id);
    return {
      id: p.user_id, name: p.name, groups: p.groups,
      status: p.progress.status, reason: p.progress.reason, detail: detailOf(p.progress),
      count: p.progress.hasPlan && !p.progress.nothingSet ? `${p.progress.done} of ${p.progress.planned}` : null,
      nothingSet: p.progress.nothingSet, nudged: nudged.get(p.user_id) ?? null, week: p.progress.week,
      pay: m?.label ? { label: m.label, active: m.canTrain, attention: m.attention } : null,
    };
  });

  // Programs ending this week, or over with players still on them: theirs
  // to pick what's next for. Players on built weeks don't follow a program.
  const onBuilt = (id: string) => ['custom', 'auto'].includes(content.plans.find((x) => x.user_id === id)?.mode ?? '');
  const here = new Set(players.map((p) => p.user_id));
  const ends = programEnds({
    today, groups: inGroup ? [inGroup] : groups, memberships: content.memberships, programs: content.programs,
    playerPrograms: content.playerPrograms.filter((x) => here.has(x.user_id)),
    follows: (id) => here.has(id) && isActive(id) && !onBuilt(id),
    names: new Map(players.map((p) => [p.user_id, p.name])),
  });

  // What the note dialog needs: everyone it could go to, and who's in each group.
  // Not the players switched off: they can't open the app to read one.
  const reach = all.filter((p) => isActive(p.user_id));
  const notePlayers = reach.map((p) => ({ id: p.user_id, name: p.name, nudge: nudgeDraft(p.first, p.progress) }));
  const noteGroups = groups.map((g) => ({
    id: g.id, name: g.name,
    members: content.memberships.filter((m) => m.group_id === g.id && reach.some((p) => p.user_id === m.user_id)).map((m) => m.user_id),
  }));

  // What needs the trainer, in order: theirs to fix, then (the join
  // requests' own rows) people asking, then players to nudge. A row each in
  // the Needs you card, the words on the left and the one action on the right.
  const q = (extra: string) => { const qs = [inGroup && `group=${inGroup.id}`, extra].filter(Boolean).join('&'); return qs ? `/coach?${qs}` : '/coach'; };
  const linkCls = 'font-semibold text-on-surface underline underline-offset-4';
  const act = 'btn-ghost btn-sm pressable shrink-0';
  type Row = { key: string; kind: NeedKind; text: React.ReactNode; action: React.ReactNode };
  // Only with players training: a failed load or an all-inactive list has nothing to fix or nudge.
  const counted = !error && !!training.length;
  const endRow = (e: ProgramEnd): Row => ({
    key: `${e.kind}:${e.id}:${e.ended}`, kind: 'ending', text: e.href ? e.text : `${e.text}. ${PICK_LATER}`,
    action: e.href && <Link href={e.href} className={act}>Pick what&rsquo;s next</Link>,
  });
  // Groups finish together at the end of a season: three or more are one row,
  // and each card on Groups says which.
  const endRows = [true, false].flatMap((ended) => {
    const at = ends.filter((e) => e.ended === ended);
    const n = at.filter((e) => e.kind === 'group').length;
    if (n < 3) return at.map(endRow);
    return [{
      key: `groups:${ended}`, kind: 'ending' as const,
      text: ended ? `${n} groups have finished their programs` : `${n} groups finish their programs ${finishDay(today)}. Pick the next ones from Monday.`,
      action: <Link href="/coach/groups" className={act}>See groups</Link>,
    }, ...at.filter((e) => e.kind === 'player').map(endRow)];
  });
  const fix: Row[] = !counted ? [] : [
    // One is named, with the way to their page; more are a filter on the list.
    ...(unset.length === 1 ? [{
      key: 'unset', kind: 'unset' as const, text: <><b className="font-bold">{unset[0].name}</b> has nothing set this week</>,
      action: <Link href={`/coach/players/${unset[0].user_id}`} className={act}>Pick what&rsquo;s next</Link>,
    }] : unset.length ? [{
      key: 'unset', kind: 'unset' as const, text: `${unset.length} players have nothing set this week`,
      action: unsetOnly ? <Link href={q('')} className={act}>Show everyone</Link> : <Link href={q('unset=1')} className={act}>Show them</Link>,
    }] : []),
    ...endRows,
  ];
  const people = behind.map((p) => ({ id: p.user_id, name: p.name, body: nudgeDraft(p.first, p.progress) }));
  const nudge: Row | null = !counted || !behind.length ? null : {
    key: 'nudge', kind: 'nudge',
    // Both counts when there are both, so they add up to the button's
    // number: "5 players need a nudge · Nudge all 9" read as a mistake.
    text: needs ? `${needs} ${needs === 1 ? 'player needs' : 'players need'} a nudge${behind.length > needs
        ? `, ${behind.length - needs} more ${behind.length - needs === 1 ? 'is' : 'are'} behind` : ''}`
      : `${behind.length} ${behind.length === 1 ? 'player is' : 'players are'} ${oneBehind ? 'a session' : 'a little'} behind`,
    action: behind.length === 1
      ? <NoteButton to={behind[0].user_id} kind="nudge" className={act}>Nudge {behind[0].first}</NoteButton>
      : <NudgeAll people={people} className={act} label={behind.length === needs ? 'Nudge all' : `Nudge all ${behind.length}`} />,
  };
  // What it's about in a circle, then the words, with the action beside them
  // when there's room and under them (not under the circle) when there isn't.
  const row = (r: Row) => (
    <li key={r.key} className="flex items-start gap-3 py-3 pl-3.5 pr-3 sm:items-center">
      <NeedIcon kind={r.kind} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 flex-1 basis-52 text-body text-on-surface">{r.text}</p>
        {r.action}
      </div>
    </li>
  );

  // The line under the title, said once: where the week stands. What needs
  // them is in the card, not repeated here.
  const calm = !fix.length && !nudge && !waiting.length;
  const summary = error ? <><b className="font-semibold text-on-surface">Couldn&rsquo;t load your players.</b> Refresh to try again.</>
    // A failed load isn't an empty academy: no "No players yet", no invite card.
    : !players.length ? <b className="font-semibold text-on-surface">{inGroup ? `No one in ${inGroup.name} yet.` : 'No players yet.'}</b>
    // All switched off or past their free days: "Everyone's on track, 0 of 0" said the opposite.
    : !training.length ? <>
        <b className="font-semibold text-on-surface">{players.length === 1 ? 'Your one player is' : `All ${players.length} players are`} inactive.</b>
        {terms?.mode === 'players_pay' && <> <Link href="/coach/billing" className={linkCls}>Billing</Link> shows who hasn&rsquo;t paid.</>}
      </>
    : calm ? <><b className="font-semibold text-on-surface">Everyone&rsquo;s on track.</b> {trained} of {training.length} trained this week.</>
    : <b className="font-semibold text-on-surface">{trained} of {training.length} trained this week.</b>;

  return (
    <NoteProvider players={notePlayers} groups={noteGroups}>
    <div className="animate-pop">
      {/* The title is "Players" on every view; where things stand is the line under it. */}
      <PlayersHead on="/coach" group={inGroup?.id} listed={!!players.length} anyone={!!all.length}
                   invite={invite?.code ? `/join/${invite.code}` : null}>
        {/* On a laptop the count is the block under this; a phone keeps the one line. */}
        {counted ? <span className="lg:hidden">{summary}</span> : summary}
      </PlayersHead>

      {/* Needs you: one card, a row for each thing that's the trainer's to do,
          and gone when there's none. Drawn always and hidden while it has no
          rows, because the join requests' rows are the client's: a player just
          let in keeps their "Put them in" row when the page comes back without
          the request, even with nothing else here. Anyone who has since joined
          by link isn't asking any more (0022 clears these; `waiting` covers a
          database that hasn't run it). */}
      <div className={counted ? 'mt-6 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-4' : 'mt-6'}>
      {counted && (
        <p className="brand-card hidden flex-col justify-center px-6 py-6 lg:flex">
          <span className="loud text-[48px] leading-none">{trained} of {training.length}</span>
          <span className="mt-2 text-title-sm font-medium text-on-surface-brand-variant">trained this week</span>
        </p>
      )}
      <section aria-labelledby="needs-you" className="card peer hidden pb-1 pt-4 has-[li]:block">
        <h2 id="needs-you" className="eyebrow px-4">Needs you</h2>
        <ul className="mt-1 divide-y divide-hairline">
          {fix.map(row)}
          <JoinRequests owner={role === 'owner'} requests={waiting.map((r) => ({ ...r, when: ago(r.created_at, academy.timeZone) }))}
                        groups={groups.map((g) => ({ id: g.id, name: g.name }))}
                        programs={content.programs.filter((p) => content.sessions.some((s) => s.program_id === p.id)).map((p) => ({ id: p.id, name: p.name }))} />
          {nudge && row(nudge)}
        </ul>
      </section>
      {counted && calm && (
        <p className="card hidden items-center px-6 text-title font-semibold text-on-surface lg:flex lg:peer-has-[li]:hidden">Everyone&rsquo;s on track.</p>
      )}
      </div>

      {steps && (
        <section className="card mt-5 flex items-center gap-4 p-5 lg:max-w-xl">
          <span className="shrink-0"><TickMark on={false} here /></span>
          <div className="min-w-0 flex-1">
            <div className="h-card">Finish setting up {academy.name}</div>
            <p className="mt-0.5 text-body text-on-surface-variant">{steps.filter(Boolean).length} of {steps.length} done</p>
          </div>
          <Link href="/coach/setup" className="btn-primary btn-sm pressable shrink-0">Continue</Link>
        </section>
      )}
      {cardDue && (
        <section role="status" className="card mt-5 flex items-center gap-4 p-5 lg:max-w-xl">
          <div className="min-w-0 flex-1">
            <div className="h-card">{cardDue === 'failed' ? 'Your last payment didn’t go through' : `Add a card for ${academy.name}`}</div>
            <p className="mt-0.5 text-body text-on-surface-variant">
              {cardDue === 'failed' ? 'Update your card to keep things running.'
                : `${training.length} active ${training.length === 1 ? 'player' : 'players'} · ${dollars(monthlyCents(training.length))} a month.`}
            </p>
          </div>
          <Link href="/coach/billing" className="btn-primary btn-sm pressable shrink-0">Billing</Link>
        </section>
      )}
      {askName && <YourName />}
      {ready && (
        <p role="status" className="card-flat mt-4 px-4 py-3 text-body font-semibold text-on-surface lg:max-w-xl">
          {ready === 'link'
            ? `${academy.name} is set up. Send your invite link and players join from it.`
            : `${academy.name} is set up. Players can find you by name in Find your trainer, or join from your invite link.`}
          {' '}When they join, put them in a group with your program.
        </p>
      )}

      <GroupGone group={group} groups={content.groups} />

      {/* Search and the group filter on one row over the list. Drawn for an
          empty group too, so the filter is there to leave it by. */}
      {!error && !!all.length && (
        <Roster rows={rows} showGroups={!inGroup}
                filter={<GroupFilter key="filter" path="/coach" groups={groups.map((g) => ({ id: g.id, name: g.name }))} on={inGroup?.id} />} />
      )}

      {/* The invite link leads only while there's nobody to list; after that it lives under Settings. */}
      {!all.length && !error && (
        <section className="mt-6 lg:max-w-xl">
          <div className="card p-5">
            <div className="h-card">Invite your players</div>
            <p className="mt-1 text-body leading-snug text-on-surface-variant">
              Text this link to a player or a parent. They sign in with their email and appear here.
            </p>
            {invite?.code
              ? <InviteLink path={`/join/${invite.code}`} role="player" canRotate={false} />
              : <p className="mt-3 text-body">No invite link yet.</p>}
          </div>
        </section>
      )}
    </div>
    </NoteProvider>
  );
}
