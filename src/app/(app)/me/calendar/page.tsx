import { signedInUser } from '@/lib/auth-user';
import { redirect } from 'next/navigation';
import { serverClient } from '@/lib/supabase/server';
import { BackLink } from '@/components/BackLink';
import { CalendarSection } from '@/components/CalendarSection';
import { libraryAllowed } from '@/lib/library-gate';
import { speedAllowed } from '@/lib/speed-gate';

export const metadata = { title: 'Calendar' };

/** Training in the player's own calendar: turned on, set and turned off here. */
export default async function CalendarPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const db = await serverClient();
  const user = await signedInUser(db);
  if (!user) redirect('/me');

  const [{ data, error }, plan, speed] = await Promise.all([
    db.from('calendar_feeds').select('token, include_plan, include_speed, start_time, time_zone')
      .eq('user_id', user.id).maybeSingle(),
    libraryAllowed().catch(() => false),
    speedAllowed().catch(() => true),
  ]);
  // The table isn't there yet (migration 0003): Me has no row for it either.
  if (error) redirect('/me');
  return (
    <div>
      <BackLink href="/me" label="Me" />
      <h1 className="h-page">Calendar</h1>
      <CalendarSection initial={data ?? null} plan={plan} speed={speed} />
    </div>
  );
}
