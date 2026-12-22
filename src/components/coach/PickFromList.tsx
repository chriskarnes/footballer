'use client';
import { useId, useRef, useState } from 'react';
import { SearchBox } from '@/components/SearchBox';

export type PickItem = { id: string; name: string; detail?: string };

const LIMIT = 8;

/**
 * One thing out of a list too long for a dropdown: a search box, the first
 * eight, and Show all. A row picks it. The same list Add players uses.
 */
export function PickList({ items, value, onPick, placeholder, disabled, onEscape }: {
  items: PickItem[]; value?: string; onPick: (id: string) => void; placeholder: string;
  disabled?: boolean; onEscape?: () => void;
}) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const word = q.trim().toLowerCase();
  const found = word ? items.filter((i) => i.name.toLowerCase().includes(word)) : items;
  const shown = word || all ? found : found.slice(0, LIMIT);
  return (
    <div onKeyDown={(e) => { if (e.key === 'Escape' && onEscape) { e.preventDefault(); e.stopPropagation(); onEscape(); } }}>
      {items.length > LIMIT && <SearchBox value={q} onChange={setQ} label={placeholder} placeholder={placeholder} autoFocus />}
      <p role="status" className="sr-only">{word ? `${found.length} found` : ''}</p>
      {shown.length ? (
        <ul className="mt-2 divide-y divide-outline-variant overflow-hidden rounded-large border border-outline-variant">
          {shown.map((i, n) => (
            <li key={i.id}>
              <button type="button" disabled={disabled} onClick={() => onPick(i.id)} aria-pressed={value === undefined ? undefined : value === i.id}
                      // No search box to land in: the list itself takes the focus.
                      autoFocus={!n && items.length <= LIMIT}
                      className="pressable block min-h-12 w-full px-4 py-2.5 text-left focus-visible:-outline-offset-2 disabled:opacity-50">
                <span className="block truncate text-body font-semibold text-on-surface">{i.name}</span>
                {i.detail && <span className="block truncate text-body-sm text-on-surface-variant">{i.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-body text-on-surface-variant">Nothing matches &ldquo;{q.trim()}&rdquo;.</p>}
      {!word && !all && found.length > LIMIT && (
        <button type="button" onClick={() => setAll(true)} className="mt-2.5 text-body-sm font-semibold text-on-surface underline underline-offset-4">
          Show all {found.length}
        </button>
      )}
    </div>
  );
}

/** PickList as a form field: a box with what's picked, opening the list in place. */
export function PickFromList({ label, items, value, onPick, empty, placeholder, name }: {
  label: string; items: PickItem[]; value: string; onPick: (id: string) => void;
  /** With nothing picked: "Choose a session". */
  empty: string;
  /** The search box's: "Find a session". */
  placeholder: string;
  /** Sent with a form under this name. */
  name?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLButtonElement>(null);
  const chosen = items.find((i) => i.id === value);
  const close = () => { setOpen(false); box.current?.focus(); };
  return (
    <div>
    <div className="text-field">
      <span id={`${id}-l`}>{label}</span>
      {name && <input type="hidden" name={name} value={value} />}
      <button ref={box} type="button" id={`${id}-b`} aria-expanded={open} aria-labelledby={`${id}-l ${id}-b`} onClick={() => setOpen(!open)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-small border border-outline bg-surface-container-lowest px-4 py-2.5 text-left text-[16px] text-on-surface">
        <span className="min-w-0">
          {chosen?.name ?? empty}
          {chosen?.detail && <span className="block text-body-sm text-on-surface-variant">{chosen.detail}</span>}
        </span>
        <svg viewBox="0 0 12 8" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
             className={`h-2 w-3 shrink-0 text-on-surface-variant ${open ? 'rotate-180' : ''}`}><path d="M1 1.5l5 5 5-5" /></svg>
      </button>
    </div>
      {/* Outside the field: its styles are for a plain input, and would undo the search box's. */}
      {open && <div className="mt-2"><PickList items={items} value={value} placeholder={placeholder} onEscape={close} onPick={(v) => { onPick(v); close(); }} /></div>}
    </div>
  );
}
