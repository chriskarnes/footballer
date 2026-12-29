/**
 * A player's week from their trainer: the groups they're in, any program set
 * for them alone, sessions added on top of it, and the drills added "just
 * for you" — merged into one list, each item saying where it came from.
 *
 * Pure, so the trainer's dashboard and the player's own screen work it out
 * the same way. Weeks are Monday to Sunday in the academy's zone; week 1 of a
 * program is the week its start date falls in. A program week with no
 * sessions repeats the last week before it that has some.
 */
import { addDays, localDate, mondayOf, weekdayOf } from './progress';
import { runIn } from './group-program';

export type ProgramRow = { id: string; name: string; weeks: number };
export type SessionRow = { id: string; program_id: string; week: number; position: number; name: string; drill_ids: string[];
  /** The library session this is a use of (0017); null for one that stands alone. */
  library_id?: string | null };
/** A session in the trainer's library: built once, placed in any program week. */
export type LibrarySession = { id: string; name: string; drill_ids: string[] };
export type DrillRow = { id: string; name: string; amount: string | null; minutes: number; focus: string | null; focus_areas?: string[]; video_url: string | null; how: string | null;
  /** The next drill, which takes over once this one is leveled all the way up (0012). */
  harder_id?: string | null };

/** Everything a drill works on: its tags, or its one focus from before tags. */
export const drillTags = (d: Pick<DrillRow, 'focus' | 'focus_areas'>): string[] =>
  d.focus_areas?.length ? d.focus_areas : d.focus ? [d.focus] : [];
export type GroupRow = { id: string; name: string; meets_weekday: number | null; meets_time: string | null; program_id: string | null; starts_on: string | null; archived?: boolean;
  /** What it does after its program, and the Monday that starts (0049): still to come. */
  next_program_id?: string | null; next_starts_on?: string | null;
  /** What it was on before, when the next one took over (groupNow). Not a column. */
  was?: { program_id: string | null; starts_on: string | null } };
export type PlayerProgramRow = { user_id: string; program_id: string; starts_on: string };
export type AddonRow = { id: string; user_id: string; drill_id: string; note: string | null; week_of: string; created_at?: string };
export type CompletionRow = { source: string; source_ref: string | null; completed_at: string | null };
/**
 * The days a player already has soccer, as stored. 0 = Monday. game_days and
 * trainer_days arrive with 0021; before it there's one game_day at most.
 */
export type ScheduleRow = { user_id: string; club_days: number[]; game_day: number | null; game_days?: number[]; trainer_days?: number[] };

/** A player's soccer besides their sessions: days with their trainer, team practice, games. Each day is one of them, or off. */
export type TeamDays = { trainer: number[]; practice: number[]; games: number[] };

/** What placeDays keeps sessions off: their soccer, and their groups' meeting days. */
export type Busy = Partial<TeamDays> & { meets?: number[];
  /** First day that can be used: today, for a week built mid-week. */
  from?: number;
  /** Days that already have a session done, rebuilding mid-week: never used,
   *  not even as a last resort, or the new one would sit beside the done one. */
  done?: number[] };

/** A schedule row as its days; none set, without one. A day marked twice counts as the game, then the trainer. */
export function teamDays(s?: Pick<ScheduleRow, 'club_days' | 'game_day' | 'game_days' | 'trainer_days'> | null): TeamDays {
  if (!s) return { trainer: [], practice: [], games: [] };
  const games = s.game_days?.length ? s.game_days : s.game_day === null || s.game_day === undefined ? [] : [s.game_day];
  const trainer = (s.trainer_days ?? []).filter((d) => !games.includes(d));
  return { trainer, games, practice: s.club_days.filter((d) => !games.includes(d) && !trainer.includes(d)) };
}
/** A session of a week built for one player (0010). On Built weeks it replaces their programs that
 *  week; otherwise it's their week only when the programs give nothing. */
export type CustomRow = { id: string; user_id: string; week_of: string; position: number; name: string; drill_ids: string[]; weekday: number;
  made_by?: MadeBy; note?: string | null;
  /** Per drill, how far it has stepped up (0012); and whether it's a lighter week. */
  steps?: number[]; light?: boolean; changes?: string[];
  /** Added for a whole group at once (0045): which group. */
  group_id?: string | null };

/**
 * Who put a session in a player's week: built by the rules or the AI, or
 * changed by hand (0010); the player's own extra (0015); or added by the
 * trainer on top of the week, in any mode (0045).
 */
export type MadeBy = 'rules' | 'ai' | 'trainer' | 'player' | 'added';

/**
 * Part of a built week: what a rebuild replaces, "back on program" takes
 * away, and the daily job counts as built. Not the player's own extras, and
 * not what the trainer added on top: both stay whatever the week does.
 */
export const isBuilt = (r: { made_by?: string | null }) => r.made_by !== 'player' && r.made_by !== 'added';
/** The same as a database filter: `.not('made_by', 'in', NOT_BUILT)`. */
export const NOT_BUILT = '(player,added)';

/**
 * A week being rebuilt, split three ways: built sessions already done
 * (kept, and counted toward the target), built sessions not done (replaced),
 * and the trainer's added ones, which stay as they are and aren't counted.
 * The player's own extras are left out altogether.
 */
export function splitForRebuild<T extends { id: string; made_by?: string | null }>(rows: T[], done: Set<string>) {
  const built = rows.filter(isBuilt);
  return {
    kept: built.filter((r) => done.has(r.id)),
    old: built.filter((r) => !done.has(r.id)),
    added: rows.filter((r) => r.made_by === 'added'),
  };
}
/** One item moved to another day, for one week. */
export type MoveRow = { user_id: string; week_of: string; item_key: string; weekday: number };

export type WeekItem = {
  /** Stable within the week: what completion and keys use. */
  key: string;
  /** custom: a session from a week built for this player. */
  kind: 'session' | 'addon' | 'custom';
  /** academy_sessions.id, player_week_sessions.id or addons.id — the runner's source_ref. */
  ref: string;
  title: string;
  /** "U12 Tuesday · Week 3 of 8", or "Just for you". */
  from: string;
  /** Labels to show as the source: group names, or null for personal. */
  groups: string[];
  weekday: number;
  /** The player moved it here this week. */
  moved?: boolean;
  /** Where the app put it, before any move. */
  placed?: number;
  minutes: number;
  drills: number;
  note?: string | null;
  done: boolean;
  /** The weekday it was actually finished on, which needn't be the day it was set for. */
  doneOn?: number;
  /** On a club or group training day: a second session that day. */
  practice?: boolean;
  /** From a built week: a lighter one, and how many drills stepped up or got harder. */
  light?: boolean;
  ups?: number;
  /** One the player added themselves (0015): on top of the week, never counted as set. */
  extra?: boolean;
  /** One the trainer added on top of the week (0045): set, and counted, however the week is set. */
  added?: boolean;
};

/** Which week of a program a date is in, 1-based; null before it starts or after it ends. */
export function programWeek(startsOn: string, weeks: number, today: string): number | null {
  const n = Math.floor((Date.parse(mondayOf(today)) - Date.parse(mondayOf(startsOn))) / (7 * 86400000)) + 1;
  return n >= 1 && n <= weeks ? n : null;
}

/** The sessions for week n, or the last earlier week that has any. */
export function sessionsForWeek(all: SessionRow[], programId: string, n: number): SessionRow[] {
  const mine = all.filter((s) => s.program_id === programId && s.week <= n);
  if (!mine.length) return [];
  const week = Math.max(...mine.map((s) => s.week));
  // By id after position: two at the same position keep one order, whatever
  // order the database hands them back in.
  return mine.filter((s) => s.week === week).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/**
 * Days to do `count` sessions on, around the soccer a player already has.
 *
 * Never on a game day. Not on practice, trainer or group days while there
 * are off days enough; not the day after a game either, if that can be
 * helped. Then spread out across what's left, so two sessions aren't back to
 * back when they needn't be. With no soccer days known, it's just spread
 * through the week.
 */
export function placeDays(count: number, busy: Busy = {}): number[] {
  if (count <= 0) return [];
  const games = busy.games ?? [];
  const taken = new Set([...(busy.practice ?? []), ...(busy.trainer ?? []), ...(busy.meets ?? []), ...games]);
  const afterGame = new Set(games.map((g) => (g + 1) % 7));
  // The days still open. Never none: with every day left already holding a
  // done session, they double up there rather than land on nothing.
  const open = WEEK.filter((d) => d >= (busy.from ?? 0));
  const free = open.filter((d) => !busy.done?.includes(d));
  const left = free.length ? free : open.length ? open : WEEK;
  const tiers = [
    left.filter((d) => !taken.has(d) && !afterGame.has(d)),
    left.filter((d) => !taken.has(d)),
    left.filter((d) => !games.includes(d)),
    left,
  ];
  // Fill from the best days down: every day of a tier before any of the next.
  const picked: number[] = [];
  for (const tier of tiers) {
    const open = tier.filter((d) => !picked.includes(d));
    const need = count - picked.length;
    picked.push(...(open.length <= need ? open : spread(open, need)));
    if (picked.length >= count) break;
  }
  // More sessions than days: doubles, from the start of the list.
  for (let i = 0; picked.length < count; i++) picked.push(picked[i]);
  return picked.sort((a, b) => a - b);
}

/** n of `days`, evenly through them and centred: 2 of 7 lands Tue and Fri, not Mon and Thu. */
function spread(days: number[], n: number) {
  return Array.from({ length: n }, (_, i) => days[Math.floor(((i + 0.5) * days.length) / n)]);
}

export function buildWeek(input: {
  userId: string;
  today: string;
  groups: GroupRow[];
  /** `added_at`: when the player was put in the group. Their first week
   *  there starts that day, not on the Monday before it. */
  memberships: { group_id: string; user_id: string; added_at?: string | null }[];
  playerPrograms: PlayerProgramRow[];
  programs: ProgramRow[];
  sessions: SessionRow[];
  drills: DrillRow[];
  addons: AddonRow[];
  completions: CompletionRow[];
  schedules?: ScheduleRow[];
  moves?: MoveRow[];
  custom?: CustomRow[];
  /** How each player's week is set, and when it last went back to their
   *  program: sessions built before then and already done stay in the week. */
  plans?: { user_id: string; mode?: string | null; program_from?: string | null }[];
  tz?: string;
}): WeekItem[] {
  const { userId, today } = input;
  const monday = mondayOf(today);
  const programs = new Map(input.programs.map((p) => [p.id, p]));
  const drills = new Map(input.drills.map((d) => [d.id, d]));
  const minutesOf = (ids: string[]) => ids.reduce((a, id) => a + (drills.get(id)?.minutes ?? 0), 0);
  // Drills that still exist: a deleted one shouldn't count toward "4 drills".
  const countOf = (ids: string[]) => (drills.size ? ids.filter((id) => drills.has(id)).length : ids.length);
  const items: WeekItem[] = [];
  // What was finished this week, by item key, and on which days.
  const finished = new Map<string, number[]>();
  for (const c of input.completions) {
    if (!c.source_ref || !c.completed_at) continue;
    if (c.source !== 'academy' && c.source !== 'addon') continue;
    const day = localDate(c.completed_at, input.tz ?? 'UTC');
    if (day < monday || day > addDays(monday, 6)) continue;
    // A built-week session runs as 'academy' too; its id says which it is.
    const keys = c.source === 'addon' ? [`a:${c.source_ref}`] : [`s:${c.source_ref}`, `c:${c.source_ref}`];
    for (const k of keys) finished.set(k, [...(finished.get(k) ?? []), weekdayOf(day)]);
  }
  // The same sessions reached two ways (two groups, or a group and on their
  // own) appear once, under every group that set them.
  const seen = new Map<string, WeekItem[]>();

  const myGroups = input.groups.filter((g) => !g.archived
    && input.memberships.some((m) => m.group_id === g.id && m.user_id === userId));

  // Each program's sessions, kept apart until every program is in, so the
  // days are chosen for the whole week at once rather than program by program.
  const runs: WeekItem[][] = [];
  // The first weekday each run's sessions may land on. A program started, or
  // a player put in its group, part-way through this week has its sessions
  // on the days from then: on days already gone they'd read as missed, and
  // the player as behind, the moment they were added. The day is fixed (the
  // start date, not today), so the week doesn't shift as it goes on.
  const startDay = new Map<WeekItem[], number>();
  const addProgram = (programId: string, startsOn: string, label: string | null, since: string = startsOn) => {
    const p = programs.get(programId);
    if (!p) return;
    const n = programWeek(startsOn, p.weeks, today);
    if (n === null) return;
    // Two groups on one program can be at different weeks: merge only when
    // they land on the same sessions.
    // Put in its group after this week (last week, read for what was
    // missed): none of it was theirs to do.
    if (since > addDays(monday, 6)) return;
    const list = sessionsForWeek(input.sessions, programId, n);
    const sig = list.map((s) => s.id).join(',');
    if (!sig) return;
    const from = since > monday ? weekdayOf(since) : 0;
    if (seen.has(sig)) {
      const had = seen.get(sig)!;
      if (label) for (const it of had) if (!it.groups.includes(label)) it.groups.push(label);
      // Reached two ways: whichever had them first decides the days.
      startDay.set(had, Math.min(startDay.get(had) ?? 0, from));
      return;
    }
    const made = list.map((s) => ({
      key: `s:${s.id}`, kind: 'session' as const, ref: s.id, title: s.name,
      from: `${p.name} · Week ${n} of ${p.weeks}`, groups: label ? [label] : [],
      weekday: 0, minutes: minutesOf(s.drill_ids), drills: countOf(s.drill_ids), done: false,
    }));
    seen.set(sig, made);
    runs.push(made);
    startDay.set(made, from);
  };
  /** A group's program for this player: from the later of its start and the day they were added. */
  const addGroups = () => {
    for (const g of myGroups) {
      // The one it's on this week: the next, once that has started (0049).
      const { program_id: program, starts_on: starts } = runIn(g, today);
      if (!program || !starts) continue;
      const at = input.memberships.find((m) => m.group_id === g.id && m.user_id === userId)?.added_at;
      const added = at ? localDate(at, input.tz ?? 'UTC') : starts;
      addProgram(program, starts, g.name, added > starts ? added : starts);
    }
  };

  const mine = teamDays(input.schedules?.find((x) => x.user_id === userId));
  const meets = myGroups.map((g) => g.meets_weekday).filter((d): d is number => d !== null);

  const mineCustom = (input.custom ?? []).filter((c) => c.user_id === userId && c.week_of === monday)
    .sort((a, b) => a.position - b.position);
  // The player's own extra sessions sit on top of whatever the week is, and
  // so do the ones their trainer added (0045).
  const built = mineCustom.filter(isBuilt);
  const own = mineCustom.filter((c) => c.made_by === 'player');
  const added = mineCustom.filter((c) => c.made_by === 'added');
  const plan = input.plans?.find((p) => p.user_id === userId);
  const mode = plan?.mode ?? null;
  // On Built weeks (custom, auto): a week built for them is their week, in
  // place of their programs.
  const onBuilt = mode === 'custom' || mode === 'auto';
  // Back on their program (the trainer's choice): the program is the week
  // again, even with built sessions left in it.
  const backOnProgram = mode === 'program';
  // The day it went back, when that was this week: the program's sessions
  // go on the days from then, not on days already gone.
  const backDay = backOnProgram && plan?.program_from && plan.program_from > monday && plan.program_from <= addDays(monday, 6)
    ? weekdayOf(plan.program_from) : 0;

  addGroups();
  for (const pp of input.playerPrograms.filter((x) => x.user_id === userId)) addProgram(pp.program_id, pp.starts_on, null);

  // On a program, or never chosen: the programs first. Only when they give
  // nothing this week (ended, not started, none) do built sessions make the
  // week: the daily job builds one then, so there's always something to do.
  if (built.length && (onBuilt || !runs.length)) {
    // Program sessions already done this week stay, on the day they were
    // done: a week built mid-week fills what's left, and "2 of 3" mustn't
    // drop back to "0 of 3" when it comes in.
    for (const it of runs.flat()) {
      const on = finished.get(it.key)?.[0];
      if (on !== undefined) items.push({ ...it, weekday: on });
    }
    for (const c of built) items.push({
      key: `c:${c.id}`, kind: 'custom', ref: c.id, title: c.name, from: 'Built for you', groups: [],
      weekday: c.weekday, minutes: minutesOf(c.drill_ids), drills: countOf(c.drill_ids), note: c.note ?? null, done: false,
      light: !!c.light, ups: (c.changes ?? []).filter((x) => x === 'up' || x === 'harder').length,
    });
  } else {
    // Built sessions already done stay, so "2 of 3" doesn't drop to "0 of 3":
    // the ones done before going back to the program, or before a program
    // came in over a week built while there was none.
    const keptBuilt = built.filter((c) => finished.has(`c:${c.id}`));

    // Programs take turns, so two programs share the week instead of one
    // taking the early days; then the turns go on the days that fit.
    const order: WeekItem[] = [];
    const fromOf = new Map<WeekItem, number>();
    for (const r of runs) for (const it of r) fromOf.set(it, Math.max(startDay.get(r) ?? 0, backDay));
    for (let i = 0; runs.some((r) => i < r.length); i++) for (const r of runs) if (i < r.length) order.push(r[i]);
    // What was done before going back counts toward the week: the program
    // gives the rest, as a week built mid-week gives only what's owed.
    if (keptBuilt.length) order.length = Math.max(0, order.length - keptBuilt.length);
    // Whole-week runs first, across the week; then each run that starts
    // part-way through, on the days from its start, beside what's placed.
    const taken: number[] = [];
    const keptDays = keptBuilt.map((c) => finished.get(`c:${c.id}`)![0]);
    for (const from of [...new Set(order.map((it) => fromOf.get(it) ?? 0))].sort((a, b) => a - b)) {
      const part = order.filter((it) => (fromOf.get(it) ?? 0) === from);
      const days = placeDays(part.length, from ? { ...mine, meets, from, done: [...taken, ...keptDays] } : { ...mine, meets });
      part.forEach((it, i) => { it.weekday = days[i]; });
      taken.push(...days);
    }
    items.push(...order);
    for (const c of keptBuilt) items.push({
      key: `c:${c.id}`, kind: 'custom', ref: c.id, title: c.name, from: 'Built for you', groups: [],
      weekday: finished.get(`c:${c.id}`)![0], minutes: minutesOf(c.drill_ids), drills: countOf(c.drill_ids), note: c.note ?? null, done: false,
      light: !!c.light, ups: (c.changes ?? []).filter((x) => x === 'up' || x === 'harder').length,
    });
  }

  for (const c of own) items.push({
    key: `c:${c.id}`, kind: 'custom', ref: c.id, title: c.name, from: 'Added by you', groups: [],
    weekday: c.weekday, minutes: minutesOf(c.drill_ids), drills: countOf(c.drill_ids), note: null, done: false, extra: true,
  });

  // Added by the trainer on top of the week. Set, like the rest of what they
  // gave (it counts in "x of y" and can be missed), but never part of the
  // programs or the built week, so neither takes it away. On its own day:
  // the program's days aren't moved round it, or one could land on a day
  // already gone. Said with its group, when it went to a whole group.
  const groupName = new Map(input.groups.map((g) => [g.id, g.name]));
  for (const c of added) items.push({
    key: `c:${c.id}`, kind: 'custom', ref: c.id, title: c.name, from: 'From your trainer',
    groups: c.group_id && groupName.has(c.group_id) ? [groupName.get(c.group_id)!] : [],
    weekday: c.weekday, minutes: minutesOf(c.drill_ids), drills: countOf(c.drill_ids), note: c.note ?? null, done: false, added: true,
  });

  for (const a of input.addons.filter((x) => x.user_id === userId && x.week_of === monday)) {
    const d = drills.get(a.drill_id);
    if (!d) continue;
    items.push({
      key: `a:${a.id}`, kind: 'addon', ref: a.id, title: d.name, from: 'Just for you', groups: [],
      // The day it was given (Monday, for one given ahead for next week), so it
      // has a day of its own that can pass, rather than following today
      // around. Without created_at (older reads), today, as before.
      weekday: !a.created_at ? weekdayOf(today)
        : (() => { const on = localDate(a.created_at, input.tz ?? 'UTC'); return on < monday ? 0 : weekdayOf(on); })(),
      minutes: d.minutes, drills: 1, note: a.note, done: false,
    });
  }

  // The player's own moves for this week win.
  for (const m of input.moves ?? []) {
    if (m.user_id !== userId || m.week_of !== monday) continue;
    const it = items.find((x) => x.key === m.item_key);
    if (it && it.weekday !== m.weekday) { it.placed = it.weekday; it.weekday = m.weekday; it.moved = true; }
  }

  // Ticks: each finished run this week ticks one matching item.
  for (const it of items) {
    const on = finished.get(it.key)?.shift();
    if (on !== undefined) { it.done = true; it.doneOn = on; }
  }

  // A session on a practice, trainer or group day is a second one that day: say so.
  const practice = new Set([...mine.practice, ...mine.trainer, ...meets]);
  for (const it of items) if (practice.has(it.weekday)) it.practice = true;

  return items.sort((a, b) => a.weekday - b.weekday || (a.kind === 'addon' ? 1 : 0) - (b.kind === 'addon' ? 1 : 0));
}

/**
 * Whether a player's programs (their groups', their own) give them any
 * sessions this week. When they don't, and nothing is built for them, the
 * daily job builds a week from the trainer's drills.
 */
export function programsGive(input: Omit<Parameters<typeof buildWeek>[0], 'custom' | 'addons' | 'moves' | 'plans' | 'completions'>): boolean {
  return buildWeek({ ...input, custom: [], addons: [], moves: [], plans: [], completions: [] }).length > 0;
}

/** The week as progress() wants it: one planned slot per item, on its day. */
/** The week's set sessions: not extras, the player's or the trainer's ("Just
 *  for you"), which are on top of the week. What "x of y done" counts,
 *  everywhere, so giving an extra never makes an on-track player "behind". */
export const setItems = (items: WeekItem[]) => items.filter((it) => !it.extra && it.kind !== 'addon');

/** Nothing from their trainer this week: no set session, no "just for you"
 *  drill, nothing added on top. What they add themselves doesn't count. */
export const nothingSetIn = (items: WeekItem[]) => !items.some((it) => !it.extra);

/**
 * The day something added to a player's week starts on: the first from
 * `from` (today) with no session and no game; else the first that isn't a
 * game; else `from`.
 */
export function firstFreeDay(from: number, taken: number[], games: number[] = []): number {
  return WEEK.find((d) => d >= from && !taken.includes(d) && !games.includes(d))
    ?? WEEK.find((d) => d >= from && !games.includes(d)) ?? from;
}

/**
 * The one day something added for a whole group starts on: the day after
 * they meet, while that's still to come this week (homework from the session
 * they just had); else the first day left that's free for the most of them
 * (no session, no game).
 */
export function groupAddDay(today: number, meets: number | null, members: { taken: number[]; games: number[] }[]): number {
  if (meets !== null && meets < 6 && meets + 1 >= today) return meets + 1;
  let best = today, fewest = Infinity;
  for (const d of WEEK.filter((x) => x >= today)) {
    const busy = members.filter((m) => m.taken.includes(d) || m.games.includes(d)).length;
    if (busy < fewest) { best = d; fewest = busy; }
  }
  return best;
}

export const asPlanDays = (items: WeekItem[]) =>
  setItems(items).map((it, i) => ({ weekday: it.weekday, slot: 10 + i, kind: 'technical' }));

/** "Tue 5:00 pm" */
export function meetingLabel(g: Pick<GroupRow, 'meets_weekday' | 'meets_time'>): string | null {
  if (g.meets_weekday === null) return null;
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][g.meets_weekday];
  if (!g.meets_time) return day;
  const [h, m] = g.meets_time.split(':').map(Number);
  return `${day} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
