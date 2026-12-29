import { NextResponse } from 'next/server';
import { CONFIRM_AFTER_HOURS, CONSENT_DAYS, INACTIVE_DAYS, UNDER_13_BANDS, isSampleEmail, shortName } from '@/lib/child';
import { confirmEmail, longDate } from '@/lib/consent-email';
import { emailOn, sendEmail } from '@/lib/email';
import { CONTACT_EMAIL } from '@/lib/legal';
import { serviceDb, notMadeYet } from '@/lib/service-db';
import { ROOT_DOMAIN } from '@/lib/tenant';
import { billingOn, playerSubscriptions, stopSubscriptions } from '@/lib/billing-server';
import { buildPlayerWeekFor } from '@/lib/build-week';
import { rosterMarks } from '@/lib/membership-server';
import { waitingForAgreement } from '@/lib/consent-server';
import { loadContent, noColumn } from '@/lib/academy-data';
import { isBuilt, NOT_BUILT, programsGive } from '@/lib/academy-week';
import { localDate, mondayOf } from '@/lib/progress';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DAY = 86_400_000;
/** At most this many accounts deleted for each reason in one run: a mistake stays small. */
const MAX_DELETES = 25;
/** No new week started past this, so the run ends inside maxDuration. The rest are built tomorrow. */
const WEEKS_BUDGET_MS = 35_000;

/**
 * Once a day (vercel.json), what the privacy policy promises happens on its
 * own (0043):
 *   1. The confirmation email to each parent or guardian who agreed a day
 *      or more ago.
 *   2. The 30 days start for each player under 13 who's being asked for an
 *      agreement and isn't counted yet.
 *   3. Players under 13 nobody agreed for within 30 days: deleted.
 *   4. Players' accounts unused for a year: deleted.
 * And one for trainers:
 *   5. Built weeks build themselves (builtWeeks).
 *   6. A player given nothing this week gets a week from their trainer's
 *      drills (fallbackWeeks).
 *   7. A group's next program that took over three weeks ago is written in
 *      as its program (settlePrograms).
 * Never a trainer's or an admin's account, never one still paying, never a
 * sample account. Anything it can't read, it holds back rather than guess:
 * a deleted account can't come back. Vercel calls it with CRON_SECRET;
 * nobody else can.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'no' }, { status: 401 });
  const db = serviceDb();
  if (!db) return NextResponse.json({ error: 'not set up' }, { status: 503 });

  const started = Date.now();
  const done = { confirmed: 0, counting: 0, unagreedDeleted: 0, inactiveDeleted: 0, weeksBuilt: 0, fallbackBuilt: 0, held: [] as string[], errors: [] as string[] };
  const step = async (name: string, fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { console.error(`cron daily: ${name}`, e); done.errors.push(name); }
  };

  await step('confirm', () => confirmations(db, done));
  await step('count', () => startCounting(db, done));
  await step('unagreed', () => deleteUnagreed(db, done));
  await step('inactive', () => deleteInactive(db, done));
  await step('email log', async () => {
    // What was emailed when is only for the daily limits (0047).
    const { error } = await db.from('email_log').delete().lt('sent_at', new Date(Date.now() - 30 * DAY).toISOString());
    if (error && !notMadeYet(error)) throw error;
  });
  await step('weeks', () => builtWeeks(db, done, started));
  await step('fallback weeks', () => fallbackWeeks(db, done, started));

  await step('next programs', () => settlePrograms(db));

  console.log('cron daily', JSON.stringify(done));
  return NextResponse.json(done, { status: done.errors.length ? 500 : 200 });
}

/**
 * A group's next program is read as its program from the Monday it starts
 * (0049, groupNow). Once no screen or calendar looks back past that Monday
 * (two weeks, the calendar), the row says so too.
 */
async function settlePrograms(db: SupabaseClient) {
  const { data, error } = await db.from('groups').select('id, next_program_id, next_starts_on')
    .not('next_program_id', 'is', null).lte('next_starts_on', new Date(Date.now() - 22 * DAY).toISOString().slice(0, 10)).limit(500);
  if (error) { if (noColumn(error)) return; throw error; }
  for (const g of (data ?? []) as { id: string; next_program_id: string; next_starts_on: string }[]) {
    const { error: e } = await db.from('groups')
      .update({ program_id: g.next_program_id, starts_on: g.next_starts_on, next_program_id: null, next_starts_on: null })
      // Only if it's still the one read: a trainer may have changed it since.
      .eq('id', g.id).eq('next_program_id', g.next_program_id).eq('next_starts_on', g.next_starts_on);
    if (e) throw e;
  }
}

type Done = { confirmed: number; counting: number; unagreedDeleted: number; inactiveDeleted: number; weeksBuilt: number; fallbackBuilt: number; held: string[]; errors: string[] };

/**
 * The first name, the account's email, and whether it's staff anywhere or a
 * platform admin. Throws if any of it can't be read: a failed read must never
 * look like "not staff" or "not a sample" to a job that deletes.
 */
async function who(db: SupabaseClient, id: string) {
  const [prof, staff, admin, u] = await Promise.all([
    db.from('profiles').select('display_name, age_band').eq('id', id).maybeSingle(),
    db.from('academy_members').select('role').eq('user_id', id).in('role', ['owner', 'trainer']).limit(1),
    db.from('admins').select('user_id').eq('user_id', id).limit(1),
    db.auth.admin.getUserById(id),
  ]);
  const failed = prof.error ?? staff.error ?? admin.error ?? u.error;
  if (failed) throw new Error(`who ${id}: ${failed.message}`);
  if (!u.data?.user) throw new Error(`who ${id}: no such account`);
  return {
    first: shortName((prof.data as { display_name: string | null } | null)?.display_name).split(' ')[0],
    ageBand: (prof.data as { age_band: string | null } | null)?.age_band ?? null,
    staff: !!staff.data?.length,
    admin: !!admin.data?.length,
    email: u.data.user.email ?? null,
  };
}

/** One account's turn, its own failure held back and noted, so one bad row doesn't stop the rest. */
async function each(id: string, why: string, done: Done, fn: () => Promise<void>) {
  try { await fn(); } catch (e) {
    console.error(`cron daily: ${why}: ${id}`, e);
    done.held.push(`${why}: ${id} (couldn't check: ${e instanceof Error ? e.message : 'error'})`);
  }
}

async function confirmations(db: SupabaseClient, done: Done) {
  if (!emailOn()) return;
  const before = new Date(Date.now() - CONFIRM_AFTER_HOURS * 3_600_000).toISOString();
  const { data, error } = await db.from('parent_consents').select('user_id, parent_email, agreed_at, method')
    .not('agreed_at', 'is', null).lte('agreed_at', before).is('confirm_sent_at', null).not('parent_email', 'is', null).limit(50);
  if (error) { if (notMadeYet(error)) return; throw error; }
  for (const r of (data ?? []) as { user_id: string; parent_email: string; agreed_at: string; method: string | null }[]) {
    if (r.method === 'sample') continue;
    await each(r.user_id, 'confirm', done, async () => {
      const w = await who(db, r.user_id);
      const sent = await sendEmail(confirmEmail({
        to: r.parent_email, player: w.first, agreedOn: longDate(r.agreed_at),
        accountEmail: w.email, privacy: `https://${ROOT_DOMAIN}/privacy`, contact: CONTACT_EMAIL,
      }));
      if (!sent) return;
      await db.from('parent_consents').update({ confirm_sent_at: new Date().toISOString() }).eq('user_id', r.user_id);
      done.confirmed++;
    });
  }
}

/**
 * Players under 13 who are being asked and aren't counted yet: the clock
 * starts today. Only where they can actually be asked (the same rule as
 * the screen): a parent's own account, or anyone once email is set up.
 */
async function startCounting(db: SupabaseClient, done: Done) {
  const { data: kids, error } = await db.from('profiles').select('id, signed_up_by').in('age_band', UNDER_13_BANDS).limit(1000);
  if (error) throw error;
  const ids = (kids ?? []).map((k) => k.id as string);
  if (!ids.length) return;
  const { data: rows, error: re } = await db.from('parent_consents').select('user_id').in('user_id', ids);
  if (re) { if (notMadeYet(re)) return; throw re; }
  const counted = new Set((rows ?? []).map((r) => r.user_id as string));
  for (const k of (kids ?? []) as { id: string; signed_up_by: string | null }[]) {
    if (counted.has(k.id)) continue;
    await each(k.id, 'count', done, async () => {
      const w = await who(db, k.id);
      if (w.staff || w.admin || isSampleEmail(w.email)) return;
      // Only accounts that are players somewhere are asked.
      const { data: member, error: me } = await db.from('academy_members').select('user_id').eq('user_id', k.id).eq('role', 'player').limit(1);
      if (me) throw me;
      if (!member?.length) return;
      if (k.signed_up_by !== 'parent' && !emailOn()) return;
      const { error: ie } = await db.from('parent_consents').insert({ user_id: k.id, first_asked_at: new Date().toISOString() });
      if (!ie) done.counting++;
    });
  }
}

/**
 * Deletes an account the way Delete account does, card payments stopped
 * after. False if it was held back: staff, an admin or a sample account
 * (checked again here, whichever rule picked it), payments that can't be
 * read (Stripe not set up reads as nothing, not as "not paying"), or a
 * family still paying.
 */
async function remove(db: SupabaseClient, id: string, why: string, done: Done): Promise<boolean> {
  const w = await who(db, id);
  if (w.staff || w.admin || isSampleEmail(w.email)) { done.held.push(`${why}: ${id} (staff, admin or sample)`); return false; }
  const subs = billingOn() ? await playerSubscriptions(id) : null;
  if (!subs) { done.held.push(`${why}: ${id} (payments unreadable)`); return false; }
  if (subs.some((s) => s.status && !['canceled', 'incomplete_expired'].includes(s.status))) {
    // Someone's paying: a person looks at it, not a job.
    done.held.push(`${why}: ${id} (still paying)`);
    return false;
  }
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) { done.held.push(`${why}: ${id} (${error.message})`); return false; }
  await stopSubscriptions(subs);
  console.log(`cron daily: deleted ${id} (${why})`);
  return true;
}

async function deleteUnagreed(db: SupabaseClient, done: Done) {
  const before = new Date(Date.now() - CONSENT_DAYS * DAY).toISOString();
  const { data, error } = await db.from('parent_consents').select('user_id').is('agreed_at', null).lt('first_asked_at', before).order('first_asked_at').limit(MAX_DELETES);
  if (error) { if (notMadeYet(error)) return; throw error; }
  for (const { user_id: id } of (data ?? []) as { user_id: string }[]) {
    await each(id, 'no agreement', done, async () => {
      const w = await who(db, id);
      // Grown up since (an admin put the age right), or a trainer now, or a
      // sample: not this rule's to delete. A grown-up's waiting row goes.
      if (w.staff || w.admin || isSampleEmail(w.email) || !UNDER_13_BANDS.includes(w.ageBand ?? '')) {
        if (!w.staff && !w.admin && !isSampleEmail(w.email)) await db.from('parent_consents').delete().eq('user_id', id).is('agreed_at', null);
        return;
      }
      if (await remove(db, id, 'no agreement', done)) done.unagreedDeleted++;
    });
  }
}

async function deleteInactive(db: SupabaseClient, done: Done) {
  const before = new Date(Date.now() - INACTIVE_DAYS * DAY).toISOString();
  const { data, error } = await db.rpc('inactive_players', { p_before: before, p_limit: MAX_DELETES });
  if (error) { if (error.code === 'PGRST202' || notMadeYet(error)) return; throw error; }
  for (const { user_id: id } of (data ?? []) as { user_id: string }[]) {
    await each(id, 'unused for a year', done, async () => {
      if (await remove(db, id, 'unused for a year', done)) done.inactiveDeleted++;
    });
  }
}

/**
 * A player whose trainer builds their weeks (player_plans.mode custom or
 * auto, 0014) and has nothing built for this week gets it built: on Monday
 * where their academy is, or the first run after, for the days left. By the
 * rules only (no AI: quick, and nothing to spend), the same as Build weeks
 * otherwise. A week the trainer built ahead is theirs and isn't touched.
 * Only players still in the academy who can train (not switched off, not
 * locked out of a membership).
 */
async function builtWeeks(db: SupabaseClient, done: Done, started: number) {
  const { data: plans, error } = await db.from('player_plans').select('academy_id, user_id').in('mode', ['custom', 'auto']);
  if (error) { if (notMadeYet(error) || /mode/.test(error.message)) return; throw error; }
  const byAcademy = new Map<string, string[]>();
  for (const p of (plans ?? []) as { academy_id: string; user_id: string }[]) byAcademy.set(p.academy_id, [...(byAcademy.get(p.academy_id) ?? []), p.user_id]);
  if (!byAcademy.size) return;
  const { data: academies, error: ae } = await db.from('academies').select('id, time_zone').in('id', [...byAcademy.keys()]);
  if (ae) throw ae;
  for (const a of (academies ?? []) as { id: string; time_zone: string | null }[]) {
    const ids = byAcademy.get(a.id) ?? [];
    const timeZone = a.time_zone || 'UTC';
    const monday = mondayOf(localDate(new Date(), timeZone));
    const [members, built, { marks }] = await Promise.all([
      db.from('academy_members').select('user_id').eq('academy_id', a.id).eq('role', 'player').in('user_id', ids),
      // Built rows only: a session added on top doesn't make a week built.
      db.from('player_week_sessions').select('user_id').eq('academy_id', a.id).eq('week_of', monday).not('made_by', 'in', NOT_BUILT).in('user_id', ids),
      rosterMarks(db, a.id),
    ]);
    if (members.error) throw members.error;
    if (built.error) throw built.error;
    const still = new Set((members.data ?? []).map((m) => m.user_id as string));
    const has = new Set((built.data ?? []).map((b) => b.user_id as string));
    for (const id of ids) {
      if (!still.has(id) || has.has(id) || marks.get(id)?.canTrain === false) continue;
      if (Date.now() - started > WEEKS_BUDGET_MS) { done.held.push('weeks: out of time, the rest tomorrow'); return; }
      await each(id, 'week', done, async () => {
        const r = await buildPlayerWeekFor({ db, academyId: a.id, timeZone, actorId: null }, id, 'this');
        if (r.ok) done.weeksBuilt++;
        else done.held.push(`week: ${id} (${r.error})`);
      });
    }
  }
}

/**
 * A player who can train and has nothing this week gets a week built from
 * their trainer's drills: their programs give nothing (ended, not started,
 * or none) and nothing is built for them. A session the trainer added on
 * top (0045) doesn't count: it's homework on top of a week, as it is on top
 * of a program, so the week is built under it. By the rules only, as
 * builtWeeks. How their week is set isn't touched (keepMode): give them a program and
 * the program is their week again (buildWeek). Players on Built weeks are
 * builtWeeks' to build. Trainers' academies only, not the self-serve space.
 * An academy with no drills is skipped: there's nothing to build from.
 */
async function fallbackWeeks(db: SupabaseClient, done: Done, started: number) {
  const { data: academies, error } = await db.from('academies').select('id, time_zone').eq('kind', 'trainer');
  if (error) throw error;
  for (const a of (academies ?? []) as { id: string; time_zone: string | null }[]) {
    if (Date.now() - started > WEEKS_BUDGET_MS) { done.held.push('fallback weeks: out of time, the rest tomorrow'); return; }
    const { data: members, error: me } = await db.from('academy_members').select('user_id').eq('academy_id', a.id).eq('role', 'player');
    if (me) throw me;
    const ids = (members ?? []).map((m) => m.user_id as string);
    if (!ids.length) continue;
    const timeZone = a.time_zone || 'UTC';
    const today = localDate(new Date(), timeZone);
    const monday = mondayOf(today);
    const c = await loadContent(db, { id: a.id, timeZone }, { addonsSince: monday });
    if (!c.ready) continue;
    if (!c.drills.length) { console.log(`cron daily: fallback weeks: ${a.id} has no drills, skipped`); continue; }
    const { marks } = await rosterMarks(db, a.id);
    const want = ids.filter((id) => {
      const mode = c.plans.find((p) => p.user_id === id)?.mode ?? null;
      if (mode === 'custom' || mode === 'auto') return false;
      if (marks.get(id)?.canTrain === false) return false;
      // Built already. Not what was added on top: that's on top of a week, not one.
      if (c.custom.some((x) => x.user_id === id && x.week_of === monday && isBuilt(x))) return false;
      return !programsGive({ userId: id, today, tz: timeZone, groups: c.groups, memberships: c.memberships,
        playerPrograms: c.playerPrograms, programs: c.programs, sessions: c.sessions, drills: c.drills, schedules: c.schedules });
    });
    if (!want.length) continue;
    const waiting = await waitingForAgreement(db, want);
    for (const id of want) {
      if (waiting.has(id)) continue;
      if (Date.now() - started > WEEKS_BUDGET_MS) { done.held.push('fallback weeks: out of time, the rest tomorrow'); return; }
      await each(id, 'fallback week', done, async () => {
        const r = await buildPlayerWeekFor({ db, academyId: a.id, timeZone, actorId: null, keepMode: true }, id, 'this');
        if (r.ok) done.fallbackBuilt++;
        else done.held.push(`fallback week: ${id} (${r.error})`);
      });
    }
  }
}
