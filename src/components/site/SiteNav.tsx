'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * The site's navigation: a navy bar that floats over the page and stays put as
 * it scrolls, with the page you're on marked. On a phone the links open below
 * it. `home` comes from the server (lib/site-home), which knows the build.
 */
export function SiteNav({ home }: { home: string }) {
  // The pages are files under /site but are served at /trainers and so on, so
  // the built HTML and the browser disagree about the path. Without the prefix
  // they agree, and the mark is right from the first paint.
  const here = usePathname().replace(/^\/site(?=\/|$)/, '') || '/';
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [here]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const away = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', away); };
  }, [open]);

  const links = [
    { to: home, at: '/', name: 'Home' },
    { to: '/trainers', at: '/trainers', name: 'Trainers' },
    { to: '/players', at: '/players', name: 'Players' },
  ];

  return (
    <header ref={bar} className="site-dark sticky top-3 z-40 mx-auto mt-3 w-full max-w-7xl px-3 sm:px-8">
      <div className="relative flex h-16 items-center justify-between gap-3 rounded-full bg-site-deep pl-6 pr-2 shadow-[0_10px_30px_-12px_rgb(var(--site-ink-rgb)/.55)] ring-1 ring-white/15">
        <Link href={home} className="site-loud inline-flex min-h-11 items-center text-[25px] text-white">
          <span>Train<span className="text-site-accent">.futbol</span></span>
        </Link>

        <nav aria-label="Pages" className="absolute left-1/2 hidden -translate-x-1/2 gap-1 md:flex">
          {links.map(({ to, at, name }) => (
            <Link key={at} href={to} aria-current={here === at ? 'page' : undefined}
                  className="site-loud inline-flex min-h-11 items-center rounded-full px-5 text-[17px] !tracking-[.03em] text-white transition-colors hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-site-ink">
              {name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/start" className="site-pill !min-h-12 bg-site-accent text-site-ink hover:bg-white max-[359px]:hidden">Get started</Link>
          <button ref={button} type="button" aria-expanded={open} aria-controls="site-menu" aria-label="Menu" onClick={() => setOpen(!open)}
                  className="flex size-12 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 md:hidden">
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="size-6">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8.5h16M4 15.5h16" />}
            </svg>
          </button>
        </div>
      </div>

      <nav id="site-menu" aria-label="Menu" hidden={!open}
           className="absolute inset-x-3 top-[calc(100%+8px)] rounded-[28px] bg-site-deep p-3 shadow-[0_24px_50px_-16px_rgb(var(--site-ink-rgb)/.7)] ring-1 ring-white/15 sm:inset-x-8 md:!hidden">
        {[...links, { to: '/start', at: '/start', name: 'Get started' }].map(({ to, at, name }) => (
          <Link key={at} href={to} onClick={() => setOpen(false)} aria-current={here === at ? 'page' : undefined}
                className="site-loud flex min-h-[60px] items-center rounded-[18px] px-5 text-[28px] text-white hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-site-ink">
            {name}
          </Link>
        ))}
      </nav>
    </header>
  );
}
