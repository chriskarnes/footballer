import { InactiveTag } from './StatusTag';

/**
 * One player's standing, for their trainer (0040): on or off, and where
 * payment stands. Where families pay, that's Stripe's word. Where the
 * trainer collects their own way, it's the trainer's own note. Changing any
 * of it is in the menu beside the player's name.
 */
export function PlayerStatus({ first, active, locked = false, mode, paid, paidOn, line, label, row = false }: {
  first: string; active: boolean;
  /** A line in a list of their details, not a card: for an active player,
   *  where membership is a footnote. */
  row?: boolean;
  /** Switched on, but free days over with nothing paying: Inactive too, with
   *  `line` saying why rather than the switched-off words. */
  locked?: boolean;
  mode: 'trainer_pays' | 'players_pay' | 'none';
  paid: boolean; paidOn: string | null;
  /** Where a family's payments stand, in a sentence. */
  line: string | null;
  label: string;
}) {
  const on = active && !locked;
  if (row) return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-body font-bold text-on-surface">Membership</div>
        <div className="text-body-sm font-semibold text-on-surface-variant">{label || 'Active'}</div>
      </div>
      <p className="text-body-sm leading-snug text-on-surface-variant">
        {line ?? (mode === 'trainer_pays' ? `${first} counts toward what you pay.` : `${first} can open their training.`)}
        {mode === 'trainer_pays' && <> {paid ? `Marked as paid${paidOn ? ` on ${paidOn}` : ''}. ` : ''}“Paid” is your own note; it doesn’t change what {first} can open.</>}
      </p>
    </div>
  );
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="h-card">Membership</h2>
        {/* In colour, as on the player list: the one state that should catch the eye. */}
        {on ? <span className="text-body font-semibold text-on-surface-variant">{label || 'Active'}</span> : <InactiveTag />}
      </div>
      <p className="mt-1 text-body leading-snug text-on-surface-variant">
        {active
          ? line ?? (mode === 'trainer_pays' ? `${first} counts toward what you pay.` : `${first} can open their training.`)
          : `${first} is still on your list with their history, but can’t open their training. ${mode === 'players_pay' ? 'Their family isn’t being charged.' : mode === 'trainer_pays' ? 'You aren’t charged for them.' : ''}`}
      </p>
      {mode === 'trainer_pays' && active && (
        <p className="mt-3 text-body-sm text-on-surface-variant">
          {paid ? `Marked as paid${paidOn ? ` on ${paidOn}` : ''}. ` : ''}“Paid” is your own note of who has paid you. It doesn’t change what {first} can open.
        </p>
      )}
      {mode === 'players_pay' && !active && (
        <p className="mt-3 text-body-sm text-on-surface-variant">Made active again, their family adds their card again to carry on.</p>
      )}
    </section>
  );
}
