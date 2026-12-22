import Link from 'next/link';
import { Row, Rows, SectionHead } from '@/components/site/SiteChrome';
import { DarkCta, Accent, SiteHero } from '@/components/site/Photo';

export const metadata = {
  title: 'For trainers · Train.futbol',
  description: 'For private soccer trainers. Give your players drills to do at home between sessions, see who did them, and stay in touch all week. Free for trainers: families pay $10 a month per player.',
};

/**
 * For trainers: what it is in their own terms, what it costs, and how to
 * start. Written for independent trainers whose players come from different
 * teams, not for clubs: no "academy", "club", "staff" or "squad". An academy
 * is "your page", its players are "your players".
 */
export default function TrainersPage() {
  return (
    <>
      <SiteHero video={{ src: '/site/session.mp4', poster: '/site/session-poster.jpg' }}
                alt="Young players working through ball drills at an indoor training session" position="50% 90%">
        <span className="marker">For private soccer trainers</span>
        <h1 className="site-wide mt-5 max-w-[14ch] text-[38px] uppercase leading-[.94] text-white sm:text-[60px]">
          Your players, training <Accent>between sessions.</Accent>
        </h1>
        <p className="mt-6 max-w-[32rem] text-[17px] leading-relaxed text-site-pale sm:text-[19px]">
          You see each player about once a week. The ones who improve are the ones who get touches on the other days.
          Give them drills to do at home, see who did them, and stay in touch until the next session.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/start" className="btn-accent">Get started</Link>
          <a href="#pricing" className="btn-ghost pressable">See pricing</a>
        </div>
      </SiteHero>

      <section className="mt-24">
        <SectionHead title="Your training goes home with them" />
        <Rows>
          <Row title="Their week">
            After a session, pick two or three short sessions for the week ahead. Players check off each one when they finish.
          </Row>
          <Row title="Your drills">
            Build sessions from the drills you already teach. Set the reps and the time for each one, and add a video if you have it.
          </Row>
          <Row title="Who trained this week">
            Each player&rsquo;s week is on one line: on track, missed a session, or no training in a week. Check it before you see them next.
          </Row>
          <Row title="Notes and reminders">
            If a player falls behind, one tap writes the reminder for you. Notes go one way, so there&rsquo;s no group chat to manage.
          </Row>
          <Row title="Groups and individual players">
            Train small groups, individual players, or both. A player can be in more than one group and still gets their own week.
          </Row>
          <Row title="Your page">
            Your page at <b className="text-on-surface">yourname.train.futbol</b>, with your name and colors.
            Players join from one link, no app needed.
          </Row>
        </Rows>
      </section>

      {/* The homepage says this too ("Free for trainers"): change one, change both. */}
      <section id="pricing" className="mt-24 scroll-mt-8">
        <SectionHead title="Free for you. Families pay $10 a month.">
          Each player&rsquo;s family pays by card, and you pay nothing.
          Or charge your players however you like, and it&rsquo;s $5 a player a month, billed to you.
        </SectionHead>
        <ul className="mt-6 max-w-[40rem] space-y-2 text-[14.5px] leading-relaxed text-on-surface-variant">
          <li>Every player&rsquo;s first 7 days are free.</li>
          <li>No setup fee and no contract. A player who leaves stops being charged.</li>
        </ul>
      </section>

      <section className="mt-24">
        <SectionHead title="Common questions" />
        <dl className="mt-8 max-w-[44rem] divide-y divide-outline-variant border-y border-outline-variant">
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
      </section>

      <DarkCta title="Tell us how you train" href="/start" cta="Get started">
        We set up your page. You add your first session, and we&rsquo;re around if you get stuck. Then send your players the link, and they have drills to do before you see them next.
      </DarkCta>
    </>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="py-5">
      <dt className="text-[16px] font-bold text-on-surface">{q}</dt>
      <dd className="mt-1.5 text-[15px] leading-relaxed text-on-surface-variant">{children}</dd>
    </div>
  );
}
