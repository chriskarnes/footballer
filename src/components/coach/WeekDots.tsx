import { Tick } from '@/components/TickMark';
import type { Progress, Status } from '@/lib/progress';

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SPOKEN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const STATUS_BG: Record<Status, string> = {
  good: 'bg-status-good', warn: 'bg-status-warn', bad: 'bg-status-bad',
};

/** `none`: nothing set for them this week, a grey dot. */
export function StatusDot({ status, className = '' }: { status: Status | 'none'; className?: string }) {
  return <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${status === 'none' ? 'bg-outline' : STATUS_BG[status]} ${className}`} />;
}

/**
 * M T W T F S S, once, over a column of <WeekDots>: each letter the width
 * of its dot and the same gap apart, so they line up. Today's is bold, over
 * the ringed dot. Hidden from screen readers, which hear each row's week as
 * one line.
 */
export function WeekLetters({ today }: { today?: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1.5">
      {DAY.map((d, i) => <span key={i} className={`w-4 text-center text-caption leading-none ${i === today ? 'font-extrabold text-on-surface' : 'font-semibold'}`}>{d}</span>)}
    </span>
  );
}

/**
 * The week at a glance, Monday to Sunday: filled, with a tick, for a day
 * they trained; a dashed ring for one that was set and missed; an empty ring
 * for the rest, and a line round today. Never red: the status beside it
 * carries that. A missed day is said aloud too.
 */
export function WeekDots({ week }: { week: Progress['week'] }) {
  const missedOn = (d: Progress['week'][number]) => d.planned > d.covered && !d.future && !d.today;
  // Read aloud as one line: the count, then any day planned and missed.
  const missed = week.map((d, i) => missedOn(d) ? SPOKEN[i] : null).filter(Boolean);
  const trained = week.filter((d) => d.done).length;
  const said = `This week: trained ${trained} ${trained === 1 ? 'day' : 'days'}`
    + (missed.length ? `, missed ${missed.join(', ')}` : '');
  return (
    <div role="img" aria-label={said} className="flex gap-1.5">
      {week.map((d) => (
        <span key={d.date} className={`flex h-4 w-4 items-center justify-center rounded-full
          ${d.done ? 'bg-primary text-on-primary' : missedOn(d) ? 'border-[1.5px] border-dashed border-on-surface-variant' : 'border-[1.5px] border-outline-variant'}
          ${d.today ? 'outline outline-[1.5px] outline-offset-2 outline-on-surface' : ''}`}>
          {!!d.done && <Tick className="h-2.5 w-2.5" />}
        </span>
      ))}
    </div>
  );
}
