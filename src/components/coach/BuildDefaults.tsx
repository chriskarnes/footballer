'use client';
import { Chip } from '@/components/Chip';
import { MINUTE_CHOICES } from '@/lib/week-builder';
import { useSettings } from './SettingsForm';

// How much of the month's AI has to be used before the meter shows.
const AI_NEAR = 0.8;

/**
 * The academy's defaults for built weeks: how much every player trains
 * unless set on their own page, and whether drills level up (for every
 * player: it isn't set per player). How much AI
 * the academy has used this month shows only when it's nearly gone: before
 * that it's a number a trainer has nothing to do about. Saved by the
 * Settings page's one Save (<SettingsForm>).
 */
export function BuildDefaults({ ai }: { ai: { used: number; limit: number; on: boolean } | null }) {
  const { values: { sessions, minutes, progress }, set } = useSettings();
  const setSessions = (n: number) => set({ sessions: n });
  const setMinutes = (n: number) => set({ minutes: n });
  const setProgress = (on: boolean) => set({ progress: on });

  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="h-card">Built weeks</div>
        <span className="text-body text-on-surface-variant">{sessions * minutes} min a week</span>
      </div>
      <p className="mt-1 text-body leading-snug text-on-surface-variant">For every player, unless you change it on their page.</p>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <button type="button" className="icon-btn" aria-label="Fewer sessions" disabled={sessions <= 1} onClick={() => setSessions(sessions - 1)}>−</button>
          <span className="min-w-[7.5rem] text-center text-body-lg font-bold text-on-surface">{sessions} {sessions === 1 ? 'session' : 'sessions'} a week</span>
          <button type="button" className="icon-btn" aria-label="More sessions" disabled={sessions >= 7} onClick={() => setSessions(sessions + 1)}>+</button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Minutes per session">
          {MINUTE_CHOICES.map((m) => <Chip key={m} on={minutes === m} onClick={() => setMinutes(m)}>{m} min</Chip>)}
        </div>
      </div>

      <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body font-bold text-on-surface">Level up week to week</span>
          <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
            {progress
              ? 'Drills a player handles go up a level each week, with a lighter week every fourth.'
              : 'Every drill stays at its own amount. You set levels yourself.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-current" checked={progress}
               onChange={(e) => setProgress(e.target.checked)} />
      </label>

      {ai?.on && ai.limit > 0 && ai.used >= ai.limit * AI_NEAR && (
        <div className="mt-5 border-t border-outline-variant pt-4">
          <div className="flex items-baseline justify-between gap-3 text-body">
            <span className="font-bold text-on-surface">AI this month</span>
            <span className="text-on-surface-variant">{ai.used} of {ai.limit}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-container-highest" aria-hidden>
            <div className="h-full rounded-full bg-on-surface" style={{ width: `${Math.min(100, (ai.used / ai.limit) * 100)}%` }} />
          </div>
          <p className="mt-2 text-body-sm leading-snug text-on-surface-variant">
            Builds and suggestions. Past the limit, weeks are still built, just without AI.
          </p>
        </div>
      )}
    </div>
  );
}
