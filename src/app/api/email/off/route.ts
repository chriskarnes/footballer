import { NextResponse } from 'next/server';
import { readOffToken } from '@/lib/email-off';
import { serviceDb } from '@/lib/service-db';

export const runtime = 'nodejs';

/**
 * The mail app's own Unsubscribe button (List-Unsubscribe-Post): it posts
 * here by itself, with the signed link from the email. Someone who opens the
 * address instead gets the page with the button.
 */
export async function POST(req: Request) {
  const id = readOffToken(new URL(req.url).searchParams.get('t') ?? '', process.env.SUPABASE_SERVICE_ROLE_KEY);
  const db = serviceDb();
  if (!id || !db) return NextResponse.json({ error: 'no' }, { status: 400 });
  const { error } = await db.from('profiles').update({ email_off: true }).eq('id', id);
  if (error) { console.error('email off', error); return NextResponse.json({ error: 'failed' }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}

export function GET(req: Request) {
  const u = new URL(req.url);
  return NextResponse.redirect(new URL(`/emails/${encodeURIComponent(u.searchParams.get('t') ?? '')}`, u));
}
