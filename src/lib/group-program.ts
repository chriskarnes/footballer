/**
 * A group's next program, lined up while this one is still running (0049).
 * The row holds both; from the Monday the next one starts, it is the
 * group's program. Pure, and worked out from the date alone, so nothing has
 * to run at midnight and every screen changes over at once.
 */
import { addDays, mondayOf } from './progress';
import type { GroupRow } from './academy-week';

type Runs = Pick<GroupRow, 'program_id' | 'starts_on' | 'next_program_id' | 'next_starts_on' | 'was'>;
type Run = { program_id: string | null; starts_on: string | null };

/** The program a group is on in the week `day` falls in, and when that one started. */
export function runIn(g: Runs, day: string): Run {
  const monday = mondayOf(day);
  if (g.next_program_id && g.next_starts_on && monday >= mondayOf(g.next_starts_on)) return { program_id: g.next_program_id, starts_on: g.next_starts_on };
  if (g.was && g.starts_on && monday < mondayOf(g.starts_on)) return g.was;
  return { program_id: g.program_id, starts_on: g.starts_on };
}

/**
 * The group as it stands today: a next program that has started is its
 * program, and the one before is kept in `was`, for last week's sessions.
 */
export function groupNow<T extends Runs>(g: T, today: string): T {
  if (!g.next_program_id || !g.next_starts_on) return g;
  if (mondayOf(today) < mondayOf(g.next_starts_on)) return g;
  return {
    ...g, program_id: g.next_program_id, starts_on: g.next_starts_on, next_program_id: null, next_starts_on: null,
    was: { program_id: g.program_id, starts_on: g.starts_on },
  };
}

/**
 * The Monday a next program starts: the one after this program's last week.
 * Never one that's gone: saved from a page left open past the end, it
 * starts this week.
 */
export function nextStart(startsOn: string, weeks: number, today: string): string {
  const after = addDays(mondayOf(startsOn), weeks * 7);
  const now = mondayOf(today);
  return after > now ? after : now;
}
