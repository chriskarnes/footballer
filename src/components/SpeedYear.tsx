'use client';
import { useNow } from '@/lib/use-now';
import Link from 'next/link';
import { createContext, useContext, useEffect, useState } from 'react';
import { PHASES, sessionSeconds, KIND_LABELS } from '@/lib/speed';
import {
  autoStart, mondayOf, position, weekPlan, type DayPlan, type Position, type YearStart,
} from '@/lib/speed-year';
import { useYearStart } from '@/lib/use-year-start';
import { localDay, useSpeedCard } from '@/lib/speed-card';
import { BandTag, BandTitle } from './BandText';
import type { AsideDays } from '@/lib/speed-aside';
import { TickMark } from './TickMark';
import { ConfirmSheet } from './ConfirmSheet';
import { SpeedSheet } from './SpeedSheet';

const FULL_DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type Completion = { source_ref: string | null; completed_at: string | null };
type Shared = {
  ready: boolean; start: YearStart | null; now: Date | null; save: (s: YearStart | null) => void;
  completions: Completion[]; aside: AsideDays;
};
const SpeedContext = createContext<Shared | null>(null);

/**
 * Where the player is in the speed year, shared by the band at the top of
 * the Speed tab (SpeedNow) and the week under it (SpeedWeek). One reading of
 * the stored start, so starting in the band shows in the week.
 *
 * Done comes from finished speed sessions in history, so ticks need an
 * account; signed out, the year still runs, just without them.
 */
export function SpeedYearProvider({ completions, aside, children }: {
  completions: Completion[];
  /** The days this week Speed steps aside for the player's own soccer. */
  aside: AsideDays; children: React.ReactNode;
}) {
  const { start, ready, save } = useYearStart();
  // The date after mount: the server's clock isn't the player's.
  const now = useNow();
  return (
    <SpeedContext.Provider value={{ ready: ready && !!now, start, now, save, completions, aside }}>
      {children}
    </SpeedContext.Provider>
  );
}

type Running = Extract<Position, { state: 'running' }>;
type Training = Exclude<DayPlan, { type: 'off' }>;

/** This week of a running year: the days, which are done, today and the next one. */
function thisWeek(pos: Running, now: Date, completions: Completion[], testDates: string[], aside: AsideDays) {
  const since = mondayOf(now).getTime();
  // Test day is done once the card has numbers from this week (its dates
  // are the player's own calendar days).
  const monday = localDay(mondayOf(now));
  const sunday = localDay(new Date(mondayOf(now).getTime() + 6 * 86400000));
  const tested = testDates.some((d) => d >= monday && d <= sunday);
  const doneRefs = new Set(completions
    .filter((c) => c.source_ref && c.completed_at && new Date(c.completed_at).getTime() >= since)
    .map((c) => c.source_ref!));
  const days = weekPlan(pos);
  const isDone = (d: DayPlan) => d.type === 'test' ? tested : d.type === 'session' && doneRefs.has(d.session.id);
  const next = days.find((d): d is Training => d.weekday > pos.today && d.type !== 'off' && !aside[d.weekday] && !isDone(d));
  return { days, isDone, today: days[pos.today], next };
}

function useSpeed() {
  const s = useContext(SpeedContext);
  if (!s) throw new Error('Speed parts go inside SpeedYearProvider');
  const card = useSpeedCard();
  const pos = s.ready && s.start && s.now ? position(s.start, s.now) : null;
  return { ...s, pos, testDates: card.entries.map((e) => e.date) };
}

const href = (d: Training) => d.type === 'test' ? '/speed/test' : `/speed/session/${d.session.id}?from=speed`;
const minutes = (d: Extract<DayPlan, { type: 'session' }>) => Math.round(sessionSeconds(d.session) / 60);

/**
 * The band at the top of the Speed tab: what to do now, as Train's band does.
 * Today's session with Start, test day with Record, or a rest day and what's
 * next. On a day it steps aside, what that day is instead. Before the year has started, one button says what it is and starts
 * it, at the phase the calendar says it is.
 */
export function SpeedNow({ trainer }: { trainer: { name: string | null } | null }) {
  const s = useSpeed();
  const [asking, setAsking] = useState(false);
  const big = 'btn-primary btn-on-brand btn-big pressable mt-5 w-full';
  const info = 'mt-2 text-title-sm font-medium text-on-surface-brand-variant';

  // Until the stored start is read, the band holds its shape.
  if (!s.ready || !s.now) {
    return (
      <div aria-hidden className="invisible">
        <BandTitle tagged={false}>Speed</BandTitle><p className={info}>&nbsp;</p><span className={`${big} flex`}>&nbsp;</span>
      </div>
    );
  }

  if (!s.start || !s.pos) {
    return (
      <>
        <BandTitle tagged={false}>Get faster</BandTitle>
        <p className={info}>A year of sessions to get faster, a few a week.</p>
        <button type="button" className={big} onClick={() => setAsking(true)}>
          Start Speed
        </button>
        <SpeedSheet open={asking} onClose={() => setAsking(false)} trainer={trainer}
                    onStart={() => { setAsking(false); s.save(autoStart(s.now!)); }} />
      </>
    );
  }

  const pos = s.pos;
  if (pos.state === 'upcoming') {
    const phase = PHASES.find((p) => p.id === s.start!.phase)!;
    return (
      <>
        <BandTag>Next week</BandTag>
        <BandTitle>Starts Monday</BandTitle>
        <p className={info}>{pos.startsOn.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} · {phase.name}</p>
      </>
    );
  }

  if (pos.state === 'finished') {
    return (
      <>
        <BandTag>Your year</BandTag>
        <BandTitle>Year done</BandTitle>
        <p className={info}>
          Two weeks off sprinting and jumping, then start again. This year&rsquo;s test numbers are next year&rsquo;s to beat.
        </p>
        <button type="button" className={big} onClick={() => s.save(null)}>Start a new year</button>
      </>
    );
  }

  const { today, next, isDone } = thisWeek(pos, s.now, s.completions, s.testDates, s.aside);
  // Where they are in the year, in their words; the block and the week's
  // name are the planner's, in "For adults and trainers".
  const year = (
    <p className="mt-4 text-body-lg font-semibold text-on-surface-brand-variant">
      {pos.phase.name} · week {pos.weekOfYear + 1} of {pos.totalWeeks}
    </p>
  );

  // Their own soccer comes first: what today is, and no Start. The session is
  // still in the week below for a player who wants it.
  const away = s.aside[pos.today];
  if (away && !isDone(today)) {
    return (
      <>
        <BandTag>Today</BandTag>
        <BandTitle>{away.title}</BandTitle>
        <p className={info}>
          {next
            ? `No Speed today. Next: ${next.type === 'test' ? 'test day' : next.session.name}, ${FULL_DAY[next.weekday]}`
            : 'No Speed today, and no free days left for it this week.'}
        </p>
        {year}
      </>
    );
  }

  if (today.type === 'session' && !isDone(today)) {
    return (
      <>
        <BandTag>Today</BandTag>
        <BandTitle>{today.session.name}</BandTitle>
        <p className={info}>{KIND_LABELS[today.session.kind]} · {minutes(today)} min</p>
        <Link href={href(today)} className={big}>Start</Link>
        {year}
      </>
    );
  }
  if (today.type === 'test' && !isDone(today)) {
    return (
      <>
        <BandTag>Today</BandTag>
        <BandTitle>Test day</BandTitle>
        <p className={info}>Warm up, then the six tests.</p>
        <Link href="/speed/test" className={big}>Record your tests</Link>
        {year}
      </>
    );
  }
  return (
    <>
      <BandTag>Today</BandTag>
      <BandTitle>{isDone(today) ? 'Done for today' : 'Rest day'}</BandTitle>
      <p className={info}>
        {next
          ? `Next: ${next.type === 'test' ? 'test day' : next.session.name}, ${FULL_DAY[next.weekday]}`
          : 'That’s the week. Next week starts Monday.'}
      </p>
      {year}
    </>
  );
}

/**
 * The week under the band, in Train's rows: a tick that fills when it's
 * done, the session's name, then the day in full, or a Today pill. A row
 * opens its session (or, done, what was done). Rest days are a quiet line,
 * so the week reads Monday to Sunday with today among the days around it.
 */
/**
 * Before the year has started: what it is, as a path through its phases, so
 * the tab isn't one button over an empty page. Gone once it's running, when
 * the week is what's shown.
 */
export function SpeedPath() {
  const s = useSpeed();
  if (!s.ready || !s.now || s.start) return null;
  return (
    <section className="mt-6">
      <h2 className="h-sec mb-4">The year ahead</h2>
      <ol className="relative ml-1 space-y-5 border-l-2 border-outline-variant pl-6">
        {PHASES.map((p) => (
          <li key={p.id} className="relative">
            <span aria-hidden="true" className="absolute -left-[35px] top-0 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-caption font-extrabold text-on-primary">{p.number}</span>
            <p className="text-title font-bold leading-snug text-on-surface">{p.name}</p>
            <p className="mt-0.5 text-body font-semibold text-on-surface-variant">{p.months}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SpeedWeek() {
  const s = useSpeed();
  if (!s.ready || !s.now) return null;
  if (!s.start || !s.pos || s.pos.state !== 'running') return null;
  const pos = s.pos;
  const { days, isDone } = thisWeek(pos, s.now, s.completions, s.testDates, s.aside);
  // One on a day it steps aside is a choice: counted once done, never missed.
  const training = days.filter((d) => d.type !== 'off' && (!s.aside[d.weekday] || isDone(d)));

  return (
    <section className="mt-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="h-sec">This week</h2>
        <p className="text-body-lg font-bold text-on-surface-variant">{training.length ? `${training.filter(isDone).length} of ${training.length} done` : 'All optional'}</p>
      </div>
      <ul className="card divide-y divide-hairline overflow-hidden">
        {days.map((d) => {
          // Today's row says so in a pill where the day's name would be.
          const day = d.weekday === pos.today
            ? <span className="mr-1 inline-block rounded-full bg-on-surface px-2.5 align-middle text-body font-bold leading-6 text-surface">Today</span>
            : FULL_DAY[d.weekday];
          if (d.type === 'off') {
            return (
              <li key={d.day} className="flex min-h-12 items-center gap-3.5 px-4">
                <span className="flex w-8 shrink-0 items-center justify-center" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-outline" />
                </span>
                <span className="min-w-0 flex-1 text-body font-medium text-on-surface-variant">{day} · {d.label}</span>
              </li>
            );
          }
          const done = isDone(d);
          const away = done ? undefined : s.aside[d.weekday];
          const missed = !done && !away && d.type === 'session' && d.weekday < pos.today;
          return (
            <li key={d.day}>
              {/* Built like a drill in the session, as Train's week is. */}
              <Link href={href(d)} className="pressable flex items-center gap-3.5 px-4 py-2">
                <TickMark on={done} small />
                <span className="min-w-0 flex-1 py-2">
                  {done && <span className="sr-only">Done: </span>}
                  <span className="block text-title-sm font-semibold leading-snug text-on-surface">
                    {d.type === 'test' ? 'Test day' : d.session.name}
                  </span>
                  <span className="mt-0.5 block text-body font-medium text-on-surface-variant">
                    {day} · {d.type === 'test' ? 'Six tests · about 45 min' : `${KIND_LABELS[d.session.kind]} · ${minutes(d)} min`}
                    {missed ? ' · Missed' : ''}
                  </span>
                  {away && <span className="block text-body font-medium text-on-surface-variant">{away.row}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The way out of a year that's running, last in the adults' section. */
export function SpeedStop() {
  const s = useSpeed();
  const [asking, setAsking] = useState(false);
  if (!s.start || !s.pos || s.pos.state === 'finished') return null;
  return (
    <div>
      <button type="button" className="btn-ghost pressable w-full" onClick={() => setAsking(true)}>Stop Speed</button>
      <ConfirmSheet open={asking} title="Stop Speed?" confirmLabel="Stop Speed"
        body="Your Speed week goes away. Sessions you’ve done and your test results are kept, and you can start again any time."
        onCancel={() => setAsking(false)}
        onConfirm={() => { setAsking(false); s.save(null); window.scrollTo({ top: 0 }); }} />
    </div>
  );
}
