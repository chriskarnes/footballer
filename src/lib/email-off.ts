import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The "Turn these emails off" link: the account's id, signed, so it works
 * without signing in and only for the inbox it was sent to. It can switch
 * those emails off or on and nothing else.
 */
const sign = (id: string, secret: string) => createHmac('sha256', secret).update(`email-off|${id}`).digest('base64url').slice(0, 32);

export const offToken = (id: string, secret: string) => `${id}.${sign(id, secret)}`;

/** The account a link is for, or null if it wasn't signed here. */
export function readOffToken(token: string, secret: string | undefined): string | null {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/.exec(token);
  if (!m || !secret) return null;
  return timingSafeEqual(Buffer.from(m[2]), Buffer.from(sign(m[1], secret))) ? m[1] : null;
}
