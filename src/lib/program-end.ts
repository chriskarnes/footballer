/**
 * Programs in their last week, or over while players still follow them: a
 * group's, or one set for a player alone. What the Groups list, a group's
 * page and the Players page all say, worked out once so they agree.
 *
 * A program's last week is the one programWeek calls its last (week n of
 * n); after that, programWeek gives nothing and the program gives no one
 * any sessions. Pure.
 */
import { mondayOf, weekdayOf } from './progress';
import type { GroupRow, PlayerProgramRow, ProgramRow } from './academy-week';

export type ProgramEnd = {
  kind: 'group' | 'player';
  /** The group's id, or the player's. */
  id: string;
  /** Over (true), or in its last week (false). */
  ended: boolean;
  /** "U14 Attackers finishes its program Sunday", "U10 Ball Masters’ program has ended". */
  text: string;
  /** The same without the name, where the name is already said: "Finishes its program Sunday". */
  short: string;
  /** Where to pick what's next: the group's details, or the player. Null for
   *  a group in its last week before 0049 has run: it holds one program, so
   *  picking now would take the rest of this week away (PICK_LATER instead). */
  href: string | null;
};

/** Said in place of a button in a group's last week, while a next program can't be lined up. */
export const PICK_LATER = 'Pick the next one from Monday.';

/** When a program in its last week finishes, said on `today`. */
export const finishDay = (today: string) => (weekdayOf(today) === 6 ? 'today' : 'Sunday');

/** Which week of a program today is in, from 1, and past its length once it's over. */
const weekNow = (startsOn: string, today: string) =>
  Math.floor((Date.parse(mondayOf(today)) - Date.parse(mondayOf(startsOn))) / (7 * 86400000)) + 1;

/** "U10 Ball Masters’", "Nora L.’s". */
export const possessive = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);

export function programEnds(input: {
  today: string;
  groups: GroupRow[];
  memberships: { group_id: string; user_id: string }[];
  programs: ProgramRow[];
  playerPrograms: PlayerProgramRow[];
  /** Whose week a program still makes: players who can train and aren't on
   *  Built weeks. A group with none of them left in it says nothing. */
  follows?: (userId: string) => boolean;
  /** Players' names, for programs of their own. Without a name, left out. */
  names?: Map<string, string>;
  /** Groups can hold a next program (0049): one in its last week can pick it now. */
  canLineUp?: boolean;
}): ProgramEnd[] {
  const { today } = input;
  const follows = input.follows ?? (() => true);
  const when = finishDay(today);
  const programs = new Map(input.programs.map((p) => [p.id, p]));
  const stage = (startsOn: string, programId: string) => {
    const p = programs.get(programId);
    if (!p) return null;
    const n = weekNow(startsOn, today);
    return n > p.weeks ? 'ended' : n === p.weeks ? 'last' : null;
  };
  const out: ProgramEnd[] = [];

  for (const g of input.groups) {
    if (g.archived || !g.program_id || !g.starts_on) continue;
    const at = stage(g.starts_on, g.program_id);
    if (!at) continue;
    // What's next is lined up already: nothing for the trainer to do.
    if (at === 'last' && g.next_program_id && g.next_starts_on) continue;
    if (!input.memberships.some((m) => m.group_id === g.id && follows(m.user_id))) continue;
    out.push(at === 'ended'
      ? { kind: 'group', id: g.id, ended: true, text: `${possessive(g.name)} program has ended`, short: 'Its program has ended', href: `/coach/groups/${g.id}?next=1` }
      : { kind: 'group', id: g.id, ended: false, text: `${g.name} finishes its program ${when}`, short: `Finishes its program ${when}`, href: input.canLineUp ? `/coach/groups/${g.id}?next=1` : null });
  }

  const seen = new Set<string>();
  for (const pp of input.playerPrograms) {
    const name = input.names?.get(pp.user_id);
    if (!name || !follows(pp.user_id)) continue;
    const at = stage(pp.starts_on, pp.program_id);
    if (!at || seen.has(`${pp.user_id}:${at}`)) continue;
    seen.add(`${pp.user_id}:${at}`);
    out.push(at === 'ended'
      ? { kind: 'player', id: pp.user_id, ended: true, text: `${possessive(name)} program has ended`, short: 'Their program has ended', href: `/coach/players/${pp.user_id}` }
      : { kind: 'player', id: pp.user_id, ended: false, text: `${possessive(name)} program finishes ${when}`, short: `Their program finishes ${when}`, href: `/coach/players/${pp.user_id}` });
  }

  // Over first: those players may have nothing from it already.
  return out.sort((a, b) => Number(b.ended) - Number(a.ended) || a.text.localeCompare(b.text));
}
