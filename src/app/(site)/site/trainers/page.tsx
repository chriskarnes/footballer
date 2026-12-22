import Link from 'next/link';
import {
  COLUMN, FULL, GoldAsk, H1, H2, Hero, PriceSection, SectionTop, TileWords,
} from '@/components/site/blocks';
import { SiteVideo } from '@/components/site/SiteVideo';

export const metadata = {
  title: 'For trainers · Train.futbol',
  description: 'For private soccer trainers. Give your players drills to do at home between sessions, and see who did them. Free for trainers when families pay: $10 a month per player.',
};

const TILE = 'flex flex-col justify-between rounded-[28px] p-7 sm:p-8';

/** Made-up drills and players, for the pictures. */
const DRILLS = [['Wall passes, two touch', '3 × 20 each foot'], ['Turn and go', '3 × 8 each way'], ['Weak foot finishing', '3 × 10']];
const STANDING = [['Leo', 'On track', 'bg-site-accent'], ['Maya', 'Missed a session', 'bg-site-ink/10'], ['Sam', 'No training in a week', 'bg-site-ink/10']];

/**
 * For trainers: what it is in their own terms, what it costs, and how to
 * start. Written for independent trainers whose players come from different
 * teams, not for clubs: no "academy", "club", "staff" or "squad". An academy
 * is "your page", its players are "your players". Nothing here sells messaging
 * players: the owner wants it to be about what they did, not contacting them.
 */
export default function TrainersPage() {
  return (
    <>
      <Hero aside={
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-site-deep lg:aspect-[1.12]">
          {/* From the moment he's on the ball; it loops from the start after that. */}
          <SiteVideo src="/site/session.mp4#t=2.7" poster="/site/session-ball-poster.jpg" position="50% 45%" label="Young players working through ball drills at an indoor training session" />
        </div>
      }>
        <h1 className={H1}>
          Your players, <br />training <br />
          <span className="text-site-accent">between <br />sessions.</span>
        </h1>
        <p className="mt-6 max-w-[27rem] text-[17px] leading-relaxed text-site-pale lg:text-[18px]">
          You see each player about once a week. The ones who improve are the ones who get touches on the other days.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/start" className="site-pill bg-site-accent text-site-ink hover:bg-white">Get started</Link>
          <a href="#pricing" className="site-pill border border-white/40 text-white hover:bg-white/10">See pricing</a>
        </div>
      </Hero>

      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={COLUMN}>
          <SectionTop tag="What you get" title="Your training goes home with them">
            Built for trainers who work with their own players, one at a time or in small groups.
          </SectionTop>

          <ul className="mt-10 grid gap-5 sm:mt-14 md:grid-cols-2 lg:grid-cols-6">
            <li className={`${TILE} bg-white text-site-ink lg:col-span-3`}>
              <ul className="space-y-2.5">
                {DRILLS.map(([name, amount]) => (
                  <li key={name} className="flex items-center gap-4 rounded-[18px] bg-site-paper p-3">
                    <span aria-hidden className="flex h-14 w-[76px] shrink-0 items-center justify-center rounded-[12px] bg-site-ink text-site-accent">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="size-5"><path d="M7 4l13 8-13 8z" /></svg>
                    </span>
                    <span>
                      <span className="block text-[15px] font-semibold leading-snug">{name}</span>
                      <span className="block text-[13.5px] text-site-ink/65">{amount}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <TileWords title="Your drills" ink>
                Build sessions from the drills you already teach. Set the reps and the time, and add a video if you have it.
              </TileWords>
            </li>

            <li className={`${TILE} bg-site-ink text-white lg:col-span-3`}>
              <ul className="divide-y divide-site-ink/10 rounded-[20px] bg-white px-5 py-2 text-site-ink sm:px-6">
                {STANDING.map(([name, where, tint]) => (
                  <li key={name} className="flex min-h-[68px] items-center justify-between gap-3">
                    <span className="text-[16px] font-semibold">{name}</span>
                    <span className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold ${tint}`}>{where}</span>
                  </li>
                ))}
              </ul>
              <TileWords title="Who trained this week">
                Each player&rsquo;s week is on one line. Check it before you see them next.
              </TileWords>
            </li>

            <li className={`${TILE} bg-white text-site-ink lg:col-span-2`}>
              <p className="flex items-baseline gap-3"><span className="site-loud text-[66px] !leading-[.95]">2–3</span><span className="text-[15px] font-medium">short sessions a week</span></p>
              <TileWords title="Their week" ink>
                After you train them, pick what they do next. Players check off each session when they finish.
              </TileWords>
            </li>

            <li className={`${TILE} bg-white text-site-ink lg:col-span-2`}>
              <ul className="flex flex-wrap gap-2.5">
                {['Tuesday group', 'Leo', 'Finishing group', 'Maya'].map((g) => (
                  <li key={g} className="inline-flex min-h-10 items-center rounded-full border border-site-ink/20 px-4 text-[14.5px] font-semibold">{g}</li>
                ))}
              </ul>
              <TileWords title="Groups or one-on-one" ink>
                A player can be in more than one group and still gets their own week.
              </TileWords>
            </li>

            <li className={`${TILE} bg-site-accent text-site-ink md:max-lg:col-span-2 lg:col-span-2`}>
              <p className="w-fit max-w-full rounded-full bg-white px-5 py-3 text-[15.5px] font-semibold [overflow-wrap:anywhere]">yourname.train.futbol</p>
              <TileWords title="Your own page" ink>
                It has your name and your colors. Players join from one link, with nothing to install.
              </TileWords>
            </li>
          </ul>
        </div>
      </section>

      <PriceSection onWhite />

      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={`${COLUMN} grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
          <div>
            <span className="site-tag text-site-ink">Questions</span>
            <h2 className={`${H2} mt-5 text-site-ink`}>Good to know</h2>
          </div>
          <dl className="divide-y divide-site-ink/10 rounded-[28px] bg-white px-7 py-3 sm:px-9">
            <Faq q="I only have a few drills. Is that enough?">
              Yes. Three or four sessions you already run are enough to start. You can add more later, and we&rsquo;re around if you get stuck.
            </Faq>
            <Faq q="My drills are already on YouTube.">
              Good. Paste the link and the video plays inside the session. If you want to film new ones, your phone held sideways is good enough.
            </Faq>
            <Faq q="Can I introduce myself to players first?">
              Yes. Make your first session an introduction: a short video of you, what you&rsquo;ll work on over the next few weeks, and one easy drill.
            </Faq>
            <Faq q="Who sees what?">
              You see all your players&rsquo; training. So does anyone you add to help you. Players see only their own training and the notes you send them. Other trainers and your players&rsquo; clubs see nothing.
            </Faq>
            <Faq q="Can I just sign up now?">
              Not yet. We set up each trainer by hand for now. Tell us how you train and we&rsquo;ll email you within a day or two.
            </Faq>
          </dl>
        </div>
      </section>

      <GoldAsk>
        We set up your page. You add your first session and send your players the link, and they have drills to do before you see them next.
      </GoldAsk>
    </>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="py-6">
      <dt className="text-[17px] font-semibold text-site-ink">{q}</dt>
      <dd className="mt-2 text-[16px] leading-relaxed text-on-surface-variant">{children}</dd>
    </div>
  );
}
