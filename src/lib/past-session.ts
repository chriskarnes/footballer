/**
 * A finished session opened from Your training: when it was, and which of its
 * drills were ticked, so it opens as what was done and not as a blank one.
 */
export type PastSession = {
  at: string;
  /** The drills it had, by the runner's row id. */
  ids: string[];
  /** The ones ticked; null when it was finished before ticks were kept, which was only ever whole. */
  done: string[] | null;
};

type Row = {
  status?: string | null; completed_at?: string | null; exercise_ids?: string[] | null; done_ids?: string[] | null;
  workout_items?: { done: boolean | null; exercise_id: string }[] | null;
};

export function pastOf(w: Row | null | undefined): PastSession | null {
  if (!w || w.status !== 'completed' || !w.completed_at) return null;
  const items = (w.workout_items ?? []).filter((i) => i.done).map((i) => i.exercise_id);
  return { at: w.completed_at, ids: w.exercise_ids ?? [], done: w.done_ids ?? (items.length ? items : null) };
}

// A trainer's drill is `<drill id>:<place in the list>`. The session may have
// been reordered since, so the place can differ and it's still the same drill.
const base = (id: string) => id.split(':')[0];
const inList = (id: string, list: string[], exact: boolean) => (exact ? list.includes(id) : list.some((x) => base(x) === base(id)));

/** The drills to show for it, of the ones the session has now, and which were done. */
export function pastDrills(past: PastSession, now: string[]): { shown: Set<string>; done: Set<string> } {
  const exact = past.ids.length === now.length && past.ids.every((id, i) => id === now[i]);
  const shown = now.filter((id) => inList(id, past.ids, exact));
  return { shown: new Set(shown), done: new Set(shown.filter((id) => !past.done || inList(id, past.done, exact))) };
}

/** "5 drills done", "3 of 5 drills done": from what was saved, not from how the session is now. */
export function pastCount(past: PastSession): string {
  const n = past.ids.length, d = past.done?.length ?? n;
  if (!n) return '';
  return d < n ? `${d} of ${n} drills done` : n === 1 ? 'Drill done' : `All ${n} drills done`;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Reads one of the signed-in player's own finished sessions; null when it isn't there. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readPast(db: any, userId: string, id: string | undefined): Promise<PastSession | null> {
  if (!id || !UUID.test(id)) return null;
  const q = (cols: string) => db.from('workouts').select(cols).eq('id', id).eq('user_id', userId).maybeSingle();
  const full = await q('status, completed_at, exercise_ids, done_ids, workout_items(done, exercise_id)');
  if (!full.error) return pastOf(full.data);
  return pastOf((await q('status, completed_at, exercise_ids')).data);
}
