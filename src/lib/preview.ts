import 'server-only';
import { asExercise } from '@/lib/as-exercise';
import type { DrillRow } from '@/lib/academy-week';
import type { Exercise } from '@/lib/types';

export const PREVIEW_KINDS = ['session', 'custom', 'addon', 'drill'] as const;
export type PreviewKind = (typeof PREVIEW_KINDS)[number];
/** What the runner needs to show one thing on a player's week, as they get it. */
export type Preview = { title: string; note: string | null; drills: Exercise[] };

const COLS = 'id, name, amount, minutes, focus, video_url, how';

/**
 * Anything on a player's week, as the player gets it: a program session
 * (`session`), one from a week built for them (`custom`, at their levels),
 * an extra drill (`addon`), or one drill (`drill`, at `step`). This
 * academy's only; null when it isn't there (or isn't theirs).
 *
 * Shared by /coach/preview/<kind>/<id> and the preview dialog on a
 * player's page, so the two always show the same thing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadPreview(db: any, academyId: string, kind: string, id: string, step = 0): Promise<Preview | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  // The academy's own drills only, in the session's order, each at its step.
  const drillsOf = async (ids: string[], ref: string, steps: number[] = []) => {
    if (!ids.length) return [];
    const { data } = await db.from('drills').select(COLS).eq('academy_id', academyId).in('id', ids);
    const byId = new Map(((data ?? []) as DrillRow[]).map((d) => [d.id, d]));
    return ids.map((d, i) => byId.get(d) && asExercise(byId.get(d)!, ref, i, steps[i] ?? 0)).filter(Boolean) as Exercise[];
  };

  if (kind === 'session') {
    const { data: s } = await db.from('academy_sessions').select('id, name, drill_ids').eq('id', id).eq('academy_id', academyId).maybeSingle();
    if (!s) return null;
    return { title: s.name, note: null, drills: await drillsOf(s.drill_ids as string[], s.id) };
  }
  if (kind === 'custom') {
    type Built = { id: string; name: string; drill_ids: string[]; steps?: number[]; note?: string | null };
    const read = async (cols: string) => (await db.from('player_week_sessions').select(cols).eq('id', id).eq('academy_id', academyId).maybeSingle()).data as Built | null;
    // With each drill's step (0012) and the note (0011), so it's this week's amounts and words.
    const s = (await read('id, name, drill_ids, steps, note')) ?? (await read('id, name, drill_ids'));
    if (!s) return null;
    return { title: s.name, note: s.note ?? null, drills: await drillsOf(s.drill_ids, s.id, s.steps ?? []) };
  }
  if (kind === 'addon') {
    const { data: a } = await db.from('addons').select(`id, note, drills(${COLS})`).eq('id', id).eq('academy_id', academyId).maybeSingle();
    const d = a?.drills as unknown as DrillRow | null;
    if (!a || !d) return null;
    return { title: d.name, note: a.note ?? null, drills: [asExercise(d, a.id, 0)] };
  }
  if (kind === 'drill') {
    const { data: d } = await db.from('drills').select(COLS).eq('id', id).eq('academy_id', academyId).maybeSingle();
    if (!d) return null;
    return { title: d.name, note: null, drills: [asExercise(d as DrillRow, d.id, 0, Math.max(0, Math.min(20, Math.floor(Number(step) || 0))))] };
  }
  return null;
}
