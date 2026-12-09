'use client';
import { Chip } from '@/components/Chip';
import { useSettings } from './SettingsForm';

/**
 * What players may do on their own: browse the academy's library, add a
 * session when they have time (built by rules from their own settings), and
 * have Speed & Stamina, which is on unless the trainer turns it off. Saved
 * by the Settings page's one Save (<SettingsForm>).
 */
export function PlayerOptions() {
  const { values: { library, extras, speed }, set } = useSettings();
  const setLibrary = (on: boolean) => set({ library: on });
  const setExtras = (n: number) => set({ extras: n });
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

      <div className="mt-5">
        <div className="text-body font-bold text-on-surface">Add a session when they have time</div>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Extra sessions a week">
          {[0, 1, 2, 3].map((n) => <Chip key={n} on={extras === n} onClick={() => setExtras(n)}>{n ? `${n} a week` : 'Off'}</Chip>)}
        </div>
        <p className="mt-2 text-body-sm leading-snug text-on-surface-variant">
          {extras
            ? 'Only after their set sessions are done.'
            : 'Players stick to the week you set.'}
        </p>
      </div>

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
