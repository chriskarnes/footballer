'use server';
import { getViewer } from '@/lib/viewer';
import { loadPreview, PREVIEW_KINDS, type Preview, type PreviewKind } from '@/lib/preview';
import { plain } from '@/lib/plain-error';

/**
 * One thing on a player's week, as they get it, for the preview dialog on
 * the player's page. Read only: nothing is saved by looking.
 */
export async function previewFor(kind: PreviewKind, id: string, step = 0): Promise<{ ok: true; preview: Preview } | { ok: false; error: string }> {
  try {
    const v = await getViewer();
    if (!v.academy || !v.user || !v.staff) return { ok: false, error: 'Only trainers can see this.' };
    if (!PREVIEW_KINDS.includes(kind)) return { ok: false, error: 'That isn’t something to preview.' };
    const p = await loadPreview(v.db, v.academy.id, kind, id, step);
    if (!p) return { ok: false, error: 'That isn’t in their week any more. Close this and reload the page.' };
    return { ok: true, preview: p };
  } catch (e) { return { ok: false, error: plain(e, 'Couldn’t open the preview. Try again.') }; }
}
