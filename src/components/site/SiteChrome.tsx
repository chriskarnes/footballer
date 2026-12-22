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
      <div className="site-dark bg-site-ink">
        <header className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-5 py-4 sm:grid-cols-[1fr_auto_1fr] sm:px-8">
          <Link href={home} className="site-loud justify-self-start text-[25px] text-white">
            Train<span className="text-site-accent">.futbol</span>
          </Link>
          <nav aria-label="Pages" className="hidden gap-8 text-[14px] font-medium text-white/80 sm:flex">
            <Link href="/trainers" className="inline-flex min-h-11 items-center hover:text-white">Trainers</Link>
            <Link href="/players" className="inline-flex min-h-11 items-center hover:text-white">Players</Link>
            <Link href="/trainers#pricing" className="inline-flex min-h-11 items-center hover:text-white">Pricing</Link>
          </nav>
          <Link href="/start" className="site-pill justify-self-end bg-white text-site-ink hover:bg-site-pale">Get started</Link>
        </header>
      </div>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 sm:px-8">{children}</main>
      <footer className="site-dark mt-24 border-t border-white/10 bg-site-ink text-site-pale">
        <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-col justify-between gap-10 sm:flex-row">
            <p className="max-w-[22rem] text-[16px] leading-relaxed">Drills from your private trainer, for the days between sessions.</p>
            <div className="grid grid-cols-2 gap-x-16 text-[15px] font-medium text-white">
              {[['/trainers', 'Trainers'], ['/privacy', 'Privacy'], ['/players', 'Players'], ['/terms', 'Terms'], ['/start', 'Get started']].map(([to, name]) => (
                <Link key={to} href={to} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{name}</Link>
              ))}
            </div>
          </div>
          {/* The name once more. Said in the header already, so not read out twice. */}
          <p aria-hidden className="site-loud mt-10 whitespace-nowrap text-[34px] text-white sm:text-[40px] sm:mt-14">
            Train<span className="text-site-accent">.futbol</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
