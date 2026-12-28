'use server';
import { revalidatePath, updateTag } from 'next/cache';
import { academyTag } from '@/lib/branding-server';
import { serverClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/viewer';
import { emailOn } from '@/lib/email';
import { sendClaim } from '@/lib/notify';

export type Approved = { ok: true; slug: string; code: string } | { ok: false; error: string };

/**
 * Makes the academy for a "Get started" request, unlisted and with no owner,
 * and returns the code for the trainer's claim link. Platform admins only;
 * the database checks. Approving twice returns the first approval's link.
 */
export async function approveRequest(id: string, slug: string, name: string): Promise<Approved> {
  const s = slug.trim().toLowerCase(), n = name.trim();
  if (!/^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$/.test(s)) {
    return { ok: false, error: 'Use 3 to 30 lowercase letters, numbers and hyphens, starting and ending with a letter or number.' };
  }
  if (!n || n.length > 40) return { ok: false, error: 'Give the academy a name of up to 40 characters.' };

  const db = await serverClient();
  const { data, error } = await db.rpc('approve_academy_request', { p_request: id, p_slug: s, p_name: n });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error: /address taken|duplicate key/.test(m) ? `${s}.train.futbol is taken. Pick another address.`
        : /check constraint/.test(m) ? `${s} is kept for the platform. Pick another address.`
        : /not an admin/.test(m) ? 'Only platform admins can approve.'
        : /function .* does not exist|Could not find the function/i.test(m) ? 'Run migration 0020 in Supabase first.'
        : m,
    };
  }
  revalidatePath('/admin/requests');
  const r = data as { slug: string; code: string };
  // Someone may have opened the address before it existed: forget that "no academy".
  updateTag(academyTag(r.slug));
  return { ok: true, slug: r.slug, code: r.code };
}

/** New, contacted or declined: the admin's own note of where a request stands. */
export async function setRequestStatus(id: string, status: 'new' | 'contacted' | 'declined'): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!['new', 'contacted', 'declined'].includes(status)) return { ok: false, error: 'Unknown status.' };
  const db = await serverClient();
  const { data, error } = await db.from('academy_requests').update({ status }).eq('id', id).in('status', ['new', 'contacted', 'declined']).select('id');
  if (error) return { ok: false, error: 'Couldn’t change that. Try again.' };
  if (!data?.length) return { ok: false, error: 'Only platform admins can change requests, and not once one is approved.' };
  revalidatePath('/admin/requests');
  revalidatePath('/admin');
  return { ok: true };
}

/** Emails an approved trainer their claim link, to the address they asked with. */
export async function emailClaim(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = await getViewer();
  if (!v.isAdmin) return { ok: false, error: 'Only platform admins can do that.' };
  const { data } = await v.db.from('academy_requests').select('name, email, academy_name, slug, claim_code, claimed_at').eq('id', id).maybeSingle();
  const r = data as { name: string; email: string; academy_name: string; slug: string | null; claim_code: string | null; claimed_at: string | null } | null;
  if (!r?.slug || !r.claim_code) return { ok: false, error: 'There’s no link for this one yet.' };
  if (r.claimed_at) return { ok: false, error: 'They’ve claimed it already.' };
  if (!emailOn()) return { ok: false, error: 'Email isn’t switched on here. Copy the link and send it yourself.' };
  const sent = await sendClaim({ to: r.email, name: r.name, academy: r.academy_name, slug: r.slug, code: r.claim_code });
  return sent ? { ok: true } : { ok: false, error: 'Couldn’t send it. Copy the link and send it yourself.' };
}
