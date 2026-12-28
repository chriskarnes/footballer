'use client';
import { Fragment, useId, useState } from 'react';
import { LibraryLink, type LibraryRow } from './LibrarySearch';

export type Topic = { key: string; title: string; rows: LibraryRow[] };

/**
 * The drill topics, two across. One opens at a time, its drills in a full
 * width tile right under the pair it's in, so the tile that was tapped stays
 * where it is and what opened is next to it.
 */
export function DrillTopics({ topics }: { topics: Topic[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();
  const at = topics.findIndex((t) => t.key === open);
  // After the second tile of its pair, or the last one when it's on its own.
  const after = at < 0 ? -1 : Math.min(at | 1, topics.length - 1);
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {topics.map((t, i) => {
        const on = t.key === open;
        return (
          <Fragment key={t.key}>
            <button type="button" aria-expanded={on} aria-controls={on ? id : undefined} onClick={() => setOpen(on ? null : t.key)}
                    className={`pressable flex min-h-[88px] flex-col justify-between gap-2 rounded-[24px] p-4 text-left ${on ? 'on-pale bg-pale' : 'card'}`}>
              <span className="loud text-display-sm text-on-surface">{t.title}</span>
              <span className="flex items-center justify-between gap-2 text-body font-semibold text-on-surface-variant">
                {t.rows.length} {t.rows.length === 1 ? 'drill' : 'drills'}
                <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${on ? 'rotate-180' : ''}`} fill="none"
                     stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
              </span>
            </button>
            {i === after && (
              <ul id={id} aria-label={topics[at].title} className="card col-span-2 divide-y divide-hairline overflow-hidden">
                {topics[at].rows.map((r) => <LibraryLink key={r.href} row={r} />)}
              </ul>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
