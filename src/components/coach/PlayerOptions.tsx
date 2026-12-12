'use client';
import { useSettings } from './SettingsForm';

/** Switched on from off, players may add this many sessions a week. */
const EXTRAS_ON = 2;

/**
 * What players may do on their own: browse the academy's library, add
 * extra sessions when they have time (built by rules from their own
 * settings), and have Speed & Stamina, which is on unless the trainer turns
 * it off. Saved by the Settings page's one Save (<SettingsForm>).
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
      <div className="h-card">Players can</div>

      <label className="mt-4 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Browse your library</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {library ? 'Every program and drill, in their Library tab. They can run any of them.' : 'They see only what you set them.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-current" checked={library}
               onChange={(e) => setLibrary(e.target.checked)} />
      </label>

      <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Let players add extra sessions</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {extras
              ? `Up to ${extras} a week, once their set sessions are done.`
              : 'They stick to the week you set.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-current" checked={extras > 0}
               onChange={(e) => setExtras(e.target.checked)} />
      </label>

      <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Do Speed</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {speed
              ? 'A year of sprint, jump and strength sessions, in their Speed tab.'
              : 'No Speed tab. Anything they’ve done there is kept if you turn it back on.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-current" checked={speed}
               onChange={(e) => setSpeed(e.target.checked)} />
      </label>

    </div>
  );
}
