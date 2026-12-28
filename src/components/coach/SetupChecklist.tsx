import Link from 'next/link';
import { PageHead } from './PageHead';
import { BlockCard } from './BlockCard';
import { InviteLink } from './InviteLink';
import { FinishSetup, ListedSwitch, SetupYou } from './Setup';
import { AvatarPicker } from '@/components/AvatarPicker';
import { TickMark } from '@/components/TickMark';
import { zoneName } from '@/lib/dates';
import type { AcademyContent } from '@/lib/academy-data';
import { firstSession, setupSteps, STEPS_BEFORE_FINISH, type Setup } from '@/lib/setup';

const BACK = 'back=/coach/setup';

/**
 * The setup checklist itself (/coach/setup): three cards (you, your first
 * session, invite), the first one not done open, the done ones showing what
 * they hold with a way to change it.
 */
export function SetupChecklist({ name, email, setup: s, content, profile, invite, players }: {
  name: string; email: string; setup: Setup;
  content: Pick<AcademyContent, 'drills' | 'library' | 'sessions'>;
  profile: { name: string; photoAt: string | null }; invite: string | null; players: number;
}) {
  const first = firstSession(content);
  // A session started but short of three drills: back into it, not a second one.
  const started = first ? null : content.library[0] ?? null;
  const done = setupSteps(s, content);
  const current = done.findIndex((d) => !d);

  const steps: { title: string; why: string; done: string | null; body: React.ReactNode }[] = [
    {
      title: 'You',
      why: 'Your name and photo go next to everything your players see from you.',
      done: s.you ? `${profile.name} · ${zoneName(s.timeZone)}` : null,
      body: (
        <>
          {/* The step's line already says where the photo goes. */}
          <div className="mt-4"><AvatarPicker name={profile.name} email={email} updatedAt={profile.photoAt} note="Optional." /></div>
          <SetupYou name={profile.name} timeZone={s.timeZone} fresh={!s.you} />
          <Link href="/coach/brand" className="mt-3 inline-block text-body font-semibold text-on-surface underline underline-offset-4">
            Your colors and logo
          </Link>
        </>
      ),
    },
    {
      title: 'Your first session',
      why: 'Three drills or more, in order. Write the drills as you go.',
      done: first ? `${first.name} · ${first.drills} drills` : null,
      body: started ? (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href={`/coach/sessions/${started.id}?${BACK}`} className="btn-primary pressable">Add drills to {started.name}</Link>
          <Link href={`/coach/sessions/new?${BACK}`} className="btn-ghost pressable min-h-13">Start a new one</Link>
        </div>
      ) : <Link href={`/coach/sessions/new?${BACK}`} className="btn-primary pressable mt-4">Build a session</Link>,
    },
    {
      title: 'Invite',
      why: 'Send this link to your players.',
      done: s.done ? (s.listed ? 'Finished · in Find your trainer' : 'Finished · invite link only') : null,
      body: (
        <>
          {invite
            ? <InviteLink path={`/join/${invite}`} role="player" canRotate={false} />
            : <p className="mt-3 text-body text-on-surface-variant">No invite link yet.</p>}
          {!!players && <p className="mt-3 text-body font-semibold text-on-surface">{players} {players === 1 ? 'player has' : 'players have'} joined.</p>}
          {s.done
            ? <div className="mt-4"><ListedSwitch initial={s.listed} /></div>
            : <FinishSetup ready={done.slice(0, STEPS_BEFORE_FINISH).every(Boolean)} />}
        </>
      ),
    },
  ];

  return (
    <div className="animate-pop">
      {/* Once finished it's finished: a step that later slips (a drill
          deleted) doesn't turn "Setup finished" into "2 of 3". No line under
          the title: the eyebrow says where it stands and the steps say the rest. */}
      <PageHead eyebrow={s.done ? 'Setup finished' : `${done.filter(Boolean).length} of ${done.length} done`} title={s.done ? 'Setup' : `Set up ${name}`} />
      {!s.ready && (
        <p role="status" className="card-flat mt-4 px-4 py-3 text-body font-semibold text-on-surface">
          Your progress here isn’t saved yet. It will be once this is switched on.
        </p>
      )}

      <ol className="mt-6 space-y-3">
        {steps.map((st, i) => {
          const isDone = done[i];
          const open = i === current;
          return (
            // The step they're on is the page's block; the rest stay white.
            open ? (
              <BlockCard key={st.title} as="li" eyebrow={`Step ${i + 1}`} title={st.title} line={st.why}>{st.body}</BlockCard>
            ) : (
            <li key={st.title} className="card p-5">
              <div className="flex items-start gap-3">
                <span className="-ml-1 -mt-1 shrink-0">
                  {isDone ? <TickMark on /> : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-outline text-title font-bold text-on-surface-variant">{i + 1}</span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-title font-bold leading-snug text-on-surface">{st.title}</h2>
                  <p className="mt-0.5 text-body-lg leading-snug text-on-surface-variant">
                    {isDone ? st.done : st.why}
                  </p>
                </div>
              </div>
              {/* A done step can be opened again to change it. */}
              {isDone && (
                <details className="mt-1 pl-13">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-body font-semibold text-on-surface-variant underline underline-offset-4 [&::-webkit-details-marker]:hidden">Change</summary>
                  <div>{st.body}</div>
                </details>
              )}
            </li>
            )
          );
        })}
      </ol>
    </div>
  );
}
