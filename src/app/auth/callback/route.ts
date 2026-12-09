import { NextResponse } from 'next/server';
import { serverClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // A path on this site only. `//evil.com` or `@evil.com` after the origin
  // would send a freshly signed-in player somewhere else.
  const next = safeNext(searchParams.get('next'), '/');
  if (code) {
    const db = await serverClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    // On by way of auth/land, a new request carrying the session just set,
    // which sends a trainer signing in from a player tab to the trainer area.
    // A relative Location, so the browser stays on the address it asked for.
    if (!error) return new NextResponse(null, { status: 307, headers: { Location: `/auth/land?next=${encodeURIComponent(next)}` } });
  }
  // An expired or already-used link (or one opened in another browser):
  // Me says so and offers a fresh one, which lands where this one would have.
  return NextResponse.redirect(`${origin}/me?auth=error&next=${encodeURIComponent(next)}`);
}
