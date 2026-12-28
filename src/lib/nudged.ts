/**
 * The last nudge each player was sent, this week or last, and whether
 * they've opened it: "Nudged Tue · seen". Older ones say nothing. Pure.
 */
import { addDays, localDate, mondayOf, weekdayOf } from './progress';

/** A note_recipients row with its note, as the trainer's lists read them. */
export type NudgeRow = { user_id: string; seen_at: string | null; notes: { kind: string; created_at: string } | null };

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** When a nudge is too fresh to send another by default: sent today or yesterday. */
const FRESH_DAYS = 1;

/** Each player's latest nudge since last Monday. */
function latestNudges(rows: NudgeRow[], today: string, tz: string): Map<string, NudgeRow> {
  const from = addDays(mondayOf(today), -7);
  const latest = new Map<string, NudgeRow>();
  for (const r of rows) {
    if (r.notes?.kind !== 'nudge') continue;
    if (localDate(r.notes.created_at, tz) < from) continue;
    const had = latest.get(r.user_id);
    if (!had || had.notes!.created_at < r.notes.created_at) latest.set(r.user_id, r);
  }
  return latest;
}

/** Players nudged today or yesterday: left out of Nudge all unless ticked. */
export function justNudged(rows: NudgeRow[], today: string, tz: string): Set<string> {
  const since = addDays(today, -FRESH_DAYS);
  return new Set([...latestNudges(rows, today, tz)].filter(([, r]) => localDate(r.notes!.created_at, tz) >= since).map(([id]) => id));
}

/** Each player's latest nudge since last Monday, as a short line. */
export function nudgedLines(rows: NudgeRow[], today: string, tz: string): Map<string, string> {
  const monday = mondayOf(today);
  const out = new Map<string, string>();
  for (const [id, r] of latestNudges(rows, today, tz)) {
    const on = localDate(r.notes!.created_at, tz);
    const day = on === today ? 'today' : on >= monday ? DAY[weekdayOf(on)] : `last ${DAY[weekdayOf(on)]}`;
    out.set(id, `Nudged ${day}${r.seen_at ? ' · seen' : ''}`);
  }
  return out;
}
