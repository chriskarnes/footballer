/**
 * Who's signed in, from their sign-in token: the account id and email.
 *
 * getClaims checks the token's signature here, on our server, once the
 * Supabase project signs tokens with its new asymmetric keys (Dashboard →
 * Project Settings → JWT Keys). The public key is fetched once and kept for
 * ten minutes, so a page no longer waits on a trip to Supabase's auth server
 * before it can start. Until the project switches, tokens are signed with
 * the old shared secret, which can't be checked here: getClaims then asks
 * the auth server itself (getUser), exactly as before. Either way a forged
 * or expired token is refused.
 *
 * What it doesn't see: an account deleted or signed out elsewhere in the
 * last hour still has a token that checks out until it expires. The
 * database already works that way (its rules read the same token), and the
 * hourly renewal in proxy.ts fails for such an account and signs it out.
 */
export type AuthUser = { id: string; email?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function signedInUser(db: any): Promise<AuthUser | null> {
  try {
    const { data, error } = await db.auth.getClaims();
    const c = data?.claims as { sub?: string; email?: string; is_anonymous?: boolean } | undefined;
    if (error || !c?.sub) return null;
    return { id: c.sub, email: c.email || undefined };
  } catch { return null; }
}
