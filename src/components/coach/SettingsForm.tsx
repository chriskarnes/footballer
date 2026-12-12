'use client';
import { createContext, useContext, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { saveDefaults, savePlayerOptions } from '@/app/coach/plan-actions';
import { setListed } from '@/app/coach/setup/actions';
import { offline } from '@/lib/plain-error';
import { useToast } from './Toast';
import { Listing } from './Setup';

/** Everything on Settings that Save saves. `listed` is null where the page doesn't show it. */
export type SettingsValues = {
  sessions: number; minutes: number; progress: boolean;
  library: boolean; extras: number; speed: boolean;
  listed: boolean | null;
};

type Form = {
  values: SettingsValues;
  set: (patch: Partial<SettingsValues>) => void;
  dirty: boolean; saving: boolean; error: string;
  save: () => void;
};

const Ctx = createContext<Form | null>(null);

export function useSettings(): Form {
  const f = useContext(Ctx);
  if (!f) throw new Error('useSettings outside <SettingsForm>');
  return f;
}

const DEFAULTS = ['sessions', 'minutes', 'progress'] as const;
const PLAYERS = ['library', 'extras', 'speed'] as const;

/**
 * The Settings page as one form with one Save. Each card used to have its
 * own Save that appeared only once something in it changed, so two could be
 * showing at once, and Find your trainer saved on tap with neither. Now the
 * cards only hold what's changed, and the Save in the header (always there,
 * off until there's something to save) saves all of it.
 */
export function SettingsForm({ initial, children }: { initial: SettingsValues; children: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(initial);
  // What's saved: the page as it loaded, then as each save goes through.
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState('');
  const [saving, start] = useTransition();
  const changed = (keys: readonly (keyof SettingsValues)[]) => keys.some((k) => values[k] !== saved[k]);
  const dirty = changed([...DEFAULTS, ...PLAYERS, 'listed']);

  const save = () => start(async () => {
    setError('');
    const next = { ...values };
    // One part at a time, each kept as saved when it goes through, so a
    // failure part way leaves Save on for only what didn't.
    const parts: [readonly (keyof SettingsValues)[], () => Promise<{ ok: boolean; error?: string }>][] = [
      [DEFAULTS, () => saveDefaults(next.sessions, next.minutes, next.progress)],
      [PLAYERS, () => savePlayerOptions(next.library, next.extras, next.speed)],
      [['listed'], () => setListed(!!next.listed)],
    ];
    for (const [keys, run] of parts) {
      if (!changed(keys)) continue;
      const r = await run().catch(offline);
      if (!r.ok) { setError(r.error ?? 'Couldn’t save that. Try again.'); router.refresh(); return; }
      setSaved((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, next[k]])) }));
    }
    toast('Saved.');
    router.refresh();
  });

  return (
    <Ctx.Provider value={{ values, set: (p) => setValues((v) => ({ ...v, ...p })), dirty, saving, error, save }}>
      {children}
    </Ctx.Provider>
  );
}

/** The one Save, for the page header. */
export function SaveSettings() {
  const { dirty, saving, save } = useSettings();
  return (
    <button type="button" disabled={!dirty || saving} onClick={save} className="btn-primary btn-sm pressable min-w-[5.5rem]">
      {saving ? 'Saving…' : 'Save'}
    </button>
  );
}

/** Why the last Save didn't go through, under the header. */
export function SettingsError() {
  const { error } = useSettings();
  return error ? <p role="alert" className="mt-2 text-body font-semibold text-on-surface">{error}</p> : null;
}

/** Find your trainer, on Settings: changed here, saved with the rest. */
export function ListedField() {
  const { values: { listed }, set } = useSettings();
  return <Listing on={!!listed} onChange={(on) => set({ listed: on })} />;
}

/**
 * The header, held at the top of the screen so Save is in reach from the
 * bottom of the page. A hairline under it once the page has scrolled under
 * it, and not before, where it would be a stray rule above the first section.
 */
export function SettingsBar({ children }: { children: React.ReactNode }) {
  const mark = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = mark.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div ref={mark} aria-hidden="true" className="-mb-px h-px" />
      <div className={`sticky top-0 z-20 -mx-5 -mt-2 border-b bg-[var(--app-canvas)] px-5 pb-3 pt-2 transition-colors lg:-mx-10 lg:-mt-4 lg:px-10 lg:pt-4 ${
        stuck ? 'border-outline-variant' : 'border-transparent'}`}>
        {children}
      </div>
    </>
  );
}
