'use server';
import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/viewer';
import { localDate, mondayOf, weekdayOf } from '@/lib/progress';
import { loadCompletions, loadDefaults } from '@/lib/academy-data';
import { MAX_MINUTES, MIN_MINUTES } from '@/lib/week-builder';
import { buildWeek } from '@/lib/academy-week';
import { zoneMidnight } from '@/lib/ai';
import { FOCUS_LABELS } from '@/lib/types';
import { plain, notReady, Said } from '@/lib/plain-error';
import { buildPlayerWeekFor, doneOf, missing } from '@/lib/build-week';

/**
 * A player's targets and focus, and the weeks built from them (0010). A
 * built week is published as soon as it's built: it is the trainer's own
 * action, and every session in it can still be changed or taken back.
 */
async function staff() {
  const v = await getViewer();
  if (!v.academy || !v.user || !v.staff) throw new Said('Only trainers can do that.');
  return v as typeof v & { academy: NonNullable<typeof v.academy>; user: NonNullable<typeof v.user> };
}

/** The player is one of this academy's: plans and weeks are written for an id
 *  from the page, and the database only checks the caller is staff. */
async function ownPlayer(v: Awaited<ReturnType<typeof staff>>, userId: string) {
  const { data, error } = await v.db.from('academy_members').select('user_id')
    .eq('academy_id', v.academy.id).eq('user_id', userId).eq('role', 'player').maybeSingle();
  if (error) throw error;
  if (!data) throw new Said('They aren’t one of your players any more. Reload and try again.');
}

type Result = { ok: true; by?: 'ai' | 'rules'; why?: string } | { ok: false; error: string };
const fail = (e: unknown): Result => ({ ok: false, error: plain(e) });
const done = () => revalidatePath('/', 'layout');
// `missing`: the plan tables not made yet (see build-week).

const clamp = (n: unknown, lo: number, hi: number) => {
  const x = Math.round(Number(n));
  return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null;
};

/** Sessions a week, minutes each, and up to three things to work on. Null numbers mean the academy default. */
export async function savePlan(userId: string, plan: { sessions: number | null; minutes: number | null; focus: string[]; progress?: boolean | null }): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const focus = [...new Set(plan.focus)].filter((t) => t in FOCUS_LABELS).slice(0, 3);
    const row: Record<string, unknown> = {
      academy_id: v.academy.id, user_id: userId, focus,
      sessions: plan.sessions === null ? null : clamp(plan.sessions, 1, 7),
      minutes: plan.minutes === null ? null : clamp(plan.minutes, MIN_MINUTES, MAX_MINUTES),
      updated_at: new Date().toISOString(),
    };
    // Null follows the academy; left out, it stays as it was.
    if (plan.progress !== undefined) row.progress = plan.progress;
    const { error } = await v.db.from('player_plans').upsert(row);
    if (error && /progress/.test(error.message)) return { ok: false, error: notReady(error, '0013') };
    if (error) return { ok: false, error: missing(error.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * How their week is set. Back to their program takes away the custom weeks
 * from this week on; custom builds nothing until the trainer builds a week.
 */
export async function setMode(userId: string, mode: 'program' | 'custom'): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const today = localDate(new Date(), v.academy.timeZone);
    const row: Record<string, unknown> = { academy_id: v.academy.id, user_id: userId, mode, autopilot: false, updated_at: new Date().toISOString() };
    // Back to the program: from today (0036), so its sessions this week go
    // on the days left, not on days already gone.
    let { error } = await v.db.from('player_plans').upsert(mode === 'program' ? { ...row, program_from: today } : row);
    if (error && mode === 'program' && /program_from/.test(error.message)) ({ error } = await v.db.from('player_plans').upsert(row));
    if (error) return { ok: false, error: /mode/.test(error.message) ? notReady(error, '0014') : missing(error.message) };
    if (mode === 'program') {
      const from = mondayOf(today);
      // The built sessions go, from this week on, except this week's that
      // are already done: those stay in the week beside the program
      // (buildWeek), so what they've done still counts. It used to take
      // them all, and "2 of 3" dropped to "0 of 3".
      const had = await v.db.from('player_week_sessions').select('id, week_of')
        .eq('academy_id', v.academy.id).eq('user_id', userId).gte('week_of', from).neq('made_by', 'player');
      if (had.error) return { ok: false, error: missing(had.error.message) };
      const rows = (had.data ?? []) as { id: string; week_of: string }[];
      const runs = await loadCompletions(v.db, v.academy.id, zoneMidnight(from, v.academy.timeZone), userId);
      // Can't tell what's done: nothing is taken away on a guess.
      if (runs.error) return { ok: false, error: plain(runs.error, 'Couldn’t check what they’ve done this week. Try again.') };
      const finished = doneOf(runs.data, rows.filter((x) => x.week_of === from).map((x) => x.id));
      const gone = rows.filter((x) => !finished.has(x.id)).map((x) => x.id);
      if (gone.length) {
        const del = await v.db.from('player_week_sessions').delete().eq('academy_id', v.academy.id).in('id', gone);
        if (del.error) return { ok: false, error: missing(del.error.message) };
      }
    }
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * What players may do on their own: browse the library, add up to `extras`
 * sessions a week, and have Speed & Stamina.
 */
export async function savePlayerOptions(library: boolean, extras: number, speed: boolean): Promise<Result> {
  try {
    const v = await staff();
    const d = await loadDefaults(v.db, v.academy.id);
    const row = {
      academy_id: v.academy.id, sessions: d.sessions, minutes: d.minutes,
      player_library: !!library, player_extras: clamp(extras, 0, 3) ?? 0, updated_at: new Date().toISOString(),
    };
    let { error } = await v.db.from('academy_plan_defaults').upsert({ ...row, player_speed: !!speed });
    // Before 0019 there's no Speed setting, and Speed is on: fine, unless
    // they're turning it off.
    if (error && /player_speed/.test(error.message)) {
      if (!speed) return { ok: false, error: notReady(error, '0019') };
      ({ error } = await v.db.from('academy_plan_defaults').upsert(row));
    }
    if (error && /player_/.test(error.message)) return { ok: false, error: notReady(error, '0015') };
    if (error) return { ok: false, error: missing(error.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** The academy's default target, for every player without their own. */
export async function saveDefaults(sessions: number, minutes: number, progress: boolean): Promise<Result> {
  try {
    const v = await staff();
    const { error } = await v.db.from('academy_plan_defaults').upsert({
      academy_id: v.academy.id, sessions: clamp(sessions, 1, 7), minutes: clamp(minutes, MIN_MINUTES, MAX_MINUTES), progress: !!progress,
      updated_at: new Date().toISOString(),
    });
    if (error && /progress/.test(error.message)) return { ok: false, error: notReady(error, '0013') };
    if (error) return { ok: false, error: missing(error.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Builds this week or next for one of this academy's players: see buildPlayerWeekFor. */
export async function buildWeekFor(userId: string, which: 'this' | 'next'): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const r = await buildPlayerWeekFor({ db: v.db, academyId: v.academy.id, timeZone: v.academy.timeZone, actorId: v.user.id, academy: v.academy }, userId, which);
    done();
    return r;
  } catch (e) { return fail(e); }
}

/**
 * Both weeks with one button: this week, then next. In that order, since
 * next week levels up from what this week set. One that can't be built
 * (this week all done, say) doesn't stop the other; it's said in `why`.
 */
export async function buildWeeksFor(userId: string, which: ('this' | 'next')[] = ['this', 'next']): Promise<Result> {
  const said: string[] = [];
  const errors: { name: string; error: string }[] = [];
  let by: 'ai' | 'rules' | undefined;
  for (const w of which) {
    const name = w === 'this' ? 'This week' : 'Next week';
    const r = await buildWeekFor(userId, w);
    if (!r.ok) { errors.push({ name, error: r.error }); continue; }
    by = by === 'ai' || r.by === 'ai' ? 'ai' : r.by;
    // The AI line is the same for both weeks: said once, without a week.
    const line = r.why && which.length > 1 && !/AI/.test(r.why) ? `${name}: ${r.why}` : r.why;
    if (line && !said.includes(line)) said.push(line);
  }
  if (errors.length === which.length) {
    // Nothing built. One reason (or the same one twice): just the reason.
    const reasons = [...new Set(errors.map((e) => e.error))];
    return { ok: false, error: reasons.length === 1 ? reasons[0] : errors.map((e) => `${e.name}: ${e.error}`).join(' ') };
  }
  // "Build next week instead" is what this button just did.
  const missed = errors.map((e) => `${e.name} wasn’t built: ${e.error.replace(/\s*Build next week instead\.$/, '').replace(/\.$/, '')}`);
  return { ok: true, by, why: [...missed, ...said].join('. ') || undefined };
}


/** One session of a built week: its drills, its day. Marked as changed by hand. */
export async function saveBuiltSession(id: string, change: { drill_ids?: string[]; steps?: number[]; changes?: string[]; weekday?: number }): Promise<Result> {
  try {
    const v = await staff();
    // "Trainer" only when the drills change: a day moved keeps an AI week's tag.
    const row: Record<string, unknown> = {};
    if (change.drill_ids) {
      row.made_by = 'trainer';
      if (!change.drill_ids.length) return { ok: false, error: 'A session needs at least one drill.' };
      // Done already: its drills are what they did. Changed after, next
      // week's levels would be worked out from drills they never ticked.
      const { data: was } = await v.db.from('player_week_sessions').select('user_id, week_of').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
      if (was) {
        const runs = await loadCompletions(v.db, v.academy.id, zoneMidnight(was.week_of as string, v.academy.timeZone), was.user_id as string);
        if (runs.data.some((r) => r.source_ref === id)) {
          return { ok: false, error: 'They’ve done this session, so its drills stay as they were.' };
        }
      }
      // Written into the player's week as ids: they have to be this academy's.
      const unique = [...new Set(change.drill_ids)];
      const { data: mine, error: de } = await v.db.from('drills').select('id').eq('academy_id', v.academy.id).in('id', unique);
      if (de) return { ok: false, error: plain(de) };
      if ((mine ?? []).length !== unique.length) return { ok: false, error: 'One of those drills isn’t in your academy any more. Reload and try again.' };
      row.drill_ids = change.drill_ids.slice(0, 20);
      if (change.steps) row.steps = change.steps.slice(0, 20).map((n) => clamp(n, 0, 9) ?? 0);
      if (change.changes) row.changes = change.changes.slice(0, 20).map((c) => ['new', 'same', 'up', 'harder', 'hold'].includes(c) ? c : 'new');
    }
    if (change.weekday !== undefined) {
      const day = clamp(change.weekday, 0, 6) ?? 0;
      // This week, a day already gone would be missed the moment it's set.
      const { data: cur } = await v.db.from('player_week_sessions').select('week_of, weekday').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
      const today = localDate(new Date(), v.academy.timeZone);
      if (cur && cur.week_of === mondayOf(today) && day < weekdayOf(today) && day !== cur.weekday) {
        return { ok: false, error: 'That day has gone. Pick today or a day still to come.' };
      }
      row.weekday = day;
    }
    if (!Object.keys(row).length) return { ok: true };
    // A player's own extra is theirs: the trainer's editor never sends one, and this keeps it so.
    let { data: hit, error } = await v.db.from('player_week_sessions').update(row).eq('id', id).eq('academy_id', v.academy.id).or('made_by.is.null,made_by.neq.player').select('id');
    // Before 0012: just the drills and the day.
    if (error && /steps|changes/.test(error.message)) {
      delete row.steps; delete row.changes;
      ({ data: hit, error } = await v.db.from('player_week_sessions').update(row).eq('id', id).eq('academy_id', v.academy.id).or('made_by.is.null,made_by.neq.player').select('id'));
    }
    if (error) return { ok: false, error: missing(error.message) };
    // Nothing matched: the week was rebuilt or taken away since this page loaded.
    if (!hit?.length) return { ok: false, error: 'That session isn’t in their week any more. Reload and try again.' };
    // The trainer's day wins over a move the player made: otherwise "Saved"
    // and the player still sees it on their day (staff may clear it, 0027).
    if (change.weekday !== undefined) await v.db.from('session_moves').delete().eq('academy_id', v.academy.id).eq('item_key', `c:${id}`);
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}
