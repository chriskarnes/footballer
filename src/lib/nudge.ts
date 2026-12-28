import { QUIET_DAYS, type Progress } from './progress';
import { setItems, type TeamDays, type WeekItem } from './academy-week';

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** When a player next has something to do: today, a later day this week, or neither. */
export type UpNext = { day: 'today' } | { day: string; title: string } | null;

/**
 * What a nudge can ask for, from the player's own week. Today only when
 * they've a session set for it and no practice, game or trainer that day:
 * asking a player to train at home on the night they're with you is the
 * app not paying attention. Otherwise their next session, by its day.
 */
export function upNext(week: WeekItem[], today: number, soccer: TeamDays, meets: number[] = []): UpNext {
  const busy = [...soccer.practice, ...soccer.games, ...soccer.trainer, ...meets].includes(today);
  const left = setItems(week).filter((i) => !i.done && i.weekday >= today).sort((a, b) => a.weekday - b.weekday);
  if (!busy && left[0]?.weekday === today) return { day: 'today' };
  const next = left.find((i) => i.weekday > today);
  return next ? { day: DAY[next.weekday], title: next.title } : null;
}

/** A nudge written from what the dashboard knows about a player's week, for the trainer to edit. */
export function nudgeDraft(first: string, pr: Pick<Progress, 'daysSince' | 'missed'>, next: UpNext): string {
  // The day by name, not "tomorrow": a note can be read a day late.
  const when = (today: string, other: string) => (!next ? other : 'title' in next ? `Your next one is ${next.title}, on ${next.day}.` : today);
  // Not "this week": the count reaches back into last week.
  const n = Math.max(1, pr.missed);
  if (pr.daysSince === null) {
    return next && 'title' in next ? `Hi ${first}, your first session is ready for ${next.day}. It’s ${next.title}.`
      : `Hi ${first}, your first session is ready. Want to give it a go ${next ? 'today' : 'on your next free day'}?`;
  }
  return pr.daysSince >= QUIET_DAYS
    ? `Hi ${first}, it’s been a little while. ${when('Want to get one session in today?', 'Want to get one in on your next free day?')}`
    : `Hi ${first}, you have ${n === 1 ? 'a session' : `${n} sessions`} to catch up on. ${when('Can you fit one in today?', 'Can you fit one in on your next free day?')}`;
}
