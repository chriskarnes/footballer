import Link from 'next/link';
import {
  Check, COLUMN, FULL, GoldAsk, H1, H2, Hero, PriceSection, SectionTop, SessionCard, Tick, TILE, TileWords, WeekReport,
} from '@/components/site/blocks';
import { SiteVideo } from '@/components/site/SiteVideo';

export const metadata = {
  title: 'Train.futbol: keep your players training between sessions',
  description: 'For private soccer trainers. Give your players drills to do at home between sessions, and see who did them.',
};

/** What players work on. The strip says it three times so it never runs out on a wide screen. */
const SKILLS = ['Ball mastery', 'First touch', 'Weak foot', 'Passing', 'Finishing', '1v1 moves', 'Quick feet'];

/** Drills to choose from, and the ones chosen: the same three as the session beside them. */
const PICKS: [string, boolean][] = [
  ['Toe taps', true], ['Cone weave', false], ['Wall passes', true], ['Juggling', false],
  ['Turn and go', true], ['Finishing', false], ['Scissors', false],
];

/**
 * The front door, written to the private trainer who sees a player about once
 * a week. Loud type on blocks of navy and gold. The only pictures are two
 * real clips, one at the top and one beside "Why it works"; the three
 * cards and the closing block stay free of them.
 * No pictures of the trainer's side of the app, on purpose: the owner wants
 * trainers to meet it when they're in it.
 */
export default function SiteHome() {
  return (
    <>
      {/* ------------------------------------------------------------ hero */}
      <Hero aside={
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-site-deep">
          <SiteVideo src="/site/goal.mp4" poster="/site/goal-poster.jpg" label="A team works the ball through midfield and shoots" />
        </div>
      }>
        <h1 className={H1}>
          One session <br />a week. <br />
          <span className="text-site-accent">Training <br />all week.</span>
        </h1>
        <p className="mt-6 max-w-[27rem] text-[17px] leading-relaxed text-site-pale lg:text-[18px]">
          Give your players drills to do at home between sessions, and see who did them. For private soccer trainers.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/start" className="site-pill bg-site-accent text-site-ink hover:bg-white">Get started</Link>
          <Link href="/players" className="site-pill border border-white/40 text-white hover:bg-white/10">Find your trainer</Link>
        </div>
      </Hero>

      {/* ----------------------------------------------------------- strip */}
      <div aria-hidden className={`${FULL} overflow-hidden bg-site-accent py-3.5 sm:py-4`}>
        <p className="strip-slide site-loud flex w-max text-[20px] text-site-ink sm:text-[26px]">
          {[0, 1, 2].flatMap((n) => SKILLS.map((s) => (
            <span key={`${n}${s}`} className="flex items-center">{s}<i className="mx-6 size-2.5 rounded-full bg-site-ink sm:mx-9" /></span>
          )))}
        </p>
      </div>

      {/* ------------------------------------------------------------ week */}
      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={COLUMN}>
          <SectionTop tag="How it works" title="How a week goes">
            You already know what each player needs to work on. This is how they get to it before you see them again.
          </SectionTop>

          <ol className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-3">
            <li className={`${TILE} justify-between bg-white text-site-ink`}>
              <ul className="flex flex-wrap gap-2.5 pt-2">
                {PICKS.map(([name, picked]) => (
                  <li key={name} className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold ${picked ? 'bg-site-accent' : 'border border-site-ink/20 text-site-ink/70'}`}>
                    {picked && <Check />}{name}
                  </li>
                ))}
              </ul>
              <TileWords title="You pick the drills" ink>
                After you train them, choose two or three short sessions from the drills you already teach.
              </TileWords>
            </li>

            <li className={`${TILE} justify-between bg-site-ink text-white`}>
              <SessionCard />
              <TileWords title="They train at home">
                They open your page on their phone, watch each drill, do it and check it off.
              </TileWords>
            </li>

            <li className={`${TILE} justify-between bg-site-accent text-site-ink`}>
              <WeekReport />
              <TileWords title="You see who did" ink>
                See which days each player finished a session, before you train them again.
              </TileWords>
            </li>
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------- why */}
      <section className="grid items-center gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div>
          <span className="site-tag text-site-ink">Why it works</span>
          <h2 className={`${H2} mt-5 text-site-ink`}>Better on the days you don&rsquo;t see them</h2>
          <p className="mt-6 max-w-[32rem] text-[17px] leading-relaxed text-on-surface-variant sm:text-[18px]">
            In an hour with you, a player learns what to work on. How well it sticks depends on how much they touch the
            ball before the next one.
          </p>
          <ul className="mt-7 space-y-3.5 text-[16px] font-medium text-site-ink">
            {['Sessions take 15 to 30 minutes', 'Your own videos play right in the session', 'Nothing to install: they open a link'].map((t) => (
              <li key={t} className="flex items-center gap-3.5"><Tick />{t}</li>
            ))}
          </ul>
          <Link href="/trainers" className="site-pill mt-9 bg-site-ink text-white hover:bg-site-deep">More for trainers</Link>
        </div>
        <div className="relative">
          <div className="relative aspect-square overflow-hidden rounded-[28px] bg-site-pale md:max-lg:aspect-[4/3]">
            {/* From the moment he's on the ball; it loops from the start after that. */}
            <SiteVideo src="/site/session.mp4#t=2.7" poster="/site/session-ball-poster.jpg" position="50% 45%" label="Players working through an indoor training session" />
          </div>
          <div className="relative mx-4 -mt-12 rounded-[22px] sm:absolute sm:-bottom-6 sm:mx-0 sm:mt-0 bg-site-accent px-6 py-5 text-site-ink sm:left-8 sm:max-w-[80%]">
            <p className="site-loud text-[34px] sm:text-[42px]">30 to 90 min</p>
            <p className="mt-1 text-[15px] font-medium">more on the ball every week, from two or three sessions</p>
          </div>
        </div>
      </section>

      <PriceSection />
      <GoldAsk />
    </>
  );
}
