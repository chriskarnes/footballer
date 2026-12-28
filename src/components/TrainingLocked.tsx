import Link from 'next/link';
import { myConsentGate } from '@/lib/consent-server';
import { rootHref } from '@/lib/root-link';
import { ConsentGate } from './ConsentGate';
import { PageBand } from './PageBand';

/**
 * What a training page gives a player who may not open it (0038, 0040,
 * 0043): free days over with no card, switched off by their trainer, or
 * under 13 with no parent's or guardian's agreement yet. The app's frame
 * shows the full screen in its place on a fresh load; this is what the page
 * itself sends, so the sessions aren't in it for anyone who looks.
 */
export async function TrainingLocked() {
  const gate = await myConsentGate();
  if (gate) return <ConsentGate {...gate} privacy={await rootHref('/privacy')} />;
  return (
    <div className="animate-pop">
      <PageBand title="Training is locked">Your membership needs a quick look before you can train. Show this to whoever looks after it.</PageBand>
      <Link href="/membership" className="btn-primary pressable mt-5 inline-flex">Membership</Link>
    </div>
  );
}
