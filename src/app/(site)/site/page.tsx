import Link from 'next/link';
import {
  Check, COLUMN, FULL, GoldAsk, H2, Hero, PriceSection, SectionTop, SessionCard, Tick, TILE, TileWords, WeekReport,
} from '@/components/site/blocks';
import { SiteVideo } from '@/components/site/SiteVideo';

/** The phone's bar above the page matches the navy it opens on. */
export const viewport = { themeColor: '#091C41' };

export const metadata = {
  title: 'Train.futbol: keep your players training between sessions',
  description: 'For private soccer trainers. Decide what each player works on between sessions and how much, get it to them, and see who did it.',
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
        <h1 className="site-loud text-[clamp(52px,16vw,72px)] text-white md:text-[7.4vw] lg:text-[clamp(72px,7vw,92px)]">
          One session <br />a week. <br />
          <span className="text-site-accent">Training <br />all week.</span>
        </h1>
        <p className="mt-6 max-w-[27rem] text-[17px] leading-relaxed text-site-pale lg:text-[18px]">
          You decide what each player works on and how much. Train.futbol gets it to them, and shows you who did it. For private soccer trainers.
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
          <SectionTop tag="How it works" title="How a week goes" />

          <ol className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-3">
            <li className={`${TILE} justify-between bg-white text-site-ink`}>
              <ul className="flex flex-wrap gap-2.5 pt-2">
                {PICKS.map(([name, picked]) => (
                  <li key={name} className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold ${picked ? 'border-2 border-site-ink bg-site-pale' : 'border border-site-ink/20 text-site-ink/70'}`}>
                    {picked && <Check />}{name}
                  </li>
                ))}
              </ul>
              <TileWords title="You set the work" ink>
                After you train them, pick from the drills you already teach and say how much of each.
              </TileWords>
            </li>

            <li className={`${TILE} justify-between bg-site-ink text-white`}>
              <SessionCard />
              <TileWords title="They train at home">
                It&rsquo;s on their phone, just how you set it. They watch each drill, do it and check it off.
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
          <h2 className={`${H2} mt-5 text-site-ink`}>You say it once. They have it all week.</h2>
          <p className="mt-6 max-w-[32rem] text-[17px] leading-relaxed text-on-surface-variant sm:text-[18px]">
            You already tell your players what to work on at home. Here it goes home with them: your drills, the amount
            you asked for, and a video of how to do it. Nobody has to remember what you said.
          </p>
          <ul className="mt-7 space-y-3.5 text-[16px] font-medium text-site-ink">
            {['Set it for one player or a whole group', 'Your own videos play right in the session', 'Nothing to install: they open a link'].map((t) => (
              <li key={t} className="flex items-center gap-3.5"><Tick />{t}</li>
            ))}
          </ul>
          <Link href="/trainers" className="site-pill mt-9 bg-site-ink text-white hover:bg-site-deep">More for trainers</Link>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-site-pale">
          {/* Opens as he plays the pass, matching the poster; it loops from the start after that. */}
          <SiteVideo src="/site/drive.mp4#t=0.5" poster="/site/drive-poster.jpg" label="A young player passes, gets the ball back, drives forward and shoots at indoor training" />
        </div>
      </section>

      <PriceSection />
      <GoldAsk />
    </>
  );
}
