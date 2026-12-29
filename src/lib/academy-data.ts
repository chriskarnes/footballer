import 'server-only';
import { cache } from 'react';
import type { AddonRow, CustomRow, DrillRow, GroupRow, LibrarySession, MoveRow, PlayerProgramRow, ProgramRow, ScheduleRow, SessionRow } from './academy-week';
import { groupNow } from './group-program';
import { localDate } from './progress';
import { DEFAULT_TARGET, sessionMinutes, type Target } from './week-builder';

/** A player's targets and focus, as the trainer set them (0010). */
export type PlanRow = { user_id: string; sessions: number | null; minutes: number | null; focus: string[]; autopilot: boolean; progress?: boolean | null; mode?: PlanMode | null;
  /** The day their week last went back to their program (0036). */
  program_from?: string | null };
/** How a player's week is set (0014): their program, or custom weeks. */
export type PlanMode = 'program' | 'custom' | 'auto';
/** The academy's default target, and whether built weeks step drills up (0013). */
export type Defaults = Target & {
  progress: boolean;
  /** What players may do on their own (0015): browse the library; add up to this many sessions a week. */
  playerLibrary: boolean; playerExtras: number;
  /** Whether players get Speed & Stamina (0019). Off unless the trainer turns it on (0048). */
  playerSpeed: boolean;
};

export type AcademyContent = {
  programs: (ProgramRow & { description: string | null })[];
  sessions: SessionRow[];
  /** The trainer's session library; empty for players, and before 0017 runs. */
  library: LibrarySession[];
  /** False until migration 0017 has run. */
  libraryReady: boolean;
  drills: DrillRow[];
  /** As they stand today: a next program that has started is the group's program (groupNow). */
  groups: GroupRow[];
  /** False until migration 0049 has run: a next program can't be lined up. */
  canLineUp: boolean;
  memberships: { group_id: string; user_id: string; added_at?: string | null }[];
  playerPrograms: PlayerProgramRow[];
  addons: AddonRow[];
  /** Players' soccer days and this fortnight's moves; empty before 0008 runs. */
  schedules: ScheduleRow[];
  moves: MoveRow[];
  /** Weeks built for one player, targets and focus; empty before 0010 runs. */
  custom: CustomRow[];
  plans: PlanRow[];
  defaults: Defaults;
  /** False when the tables aren't there yet (migration 0007 not run). */
  ready: boolean;
};

/**
 * Everything an academy has built, as far as this viewer may see it: RLS
 * gives a trainer the lot, and a player only their own groups, programs and
 * add-ons (and the content, which every member reads).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadContent(db: any, academy: { id: string; timeZone: string }, opts: { addonsSince?: string;
  /** For one player: only their groups, programs, plan, days, weeks, moves
   *  and add-ons are read. Their week needs nothing of anyone else's, and
   *  the database doesn't comb the whole academy for it (or crowd their rows
   *  out past the row limit). The content itself is read whole. */
  player?: string } = {}): Promise<AcademyContent> {
  const academyId = academy.id;
  const only = <Q extends { eq: (c: string, v: string) => Q }>(q: Q): Q => (opts.player ? q.eq('user_id', opts.player) : q);
  const since = opts.addonsSince ?? new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const [programs, sessions, drills, groups, memberships, playerPrograms, addons, schedules, moves, custom, plans, defaults, library] = await Promise.all([
    db.from('academy_programs').select('id, name, description, weeks').eq('academy_id', academyId).order('created_at'),
    withFallback((c) => db.from('academy_sessions').select(c).eq('academy_id', academyId), 'id, program_id, week, position, name, drill_ids', ', library_id'),
    drillsQuery(db, academyId),
    withFallback((c) => db.from('groups').select(c).eq('academy_id', academyId).order('name'), GROUP_COLS, NEXT_COLS),
    only(db.from('group_members').select('group_id, user_id, added_at').eq('academy_id', academyId)),
    only(db.from('player_programs').select('user_id, program_id, starts_on').eq('academy_id', academyId)),
    only(db.from('addons').select('id, user_id, drill_id, note, week_of, created_at').eq('academy_id', academyId).gte('week_of', since)),
    // RLS: a player gets their own row; a trainer gets their players'.
    withFallback((c) => only(db.from('player_schedules').select(c)), 'user_id, club_days, game_day', ', game_days, trainer_days'),
    only(db.from('session_moves').select('user_id, week_of, item_key, weekday').eq('academy_id', academyId).gte('week_of', since)),
    customQuery(db, academyId, since, opts.player),
    withFallback((c) => only(db.from('player_plans').select(c).eq('academy_id', academyId)), 'user_id, sessions, minutes, focus, autopilot', ', progress, mode, program_from', ', progress, mode', ', progress'),
    loadDefaultsOnce(db, academyId),
    db.from('library_sessions').select('id, name, drill_ids').eq('academy_id', academyId).order('name'),
  ]);
  const today = localDate(new Date(), academy.timeZone);
  const rows = (groups.data ?? []) as GroupRow[];
  return {
    programs: programs.data ?? [], sessions: sessions.data ?? [], drills: drills.data ?? [],
    groups: rows.map((g) => groupNow(g, today)), canLineUp: !rows.length || 'next_program_id' in rows[0], memberships: memberships.data ?? [],
    playerPrograms: playerPrograms.data ?? [], addons: addons.data ?? [],
    schedules: schedules.data ?? [], moves: moves.data ?? [],
    custom: custom.data ?? [], plans: plans.data ?? [],
    defaults,
    library: library.data ?? [], libraryReady: !library.error,
    ready: !programs.error,
  };
}

/**
 * One member's view of the academy, once per request: their week, Train's
 * gates and the Library tab all read it, and used to read the whole academy
 * each time. Keyed by the request's client, so a different viewer never
 * shares it.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const loadMyContent = cache((db: any, academy: { id: string; timeZone: string }, userId: string) => loadContent(db, academy, { player: userId }));

const GROUP_COLS = 'id, name, meets_weekday, meets_time, program_id, starts_on, archived';
/** What a group does after its program (0049). */
const NEXT_COLS = ', next_program_id, next_starts_on';

/** The academy's groups as they stand today, for an action. Before 0049, without a next program. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadGroups(db: any, academy: { id: string; timeZone: string }) {
  const { data, error } = await withFallback((c) => db.from('groups').select(c).eq('academy_id', academy.id), GROUP_COLS, NEXT_COLS);
  const today = localDate(new Date(), academy.timeZone);
  return { groups: ((data ?? []) as GroupRow[]).map((g) => groupNow(g, today)), error };
}

/** Tries the newest columns, then without them (before their migration). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function withFallback(q: (cols: string) => any, cols: string, ...extras: string[]) {
  for (const extra of extras) {
    const r = await q(cols + extra);
    // Only a column that isn't there yet sends it down a tier. Any other
    // failure (a hiccup) is handed back as it is: read again without the
    // newer columns, a built week came back with no levels on it.
    if (!r.error || !noColumn(r.error)) return r;
  }
  return q(cols);
}

/** The database saying a column (or the table) isn't there: a migration not run yet. */
export const noColumn = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (e.code === '42703' || e.code === '42P01' || e.code === 'PGRST204' || e.code === 'PGRST205'
    || /column .* does not exist|could not find the .* column/i.test(e.message ?? ''));

/** The academy's default target and step-up setting; the built-in ones when unset. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadDefaults(db: any, academyId: string): Promise<Defaults> {
  const { data } = await withFallback((c) => db.from('academy_plan_defaults').select(c).eq('academy_id', academyId).maybeSingle(), 'sessions, minutes', ', progress, player_library, player_extras, player_speed', ', progress, player_library, player_extras', ', progress');
  return data
    ? { sessions: data.sessions, minutes: sessionMinutes(data.minutes), progress: data.progress ?? true,
        playerLibrary: data.player_library ?? false, playerExtras: data.player_extras ?? 0, playerSpeed: data.player_speed ?? false }
    : { ...DEFAULT_TARGET, progress: true, playerLibrary: false, playerExtras: 0, playerSpeed: false };
}

/**
 * loadDefaults, once per request: the layout's library and Speed gates and
 * loadContent all read the same row. Keyed by the client too, which is the
 * one getViewer made for this request. Outside a render (actions, the cron)
 * React's cache calls straight through, so a save is never read stale.
 */
export const loadDefaultsOnce = cache(loadDefaults);

/** Built-week sessions with their notes; without them before migration 0011 adds the column. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function customQuery(db: any, academyId: string, since: string, player?: string) {
  const cols = 'id, user_id, week_of, position, name, drill_ids, weekday, made_by';
  const q = (c: string) => {
    const all = db.from('player_week_sessions').select(c).eq('academy_id', academyId).gte('week_of', since);
    return player ? all.eq('user_id', player) : all;
  };
  // Newest first: the group a session was added for (0045), levels (0012), notes (0011).
  for (const extra of [', note, steps, light, changes, group_id', ', note, steps, light, changes', ', note']) {
    const r = await q(cols + extra);
    if (!r.error || !noColumn(r.error)) return r;
  }
  return q(cols);
}

/** Drills with their tags; without them before migration 0008 adds the column. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function drillsQuery(db: any, academyId: string) {
  const cols = 'id, name, amount, minutes, focus, video_url, how';
  // Newest columns first: harder versions (0012), tags (0008).
  for (const extra of [', focus_areas, harder_id', ', focus_areas']) {
    const r = await db.from('drills').select(cols + extra).eq('academy_id', academyId).order('name');
    if (!r.error || !noColumn(r.error)) return r;
  }
  return db.from('drills').select(cols).eq('academy_id', academyId).order('name');
}
/** A player's target: their own numbers where set, the academy's where not. */
export function targetFor(c: Pick<AcademyContent, 'plans' | 'defaults'>, userId: string): Target & {
  focus: string[]; autopilot: boolean; own: boolean;
  /** Which of the two numbers are their own, each by itself. */
  ownSessions: boolean; ownMinutes: boolean;
  /** Whether their weeks step up: the academy's setting, for everyone. A
   *  player's own setting, saved before, is no longer read. */
  progress: boolean;
  /** As chosen; null when never chosen (see modeOf). */
  mode: PlanMode | null;
} {
  const p = c.plans.find((x) => x.user_id === userId);
  return {
    sessions: p?.sessions ?? c.defaults.sessions, minutes: sessionMinutes(p?.minutes ?? c.defaults.minutes),
    focus: p?.focus ?? [], autopilot: p?.autopilot ?? false, own: !!(p && (p.sessions || p.minutes)),
    ownSessions: p?.sessions != null, ownMinutes: p?.minutes != null,
    progress: c.defaults.progress, mode: p?.mode ?? null,
  };
}

export type CompletionRun = { user_id: string; source: string; source_ref: string | null; completed_at: string | null; feel?: 'easy' | 'right' | 'hard' | null; done_ids?: string[] | null };

/**
 * Finished trainer sessions since `since`: the academy's, or one player's.
 * For one player the database is asked for just theirs (0035), so the rest
 * of the academy's can't push the newest of theirs past the row limit;
 * before that migration, everyone's, narrowed here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadCompletions(db: any, academyId: string, since: string, player?: string): Promise<{ data: CompletionRun[]; error: { message: string } | null }> {
  let r = await db.rpc('academy_completions', { p_academy: academyId, p_since: since, ...(player ? { p_player: player } : {}) });
  if (r.error?.code === 'PGRST202' && player) r = await db.rpc('academy_completions', { p_academy: academyId, p_since: since });
  const rows = (r.data ?? []) as CompletionRun[];
  return { data: player ? rows.filter((x) => x.user_id === player) : rows, error: r.error ?? null };
}
