/**
 * Who a program's page lists, and where each is in it: players given it
 * straight (their own week 1, the day it was given) and groups following
 * it. Pure, so the page and its tests agree.
 */
import { programWeek } from './academy-week';
import { shortDate } from './dates';

export type Place =
  | { state: 'on'; week: number; line: string }
  | { state: 'starts'; line: string }
  | { state: 'finished'; line: string };

/**
 * Where someone is in a program today: "Week 2 of 6", "Starts Dec 21" or
 * "Finished". Week 1 is the week the start falls in, as programWeek has it,
 * so one starting later this week is already on week 1.
 */
export function programPlace(startsOn: string, weeks: number, today: string): Place {
  const n = programWeek(startsOn, weeks, today);
  if (n !== null) return { state: 'on', week: n, line: `Week ${n} of ${weeks}` };
  if (startsOn > today) return { state: 'starts', line: `Starts ${shortDate(startsOn)}` };
  return { state: 'finished', line: 'Finished' };
}

const RANK: Record<Place['state'], number> = { on: 0, starts: 1, finished: 2 };

/** On it now first, then starting later, then finished; by name within each. */
export const byPlace = (a: { place: Place; name: string }, b: { place: Place; name: string }) =>
  RANK[a.place.state] - RANK[b.place.state] || a.name.localeCompare(b.name);

/** "Sam R.", "Sam R. and Ana K.", "Sam R., Ana K. and 2 more". */
export function nameList(names: string[]): string {
  if (names.length <= 2) return names.join(' and ');
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}
