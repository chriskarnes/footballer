import Link from 'next/link';
import { COLUMN, FULL, H1, H2, Hero, SectionTop, SessionCard, TILE, TileWords, WeekReport } from '@/components/site/blocks';
import { FindTrainer } from '@/components/site/FindTrainer';
import { SiteVideo } from '@/components/site/SiteVideo';
import { selfServeHref } from '@/lib/root-link';

export const metadata = {
  title: 'For players · Train.futbol',
  description: 'Find your private soccer trainer and get the drills they picked for you to do at home between sessions.',
};

/**
 * For players and parents. Most arrive with a link from their trainer and never
 * see this; it's for the ones who heard the name and typed it in.
 */
// Built once, and again at most hourly: the "No trainer?" link below comes
// and goes with the self-serve space, and nothing else here changes.
export const revalidate = 3600;

export default async function PlayersPage() {
  // The self-serve space (0030), shown only once it's open to everyone.
  const own = await selfServeHref();
  return (
    <>
      <Hero aside={
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-site-deep">
          <SiteVideo src="/site/match.mp4" poster="/site/match-poster.jpg" label="A player scores and runs off to celebrate with the team" />
        </div>
      }>
        <h1 className={H1}>
          Find your <br /><span className="text-site-accent">trainer.</span>
        </h1>
        <p className="mt-6 max-w-[29rem] text-[17px] leading-relaxed text-site-pale lg:text-[18px]">
          Find your private trainer&rsquo;s page and ask to join. Once they accept, the drills they pick for you show up.
        </p>
        <div className="mt-7 max-w-[34rem]">
          <FindTrainer />
          <p className="mt-5 text-[15px] leading-relaxed text-site-pale">
            <b className="text-white">Got a link from your trainer?</b> Open it. You&rsquo;ll go straight in without asking to join.
          </p>
        </div>
      </Hero>

      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={COLUMN}>
          <SectionTop tag="How it works" title="Get better between sessions">
            Your trainer&rsquo;s own drills, ready on your phone. Most sessions take 15 to 30 minutes.
          </SectionTop>
          <ol className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-3">
            <li className={`${TILE} justify-between bg-site-accent text-site-ink`}>
              <SessionCard done={0} />
              <TileWords title="Your trainer picks" ink>
                After you train together, they choose drills for the days ahead. Open your page and today&rsquo;s session is ready.
              </TileWords>
            </li>
            <li className={`${TILE} justify-between bg-site-ink text-white`}>
              <div className="rounded-[20px] bg-white p-5 text-site-ink sm:p-6">
                <span aria-hidden className="flex h-[132px] items-center justify-center rounded-[14px] bg-site-deep text-site-ink">
                  <span className="flex size-14 items-center justify-center rounded-full bg-site-accent">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 size-6"><path d="M7 4l13 8-13 8z" /></svg>
                  </span>
                </span>
                <p className="mt-4 text-[17px] font-semibold">Wall passes, two touch</p>
                <p className="text-[14.5px] text-site-ink/65">3 × 20 each foot</p>
              </div>
              <TileWords title="Watch it, do it">
                See how each drill goes and how many to do. Then go and do it.
              </TileWords>
            </li>
            <li className={`${TILE} justify-between bg-white text-site-ink`}>
              <div className="rounded-[20px] ring-1 ring-site-ink/10">
                <WeekReport title="Your week" rows={[['Sessions done', [0, 2, 5]]]} />
              </div>
              <TileWords title="Check it off" ink>
                Your trainer sees which days you trained. Next time, you start from what you practiced.
              </TileWords>
            </li>
          </ol>
        </div>
      </section>

      <section className="pt-20 sm:pt-28">
        <div className="rounded-[28px] bg-site-accent px-7 py-10 text-site-ink sm:px-12 sm:py-14">
          <h2 className={H2}>Trainer not here yet?</h2>
          <p className="mt-4 max-w-[34rem] text-[17px] font-medium leading-relaxed">
            We&rsquo;re new, so there aren&rsquo;t many trainers here yet. If you work with a private trainer, send them this site.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/trainers" className="site-pill bg-site-ink text-white hover:bg-site-deep">I&rsquo;m a trainer</Link>
            {own && <a href={own} className="site-pill border border-site-ink/50 hover:bg-white/40">Train on your own</a>}
          </div>
        </div>
      </section>
    </>
  );
}
