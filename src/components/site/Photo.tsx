import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { preload } from 'react-dom';
import { DuotoneVideo } from './DuotoneVideo';

/** Runs a box from screen edge to screen edge, whatever column it sits in. */
const BLEED = 'left-[calc(50%_-_50dvw)] right-[calc(50%_-_50dvw)]';

/**
 * A photo as two inks and grain, more poster than snapshot. `pale` for the
 * dark heroes (navy shadows, pale highlights), `sky` for the loud bands
 * (navy shadows, bright blue highlights). Fills its parent.
 */
export function Duotone({ photo, alt, position = '50% 50%', tone = 'pale', sizes, preload }: {
  photo: StaticImageData; alt: string; position?: string; tone?: 'pale' | 'sky'; sizes: string; preload?: boolean;
}) {
  return (
    <div className={`duotone grain absolute inset-0 ${tone === 'sky' ? 'duotone-sky' : ''}`}>
      <Image src={photo} alt={alt} fill preload={preload} sizes={sizes}
             className="object-cover" style={{ objectPosition: position }} />
    </div>
  );
}

/**
 * The top of every site page: deep navy under the header, a duotone photo
 * bleeding off the right, and the navy fading to paper below it, so each
 * page goes from dark to light. Without a photo it is the same dark top, for
 * forms.
 */
export function SiteHero({ photo, video, alt, position, buttonUp = false, children }: {
  photo?: StaticImageData; alt?: string; position?: string; children: React.ReactNode;
  /** On a phone, the words start higher over the photo, so the button under them is on the first screen. */
  buttonUp?: boolean;
  /**
   * A short silent loop in place of the photo, with the same treatment. Given
   * a photo as well and a `delay` (ms), the photo shows first and the loop
   * fades in over it after that long.
   */
  video?: { src: string; poster: string; delay?: number; position?: string };
}) {
  const media = photo || video;
  // A video with no photo under it: its poster is the biggest thing on the
  // screen, and the browser only finds it once it reaches the video. Asked
  // for up front, ahead of the clip. (A photo is preloaded by <Duotone>.)
  if (video && !photo) preload(video.poster, { as: 'image', fetchPriority: 'high' });
  return (
    <section className={`site-dark relative isolate ${media ? `${buttonUp ? 'pt-[160px]' : 'pt-[250px]'} sm:pt-20` : 'pt-12 sm:pt-16'} pb-28 [--fade:7rem] sm:pb-36 sm:[--fade:9rem]`}>
      {/* The ground: navy, a blue glow where the photo is, then paper. (A warm
          glow over navy reads muddy.) */}
      <div aria-hidden className={`absolute ${BLEED} -top-px bottom-0 -z-30`}
           style={{ background: [
             'radial-gradient(60% 55% at 78% 30%, rgb(var(--site-sky-rgb) / .16), transparent 70%)',
             // All of it below the words (--fade is the bottom padding), so pale text is
             // never on the pale part, however tall the page's words are.
             // Navy all the way down to the paper, through mid and pale, never grey:
             // the two middle stops are mixed in oklab so they keep the hue.
             'linear-gradient(to bottom, var(--site-ink) 0%, var(--site-deep) calc(100% - var(--fade)), '
               + 'color-mix(in oklab, var(--site-deep) 45%, var(--site-mid)) calc(100% - .68 * var(--fade)), '
               + 'color-mix(in oklab, var(--site-mid) 38%, var(--site-pale)) calc(100% - .38 * var(--fade)), '
               + 'var(--site-pale) calc(100% - .16 * var(--fade)), var(--site-paper) 100%)',
           ].join(', ') }} />

      {media && (
        <div className={`photo-hero-mask absolute ${BLEED} top-0 -z-20 h-[330px] sm:bottom-24 sm:left-[24%] sm:h-auto`}>
          {photo && <Duotone photo={photo} alt={alt ?? ''} position={position} preload sizes="(min-width: 640px) 70vw, 100vw" />}
          {video && (!photo || video.delay) && (
            <DuotoneVideo src={video.src} poster={video.poster} position={video.position ?? position}
                          label={alt ?? ''} delay={photo ? video.delay : undefined} />
          )}
        </div>
      )}

      <div className="relative">{children}</div>
    </section>
  );
}

/** A headline word in the accent colour. */
export function Accent({ children }: { children: React.ReactNode }) {
  return <span className="text-site-accent">{children}</span>;
}

/**
 * A loud photo band between light sections: sky duotone, and one line with a
 * sentence under it on a dark foot.
 */
export function PhotoBand({ photo, alt, position = '50% 50%', title, children }: {
  photo: StaticImageData; alt: string; position?: string; title: string; children?: React.ReactNode;
}) {
  return (
    <section className="relative isolate mt-24 flex min-h-[420px] items-end overflow-hidden rounded-[28px] sm:min-h-[500px]">
      <div className="absolute inset-0 -z-10">
        <Duotone photo={photo} alt={alt} position={position} tone="sky" sizes="(min-width: 1024px) 64rem, 100vw" />
      </div>
      <div className="absolute inset-0 -z-10"
           style={{ background: 'linear-gradient(to top, rgb(var(--site-ink-rgb) / .96) 0%, rgb(var(--site-ink-rgb) / .75) 38%, rgb(var(--site-ink-rgb) / 0) 72%)' }} />
      <div className="max-w-[44rem] p-7 sm:p-10">
        <h2 className="font-brand text-[28px] font-extrabold leading-[1.08] tracking-brand-snug text-white sm:text-[34px]">{title}</h2>
        {children && <p className="mt-4 max-w-[34rem] text-[16px] leading-relaxed text-site-pale">{children}</p>}
      </div>
    </section>
  );
}

/** The closing ask: back to the dark, with one accent button. */
export function DarkCta({ title, children, href, cta }: {
  title: string; children: React.ReactNode; href: string; cta: string;
}) {
  return (
    <section className="site-dark mt-24 rounded-[28px] bg-site-ink px-7 py-12 sm:px-12 sm:py-16">
      <h2 className="font-brand text-[30px] font-extrabold leading-[1.06] tracking-brand-snug text-white sm:text-[38px]">{title}</h2>
      <p className="mt-4 max-w-[34rem] text-[16px] leading-relaxed text-site-pale">{children}</p>
      <Link href={href} className="btn-accent mt-8">{cta}</Link>
    </section>
  );
}
