'use client';
import { offline } from '@/lib/plain-error';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { buildWeekFor, saveBuiltSession, savePlan, setMode } from '@/app/coach/plan-actions';
import { removeAddon } from '@/app/coach/content-actions';
import { Chip } from '@/components/Chip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { useToast } from './Toast';
import { StatusTag } from './StatusTag';
import { drillTags, setItems, type CustomRow, type DrillRow, type TeamDays, type WeekItem } from '@/lib/academy-week';
import { MAX_STEP, MINUTE_CHOICES, progressAmount, swapFor, type Target } from '@/lib/week-builder';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const label = (t: string) => FOCUS_LABELS[t as FocusArea] ?? t;
const FEEL = { easy: 'felt too easy', right: 'felt about right', hard: 'felt too hard' } as const;
/** What happened to a drill against last week. */
const CHANGE: Record<string, string> = { up: 'Level up', harder: 'Next drill', hold: 'Same level' };
/** Levels past the first a trainer can set by hand. */
const TOP_STEP = MAX_STEP + 3;

type Mode = 'program' | 'custom' | 'auto';
type Result = { ok: boolean; error?: string; why?: string };

/**
 * One player's week, for their trainer, around what a trainer comes to do:
 *
 *   - This week, day by day: every session on its day, done, missed or to
 *     do, with their soccer beside it. Extras and what they added themselves
 *     sit on their day too, so nothing is listed twice. A session built for
 *     them opens to move its day or change its drills; an extra can go.
 *   - Their plan, in a line: what their sessions come from, with Change
 *     plan. That opens the two ways a week is set (a program, or weeks built
 *     for them) worded as choices, with each one's controls under it.
 *
 * The engine underneath is unchanged: mode, groups, own programs and built
 * weeks are saved as before. The page just stops leading with them.
 */
export function PlayerPlan({ userId, first, mode, fallback = null, planLine = null, programSetup, addExtra, week, monday, summary,
  target, defaults, own, ownSessions = own, ownMinutes = own, focus: savedFocus, progress: savedProgress, ownProgress,
  drills, thisWeek, nextWeek, busy, runs = {}, todayWeekday = 0 }: {
  userId: string; first: string;
  mode: Mode;
  /** What they get in a week not built: their group's or own program, by name. Null: nothing. */
  fallback?: string | null;
  /** On a program: which, and where they are in it ("Foundations · Week 3 of 8"). */
  planLine?: { title: string; sub: string | null } | null;
  /** Groups and their own programs: the controls under "Follow a program". */
  programSetup: React.ReactNode;
  /** The foot of the week: add a drill on top of it. */
  addExtra: React.ReactNode;
  /** This week as the player sees it, extras included. */
  week: WeekItem[];
  /** This week's Monday, YYYY-MM-DD. */
  monday: string;
  /** "0 of 2 done". */
  summary: string;
  target: Target; defaults: Target & { progress: boolean }; own: boolean; focus: string[];
  /** Which number is their own. One set by hand doesn't pin the other to
   *  today's default: it keeps following the academy's. */
  ownSessions?: boolean; ownMinutes?: boolean;
  /** Whether their custom weeks level up, and their own setting (null: the academy's). */
  progress: boolean; ownProgress: boolean | null;
  drills: DrillRow[];
  thisWeek: CustomRow[]; nextWeek: CustomRow[];
  /** Today, 0 = Monday: this week's days before it can't take a session. */
  todayWeekday?: number;
  busy: TeamDays & { meets: number[] };
  /** Sessions they've done, by the session's id, with how it felt. */
  runs?: Record<string, { feel: 'easy' | 'right' | 'hard' | null }>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  // Where the error belongs: a session's id, `week:this|next`, `settings`, or
  // null (the plan as a whole). Drawn there, not at the foot of the page.
  const [errAt, setErrAt] = useState<string | null>(null);
  const fault = (text: string, at: string | null = null) => { setErr(text); setErrAt(at); };
  // Why the last build skipped the AI, when it did.
  const [why, setWhy] = useState('');
  const [sessions, setSessions] = useState(target.sessions);
  const [minutes, setMinutes] = useState(target.minutes);
  const [focus, setFocus] = useState(savedFocus);
  const [progress, setProgress] = useState(savedProgress);
  const [confirm, setConfirm] = useState(false);
  // Rebuilding replaces the week, including anything changed by hand: asked first.
  const [rebuild, setRebuild] = useState<'this' | 'next' | null>(null);
  // The built session open for editing, by id.
  const [editing, setEditing] = useState<string | null>(null);
  // The plan's choices, open under Change plan; and which one is being looked at.
  const custom = mode !== 'program';
  const [changing, setChanging] = useState(false);
  const [pick, setPick] = useState<'program' | 'custom'>(custom ? 'custom' : 'program');
  const [showNext, setShowNext] = useState(false);
  const toast = useToast();
  // Drills swapped out, per session, so tapping Swap again moves on.
  const [tried, setTried] = useState<Record<string, string[]>>({});
  const dirty = sessions !== target.sessions || minutes !== target.minutes || focus.join() !== savedFocus.join() || progress !== savedProgress;
  const ownSettings = own || ownProgress !== null;
  const byId = useMemo(() => new Map(drills.map((d) => [d.id, d])), [drills]);
  const built = useMemo(() => new Map([...thisWeek, ...nextWeek].map((r) => [r.id, r])), [thisWeek, nextWeek]);

  // Only tags some drill works on: a focus with nothing behind it builds nothing.
  const tags = useMemo(() => {
    const have = new Set(drills.flatMap(drillTags));
    return (Object.keys(FOCUS_LABELS) as FocusArea[]).filter((t) => have.has(t) || focus.includes(t));
  }, [drills, focus]);

  // `close` runs either way: a confirm sheet left open on failure would hide
  // the error, which is drawn on the page behind it.
  const run = (f: () => Promise<Result>, after?: () => void, said = 'Saved.', close?: () => void, at: string | null = null) => start(async () => {
    setErr('');
    const r = await f().catch(offline);
    close?.();
    if (!r.ok) fault(r.error ?? 'That didn’t work.', at);
    else { if ('why' in r) setWhy(r.why ?? ''); after?.(); toast(said); router.refresh(); }
  });

  const planned = () => savePlan(userId, {
    // Same as the academy default and never set: keep following the default.
    sessions: !ownSessions && sessions === defaults.sessions ? null : sessions,
    minutes: !ownMinutes && minutes === defaults.minutes ? null : minutes,
    focus,
    // Sent only when changed; back to the academy's setting when it matches it.
    ...(progress !== savedProgress ? { progress: progress === defaults.progress ? null : progress } : {}),
  });
  const save = () => run(planned, undefined, 'Saved.', undefined, 'settings');

  const resetToDefaults = () => run(() => savePlan(userId, { sessions: null, minutes: null, focus: savedFocus, progress: null }), () => {
    setSessions(defaults.sessions); setMinutes(defaults.minutes); setProgress(defaults.progress);
  }, 'Saved.', undefined, 'settings');

  // Closing the choices puts back anything not saved.
  const close = () => {
    setSessions(target.sessions); setMinutes(target.minutes); setFocus(savedFocus); setProgress(savedProgress);
    setPick(custom ? 'custom' : 'program'); setChanging(false);
    if (errAt === 'settings') setErr('');
  };

  const toProgram = () => {
    if (thisWeek.length || nextWeek.length) { setConfirm(true); return; }
    run(() => setMode(userId, 'program'), () => setChanging(false), 'Back on their program.', undefined, 'settings');
  };
  // Built weeks from now on: their settings, then this week built from them,
  // so the switch shows up in the week above straight away.
  const toCustom = () => run(async () => {
    if (dirty) { const r = await planned(); if (!r.ok) return r; }
    const m = await setMode(userId, 'custom');
    if (!m.ok) return m;
    return buildWeekFor(userId, 'this');
  }, () => setChanging(false), `${first}’s weeks are built for them now.`, undefined, 'settings');

  const sunday = new Date(Date.parse(monday) + 6 * 86400000);
  const md = (d: Date, withMonth: boolean) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...(withMonth ? { month: 'short' } : {}), day: 'numeric' }).format(d);
  const mon = new Date(Date.parse(monday));
  const range = `${md(mon, true)} – ${md(sunday, mon.getUTCMonth() !== sunday.getUTCMonth())}`;
  const settingsLine = [`${target.sessions} ${target.sessions === 1 ? 'session' : 'sessions'} a week, ${target.minutes} min each`,
    savedFocus.length ? `working on ${savedFocus.map(label).join(', ')}` : null,
    savedProgress ? 'levels up each week' : null].filter(Boolean).join(' · ');

  return (
    <div>
      {/* ---- This week, day by day ---- */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="h-card text-display-sm">This week</h2>
          <p className="text-body text-on-surface-variant">{range} · {summary}</p>
        </div>
        <div className="card mt-4 overflow-hidden">
          <ol className="divide-y divide-outline-variant">
            {DAYS.map((name, d) => {
              const items = week.filter((it) => it.weekday === d);
              // A day with their trainer is "With you": it's the trainer reading this.
              const context = busy.games.includes(d) ? 'Game' : busy.trainer.includes(d) || busy.meets.includes(d) ? 'With you' : busy.practice.includes(d) ? 'Practice' : null;
              const today = d === todayWeekday;
              return (
                <li key={d} aria-current={today ? 'date' : undefined}
                    className={`grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3 px-4 py-3 ${today ? 'bg-surface-container-low' : ''}`}>
                  <div className="pt-0.5">
                    <div className="text-body font-bold text-on-surface">{name} {new Date(Date.parse(monday) + d * 86400000).getUTCDate()}</div>
                    {today && <div className="text-caption font-bold text-primary">Today</div>}
                    {context && <div className="text-caption text-on-surface-variant">{context}</div>}
                  </div>
                  <div className="min-w-0 space-y-2.5">
                    {items.length ? items.map((it) => item(it)) : (
                      <p className="pt-0.5 text-body text-on-surface-variant">{context === 'Game' ? 'Game day' : 'No session'}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="border-t border-outline-variant px-4 py-3">{addExtra}</div>
        </div>
      </section>

      {/* ---- Their plan ---- */}
      <section className="card mt-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-body-sm font-semibold text-on-surface-variant">Their plan</h2>
            <p className="mt-0.5 text-title-sm font-bold leading-snug text-on-surface">
              {custom ? `Weeks built for ${first}` : planLine ? planLine.title : 'No plan yet'}
            </p>
            <p className="mt-0.5 text-body-sm leading-snug text-on-surface-variant">
              {custom ? settingsLine
                : planLine ? planLine.sub ?? 'Nothing from it this week.'
                : `Put ${first} in a group with a program, give them one of their own, or build their weeks.`}
            </p>
          </div>
          <button type="button" aria-expanded={changing} onClick={() => (changing ? close() : setChanging(true))}
                  className="btn-ghost btn-sm pressable shrink-0">{changing ? 'Close' : 'Change plan'}</button>
        </div>

        {changing ? choices() : custom && (
          <div className="mt-4 divide-y divide-outline-variant border-t border-outline-variant">
            {weekRow('this')}
            {weekRow('next')}
          </div>
        )}
        {why && <p role="status" className="mt-3 text-body-sm text-on-surface-variant">{why}.</p>}
        {err && !errAt && <p role="alert" className="mt-3 text-body font-semibold text-on-surface">{err}</p>}
      </section>

      <ConfirmSheet open={confirm} title="Back to their program?" confirmLabel="Back to program" busy={pending}
        body={`${first}’s built weeks from this week on are taken away, and their program is their week again. What they’ve done stays in their history.`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => run(() => setMode(userId, 'program'), () => setChanging(false), 'Back on their program.', () => setConfirm(false))} />
      <ConfirmSheet open={!!rebuild} title={`Rebuild ${rebuild === 'next' ? 'next' : 'this'} week?`} confirmLabel="Rebuild" busy={pending}
        body={`${first}’s sessions for that week are built again from their settings. Any drills you changed by hand are replaced; sessions they’ve done stay done.`}
        onCancel={() => setRebuild(null)}
        onConfirm={() => rebuild && run(() => buildWeekFor(userId, rebuild), undefined, 'Week rebuilt.', () => setRebuild(null), `week:${rebuild}`)} />
    </div>
  );

  // One session on its day. A plain function, not a component: redrawn, never remounted.
  function item(it: WeekItem) {
    const late = !it.done && it.weekday < todayWeekday;
    // Only what was set can be missed: an extra or one they added isn't due.
    const missed = late && setItems([it]).length > 0;
    const feel = it.done ? runs[it.ref]?.feel : null;
    const row = it.kind === 'custom' ? built.get(it.ref) : undefined;
    const open = editing === it.ref;
    const meta = [`${it.minutes} min`,
      it.kind === 'addon' ? 'Extra' : it.extra ? `Added by ${first}` : null,
      it.moved ? `moved by ${first}` : null,
      feel ? FEEL[feel] : null].filter(Boolean).join(' · ');
    return (
      <div key={it.key}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 pt-0.5">
            <div className={`text-body-lg font-semibold leading-snug ${it.done ? 'text-on-surface-variant' : 'text-on-surface'}`}>{it.title}</div>
            <div className="text-body-sm text-on-surface-variant">{meta}</div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {it.done ? <StatusTag status="good">{it.doneOn !== undefined && it.doneOn !== it.weekday ? `Done ${DAYS[it.doneOn]}` : 'Done'}</StatusTag>
              : missed ? <StatusTag status="bad">Missed</StatusTag>
              : <span className="text-body-sm text-on-surface-variant">{late ? 'Not done' : 'To do'}</span>}
            {row && !it.done && (
              <button type="button" aria-expanded={open} onClick={() => setEditing(open ? null : it.ref)}
                      className="btn-ghost btn-sm pressable">{open ? 'Done' : 'Edit'}</button>
            )}
            {it.kind === 'addon' && !it.done && (
              <button type="button" disabled={pending} className="icon-btn" aria-label={`Remove ${it.title}`}
                      onClick={() => run(() => removeAddon(it.ref), undefined, 'Removed.')}>×</button>
            )}
          </div>
        </div>
        {/* Under the row, full width: beside the status it wrapped a word a line on a phone. */}
        {it.note && <p className="mt-1 text-body-sm italic leading-snug text-on-surface">“{it.note}”</p>}
        {row && open && editor(row, 'this', it.weekday)}
      </div>
    );
  }

  // A built session, open: its day, and each drill's level, swap and remove.
  function editor(s: CustomRow, which: 'this' | 'next', day = s.weekday) {
    const sorted = (which === 'this' ? thisWeek : nextWeek);
    return (
      <div className="mt-2.5 rounded-large border border-outline-variant p-3.5">
        <label className="flex items-center justify-between gap-3 text-body font-semibold text-on-surface">
          Day
          <select aria-label={`Day for ${s.name}`} value={day} disabled={pending}
                  onChange={(e) => run(() => saveBuiltSession(s.id, { weekday: Number(e.target.value) }), undefined, 'Moved.', undefined, s.id)}
                  className="h-10 rounded-full border border-outline bg-surface pl-3.5 pr-2 text-body font-semibold">
            {DAYS.map((d, i) => (
              <option key={d} value={i} disabled={which === 'this' && i < todayWeekday && i !== day}>
                {d}{busy.games.includes(i) ? ' (game)' : ''}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-body-sm font-semibold text-on-surface-variant">Drills</p>
        <ul className="mt-1 divide-y divide-outline-variant">
          {s.drill_ids.map((id, i) => drillRow(s, sorted, id, i, byId.get(id)))}
        </ul>
        {err && errAt === s.id && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
      </div>
    );
  }

  // One drill in a built session, with its controls in view: the session is
  // already open for editing, so there's no second fold to find them behind.
  function drillRow(s: CustomRow, sorted: CustomRow[], id: string, i: number, d: DrillRow | undefined) {
    const step = s.steps?.[i] ?? 0;
    const change = CHANGE[s.changes?.[i] ?? ''];
    const save = (drill_ids: string[], steps: number[], changes: string[]) => {
      // Done already: what they did stays as it was.
      if (runs?.[s.id]) { fault('They’ve done this session, so its drills stay as they were.', s.id); return; }
      run(() => saveBuiltSession(s.id, { drill_ids, steps, changes }), undefined, 'Saved.', undefined, s.id);
    };
    const steps = s.drill_ids.map((_, k) => s.steps?.[k] ?? 0);
    const changes = s.drill_ids.map((_, k) => s.changes?.[k] ?? 'new');
    // Set by hand: the trainer's level, no label.
    const setLevel = (n: number) => save(s.drill_ids, steps.map((x, k) => k === i ? n : x), changes.map((c, k) => k === i ? 'same' : c));

    return (
      <li key={`${id}-${i}`} className="py-2.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-body font-semibold text-on-surface">{d?.name ?? 'Deleted drill'}</span>
          {change && (
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-label-sm font-bold
              ${s.changes![i] === 'hold' ? 'bg-surface-container-highest text-on-surface-variant' : 'bg-on-surface text-surface'}`}>{change}</span>
          )}
        </div>
        {d && <div className="truncate text-caption text-on-surface-variant">
          {[progressAmount(d.amount, step), `${d.minutes} min`, drillTags(d).map(label).join(', ')].filter(Boolean).join(' · ')}
        </div>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {d?.amount && (
            <span className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
              <button type="button" className="icon-btn" aria-label={`Level down ${d.name}`}
                      disabled={pending || step <= 0} onClick={() => setLevel(step - 1)}>−</button>
              <span className="min-w-[3.5rem] text-center font-semibold text-on-surface">Level {step + 1}</span>
              <button type="button" className="icon-btn" aria-label={`Level up ${d.name}`}
                      disabled={pending || step >= TOP_STEP} onClick={() => setLevel(step + 1)}>+</button>
            </span>
          )}
          <button type="button" disabled={pending} className="text-body-sm font-semibold underline underline-offset-4"
                  onClick={() => {
                    const gone = [...(tried[s.id] ?? []), id];
                    const alt = swapFor(drills, s.drill_ids, id, focus, [...gone, ...sorted.flatMap((x) => x.drill_ids)]);
                    if (!alt) { fault('No other drill to swap in.', s.id); return; }
                    setTried({ ...tried, [s.id]: gone });
                    save(s.drill_ids.map((x, k) => k === i ? alt.id : x), steps.map((x, k) => k === i ? 0 : x), changes.map((c, k) => k === i ? 'new' : c));
                  }}>Swap</button>
          {s.drill_ids.length > 1 && (
            <button type="button" disabled={pending} className="text-body-sm font-semibold text-on-surface-variant underline underline-offset-4"
                    onClick={() => save(s.drill_ids.filter((_, k) => k !== i), steps.filter((_, k) => k !== i), changes.filter((_, k) => k !== i))}>Remove</button>
          )}
        </div>
      </li>
    );
  }

  // Built weeks: where this week and next stand, built or not, in a line each.
  function weekRow(which: 'this' | 'next') {
    const rows = which === 'this' ? thisWeek : nextWeek;
    const sorted = [...rows].sort((a, b) => a.weekday - b.weekday || a.position - b.position);
    const how = [rows.some((r) => r.made_by === 'ai') && 'built by AI', rows.some((r) => r.made_by === 'trainer') && 'edited',
      rows.some((r) => r.light) && 'a lighter week'].filter(Boolean).join(', ');
    const name = which === 'this' ? 'This week' : 'Next week';
    const line = rows.length
      ? which === 'this' ? `${rows.length} ${rows.length === 1 ? 'session' : 'sessions'}, shown above${how ? ` · ${how}` : ''}`
        : `${rows.length} ${rows.length === 1 ? 'session' : 'sessions'} · ${sorted.map((r) => DAYS[r.weekday]).join(', ')}${how ? ` · ${how}` : ''}`
      : fallback ? `Not built, so ${first} gets ${fallback}${which === 'next' ? ' unless you build it' : ''}.`
      : `Not built, so ${first} has nothing set${which === 'next' ? ' unless you build it' : ''}.`;
    return (
      <div key={which} className="py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-body font-bold text-on-surface">{name}</div>
            <div className="text-body-sm leading-snug text-on-surface-variant">{line}</div>
            {which === 'next' && !!rows.length && (
              <button type="button" aria-expanded={showNext} onClick={() => setShowNext(!showNext)}
                      className="mt-1 text-body-sm font-semibold text-on-surface underline underline-offset-4">{showNext ? 'Hide its sessions' : 'See its sessions'}</button>
            )}
          </div>
          <button type="button" disabled={pending} className="btn-ghost btn-sm pressable shrink-0"
                  onClick={() => rows.length ? setRebuild(which) : run(() => buildWeekFor(userId, which), undefined, 'Week built.', undefined, `week:${which}`)}>
            {rows.length ? 'Rebuild' : pending ? 'Building…' : 'Build'}
          </button>
        </div>
        {which === 'next' && showNext && !!rows.length && (
          <ul className="mt-3 space-y-2">
            {sorted.map((s) => {
              const total = s.drill_ids.reduce((a, id) => a + (byId.get(id)?.minutes ?? 0), 0);
              const open = editing === s.id;
              return (
                <li key={s.id} className="rounded-large border border-outline-variant px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-body font-semibold text-on-surface">{DAYS[s.weekday]} · {s.name}</span>
                      <span className="text-body-sm text-on-surface-variant">{total} min</span>
                    </span>
                    <button type="button" aria-expanded={open} onClick={() => setEditing(open ? null : s.id)}
                            className="btn-ghost btn-sm pressable shrink-0">{open ? 'Done' : 'Edit'}</button>
                  </div>
                  {open && editor(s, 'next')}
                </li>
              );
            })}
          </ul>
        )}
        {err && errAt === `week:${which}` && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
      </div>
    );
  }

  // Change plan: the two ways a week is set, as choices with a line each,
  // and the one looked at's controls under them.
  function choices() {
    const CHOICES = [
      { key: 'program', title: 'Follow a program', line: 'Their group’s program, or one of their own.' },
      { key: 'custom', title: 'Build their weeks', line: 'Sessions made for them from how much they train and what they work on.' },
    ] as const;
    return (
      <div className="mt-5 border-t border-outline-variant pt-5">
        <div role="radiogroup" aria-label={`How ${first}’s sessions are set`} className="grid gap-2.5 sm:grid-cols-2">
          {CHOICES.map((c) => {
            const on = pick === c.key;
            const now = c.key === 'custom' ? custom : !custom;
            return (
              <button key={c.key} type="button" role="radio" aria-checked={on} onClick={() => setPick(c.key)}
                      className={`tile pressable p-3.5 text-left ${on ? 'tile-on' : ''}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-body-lg font-bold text-on-surface">{c.title}</span>
                  {now && <span className="shrink-0 text-caption font-bold text-on-surface-variant">Now</span>}
                </span>
                <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">{c.line}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {pick === 'program' ? (
            <>
              {programSetup}
              {custom && (
                <button type="button" disabled={pending} onClick={toProgram} className="btn-primary pressable mt-6 w-full">Switch to a program</button>
              )}
            </>
          ) : (
            <>
              {settings()}
              {!custom ? (
                <button type="button" disabled={pending} onClick={toCustom} className="btn-primary pressable mt-6 w-full">
                  {pending ? 'Building…' : `Build ${first}’s weeks`}
                </button>
              ) : dirty && (
                <button type="button" disabled={pending} onClick={save} className="btn-primary pressable mt-6 w-full">{pending ? 'Saving…' : 'Save'}</button>
              )}
            </>
          )}
          {err && errAt === 'settings' && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
        </div>
      </div>
    );
  }

  // What built weeks are made from.
  function settings() {
    return (
      <div className="space-y-5">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <div className="text-body font-bold text-on-surface">How much they train</div>
            <span className="text-body-sm text-on-surface-variant">{sessions * minutes} min a week</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <button type="button" className="icon-btn" aria-label="Fewer sessions" disabled={sessions <= 1} onClick={() => setSessions(sessions - 1)}>−</button>
              <span className="min-w-[7.5rem] text-center text-body-lg font-bold text-on-surface">{sessions} {sessions === 1 ? 'session' : 'sessions'} a week</span>
              <button type="button" className="icon-btn" aria-label="More sessions" disabled={sessions >= 7} onClick={() => setSessions(sessions + 1)}>+</button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Minutes per session">
              {MINUTE_CHOICES.map((m) => <Chip key={m} on={minutes === m} onClick={() => setMinutes(m)}>{m} min</Chip>)}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <div className="text-body font-bold text-on-surface">Work on</div>
            <span className="text-body-sm text-on-surface-variant">Up to 3</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {tags.map((t) => {
              const on = focus.includes(t);
              return (
                <Chip key={t} on={on} onClick={() => setFocus(on ? focus.filter((x) => x !== t) : focus.length < 3 ? [...focus, t] : focus)}>
                  {label(t)}
                </Chip>
              );
            })}
            {!tags.length && <p className="text-body text-on-surface-variant">Tag your drills with what they work on, and the tags show up here.</p>}
          </div>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4">
          <span>
            <span className="block text-body font-bold text-on-surface">Level up week to week</span>
            <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
              {progress
                ? 'Drills they handle go up a level each week, with a lighter week every fourth.'
                : 'Every drill stays at its own amount. You set levels yourself.'}
            </span>
          </span>
          <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-current" checked={progress}
                 onChange={(e) => setProgress(e.target.checked)} />
        </label>

        <p className="text-body-sm text-on-surface-variant">
          {ownSettings ? <>Just for {first}. <button type="button" disabled={pending} onClick={resetToDefaults}
            className="font-semibold text-on-surface underline underline-offset-4">Use academy defaults</button></>
            : `Academy defaults. Changes here are just for ${first}.`}
        </p>
      </div>
    );
  }
}
