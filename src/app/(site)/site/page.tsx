import Image from 'next/image';
import Link from 'next/link';
import { Row, Rows, SectionHead } from '@/components/site/SiteChrome';
import { DarkCta, Accent, PhotoBand, SiteHero } from '@/components/site/Photo';
import strike from '@/assets/site/strike.jpg';
import teams from '@/assets/site/teams.jpg';
import players from '@/assets/site/app-players.png';
import playersPhone from '@/assets/site/app-players-phone.png';
import train from '@/assets/site/app-train.png';

export const metadata = {
  title: 'Train.futbol: keep your players training between sessions',
  description: 'For private soccer trainers. Give your players drills to do at home between sessions, and see who did them.',
};

const LIST_ALT = 'A trainer’s list of six players. Two have a Nudge button: one hasn’t started, one has missed sessions. Two missed one last week, and two are on track.';

/**
 * The front door. Written to the private trainer who sees a player about once
 * a week: this is how they stay with that player on the other six days. Said
 * once, in plain words: what a week is like, what it costs, how to start.
 * Players and parents get a line under the button.
 */
export default function SiteHome() {
  return (
    <>
      <SiteHero photo={strike} buttonUp
                video={{ src: '/site/match.mp4', poster: '/site/match-poster.jpg', delay: 5000, position: '70% 50%' }}
                alt="A young player in a training bib strikes a ball on an artificial pitch" position="62% 45%">
        <span className="marker">For private soccer trainers</span>
        <h1 className="site-wide mt-4 max-w-[15ch] text-[36px] uppercase leading-[.94] text-white sm:mt-5 sm:text-[64px]">
          One session a week. <Accent>Training all week.</Accent>
        </h1>
        <p className="mt-4 max-w-[31rem] text-[16px] leading-relaxed text-site-pale sm:mt-6 sm:text-[19px]">
          Most players see their private trainer once a week. Train.futbol is for the other six days.
          You pick drills for your players to do at home, and you see who did them.
        </p>
        <Link href="/start" className="btn-accent mt-5 sm:mt-8">Get started</Link>
        <p className="mt-5 text-[15px] text-site-pale">
          Player or parent? <Link href="/players" className="font-semibold text-white underline underline-offset-4">Find your trainer</Link>.
        </p>
      </SiteHero>

      <section className="mt-12 sm:mt-16">
        <SectionHead title="How a week goes" />
        <Rows>
          <Row title="After you train them">
            Pick two or three short sessions for them to do at home. Use the drills you already teach.
            If you&rsquo;ve filmed one, paste the YouTube link and it plays right in the session.
          </Row>
          <Row title="While they&rsquo;re at home">
            They open your page on their phone, watch the drill, do it and tick it off. A session takes 15 to 30 minutes.
          </Row>
          <Row title="Before you see them again">
            Your list shows who trained and who didn&rsquo;t. If someone&rsquo;s gone quiet, the reminder is already
            written. You read it over and send it.
          </Row>
        </Rows>
      </section>

      {/* The app itself, from the Kestrel demo academy (npm run seed:kestrel), light
          mode, at 2x. The list is one group, U12 Technical, cropped to its rows:
          whole pages were too small to read here. The two versions of it are the
          same six players, and only the one that shows is downloaded. */}
      <section className="mt-24">
        <SectionHead title="What you see, and what they see" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_17rem] lg:items-start lg:gap-12">
          <div>
            <figure>
              <div className="hidden overflow-hidden rounded-[24px] border border-site-ink/15 bg-white sm:block">
                <Image src={players} alt={LIST_ALT} sizes="(min-width: 1024px) 640px, 100vw" className="h-auto w-full" />
              </div>
              <div className="overflow-hidden rounded-[24px] border border-site-ink/15 bg-white sm:hidden">
                <Image src={playersPhone} alt={LIST_ALT} sizes="100vw" className="h-auto w-full" />
              </div>
              <figcaption className="mt-4 max-w-[34rem] text-[16px] leading-relaxed text-on-surface-variant">
                <b className="font-bold text-on-surface">Your list.</b> Whoever needs you is at the top. Nudge opens the reminder,
                ready for you to read and send.
              </figcaption>
            </figure>
            <p className="mt-6 max-w-[34rem] text-[14px] leading-relaxed text-on-surface-variant">
              This is Kestrel, a training group we made up for demos, so none of these players are real.
            </p>
          </div>
          <figure>
            <div className="max-w-[17rem] overflow-hidden rounded-[24px] border border-site-ink/15 bg-white">
              <Image src={train} alt="A player&rsquo;s phone: done for today, two of five sessions finished this week, and the next one set for Thursday."
                     sizes="272px" className="h-auto w-full" />
            </div>
            <figcaption className="mt-4 max-w-[34rem] text-[16px] leading-relaxed text-on-surface-variant">
              <b className="font-bold text-on-surface">Their week.</b> Under your name and in your colors.
            </figcaption>
          </figure>
        </div>
      </section>

      <PhotoBand photo={teams} alt="Young players from two teams around a goal during a match" position="45% 55%"
                 title="Players improve on the days you don&rsquo;t see them">
        In an hour with you, a player learns what to work on. How well it sticks depends on how much they touch
        the ball before the next one.
      </PhotoBand>

      {/* The same price as /trainers#pricing: change one, change both. */}
      <section className="mt-24">
        <SectionHead title="Free for trainers">
          Families pay $10 a month for each player, and the first 7 days are free. If you&rsquo;d rather charge your
          players yourself, we bill you $5 a month for each one instead. There&rsquo;s no setup fee and no contract.
        </SectionHead>
        <Link href="/trainers#pricing" className="mt-4 inline-flex min-h-11 items-center text-[15px] font-semibold text-site-ink underline underline-offset-4">More about pricing</Link>
      </section>

      <DarkCta title="Tell us how you train" href="/start" cta="Get started">
        We&rsquo;re new, and we set up every trainer by hand. Send us a few lines and we&rsquo;ll email you within a day or two.
      </DarkCta>
    </>
  );
}
