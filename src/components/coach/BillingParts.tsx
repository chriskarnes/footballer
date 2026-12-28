/** What it costs, as the billing page's block: the price in tall type, then the sentence that matters. */
export function PriceBlock({ price, per, lead, children }: {
  price: string; per: React.ReactNode; lead: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className="brand-card mt-8 p-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="loud text-[56px] leading-none">{price}</span>
        <span className="text-body font-semibold text-on-surface-brand-variant">{per}</span>
      </div>
      <p className="mt-4 text-body-lg font-semibold">{lead}</p>
      <p className="mt-1 text-body leading-relaxed text-on-surface-brand-variant">{children}</p>
    </section>
  );
}

const DOT = { good: 'bg-status-good', warn: 'bg-status-warn', bad: 'bg-status-bad' };

/** Where the players' payments stand, a number each. */
export function PayCounts({ counts }: { counts: { label: string; n: number; tone?: keyof typeof DOT }[] }) {
  return (
    <dl className="card grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:grid-cols-4">
      {counts.map(({ label, n, tone }) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="mt-1.5 flex items-center gap-1.5 text-body-sm font-semibold text-on-surface-variant">
            {tone && <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${DOT[tone]}`} />}
            {label}
          </dt>
          <dd className="loud text-[36px] leading-none text-on-surface">{n}</dd>
        </div>
      ))}
    </dl>
  );
}
