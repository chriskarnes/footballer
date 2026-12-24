import Link from 'next/link';
import { SiteNav } from './SiteNav';
import { SITE_HOME } from '@/lib/site-home';

/**
 * The marketing site's frame: the floating navigation, then the page, then a
 * quiet footer. Every page starts behind the bar: Hero and PageTop reach up under it. Wider than the app (which is a phone column),
 * but each page still sets its own measure for text.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <div className="safe-x flex min-h-dvh flex-col overflow-x-clip">
      <SiteNav home={SITE_HOME} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 sm:px-8">{children}</main>
      <footer className="site-dark mt-24 border-t border-white/10 bg-site-ink text-site-pale">
        <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-col justify-between gap-10 sm:flex-row">
            <p className="max-w-[22rem] text-[16px] leading-relaxed">Drills from your private trainer, for the days between sessions.</p>
            <div className="grid grid-cols-2 gap-x-16 text-[15px] font-medium text-white">
              {[[SITE_HOME, 'Home'], ['/trainers', 'Trainers'], ['/privacy', 'Privacy'], ['/players', 'Players'], ['/terms', 'Terms'], ['/start', 'Get started']].map(([to, name]) => (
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
