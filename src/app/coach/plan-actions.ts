'use server';
import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/viewer';
import { addDays, localDate, mondayOf, weekdayOf } from '@/lib/progress';
import { loadCompletions, loadDefaults } from '@/lib/academy-data';
import { MAX_MINUTES, MIN_MINUTES } from '@/lib/week-builder';
import { isBuilt, NOT_BUILT } from '@/lib/academy-week';
import { zoneMidnight } from '@/lib/ai';
import { FOCUS_LABELS } from '@/lib/types';
import { plain, notReady, Said } from '@/lib/plain-error';
import { buildPlayerWeekFor, doneOf, missing, missingAdded } from '@/lib/build-week';
import { rosterMarks } from '@/lib/membership-server';
import { waitingForAgreement } from '@/lib/consent-server';
import { serviceDb } from '@/lib/service-db';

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

/**
 * Sessions a week, minutes each, and up to three things to work on. Null
 * numbers mean the academy default. Leveling up isn't per player: it's the
 * academy's setting (saveDefaults), so a player's `progress` is left as it is.
 */
export async function savePlan(userId: string, plan: { sessions: number | null; minutes: number | null; focus: string[] }): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const focus = [...new Set(plan.focus)].filter((t) => t in FOCUS_LABELS).slice(0, 3);
    const { error } = await v.db.from('player_plans').upsert({
      academy_id: v.academy.id, user_id: userId, focus,
      sessions: plan.sessions === null ? null : clamp(plan.sessions, 1, 7),
      minutes: plan.minutes === null ? null : clamp(plan.minutes, MIN_MINUTES, MAX_MINUTES),
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: missing(error.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * How their week is set. Back to their program takes away the built weeks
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
      // them all, and "2 of 3" dropped to "0 of 3". What the trainer added
      // on top stays too: it was on top of the week, whatever the week is.
      const had = await v.db.from('player_week_sessions').select('id, week_of')
        .eq('academy_id', v.academy.id).eq('user_id', userId).gte('week_of', from).not('made_by', 'in', NOT_BUILT);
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


/**
 * One session of a built week: its drills, its day. Marked as changed by
 * hand. With `name`, the whole session is another one (swapLibrarySession):
 * its name too, and the note written for the old drills goes.
 */
export async function saveBuiltSession(id: string, change: { drill_ids?: string[]; steps?: number[]; changes?: string[]; weekday?: number; name?: string }): Promise<Result> {
  try {
    const v = await staff();
    // "Trainer" only when the drills change: a day moved keeps an AI week's tag.
    const row: Record<string, unknown> = {};
    if (change.name !== undefined) {
      const name = change.name.trim().slice(0, 60);
      if (!name) return { ok: false, error: 'A session needs a name.' };
      row.name = name;
      row.note = null;
    }
    if (change.drill_ids) {
      if (!change.drill_ids.length) return { ok: false, error: 'A session needs at least one drill.' };
      // Done already: its drills are what they did. Changed after, next
      // week's levels would be worked out from drills they never ticked.
      const { data: was } = await v.db.from('player_week_sessions').select('user_id, week_of, made_by').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
      // Changed by hand. One added on top stays added: as "trainer" it would
      // be part of the built week, and a rebuild would take it.
      if (was?.made_by !== 'added') row.made_by = 'trainer';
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
    // Before 0012 (steps, changes) or 0011 (note): just the name, drills and day.
    if (error && /steps|changes|note/.test(error.message)) {
      delete row.steps; delete row.changes; delete row.note;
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

/** A session from the trainer's Library: its name, and its drills still in the academy, in order. */
async function librarySession(v: Awaited<ReturnType<typeof staff>>, libraryId: string) {
  const { data: l, error } = await v.db.from('library_sessions').select('id, name, drill_ids').eq('id', libraryId).eq('academy_id', v.academy.id).maybeSingle();
  if (error) throw error;
  if (!l) throw new Said('That session isn’t in your Library any more. Reload and try again.');
  const ids = ((l.drill_ids ?? []) as string[]);
  const { data: have, error: de } = ids.length
    ? await v.db.from('drills').select('id').eq('academy_id', v.academy.id).in('id', ids)
    : { data: [], error: null };
  if (de) throw de;
  const there = new Set(((have ?? []) as { id: string }[]).map((d) => d.id));
  const drill_ids = ids.filter((id) => there.has(id)).slice(0, 20);
  if (!drill_ids.length) throw new Said(`${l.name} has no drills in it. Add some under Library first.`);
  return { name: l.name as string, drill_ids };
}

/**
 * Each drill's level for these players, as their built weeks last had it:
 * the latest week up to `upTo` first. A session from the Library put into
 * their week carries on from there, so next week's level-up doesn't start
 * a drill they've been stepping up back at its own amount. None known
 * (or before 0012, no levels): its own amount. One read for a whole group.
 */
async function levelsFor(v: Awaited<ReturnType<typeof staff>>, userIds: string[], upTo: string, drillIds: string[]) {
  const { data, error } = await v.db.from('player_week_sessions').select('user_id, drill_ids, steps, week_of')
    .eq('academy_id', v.academy.id).in('user_id', userIds).lte('week_of', upTo).not('made_by', 'in', NOT_BUILT)
    .overlaps('drill_ids', drillIds)
    .order('week_of', { ascending: false }).limit(Math.min(1000, 60 * userIds.length));
  const known = new Map<string, Map<string, number>>();
  if (!error) for (const r of (data ?? []) as { user_id: string; drill_ids: string[]; steps?: number[] | null }[]) {
    const mine = known.get(r.user_id) ?? new Map<string, number>();
    known.set(r.user_id, mine);
    r.drill_ids.forEach((id, k) => { if (!mine.has(id)) mine.set(id, r.steps?.[k] ?? 0); });
  }
  return new Map(userIds.map((u) => {
    const mine = known.get(u) ?? new Map<string, number>();
    return [u, {
      steps: drillIds.map((id) => mine.get(id) ?? 0),
      changes: drillIds.map((id) => (mine.has(id) ? 'same' : 'new')),
    }];
  }));
}
const levelsOf = async (v: Awaited<ReturnType<typeof staff>>, userId: string, upTo: string, drillIds: string[]) =>
  (await levelsFor(v, [userId], upTo, drillIds)).get(userId)!;

/**
 * Swaps a whole session of a built week for one of the trainer's Library
 * sessions: same day, its name and drills, at the player's levels.
 */
export async function swapLibrarySession(id: string, libraryId: string): Promise<Result> {
  try {
    const v = await staff();
    const { data: cur, error } = await v.db.from('player_week_sessions').select('user_id, week_of, made_by').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
    if (error) return { ok: false, error: missing(error.message) };
    if (!cur || cur.made_by === 'player') return { ok: false, error: 'That session isn’t in their week any more. Reload and try again.' };
    const lib = await librarySession(v, libraryId);
    const lv = await levelsOf(v, cur.user_id as string, cur.week_of as string, lib.drill_ids);
    return saveBuiltSession(id, { name: lib.name, drill_ids: lib.drill_ids, ...lv });
  } catch (e) { return fail(e); }
}

/**
 * Adds one of the trainer's Library sessions to a week already built for
 * the player (next week's, from its list), on a day of the trainer's
 * choosing, at the player's levels. Part of the built week: rebuilding it
 * replaces this, like any session changed by hand. For this week, on top of
 * the week however it's set, see addToWeek.
 */
export async function addLibrarySession(userId: string, libraryId: string, which: 'this' | 'next', weekday: number): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const today = localDate(new Date(), v.academy.timeZone);
    const week_of = which === 'next' ? addDays(mondayOf(today), 7) : mondayOf(today);
    const day = clamp(weekday, 0, 6) ?? 0;
    if (which === 'this' && day < weekdayOf(today)) return { ok: false, error: 'That day has gone. Pick today or a day still to come.' };
    const { data: plan } = await v.db.from('player_plans').select('mode').eq('academy_id', v.academy.id).eq('user_id', userId).maybeSingle();
    if (plan?.mode === 'program') return { ok: false, error: 'They’re on a program, so their week is the program’s. Switch them to built weeks to add sessions.' };
    const { data: rows, error } = await v.db.from('player_week_sessions').select('position, made_by').eq('academy_id', v.academy.id).eq('user_id', userId).eq('week_of', week_of);
    if (error) return { ok: false, error: missing(error.message) };
    const all = (rows ?? []) as { position: number; made_by: string | null }[];
    const built = all.filter(isBuilt);
    if (!built.length) return { ok: false, error: `Build ${which === 'this' ? 'this' : 'next'} week first, then add to it.` };
    if (built.length >= 7) return { ok: false, error: 'That week has seven sessions already.' };
    const lib = await librarySession(v, libraryId);
    const lv = await levelsOf(v, userId, week_of, lib.drill_ids);
    const base = {
      academy_id: v.academy.id, user_id: userId, week_of, weekday: day, made_by: 'trainer',
      position: all.length ? Math.max(...all.map((r) => r.position)) + 1 : 0,
      name: lib.name.slice(0, 60), drill_ids: lib.drill_ids,
    };
    let { error: ins } = await v.db.from('player_week_sessions').insert({ ...base, ...lv });
    // Before 0012: without levels.
    if (ins && /steps|changes/.test(ins.message)) ({ error: ins } = await v.db.from('player_week_sessions').insert(base));
    if (ins) return { ok: false, error: missing(ins.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * Takes one session out of a built week: one added by mistake, or one too
 * many. Not one they've done (that's their history), and not the last one:
 * a week with nothing built goes back to their program, which isn't what
 * taking out one session means. Swap it, or rebuild, instead. One added on
 * top of the week (0045) can always go: the week is there without it.
 */
export async function removeBuiltSession(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { data: cur, error } = await v.db.from('player_week_sessions').select('user_id, week_of, made_by').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
    if (error) return { ok: false, error: missing(error.message) };
    if (!cur || cur.made_by === 'player') return { ok: false, error: 'That session isn’t in their week any more. Reload and try again.' };
    const runs = await loadCompletions(v.db, v.academy.id, zoneMidnight(cur.week_of as string, v.academy.timeZone), cur.user_id as string);
    if (runs.error) return { ok: false, error: plain(runs.error, 'Couldn’t check what they’ve done this week. Try again.') };
    if (runs.data.some((r) => r.source_ref === id)) return { ok: false, error: 'They’ve done this session, so it stays in their week.' };
    if (cur.made_by !== 'added') {
      const { count } = await v.db.from('player_week_sessions').select('id', { count: 'exact', head: true })
        .eq('academy_id', v.academy.id).eq('user_id', cur.user_id).eq('week_of', cur.week_of).not('made_by', 'in', NOT_BUILT);
      if ((count ?? 0) <= 1) return { ok: false, error: 'It’s the only session that week. Swap it for another instead.' };
    }
    const del = await v.db.from('player_week_sessions').delete().eq('id', id).eq('academy_id', v.academy.id).neq('made_by', 'player');
    if (del.error) return { ok: false, error: missing(del.error.message) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** What a trainer puts on top of a week: a session from their Library, or one drill. */
export type AddPick = { library: string } | { drill: string };

/** The pick as a session: a Library one as it is, a drill as a session of one, by its name. */
async function sessionOf(v: Awaited<ReturnType<typeof staff>>, pick: AddPick) {
  if ('library' in pick) return librarySession(v, pick.library);
  const { data: d, error } = await v.db.from('drills').select('id, name').eq('id', pick.drill).eq('academy_id', v.academy.id).maybeSingle();
  if (error) throw error;
  if (!d) throw new Said('That drill isn’t in your Library any more. Reload and try again.');
  return { name: (d.name as string).slice(0, 60), drill_ids: [d.id as string] };
}

/** This week, on today or a day still to come: one already gone would be missed the moment it's set. */
function dayThisWeek(v: Awaited<ReturnType<typeof staff>>, weekday: number) {
  const today = localDate(new Date(), v.academy.timeZone);
  const day = clamp(weekday, 0, 6) ?? 0;
  if (day < weekdayOf(today)) throw new Said('That day has gone. Pick today or a day still to come.');
  return { monday: mondayOf(today), day };
}

/**
 * The trainer's pick, added on top of each of these players' weeks (made_by
 * 'added', 0045), at each one's levels, after whatever's in the week. One
 * write for them all: all in, or none.
 */
async function addOnTop(v: Awaited<ReturnType<typeof staff>>, userIds: string[], pick: AddPick, weekday: number, note: string, groupId: string | null) {
  const { monday, day } = dayThisWeek(v, weekday);
  const s = await sessionOf(v, pick);
  const [levels, had] = await Promise.all([
    levelsFor(v, userIds, monday, s.drill_ids),
    v.db.from('player_week_sessions').select('user_id, position').eq('academy_id', v.academy.id).eq('week_of', monday).in('user_id', userIds),
  ]);
  if (had.error) return missing(had.error.message);
  const last = new Map<string, number>();
  for (const r of (had.data ?? []) as { user_id: string; position: number }[]) last.set(r.user_id, Math.max(last.get(r.user_id) ?? -1, r.position));
  const said = note.trim().slice(0, 200) || null;
  const { error } = await v.db.from('player_week_sessions').insert(userIds.map((u) => ({
    academy_id: v.academy.id, user_id: u, week_of: monday, weekday: day, made_by: 'added',
    position: (last.get(u) ?? -1) + 1, name: s.name, drill_ids: s.drill_ids, note: said,
    ...levels.get(u)!, ...(groupId ? { group_id: groupId } : {}),
  })));
  return error ? missingAdded(error.message) : null;
}

/**
 * "+ Add to this week" on a player's page: a Library session or one drill,
 * on top of their week however it's set (a program, built weeks, nothing
 * yet). It counts as set, since the trainer asked for it, but it isn't
 * part of a built week: no rebuild or program replaces it. It can be moved,
 * swapped and taken out like a built one.
 */
export async function addToWeek(userId: string, pick: AddPick, weekday: number, note = ''): Promise<Result> {
  try {
    const v = await staff();
    await ownPlayer(v, userId);
    const error = await addOnTop(v, [userId], pick, weekday, note, null);
    if (error) return { ok: false, error };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

export type GroupAddResult = { ok: true; added: number; held: number } | { ok: false; error: string };

/**
 * "Add to this week" on a group's page: homework after an in-person
 * session. The same as addToWeek, for everyone in the group who can train,
 * on one day. Not a player switched off or not paying (rosterMarks), nor
 * one under 13 still waiting for a parent's or guardian's agreement: `held`
 * says how many were left out.
 */
export async function addToGroupWeek(groupId: string, pick: AddPick, weekday: number, note = ''): Promise<GroupAddResult> {
  try {
    const v = await staff();
    const { data: g, error: ge } = await v.db.from('groups').select('id, name, archived').eq('id', groupId).eq('academy_id', v.academy.id).maybeSingle();
    if (ge) return { ok: false, error: plain(ge) };
    if (!g) return { ok: false, error: 'That group isn’t here any more. Reload and try again.' };
    if (g.archived) return { ok: false, error: `${g.name} has finished. Bring it back under Group details first.` };
    const { data: inGroup, error: me } = await v.db.from('group_members').select('user_id').eq('group_id', groupId).eq('academy_id', v.academy.id);
    if (me) return { ok: false, error: plain(me) };
    const ids = ((inGroup ?? []) as { user_id: string }[]).map((m) => m.user_id);
    // Still players here: someone who left keeps no week to add to.
    const { data: still, error: se } = ids.length
      ? await v.db.from('academy_members').select('user_id').eq('academy_id', v.academy.id).eq('role', 'player').in('user_id', ids)
      : { data: [], error: null };
    if (se) return { ok: false, error: plain(se) };
    const members = ((still ?? []) as { user_id: string }[]).map((m) => m.user_id);
    if (!members.length) return { ok: false, error: `No one is in ${g.name} yet. Add players first.` };
    const { marks } = await rosterMarks(v.db, v.academy.id);
    const can = members.filter((u) => marks.get(u)?.canTrain !== false);
    // Agreements aren't the trainer's to read: the server's own key reads
    // them. Without it nobody is held back here, as the player's own
    // screen still stands in front of their training until someone agrees.
    const svc = serviceDb();
    const waiting = svc ? await waitingForAgreement(svc, can) : new Set<string>();
    const to = can.filter((u) => !waiting.has(u));
    if (!to.length) return { ok: false, error: `No one in ${g.name} can train right now, so nothing was added.` };
    const error = await addOnTop(v, to, pick, weekday, note, groupId);
    if (error) return { ok: false, error };
    done(); return { ok: true, added: to.length, held: members.length - to.length };
  } catch (e) { return { ok: false, error: plain(e) }; }
}

export type GroupRemoveResult = { ok: true; removed: number; kept: number } | { ok: false; error: string };

/**
 * "Remove from everyone": one of a group's added sessions, out of every
 * week it went into. Not where it's been done: that's the player's history,
 * and `kept` says how many.
 */
export async function removeFromGroup(groupId: string, ids: string[]): Promise<GroupRemoveResult> {
  try {
    const v = await staff();
    const want = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 500);
    const { data, error } = want.length
      ? await v.db.from('player_week_sessions').select('id, user_id, week_of')
        .eq('academy_id', v.academy.id).eq('group_id', groupId).eq('made_by', 'added').in('id', want)
      : { data: [], error: null };
    if (error) return { ok: false, error: missingAdded(error.message) };
    const rows = (data ?? []) as { id: string; user_id: string; week_of: string }[];
    if (!rows.length) return { ok: false, error: 'That isn’t in anyone’s week any more. Reload and try again.' };
    const since = rows.map((r) => r.week_of).sort()[0];
    const runs = await loadCompletions(v.db, v.academy.id, zoneMidnight(since, v.academy.timeZone));
    if (runs.error) return { ok: false, error: plain(runs.error, 'Couldn’t check what they’ve done this week. Try again.') };
    const finished = doneOf(runs.data, rows.map((r) => r.id));
    const gone = rows.filter((r) => !finished.has(r.id)).map((r) => r.id);
    if (gone.length) {
      const del = await v.db.from('player_week_sessions').delete().eq('academy_id', v.academy.id).eq('made_by', 'added').in('id', gone);
      if (del.error) return { ok: false, error: missingAdded(del.error.message) };
    }
    done(); return { ok: true, removed: gone.length, kept: finished.size };
  } catch (e) { return { ok: false, error: plain(e) }; }
}
