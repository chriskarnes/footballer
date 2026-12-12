'use server';
import { signedInUser } from '@/lib/auth-user';
import { revalidatePath } from 'next/cache';
import { serverClient } from '@/lib/supabase/server';
import { AVATAR_MAX_BYTES, AVATAR_TYPES } from '@/lib/avatar';
import { plain } from '@/lib/plain-error';
import { isUnder13 } from '@/lib/child';
import { staffSomewhere } from '@/lib/consent-server';

type Result = { ok: true; updatedAt: string | null } | { ok: false; error: string };

async function write(patch: { avatar_type: string | null; avatar_data: string | null }): Promise<Result> {
  const db = await serverClient();
  const user = await signedInUser(db);
  if (!user) return { ok: false, error: 'Sign in first.' };
  const updatedAt = patch.avatar_data ? new Date().toISOString() : null;
  // Upsert, not update: a player can add a photo before they've answered anything else.
  const { error } = await db.from('profiles').upsert({ id: user.id, ...patch, avatar_updated_at: updatedAt });
  if (error) {
    const missing = error.code === 'PGRST204' || /column .* does not exist/i.test(error.message);
    return { ok: false, error: missing ? 'Photos aren’t switched on yet. Try again later.' : plain(error) };
  }
  revalidatePath('/me', 'layout');
  return { ok: true, updatedAt };
}

/** Save a photo the browser has already cropped and shrunk. */
export async function uploadAvatar(form: FormData): Promise<Result> {
  // No photos of players under 13 (0043). A trainer here for their own child
  // keeps theirs: it's the trainer's photo their players see.
  const db = await serverClient();
  const user = await signedInUser(db);
  if (user) {
    const { data: p } = await db.from('profiles').select('age_band').eq('id', user.id).maybeSingle();
    if (isUnder13((p as { age_band: string | null } | null)?.age_band) && !(await staffSomewhere(db, user.id))) {
      return { ok: false, error: 'Players under 13 don’t have a photo. Their initial shows instead.' };
    }
  }
  const file = form.get('avatar');
  if (!(file instanceof File) || !file.size) return { ok: false, error: 'Choose a photo.' };
  if (!AVATAR_TYPES.includes(file.type)) return { ok: false, error: 'Use a JPEG, PNG or WebP.' };
  if (file.size > AVATAR_MAX_BYTES) return { ok: false, error: 'That photo is too large.' };
  return write({ avatar_type: file.type, avatar_data: Buffer.from(await file.arrayBuffer()).toString('base64') });
}

export async function removeAvatar(): Promise<Result> {
  return write({ avatar_type: null, avatar_data: null });
}
