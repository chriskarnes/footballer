'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { autoStart } from '@/lib/speed-year';
import { useYearStart } from '@/lib/use-year-start';
import { haptic } from '@/lib/haptics';
import { SpeedIcon, SpeedSheet } from './SpeedSheet';

/**
 * Speed, offered as what it is: a program of its own that has to be started,
 * not the next thing their trainer set. It had been a big "Get faster" button
 * in Start's place, the same size and colour, saying neither.
 *
 * Not started: an outlined button that opens a sheet saying what the program
 * is, with Start and Not now, so nothing starts by surprise. Started: the same
 * button goes straight to Speed. `onBrand` is for Train's band.
 */
export function SpeedInvite({ trainer, onBrand = false, className = '' }: {
  trainer: string | null; onBrand?: boolean; className?: string;
}) {
  const { start, ready, save } = useYearStart();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  // Outlined in its own ink (.btn-outline): white or black on the band,
  // whichever the band's colour takes, never a see-through white that turns
  // pink on a red band or brown on a yellow one.
  const look = `btn-outline flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-title font-bold ${
    onBrand ? 'text-on-surface-brand' : 'text-on-surface'} ${className}`;
  const inner = <><SpeedIcon className="h-5 w-5" />{start ? 'Go to Speed' : 'Try Speed'}</>;

  // Until the stored start is read, hold the button's place: it could be
  // either one.
  if (!ready) return <span aria-hidden className={`${look} invisible`}>{inner}</span>;
  if (start) return <Link href="/speed" className={look}>{inner}</Link>;

  const begin = () => {
    haptic('success');
    save(autoStart(new Date()));
    setOpen(false);
    router.push('/speed');
  };

  return (
    <>
      <button type="button" className={look} onClick={() => { haptic('tap'); setOpen(true); }}>{inner}</button>
      <SpeedSheet open={open} onClose={() => setOpen(false)} onStart={begin} trainer={{ name: trainer }} />
    </>
  );
}
