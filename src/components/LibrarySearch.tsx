'use client';
import { useState } from 'react';
import Link from 'next/link';
import { SearchBox } from './SearchBox';

export type LibraryRow = { href: string; name: string; detail: string };

/**
 * Find a session or drill by name, over the player's Library. With words in
 * it, one flat list of matches takes the place of the sections (`children`).
 */
export function LibrarySearch({ rows, children }: { rows: LibraryRow[]; children: React.ReactNode }) {
  const [q, setQ] = useState('');
  const word = q.trim().toLowerCase();
  const found = word ? rows.filter((r) => r.name.toLowerCase().includes(word)) : [];
  return (
    <>
      <SearchBox value={q} onChange={setQ} label="Find a session or drill" placeholder="Find a session or drill" className="mt-5" />
      <p role="status" className="sr-only">{word ? `${found.length} found` : ''}</p>
      {/* Hidden, not taken away: a program left open is still open after a search. */}
      <div hidden={!!word}>{children}</div>
      {word && (found.length ? (
        <ul className="card mt-5 divide-y divide-outline-variant overflow-hidden">
          {found.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex min-h-14 items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-body-lg font-bold text-on-surface">{r.name}</span>
                  <span className="block truncate text-body font-medium text-on-surface-variant">{r.detail}</span>
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-on-surface-variant" fill="none"
                     stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 pl-1 text-body text-on-surface-variant">Nothing matches.</p>)}
    </>
  );
}
