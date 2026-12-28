'use client';
import { useEffect, useId, useState, useSyncExternalStore, useRef, type RefObject } from 'react';

/**
 * What on this page has been changed and not saved. Each form says so for
 * itself (useUnsaved, or useFormUnsaved for a plain form); <LeaveGuard> in
 * the trainer layout asks before any way out of the page loses it.
 */
const open = new Set<string>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** Anything unsaved, other than what `except` holds. */
export const hasUnsaved = (except?: string) => [...open].some((k) => k !== except);

/** True while anything on the page is unsaved. */
export const useAnyUnsaved = () => useSyncExternalStore(subscribe, () => open.size > 0, () => false);

/** Says this form holds changes while `dirty`; let go when it's saved or gone. Returns its key. */
export function useUnsaved(dirty: boolean): string {
  const key = useId();
  useEffect(() => {
    if (!dirty) return;
    open.add(key); tell();
    return () => { open.delete(key); tell(); };
  }, [dirty, key]);
  return key;
}

const read = (f: HTMLFormElement | null) =>
  (f ? JSON.stringify([...new FormData(f)].filter(([, v]) => typeof v === 'string')) : '');

/**
 * The same for a form whose fields keep their own values: what it would send
 * now, against what it would have sent when it opened. Put back as it was,
 * it isn't changed. Listened for on the document, since a drill's name field
 * sits in the page header, outside its form, and chips change on a click.
 */
export function useFormUnsaved(form: RefObject<HTMLFormElement | null>, { pending, failed }: { pending: boolean; failed: boolean }): string {
  const [dirty, setDirty] = useState(false);
  const base = useRef('');
  // As it opened, and again once a save has gone through.
  useEffect(() => {
    if (pending || failed) return;
    base.current = read(form.current);
    setDirty(false);
  }, [form, pending, failed]);
  useEffect(() => {
    let t = 0;
    // After React has drawn the change: a chip's hidden field comes with it.
    const check = () => { window.clearTimeout(t); t = window.setTimeout(() => setDirty(read(form.current) !== base.current), 0); };
    const on = ['input', 'change', 'click'] as const;
    on.forEach((e) => document.addEventListener(e, check));
    return () => { window.clearTimeout(t); on.forEach((e) => document.removeEventListener(e, check)); };
  }, [form]);
  return useUnsaved(dirty);
}
