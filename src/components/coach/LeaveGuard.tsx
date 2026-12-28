'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { hasUnsaved, useAnyUnsaved } from '@/lib/unsaved';

const here = () => window.location.pathname + window.location.search;

/**
 * "Leave without saving?", asked only while something on the page is changed
 * and not saved (lib/unsaved). One for the whole trainer area, so it covers
 * every way out: a link anywhere on the page or in the menu, the browser's
 * back button, and closing or reloading the tab (the browser's own words).
 *
 * Back can't be stopped, only noticed. So while there's something to lose
 * the page is in the history twice: the first Back lands on the same page,
 * nothing is lost, and it's asked here.
 */
export function LeaveGuard() {
  const router = useRouter();
  const unsaved = useAnyUnsaved();
  // What to do if they leave; null while nothing's being asked.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const twice = useRef<string | null>(null);
  const passing = useRef(false);

  const double = () => { window.history.pushState(null, '', window.location.href); twice.current = here(); };
  useEffect(() => { if (unsaved && twice.current !== here()) double(); }, [unsaved]);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (passing.current || !hasUnsaved() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const to = new URL(a.href, window.location.href);
      // A new app opens for mailto: and sms:, and a #place is still this page.
      if (!/^https?:$/.test(to.protocol) || (to.origin === window.location.origin && to.pathname + to.search === here())) return;
      e.preventDefault(); e.stopPropagation();
      // The same link, pressed again, so it goes the way it always does.
      setLeave(() => () => a.click());
    };
    const back = () => {
      if (!twice.current) return;
      const same = twice.current === here();
      twice.current = null;
      if (!same) return;
      // Saved since: the second copy is only in the way, so go on past it.
      if (!hasUnsaved()) { window.history.back(); return; }
      // Only one page in this tab: nothing behind it to go back to.
      setLeave(() => () => { if (window.history.length > 2) window.history.back(); else router.push('/coach'); });
    };
    const close = (e: BeforeUnloadEvent) => { if (!passing.current && hasUnsaved()) e.preventDefault(); };
    // On the window, going down: before the link's own handler.
    window.addEventListener('click', click, true);
    window.addEventListener('popstate', back);
    window.addEventListener('beforeunload', close);
    return () => {
      window.removeEventListener('click', click, true);
      window.removeEventListener('popstate', back);
      window.removeEventListener('beforeunload', close);
    };
  }, [router]);

  return (
    <ConfirmSheet open={!!leave} title="Leave without saving?" body="What you changed on this page isn’t saved yet."
      cancelLabel="Keep editing" confirmLabel="Leave"
      onCancel={() => {
        setLeave(null);
        // After Back, one copy is used up: put it back for the next one.
        if (!twice.current && hasUnsaved()) double();
      }}
      onConfirm={() => {
        const go = leave;
        setLeave(null);
        passing.current = true;
        // Long enough to be gone; if the page is somehow still here, guard it again.
        setTimeout(() => { passing.current = false; }, 3000);
        go?.();
      }} />
  );
}
