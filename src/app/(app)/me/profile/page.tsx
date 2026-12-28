import { signedInUser } from '@/lib/auth-user';
import { redirect } from 'next/navigation';
import { serverClient } from '@/lib/supabase/server';
import { PageBand } from '@/components/PageBand';
import { ProfileSetup, type ProfileValues } from '@/components/ProfileSetup';
import { AvatarPicker } from '@/components/AvatarPicker';
import { YourName } from '@/components/coach/YourName';
import { getViewer } from '@/lib/viewer';
import { LeaveOrDelete } from '@/components/LeaveOrDelete';
import { EmailSwitch } from '@/components/EmailSwitch';
import { canEmail } from '@/lib/email-rules';

/**
 * The profile, reachable at any time.
 *
 * The setup questions used to appear only on an account with no history and no
 * name, which meant anyone who had already trained could never get to them —
 * including every account that existed before the form did.
 *
 * Leaving the academy and deleting the account are at the bottom, under
 * their own heading. They were on Me, two rows under Sign out.
 */
export default async function ProfilePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');

  const db = await serverClient();
  const user = await signedInUser(db);
  if (!user) redirect('/me');

  // The setup columns arrive with supabase/migrations/0001; before it runs, the
  // select fails as a whole and the base columns are read on their own. Same
  // shape either way, so the form does not need to know which happened.
  const BASE = 'display_name, dominant_foot';
  let initial: ProfileValues = {};
  const { data, error } = await db.from('profiles')
    .select(`${BASE}, age_band, positions, region, club`).eq('id', user.id).maybeSingle();
  if (!error) {
    initial = (data ?? {}) as ProfileValues;
  } else {
    const { data: base } = await db.from('profiles')
      .select(BASE).eq('id', user.id).maybeSingle();
    initial = (base ?? {}) as ProfileValues;
  }

  // Their photo, if any. Before migration 0016 this errors, which reads as none.
  const { data: avatarAt } = await db.from('profiles').select('avatar_updated_at').eq('id', user.id).maybeSingle() as
    { data: { avatar_updated_at: string | null } | null };

  // Joined as a parent (0009): the questions are about their player.
  const { data: by } = await db.from('profiles').select('signed_up_by').eq('id', user.id).maybeSingle() as
    { data: { signed_up_by: string | null } | null };

  // A trainer's profile is their name and photo: the player questions (age,
  // position, foot) were required to save, and aren't theirs to answer.
  const viewer = await getViewer().catch(() => null);
  // Emails about notes and requests (0047). Before it runs there's no switch;
  // nor for a player under 13 in their own inbox, who isn't sent any.
  const [{ data: mail }, { data: consent }] = await Promise.all([
    db.from('profiles').select('email_off').eq('id', user.id).maybeSingle(),
    db.from('parent_consents').select('parent_email, agreed_at').eq('user_id', user.id).maybeSingle(),
  ]);
  const emails = mail && canEmail({
    email: user.email, ageBand: (initial as { age_band?: string | null }).age_band, signedUpBy: by?.signed_up_by,
    agreedAt: consent?.agreed_at, parentEmail: consent?.parent_email, staff: viewer?.staff,
  }) ? <EmailSwitch initial={!mail.email_off} trainer={!!viewer?.staff} /> : null;
  // The ways out for good, last on the page either way. Leave names the
  // academy this page is on, when they're in it; its owner can't leave.
  const leaving = (
    <section className="mt-12">
      <h2 className="mb-3 pl-1 text-body font-semibold text-on-surface-variant">Leaving</h2>
      <div className="card divide-y divide-hairline">
        <LeaveOrDelete academy={viewer?.role ? viewer.academy?.name ?? null : null} owner={viewer?.role === 'owner'} />
      </div>
    </section>
  );
  if (viewer?.staff) {
    return (
      <div>
        <PageBand title="My profile" back={{ href: '/me', label: 'Me' }} />
        <AvatarPicker name={initial.display_name} email={user.email} updatedAt={avatarAt?.avatar_updated_at ?? null} />
        <YourName initial={initial.display_name ?? ''} />
        {emails}
        {leaving}
      </div>
    );
  }

  return (
    <div>
      {/* A player who joined on their own reads it as theirs; anyone else may be a parent. */}
      <PageBand title={by?.signed_up_by === 'player' ? 'My profile' : 'Player profile'} back={{ href: '/me', label: 'Me' }} />
      <ProfileSetup email={user.email} initial={initial} heading={false} parent={by?.signed_up_by === 'parent' ? true : by?.signed_up_by === 'player' ? false : null}
        photo={<AvatarPicker name={initial.display_name} email={user.email} updatedAt={avatarAt?.avatar_updated_at ?? null} />} />
      {emails}
      {leaving}
    </div>
  );
}
