import { EmailsByLink } from '@/components/EmailSwitch';
import { readOffToken } from '@/lib/email-off';
import { serviceDb } from '@/lib/service-db';

export const metadata = { title: 'Emails', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Where an email's "Turn these emails off" lands. No sign-in: the link is
 * signed for one account. Opening it changes nothing, since mail apps open
 * links by themselves; the button does.
 */
export default async function EmailsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = readOffToken(decodeURIComponent(token), process.env.SUPABASE_SERVICE_ROLE_KEY);
  const db = id ? serviceDb() : null;
  const { data } = db ? await db.from('profiles').select('email_off').eq('id', id!).maybeSingle() : { data: null };
  if (!data) {
    return (
      <div className="animate-pop pt-6">
        <h1 className="h-page">This link doesn&rsquo;t work</h1>
        <p className="mt-3 text-body-lg leading-relaxed text-on-surface-variant">Sign in and turn emails off under Me, then My profile.</p>
      </div>
    );
  }
  return <EmailsByLink token={token} initial={!data.email_off} />;
}
