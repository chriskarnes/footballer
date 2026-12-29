'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * Where a trainer left each list: which group Players was narrowed to, what
 * they'd searched for in Drills. The way back from a page under it goes
 * there, not to the list from the top. Kept for this tab only.
 */
const KEEP = ['group', 'unset', 'q', 'focus'];
/** Each list's address, and the list its pages go back to. This week is Players' other view. */
const LISTS: Record<string, string> = {
  '/coach': '/coach', '/coach/week': '/coach',
  '/coach/content': '/coach/content', '/coach/sessions': '/coach/sessions', '/coach/drills': '/coach/drills',
};
const key = (list: string) => `list-place:${list}`;

/** Notes the list being looked at, as its filters change. One, in the trainer layout. */
export function ListPlace() {
  const path = usePathname();
  const params = useSearchParams();
  const query = KEEP.flatMap((k) => (params.get(k) ? [`${k}=${encodeURIComponent(params.get(k)!)}`] : [])).join('&');
  useEffect(() => {
    const list = LISTS[path];
    // Storage can be switched off: the way back is then the plain list.
    if (list) try { sessionStorage.setItem(key(list), query ? `${path}?${query}` : path); } catch {}
  }, [path, query]);
  return null;
}

/** A link to a list, as it was left. Any other page is linked as it's given. */
export function BackToList({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const [to, setTo] = useState(href);
  useEffect(() => {
    let at: string | null = null;
    try { at = sessionStorage.getItem(key(href)); } catch {}
    setTo(at && LISTS[at.split('?')[0]] === href ? at : href);
  }, [href]);
  return <Link href={to} className={className}>{children}</Link>;
}
