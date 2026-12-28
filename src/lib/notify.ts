import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { claimEmail, joinAskEmail, letInEmail, newRequestEmail, noteEmail } from './app-emails';
import type { Branding } from './branding';
import { isSampleEmail, isUnder13, shortName } from './child';
import { offToken } from './email-off';
import { ASKS_PER_ACADEMY, REQUESTS_EMAILED, canEmail, canEmailNote, dayStart, notesPerDay, withinLimits, type Reader } from './email-rules';
import type { Look } from './email-shell';
import { emailOn, sendEmail, sendEmails, type Email } from './email';
import { rosterMarks } from './membership-server';
import { notMadeYet, serviceDb } from './service-db';
import { ROOT_DOMAIN } from './tenant';

/**
 * The emails that tell someone the app needs them. Each is a second copy of
 * something already saved and shown in the app, so none of these ever fails
 * the action it follows: callers run them in after(), and here a problem is
 * logged and that's all.
 *
 * Every one but the platform's own (a Get started request, a claim link)
 * waits for 0047: with no log there'd be no limits, and no switch to turn
 * them off.
 */
type Academy = { id: string; slug: string; name: string; branding?: Branding | null };
type Person = Reader & { id: string; first: string; name: string };
type Kind = 'request' | 'claim' | 'join_ask' | 'let_in' | 'note';

const home = (slug: string) => `https://${slug}.${ROOT_DOMAIN}`;
const look = (a: Academy): Look => ({ name: a.branding?.name ?? a.name, primary: a.branding?.primary ?? null, accent: a.branding?.accent ?? null });

async function quietly(what: string, fn: (db: SupabaseClient) => Promise<void>) {
  const db = serviceDb();
  if (!emailOn() || !db) return;
  try { await fn(db); } catch (e) { console.error(`notify: ${what}`, e); }
}

/** These accounts, as the rules read them. Empty before 0047 runs. */
async function people(db: SupabaseClient, ids: string[]): Promise<Person[]> {
  const out: Person[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const some = ids.slice(i, i + 100);
    const [prof, consent, staff] = await Promise.all([
      db.from('profiles').select('id, display_name, age_band, signed_up_by, email_off').in('id', some),
      db.from('parent_consents').select('user_id, parent_email, agreed_at').in('user_id', some),
      db.from('academy_members').select('user_id').in('user_id', some).in('role', ['owner', 'trainer']),
    ]);
    if (prof.error && notMadeYet(prof.error)) return [];
    const failed = prof.error ?? consent.error ?? staff.error;
    if (failed) throw failed;
    const profs = new Map((prof.data ?? []).map((p) => [p.id as string, p]));
    const agreed = new Map((consent.data ?? []).map((c) => [c.user_id as string, c]));
    const trainers = new Set((staff.data ?? []).map((s) => s.user_id as string));
    // The emails are the sign-in's, read one at a time, ten together.
    for (let j = 0; j < some.length; j += 10) {
      const users = await Promise.all(some.slice(j, j + 10).map((id) => db.auth.admin.getUserById(id)));
      for (const u of users) {
        if (u.error || !u.data.user) continue;
        const id = u.data.user.id, p = profs.get(id), c = agreed.get(id);
        const name = (p?.display_name as string | null)?.trim() ?? '';
        out.push({
          id, name, first: shortName(name).split(' ')[0], email: u.data.user.email,
          ageBand: p?.age_band as string | null, signedUpBy: p?.signed_up_by as string | null,
          agreedAt: c?.agreed_at as string | null, parentEmail: c?.parent_email as string | null,
          staff: trainers.has(id), off: p?.email_off === true,
        });
      }
    }
  }
  return out;
}

/** Written before sending, so a second go at the same time sees it. False if it couldn't be: then nothing's sent. */
async function log(db: SupabaseClient, rows: { kind: Kind; user_id?: string; academy_id?: string; about_id?: string }[]): Promise<boolean> {
  const { error } = await db.from('email_log').insert(rows);
  if (error && !notMadeYet(error)) console.error('notify: log', error);
  return !error;
}

/** How many of a kind went out today; null when it can't be told. */
async function today(db: SupabaseClient, kind: Kind, academyId?: string): Promise<number | null> {
  let q = db.from('email_log').select('id', { count: 'exact', head: true }).eq('kind', kind).gte('sent_at', dayStart());
  if (academyId) q = q.eq('academy_id', academyId);
  const { count, error } = await q;
  if (error && !notMadeYet(error)) console.error('notify: count', error);
  return error ? null : count ?? 0;
}

const off = (slug: string, id: string) => {
  const token = offToken(id, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  return { page: `${home(slug)}/emails/${token}`, oneTap: `https://${ROOT_DOMAIN}/api/email/off?t=${token}` };
};

/** A Get started request, to the platform's admins. */
export const tellAdmins = (r: { name: string; email: string; academy: string; details: string[]; message: string }) => quietly('request', async (db) => {
  // Before 0047 there's no count; the form's own hourly limit still holds.
  if ((await today(db, 'request') ?? 0) >= REQUESTS_EMAILED) return console.warn('notify: enough request emails today');
  const { data, error } = await db.from('admins').select('user_id');
  if (error) throw error;
  await log(db, [{ kind: 'request' }]);
  for (const a of data ?? []) {
    const u = await db.auth.admin.getUserById(a.user_id as string);
    const to = u.data.user?.email;
    if (!to || isSampleEmail(to)) continue;
    await sendEmail({ ...newRequestEmail({ ...r, to, link: `https://${ROOT_DOMAIN}/admin/requests` }), replyTo: r.email });
  }
});

/** The claim link, to the trainer it's for. An admin's own tap, so it says whether it went. */
export async function sendClaim(p: { to: string; name: string; academy: string; slug: string; code: string }): Promise<boolean> {
  const sent = await sendEmail(claimEmail({
    to: p.to, first: p.name.trim().split(/\s+/)[0], academy: p.academy,
    address: `${p.slug}.${ROOT_DOMAIN}`, link: `${home(p.slug)}/claim/${p.code}`,
  }));
  const db = serviceDb();
  if (sent && db) await log(db, [{ kind: 'claim' }]);
  return sent;
}

/** Someone asked to join: a player, to every trainer there; a trainer, to the owner, who alone can answer. Once a day each. */
export const tellTrainers = (a: Academy, asker: { id: string; name: string; role: 'player' | 'trainer'; message: string }) => quietly('join ask', async (db) => {
  const { data: before, error: be } = await db.from('email_log').select('id').eq('kind', 'join_ask').eq('academy_id', a.id).eq('about_id', asker.id)
    .gte('sent_at', new Date(Date.now() - 86_400_000).toISOString()).limit(1);
  if (be) { if (notMadeYet(be)) return; throw be; }
  if (before?.length) return;
  const { data: staff, error } = await db.from('academy_members').select('user_id').eq('academy_id', a.id)
    .in('role', asker.role === 'trainer' ? ['owner'] : ['owner', 'trainer']);
  if (error) throw error;
  const to = (await people(db, (staff ?? []).map((s) => s.user_id as string))).filter((p) => !p.off && canEmail(p));
  const had = await today(db, 'join_ask', a.id);
  if (!to.length || had === null || had + to.length > ASKS_PER_ACADEMY) return;
  if (!await log(db, to.map((p) => ({ kind: 'join_ask', user_id: p.id, academy_id: a.id, about_id: asker.id })))) return;
  await sendEmails(to.map((p): Email => {
    const o = off(a.slug, p.id);
    return { ...joinAskEmail({ to: p.email!, look: look(a), off: o.page, who: asker.name || 'Someone', role: asker.role, message: asker.message, link: `${home(a.slug)}/coach` }),
      fromName: look(a).name, offUrl: o.oneTap };
  }));
});

/** Let in, to the person who asked. */
export const tellLetIn = (a: Academy, userId: string, role: 'player' | 'trainer') => quietly('let in', async (db) => {
  const [p] = await people(db, [userId]);
  if (!p || p.off || !canEmail(p)) return;
  if (!await log(db, [{ kind: 'let_in', user_id: p.id, academy_id: a.id }])) return;
  const o = off(a.slug, p.id);
  await sendEmail({ ...letInEmail({ to: p.email!, look: look(a), off: o.page, role, link: role === 'trainer' ? `${home(a.slug)}/coach` : home(a.slug) }),
    fromName: look(a).name, offUrl: o.oneTap });
});

/**
 * Notes and nudges, to the players they're for: each their own, or one to
 * many (`to` null is everyone). Only players who can open it: not switched
 * off, not locked out of a membership.
 */
export const tellPlayers = (a: Academy, authorId: string, notes: { to: string[] | null; body: string }[]) => quietly('note', async (db) => {
  const [{ data: members, error }, { data: author }, { marks }] = await Promise.all([
    db.from('academy_members').select('user_id, active').eq('academy_id', a.id).eq('role', 'player'),
    db.from('profiles').select('display_name').eq('id', authorId).maybeSingle(),
    rosterMarks(db, a.id),
  ]);
  if (error) throw error;
  const here = (members ?? []).filter((m) => m.active !== false && marks.get(m.user_id as string)?.canTrain !== false).map((m) => m.user_id as string);
  const body = new Map<string, string>();
  for (const n of notes) for (const id of n.to ?? here) if (here.includes(id)) body.set(id, n.body);
  const readers = (await people(db, [...body.keys()])).filter(canEmailNote);
  if (!readers.length) return;

  const [sent, mine] = await Promise.all([
    today(db, 'note'),
    db.from('email_log').select('user_id').eq('kind', 'note').gte('sent_at', dayStart()).limit(10_000),
  ]);
  if (sent === null || mine.error) return;
  const had = new Map<string, number>();
  for (const r of mine.data ?? []) had.set(r.user_id as string, (had.get(r.user_id as string) ?? 0) + 1);
  const going = withinLimits(readers, had, notesPerDay(process.env.EMAIL_NOTES_PER_DAY) - sent);
  if (going.length < readers.length) console.warn(`notify: ${readers.length - going.length} of ${readers.length} notes not emailed (daily limit); they're in the app`);
  if (!going.length || !await log(db, going.map((p) => ({ kind: 'note', user_id: p.id, academy_id: a.id })))) return;

  // The first word, as players see it on their notes.
  const from = (author?.display_name as string | null)?.trim().split(/\s+/)[0] || look(a).name;
  await sendEmails(going.map((p): Email => {
    const o = off(a.slug, p.id);
    const parent = p.signedUpBy === 'parent' || isUnder13(p.ageBand);
    return { ...noteEmail({ to: p.email!, look: look(a), off: o.page, from, body: body.get(p.id)!, player: parent ? p.first || 'your player' : null, link: home(a.slug) }),
      fromName: look(a).name, offUrl: o.oneTap };
  }));
});
