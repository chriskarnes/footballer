import { QUIET_DAYS, type Progress } from './progress';

/** A nudge written from what the dashboard knows about a player's week, for the trainer to edit. */
export function nudgeDraft(first: string, pr: Pick<Progress, 'daysSince' | 'missed'>): string {
  // Not "this week": the count reaches back seven days, past Monday.
  const n = Math.max(1, pr.missed);
  return pr.daysSince === null
    ? `Hi ${first}, your first session is waiting. Even 15 minutes today gets you started.`
    : pr.daysSince >= QUIET_DAYS
      ? `Hi ${first}, haven’t seen you train in ${pr.daysSince} days. 15 minutes today is plenty to get going again.`
      : `Hi ${first}, you have ${n === 1 ? 'a session' : `${n} sessions`} to catch up on. Can you fit one in today?`;
}
