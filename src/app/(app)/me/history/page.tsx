import { signedInUser } from '@/lib/auth-user';
import { redirect } from 'next/navigation';
import { serverClient } from '@/lib/supabase/server';
import { PageBand } from '@/components/PageBand';
import { WorkoutList } from '@/components/WorkoutList';
import { finishedRows, readWorkouts } from '@/lib/workout-rows';

/** Every finished session. Me shows the latest three; this is the rest. */
export default async function HistoryPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const db = await serverClient();
  const user = await signedInUser(db);
  if (!user) redirect('/me');

  const rows = finishedRows(await readWorkouts(db));
  return (
    <div>
      <PageBand title="Your training" back={{ href: '/me', label: 'Me' }}>
        {rows.length} session{rows.length === 1 ? '' : 's'} done
      </PageBand>
      <div className="mt-6"><WorkoutList rows={rows} kind="history" /></div>
    </div>
  );
}
