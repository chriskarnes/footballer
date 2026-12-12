import { notFound } from 'next/navigation';

/**
 * Any address that isn't a page. With two root layouts (the app's and the
 * marketing site's) there's no single layout around a 404 any more, and
 * Next's own plain one would show. Caught here instead, so it's the app's
 * not-found page, in the academy's colours, inside the app's frame. Every
 * real page, API route and file is matched before this.
 */
export default function Missing() {
  notFound();
}
