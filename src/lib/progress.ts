/**
 * How a player is doing, from what the trainer dashboard already has: their
 * active week (plan_days) and the sessions they've finished. Pure, so it can
 * be checked without a database.
 *
 * Weeks run Monday to Sunday in the academy's time zone — the trainer's week,
 * which is the one they talk to players about.
 */

export type PlanDay = { weekday: number; slot: number; kind: string };
export type Done = { at: string; title?: string; minutes?: number | string | null; touches?: number | null };
export type Status = 'good' | 'warn' | 'bad';

export type Progress = {
  status: Status;
  /** Why, in a few words: "On track", "Missed 2 sessions", "No training in 12 days". */
  reason: string;
  hasPlan: boolean;
  /**
   * Nothing from their trainer this week: no set session and no "just for
   * you" drill. The trainer's to fix, not the player's: never red or amber,
   * never nudged (status is 'good'), and said as "Nothing set". Whether
   * they can train at all (inactive, not paying) is the trainer lists' to
   * add: an inactive player isn't asked about.
   */
  nothingSet: boolean;
  /** This week: sessions finished, sessions the plan asks for, and how many of those were due by today. */
  done: number; planned: number; due: number;
  /** Set sessions not done, this week's and last week's together, so Monday
   *  doesn't wipe last week's. Nothing older counts. */
  missed: number;
  /** The same, split: this week's from days already gone (today's is still
   *  to do), and last week's (`carried`). */
  missedThisWeek: number; missedLastWeek: number;
  daysSince: number | null;
  /** Weeks in a row, up to this one, with at least one session. */
  streak: number;
  /** Monday to Sunday: how many were planned and how many done on each day. */
  /** `covered`: that day's set sessions done, whichever day they were done
   *  on. A day is missed only when some of its sessions still aren't. */
  week: { date: string; planned: number; done: number; covered: number; today: boolean; future: boolean }[];
  /** The last four weeks, oldest first, this week last: sessions of any kind.
   *  Planned for this week only: what was set for past weeks isn't kept. */
  weeks: { monday: string; done: number; planned: number | null }[];
  /** The streak reached the start of what was read: it may be longer. */
  streakAtLeast: boolean;
  minutesThisWeek: number;
};

/** YYYY-MM-DD for an instant, on the wall calendar of `tz`. */
export function localDate(at: Date | string, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(typeof at === 'string' ? new Date(at) : at);
}

const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * 86400000);
/** 0 = Monday, as plan_days counts. */
export const weekdayOf = (d: string) => (new Date(toUtc(d)).getUTCDay() + 6) % 7;
export const mondayOf = (d: string) => addDays(d, -weekdayOf(d));
const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86400000);

/** A week without any training: red on the trainer's lists, whatever the plan says. */
export const QUIET_DAYS = 7;

// The reasons that say when they last trained, which summaryOf doesn't repeat.
const NOT_STARTED = 'Hasn’t started';
const quiet = (days: number) => `No training in ${days} days`;

export function progress(input: {
  planDays: PlanDay[]; done: Done[]; lastDone: string | null; now?: Date; tz: string;
  /** This week's set sessions done, by the weekday each was done: the same
   *  count the player's Train shows. Without it, every finished workout. */
  setDone?: number[];
  /** The same sessions, by the weekday each was set for. */
  setCovered?: number[];
  /** Where `done` starts (YYYY-MM-DD), so a streak that reaches it reads "at least". */
  since?: string;
  /** Last week's set sessions never done, Monday to Sunday. */
  carried?: number;
  /** Nothing from their trainer this week (see Progress.nothingSet). */
  nothingSet?: boolean;
}): Progress {
  const { tz } = input;
  const today = localDate(input.now ?? new Date(), tz);
  const monday = mondayOf(today);
  const sessions = input.planDays.filter((d) => d.kind !== 'rest');
  const perWeekday = Array.from({ length: 7 }, (_, i) => sessions.filter((d) => d.weekday === i).length);
  const planned = perWeekday.reduce((a, b) => a + b, 0);
  const hasPlan = planned > 0;

  const doneDates = input.done.map((d) => localDate(d.at, tz));
  const count = (from: string, to: string) => doneDates.filter((d) => d >= from && d <= to).length;

  // "x of y" counts the week's set sessions, as the player sees them: Speed,
  // free sessions and extras are training, but not what was set.
  const set = input.setDone;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const done = set ? set.filter((d) => d === i).length : count(date, date);
    const covered = input.setCovered ? input.setCovered.filter((d) => d === i).length : done;
    return { date, planned: perWeekday[i], done, covered, today: date === today, future: date > today };
  });
  const done = set ? set.length : count(monday, addDays(monday, 6));
  const due = week.filter((d) => !d.future).reduce((a, d) => a + d.planned, 0);
  const minutesThisWeek = Math.round(input.done
    .filter((d) => localDate(d.at, tz) >= monday)
    .reduce((a, d) => a + (Number(d.minutes) || 0), 0));

  const weeks = [3, 2, 1, 0].map((back) => {
    const m = addDays(monday, -7 * back);
    return { monday: m, done: count(m, addDays(m, 6)), planned: back === 0 ? planned : null };
  });

  let streak = 0, streakAtLeast = false;
  for (let back = 0; ; back++) {
    const m = addDays(monday, -7 * back);
    // Read back to the start of what we have: past it, unknown, not a gap.
    if (input.since && m < input.since) { streakAtLeast = true; break; }
    if (count(m, addDays(m, 6))) streak++;
    else if (back === 0) continue; // this week isn't over; don't break the streak for it yet
    else break;
    if (back > 52) break;
  }

  const last = input.lastDone ? localDate(input.lastDone, tz) : null;
  const daysSince = last ? daysBetween(last, today) : null;

  // This week and last, not since Monday: a week skipped is still there on
  // Monday, when it was wiped and read "On track". Each is named, so a
  // trainer knows which week it was. This week's counts days already gone,
  // as the week's list and dots do: today's session is "to do" until the day
  // is over, not missed at breakfast. Done on another day still covers its own.
  const missedThisWeek = week.filter((d) => !d.future && !d.today).reduce((a, d) => a + Math.max(0, d.planned - d.covered), 0);
  const missedLastWeek = input.carried ?? 0;
  const missed = missedThisWeek + missedLastWeek;

  // Silence outranks the plan: a player who hasn't trained in a week needs a
  // message whatever this week's arithmetic says.
  let status: Status; let reason: string;
  const nothingSet = !!input.nothingSet;
  // The words are a trainer's, not a dashboard's: "Missed 2 sessions", not
  // "2 behind". Ahead of the plan is on track too; a trainer acts on neither.
  // With no plan it's "Training", not "Active": Active is the word for a
  // player who is switched on (0040), and the two sat side by side.
  // Given nothing, a player can't be behind on it: the trainer is asked to
  // set something (the Players page), not to nudge them about it.
  if (nothingSet) { status = 'good'; reason = 'Nothing set'; }
  else if (daysSince === null) { status = 'bad'; reason = NOT_STARTED; }
  else if (daysSince >= QUIET_DAYS) { status = 'bad'; reason = quiet(daysSince); }
  else if (hasPlan || missed) {
    if (missed) { status = missed >= 2 ? 'bad' : 'warn'; reason = missedLabel(missedThisWeek, missedLastWeek); }
    else { status = 'good'; reason = 'On track'; }
  } else if (daysSince <= 3) { status = 'good'; reason = 'Training'; }
  else { status = 'warn'; reason = quiet(daysSince); }

  return { status, reason, hasPlan, nothingSet, done, planned, due, missed, missedThisWeek, missedLastWeek, daysSince, streak, streakAtLeast, week, weeks, minutesThisWeek };
}

/**
 * "Missed 1 this week", "Missed 2 last week", or with both "Missed 1 this
 * week, 2 last week": the week is the first thing a trainer asks about a
 * miss. Short, to sit in a tag beside Nudge on a phone; the tag breaks a
 * long one at its comma.
 */
export function missedLabel(thisWeek: number, lastWeek: number): string {
  if (thisWeek && lastWeek) return `Missed ${thisWeek} this week, ${lastWeek} last week`;
  return thisWeek ? `Missed ${thisWeek} this week` : `Missed ${lastWeek} last week`;
}

/** "today", "yesterday", "3 days ago", "never". */
export function sinceLabel(days: number | null): string {
  if (days === null) return 'never';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/**
 * How many trained, for the trainer's headline: this week, or last week
 * until someone has. "0 of 17 trained this week" was the biggest thing on
 * the page every Monday morning, before anyone had a session to do.
 */
export function trainedCount(list: Pick<Progress, 'weeks' | 'minutesThisWeek'>[]): { trained: number; when: 'this week' | 'last week' } {
  const now = list.filter((p) => (p.weeks[3]?.done ?? 0) > 0 || p.minutesThisWeek > 0).length;
  return now ? { trained: now, when: 'this week' }
    : { trained: list.filter((p) => (p.weeks[2]?.done ?? 0) > 0).length, when: 'last week' };
}

/** Worst first, then those with nothing set, then the longest silence, then by name. */
export function byAttention<T extends { progress: Progress; name: string }>(a: T, b: T) {
  const rank = (p: Progress) => (p.nothingSet ? 2 : { bad: 0, warn: 1, good: 3 }[p.status]);
  return rank(a.progress) - rank(b.progress)
    || (b.progress.daysSince ?? 1e9) - (a.progress.daysSince ?? 1e9)
    || a.name.localeCompare(b.name);
}

/**
 * The second line under a player's name: the week's count, or when they last
 * trained — whichever the reason doesn't already say. "No training in 13
 * days" needs nothing after it; "On track" needs the count.
 */
export function detailOf(p: Progress): string | null {
  // "Nothing set" says nothing about them: when they last trained does.
  if (p.nothingSet) return p.daysSince === null ? 'hasn’t started' : `last trained ${sinceLabel(p.daysSince)}`;
  if (p.daysSince === null || p.daysSince >= QUIET_DAYS) return null;
  if (p.hasPlan) return `${p.done} of ${p.planned} this week`;
  // No plan: the reason is the days since, unless they trained in the last three.
  return p.daysSince > 3 ? null : `last trained ${sinceLabel(p.daysSince)}`;
}

/**
 * The line under a player's name on their page: "2 of 4 this week · trained
 * 2 days ago · 1 week in a row". A part that doesn't apply is left out: no
 * plan, no count; no streak, no streak. `tagged`: their reason is in a tag
 * beside it, so when it already says when they last trained ("No training
 * in 12 days"), the line doesn't say it again.
 */
export function summaryOf(p: Progress, { tagged = false } = {}): string {
  const said = tagged && (p.reason === NOT_STARTED || (p.daysSince !== null && p.reason === quiet(p.daysSince)));
  const line = [
    // Nothing set, the count is their own training's: not a plan they're on.
    p.hasPlan && !p.nothingSet ? `${p.done} of ${p.planned} done this week` : null,
    said ? null : p.daysSince === null ? 'hasn’t started' : `trained ${sinceLabel(p.daysSince)}`,
    p.streak ? `${p.streak}${p.streakAtLeast ? '+' : ''} ${p.streak === 1 && !p.streakAtLeast ? 'week' : 'weeks'} in a row` : null,
  ].filter(Boolean).join(' · ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** "Dec 7 – 13", or across a month "Nov 30 – Dec 6": a week from its Monday, or the weeks up to the one from `last`. */
export function weekRange(monday: string, last = monday): string {
  const sunday = addDays(last, 6);
  const fmt = (d: string, month: boolean) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...(month ? { month: 'short' } : {}), day: 'numeric' })
    .format(new Date(toUtc(d)));
  return `${fmt(monday, true)} – ${fmt(sunday, monday.slice(5, 7) !== sunday.slice(5, 7))}`;
}

/** A week before this one: what they finished, and what was set when that's still known. */
export type PastWeek = { monday: string; sessions: Done[]; set: { planned: number; done: number } | null };

/**
 * Their weeks before this one, newest first, each with its sessions in the
 * order they did them: the History on a player's page. Up to `count`, and
 * none from before they joined, nor from before `since` (the start of what
 * was read), which would look empty when it may not have been.
 *
 * What was set is known for last week only (`lastWeek`, built again as the
 * trainer lists build it for what was missed): older weeks aren't kept, so
 * they say what was done, not what was asked.
 */
export function pastWeeks(input: {
  done: Done[]; tz: string; now?: Date; count?: number; since?: string;
  /** When they joined, as a time. */
  joined?: string | null;
  lastWeek?: { planned: number; done: number } | null;
}): PastWeek[] {
  const { tz } = input;
  const monday = mondayOf(localDate(input.now ?? new Date(), tz));
  const joined = input.joined ? localDate(input.joined, tz) : null;
  const dated = input.done.map((d) => ({ d, day: localDate(d.at, tz) })).sort((a, b) => a.d.at.localeCompare(b.d.at));
  const weeks: PastWeek[] = [];
  for (let back = 1; back <= (input.count ?? 8); back++) {
    const m = addDays(monday, -7 * back), sunday = addDays(m, 6);
    if ((joined && sunday < joined) || (input.since && m < input.since)) break;
    weeks.push({
      monday: m,
      sessions: dated.filter((x) => x.day >= m && x.day <= sunday).map((x) => x.d),
      set: back === 1 && input.lastWeek?.planned ? input.lastWeek : null,
    });
  }
  return weeks;
}

/** "0 of 3" where what was set is known, else "2 done", or "No training". */
export function pastWeekLine(w: PastWeek): string {
  if (w.set) return `${w.set.done} of ${w.set.planned}`;
  return w.sessions.length ? `${w.sessions.length} done` : 'No training';
}

/** One week as it is, or a run of quiet ones: `from` is the oldest Monday, `to` the newest. */
export type HistoryRow = { week: PastWeek } | { from: string; to: string; weeks: number };

/** History with two or more quiet weeks in a row as one row. A week where
 *  something was set is never quiet: its "0 of 3" says what was asked. */
export function foldQuiet(weeks: PastWeek[]): HistoryRow[] {
  const rows: HistoryRow[] = [];
  for (let i = 0; i < weeks.length;) {
    let j = i;
    while (j < weeks.length && !weeks[j].sessions.length && !weeks[j].set) j++;
    if (j - i > 1) { rows.push({ from: weeks[j - 1].monday, to: weeks[i].monday, weeks: j - i }); i = j; }
    else rows.push({ week: weeks[i++] });
  }
  return rows;
}
