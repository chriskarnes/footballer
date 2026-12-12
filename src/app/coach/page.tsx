import { rosterMarks } from '@/lib/membership-server';
import { billingOn } from '@/lib/billing-server';
import { dollars, isLive, monthlyCents } from '@/lib/billing';
import { Roster, type RosterRow } from '@/components/coach/Roster';
import Link from 'next/link';
import { CheckIcon } from '@/components/Chip';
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
import { programEnds } from '@/lib/program-end';
import { NudgeAll } from '@/components/coach/NudgeAll';
import { PlayersHead } from '@/components/coach/PlayersHead';
import { TickMark } from '@/components/TickMark';
import { readSetup, setupSteps } from '@/lib/setup';
import { YourName } from '@/components/coach/YourName';

export const metadata = { title: 'Players', robots: { index: false } };

/**
 * The trainer's front page: what needs them this week, in the order it
 * needs them. First what's theirs to fix (players with nothing set, a
 * program ending), then people asking to join, then players who need a
 * nudge. The first of these is the bold headline, one short line with its
 * action; the rest are a line each under it.
 *
 * "Need a nudge" counts the ones in red, who have gone quiet, never started
 * or missed two sessions, on what was set. A player one session behind
 * isn't counted: mid-week that's most of a roster, and "15 players need a
 * nudge" of 17 says nothing. Nudge all still goes to everyone behind. A
 * player given nothing is never counted or nudged: they're the trainer's
 * line. The list is sorted worst first, so the players to act on are at the
 * top and the Nudge button is next to them.
 */
export default async function CoachPage({ searchParams }: { searchParams: Promise<{ group?: string; ready?: string; unset?: string }> }) {
  const gate = await staffOnly('/coach');
  if ('page' in gate) return gate.page;
  const { db, academy, role, user } = gate.viewer;
  const { group, ready, unset: unsetOnly } = await searchParams;
  const [content, setup] = await Promise.all([loadContent(db, academy.id), readSetup(db, academy.id)]);
  // A new academy's owner is led back to the checklist until it's done.
  const steps = role === 'owner' && setup.ready && !setup.done ? setupSteps(setup, content) : null;

  // Who's paying, who isn't, and who's switched off (0038, 0040).
  const { terms, marks } = await rosterMarks(db, academy.id);
  // Where the trainer pays (0037): the owner's own billing, to say when a card is due.
  const billing = role === 'owner' && terms?.mode === 'trainer_pays' && billingOn()
    ? await db.from('academy_billing').select('status, free_until').eq('academy_id', academy.id).maybeSingle()
        .then((r: { data: { status: string | null; free_until: string | null } | null; error: unknown }) => (r.error ? null : r.data ?? { status: null, free_until: null }), () => null)
    : null;
  const today = localDate(new Date(), academy.timeZone);
  const [{ players: all, error }, { data: invite }, { data: asking }, { data: me }, { data: nudges }] = await Promise.all([
    loadPlayers(db, academy, { content }),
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

  // What needs the trainer, in order: theirs to fix, then people asking,
  // then players to nudge. The first is the headline; the rest are lines.
  const q = (extra: string) => { const qs = [inGroup && `group=${inGroup.id}`, extra].filter(Boolean).join('&'); return qs ? `/coach?${qs}` : '/coach'; };
  const linkCls = 'font-semibold text-on-surface underline underline-offset-4';
  type Line = { key: string; text: string; action?: React.ReactNode };
  const fix: Line[] = [
    // One is named, with the way to their page; more are a filter on the list.
    ...(unset.length === 1 ? [{
      key: 'unset', text: `${unset[0].name} has nothing set this week`,
      action: <Link href={`/coach/players/${unset[0].user_id}`} className={linkCls}>Pick what&rsquo;s next</Link>,
    }] : unset.length ? [{
      key: 'unset', text: `${unset.length} players have nothing set this week`,
      action: unsetOnly ? <Link href={q('')} className={linkCls}>Show everyone</Link> : <Link href={q('unset=1')} className={linkCls}>Show them</Link>,
    }] : []),
    ...ends.map((e) => ({ key: `${e.kind}:${e.id}:${e.ended}`, text: e.text, action: <Link href={e.href} className={linkCls}>Pick what&rsquo;s next</Link> })),
  ];
  const asks: Line | null = waiting.length && !inGroup
    ? { key: 'asking', text: waiting.length === 1 ? `${waiting[0].name} is asking to join` : `${waiting.length} people are asking to join` }
    : null;
  const people = behind.map((p) => ({ id: p.user_id, name: p.name, body: nudgeDraft(p.first, p.progress) }));
  const nudge: Line | null = !behind.length ? null : {
    key: 'nudge',
    // Both counts when there are both, so they add up to the button's
    // number: "5 players need a nudge · Nudge all 9" read as a mistake.
    text: needs ? `${needs} ${needs === 1 ? 'player needs' : 'players need'} a nudge${behind.length > needs
        ? `, ${behind.length - needs} more ${behind.length - needs === 1 ? 'is' : 'are'} behind` : ''}`
      : `${behind.length} ${behind.length === 1 ? 'player is' : 'players are'} ${oneBehind ? 'a session' : 'a little'} behind`,
    action: behind.length === 1
      ? <NoteButton to={behind[0].user_id} kind="nudge" className={linkCls}>Nudge {behind[0].first}</NoteButton>
      : <NudgeAll people={people} className={linkCls} label={behind.length === needs ? 'Nudge all' : `Nudge all ${behind.length}`} />,
  };
  const lines = [...fix, ...(asks ? [asks] : []), ...(nudge ? [nudge] : [])];
  // A failed load isn't an empty academy: no "No players yet", no invite card.
  const lead: Line = error ? { key: 'x', text: 'Couldn’t load your players' }
    : !players.length ? { key: 'x', text: inGroup ? `No one in ${inGroup.name} yet` : 'No players yet' }
    // All switched off or past their free days: "Everyone's on track, 0 of 0" said the opposite.
    : !training.length ? { key: 'x', text: 'No one can train right now' }
    : lines[0] ?? { key: 'x', text: 'Everyone’s on track' };
  const rest = (from: Line[]) => from.filter((l) => l !== lead);
  const attention = (list: Line[]) => !list.length ? null : (
    <ul className="mt-4 space-y-1.5 text-body text-on-surface lg:max-w-2xl">
      {list.map((l) => <li key={l.key}>{l.text}{l.action && <> · {l.action}</>}</li>)}
    </ul>
  );

  return (
    <NoteProvider players={notePlayers} groups={noteGroups}>
    <div className="animate-pop">
      {/* The headline was the page's title; the title is "Players" on every
          view now, and where things stand is the line under it, in bold. */}
      <PlayersHead on="/coach" group={inGroup?.id} listed={!!players.length} anyone={!!all.length}
                   invite={invite?.code ? `/join/${invite.code}` : null}>
        <span className="block"><b className="font-semibold text-on-surface">{lead.text}</b>{lead.action ? <> · {lead.action}</> : '.'}</span>
        {!!players.length && (training.length
          ? <span className="block">{trained} of {training.length} trained this week.</span>
          : <span className="block">{players.length === 1 ? 'Your one player is' : `All ${players.length} players are`} inactive.
              {terms?.mode === 'players_pay' && <> <Link href="/coach/billing" className={linkCls}>Billing</Link> shows who hasn&rsquo;t paid.</>}</span>)}
      </PlayersHead>

      {/* The rest of what needs them, in the same order: theirs to fix,
          then who's asking (their rows), then who to nudge. */}
      {!error && !!training.length && attention(rest(fix))}
      {/* Anyone who has since joined by link isn't asking any more (0022 clears
          these; this covers a database that hasn't run it). Drawn with no one
          waiting too (it draws nothing then), so a player just let in keeps
          their "Put them in" row when the page comes back without the request. */}
      <JoinRequests owner={role === 'owner'} requests={waiting.map((r) => ({ ...r, when: ago(r.created_at, academy.timeZone) }))}
                    groups={groups.map((g) => ({ id: g.id, name: g.name }))}
                    programs={content.programs.filter((p) => content.sessions.some((s) => s.program_id === p.id)).map((p) => ({ id: p.id, name: p.name }))} />
      {!error && !!training.length && nudge && nudge !== lead && attention([nudge])}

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


      {!!groups.length && (
        <nav className="scroll-x -mx-5 mt-6 flex gap-2 px-5 lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Filter by group">
          <Link href="/coach" aria-current={!inGroup ? 'page' : undefined} className={`chip shrink-0 ${!inGroup ? 'chip-on' : ''}`}><CheckIcon />Everyone</Link>
          {groups.map((g) => (
            <Link key={g.id} href={`/coach?group=${g.id}`} aria-current={inGroup?.id === g.id ? 'page' : undefined} className={`chip shrink-0 ${inGroup?.id === g.id ? 'chip-on' : ''}`}><CheckIcon />{g.name}</Link>
          ))}
        </nav>
      )}
      <GroupGone group={group} groups={content.groups} />

      {error && <p className="mt-4 text-body text-on-surface-variant">Couldn&rsquo;t load your players. Refresh to try again.</p>}

      {!!players.length && <Roster rows={rows} showGroups={!inGroup} />}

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
