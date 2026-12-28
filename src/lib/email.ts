import 'server-only';
import { CONTACT_EMAIL } from './legal';

/**
 * Email the app sends itself, through Resend's API: the parent-or-guardian
 * agreement for a player under 13 and its confirmation, and the ones that
 * tell people something needs them (notify.ts). Sign-in emails are
 * Supabase's own and don't come through here, but they do count toward the
 * same Resend account's daily limit.
 *
 * Off until RESEND_API_KEY is set (an API key from the Resend account that
 * already sends the sign-in emails for train.futbol). Replies go to the
 * contact address the privacy policy gives.
 */
export const emailOn = () => !!process.env.RESEND_API_KEY;

const FROM = () => process.env.EMAIL_FROM?.trim() || 'Train.futbol <hello@train.futbol>';

export type Email = {
  to: string; subject: string; text: string; html: string;
  /** Whose name it comes from: "Kestrel via Train.futbol". The address is always ours. */
  fromName?: string;
  replyTo?: string;
  /** The one-tap way to stop them, for the mail app's own Unsubscribe button. */
  offUrl?: string;
};

function from(name?: string) {
  const ours = FROM();
  const clean = (name ?? '').replace(/["\\<>\r\n]/g, '').trim();
  if (!clean) return ours;
  return `"${clean} via Train.futbol" <${/<([^>]+)>/.exec(ours)?.[1] ?? ours}>`;
}

const payload = (m: Email) => {
  const reply = m.replyTo ?? CONTACT_EMAIL;
  return {
    from: from(m.fromName), to: [m.to], subject: m.subject, text: m.text, html: m.html,
    ...(reply ? { reply_to: reply } : {}),
    ...(m.offUrl ? { headers: { 'List-Unsubscribe': `<${m.offUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
  };
};

async function post(path: string, body: unknown): Promise<number> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 0;
  try {
    const res = await fetch(`https://api.resend.com${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': 'train.futbol/1.0' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error('sendEmail', res.status, (await res.text().catch(() => '')).slice(0, 300));
    return res.status;
  } catch (e) {
    console.error('sendEmail', e);
    return 0;
  }
}
const took = (status: number) => status >= 200 && status < 300;

/** True once Resend has taken it. Never throws: a failed send is logged and said. */
export const sendEmail = async (m: Email): Promise<boolean> => took(await post('/emails', payload(m)));

/** Several at once, 100 to a call. One bad address can turn a whole call down, so then they go one by one. */
export async function sendEmails(list: Email[]): Promise<void> {
  for (let i = 0; i < list.length; i += 100) {
    const some = list.slice(i, i + 100);
    if (some.length === 1) { await sendEmail(some[0]); continue; }
    const status = await post('/emails/batch', some.map(payload));
    if (status === 400 || status === 422) for (const m of some) await sendEmail(m);
  }
}
