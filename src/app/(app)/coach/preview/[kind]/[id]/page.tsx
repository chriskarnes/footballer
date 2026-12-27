import { notFound } from 'next/navigation';
import { staffOnly } from '@/components/coach/Gate';
import { Runner } from '@/components/Runner';
import { loadPreview } from '@/lib/preview';
import { safeNext } from '@/lib/safe-next';

export const metadata = { title: 'Preview', robots: { index: false } };

/**
 * Anything on a player's week, as the player gets it: the same runner as
 * /train/<kind>/<id>, at a phone's width, for their trainer (loadPreview
 * says what each kind is). Ticks work, so the flow can be felt; Finish
 * saves nothing.
 *
 * A player's page opens these in a dialog (PreviewDialog); this page is
 * the same thing for a link opened in its own tab.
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

  const p = await loadPreview(db, academy.id, kind, id, Number(q.step) || 0);
  if (!p) notFound();

  return (
    <div className="mx-auto max-w-lg pt-6">
      <p className="mb-4 rounded-full bg-surface-container-high px-4 py-2 text-center text-body-sm font-semibold text-on-surface-variant">
        Preview: what {who ?? 'a player'} sees. Nothing here is saved.
      </p>
      <Runner title={p.title} note={p.note} drills={p.drills} back={back} doneHref={back.href} preview />
    </div>
  );
}
