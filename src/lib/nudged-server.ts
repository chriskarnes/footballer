import 'server-only';
import { justNudged, nudgedLines, type NudgeRow } from './nudged';
import { localDate } from './progress';

/**
 * Who's been nudged since last Monday, for every page that can nudge: the
 * line by their name ("Nudged Tue · seen"), and who's too fresh to nudge
 * again. A failed read is nobody, not an error: the page is worth more.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadNudged(db: any, academy: { id: string; timeZone: string }, player?: string) {
  let q = db.from('note_recipients').select('user_id, seen_at, notes!inner(kind, created_at, academy_id)')
    .eq('notes.academy_id', academy.id).eq('notes.kind', 'nudge')
    .gte('notes.created_at', new Date(Date.now() - 15 * 86400000).toISOString());
  if (player) q = q.eq('user_id', player);
  const { data } = await q.then((r: { data: unknown }) => r, () => ({ data: null }));
  const rows = (data ?? []) as NudgeRow[], today = localDate(new Date(), academy.timeZone);
  return { lines: nudgedLines(rows, today, academy.timeZone), fresh: justNudged(rows, today, academy.timeZone) };
}
