import Link from 'next/link';
import { COLUMN, DrillCard, FinishCard, FULL, H2, PageTop, SectionTop, SessionCard, TILE, TileWords } from '@/components/site/blocks';
import { FindTrainer } from '@/components/site/FindTrainer';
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
      <PageTop page="Players" title="Find your trainer"
        lead="Search for your private trainer and ask to join. Once they accept, the work they set for you shows up.">
        <FindTrainer />
        <p className="mt-4 px-1 text-[15px]"><b>Got a link from your trainer?</b> Open it. You&rsquo;ll go straight in without asking to join.</p>
      </PageTop>

      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={COLUMN}>
          <SectionTop tag="How it works" title="Know what to work on" />
          <ol className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-3">
            <li className={`${TILE} justify-between bg-site-accent text-site-ink`}>
              <SessionCard done={0} />
              <TileWords title="Your trainer sets it" ink>
                After you train together, they choose your drills and how much of each. Open your page and it&rsquo;s there.
              </TileWords>
            </li>
            <li className={`${TILE} justify-between bg-site-ink text-white`}>
              <DrillCard />
              <TileWords title="Watch it, do it">
                See how each drill goes and how much your trainer wants. Then go and do it.
              </TileWords>
            </li>
            <li className={`${TILE} justify-between bg-white text-site-ink`}>
              <FinishCard />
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
