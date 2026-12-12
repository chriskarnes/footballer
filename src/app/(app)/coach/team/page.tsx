import Link from 'next/link';
import { PageHead } from '@/components/coach/PageHead';
import { staffOnly } from '@/components/coach/Gate';
import { InviteLink } from '@/components/coach/InviteLink';
import { ROOT_DOMAIN } from '@/lib/tenant';
import { BuildDefaults } from '@/components/coach/BuildDefaults';
import { PlayerOptions } from '@/components/coach/PlayerOptions';
import { ListedField, SaveSettings, SettingsBar, SettingsError, SettingsForm } from '@/components/coach/SettingsForm';
import { loadDefaults } from '@/lib/academy-data';
import { usage } from '@/lib/ai';
import { readSetup } from '@/lib/setup';
import { RemoveTrainer } from '@/components/coach/RemovePlayer';
import { billingOn } from '@/lib/billing-server';
import { readTerms } from '@/lib/membership-server';
import { dollars } from '@/lib/billing';

export const metadata = { title: 'Settings', robots: { index: false } };

type Staff = { user_id: string; role: string; email: string | null; display_name: string | null };

/**
 * Settings (the address is still /coach/team): the academy itself. Who
 * trains here and the two invite links first, since those are what a trainer
 * comes for; then the training defaults; and — for the owner — being found.
 * Each section is a card under a small label. Last, the pages Settings leads
 * to (setup, billing, the brand), as rows with a chevron so they read as
 * links rather than more settings. Every trainer sees every player, so
 * there's nothing to assign; adding a trainer is sending them a link.
 *
 * One form with one Save, in the header and always there: off until
 * something's changed, and the header stays at the top as you scroll, so it's
 * in reach from the last switch on the page.
 */
export default async function TeamPage() {
  const gate = await staffOnly('/coach/team');
  if ('page' in gate) return gate.page;
  const { db, academy, role, canBrand } = gate.viewer;

  const [{ data: staff }, { data: invites }, defaults, ai, setup] = await Promise.all([
    db.rpc('academy_staff', { p_academy: academy.id }),
    db.from('academy_invites').select('code, role').eq('academy_id', academy.id),
    loadDefaults(db, academy.id),
    usage(db, academy.id, academy.timeZone),
    readSetup(db, academy.id),
  ]);
  const code = (r: string) => (invites ?? []).find((i: { role: string }) => i.role === r)?.code as string | undefined;
  const owner = role === 'owner';
  const terms = owner ? await readTerms(db, academy.id) : null;

  const listed = owner && setup.ready && setup.done;
  // The pages Settings leads to, each with where it stands.
  const links = [
    // The checklist, any time: the way back to it once it's off the dashboard.
    owner && setup.ready && { href: '/coach/setup', label: 'Setup checklist', value: setup.done ? 'Done' : 'Continue' },
    owner && billingOn() && terms?.mode !== 'none' && {
      href: '/coach/billing', label: 'Billing',
      value: terms?.mode === 'players_pay' ? `Families pay ${dollars(terms.priceCents)} a month` : '$5 a player a month',
    },
    canBrand && { href: '/coach/brand', label: 'Colors and logo', value: 'Page name, too' },
  ].filter((l): l is { href: string; label: string; value: string } => !!l);

  return (
    <SettingsForm initial={{
      sessions: defaults.sessions, minutes: defaults.minutes, progress: defaults.progress,
      library: defaults.playerLibrary, extras: defaults.playerExtras, speed: defaults.playerSpeed,
      listed: listed ? setup.listed : null,
    }}>
    <div className="animate-pop">
      <SettingsBar>
        <PageHead title="Settings" action={<SaveSettings />}>{academy.name} · {academy.slug}.{ROOT_DOMAIN}</PageHead>
        <SettingsError />
      </SettingsBar>

      <section className="mt-5">
        <p className="eyebrow mb-3">Trainers</p>
        <ul className="card divide-y divide-outline-variant">
          {((staff ?? []) as Staff[]).map((s) => (
            <li key={s.user_id} className="flex items-center justify-between gap-4 px-4 py-3.5">
              <span className="min-w-0">
                <span className="block truncate text-body font-semibold text-on-surface">{s.display_name || s.email}</span>
                {s.display_name && <span className="mt-0.5 block truncate text-body-sm text-on-surface-variant">{s.email}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-body-sm font-semibold text-on-surface-variant">{s.role === 'owner' ? 'Owner' : 'Trainer'}</span>
                {owner && s.role === 'trainer' && <RemoveTrainer userId={s.user_id} name={s.display_name || s.email || 'this trainer'} />}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section id="invite" className="mt-9 scroll-mt-6">
        <p className="eyebrow mb-3">Invite links</p>
        <div className="card divide-y divide-outline-variant">
          <div className="p-5">
            <div className="text-body font-semibold text-on-surface">For players and parents</div>
            {code('player')
              ? <InviteLink path={`/join/${code('player')}`} role="player" />
              : <p className="mt-2 text-body text-on-surface-variant">No link yet.</p>}
          </div>
          {owner && (
            <div className="p-5">
              <div className="text-body font-semibold text-on-surface">For trainers</div>
              <p className="mt-0.5 text-body text-on-surface-variant">Trainers see every player and every note.</p>
              {code('trainer')
                ? <InviteLink path={`/join/${code('trainer')}`} role="trainer" />
                : <p className="mt-2 text-body text-on-surface-variant">No link yet.</p>}
            </div>
          )}
        </div>
      </section>

      <section className="mt-9">
        <p className="eyebrow mb-3">Built weeks</p>
        <BuildDefaults ai={ai} />
      </section>

      <section className="mt-9">
        <p className="eyebrow mb-3">Players can</p>
        <PlayerOptions />
      </section>

      {owner && setup.ready && (
        <section className="mt-9">
          <p className="eyebrow mb-3">Finding you</p>
          <div className="card p-5">
            {setup.done
              ? <ListedField />
              : <p className="text-body text-on-surface-variant">Players can find you by name once you finish setup.</p>}
          </div>
        </section>
      )}

      {!!links.length && (
        <nav aria-label="More settings" className="mt-9">
          <p className="eyebrow mb-3">More</p>
          <ul className="card divide-y divide-outline-variant">
            {links.map((l) => (
              // Rounded at the card's ends, so a row's hover ring follows its corners.
              <li key={l.href} className="first:rounded-t-large-increased last:rounded-b-large-increased">
                <Link href={l.href} className="pressable flex min-h-14 items-center justify-between gap-4 rounded-[inherit] px-4 py-3">
                  <span className="text-body font-semibold text-on-surface">{l.label}</span>
                  <span className="flex items-center gap-2 text-right text-body text-on-surface-variant">
                    {l.value}
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
    </SettingsForm>
  );
}
