import { Suspense } from 'react';
import { StartForm, StartFromLink } from '@/components/site/StartForm';
import { COLUMN, FULL, PageTop } from '@/components/site/blocks';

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
    <>
      <PageTop page="Get started" title="Tell us how you train">
        <p>We look over every request ourselves, then you have your own page within a day or two.</p>
      </PageTop>
      {/* Runs straight into the footer, over the gap above it. */}
      <section className={`${FULL} -mb-24 bg-site-paper py-12 sm:py-16`}>
        <div className={`${COLUMN} grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.3fr]`}>
          <div>
            <h2 className="site-loud text-[31px] text-site-ink">What happens next</h2>
            <ol className="mt-7 max-w-[28rem] space-y-6">
              {STEPS.map(([title, words], i) => (
                <li key={title} className="flex gap-5">
                  <span aria-hidden className="site-loud w-6 shrink-0 text-[34px] !leading-none text-site-mid">{i + 1}</span>
                  <div>
                    <h3 className="text-[17px] font-semibold text-site-ink">{title}</h3>
                    <p className="mt-1 text-[15.5px] leading-relaxed text-on-surface-variant">{words}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {/* The page is built once; ?slug= is read in the browser. */}
          <Suspense fallback={<StartForm />}><StartFromLink /></Suspense>
        </div>
      </section>
    </>
  );
}
