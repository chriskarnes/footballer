'use client';
import { useState, useTransition } from 'react';
import { addMySession } from '@/app/(app)/train/actions';
import { haptic } from '@/lib/haptics';
import { NO_SIGNAL } from '@/lib/plain-error';

/**
 * One more session, when their trainer allows it: a single button. While
 * there isn't one to be had, the reason stands in its place, not a dead button. `inBand` is the big
 * "Bonus session" in Train's band once the week is done.
 */
export function AddSession({ why, inBand = false }: { why: string | null; inBand?: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  if (why) {
    // Read on from "Extra session:", but "Monday" and "That’s" keep their capital.
    const line = /^(That|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)/.test(why) ? why : why[0].toLowerCase() + why.slice(1);
    return <p className="mt-4 text-center text-body font-medium text-on-surface-variant">Extra session: {line}</p>;
  }
  return (
    <div className="mt-4">
      <button type="button" disabled={pending}
              className={inBand ? 'btn-primary btn-on-brand btn-big pressable w-full'
                : 'btn-ghost pressable min-h-13 w-full text-body-lg font-bold disabled:opacity-50'}
              onClick={() => start(async () => {
                haptic('tap'); setErr('');
                try { const r = await addMySession(); if (r && !r.ok) setErr(r.error); }
                catch { setErr(NO_SIGNAL); }
              })}>
        {pending ? 'Building…' : inBand ? 'Extra session' : '+ Extra session'}
      </button>
      {err && (
        <p role="alert" className={`mt-2 text-center text-body font-medium ${inBand ? 'text-on-surface-brand-variant' : 'text-on-surface-variant'}`}>{err}</p>
      )}
    </div>
  );
}
