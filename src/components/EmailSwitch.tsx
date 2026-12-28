'use client';
import { useState, useTransition } from 'react';
import { setEmailsByLink, setMyEmails } from '@/app/(app)/emails/actions';
import { offline } from '@/lib/plain-error';

/** Emails from the app, on or off, on My profile. Saved as it's flipped. */
export function EmailSwitch({ initial, trainer }: { initial: boolean; trainer: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const flip = (to: boolean) => start(async () => {
    setErr(''); setOn(to);
    const r = await setMyEmails(to).catch(offline);
    if (!r.ok) { setOn(!to); setErr(r.error); }
  });
  return (
    <section className="mt-12">
      <h2 className="mb-3 pl-1 text-body font-semibold text-on-surface-variant">Emails</h2>
      <div className="card p-5">
        <label className="flex cursor-pointer items-start justify-between gap-4">
          <span>
            <span className="block text-body font-bold text-on-surface">{trainer ? 'Email me about requests' : 'Email me notes'}</span>
            <span className="mt-0.5 block text-body-sm leading-snug text-on-surface-variant">
              {trainer ? 'When someone asks to join.' : 'When your trainer sends one.'} Sign-in codes always come.
            </span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={on} disabled={busy} onChange={(e) => flip(e.target.checked)} />
        </label>
        {err && <p role="alert" className="mt-3 text-body-sm font-semibold text-on-surface">{err}</p>}
      </div>
    </section>
  );
}

/** The page an email's own link opens: one button, and a way back. */
export function EmailsByLink({ token, initial }: { token: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const flip = () => start(async () => {
    setErr('');
    const r = await setEmailsByLink(token, !on).catch(offline);
    if (r.ok) setOn(!on); else setErr(r.error);
  });
  return (
    <div className="animate-pop pt-6">
      <div role="status">
        <h1 className="h-page">{on ? 'Turn these emails off?' : 'Emails are off'}</h1>
        <p className="mt-3 text-body-lg leading-relaxed text-on-surface-variant">
          {on ? 'We’ll stop emailing you about notes and requests. They’ll still be in the app, and sign-in codes still come.'
            : 'We won’t email you about notes or requests. They’re still in the app.'}
        </p>
      </div>
      <button type="button" disabled={busy} onClick={flip} className={`${on ? 'btn-primary' : 'btn-ghost'} pressable mt-6 w-full`}>
        {busy ? 'Saving…' : on ? 'Turn off' : 'Turn back on'}
      </button>
      {err && <p role="alert" className="mt-3 text-body-sm font-semibold text-on-surface">{err}</p>}
    </div>
  );
}
