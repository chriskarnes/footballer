import { Fragment } from 'react';
import type { Status } from '@/lib/progress';

/**
 * Where a player's week stands, in colour: green on track, amber one behind,
 * rose quiet or well behind. The same tones the admin's tags use, so a list
 * reads at a glance rather than dot by dot.
 */
export const STATUS_TONE: Record<Status, string> = {
  good: 'bg-[#DDF3E4] text-[#14532D] dark:bg-[#173B26] dark:text-[#B7EBC6]',
  warn: 'bg-[#FFF0C7] text-[#6B4A00] dark:bg-[#40310A] dark:text-[#FFDF8A]',
  bad: 'bg-[#FCE4EC] text-[#9B1C45] dark:bg-[#4A1F2D] dark:text-[#FFC2D4]',
};

/** A session in the week's grid: loud when it's done, quiet when it was missed. */
export const WEEK_TONE = {
  done: 'border-transparent bg-primary text-on-primary',
  missed: 'border-dashed border-outline text-on-surface-variant',
  todo: 'border-transparent bg-surface-container-high text-on-surface',
};

/** Can't train here: switched off, or free days over with nothing paying. The rose the player list uses. */
export function InactiveTag() {
  return (
    <span className="inline-block whitespace-nowrap rounded-full border border-[#E8A0B4] bg-[#FCE4EC] px-2 py-0.5 text-caption font-semibold text-[#9B1C45] dark:border-[#8E3A55] dark:bg-[#4A1F2D] dark:text-[#FFC2D4]">Inactive</span>
  );
}

/** Nothing set for them this week: the trainer's to fix, so grey, not a colour that asks for a nudge. */
const NONE = 'bg-surface-container-high text-on-surface-variant';

export function StatusTag({ status, children }: { status: Status | 'none'; children: React.ReactNode }) {
  // Words break only at a comma: "Missed 1 this week, 2 last week" goes onto
  // two lines on a narrow phone card, never mid-phrase, and never under Nudge.
  const body = typeof children === 'string'
    ? children.split(/(?<=,) /).map((part, i) => <Fragment key={i}>{i ? ' ' : ''}<span className="whitespace-nowrap">{part}</span></Fragment>)
    : <span className="whitespace-nowrap">{children}</span>;
  return <span className={`inline-block max-w-full rounded-large px-2.5 py-0.5 text-caption font-semibold ${status === 'none' ? NONE : STATUS_TONE[status]}`}>{body}</span>;
}
