import type { WeekItem, TeamDays } from './academy-week';
import { dayKind, dayTitle } from './train-day';

/** A day Speed steps aside, and what for: the band's headline, then a row's few words. */
export type Aside = { title: string; row: string };
/** By weekday, 0 = Monday. A day that isn't here is free for Speed. */
export type AsideDays = Partial<Record<number, Aside>>;

/**
 * The days of this week Speed isn't put forward: a game, time with their
 * trainer, team practice, or a day with a session from their trainer's week.
 * Its sessions stay listed there for a player who wants one, never as what
 * today is for.
 */
export function asideDays(
  week: { items: Pick<WeekItem, 'kind' | 'weekday' | 'done' | 'doneOn'>[]; schedule: TeamDays | null; groups: { day: number | null }[] },
  trainer: string | null,
): AsideDays {
  const out: AsideDays = {};
  for (let d = 0; d < 7; d++) {
    const kind = dayKind(d, week.schedule, week.groups);
    if (kind !== 'rest') {
      const title = dayTitle(kind, trainer);
      out[d] = { title, row: kind === 'game' ? 'Game day, rest up' : `Optional · ${title}` };
      // A "Just for you" drill is a few minutes and has no day of its own.
    } else if (week.items.some((i) => i.kind !== 'addon' && (i.done ? i.doneOn ?? i.weekday : i.weekday) === d)) {
      const title = `${trainer ? `${trainer}’s` : 'Your trainer’s'} session`;
      out[d] = { title, row: `Optional · ${title}` };
    }
  }
  return out;
}
