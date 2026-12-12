/**
 * One player's standing, for their trainer (0040): on or off, and where
 * payment stands. Where families pay, that's Stripe's word. Where the
 * trainer collects their own way, it's the trainer's own note. Changing any
 * of it is in the menu beside the player's name.
 *
 * A line in the player's About card, shown only when it isn't the usual:
 * the coloured Inactive tag is up by their name, so this says why, in words.
 */
export function PlayerStatus({ first, active, locked = false, mode, paid, paidOn, line, label }: {
  first: string; active: boolean;
  /** Switched on, but free days over with nothing paying: Inactive too, with
   *  `line` saying why rather than the switched-off words. */
  locked?: boolean;
  mode: 'trainer_pays' | 'players_pay' | 'none';
  paid: boolean; paidOn: string | null;
  /** Where a family's payments stand, in a sentence. */
  line: string | null;
  label: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-body font-bold text-on-surface">Membership</div>
        <div className="text-body-sm font-semibold text-on-surface-variant">{label || (active && !locked ? 'Active' : 'Inactive')}</div>
      </div>
      <p className="text-body-sm leading-snug text-on-surface-variant">
        {active
          ? line ?? (mode === 'trainer_pays' ? `${first} counts toward what you pay.` : `${first} can open their training.`)
          : `${first} is still on your list with their history, but can’t open their training. ${mode === 'players_pay' ? 'Their family isn’t being charged.' : mode === 'trainer_pays' ? 'You aren’t charged for them.' : ''}`}
        {mode === 'trainer_pays' && active && <> {paid ? `Marked as paid${paidOn ? ` on ${paidOn}` : ''}. ` : ''}“Paid” is your own note; it doesn’t change what {first} can open.</>}
        {mode === 'players_pay' && !active && <> Made active again, their family adds their card again to carry on.</>}
      </p>
    </div>
  );
}
