import Link from 'next/link';

/** The + on every button that makes something new, so they all look alike. */
export function PlusIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
         className={`shrink-0 ${className}`}><path d="M12 5v14M5 12h14" /></svg>
  );
}

/**
 * "+ Add program", "+ Add group", "+ Invite player": the filled button at
 * the right of a page's or a section's heading, the one way to make the
 * thing listed under it.
 */
export function AddLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`btn-primary btn-sm pressable gap-1.5 whitespace-nowrap pl-3.5 ${className}`}>
      <PlusIcon />{children}
    </Link>
  );
}
