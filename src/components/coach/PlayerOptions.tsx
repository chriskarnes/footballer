'use client';
import { useSettings } from './SettingsForm';

/** Switched on from off, players may add this many sessions a week. */
const EXTRAS_ON = 2;

/**
 * What players may do on their own: browse the academy's library, add
 * extra sessions when they have time (built by rules from their own
 * settings), and have the Speed library, which is off unless the trainer
 * turns it on. Saved by the Settings page's one Save (<SettingsForm>).
 *
 * Extra sessions are one switch. The number behind it (1 to 3 a week, from
 * when it was a choice) is kept as saved while the switch stays on; turning
 * it on from off sets EXTRAS_ON.
 */
export function PlayerOptions() {
  const { values: { library, extras, speed }, set } = useSettings();
  const setLibrary = (on: boolean) => set({ library: on });
  const setExtras = (on: boolean) => set({ extras: on ? EXTRAS_ON : 0 });
  const setSpeed = (on: boolean) => set({ speed: on });

  return (
    <div className="card p-5">
      {/* Under the page's "Players can" label, so each switch finishes the sentence. */}
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Browse your library</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {library ? 'Every program and drill, in their Library tab.' : 'They see only what you set them.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={library}
               onChange={(e) => setLibrary(e.target.checked)} />
      </label>

      <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Add extra sessions</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {extras
              ? `Up to ${extras} a week, once their set sessions are done.`
              : 'They stick to the week you set.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={extras > 0}
               onChange={(e) => setExtras(e.target.checked)} />
      </label>

      <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Use the Speed library</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {speed
              ? 'Sprint, jump and strength sessions, in their own Speed tab. It steps aside on days with your sessions, practice or a game.'
              : 'Optional sprint, jump and strength sessions, on top of what you set. Off, players don’t see it.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={speed}
               onChange={(e) => setSpeed(e.target.checked)} />
      </label>
      {/* Outside the label, so it isn't the switch. In its own tab: this page
          may have changes not saved yet. */}
      <a href="/speed" target="_blank" rel="noopener"
         className="mt-1 inline-flex min-h-11 items-center text-body-sm font-semibold text-on-surface underline underline-offset-4">
        See what’s in it<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
