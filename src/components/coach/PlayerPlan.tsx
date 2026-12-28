'use client';
import { offline } from '@/lib/plain-error';
import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { addLibrarySession, buildWeeksFor, removeBuiltSession, saveBuiltSession, savePlan, setMode, swapLibrarySession } from '@/app/(app)/coach/plan-actions';
import { removeAddon } from '@/app/(app)/coach/content-actions';
import { Chip } from '@/components/Chip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { PickFromList, PickList } from './PickFromList';
import { useToast } from './Toast';
import { StatusTag, WEEK_TONE } from './StatusTag';
import { PreviewDialog, type PreviewAsk } from './PreviewDialog';
import { drillTags, setItems, type CustomRow, type DrillRow, type LibrarySession, type TeamDays, type WeekItem } from '@/lib/academy-week';
import { MINUTE_CHOICES, progressAmount, swapFor, type Target } from '@/lib/week-builder';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { weekRange } from '@/lib/progress';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const label = (t: string) => FOCUS_LABELS[t as FocusArea] ?? t;
const FEEL = { easy: 'felt too easy', right: 'felt about right', hard: 'felt too hard' } as const;
/** A name that opens the player's view of it: underlined only under a pointer or focus, so a week of them stays quiet. */
const LINK = 'decoration-outline underline-offset-4 hover:underline focus-visible:underline';
/** A glyph button that stays out of the way: no fill, 44px to the thumb (.icon-btn), always shown since a phone has no hover. */
const QUIET = 'icon-btn bg-transparent text-on-surface-variant';
const PENCIL = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]">
    <path d="M4 20l1-4L15.5 5.5a2.12 2.12 0 0 1 3 3L8 19z" /><path d="M13.5 7.5l3 3" />
  </svg>
);
const CHEVRON = (open: boolean) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
       className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform ${open ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
);

type Mode = 'program' | 'custom' | 'auto';
type Result = { ok: boolean; error?: string; why?: string };

/**
 * One player's week, for their trainer, around what a trainer comes to do:
 *
 *   - Their plan, in a line: what their sessions come from, with Change.
 *     That opens the two ways a week is set (a program, or built weeks)
 *     worded as choices, with each one's controls under it, Rebuild included.
 *   - This week, day by day: every session on its day, done or missed, with
 *     their soccer beside it. Extras and what they added themselves sit on
 *     their day too, so nothing is listed twice. A session built for them
 *     opens to move its day, change its drills or swap it for one from the
 *     Library; an extra can go. "Add to this week" puts a Library session or
 *     a drill on top, however the week is set (0045); it opens like a built
 *     one, and can always be taken out. Tapping a session's name opens it as
 *     they'd get it, in a dialog. Next week is a line at the foot, opening
 *     to its sessions.
 *
 * With nothing set (no program, not on built weeks, nothing this week) the
 * plan opens on its choices: that's the fix. With no program but built
 * sessions this week anyway, the week was built from the trainer's drills
 * to fill the gap, and the plan says so.
 *
 * The engine underneath is unchanged: mode, groups, own programs and built
 * weeks are saved as before. The page just stops leading with them.
 */
/** Today's row: a faint wash of the text colour, so it's a step off the card in
 *  both schemes. surface-container-low was the dark card's own colour, so the
 *  row didn't show there. */
const TODAY_TINT = 'bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_6%,transparent)]';

export function PlayerPlan({ userId, first, mode, planLine = null, programSetup, anyPrograms = true, add, week, monday, summary,
  target, defaults, own, ownSessions = own, ownMinutes = own, focus: savedFocus,
  drills, library = [], thisWeek, nextWeek, added = [], busy, runs = {}, todayWeekday = 0 }: {
  userId: string; first: string;
  mode: Mode;
  /** On a program running or to come: which, and where it comes from and they are in it
   *  ("From U14 Attackers · Week 3 of 8"). `starts`: none has started yet, and the day one does. */
  /** Their programs, a sentence each: "Following {title} {how}, {when}." Earliest first. */
  planLine?: { items: { title: string; /** "with U14 Attackers", "at their own pace". */ how: string;
    /** "week 3 of 8", "starts Dec 15". */ when: string; /** The program's page. */ href: string }[];
    /** None started yet: the first day one does. */ starts?: string | null } | null;
  /** Groups and their own programs: the controls under "Follow a program". */
  programSetup: React.ReactNode;
  /** Whether the trainer has made any program: with none, built weeks is the choice that works. */
  anyPrograms?: boolean;
  /** The foot of the week: "Add to this week", a session or a drill on top of it. */
  add: React.ReactNode;
  /** This week as the player sees it, extras included. */
  week: WeekItem[];
  /** This week's Monday, YYYY-MM-DD. */
  monday: string;
  /** "3 sessions done" when the header line has no count (no plan, or nothing set); empty otherwise. */
  summary: string;
  target: Target; defaults: Target; own: boolean; focus: string[];
  /** Which number is their own. One set by hand doesn't pin the other to
   *  today's default: it keeps following the academy's. */
  ownSessions?: boolean; ownMinutes?: boolean;
  drills: DrillRow[];
  /** The trainer's Library sessions: what a built session can be swapped for, or added from. */
  library?: LibrarySession[];
  /** Built sessions: what weekRow counts and Rebuild replaces. */
  thisWeek: CustomRow[]; nextWeek: CustomRow[];
  /** This week's sessions added on top (0045): edited like built ones, never counted as built. */
  added?: CustomRow[];
  /** Today, 0 = Monday: this week's days before it can't take a session. */
  todayWeekday?: number;
  busy: TeamDays & { meets: number[] };
  /** Sessions they've done, by the session's id, with how it felt. */
  runs?: Record<string, { feel: 'easy' | 'right' | 'hard' | null }>;
}) {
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
  const [confirm, setConfirm] = useState(false);
  // Rebuilding replaces both weeks, including anything changed by hand: asked first.
  const [rebuild, setRebuild] = useState(false);
  // The built session open for editing, by id.
  const [editing, setEditing] = useState<string | null>(null);
  // The plan's choices, open under Change; and which one is being looked at.
  const custom = mode !== 'program';
  // What's set for this week: not their own extras, nor drills on top.
  const due = setItems(week);
  // Not on built weeks, but this week is built sessions all the same: their
  // programs give nothing (none, ended, not started), so the daily job built
  // it from the trainer's drills. A program that gives something wins again.
  // What was added on top isn't a built week.
  const stopgap = !custom && (!planLine || !!planLine.starts)
    && due.some((it) => it.kind === 'custom' && !it.added) && !due.some((it) => it.kind === 'session');
  // Nothing set at all: the plan opens on its choices. So does a built week
  // that isn't there: building it is in them.
  const unset = !custom && !planLine && !due.length;
  const [changing, setChanging] = useState(unset || (custom && !thisWeek.length));
  const [pick, setPick] = useState<'program' | 'custom'>(custom || (unset && !anyPrograms) ? 'custom' : 'program');
  const [showNext, setShowNext] = useState(false);
  const toast = useToast();
  // Drills swapped out, per session, so tapping Swap again moves on.
  const [tried, setTried] = useState<Record<string, string[]>>({});
  // Adding a Library session to a built week: which week, what, which day.
  const [adding, setAdding] = useState<'this' | 'next' | null>(null);
  const [addPick, setAddPick] = useState('');
  const [addDay, setAddDay] = useState(0);
  // What's open in the preview dialog.
  const [peeking, setPeeking] = useState<PreviewAsk | null>(null);
  // A built session being taken out of its week: asked first.
  const [removing, setRemoving] = useState<CustomRow | null>(null);
  const dirty = sessions !== target.sessions || minutes !== target.minutes || focus.join() !== savedFocus.join();
  const byId = useMemo(() => new Map(drills.map((d) => [d.id, d])), [drills]);
  // Every session the trainer can open and change, added ones included.
  const built = useMemo(() => new Map([...thisWeek, ...nextWeek, ...added].map((r) => [r.id, r])), [thisWeek, nextWeek, added]);
  // A session or drill as the player gets it (their level included), and back here.
  const previewHref = (kind: 'session' | 'custom' | 'addon' | 'drill', id: string, step = 0) =>
    `/coach/preview/${kind}/${id}?back=${encodeURIComponent(`/coach/players/${userId}`)}&label=${encodeURIComponent(first)}${step ? `&step=${step}` : ''}`;
  // A plain tap opens it in the dialog, over this page; a tap that asks for
  // a new tab (cmd, ctrl, middle button) still gets the page at the link.
  const peek = (kind: PreviewAsk['kind'], id: string) => (e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setPeeking({ kind, id });
  };
  const minutesOf = (ids: string[]) => ids.reduce((a, id) => a + (byId.get(id)?.minutes ?? 0), 0);
  const libItems = library.map((l) => ({ id: l.id, name: l.name, detail: `${l.drill_ids.length} ${l.drill_ids.length === 1 ? 'drill' : 'drills'} · ${minutesOf(l.drill_ids)} min` }));
  /** The session whose swap list is open. */
  const [swapping, setSwapping] = useState<string | null>(null);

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
    else { if ('why' in r) setWhy(r.why ?? ''); after?.(); toast(said); }
  });

  // Leveling up isn't here: it's the academy's, from Settings, for everyone.
  const planned = () => savePlan(userId, {
    // Same as the academy default and never set: keep following the default.
    sessions: !ownSessions && sessions === defaults.sessions ? null : sessions,
    minutes: !ownMinutes && minutes === defaults.minutes ? null : minutes,
    focus,
  });
  const save = () => run(planned, undefined, 'Saved.', undefined, 'settings');

  const resetToDefaults = () => run(() => savePlan(userId, { sessions: null, minutes: null, focus: savedFocus }), () => {
    setSessions(defaults.sessions); setMinutes(defaults.minutes);
  }, 'Saved.', undefined, 'settings');

  // Closing the choices puts back anything not saved.
  const close = () => {
    setSessions(target.sessions); setMinutes(target.minutes); setFocus(savedFocus);
    setPick(custom ? 'custom' : 'program'); setChanging(false);
    if (errAt === 'settings') setErr('');
  };

  const toProgram = () => {
    if (thisWeek.length || nextWeek.length) { setConfirm(true); return; }
    run(() => setMode(userId, 'program'), () => setChanging(false), 'Back on their program.', undefined, 'settings');
  };
  // Built weeks from now on: their settings, then this week and next built
  // from them, so the switch shows up in the week above straight away.
  const toCustom = () => run(async () => {
    if (dirty) { const r = await planned(); if (!r.ok) return r; }
    const m = await setMode(userId, 'custom');
    if (!m.ok) return m;
    return buildWeeksFor(userId);
  }, () => setChanging(false), `${first} is on built weeks now.`, undefined, 'settings');

  // What they do at home, said as a sentence a trainer can read cold: the
  // mode's name and "3 × 45 min" shorthand meant nothing on their own.
  const focusWords = savedFocus.length
    ? new Intl.ListFormat('en', { type: 'conjunction' }).format(savedFocus.map((f) => label(f).toLowerCase())) : null;
  const programName = (x: { title: string; href: string }) => (
    <Link href={x.href} className="font-semibold text-on-surface underline decoration-outline-variant underline-offset-4 hover:decoration-current">{x.title}</Link>
  );
  const planSentence = custom
    ? <><b className="font-semibold text-on-surface">{target.sessions} {target.sessions === 1 ? 'session' : 'sessions'} a week, built for them</b>, {target.minutes} min each{focusWords ? `, working on ${focusWords}` : ''}.</>
    : stopgap
      ? <><b className="font-semibold text-on-surface">Sessions built for them</b> until {planLine ? <>{programName(planLine.items[0])} {planLine.items[0].when}</> : 'you choose a program'}.</>
    : planLine
      ? planLine.items.map((x, i) => (
          <span key={x.href + i} className="block">{i ? 'Also ' : 'Following '}{programName(x)} {x.how}, {x.when}.</span>
        ))
    : <b className="font-semibold text-on-surface">Nothing set for them yet.</b>;

  const planCard = (
    <section aria-label="Their plan" className="card mt-6 px-5 py-3">
      {/* Change at the top, beside the label: two programs make the sentence long on a phone. */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">At home</p>
          <p className="mt-1 text-body leading-snug text-on-surface-variant">{planSentence}</p>
        </div>
        <button type="button" aria-expanded={changing} aria-label={changing ? undefined : 'Change plan'}
                onClick={() => (changing ? close() : setChanging(true))}
                className="btn-ghost btn-sm pressable shrink-0">{changing ? 'Close' : 'Change'}</button>
      </div>
      {changing && choices()}
      {why && <p role="status" className="mt-3 text-body-sm text-on-surface-variant">{why}.</p>}
      {err && !errAt && <p role="alert" className="mt-3 text-body font-semibold text-on-surface">{err}</p>}
    </section>
  );

  const thisWeekCard = (
    <section className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="h-card text-display-sm">This week</h2>
        {/* The count is in the header line when they're on a plan; the page sends one only when it isn't. */}
        <p className="text-body text-on-surface-variant">{[weekRange(monday), summary].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="card mt-4 overflow-hidden">
        <ol className="divide-y divide-hairline">
          {DAYS.map((name, d) => {
            const items = week.filter((it) => it.weekday === d);
            // A day with their trainer is "With you": it's the trainer reading this.
            const context = busy.games.includes(d) ? 'Game' : busy.trainer.includes(d) || busy.meets.includes(d) ? 'With you' : busy.practice.includes(d) ? 'Practice' : null;
            const today = d === todayWeekday;
            const day = `${name} ${new Date(Date.parse(monday) + d * 86400000).getUTCDate()}`;
            // Today: tinted, and ruled down its left edge in the brand colour, so it's found at a glance.
            const mark = today && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />;
            // A day with nothing on it is one line, so the week is mostly its
            // sessions and fits a screen. The day's soccer is never
            // squeezed under the date: it's the first line beside it, then any
            // sessions. Today says "Today" where the date goes.
            return (
              <li key={d} aria-current={today ? 'date' : undefined}
                  className={`relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3 px-4 ${items.length ? 'py-3' : 'min-h-11 items-center py-1.5'} ${today ? TODAY_TINT : ''}`}>
                {mark}
                <div className={items.length ? 'pt-0.5' : ''}>
                  {today
                    ? <div className="text-body font-bold text-primary" title={day}>Today</div>
                    : <div className="text-body font-bold text-on-surface">{day}</div>}
                </div>
                <div className="min-w-0 space-y-2.5">
                  {context && <div className={`text-body text-on-surface-variant ${items.length ? 'pt-0.5' : ''}`}>{context}</div>}
                  {items.map((it) => item(it))}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="space-y-3 border-t border-outline-variant px-4 py-3">
          {add}
        </div>
        {nextWeekFoot()}
      </div>
    </section>
  );

  return (
    <div>
      {planCard}
      {thisWeekCard}

      <ConfirmSheet open={confirm} title="Back to their program?" confirmLabel="Back to program" busy={pending}
        body={`${first}’s built weeks from this week on are taken away, and their program is their week again. What they’ve done stays in their history.`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => run(() => setMode(userId, 'program'), () => setChanging(false), 'Back on their program.', () => setConfirm(false))} />
      <ConfirmSheet open={rebuild} title="Rebuild both weeks?" confirmLabel="Rebuild" busy={pending}
        body={`${first}’s sessions for this week and next are built again from their settings. Any drills you changed by hand are replaced; sessions they’ve done stay done.`}
        onCancel={() => setRebuild(false)}
        onConfirm={() => run(() => buildWeeksFor(userId), undefined, 'Weeks rebuilt.', () => setRebuild(false), 'weeks')} />
      <ConfirmSheet open={!!removing} title={`Take ${removing?.name ?? 'this session'} out?`} confirmLabel="Take it out" busy={pending}
        body={`It comes out of ${first}’s week. The rest of the week stays as it is.`}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && run(() => removeBuiltSession(removing.id), () => setEditing(null), 'Taken out.', () => setRemoving(null), removing.id)} />
      <PreviewDialog ask={peeking} who={first} onClose={() => setPeeking(null)} />
    </div>
  );

  // A built session's way in: a pencil, and once open, Done.
  function editButton(open: boolean, name: string, toggle: () => void) {
    return (
      <button type="button" aria-expanded={open} aria-label={`${open ? 'Done with' : 'Edit'} ${name}`} onClick={toggle}
              className={open ? 'btn-ghost btn-sm pressable' : QUIET}>{open ? 'Done' : PENCIL}</button>
    );
  }

  // One session on its day. A plain function, not a component: redrawn, never remounted.
  function item(it: WeekItem) {
    const late = !it.done && it.weekday < todayWeekday;
    // Only what was set can be missed: an extra or one they added isn't due.
    const missed = late && setItems([it]).length > 0;
    const feel = it.done ? runs[it.ref]?.feel : null;
    const row = it.kind === 'custom' ? built.get(it.ref) : undefined;
    const open = editing === it.ref;
    const meta = [`${it.minutes} min`,
      it.kind === 'addon' ? 'Extra' : it.extra ? `Added by ${first}`
        : it.added ? (it.groups.length ? `Added for ${it.groups[0]}` : 'Added this week') : null,
      it.moved ? `moved by ${first}` : null,
      feel ? FEEL[feel] : null].filter(Boolean).join(' · ');
    return (
      <div key={it.key}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 pt-0.5">
            <Link href={previewHref(it.kind, it.ref)} onClick={peek(it.kind, it.ref)} className={`text-body-lg font-semibold leading-snug ${LINK} ${it.done ? 'text-on-surface-variant' : 'text-on-surface'}`}>{it.title}</Link>
            <div className="text-body-sm text-on-surface-variant">{meta}</div>
          </div>
          {/* A day still ahead says nothing: only what's happened gets a word. */}
          <div className="flex shrink-0 items-center gap-2">
            {it.done ? <StatusTag status="good">{it.doneOn !== undefined && it.doneOn !== it.weekday ? `Done ${DAYS[it.doneOn]}` : 'Done'}</StatusTag>
              : missed ? <span className={`rounded-full border px-2.5 text-caption font-semibold leading-5 ${WEEK_TONE.missed}`}>Missed</span>
              : late && <span className="text-body-sm text-on-surface-variant">Not done</span>}
            {row && !it.done && editButton(open, it.title, () => setEditing(open ? null : it.ref))}
            {it.kind === 'addon' && !it.done && (
              <button type="button" disabled={pending} className={QUIET} aria-label={`Remove ${it.title}`}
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

  // A built session, open, kept simple: its day, then each drill with its
  // amount, Swap and remove. Levels go up on their own week to week; what
  // it looks like to the player is the session's name, above.
  function editor(s: CustomRow, which: 'this' | 'next', day = s.weekday) {
    const builtRows = which === 'this' ? thisWeek : nextWeek;
    // The week's other sessions, for Swap to pass over their drills.
    const sorted = which === 'this' ? [...builtRows, ...added] : builtRows;
    return (
      <div className="mt-2.5 rounded-large border border-outline-variant px-3.5 pb-1 pt-3">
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
        {swapRow(s)}
        <ul className="mt-3 divide-y divide-hairline border-t border-outline-variant">
          {s.drill_ids.map((id, i) => drillRow(s, sorted, id, i, byId.get(id)))}
        </ul>
        {/* Not the last built one: a week with nothing built goes back to their
            program. One added on top can always go. */}
        {(s.made_by === 'added' || builtRows.length > 1) && (
          <div className="border-t border-outline-variant py-2.5">
            <button type="button" disabled={pending} onClick={() => setRemoving(s)}
                    className="text-body-sm font-semibold text-on-surface underline underline-offset-4">Take it out of the week</button>
          </div>
        )}
        {err && errAt === s.id && <p role="alert" className="mb-2.5 text-body font-semibold text-on-surface">{err}</p>}
      </div>
    );
  }

  // The whole session swapped for one from the Library, as soon as it's
  // picked, like the day. Same day; the player's levels carry on. The list
  // goes back to its prompt: what's in the session is the drills below it.
  function swapRow(s: CustomRow) {
    const swap = (id: string) => {
      const pick = library.find((l) => l.id === id);
      if (!pick) return;
      setSwapping(null);
      if (runs?.[s.id]) { fault('They’ve done this session, so it stays as it was.', s.id); return; }
      run(() => swapLibrarySession(s.id, pick.id), undefined, `Swapped for ${pick.name}.`, undefined, s.id);
    };
    return (
      <div className="mt-3">
        <div className="flex items-center justify-between gap-3 text-body font-semibold text-on-surface">
          Session
          {library.length ? (
            <button type="button" id={`swap-${s.id}`} aria-expanded={swapping === s.id} disabled={pending}
                    onClick={() => setSwapping(swapping === s.id ? null : s.id)} className="btn-ghost btn-sm pressable">
              {pending ? 'Swapping…' : swapping === s.id ? 'Close' : 'Swap for one of yours'}
              <span className="sr-only"> ({s.name})</span>
            </button>
          ) : (
            <span className="text-right text-body-sm font-normal text-on-surface-variant">
              Make sessions under <Link href="/coach/sessions" className="font-semibold text-on-surface underline underline-offset-4">Library</Link> to swap one in.
            </span>
          )}
        </div>
        {swapping === s.id && (
          <div className="mt-3">
            <PickList items={libItems} placeholder="Find a session" disabled={pending} onPick={swap}
                      onEscape={() => { setSwapping(null); document.getElementById(`swap-${s.id}`)?.focus(); }} />
          </div>
        )}
      </div>
    );
  }

  // A Library session into a built week, on a day picked here: next week's,
  // from its list. This week has "Add to this week", on top of any week.
  function addSession(which: 'this' | 'next') {
    const from = which === 'this' ? todayWeekday : 0;
    const taken = which === 'this' ? week.filter((it) => !it.extra && it.kind !== 'addon').map((it) => it.weekday) : nextWeek.map((r) => r.weekday);
    const open = () => {
      setErr(''); setAdding(which); setAddPick('');
      // The first day still to come with nothing on it and no game; else the first day left.
      const free = DAYS.map((_, d) => d).find((d) => d >= from && !taken.includes(d) && !busy.games.includes(d));
      setAddDay(free ?? from);
    };
    const close = () => { setAdding(null); setAddPick(''); if (errAt === `add:${which}`) setErr(''); };
    if (adding !== which) return (
      <button type="button" onClick={open} className="flex items-center gap-1.5 text-body font-bold text-on-surface">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
        Add a session to {which === 'this' ? 'this' : 'next'} week
      </button>
    );
    if (!library.length) return (
      <div className="space-y-3 py-1">
        <p className="text-body text-on-surface-variant">
          Sessions you add come from your Library. Make one under <Link href="/coach/sessions" className="font-semibold text-on-surface underline underline-offset-4">Library</Link>, then add it here.
        </p>
        <button type="button" className="btn-ghost btn-sm pressable" onClick={close}>Close</button>
      </div>
    );
    const pick = library.find((l) => l.id === addPick);
    return (
      <div className="space-y-4 py-1">
        <p className="text-body font-bold text-on-surface">A session from your Library, on top of {first}&rsquo;s week</p>
        <PickFromList label="Session" items={libItems} value={addPick} onPick={setAddPick} empty="Choose a session" placeholder="Find a session" />
        <label className="text-field">
          <span>Day</span>
          <select value={addDay} onChange={(e) => setAddDay(Number(e.target.value))}>
            {DAYS.map((d, i) => (
              <option key={d} value={i} disabled={i < from}>
                {d}{busy.games.includes(i) ? ' (game)' : taken.includes(i) ? ' (has a session)' : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className="btn-ghost btn-sm pressable" onClick={close}>Cancel</button>
          <button type="button" disabled={pending || !pick} className="btn-primary btn-sm pressable"
                  onClick={() => pick && run(() => addLibrarySession(userId, pick.id, which, addDay), close, `${pick.name} added to ${DAYS[addDay]}.`, undefined, `add:${which}`)}>
            {pending ? 'Adding…' : 'Add to week'}
          </button>
        </div>
        {err && errAt === `add:${which}` && <p role="alert" className="text-body font-semibold text-on-surface">{err}</p>}
      </div>
    );
  }

  // One drill in a built session: what it is and how much, then Swap and remove.
  function drillRow(s: CustomRow, sorted: CustomRow[], id: string, i: number, d: DrillRow | undefined) {
    const step = s.steps?.[i] ?? 0;
    const save = (drill_ids: string[], steps: number[], changes: string[]) => {
      // Done already: what they did stays as it was.
      if (runs?.[s.id]) { fault('They’ve done this session, so its drills stay as they were.', s.id); return; }
      run(() => saveBuiltSession(s.id, { drill_ids, steps, changes }), undefined, 'Saved.', undefined, s.id);
    };
    const steps = s.drill_ids.map((_, k) => s.steps?.[k] ?? 0);
    const changes = s.drill_ids.map((_, k) => s.changes?.[k] ?? 'new');
    const swap = () => {
      const gone = [...(tried[s.id] ?? []), id];
      const alt = swapFor(drills, s.drill_ids, id, focus, [...gone, ...sorted.flatMap((x) => x.drill_ids)]);
      if (!alt) { fault('No other drill to swap in.', s.id); return; }
      setTried({ ...tried, [s.id]: gone });
      save(s.drill_ids.map((x, k) => k === i ? alt.id : x), steps.map((x, k) => k === i ? 0 : x), changes.map((c, k) => k === i ? 'new' : c));
    };
    return (
      <li key={`${id}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-on-surface">{d?.name ?? 'Deleted drill'}</span>
          {d && <span className="block truncate text-body-sm text-on-surface-variant">{progressAmount(d.amount, step) ?? `${d.minutes} min`}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <button type="button" disabled={pending} onClick={swap} className="btn-ghost btn-sm pressable">Swap</button>
          {s.drill_ids.length > 1 && (
            <button type="button" disabled={pending} className="icon-btn" aria-label={`Remove ${d?.name ?? 'this drill'}`}
                    onClick={() => save(s.drill_ids.filter((_, k) => k !== i), steps.filter((_, k) => k !== i), changes.filter((_, k) => k !== i))}>×</button>
          )}
        </span>
      </li>
    );
  }

  // Next week, at the foot of this one: a line that opens to its sessions,
  // each editable as this week's are. On built weeks, or when the daily job
  // built it to fill a gap.
  function nextWeekFoot() {
    if (!custom && !nextWeek.length) return null;
    // The daily job builds it on its Monday (cron/daily, builtWeeks); Build is under Change.
    if (!nextWeek.length) return (
      <p className="border-t border-outline-variant px-4 py-3 text-body-sm text-on-surface-variant">
        <b className="font-bold text-on-surface">Next week</b> · builds itself on Monday
      </p>
    );
    const sorted = [...nextWeek].sort((a, b) => a.weekday - b.weekday || a.position - b.position);
    const how = [nextWeek.some((r) => r.made_by === 'trainer') && 'edited', nextWeek.some((r) => r.light) && 'a lighter week'].filter(Boolean).join(', ');
    return (
      <div className="border-t border-outline-variant">
        <button type="button" aria-expanded={showNext} onClick={() => setShowNext(!showNext)}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left">
          <span className="min-w-0 text-body-sm text-on-surface-variant">
            <b className="text-body font-bold text-on-surface">Next week</b>
            {` · ${sorted.length} ${sorted.length === 1 ? 'session' : 'sessions'} · ${sorted.map((r) => DAYS[r.weekday]).join(', ')}${how ? ` · ${how}` : ''}`}
          </span>
          {CHEVRON(showNext)}
        </button>
        {showNext && (
          <ul className="space-y-2 px-4 pb-3">
            {sorted.map((s) => {
              const total = s.drill_ids.reduce((a, id) => a + (byId.get(id)?.minutes ?? 0), 0);
              const open = editing === s.id;
              return (
                <li key={s.id} className="rounded-large border border-outline-variant px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <Link href={previewHref('custom', s.id)} onClick={peek('custom', s.id)} className={`block truncate text-body font-semibold text-on-surface ${LINK}`}>{DAYS[s.weekday]} · {s.name}</Link>
                      <span className="text-body-sm text-on-surface-variant">{total} min</span>
                    </span>
                    {editButton(open, s.name, () => setEditing(open ? null : s.id))}
                  </div>
                  {open && editor(s, 'next')}
                </li>
              );
            })}
            <li className="px-1 pt-1.5">{addSession('next')}</li>
          </ul>
        )}
      </div>
    );
  }

  // One button for both weeks: builds what isn't built, or, with both
  // built, rebuilds both (asked first). This week first: next levels up from it.
  function buildButton() {
    const missing = (['this', 'next'] as const).filter((w) => !(w === 'this' ? thisWeek : nextWeek).length);
    const label = !missing.length ? 'Rebuild weeks'
      : missing.length === 2 ? 'Build weeks' : missing[0] === 'this' ? 'Build this week' : 'Build next week';
    // The daily job builds a missing week (cron/daily, builtWeeks): this
    // one on its next run, next week on its Monday.
    const line = !missing.length ? null
      : missing.includes('this') ? 'This week isn’t built yet. It builds itself by tomorrow, or build it now.'
      : 'Next week builds itself on Monday. Build it now to see it first.';
    return (
      <div className="mt-6 border-t border-outline-variant pt-4">
        <div className="flex items-center justify-between gap-4">
          <p className="min-w-0 text-body-sm leading-snug text-on-surface-variant">{line}</p>
          <button type="button" disabled={pending} className={`${missing.length ? 'btn-primary' : 'btn-ghost'} btn-sm pressable shrink-0`}
                  onClick={() => missing.length
                    ? run(() => buildWeeksFor(userId, [...missing]), undefined, missing.length === 2 ? 'Weeks built.' : 'Week built.', undefined, 'weeks')
                    : setRebuild(true)}>
            {pending && missing.length ? 'Building…' : label}
          </button>
        </div>
        {err && errAt === 'weeks' && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
      </div>
    );
  }

  // Change: the two ways a week is set, as choices with a line each, and
  // the one looked at's controls under them.
  function choices() {
    const CHOICES = [
      { key: 'program', title: 'Follow a program', line: 'Their group’s program, or one of their own.' },
      { key: 'custom', title: 'Built weeks', line: 'Sessions made for them from how much they train and what they work on.' },
    ] as const;
    return (
      <div className="mb-2 mt-3 border-t border-outline-variant pt-5">
        <div role="radiogroup" aria-label={`How ${first}’s sessions are set`} className="grid gap-2.5 sm:grid-cols-2">
          {CHOICES.map((c) => {
            const on = pick === c.key;
            // Built from their drills to fill a gap is built weeks "for now":
            // not chosen, and gone once a program is.
            const now = c.key === 'custom' ? (custom ? 'Now' : stopgap ? 'For now' : null)
              : !custom && planLine ? (stopgap ? 'Next' : 'Now') : null;
            return (
              <button key={c.key} type="button" role="radio" aria-checked={on} onClick={() => setPick(c.key)}
                      className={`tile pressable p-3.5 text-left ${on ? 'tile-on' : ''}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-body-lg font-bold text-on-surface">{c.title}</span>
                  {now && <span className="shrink-0 text-caption font-bold text-on-surface-variant">{now}</span>}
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
                  {pending ? 'Building…' : 'Switch to built weeks'}
                </button>
              ) : dirty ? (
                <button type="button" disabled={pending} onClick={save} className="btn-primary pressable mt-6 w-full">{pending ? 'Saving…' : 'Save'}</button>
              // Saved first: a rebuild is made from what's saved.
              ) : buildButton()}
            </>
          )}
          {err && errAt === 'settings' && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
        </div>
      </div>
    );
  }

  // What built weeks are made from, for this player. Leveling up is the
  // academy's (Settings), not set here.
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

        <p className="text-body-sm text-on-surface-variant">
          {own ? <>Just for {first}. <button type="button" disabled={pending} onClick={resetToDefaults}
            className="font-semibold text-on-surface underline underline-offset-4">Use your defaults</button></>
            : `Your defaults. Changes here are just for ${first}.`}
        </p>
      </div>
    );
  }
}
