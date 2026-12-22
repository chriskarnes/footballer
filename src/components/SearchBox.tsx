'use client';

/**
 * The one search field: a pill with a magnifying glass, 44px tall. The text
 * is 16px, since anything smaller makes an iPhone zoom the page on focus.
 */
export function SearchBox({ value, onChange, label, placeholder, autoFocus, className = '' }: {
  value: string; onChange: (v: string) => void;
  /** What a screen reader calls it. */
  label: string;
  placeholder: string; autoFocus?: boolean; className?: string;
}) {
  return (
    <label className={`relative block min-w-0 ${className}`}>
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-on-surface-variant" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} autoComplete="off"
             // Inside another form, Enter would send it half filled in.
             onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
             className="min-h-11 w-full rounded-full border border-outline-variant bg-surface-container-lowest pl-11 pr-4 text-[16px] text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary" />
    </label>
  );
}
