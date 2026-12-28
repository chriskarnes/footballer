import type { TeamDays } from './academy-week';

/**
 * What today is for a player with nothing due: a game, time with their
 * trainer, team practice, or a rest. Train said "Rest day" for all but the
 * first, over a line saying they'd see their trainer at 4:30. A day is one of
 * them: the game wins, then the trainer, as in saveSoccerDays.
 */
export type DayKind = 'game' | 'trainer' | 'practice' | 'rest';

export function dayKind(today: number, schedule: TeamDays | null, groups: { day: number | null }[]): DayKind {
  if (schedule?.games.includes(today)) return 'game';
  if (schedule?.trainer.includes(today) || groups.some((g) => g.day === today)) return 'trainer';
  return schedule?.practice.includes(today) ? 'practice' : 'rest';
}

export function dayTitle(kind: DayKind, trainer: string | null): string {
  return kind === 'game' ? 'Game day'
    : kind === 'trainer' ? `Training with ${trainer ?? 'your trainer'}`
    : kind === 'practice' ? 'Practice day' : 'Rest day';
}

const NOTE_DAYS = 7;

/** A note still worth leading Train with. An older one is on Me, unread or not. */
export const isRecent = (at: string, now = Date.now()) => now - Date.parse(at) < NOTE_DAYS * 86_400_000;
