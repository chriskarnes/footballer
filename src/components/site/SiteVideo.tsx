'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * A short silent loop with the site's film look (.film in globals.css), played
 * a touch under real speed. Fills its parent, which sets the shape.
 *
 * It plays only while it's on screen, and nothing of the clip is fetched until
 * then. With reduced motion or data saving asked for it stays on its poster
 * until the visitor presses play. The button is there for everyone: anything
 * that moves by itself for more than five seconds needs a way to stop it.
 */
export function SiteVideo({ src, poster, position = '50% 50%', label }: {
  src: string; poster: string; position?: string; label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  /** What the visitor pressed, if anything; it outranks the rest. */
  const choice = useRef<'play' | 'pause' | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // Both: loading the clip puts the rate back to the default one.
    v.defaultPlaybackRate = v.playbackRate = 0.9;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
    let seen = false;
    const apply = () => {
      const wanted = choice.current ? choice.current === 'play' : !still.matches && !saving;
      if (seen && wanted) v.play().catch(() => {}); else v.pause();
    };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; apply(); }, { threshold: 0.25 });
    watch.observe(v);
    still.addEventListener('change', apply);
    return () => { watch.disconnect(); still.removeEventListener('change', apply); };
  }, []);

  const press = () => {
    const v = ref.current;
    if (!v) return;
    choice.current = v.paused ? 'play' : 'pause';
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };

  return (
    <>
      <div className="film absolute inset-0 overflow-hidden">
        <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label}
             onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
             className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      </div>
      <button type="button" onClick={press} aria-label={`${playing ? 'Pause' : 'Play'} video: ${label}`}
              className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full bg-site-ink/55 text-white transition-colors hover:bg-site-ink">
        <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-4">
          {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}
        </svg>
      </button>
    </>
  );
}
