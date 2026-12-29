import { Suspense } from 'react';
import { LeaveGuard } from '@/components/coach/LeaveGuard';
import { ListPlace } from '@/components/coach/ListPlace';
import { topViewport } from '@/lib/page-top';

/** The browser bar's colour: it matches the top of these pages. */
export const generateViewport = () => topViewport('chrome');

export default function Layout({ children }: { children: React.ReactNode }) {
  // Asks before leaving a page with something changed and not saved.
  return <>{children}<LeaveGuard /><Suspense><ListPlace /></Suspense></>;
}
