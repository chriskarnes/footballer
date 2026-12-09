import { NextResponse } from 'next/server';
import { getViewer } from '@/lib/viewer';
import { safeNext } from '@/lib/safe-next';

/**
 * Where a fresh sign-in lands. Both ways in come here once the session is
 * set: the code typed on the sign-in card, and the emailed link (by way of
 * auth/callback).
 *
 * Signing in from one of the player tabs (Me, Train, Library, Plan) means
 * "sign me in", not "take me to this tab": a trainer goes on to the trainer
 * area, and an admin on the bare domain to the admin pages. Anything more
 * particular (a session, a join or claim link, a trainer or admin page) still
 * goes where it says, for everyone.
 */
const TABS = new Set(['/', '/me', '/library', '/plan']);

export async function GET(request: Request) {
  const next = safeNext(new URL(request.url).searchParams.get('next'), '/me');
  let to = next;
  if (TABS.has(next)) {
    const v = await getViewer().catch(() => null);
    if (v?.staff) to = '/coach';
    else if (v?.user && !v.academy && v.isAdmin) to = '/admin';
  }
  return stayOnHost(to);
}

/**
 * A redirect to a path on the address the browser asked for. Relative, so
 * the browser keeps its own host: request.url can name another one (in dev,
 * plain localhost for kestrel.localhost), and each academy's address keeps
 * its own sign-in.
 */
function stayOnHost(path: string) {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}
