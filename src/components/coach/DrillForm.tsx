'use client';
import { guarded, offline } from '@/lib/plain-error';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { hasUnsaved, useFormUnsaved } from '@/lib/unsaved';
import { saveDrill, deleteDrill } from '@/app/(app)/coach/content-actions';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { Chip } from '@/components/Chip';
import { youtubeId } from '@/lib/video';
import { Field, FormError, keepOnError } from './Field';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { useRouter } from 'next/navigation';
import { useToast } from './Toast';
import { PickFromList } from './PickFromList';
import { drillTags, type DrillRow } from '@/lib/academy-week';

const MAX_TAGS = 3;
// What a new drill takes, and what saveDrill falls back to.
const DEFAULT_MINUTES = 5;
// Ties <DrillTitle>, which sits in the page's header, to the form below it.
const FORM_ID = 'drill-form';

/**
 * One drill. Only the name is required: "Wall passes, 3 × 50 each foot" with
 * no video is a perfectly good drill, and most trainers have dozens of those
 * in their head and none filmed.
 *
 * What a drill needs to be run comes first: its name, how much and for how
 * long, a video and how to do it. Then what it works on, out in the open:
 * weeks and Fill it for me pick drills by it, and a drill without it rarely
 * gets picked. Hints are kept to the ones that stop a wrong entry.
 */
export function DrillForm({ drill, back, onSaved, onCancel, others, titled }: {
  drill?: DrillRow; back: string;
  /** The academy's other drills, to pick a harder version from. Without it, no field. */
  others?: { id: string; name: string }[];
  /** Inline, inside another editor: hand the new drill back instead of leaving the page. */
  onSaved?: (d: DrillRow) => void; onCancel?: () => void;
  /** The page's title is the name field (<DrillTitle>), so it isn't asked again here. */
  titled?: boolean;
}) {
  const [state, action, pending] = useActionState(guarded(saveDrill), null);
  const form = useRef<HTMLFormElement>(null);
  const mine = useFormUnsaved(form, { pending, failed: !!state && !state.ok });
  // Saving a drill leaves its page, where the sessions it's in are ticked and
  // saved apart: ticks not saved yet are asked about first.
  const [held, setHeld] = useState<FormData | null>(null);
  const send = (fd: FormData) => { if (titled && hasUnsaved(mine)) setHeld(fd); else action(fd); };
  const handed = useRef<string | null>(null);
  useEffect(() => {
    if (onSaved && state?.ok && state.drill && handed.current !== state.drill.id) {
      handed.current = state.drill.id;
      onSaved(state.drill);
    }
  }, [state, onSaved]);
  const [video, setVideo] = useState(drill?.video_url ?? '');
  // In the order picked: the first is the drill's main focus.
  const [tags, setTags] = useState<FocusArea[]>(drillTags(drill ?? { focus: null }).filter((t): t is FocusArea => t in FOCUS_LABELS));
  // Three at most: past that, tags stop telling drills apart.
  const toggle = (t: FocusArea) => setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : ts.length < MAX_TAGS ? [...ts, t] : ts));
  const [harder, setHarder] = useState(drill?.harder_id ?? '');
  const yt = youtubeId(video);

  return (
    <form ref={form} id={titled ? FORM_ID : undefined} onSubmit={keepOnError(send)} className="space-y-5">
      <ConfirmSheet open={!!held} title="Save without the sessions?" cancelLabel="Keep editing" confirmLabel="Save drill"
        body="The sessions you picked for this drill aren’t saved yet. Save those first to keep them."
        onCancel={() => setHeld(null)}
        onConfirm={() => { const fd = held!; setHeld(null); startTransition(() => action(fd)); }} />
      <input type="hidden" name="id" value={drill?.id ?? ''} />
      <input type="hidden" name="back" value={back} />
      {!titled && <Field label="Name"><input name="name" required maxLength={80} defaultValue={drill?.name} placeholder="e.g. Wall passes" /></Field>}
      {/* Side by side where there's room: both are about how much of it a player does. */}
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <Field label="How much">
          <input name="amount" maxLength={80} defaultValue={drill?.amount ?? ''} placeholder="3 × 50 each foot" />
        </Field>
        <Field label="Minutes">
          <input name="minutes" type="number" inputMode="numeric" min={1} max={120} defaultValue={drill?.minutes ?? DEFAULT_MINUTES} />
        </Field>
      </div>
      <Field label="Video link" hint="YouTube (unlisted is fine) or any https link.">
        <input name="video_url" inputMode="url" maxLength={300} value={video} onChange={(e) => setVideo(e.target.value)}
               placeholder="https://youtu.be/…" />
      </Field>
      {yt && (
        <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="Video preview"
             className="aspect-video w-full rounded-large object-cover" />
      )}
      <Field label="How to do it">
        <textarea name="how" rows={4} maxLength={1000} defaultValue={drill?.how ?? ''}
                  placeholder={'Stand 6 feet from a wall.\nPass with the inside of the foot.\nControl, then pass back.'} />
      </Field>
      <fieldset>
        {/* Sized like a field's label (.text-field > span). */}
        <legend className="mb-1.5 text-body-sm font-semibold text-on-surface-variant">Works on</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.entries(FOCUS_LABELS) as [FocusArea, string][]).map(([k, l]) => (
            <span key={k} className={!tags.includes(k) && tags.length >= MAX_TAGS ? 'opacity-40' : ''}>
              <Chip on={tags.includes(k)} onClick={() => toggle(k)}>{l}</Chip>
            </span>
          ))}
        </div>
        {tags.map((t) => <input key={t} type="hidden" name="focus" value={t} />)}
        <p className="mt-1.5 text-body-sm text-on-surface-variant">
          {tags.length > 1 ? `Main focus: ${FOCUS_LABELS[tags[0]]}, the first you picked.` : 'Up to three. The first is its main focus.'}
        </p>
      </fieldset>
      {others && others.length > 0 && (
        <div>
          <input type="hidden" name="has_harder" value="1" />
          <PickFromList label="Next drill" name="harder_id" items={others} value={harder} onPick={setHarder} empty="None" placeholder="Find a drill" />
          {harder && <button type="button" onClick={() => setHarder('')} className="mt-2 text-body-sm font-semibold text-on-surface underline underline-offset-4">Take it off</button>}
          <p className="mt-1.5 text-body-sm text-on-surface-variant">Where built weeks move a player once this one is leveled all the way up.</p>
        </div>
      )}
      <FormError error={state && !state.ok ? state.error : null} />
      <div className={onCancel ? 'grid grid-cols-2 gap-2.5' : ''}>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost pressable">Cancel</button>}
        <button type="submit" disabled={pending} className="btn-primary pressable w-full">
          {pending ? 'Saving…' : onSaved ? 'Save and add' : 'Save'}
        </button>
      </div>
    </form>
  );
}

/**
 * On a drill's own page the title is its name and the field that renames
 * it: one name on the page, not a heading with the same words in a box
 * under it. It's sent with <DrillForm titled> by the form's id.
 */
export function DrillTitle({ name }: { name: string }) {
  const [v, setV] = useState(name);
  return (
    // Wider than its box by the 6px it's pulled left by: at 100% the field was
    // that much too narrow for the name, and lost its last letter.
    <label className="-my-1.5 -ml-1.5 inline-flex max-w-[calc(100%+6px)] items-center gap-1.5">
      {/* An invisible copy of the text sizes the field, so it's as wide as the name. */}
      <span className="inline-grid min-w-0">
        <span aria-hidden="true" className="h-edit invisible col-start-1 row-start-1 min-w-0 overflow-hidden whitespace-pre px-1.5 py-1.5">{v || 'Name'}</span>
        {/* !text-headline: iOS forces every input to 16px (globals.css), which is
            only there to stop zoom on smaller text; this is bigger. */}
        <input form={FORM_ID} name="name" required maxLength={80} value={v} onChange={(e) => setV(e.target.value)}
               aria-label="Drill name" placeholder="Name" autoComplete="off" size={1}
               className="h-edit col-start-1 row-start-1 w-full min-w-0 rounded-small bg-transparent px-1.5 py-1.5 !text-headline text-on-surface placeholder:text-on-surface-variant hover:bg-surface-container-low focus-visible:bg-surface-container-low focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-primary" />
      </span>
      {/* A pencil, so the title reads as something you can change. */}
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
           className="h-5 w-5 shrink-0 cursor-text text-on-surface-variant">
        <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </label>
  );
}

/** Deleting a drill: a quiet line under the page, with a sheet to confirm. */
export function DeleteDrill({ id, back }: { id: string; back: string }) {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [gone, setGone] = useState('');
  const router = useRouter();
  const toast = useToast();
  return (
    <div className="text-center">
      <button type="button" className="text-tap text-body font-semibold text-on-surface-variant underline underline-offset-4"
              onClick={() => setConfirm(true)}>Delete this drill</button>
      <ConfirmSheet open={confirm} busy={deleting} title="Delete this drill?" confirmLabel="Delete"
        body="It comes out of every session that uses it. What players have already done stays in their history."
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setDeleting(true);
          const r = await deleteDrill(id).catch(offline);
          setDeleting(false); setConfirm(false);
          // In the app, not a reload, so the toast survives the move.
          if (r.ok) { toast('Drill deleted.'); router.push(back || '/coach/drills'); } else setGone(r.error);
        }} />
      {gone && <p role="alert" className="mt-3 text-body font-semibold text-on-surface">{gone}</p>}
    </div>
  );
}
