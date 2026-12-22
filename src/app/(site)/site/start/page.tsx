import { Suspense } from 'react';
import { StartForm, StartFromLink } from '@/components/site/StartForm';
import { H1, Hero } from '@/components/site/blocks';

export const metadata = {
  title: 'Get started · Train.futbol',
  description: 'Private soccer trainers: tell us how you train, and we’ll set up your page. Add your drills and send your players the link.',
};

const STEPS = [
  ['Your page', 'We email you a link to it. Open it and it’s yours.'],
  ['Your first session', 'Put in three or more drills you already use. Paste a YouTube link for any you’ve filmed, or film them on your phone.'],
  ['Your link', 'Send it to your players. They’ll have drills to do before you see them next.'],
];

/**
 * Asked, not signed up: each request is approved by hand, then the trainer
 * gets a claim link and a short setup checklist (coach/setup). The steps
 * here describe that, not a call we don't make.
 */
export default function StartPage() {
  return (
    // The page is built once; ?slug= is read in the browser.
    <Hero top flush aside={<Suspense fallback={<StartForm />}><StartFromLink /></Suspense>}>
      <h1 className={H1}>
        Tell us <br />how you <br /><span className="text-site-accent">train.</span>
      </h1>
      <p className="mt-6 max-w-[28rem] text-[17px] leading-relaxed text-site-pale lg:text-[18px]">
        We look over every request ourselves, then you have your own page within a day or two.
      </p>
      <ol className="mt-9 max-w-[28rem] space-y-6">
        {STEPS.map(([title, words], i) => (
          <li key={title} className="flex gap-5">
            <span aria-hidden className="site-loud w-6 shrink-0 text-[34px] !leading-none text-site-accent">{i + 1}</span>
            <div>
              <h2 className="text-[17px] font-semibold text-white">{title}</h2>
              <p className="mt-1 text-[15.5px] leading-relaxed text-site-pale">{words}</p>
            </div>
          </li>
        ))}
      </ol>
    </Hero>
  );
}
