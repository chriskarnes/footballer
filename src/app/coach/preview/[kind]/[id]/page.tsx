import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { Runner } from '@/components/Runner';
import { asExercise } from '@/lib/as-exercise';
import { safeNext } from '@/lib/safe-next';
import type { DrillRow } from '@/lib/academy-week';
import type { Exercise } from '@/lib/types';

export const metadata = { title: 'Preview', robots: { index: false } };

const COLS = 'id, name, amount, minutes, focus, video_url, how';

/**
 * Anything on a player's week, as the player gets it: the same runner as
 * /train/<kind>/<id>, at a phone's width, for their trainer. A program
 * session (`session`), one from a week built for them (`custom`, at their
 * levels), an extra drill (`addon`), or one drill (`drill`, at `?step=`).
 * Ticks work, so the flow can be felt; Finish saves nothing.
 *
 * `?back=` and `?label=` are where the way out goes and what it says: the
 * player's page, by their first name.
 */
export default async function Preview({ params, searchParams }: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ back?: string; label?: string; step?: string }>;
}) {
  const { kind, id } = await params;
  const q = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  // Signing in comes back here, with where to go after.
  const keep = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === 'string'));
  const gate = await staffOnly(`/coach/preview/${kind}/${id}${keep.size ? `?${keep}` : ''}`);
  if ('page' in gate) return gate.page;
  const { db, academy } = gate.viewer;
  const who = q.label?.trim().slice(0, 40) || null;
  const back = { href: safeNext(q.back, '/coach'), label: who ?? 'Back' };

  // The academy's own drills only, in the session's order, each at its step.
  const drillsOf = async (ids: string[], ref: string, steps: number[] = []) => {
    if (!ids.length) return [];
    const { data } = await db.from('drills').select(COLS).eq('academy_id', academy.id).in('id', ids);
    const byId = new Map(((data ?? []) as DrillRow[]).map((d) => [d.id, d]));
    return ids.map((d, i) => byId.get(d) && asExercise(byId.get(d)!, ref, i, steps[i] ?? 0)).filter(Boolean) as Exercise[];
  };

  let title: string;
  let drills: Exercise[];
  let note: string | null = null;
  if (kind === 'session') {
    const { data: s } = await db.from('academy_sessions').select('id, name, drill_ids').eq('id', id).eq('academy_id', academy.id).maybeSingle();
    if (!s) notFound();
    title = s.name;
    drills = await drillsOf(s.drill_ids as string[], s.id);
  } else if (kind === 'custom') {
    type Built = { id: string; name: string; drill_ids: string[]; steps?: number[]; note?: string | null };
    const read = async (cols: string) => (await db.from('player_week_sessions').select(cols).eq('id', id).eq('academy_id', academy.id).maybeSingle()).data as Built | null;
    // With each drill's step (0012) and the note (0011), so it's this week's amounts and words.
    const s = (await read('id, name, drill_ids, steps, note')) ?? (await read('id, name, drill_ids'));
    if (!s) notFound();
    title = s.name;
    note = s.note ?? null;
    drills = await drillsOf(s.drill_ids, s.id, s.steps ?? []);
  } else if (kind === 'addon') {
    const { data: a } = await db.from('addons').select(`id, note, drills(${COLS})`).eq('id', id).eq('academy_id', academy.id).maybeSingle();
    const d = a?.drills as unknown as DrillRow | null;
    if (!a || !d) notFound();
    title = d.name;
    note = a.note ?? null;
    drills = [asExercise(d, a.id, 0)];
  } else if (kind === 'drill') {
    const { data: d } = await db.from('drills').select(COLS).eq('id', id).eq('academy_id', academy.id).maybeSingle();
    if (!d) notFound();
    title = d.name;
    drills = [asExercise(d as DrillRow, d.id, 0, Math.max(0, Math.min(20, Math.floor(Number(q.step) || 0))))];
  } else notFound();

  return (
    <div className="mx-auto max-w-lg">
      <p className="mb-4 rounded-full bg-surface-container-high px-4 py-2 text-center text-body-sm font-semibold text-on-surface-variant">
        Preview: what {who ?? 'a player'} sees. Nothing here is saved.
      </p>
      <Runner title={title} note={note} drills={drills} back={back} doneHref={back.href} preview />
    </div>
  );
}
