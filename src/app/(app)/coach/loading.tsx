/**
 * Shown the moment a trainer page is asked for, while its data loads: the
 * shape of a heading and a list, so a click is answered straight away.
 */
export default function CoachLoading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="page-band pb-7 pt-7"><div className="h-9 w-48 animate-pulse rounded-full bg-surface-container-lowest" /></div>
      <div className="mt-6 animate-pulse space-y-2.5">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-[24px] bg-surface-container-high" />)}
      </div>
    </div>
  );
}
