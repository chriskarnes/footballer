'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { giveProgram, unassignProgram } from '@/app/coach/content-actions';
import { offline } from '@/lib/plain-error';
import { nameList } from '@/lib/program-players';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { useToast } from './Toast';

type Candidate = { userId: string; name: string; detail: string; built: boolean };

const first = (name: string) => name.split(/\s+/)[0];
/** Rows shown before "Show all": the weeks below are what the page is for. */
const SHOWN = 6;

/**
 * Who's on a program: groups following it (their week is the group's), then
 * players given it straight (their own week 1, the day it was given). Each
 * name opens their page. Add players finds and ticks several at once; a
 * player given it straight can be taken off, asked first.
 */
export function ProgramPlayers({ programId, programName, groups, players, candidates, anyone, failed = false }: {
  programId: string; programName: string;
  /** "Week 3 of 8 · 5 players". */
  groups: { id: string; name: string; line: string }[];
  /** Given it straight: "Week 2 of 6", "Finished". */
  players: { userId: string; name: string; line: string }[];
  /** Active players not given it straight, in the order to offer them. */
  candidates: Candidate[];
  /** Any players at all, to say why there's no Add. */
  anyone: boolean;
  /** Players couldn't be read: say so, rather than "No one's on it". */
  failed?: boolean;
}) {
  const [picking, setPicking] = useState(false);
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState<{ userId: string; name: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const shown = all ? players : players.slice(0, SHOWN);

  const take = () => {
    const who = removing;
    if (!who) return;
    start(async () => {
      const r = await unassignProgram(who.userId, programId).catch(offline);
      // Closed either way: left open, it would hide the error drawn behind it.
      setRemoving(null);
      if (!r.ok) { setErr(r.error); return; }
      toast(`${first(who.name)} is off ${programName}.`); router.refresh();
    });
  };

  return (
    <section className="mt-8" aria-labelledby="program-players">
      <div className="flex items-center justify-between gap-3">
        <h2 id="program-players" className="h-card text-display-sm">Players</h2>
        {!picking && !!candidates.length && (
          <button type="button" onClick={() => { setErr(''); setPicking(true); }} className="btn-ghost btn-sm pressable">Add players</button>
        )}
      </div>
      <div className="card mt-3 overflow-hidden">
        {failed ? (
          <p className="px-4 py-4 text-body text-on-surface-variant">Couldn&rsquo;t load your players. Refresh to try again.</p>
        ) : groups.length || players.length ? (
          <ul className="divide-y divide-outline-variant">
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/coach/groups/${g.id}`} className="group block px-4 py-3">
                  <span className="block truncate text-body-lg font-semibold text-on-surface group-hover:underline group-hover:underline-offset-4">{g.name}</span>
                  <span className="block text-body-sm text-on-surface-variant">Group · {g.line}</span>
                </Link>
              </li>
            ))}
            {shown.map((p) => (
              <li key={p.userId} className="flex items-center justify-between gap-3 px-4 py-3">
                <Link href={`/coach/players/${p.userId}`} className="group min-w-0 flex-1">
                  <span className="block truncate text-body-lg font-semibold text-on-surface group-hover:underline group-hover:underline-offset-4">{p.name}</span>
                  <span className="block text-body-sm leading-snug text-on-surface-variant">{p.line}</span>
                </Link>
                {/* Quiet text, as the weeks' actions are: a pill on every row was a column of them. */}
                <button type="button" disabled={busy} onClick={() => { setErr(''); setRemoving(p); }}
                        className="shrink-0 text-body-sm font-semibold text-on-surface-variant underline underline-offset-4"
                        aria-label={`Take ${first(p.name)} off ${programName}`}>Take off</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-4 text-body text-on-surface-variant">
            {anyone ? `No one’s on it yet. ${candidates.length ? 'Add players, or choose' : 'Choose'} it for a group under Group details.`
              : <>No players yet. Invite them from <Link href="/coach" className="font-semibold text-on-surface underline underline-offset-4">Players</Link>.</>}
          </p>
        )}
        {!all && players.length > SHOWN && (
          <div className="border-t border-outline-variant px-4 py-2.5">
            <button type="button" onClick={() => setAll(true)} className="text-body-sm font-semibold text-on-surface underline underline-offset-4">
              Show all {players.length}
            </button>
          </div>
        )}
        {picking && <Picker programId={programId} programName={programName} candidates={candidates} onClose={() => setPicking(false)} />}
      </div>
      {!!players.length && !candidates.length && anyone && !failed && (
        <p className="mt-2 text-body-sm text-on-surface-variant">Every active player is on it.</p>
      )}
      {err && <p role="alert" className="mt-2 text-body font-semibold text-on-surface">{err}</p>}
      <ConfirmSheet open={!!removing} busy={busy} title={`Take ${removing ? first(removing.name) : ''} off ${programName}?`} confirmLabel="Take off"
        body={`${removing ? first(removing.name) : 'They'} stops getting its sessions from this week on. What they’ve done stays in their history, and you can add them back.`}
        onCancel={() => setRemoving(null)} onConfirm={take} />
    </section>
  );
}

/**
 * Finding players and ticking them, then one Add. A search box over a list
 * cut to the first few, as a group's Add players does: at thirty players a
 * full tick-list was a page to scroll. Ticks stay through a search.
 */
function Picker({ programId, programName, candidates, onClose }: {
  programId: string; programName: string; candidates: Candidate[]; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const router = useRouter();
  const toast = useToast();

  const words = q.trim().toLowerCase();
  const found = words ? candidates.filter((p) => p.name.toLowerCase().includes(words)) : candidates;
  const LIMIT = 8;
  const shown = words || all ? found : found.slice(0, LIMIT);
  const chosen = candidates.filter((p) => picked.has(p.userId));
  // Said before Add, not after: switching takes their built weeks away.
  const built = chosen.filter((p) => p.built).map((p) => p.name);
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const add = () => start(async () => {
    setErr('');
    const r = await giveProgram(programId, [...picked]).catch(offline);
    if (!r.ok) {
      setErr(r.error);
      // Given, but a switch didn't take: the list above has changed all the same.
      if ('given' in r && r.given) { setPicked(new Set()); router.refresh(); }
      return;
    }
    toast(chosen.length === 1 ? `${first(chosen[0].name)} is on ${programName}.` : `${chosen.length} players are on ${programName}.`);
    onClose(); router.refresh();
  });

  return (
    <div className="border-t border-outline-variant px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-body font-bold text-on-surface">Add players to {programName}</p>
        <button type="button" onClick={onClose} className="btn-ghost btn-sm pressable shrink-0">Cancel</button>
      </div>
      <p className="mt-0.5 text-body-sm text-on-surface-variant">Each starts at week 1 today and goes at their own pace.</p>
      <label className="text-field mt-3">
        <span className="sr-only">Find a player</span>
        <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player by name" autoComplete="off" />
      </label>
      {shown.length ? (
        <ul className="mt-3 divide-y divide-outline-variant rounded-large border border-outline-variant">
          {shown.map((p) => (
            <li key={p.userId}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5">
                <input type="checkbox" className="mt-1 size-4.5 shrink-0" checked={picked.has(p.userId)} onChange={() => toggle(p.userId)} />
                <span className="min-w-0">
                  <span className="block truncate text-body font-bold text-on-surface">{p.name}</span>
                  <span className="block text-body-sm leading-snug text-on-surface-variant">{p.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-body text-on-surface-variant">No one called &ldquo;{q.trim()}&rdquo; who isn&rsquo;t on it already.</p>
      )}
      {!words && !all && found.length > LIMIT && (
        <button type="button" onClick={() => setAll(true)} className="mt-2.5 text-body-sm font-semibold text-on-surface underline underline-offset-4">
          Show all {found.length}
        </button>
      )}
      {!!built.length && (
        <p className="mt-3 text-body-sm leading-snug text-on-surface">
          {nameList(built)} {built.length === 1 ? 'is' : 'are'} on built weeks. Adding switches them to programs: their built weeks from this week on go, and what they&rsquo;ve done stays.
        </p>
      )}
      {err && <p role="alert" className="mt-2.5 text-body font-semibold text-on-surface">{err}</p>}
      <button type="button" disabled={busy || !picked.size} onClick={add} className="btn-primary btn-sm pressable mt-3">
        {busy ? 'Adding…' : picked.size ? `Add ${picked.size} ${picked.size === 1 ? 'player' : 'players'}` : 'Add players'}
      </button>
    </div>
  );
}
