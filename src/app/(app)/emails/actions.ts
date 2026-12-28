'use server';
import { revalidatePath } from 'next/cache';
import { readOffToken } from '@/lib/email-off';
import { serviceDb } from '@/lib/service-db';
import { getViewer } from '@/lib/viewer';

type Result = { ok: true } | { ok: false; error: string };
const FAILED = 'Couldn’t save that. Try again.';

/** The signed-in account's own switch, on My profile. */
export async function setMyEmails(on: boolean): Promise<Result> {
  const v = await getViewer();
  if (!v.user) return { ok: false, error: 'Sign in first.' };
  const { error } = await v.db.from('profiles').upsert({ id: v.user.id, email_off: !on });
  if (error) { console.error('setMyEmails', error); return { ok: false, error: FAILED }; }
  revalidatePath('/me/profile');
  return { ok: true };
}

/** The same switch from an email's own link, with no sign-in. */
export async function setEmailsByLink(token: string, on: boolean): Promise<Result> {
  const id = readOffToken(token, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const db = serviceDb();
  if (!id || !db) return { ok: false, error: 'This link doesn’t work. Turn them off under Me, then My profile.' };
  // No row is an account that's gone: nothing to email.
  const { error } = await db.from('profiles').update({ email_off: !on }).eq('id', id);
  if (error) { console.error('setEmailsByLink', error); return { ok: false, error: FAILED }; }
  return { ok: true };
}
