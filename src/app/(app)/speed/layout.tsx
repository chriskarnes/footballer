import { redirect } from 'next/navigation';
import { topViewport } from '@/lib/page-top';
import { speedOpen } from '@/lib/speed-gate';

export const generateViewport = () => topViewport('pale');

/**
 * Speed & Stamina is an extra a trainer can turn on for their players (0019),
 * off until they do (0048). With it off there's no Speed tab, so an old link or
 * a calendar event lands on Train instead. Nothing of theirs is deleted. A
 * trainer can always open it, to see what they'd be turning on.
 */
export default async function SpeedLayout({ children }: { children: React.ReactNode }) {
  if (!(await speedOpen())) redirect('/');
  return children;
}
