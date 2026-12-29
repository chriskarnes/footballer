import 'server-only';
import { addDays, localDate, mondayOf, weekdayOf } from '@/lib/progress';
import { loadCompletions, loadContent, targetFor } from '@/lib/academy-data';
import { buildPlayerWeek, fitToTarget, type BuiltSession, type PastWeek } from '@/lib/week-builder';
import { buildWeek, isBuilt, splitForRebuild, teamDays, type CustomRow } from '@/lib/academy-week';
import { allowed, fingerprint, logCall, zoneMidnight } from '@/lib/ai';
import { proposeWeek } from '@/lib/ai-week';
import { loadPlayers } from '@/lib/coach-data';
import type { Academy } from '@/lib/branding-server';
import { FOCUS_LABELS } from '@/lib/types';
import { plain, notReady } from '@/lib/plain-error';

export type BuildResult = { ok: true; by?: 'ai' | 'rules'; why?: string } | { ok: false; error: string };

/**
 * Who is building, where. A trainer pressing Build passes the academy (and
 * so may use the AI); the daily job passes only its id and time zone, with
 * the service key, and no one as the actor.
 */
export type Builder = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any; academyId: string; timeZone: string; actorId: string | null;
  /** Given: the AI may propose the week, within its limits. */
  academy?: Academy;
  /** Leave how their week is set as it is: the daily job's week for a player
   *  whose programs give nothing this week. A program given later wins again. */
  keepMode?: boolean;
};

// Only the database saying the tables aren't there yet (the migration not
// run). Any error that merely names a plan table (a refused write, say) used
// to be told to the trainer as "not switched on yet".
export const missing = (m: string) => /schema cache|relation "?[\w.]*(player_plans|player_week_sessions|academy_plan_defaults)"? does not exist/i.test(m)
  ? notReady(m, '0010') : plain(m);

// Adding on top of a week (0045): before it runs, the database turns down
// made_by 'added' and doesn't know group_id. Said as not switched on yet.
export const missingAdded = (m: string) => /made_by_check/.test(m) || (/group_id/.test(m) && /does not exist|schema cache/i.test(m))
  ? notReady(m, '0045') : missing(m);

/**
 * Builds this week or next for one player and publishes it, replacing any
 * week already built for them then. Their program steps aside for that week.
 *
 * The rules build it first, always. Then, if a trainer asked and the AI is
 * set up and within its limits, it proposes its own picks, which are checked
 * and fitted to the target (fitToTarget) before they replace the rules'
 * sessions. Days are the rules' either way. `why` is only what a trainer
 * can act on: sessions short of their minutes, or fewer days left than
 * sessions. The caller checks who may build for whom, and refreshes pages.
 */
export async function buildPlayerWeekFor(by: Builder, userId: string, which: 'this' | 'next'): Promise<BuildResult> {
  try {
    const today = localDate(new Date(), by.timeZone);
    // Five weeks back: enough to see a block of three before either week.
    const c = await loadContent(by.db, { id: by.academyId, timeZone: by.timeZone }, { addonsSince: addDays(today, -35), player: userId });
    if (!c.drills.length) return { ok: false, error: 'Add some drills first. Weeks are built from your own drills.' };
    const thisMonday = mondayOf(today);
    const week_of = which === 'next' ? addDays(thisMonday, 7) : thisMonday;
    const t = targetFor(c, userId);
    const sched = c.schedules.find((s) => s.user_id === userId);
    const meets = c.groups.filter((g) => !g.archived && g.meets_weekday !== null
      && c.memberships.some((m) => m.group_id === g.id && m.user_id === userId)).map((g) => g.meets_weekday as number);
    // The week already built, and which of it is done. Sessions already done
    // stay as they are and count toward the target; the new week fills the
    // rest. Read first, so the rules build only what's still to do.
    const old = await by.db.from('player_week_sessions').select('id, weekday, position, drill_ids, made_by').eq('academy_id', by.academyId).eq('user_id', userId).eq('week_of', week_of).neq('made_by', 'player');
    if (old.error) return { ok: false, error: missing(old.error.message) };
    const had = (old.data ?? []) as { id: string; weekday: number | null; position: number; drill_ids?: string[]; made_by?: string | null }[];
    // The week starts at Monday midnight where the academy is, not in UTC.
    const runs = await loadCompletions(by.db, by.academyId, zoneMidnight(week_of, by.timeZone), userId);
    if (runs.error) throw runs.error;
    const mineRuns = runs.data;
    const finished = doneOf(mineRuns, had.map((x) => x.id));
    // What the trainer added on top (0045) stays as it is: not replaced, and
    // not counted toward the target, so the built week is a whole one.
    const { kept, old: stale, added } = splitForRebuild(had, finished);
    const oldIds = stale.map((x) => x.id);
    // This week, program sessions they've already done count too: the built
    // week takes the program's place, but what was done stays in it
    // (buildWeek), so the dashboard's "x of y" carries on from there.
    const thisWeek = which === 'this' ? buildWeek({ userId, today, tz: by.timeZone, ...c, completions: mineRuns }) : [];
    const programDone = thisWeek.filter((it) => it.kind === 'session' && it.done);
    const owed = t.sessions - kept.length - programDone.length;
    if (owed <= 0) return { ok: false, error: 'They’ve done every session that week already, so there’s nothing to rebuild.' };
    // This week, built mid-week: only the days left, and not a day that
    // already has a session done. On days already gone they'd only read as
    // missed; beside a done one they'd read as a second session that day.
    const from = which === 'this' ? weekdayOf(today) : 0;
    // The day each was actually done, and the day it's on now (the player
    // may have moved it), not only the day it was first set for. Added ones
    // done too: a new session beside one would be two that day.
    const builtDone = thisWeek.filter((it) => it.kind === 'custom' && it.done);
    const doneDays = [...new Set([...kept.map((x) => x.weekday), ...[...programDone, ...builtDone].flatMap((it) => [it.weekday, it.doneOn])])]
      .filter((d): d is number => d !== null && d !== undefined && d >= from);
    // A day with an added session still to do is kept clear while there are
    // days enough, as a meeting day is.
    const addedDays = which === 'this'
      ? thisWeek.filter((it) => it.added && !it.done).map((it) => it.weekday)
      : added.flatMap((x) => (x.weekday === null ? [] : [x.weekday]));
    const busy = { ...teamDays(sched), meets: [...meets, ...addedDays], from, done: doneDays };
    // No more sessions than there are days for.
    const fit = Math.min(owed, 7 - from - doneDays.length);
    if (fit <= 0) return { ok: false, error: 'Every day left this week already has a session done. Build next week instead.' };
    const past = await pastWeeks(by.db, by.academyId, by.timeZone, c.custom, userId, week_of, today);
    const recent = past.slice(0, 2).flatMap((w) => w.sessions.flatMap((x) => x.drill_ids));
    // Step-ups off: no history, so every drill starts at its own amount and
    // nothing carries over; recent drills still give way to fresh ones.
    const history = t.progress ? past : [];

    const rules = buildPlayerWeek({ drills: c.drills, target: { ...t, sessions: fit }, focus: t.focus, recent, busy, seed: `${userId}:${week_of}`, weekOf: week_of, history,
      // What they've already done this week isn't given to them again.
      taken: kept.flatMap((x) => x.drill_ids ?? []) });
    if (!rules.length) return { ok: false, error: 'Nothing to build from yet.' };
    let rows: (BuiltSession & { note: string | null; made_by: 'ai' | 'rules' })[] = rules.map((s) => ({ ...s, note: null, made_by: 'rules' }));
    let why: string | undefined;

    // The AI only when a trainer pressed Build: the job that builds weeks on
    // its own (cron/daily) uses the rules, which are quick and cost nothing.
    const gate = by.academy ? await allowed(by.db, { academyId: by.academyId, timeZone: by.timeZone, playerId: userId, kind: 'week' }) : null;
    if (gate?.ok && by.academy) {
      const { players } = await loadPlayers(by.db, by.academy, { player: userId, days: 21, content: c });
      const p = players[0];
      const last = p?.progress.weeks[p.progress.weeks.length - 2];
      // What was set the week before, and how much of it was done: from the
      // week built then, when there was one (past weeks' plans aren't kept).
      const before = past[0]?.week_of === addDays(week_of, -7) ? past[0] : null;
      const res = await proposeWeek({
        first: p?.first ?? '', age: p?.age_band ?? null, positions: p?.positions ?? null,
        target: { ...t, sessions: fit }, focus: t.focus, drills: c.drills, recent, week: rules,
        lately: { done: before ? before.sessions.filter((x) => x.done).length : last?.done ?? 0, planned: before ? before.sessions.filter((x) => x.done || !x.open).length : last?.planned ?? 0, titles: (p?.done ?? []).flatMap((d) => d.title ? [d.title] : []) },
      });
      await logCall(by.db, {
        academyId: by.academyId, actorId: by.actorId, playerId: userId, kind: 'week', ok: !!res.sessions, usage: res.usage, hold: gate.hold,
        inputHash: fingerprint({ week_of, t, busy, history, drills: c.drills.map((d) => d.id).sort() }),
      });
      if (res.sessions) {
        // An answer that can't be fitted leaves the rules' week, which is ready.
        try {
          rows = fitToTarget(res.sessions, rules, c.drills, t.minutes, t.focus)
            .map((s) => ({ ...s, note: s.note ?? null, made_by: s.fromAi ? 'ai' : 'rules' }));
        } catch (e) {
          console.error('buildWeekFor: AI answer not usable, using the rules', e instanceof Error ? e.message : e);
        }
      }
      // No answer, or one that couldn't be used: the rules' week stands, and
      // it's a whole week, so there's nothing to tell the trainer.
    }

    // The new week goes in before the old one comes out, so a failed write
    // leaves the player the week they had, not none. Their own extras stay,
    // and so does what the trainer added on top.
    // The rules built only what's owed, on free days; fitToTarget keeps their
    // count and days, so there's nothing to trim.
    const offset = kept.length ? Math.max(...kept.map((x) => x.position)) + 1 : 0;
    // In one step, one build at a time (0035): two builds started together
    // (two trainers, two tabs) both used to go in, doubling the week. If the
    // week has changed since this build read it, nothing is written.
    const swap = await by.db.rpc('replace_built_week', {
      // The added ones are passed as kept: they stay, and aren't "week changed".
      p_academy: by.academyId, p_user: userId, p_week_of: week_of, p_keep: [...kept, ...added].map((x) => x.id), p_old: oldIds,
      p_rows: rows.map((s, i) => ({
        position: offset + i, name: s.name, drill_ids: s.drill_ids, weekday: s.weekday, made_by: s.made_by,
        note: s.note, steps: s.steps, light: s.light, changes: s.changes,
      })),
    });
    if (swap.error && /week changed/.test(swap.error.message)) {
      return { ok: false, error: 'This week was just rebuilt by someone else. Have a look at it before building again.' };
    }
    if (swap.error && swap.error.code !== 'PGRST202') return { ok: false, error: missing(swap.error.message) };
    // Before 0035: the new week in, then the old one out, as two steps.
    if (swap.error) {
    // Newest columns first; before 0012 (steps, light) or 0011 (note), without them.
    const tiers: string[][] = [['note', 'steps', 'light', 'changes'], ['note'], []];
    let error: { message: string } | null = null;
    for (const extra of tiers) {
      ({ error } = await by.db.from('player_week_sessions').insert(rows.map((s, i) => {
        const all: Record<string, unknown> = { note: s.note, steps: s.steps, light: s.light, changes: s.changes };
        return {
          academy_id: by.academyId, user_id: userId, week_of, position: offset + i,
          name: s.name, drill_ids: s.drill_ids, weekday: s.weekday, made_by: s.made_by,
          ...Object.fromEntries(extra.map((k) => [k, all[k]])),
        };
      })));
      if (!error || !/note|steps|light|changes/.test(error.message)) break;
    }
    if (error) return { ok: false, error: missing(error.message) };
    if (oldIds.length) {
      const del = await by.db.from('player_week_sessions').delete().eq('academy_id', by.academyId).in('id', oldIds);
      if (del.error) return { ok: false, error: plain(del.error, 'The new week is in, but the old one couldn’t be cleared. Try Rebuild.') };
    }
    }
    // Building a week means Built weeks, if they weren't already (before 0014, no mode).
    if (t.mode !== 'auto' && !by.keepMode) {
      const m = await by.db.from('player_plans').upsert({ academy_id: by.academyId, user_id: userId, mode: 'custom' });
      // Without the switch the built week sits under the program's, unseen.
      if (m.error && !/mode/.test(m.error.message)) return { ok: false, error: plain(m.error, 'The week is built, but couldn’t be switched on. Try Rebuild.') };
    }
    // Too few drills to fill the time: say so, rather than quietly building short sessions.
    const full = rows.filter((r) => !r.light);
    const shortest = full.length ? Math.min(...full.map((r) => r.minutes)) : t.minutes;
    if (shortest < t.minutes - 5) {
      const short = `Sessions come to about ${shortest} of ${t.minutes} min: add more drills${t.focus.length ? ` for ${t.focus.map((f) => FOCUS_LABELS[f as keyof typeof FOCUS_LABELS] ?? f).join(', ')}` : ''} to fill them`;
      why = why ? `${short}. ${why}` : short;
    }
    // Days ran out before the target did (sessions already done count toward it).
    if (fit < owed) {
      const left = `${fit} ${fit === 1 ? 'session' : 'sessions'} for the ${fit === 1 ? 'day' : 'days'} left this week`;
      why = why ? `${left}. ${why}` : left;
    }
    return { ok: true, by: rows.some((r) => r.made_by === 'ai') ? 'ai' : 'rules', why };
  } catch (e) { return { ok: false, error: plain(e) }; }
}

/**
 * Which of these built sessions the player has already done. Rebuilding or
 * going back to the program leaves those: a finished session stays finished,
 * with its feel and ticks, and still counts for the next week's levels.
 */
export function doneOf(runs: { source_ref: string | null }[], ids: string[]): Set<string> {
  return new Set(runs.filter((r) => r.source_ref && ids.includes(r.source_ref)).map((r) => r.source_ref as string));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pastWeeks(db: any, academyId: string, timeZone: string, custom: CustomRow[], userId: string, weekOf: string, today: string): Promise<PastWeek[]> {
  // The built weeks only: what was added on top of them, by the player or
  // the trainer, doesn't set levels or blocks.
  const mine = custom.filter((x) => x.user_id === userId && x.week_of < weekOf && isBuilt(x));
  if (!mine.length) return [];
  const since = zoneMidnight(mine.map((x) => x.week_of).sort()[0], timeZone);
  const { data } = await loadCompletions(db, academyId, since, userId);
  const runs = data.filter((r) => r.source === 'academy' && r.source_ref);
  const weeks = new Map<string, PastWeek>();
  for (const x of [...mine].sort((a, b) => a.position - b.position)) {
    const w = weeks.get(x.week_of) ?? { week_of: x.week_of, light: false, sessions: [] };
    const run = runs.filter((r) => r.source_ref === x.id).pop();
    w.light ||= !!x.light;
    // Building next week while this one is running: a session set for today
    // or later and not done yet is still to come, not skipped.
    const open = !run && addDays(x.week_of, x.weekday ?? 0) >= today;
    w.sessions.push({ drill_ids: x.drill_ids, steps: x.steps ?? [], done: !!run, feel: run?.feel ?? null, ticked: run?.done_ids ?? null, open });
    weeks.set(x.week_of, w);
  }
  return [...weeks.values()].sort((a, b) => b.week_of.localeCompare(a.week_of));
}
