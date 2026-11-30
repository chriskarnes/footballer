/**
 * Whether a YouTube link is a Short: filmed upright, so it wants an upright
 * frame. A Short in a widescreen frame plays as a sliver down the middle.
 */
export function isYoutubeShort(raw: string | null | undefined): boolean {
  return !!raw && /youtube(?:-nocookie)?\.com\/shorts\//i.test(raw);
}

const parse = (raw: string) => new URL(raw.startsWith('http') ? raw : `https://${raw}`);

/**
 * The video id in a YouTube link, from any of the shapes people paste:
 * youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /embed/ID, /live/ID.
 * Null for anything else, which is then just a link.
 */
export function youtubeId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = parse(raw);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] ?? null;
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/**
 * Where a YouTube link says to start, in seconds: what YouTube's Share →
 * "Start at" adds (t=95), and the other shapes people paste: t=95s, t=1m35s,
 * t=1h2m5s, start=95 from an embed link, #t=1m35s from an old one. So a drill
 * can point at its part of a longer video. Null for none, or for anything
 * that isn't a time: the video plays from the beginning.
 */
export function youtubeStart(raw: string | null | undefined): number | null {
  if (!raw || !youtubeId(raw)) return null;
  try {
    const u = parse(raw);
    const hash = new URLSearchParams(u.hash.slice(1));
    const t = u.searchParams.get('t') ?? u.searchParams.get('start') ?? hash.get('t') ?? hash.get('start');
    const m = t ? /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t.trim()) : null;
    if (!m) return null;
    const secs = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
    return secs > 0 ? secs : null;
  } catch {
    return null;
  }
}
