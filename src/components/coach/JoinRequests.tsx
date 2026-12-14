'use client';
import { NeedIcon } from './NeedIcon';
import { offline } from '@/lib/plain-error';
import { useState, useTransition } from 'react';
import { useToast } from '@/components/coach/Toast';
import { Chip } from '@/components/Chip';
import { answerJoinRequest } from '@/app/(app)/coach/actions';
import { assignProgram, setMembership } from '@/app/(app)/coach/content-actions';

export type JoinRequest = {
  user_id: string; name: string; message: string | null; created_at: string; when: string;
  /** From 0027: a trainer link asks the owner; a parent may be asking for their player. */
  role?: 'player' | 'trainer'; as_who?: 'player' | 'parent' | null;
};

type Place = { kind: 'group' | 'program'; id: string; name: string };

/**
 * Players who found the academy and asked to join, oldest first, and
 * trainers who opened the trainer link. Let in makes them a player (or a
 * trainer: the owner only); Decline tells them so, and they can ask again.
 *
 * A player let in stays on as a light question: a group to put them in or a
 * program to give them, one tap each, or Later. Nothing waits on it: left
 * alone, they're on automatic weeks like anyone with neither.
 *
 * Rows only (<li>s), for the Players page's Needs you card to hold between
 * its other rows; nothing at all when no one is asking or being placed.
 */
export function JoinRequests({ requests, owner, groups = [], programs = [] }: {
  requests: JoinRequest[]; owner: boolean;
  /** Running groups, for a player just let in. */
  groups?: { id: string; name: string }[];
  /** Programs with sessions in them, to give a player just let in. */
  programs?: { id: string; name: string }[];
}) {
  const [gone, setGone] = useState<string[]>([]);
  // Players just let in, being placed. Kept here, not read from `requests`:
  // the page comes back without them once they're in.
  const [placing, setPlacing] = useState<JoinRequest[]>([]);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const toast = useToast();
  const left = requests.filter((r) => !gone.includes(r.user_id));
  // Each where its request was, so a row doesn't jump when it's answered.
  const rows = [...left.map((r) => ({ r, placing: false })), ...placing.map((r) => ({ r, placing: true }))]
    .sort((a, b) => a.r.created_at.localeCompare(b.r.created_at));
  if (!rows.length) return null;

  const answer = (id: string, yes: boolean) => start(async () => {
    const asked = requests.find((x) => x.user_id === id);
    const shown = asked?.role === 'trainer' ? 'trainer' : 'player';
    const r = await answerJoinRequest(id, yes, shown).catch(offline);
    if (r.ok) {
      setGone((g) => [...g, id]);
      // Only a player this tap let in: not a trainer, nor one someone else answered first.
      if (yes && !r.already && shown === 'player' && asked && (groups.length || programs.length)) setPlacing((p) => [...p, asked]);
      toast(r.already ? 'Someone already answered that one.' : yes ? 'Let in.' : 'Declined.');
    }
    else setErr(r.error);
  });

  const later = (id: string) => setPlacing((p) => p.filter((x) => x.user_id !== id));
  const place = (r: JoinRequest, to: Place) => start(async () => {
    setErr('');
    const first = r.name.split(/\s+/)[0];
    const res = await (to.kind === 'group' ? setMembership(to.id, r.user_id, true) : assignProgram(r.user_id, to.id)).catch(offline);
    if (!res.ok) { setErr(res.error); return; }
    later(r.user_id);
    toast(to.kind === 'group' ? `${first} is in ${to.name}.` : `${first} is on ${to.name}.`);
  });

  return (
    // A row each, as compact as a list row: who, who's asking, their message
    // on one line (its whole text on hover), and the two answers small.
    <>
      {rows.map(({ r, placing: open }) => open ? chooser(r) : (
        // On a phone the answers go under the words: beside them, the name was squeezed out.
        <li key={r.user_id} className="flex items-start gap-3 py-3 pl-3.5 pr-3 sm:items-center">
          <NeedIcon kind="join" />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="truncate text-body font-bold text-on-surface">{r.name}</span>
                {/* The card has no "Asking to join" over it any more, so each row says it. */}
                <span className="text-body-sm text-on-surface-variant">
                  {r.role === 'trainer' ? 'Asking to join as a trainer' : r.as_who === 'parent' ? 'A parent, asking for their player' : 'Asking to join'} · {r.when}
                </span>
              </p>
              {r.message && <p className="truncate text-body-sm text-on-surface-variant" title={r.message}>{r.message}</p>}
              {r.role === 'trainer' && !owner && <p className="text-body-sm text-on-surface-variant">Only the owner can let trainers in.</p>}
            </div>
            {!(r.role === 'trainer' && !owner) && (
              <div className="flex shrink-0 gap-2">
                {/* Named, so a list of them reads "Let Sam in", not "Let in, Let in". */}
                <button type="button" disabled={busy} className="btn-ghost btn-sm pressable font-bold" onClick={() => answer(r.user_id, true)}
                        aria-label={r.role === 'trainer' ? `Let ${r.name} in as trainer` : `Let ${r.name} in`}>
                  Let in
                </button>
                <button type="button" disabled={busy} className="btn-ghost btn-sm pressable" onClick={() => answer(r.user_id, false)}
                        aria-label={`Decline ${r.name}`}>Decline</button>
              </div>
            )}
          </div>
        </li>
      ))}
      {err && <li role="alert" className="py-2.5 pl-4 pr-3 text-body font-semibold text-on-surface">{err}</li>}
    </>
  );

  // Where a player just let in goes, as one wrapping line of chips: groups,
  // then programs, then Later. First name only: that's all a chip needs.
  function chooser(r: JoinRequest) {
    const first = r.name.split(/\s+/)[0];
    return (
      <li key={r.user_id} role="group" aria-label={`Where ${first} goes`} className="flex flex-wrap items-center gap-2 py-2.5 pl-4 pr-3">
        <span className="text-body text-on-surface">
          <b className="font-bold">{first}&rsquo;s in.</b> {groups.length ? 'Put them in' : 'Give them'}
        </span>
        {groups.map((g) => (
          <Chip key={g.id} on={false} disabled={busy} label={`Put ${first} in ${g.name}`}
                onClick={() => place(r, { kind: 'group', ...g })}>{g.name}</Chip>
        ))}
        {!!groups.length && !!programs.length && <span className="text-body text-on-surface-variant">or give them</span>}
        {programs.map((p) => (
          <Chip key={p.id} on={false} disabled={busy} label={`Give ${first} ${p.name}, on their own`}
                onClick={() => place(r, { kind: 'program', ...p })}>{p.name}</Chip>
        ))}
        <button type="button" disabled={busy} onClick={() => later(r.user_id)}
                className="inline-flex min-h-11 items-center px-1 text-body-sm font-semibold text-on-surface-variant underline underline-offset-4">Later</button>
      </li>
    );
  }
}
