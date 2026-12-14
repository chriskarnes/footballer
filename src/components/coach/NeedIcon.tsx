/**
 * What a Needs you row is about, at a glance: a glyph in a circle of the
 * academy's own tint, so the card reads as a short list of kinds of thing
 * (someone asking, a program ending, players to nudge) before a word of it
 * is read. Decoration only: the row's words say all of it.
 */
const GLYPHS = {
  // A flag: something finishing.
  ending: 'M5 21V4M5 4h11l-2 4 2 4H5',
  // A calendar with nothing on it: a player given nothing this week.
  unset: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  // A person with a plus: someone asking to join.
  join: 'M3 20v-1a5 5 0 0 1 10 0v1M8 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM18 8v6M15 11h6',
  // A hand-bell: players to nudge.
  nudge: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 21h4',
} as const;

export type NeedKind = keyof typeof GLYPHS;

export function NeedIcon({ kind }: { kind: NeedKind }) {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
        <path d={GLYPHS[kind]} />
      </svg>
    </span>
  );
}
