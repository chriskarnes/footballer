import Link from 'next/link';

/**
 * The marketing site's frame: wordmark, two links and the one action, then
 * the page, then a quiet footer. Wider than the app (which is a phone column),
 * but each page still sets its own measure for text.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  // The site's home is / only on train.futbol itself; on localhost and
  // preview addresses / is the app, and the site's home is /site. Decided
  // when the site is built, not on each visit, so the pages can be static:
  // the production build is the one train.futbol serves.
  const home = process.env.VERCEL_ENV === 'production' ? '/' : '/site';
  return (
    <div className="safe-x flex min-h-dvh flex-col overflow-x-clip">
      {/* On the navy: every page opens dark (see SiteHero). */}
      <div className="site-dark bg-site-ink">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 pb-2 pt-6 sm:px-8">
          <Link href={home} className="font-brand text-[20px] tracking-brand-snug text-white">
            <span className="font-extrabold">Train</span><span className="font-medium text-site-accent">.futbol</span>
          </Link>
          <nav className="flex items-center gap-5 text-[14px] font-semibold text-white/85">
            <Link href="/trainers" className="hidden hover:text-white sm:inline">Trainers</Link>
            <Link href="/players" className="hidden hover:text-white sm:inline">Players</Link>
            <Link href="/start" className="inline-flex min-h-11 items-center rounded-full bg-site-accent px-4 text-[13.5px] font-extrabold text-site-ink">Get started</Link>
          </nav>
        </header>
      </div>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 sm:px-8">{children}</main>
      {/* And closes dark. */}
      <footer className="site-dark mt-24 bg-site-ink text-[13px] text-site-pale">
        <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span>Drills from your private trainer, for the days between sessions.</span>
            <span className="flex gap-5">
              <Link href="/trainers" className="font-semibold text-white">Trainers</Link>
              <Link href="/players" className="font-semibold text-white">Players</Link>
              <Link href="/start" className="font-semibold text-white">Get started</Link>
              <Link href="/privacy" className="font-semibold text-white">Privacy</Link>
              <Link href="/terms" className="font-semibold text-white">Terms</Link>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** A section heading: the line that says it, and no label over it. The one gold label is the hero's. */
export function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="max-w-[40rem]">
      <h2 className="font-brand text-[30px] font-extrabold leading-[1.06] tracking-brand-snug text-site-ink sm:text-[38px]">{title}</h2>
      {children && <p className="mt-3 text-[16px] leading-relaxed text-on-surface-variant">{children}</p>}
    </div>
  );
}

/** Things worth saying one after another: a plain list with thin lines, the name on the left where there's room. */
export function Rows({ children }: { children: React.ReactNode }) {
  return <dl className="mt-8 divide-y divide-outline-variant border-y border-outline-variant">{children}</dl>;
}

export function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="py-6 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-10">
      <dt className="text-[17px] font-bold leading-snug text-on-surface">{title}</dt>
      <dd className="mt-1.5 max-w-[38rem] text-[16px] leading-relaxed text-on-surface-variant sm:mt-0">{children}</dd>
    </div>
  );
}

/** One step of a numbered list. */
export function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 py-6">
      <span aria-hidden className="w-5 shrink-0 text-[17px] font-bold leading-snug text-site-mid">{n}.</span>
      <div className="sm:grid sm:flex-1 sm:grid-cols-[14rem_1fr] sm:gap-10">
        <h3 className="text-[17px] font-bold leading-snug text-on-surface">{title}</h3>
        <p className="mt-1.5 max-w-[38rem] text-[16px] leading-relaxed text-on-surface-variant sm:mt-0">{children}</p>
      </div>
    </li>
  );
}
