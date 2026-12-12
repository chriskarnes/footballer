import { NextResponse } from 'next/server';
import { devHere } from '@/lib/dev-only';
import { serviceDb } from '@/lib/service-db';
import { serverClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

/**
 * Local development only: signs this address in as anyone, with no email.
 * The server's own key makes a one-time sign-in link for the account and
 * spends it here, so the session lands in this host's cookies, the same as
 * the emailed link would. Each local address keeps its own sign-in, like
 * each academy's real one does.
 */
export async function POST(req: Request) {
  if (!(await devHere())) return new NextResponse(null, { status: 404 });
  const host = req.headers.get('host') ?? 'localhost:3000';
  const back = (path: string) => NextResponse.redirect(`http://${host}${path}`, 303);
  const form = await req.formData();
  const id = String(form.get('user') ?? '');
  const next = safeNext(String(form.get('next') ?? ''), '/');

  const admin = serviceDb();
  if (!admin) return back('/dev?error=key');
  const { data: found } = await admin.auth.admin.getUserById(id);
  const email = found.user?.email;
  if (!email) return back('/dev?error=user');
  const { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const token = link?.properties?.hashed_token;
  if (error || !token) { console.error(error); return back('/dev?error=link'); }

  const db = await serverClient();
  const { error: failed } = await db.auth.verifyOtp({ type: 'magiclink', token_hash: token });
  if (failed) { console.error(failed); return back('/dev?error=link'); }
  return back(next);
}
