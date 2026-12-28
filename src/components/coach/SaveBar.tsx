/**
 * The save button of a long builder, kept in view. A session's drill list or
 * a week's session list can be hundreds long, and Save was under the last of
 * them: putting a drill in meant scrolling the whole library to keep it.
 *
 * It sits where the button always was, at the end of the builder, and floats
 * at the bottom of the screen while the builder runs past it (sticky, so no
 * second copy of the button and nothing to measure). On a phone it
 * takes the tab bar's place. What's in it so far is said beside the button, and an
 * error from the save shows in the bar, where the press was.
 */
export function SaveBar({ summary, note, error, className = '', children }: {
  /** What the save holds so far: "5 drills · 32 min". */
  summary: React.ReactNode;
  /** A second, quieter line: who else the save changes. */
  note?: React.ReactNode;
  error?: string | null;
  /** Spacing only. Never wrap the bar in a box of its own: sticky floats
   *  only within its parent, so it has to be the builder's own child. */
  className?: string;
  /** The button. */
  children: React.ReactNode;
}) {
  return (
    <div className={`save-bar ${className}`}>
      {error && <p role="alert" className="px-1 pb-2 text-body font-semibold text-on-surface">{error}</p>}
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 pl-2">
          <p className="truncate text-body font-semibold text-on-surface">{summary}</p>
          {note && <p className="line-clamp-2 text-body-sm leading-snug text-on-surface-variant">{note}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
