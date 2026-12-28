import 'server-only';
import type { Academy } from './branding-server';
import { upNext, type UpNext } from './nudge';
import { addDays, localDate, progress, weekdayOf, type Done, type PlanDay, type Progress } from './progress';
import { loadCompletions, loadContent, type AcademyContent, type CompletionRun } from './academy-data';
import { asPlanDays, buildWeek, nothingSetIn, setItems, teamDays, type WeekItem } from './academy-week';
import { plain } from '@/lib/plain-error';

/** One player as academy_players() returns them. */
type Raw = {
  user_id: string; joined_at: string; email: string | null; display_name: string | null;
  positions: string[] | null; age_band: string | null; plan_name: string | null;
  plan_days: PlanDay[]; last_done: string | null; done: Done[];
};

export type Player = Raw & { name: string; first: string; progress: Progress; week: WeekItem[]; groups: string[];
  /** What a nudge can point them at (lib/nudge). */
  next: UpNext };

/** The name a trainer knows them by: their own, or the front of their email. */
export function nameOf(r: { display_name: string | null; email: string | null }) {
  return r.display_name?.trim() || r.email?.split('@')[0] || 'Player';
}

/**
 * The academy's players with their progress worked out. Four weeks back is
 * all the dashboard draws; a single player's page asks for longer.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadPlayers(db: any, academy: Academy, opts: { player?: string; days?: number; content?: AcademyContent | Promise<AcademyContent> } = {}) {
  const since = new Date(Date.now() - (opts.days ?? 35) * 86400000).toISOString();
  // All three at once: the completions used to wait for the players, only
  // to learn there were some. A page that's loading the content itself can
  // hand over the promise, so the two don't wait on each other either.
  const [{ data, error }, content, all] = await Promise.all([
    db.rpc('academy_players', { p_academy: academy.id, p_since: since, p_player: opts.player ?? null }),
    opts.content ?? loadContent(db, academy.id),
    // What each player finished from their trainer's week, to tick its
    // items: this week and last, both counted for what was missed.
    loadCompletions(db, academy.id, new Date(Date.now() - 15 * 86400000).toISOString(), opts.player)
      .catch(() => ({ data: [] as CompletionRun[], error: null })),
  ]);
  if (error) return { players: [] as Player[], error: plain(error, 'Couldn’t load your players.') };
  const today = localDate(new Date(), academy.timeZone);
  const ids = ((data ?? []) as Raw[]).map((r) => r.user_id);
  const ticks = ids.length && content.ready ? all.data : [];
  const players: Player[] = ((data ?? []) as Raw[]).map((r) => {
    const name = nameOf(r);
    const completions = ((ticks ?? []) as { user_id: string; source: string; source_ref: string | null; completed_at: string | null }[])
      .filter((t) => t.user_id === r.user_id);
    // The trainer's week (groups, own programs, add-ons) on top of any week
    // the player built themselves: both are what they're meant to do.
    const week = buildWeek({ userId: r.user_id, today, tz: academy.timeZone, ...content, completions });
    // Last week, built the same way, for what was set and never done, all
    // of it: a trainer wants this week's and last week's misses, and no
    // further back. Without it, Monday wiped a skipped week to "On track".
    const carried = setItems(buildWeek({ userId: r.user_id, today: addDays(today, -7), tz: academy.timeZone, ...content, completions }))
      .filter((i) => !i.done).length;
    const inGroups = content.groups.filter((g) => !g.archived
      && content.memberships.some((m) => m.group_id === g.id && m.user_id === r.user_id));
    const groups = inGroups.map((g) => g.name);
    return {
      ...r, name, first: name.split(/\s+/)[0], week, groups,
      next: upNext(week, weekdayOf(today), teamDays(content.schedules.find((x) => x.user_id === r.user_id)),
        inGroups.flatMap((g) => (g.meets_weekday === null ? [] : [g.meets_weekday]))),
      // "x of y" is the trainer's week, counted as the player's Train counts
      // it: their own library plan and their Speed or free sessions are
      // training (last trained, minutes, history), not what was set.
      // Nothing set: their own training is the week, counted day by day.
      progress: progress({
        planDays: asPlanDays(week), done: r.done ?? [], lastDone: r.last_done, tz: academy.timeZone,
        ...(setItems(week).length ? {
          setDone: setItems(week).filter((i) => i.done).map((i) => i.doneOn ?? i.weekday),
          setCovered: setItems(week).filter((i) => i.done).map((i) => i.weekday),
        } : {}),
        since: localDate(since, academy.timeZone),
        carried,
        // Nothing from their trainer this week (nothingSetIn): a session
        // added on top of it counts as something.
        nothingSet: nothingSetIn(week),
      }),
    };
  });
  return { players, error: null };
}
