import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { devHere } from '@/lib/dev-only';
import { serviceDb } from '@/lib/service-db';
import { getViewer } from '@/lib/viewer';
import { SignOut } from '@/components/SignOut';

export const metadata = { title: 'Local', robots: { index: false } };

type Person = { id: string; name: string; email: string; role: string };
const ORDER = ['admin', 'owner', 'trainer', 'player'];
/** Where each kind of account starts. */
const START: Record<string, string> = { admin: '/admin', owner: '/coach', trainer: '/coach', player: '/' };

const ERRORS: Record<string, string> = {
  key: 'Set SUPABASE_SERVICE_ROLE_KEY in .env.local, then restart npm run dev.',
  user: 'That account wasn’t found.',
  link: 'Supabase refused the sign-in. The terminal running npm run dev has the reason.',
};

/**
 * Local development only (a 404 anywhere else): every part of the app on
 * this machine, and a one-click sign-in as anyone at the academy this
 * address is for. No email codes, and the sample players, whose inboxes
 * nobody has, can be signed in as too.
 */
export default async function DevPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await devHere())) notFound();
  const { error } = await searchParams;
  const host = (await headers()).get('host') ?? 'localhost:3000';
  const port = host.match(/:(\d+)$/)?.[1];
  const at = (slug: string | null, path = '') => `http://${slug ? `${slug}.` : ''}localhost${port ? `:${port}` : ''}${path}`;

  const v = await getViewer();
  const db = serviceDb();
  const academies = db ? ((await db.from('academies').select('id, slug, name').order('name')).data ?? []) : [];
  const people = !db ? [] : v.academy
    ? await named(db, (await db.from('academy_members').select('user_id, role').eq('academy_id', v.academy.id)).data ?? [])
    : await named(db, ((await db.from('admins').select('user_id')).data ?? []).map((a) => ({ user_id: a.user_id, role: 'admin' })));
  const me = people.find((p) => p.id === v.user?.id);

  return (
    <div className="animate-pop pb-10 pt-6">
      <p className="eyebrow mb-2">Local only</p>
      <h1 className="h-page">{v.academy ? v.academy.name : 'localhost'}</h1>
      <p className="mt-2 max-w-2xl text-body text-on-surface-variant">
        This page only exists under <code>npm run dev</code>. Each address keeps its own sign-in, like each academy does live.
        It uses the live database, so what you change here is real.
      </p>

      {error && <p className="mt-4 rounded-medium bg-error-container px-4 py-3 text-body-sm text-on-error-container">{ERRORS[error] ?? 'Sign-in failed.'}</p>}
      {!db && <p className="mt-4 text-body-sm text-on-surface-variant">{ERRORS.key}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-body-sm">
        <span className="text-on-surface-variant">
          {v.user ? <>Signed in as <b className="text-on-surface">{me?.name ?? v.user.email}</b>{v.role ? ` (${v.role})` : v.isAdmin ? ' (admin)' : ''}</> : 'Not signed in here'}
        </span>
        {v.user && <SignOut to="/dev" />}
      </div>

      {db && (
        <section className="mt-6">
          <h2 className="h-card">{v.academy ? 'Sign in as' : 'Sign in as an admin'}</h2>
          {people.length ? (
            <ul className="card mt-3 divide-y divide-outline-variant">
              {people.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-on-surface">{p.name}</span>
                    <span className="block truncate text-caption text-on-surface-variant">{p.role} · {p.email}</span>
                  </span>
                  {p.id === v.user?.id ? <span className="text-body-sm text-on-surface-variant">You</span> : (
                    <form action="/dev/sign-in" method="post">
                      <input type="hidden" name="user" value={p.id} />
                      <input type="hidden" name="next" value={START[p.role] ?? '/'} />
                      <button className="btn-ghost pressable" aria-label={`Sign in as ${p.name}`}>Sign in</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-body-sm text-on-surface-variant">No one here yet.</p>}
        </section>
      )}

      <section className="mt-8">
        <h2 className="h-card">Everywhere</h2>
        <ul className="card mt-3 divide-y divide-outline-variant text-body-sm">
          <Place name="Marketing site" links={[['Home', at(null, '/site')], ['Trainers', at(null, '/trainers')], ['Players', at(null, '/players')]]} />
          <Place name="Unbranded app and admin" links={[['App', at(null, '/')], ['Admin', at(null, '/admin')], ['Sign in', at(null, '/dev')]]} />
          {academies.map((a) => (
            <Place key={a.id} name={a.name} note={`${a.slug}.localhost`}
                   links={[['App', at(a.slug, '/')], ['Trainer', at(a.slug, '/coach')], ['Sign in', at(a.slug, '/dev')]]} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Place({ name, note, links }: { name: string; note?: string; links: [string, string][] }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="font-semibold text-on-surface">{name}</span>
        {note && <span className="ml-2 text-caption text-on-surface-variant">{note}</span>}
      </span>
      <span className="flex gap-4">
        {links.map(([label, href]) => <a key={label} href={href} className="font-semibold text-primary underline-offset-4 hover:underline">{label}</a>)}
      </span>
    </li>
  );
}

/** Names and emails for a list of members, owners first, then by name. */
async function named(db: SupabaseClient, rows: { user_id: string; role: string }[]): Promise<Person[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.user_id);
  const [{ data: profiles }, { data: users }] = await Promise.all([
    db.from('profiles').select('id, display_name').in('id', ids),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const name = new Map((profiles ?? []).map((p) => [p.id as string, (p.display_name as string | null)?.trim()]));
  const email = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? '']));
  return rows
    .map((r) => ({ id: r.user_id, role: r.role, email: email.get(r.user_id) ?? '', name: name.get(r.user_id) || email.get(r.user_id) || 'No name' }))
    .sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.name.localeCompare(b.name));
}
