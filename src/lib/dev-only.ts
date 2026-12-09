import 'server-only';
import { headers } from 'next/headers';

/**
 * Whether this request is local development: `next dev`, opened at localhost
 * or one of its subdomains (demo.localhost:3000). The dev-only tools at /dev
 * check it first and are a 404 otherwise. A build, on Vercel or anywhere
 * else, runs as production, so they never exist there.
 */
export async function devHere(): Promise<boolean> {
  if (process.env.NODE_ENV !== 'development') return false;
  const host = ((await headers()).get('host') ?? '').toLowerCase().replace(/:\d+$/, '');
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost');
}
