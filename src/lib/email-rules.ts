import { isSampleEmail, isUnder13 } from './child';

/**
 * Who may be emailed about their training, and how many in a day. Nothing
 * here reads the database, so the sender, the settings page and the tests
 * agree.
 */
export type Reader = {
  email: string | null | undefined;
  ageBand: string | null | undefined;
  /** Joined as a parent (profiles.signed_up_by). */
  signedUpBy: string | null | undefined;
  /** The parent's or guardian's agreement (0043), if there's one. */
  agreedAt: string | null | undefined;
  parentEmail: string | null | undefined;
  /** Staff at any academy: a grown-up, there for their own child. */
  staff?: boolean;
  /** Their own switch (0047). */
  off: boolean;
};

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Whether the account's inbox is a parent's or guardian's: they joined as one, or agreed from it. */
export const parentsInbox = (r: Reader) => r.signedUpBy === 'parent' || !!r.staff || same(r.parentEmail, r.email);

/**
 * Whether an account can be emailed at all, its switch aside. A player under
 * 13 is never emailed in their own inbox. Nor is the parent or guardian who
 * agreed from another one: the privacy policy keeps that address for asking
 * and confirming. Those players' notes are in the app only.
 */
export const canEmail = (r: Omit<Reader, 'off'>) =>
  !!r.email && !isSampleEmail(r.email) && (!isUnder13(r.ageBand) || parentsInbox({ ...r, off: false }));

/**
 * A trainer's note: also only once we know their age, and for a player under
 * 13 once a parent or guardian has agreed.
 */
export const canEmailNote = (r: Reader) =>
  !r.off && canEmail(r) && !!r.ageBand && (!isUnder13(r.ageBand) || !!r.agreedAt);

/** Note emails one player gets in a day; the rest are in the app. */
export const NOTES_PER_PLAYER = 3;
/** Requests to join one academy is emailed about in a day. */
export const ASKS_PER_ACADEMY = 20;
/** Get started requests the admins are emailed about in a day. */
export const REQUESTS_EMAILED = 20;

/**
 * Note emails from everyone together in a day. Sign-in codes go through the
 * same Resend account, and its free plan stops everything at 100: notes stay
 * at half of that until EMAIL_NOTES_PER_DAY says the plan allows more.
 */
export function notesPerDay(env: string | undefined): number {
  const n = Number(env?.trim() || NaN);
  return Number.isInteger(n) && n >= 0 ? n : 50;
}

/** The first of these who still have room today, up to what's left for everyone. */
export function withinLimits<T extends { id: string }>(list: T[], had: Map<string, number>, left: number): T[] {
  return list.filter((r) => (had.get(r.id) ?? 0) < NOTES_PER_PLAYER).slice(0, Math.max(0, left));
}

/** Resend's day, which its limit counts in: midnight UTC. */
export const dayStart = (now = new Date()) => `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
