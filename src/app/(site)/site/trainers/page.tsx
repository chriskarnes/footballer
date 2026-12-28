import Link from 'next/link';
import {
  Check, COLUMN, FULL, GoldAsk, H2, PageTop, PriceSection, SectionTop, TileWords,
} from '@/components/site/blocks';
import { PhoneScreen } from '@/components/site/PhoneScreen';

export const metadata = {
  title: 'For trainers · Train.futbol',
  description: 'For private soccer trainers. Decide what each player works on between sessions and how much, get it to them, and see who did it. Free for trainers when families pay: $10 a month per player.',
};

const TILE = 'flex flex-col justify-between rounded-[28px] p-7 sm:p-8';

/** Made-up drills and players, for the pictures. */
const DRILLS = [['Wall passes, two touch', '3 × 20 each foot'], ['Turn and go', '3 × 8 each way'], ['Weak foot finishing', '3 × 10']];
const STANDING: [string, string, string, number[]][] = [
  ['Leo', 'On track', 'bg-status-good', [0, 2, 5]], ['Maya', 'Missed a session', 'bg-status-warn', [1]], ['Sam', 'No training in a week', 'bg-status-bad', []],
];
/** The same screen for three trainers: only the colors and the work differ. */
const PHONES = [
  { primary: '#6E1A37', accent: '#8EC5EC', session: 'Weak foot', drills: 4, done: [1], missed: [3], today: 4,
    rows: [{ name: 'Wall passes', day: 'Tuesday', done: true }, { name: 'Weak foot', day: 'Today', done: false }] },
  { primary: '#091C41', accent: '#FCC53F', session: 'First touch', drills: 5, done: [0, 2], today: 3,
    rows: [{ name: 'Ball mastery', day: 'Wednesday', done: true }, { name: 'First touch', day: 'Today', done: false }] },
  { primary: '#EA580C', accent: '#111111', session: '1v1 moves', drills: 6, done: [0, 1, 3], today: 5,
    rows: [{ name: 'Finishing', day: 'Thursday', done: true }, { name: '1v1 moves', day: 'Today', done: false }] },
];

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
      <PageTop page="Trainers" title="Your training, in their hands">
        <p>
          You know what each player needs and how much of it. Set it here after you train them, and it&rsquo;s on their
          phone for the days you don&rsquo;t see them.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/start" className="site-pill bg-site-ink text-white hover:bg-site-deep">Get started</Link>
          <a href="#pricing" className="site-pill border border-site-ink/50 hover:bg-white/50">See pricing</a>
        </div>
      </PageTop>

      <section className={`${FULL} bg-site-paper py-20 sm:py-28`}>
        <div className={COLUMN}>
          <SectionTop tag="What you get" title="You set it. They get it." />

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
                Build sessions from the drills you already teach. Say how much of each, and add a video if you have it.
              </TileWords>
            </li>

            <li className={`${TILE} bg-site-ink text-white lg:col-span-3`}>
              <ul className="divide-y divide-site-ink/10 rounded-[20px] bg-white px-5 py-2 text-site-ink sm:px-6">
                {STANDING.map(([name, where, dot, days]) => (
                  <li key={name} className="flex min-h-[72px] flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
                    <span>
                      <span className="block text-[16px] font-semibold">{name}</span>
                      <span className="flex items-center gap-2 whitespace-nowrap text-[13.5px] font-medium text-site-ink/75"><i aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />{where}</span>
                    </span>
                    <span aria-hidden className="flex gap-1.5">
                      {[0, 1, 2, 3, 4, 5, 6].map((d) => days.includes(d)
                        ? <i key={d} className="flex size-5 items-center justify-center rounded-full bg-site-ink text-white [&_svg]:size-3"><Check /></i>
                        : <i key={d} className="size-5 rounded-full border-2 border-site-ink/15" />)}
                    </span>
                  </li>
                ))}
              </ul>
              <TileWords title="Who trained this week">
                Each player&rsquo;s week is on one line. Check it before you see them next.
              </TileWords>
            </li>

            <li className={`${TILE} bg-white text-site-ink lg:col-span-3`}>
              <div className="rounded-[18px] bg-site-paper p-4">
                <p className="text-[13.5px] font-medium text-site-ink/65">Next for Leo</p>
                <p className="mt-1 text-[16px] font-semibold">First touch, then weak foot</p>
              </div>
              <TileWords title="Their week" ink>
                After you train them, set what they do next and how much. They check off each session when they finish.
              </TileWords>
            </li>

            <li className={`${TILE} bg-white text-site-ink lg:col-span-3`}>
              <ul className="flex flex-wrap gap-2.5">
                {['Tuesday group', 'Leo', 'Finishing group', 'Maya'].map((g) => (
                  <li key={g} className="inline-flex min-h-11 items-center rounded-[10px] border border-site-ink/20 px-4 text-[14.5px] font-semibold">{g}</li>
                ))}
              </ul>
              <TileWords title="Groups or one-on-one" ink>
                A player can be in more than one group and still gets their own week.
              </TileWords>
            </li>

          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------- phones */}
      <section className={`${FULL} overflow-hidden bg-site-accent py-20 text-site-ink sm:py-28`}>
        <div className={`${COLUMN} grid items-center gap-12 lg:grid-cols-[1fr_1.7fr] lg:gap-14`}>
          <div>
            <span className="site-tag">Your own page</span>
            <h2 className={`${H2} mt-5`}>Your name. Your colors.</h2>
            <p className="mt-5 max-w-[28rem] text-[17px] font-medium leading-relaxed">
              Players open your page, not ours. Pick two colors, add your logo, and every screen they see is yours.
              They join from one link, with nothing to install.
            </p>
            <p className="mt-7 w-fit max-w-full rounded-full bg-white px-5 py-3 text-[15.5px] font-semibold [overflow-wrap:anywhere]">yourname.train.futbol</p>
          </div>
          {/* Three on a wide screen; on a phone, the middle one, whole. */}
          <div className="flex items-center justify-center gap-5">
            {PHONES.map((p, i) => (
              <PhoneScreen key={p.primary} {...p}
                className={i === 1 ? 'w-full max-w-[290px] shrink-0 sm:w-[270px]' : `hidden w-[240px] min-w-0 shrink ${i === 0 ? 'sm:block' : 'xl:block'}`} />
            ))}
          </div>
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
