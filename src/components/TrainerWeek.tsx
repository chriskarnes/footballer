import Link from 'next/link';
import { getTrainer, type MyWeek } from '@/lib/player-week';
import { getUnread } from '@/lib/notes';
import { MoveDay } from './MoveDay';
import { setItems } from '@/lib/academy-week';
import { SoccerDaysPanel } from './SoccerDays';
import { AddSession } from './AddSession';
import { Avatar } from './Avatar';
import { BandTag, BandTitle, BrandBand } from './BrandBand';
import { StartLink } from './StartLink';
import { TickMark } from './TickMark';
import { SpeedInvite } from './SpeedInvite';
import { nextMeeting } from '@/lib/next-meeting';
import { speedAllowed } from '@/lib/speed-gate';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const Tick = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor"
       strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
);

/**
 * A player's week from their trainer, set for a ten-year-old: the next
 * session and one big Start, the week as seven marks, then the week as a
 * list. Nothing else. Where a session comes from, which group it belongs to
 * and how the week was fitted are the trainer's business, not the player's;
 * soccer days live on Me once they've been answered.
 *
 * The trainer is in the band: their newest unread note (or what they said
 * about this session) in their words, with their face, just above Start, and
 * when the player next sees them. The band is the compact one, so Start and
 * the first of the week fit on a small phone together.
 *
 * With the week done, the band says so and has the one way on: a bonus
 * session if their trainer allows extras and there's one left, else Speed if
 * their trainer offers it. No week strip then; seven ticks would only say
 * "done" again. On a game day it's rest instead.
 *
 * With nothing left for today but more to come, it's "Done for today!" (or
 * "Rest day", "Game day") and when the next one is, with no Start: a session
 * headlined with a big Start read as "do this now", even with Thursday in
 * small print above it. The week below still opens any of them.
 */
export async function TrainerWeek({ week }: { week: MyWeek }) {
  const { items, today, schedule } = week;
  const [trainer, unread, speed] = await Promise.all([getTrainer().catch(() => null), getUnread(), speedAllowed().catch(() => true)]);
  // The set sessions, as the trainer's pages count them: not extras.
  const set = setItems(items);
  const done = set.filter((i) => i.done).length;
  // A set session first (a missed one is "Missed Monday"); a "Just for you"
  // drill or an extra isn't due, so it's only ever next, never missed.
  // Last, one placed on an earlier day and still undone: the week isn't done
  // while a "Just for you" from Monday waits. Only the trainer's: an extra of
  // their own from an earlier day, never done, was theirs to skip, and the
  // week is done without it.
  // With nothing of today's own left: a missed one to catch up on, as Extra
  // session asks, unless they've trained today already (one a day is
  // plenty); else a later day's, which the band says is for that day.
  const doneToday = items.some((i) => i.done && (i.doneOn ?? i.weekday) === today);
  const upcoming = set.find((i) => !i.done && i.weekday >= today);
  const missed = set.find((i) => !i.done && i.weekday < today);
  const next = (upcoming && (upcoming.weekday === today || doneToday || !missed) ? upcoming : missed ?? upcoming)
    ?? items.find((i) => !i.done && i.weekday >= today) ?? items.find((i) => !i.done && i.kind === 'addon') ?? null;
  // Only a set session is missed; an extra from an earlier day is just this week's.
  const extraLate = !!next && next.weekday < today && !set.includes(next);
  const weekDone = !next && items.length > 0;
  const gameDay = !!schedule?.games.includes(today);
  // Nothing left for today; the next one is on a later day.
  const later = !!next && next.weekday > today;
  const nextDay = next ? (next.weekday === today + 1 ? 'tomorrow' : DAYS[next.weekday]) : '';

  // One or two words on which day the headline is about.
  const when = !next || extraLate ? 'This week'
    : next.weekday >= today ? 'Today'
    : `Missed ${DAYS[next.weekday]}`;

  // The trainer's words for the band: a note they sent, newest unread first,
  // else what they said about this session. A note from another trainer
  // here gets that trainer's initial, not the owner's photo.
  const note = unread[0] ?? null;
  // What they said about a later day's session waits for that day.
  const said = note ? note.body : later ? null : next?.note ?? null;
  const author = note ? note.author : trainer?.name ?? null;
  const theirs = !note || (!!trainer?.name && note.author.split(' ')[0] === trainer.name);
  // When they next see their trainer, from their group's meeting day.
  const meetLabel = nextMeeting(week.groups, today, week.timeZone);

  return (
    <section>
      <BrandBand compact>
        <BandTag>{when}</BandTag>
        {weekDone ? <DoneTitle>Week done!</DoneTitle>
          : later ? (doneToday ? <DoneTitle>Done for today!</DoneTitle> : <BandTitle>{gameDay ? 'Game day' : 'Rest day'}</BandTitle>)
          : <BandTitle>{next ? next.title : 'Nothing yet'}</BandTitle>}
        {later && next ? (
          <p className="mt-2 text-title-sm font-semibold text-on-surface-brand-variant">
            {gameDay && !doneToday ? 'Rest up. ' : ''}Next up {nextDay}: {next.title}
          </p>
        ) : (!weekDone || gameDay) && (
          <p className="mt-2 text-title-sm font-semibold text-on-surface-brand-variant">
            {next ? `${next.minutes} min · ${next.drills} ${next.drills === 1 ? 'drill' : 'drills'}`
              : weekDone ? 'Game day. Rest up.' : 'Your trainer hasn’t set this week yet.'}
          </p>
        )}
        {/* The trainer, in their words, where the player is about to press. */}
        {said && (
          <TrainerSays href={note ? '/me/notes' : null} body={said}
                       name={author} photo={theirs ? trainer?.photo ?? null : null} more={note ? unread.length - 1 : 0} />
        )}
        {next && !later && (
          <StartLink href={`/train/${next.kind}/${next.ref}`} seen={note?.id}
                     className="btn-primary btn-on-brand btn-big pressable mt-4 w-full">
            Start
          </StartLink>
        )}
        {weekDone && !gameDay && (
          week.more && !week.more.why ? <AddSession why={null} inBand />
          : speed ? <SpeedInvite trainer={trainer?.name ?? null} onBrand className="mt-4" />
          : null
        )}
        {!weekDone && <WeekStrip items={items} today={today} nextDay={next?.weekday ?? null} />}
        {meetLabel && (
          <p className="mt-2 text-body-lg font-semibold text-on-surface-brand-variant">
            Next with {trainer?.name ?? 'your trainer'}: {meetLabel}
          </p>
        )}
      </BrandBand>

      {items.length > 0 && (
        <>
          <div className="mb-3 mt-5 flex items-baseline justify-between gap-3">
            <h2 className="h-sec">Your week</h2>
            {set.length > 0 && <p className="text-body-lg font-bold text-on-surface-variant">{done} of {set.length} done</p>}
          </div>
          {/* Built like a drill in the session: the same tick mark, the same
              type, and the whole card lit on hover and press. The tick here is
              only a mark; the card opens the session, where the ticking is. */}
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.key} className="card card-press flex items-center gap-1.5 p-3">
                <Link href={`/train/${it.kind}/${it.ref}`} className="card-hit flex min-w-0 flex-1 items-center gap-1.5 text-left">
                  <span className="flex size-13 shrink-0 items-center justify-center"><TickMark on={it.done} /></span>
                  <span className="min-w-0 flex-1 py-2 pl-1.5 pr-1">
                    {/* The tick is hidden from screen readers; say it in words. */}
                    {it.done && <span className="sr-only">Done: </span>}
                    <span className="block text-title font-bold leading-snug text-on-surface">{it.title}</span>
                    {/* How long, so a player can pick one that fits the time they have. */}
                    <span className="mt-1 block text-title-sm font-semibold text-on-surface-variant">
                      {it.minutes} min{!it.done && it.weekday < today && set.includes(it) ? ' · Missed' : ''}
                    </span>
                  </span>
                </Link>
                {it.done
                  ? <span className="shrink-0 pr-2 text-body-sm font-bold text-on-surface-variant">{DAYS[it.doneOn ?? it.weekday].slice(0, 3)}</span>
                  : <MoveDay itemKey={it.key} weekday={it.weekday} placed={it.placed ?? it.weekday} title={it.title} today={today} games={schedule?.games} />}
              </li>
            ))}
          </ul>
        </>
      )}

      {/* With the week done, the band has it. */}
      {week.more && !weekDone && <AddSession why={week.more.why} />}

      {/* Asked once, here, because the answer moves the sessions above. After
          that it's a setting, and settings are on Me. */}
      {!schedule && items.some((i) => i.kind !== 'addon') && (
        <div className="mt-4"><SoccerDaysPanel days={null} /></div>
      )}
    </section>
  );
}

/** A band headline with the done badge beside it: the week, or today. */
function DoneTitle({ children }: { children: string }) {
  // In the line with the last word: beside the block, a wrapped "Done for
  // today!" left the badge out at the far edge; loose, it wrapped alone.
  const at = children.lastIndexOf(' ') + 1;
  return (
    <BandTitle>
      {children.slice(0, at)}
      <span className="whitespace-nowrap">
        {children.slice(at)}
        <span className="ml-3 inline-flex h-8 w-8 items-center justify-center rounded-full align-[0.1em] accent-badge">
          <Tick className="h-4 w-4" />
        </span>
      </span>
    </BandTitle>
  );
}

/**
 * Monday to Sunday in the band. Today is the lit column; a tick is a session
 * done, on the day it was done; the solid disc is the session in the
 * headline; a ring is one still to come; a rest day is a speck.
 */
function WeekStrip({ items, today, nextDay }: { items: MyWeek['items']; today: number; nextDay: number | null }) {
  return (
    <ol className="mt-3 flex max-w-sm justify-between" aria-label="This week">
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
        const todo = items.filter((x) => !x.done && x.weekday === i);
        const doneHere = items.some((x) => x.done && (x.doneOn ?? x.weekday) === i);
        const isToday = i === today;
        const label = `${DAYS[i]}${isToday ? ' (today)' : ''}: ${todo.length ? `${todo.length} to do` : doneHere ? 'done' : 'rest'}`;
        return (
          <li key={i} aria-current={isToday ? 'date' : undefined}
              className={`flex w-10 flex-col items-center gap-1 rounded-full pb-1 pt-1 ${isToday ? 'bg-[color-mix(in_srgb,var(--app-on-surface-brand)_18%,transparent)]' : ''}`}>
            {/* Read as words: a label on a list item is often skipped, which
                left "M, T, W" and nothing about the day. */}
            <span className="sr-only">{label}</span>
            <span aria-hidden="true" className={`text-body-sm font-extrabold text-on-surface-brand ${isToday ? '' : 'opacity-70'}`}>{d}</span>
            <span className="flex h-6 w-6 items-center justify-center">
              {!todo.length && doneHere ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full accent-badge">
                  <Tick className="h-3 w-3" />
                </span>
              ) : todo.length ? (
                <span className={`h-6 w-6 rounded-full ${i === nextDay ? 'bg-on-surface-brand' : 'ring-[2.5px] ring-inset ring-on-surface-brand'}`} />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-on-surface-brand opacity-40" />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * A line from the trainer in the band: their face and their words, one line,
 * so Start and the week still fit on a small phone. A note opens the notes
 * page, where the rest of it is.
 */
function TrainerSays({ href, body, name, photo, more }: {
  href: string | null; body: string; name: string | null; photo: string | null; more: number;
}) {
  const inner = (
    <>
      {(name || photo) && <Avatar name={name} src={photo} className="h-9 w-9 text-body" onBrand />}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 text-title-sm font-semibold leading-snug text-on-surface-brand">&ldquo;{body}&rdquo;</span>
        {more > 0 && <span className="mt-0.5 block text-body font-semibold text-on-surface-brand-variant">+{more} more</span>}
      </span>
    </>
  );
  return href
    ? <Link href={href} className="pressable mt-3 flex items-center gap-3 rounded-medium">{inner}</Link>
    : <p className="mt-3 flex items-center gap-3">{inner}</p>;
}
