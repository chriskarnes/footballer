import { QUIET_DAYS, type Progress } from './progress';

/** A nudge written from what the dashboard knows about a player's week, for the trainer to edit. */
export function nudgeDraft(first: string, pr: Pick<Progress, 'daysSince' | 'missed'>): string {
  // Not "this week": the count reaches back into last week.
  const n = Math.max(1, pr.missed);
  return pr.daysSince === null
    ? `Hi ${first}, your first session is ready. Want to give it a go today?`
    : pr.daysSince >= QUIET_DAYS
      ? `Hi ${first}, it’s been a little while. Want to get one session in today?`
      : `Hi ${first}, you have ${n === 1 ? 'a session' : `${n} sessions`} to catch up on. Can you fit one in today?`;
}
