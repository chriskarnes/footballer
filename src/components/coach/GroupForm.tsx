'use client';
import { guarded } from '@/lib/plain-error';
import Link from 'next/link';
import { startTransition, useActionState, useRef, useState } from 'react';
import { useFormUnsaved } from '@/lib/unsaved';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { saveGroup } from '@/app/(app)/coach/content-actions';
import { WEEKDAYS } from '@/lib/types';
import { shortDate } from '@/lib/dates';
import { programWeek, type GroupRow } from '@/lib/academy-week';
import { Field, FormError } from './Field';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * A group: what it's called, when it meets (optional), and the program its
 * players do at home. The start date is week 1, today unless changed.
 *
 * Four things, all in view: a fold called More hid when it meets and when
 * it starts behind a button that read as a dropdown.
 */
export function GroupForm({ group, programs, today }: {
  group?: GroupRow; programs: { id: string; name: string; weeks: number }[]; today: string;
}) {
  const [state, action, pending] = useActionState(guarded(saveGroup), null);
  const form = useRef<HTMLFormElement>(null);
  useFormUnsaved(form, { pending, failed: !!state && !state.ok });
  // A new start date on the same program moves everyone in the group to
  // another week (or past its end): asked first, naming both weeks.
  const [ask, setAsk] = useState<{ fd: FormData; title: string; body: string; yes: string } | null>(null);
  const weekLabel = (n: number | null, start: string) =>
    n ? `week ${n}` : start > today ? 'before week 1' : 'past the last week';
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    const program = programs.find((p) => p.id === group?.program_id);
    const start = String(fd.get('starts_on') ?? '');
    // Another program while this one is running takes the rest of its week away.
    const running = group?.starts_on && program ? programWeek(group.starts_on, program.weeks, today) : null;
    if (group && program && running && fd.get('program_id') !== group.program_id) {
      const next = programs.find((p) => p.id === fd.get('program_id'));
      // saveGroup's rule: today, unless the start date was changed with it.
      const from = !start || start === group.starts_on ? today : start;
      setAsk({
        fd, title: next ? 'Switch programs now?' : 'Take the group off its program?', yes: next ? 'Switch now' : 'Take it off',
        body: `${group.name} is on week ${running} of ${program.name}. ${next
          ? `Switching now ends it, and ${next.name} starts ${from === today ? 'today' : shortDate(from)}.`
          : 'Its sessions stop now.'}`,
      });
      return;
    }
    if (group?.starts_on && program && fd.get('program_id') === group.program_id && start && start !== group.starts_on) {
      const was = programWeek(group.starts_on, program.weeks, today), now = programWeek(start, program.weeks, today);
      if (was !== now) {
        setAsk({ fd, title: 'Move the group to another week?', yes: 'Change the date', body: `${group.name} moves from ${weekLabel(was, group.starts_on)} to ${weekLabel(now, start)}. This week’s finished sessions won’t show as done.` });
        return;
      }
    }
    startTransition(() => action(fd));
  };
  return (
    <form ref={form} onSubmit={submit} className="space-y-5">
      <ConfirmSheet open={!!ask} title={ask?.title ?? ''} body={ask?.body} confirmLabel={ask?.yes ?? ''}
        onCancel={() => setAsk(null)}
        onConfirm={() => { const fd = ask!.fd; setAsk(null); startTransition(() => action(fd)); }} />
      <input type="hidden" name="id" value={group?.id ?? ''} />
      <Field label="Name">
        <input name="name" required maxLength={40} defaultValue={group?.name} placeholder="e.g. U12 Tuesday, Advanced" />
      </Field>
      <Field label="Program" hint={programs.length ? undefined : <>Make a program first, under <Link href="/coach/programs/new" className="font-semibold text-on-surface underline underline-offset-4">Library</Link>.</>}>
        <select name="program_id" defaultValue={group?.program_id ?? ''}>
          <option value="">None yet</option>
          {programs.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.weeks} {p.weeks === 1 ? 'week' : 'weeks'})</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Meets on">
          <select name="meets_weekday" defaultValue={group?.meets_weekday ?? ''}>
            <option value="">No set day</option>
            {WEEKDAYS.map((_, i) => <option key={i} value={i}>{DAY_NAMES[i]}</option>)}
          </select>
        </Field>
        <Field label="At"><input name="meets_time" type="time" defaultValue={group?.meets_time ?? ''} /></Field>
      </div>
      {/* Editing: saveGroup starts a newly picked program this week unless this date changes with it. */}
      <Field label="Starts" hint={group ? 'A new program starts this week unless you change this too.' : undefined}>
        <input name="starts_on" type="date" defaultValue={group?.starts_on ?? today} />
      </Field>
      <FormError error={state && !state.ok ? state.error : null} />
      <button type="submit" disabled={pending} className="btn-primary pressable w-full">
        {pending ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}
