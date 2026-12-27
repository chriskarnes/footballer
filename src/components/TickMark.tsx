/** A tick. `draw` draws it in, for the moment something gets done. */
export function Tick({ className, draw = false }: { className: string; draw?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor"
         strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path className={draw ? 'celebrate-tick' : undefined} d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/**
 * The round tick a drill or a session gets. Done, it fills in the academy's
 * colour, and the tick draws in when `draw` is set. Not yet done, it's a
 * ring: with a faint tick inside where a tap fills it (`here` makes it
 * breathe), and empty where it's only a mark (`small`, Train's week).
 */
export function TickMark({ on, here = false, draw = false, small = false }: { on: boolean; here?: boolean; draw?: boolean; small?: boolean }) {
  const size = small ? 'h-8 w-8' : 'h-11 w-11';
  return on ? (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-primary text-on-primary`}>
      <Tick className={small ? 'h-4 w-4' : 'h-5 w-5'} draw={draw} />
    </span>
  ) : (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full border-[2.5px] border-primary text-primary ${here ? 'tick-here' : ''}`}>
      {!small && <Tick className="h-5 w-5 opacity-25" />}
    </span>
  );
}
