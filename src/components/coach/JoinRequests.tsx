'use client';
import { NeedIcon } from './NeedIcon';
import { offline } from '@/lib/plain-error';
import { useState, useTransition } from 'react';
import { useToast } from '@/components/coach/Toast';
import { Chip } from '@/components/Chip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { answerJoinRequest } from '@/app/(app)/coach/actions';
import { assignProgram, setMembership } from '@/app/(app)/coach/content-actions';

export type JoinRequest = {
  user_id: string; name: string; message: string | null; created_at: string; when: string;
  /** From 0027: a trainer link asks the owner; a parent may be asking for their player. */
  role?: 'player' | 'trainer'; as_who?: 'player' | 'parent' | null;
};

const firstOf = (r: JoinRequest) => r.name.split(/\s+/)[0];
const whoAsks = (r: JoinRequest) => (r.role === 'trainer' ? 'Asking to join as a trainer' : r.as_who === 'parent' ? 'A parent, asking for their player' : 'Asking to join');

type Place = { kind: 'group' | 'program'; id: string; name: string };

/**
 * Players who found the academy and asked to join, oldest first, and
 * trainers who opened the trainer link. Neither answer is one tap: these are
 * strangers asking to be let in with children. Let in opens who it is, all
 * they wrote and, for a player, where to put them (a group or a program, or
 * decide later), then makes them a player (or a trainer: the owner only).
 * Decline asks first; they're told, and can ask again.
 *
 * Let in but not put where they were meant to go (it failed part way), they
 * stay on as a row with the same places, one tap each, or Later.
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
  // Players let in but not yet placed. Kept here, not read from `requests`:
  // the page comes back without them once they're in.
  const [placing, setPlacing] = useState<JoinRequest[]>([]);
  // The one being answered, and where they'd go: open until it's done.
  const [asked, setAsked] = useState<{ r: JoinRequest; yes: boolean } | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const toast = useToast();
  const left = requests.filter((r) => !gone.includes(r.user_id));
  // Each where its request was, so a row doesn't jump when it's answered.
  const rows = [...left.map((r) => ({ r, placing: false })), ...placing.map((r) => ({ r, placing: true }))]
    .sort((a, b) => a.r.created_at.localeCompare(b.r.created_at));
  if (!rows.length && !asked) return null;

  const ask = (r: JoinRequest, yes: boolean) => { setErr(''); setTo(null); setAsked({ r, yes }); };

  const answer = () => asked && start(async () => {
    const { r: who, yes } = asked;
    setErr('');
    const shown = who.role === 'trainer' ? 'trainer' : 'player';
    const r = await answerJoinRequest(who.user_id, yes, shown).catch(offline);
    if (!r.ok) { setErr(r.error); return; }
    // Only a player this let in: not one someone else answered first.
    if (yes && !r.already && shown === 'player' && to) {
      const put = await placeIn(who, to);
      if (!put.ok) { setErr(put.error); setPlacing((p) => [...p, who]); }
      else toast(`Let in. ${put.said}`);
    } else toast(r.already ? 'Someone already answered that one.' : yes ? 'Let in.' : 'Declined.');
    setGone((g) => [...g, who.user_id]);
    setAsked(null);
  });

  const later = (id: string) => setPlacing((p) => p.filter((x) => x.user_id !== id));
  const placeIn = async (r: JoinRequest, at: Place): Promise<{ ok: true; said: string } | { ok: false; error: string }> => {
    const first = firstOf(r);
    const res = await (at.kind === 'group' ? setMembership(at.id, r.user_id, true) : assignProgram(r.user_id, at.id)).catch(offline);
    return res.ok ? { ok: true, said: at.kind === 'group' ? `${first} is in ${at.name}.` : `${first} is on ${at.name}.` } : res;
  };
  const place = (r: JoinRequest, at: Place) => start(async () => {
    setErr('');
    const res = await placeIn(r, at);
    if (!res.ok) { setErr(res.error); return; }
    later(r.user_id);
    toast(res.said);
  });

  return (
    // A row each, as compact as a list row: who, who's asking, the start
    // of their message (all of it is in the sheet), and the two answers small.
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
                  {whoAsks(r)} · {r.when}
                </span>
              </p>
              {r.message && <p className="line-clamp-3 break-words text-body-sm text-on-surface-variant">{r.message}</p>}
              {r.role === 'trainer' && !owner && <p className="text-body-sm text-on-surface-variant">Only the owner can let trainers in.</p>}
            </div>
            {!(r.role === 'trainer' && !owner) && (
              <div className="flex shrink-0 gap-2">
                {/* Named, so a list of them reads "Let Sam in", not "Let in, Let in". */}
                <button type="button" disabled={busy} className="btn-ghost btn-sm pressable font-bold" onClick={() => ask(r, true)}
                        aria-label={r.role === 'trainer' ? `Let ${r.name} in as trainer` : `Let ${r.name} in`}>
                  Let in
                </button>
                <button type="button" disabled={busy} className="btn-ghost btn-sm pressable" onClick={() => ask(r, false)}
                        aria-label={`Decline ${r.name}`}>Decline</button>
              </div>
            )}
          </div>
        </li>
      ))}
      {err && !asked && <li role="alert" className="py-2.5 pl-4 pr-3 text-body font-semibold text-on-surface">{err}</li>}
      {asked && <li className="contents">{sheet(asked.r, asked.yes)}</li>}
    </>
  );

  function sheet(r: JoinRequest, yes: boolean) {
    const trainer = r.role === 'trainer';
    const chip = (at: Place) => {
      const on = to?.id === at.id;
      return <Chip key={at.id} on={on} disabled={busy} onClick={() => setTo(on ? null : at)}>{at.name}</Chip>;
    };
    return (
      <ConfirmSheet open busy={busy} title={yes ? `Let ${r.name} in?` : `Decline ${r.name}?`}
        confirmLabel={yes ? (trainer ? 'Let in as trainer' : 'Let in') : 'Decline'}
        onCancel={() => { setAsked(null); setErr(''); }} onConfirm={answer}
        body={<div className="-mx-1 max-h-[55dvh] space-y-4 overflow-y-auto px-1 outline-none">
          <p>{yes ? <>{whoAsks(r)} · {r.when}</> : 'They’re told you said no, and can ask again.'}</p>
          {yes && r.message && <p className="whitespace-pre-line break-words rounded-large bg-surface-container-low px-4 py-3 text-on-surface">{r.message}</p>}
          {yes && trainer && <p>Trainers see every player and every note.</p>}
          {yes && !trainer && !!(groups.length || programs.length) && (
            <div role="group" aria-label="Where they go" className="space-y-3">
              <p className="font-bold text-on-surface">Where do they go? <span className="font-medium text-on-surface-variant">You can decide later.</span></p>
              {!!groups.length && <div><p className="mb-1.5">A group</p><div className="flex flex-wrap gap-2 p-0.5">{groups.map((g) => chip({ kind: 'group', ...g }))}</div></div>}
              {!!programs.length && <div><p className="mb-1.5">{groups.length ? 'Or a program of their own' : 'A program of their own'}</p><div className="flex flex-wrap gap-2 p-0.5">{programs.map((p) => chip({ kind: 'program', ...p }))}</div></div>}
            </div>
          )}
          {err && <p role="alert" className="font-semibold text-on-surface">{err}</p>}
        </div>} />
    );
  }

  // Where a player let in but not placed goes, as one wrapping line of chips:
  // groups, then programs, then Later. First name only: that's all a chip needs.
  function chooser(r: JoinRequest) {
    const first = firstOf(r);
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
