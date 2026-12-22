import { Suspense } from 'react';
import { StartForm, StartFromLink } from '@/components/site/StartForm';
import { Accent, SiteHero } from '@/components/site/Photo';

export const metadata = {
  title: 'Get started · Train.futbol',
  description: 'Private soccer trainers: tell us how you train, and we’ll set up your page. Add your drills and send your players the link.',
};

/**
 * Asked, not signed up: each request is approved by hand, then the trainer
 * gets a claim link and a short setup checklist (coach/setup). The steps
 * here describe that, not a call we don't make.
 */
export default function StartPage() {
  return (
    <SiteHero>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <span className="marker">Get started as a trainer</span>
          <h1 className="site-wide mt-5 max-w-[12ch] text-[38px] uppercase leading-[.94] text-white sm:text-[54px]">
            Tell us how you <Accent>train.</Accent>
          </h1>
          <p className="mt-6 max-w-[30rem] text-[17px] leading-relaxed text-site-pale">
            We look over every request ourselves, then you have your own page within a day or two. Here&rsquo;s how it goes:
          </p>
          <ol className="mt-6 max-w-[30rem] space-y-4 text-[15px] leading-relaxed text-site-pale">
            <li><b className="text-white">Your page.</b> We email you a link to it. Open it and it&rsquo;s yours.</li>
            <li><b className="text-white">Your first session.</b> Put in three or more drills you already use. Paste a YouTube link for any you&rsquo;ve filmed, or film them on your phone.</li>
            <li><b className="text-white">Your link.</b> Send it to your players. They&rsquo;ll have drills to do before you see them next.</li>
          </ol>
        </div>
        {/* The page is built once; ?slug= is read in the browser. */}
        <Suspense fallback={<StartForm />}><StartFromLink /></Suspense>
      </div>
    </SiteHero>
  );
}
