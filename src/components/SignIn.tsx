'use client';
import { LegalLinks } from './LegalLinks';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { browserClient } from '@/lib/supabase/client';
import { pendingPlan, pendingWorkout } from '@/lib/pending';
import { safeNext } from '@/lib/safe-next';
import { limitMessage } from '@/lib/sign-in-errors';
import { CONTACT_EMAIL } from '@/lib/legal';

/**
 * Email in, sign-in code out (the email carries a link as well). One card, both states: the form, then "check your
 * email" in the same place, so the page doesn't jump when it's sent.
 *
 * `next` is where the emailed link lands once it has signed you in. `title`
 * heads the card when the page around it doesn't already say what this is
 * for — the join page uses it for "Join as a player".
 */
const ASKED_FOR = 'signin-next';
/** Digits in the emailed code. Must match Supabase's "Email OTP Length" (Auth → Providers → Email), 6 to 10; 6 is the shortest it allows. */
const CODE_LENGTH = 6;
/** Where a sign-in goes next: auth/land sends a trainer from a player tab on to the trainer area. */
const landing = (next: string) => `/auth/land?next=${encodeURIComponent(safeNext(next, '/me'))}`;

export function SignIn({ next: given = '/me', title, button = 'Email me a sign-in code', note, recall = false }: {
  next?: string; title?: string; button?: string; note?: string;
  /** A link that failed: go where the first one was going (a claim, the trainer area), if this browser asked for it. */
  recall?: boolean;
}) {
  const [next, setNext] = useState(given);
  useEffect(() => {
    if (!recall) return;
    try {
      const kept = JSON.parse(localStorage.getItem(ASKED_FOR) ?? 'null') as { next: string; at: number } | null;
      if (kept && Date.now() - kept.at < 24 * 3600_000) setNext(safeNext(kept.next, given));
    } catch { /* storage off */ }
  }, [recall, given]);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // Read after mount: localStorage doesn't exist on the server, and a line that
  // appears only after hydration is better than a hydration mismatch.
  const [waiting, setWaiting] = useState<string | null>(null);
  // On the home-screen app the email's link opens in Safari, signs in there,
  // and uses up the code with it: here it's the code or nothing.
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  }, []);
  useEffect(() => {
    const session = !!pendingWorkout.peek(), week = !!pendingPlan.peek();
    setWaiting(session && week ? 'Your last session and your week are waiting. Sign in and they’re saved.'
      : session ? 'Your last session is waiting. Sign in and it’s saved to your training.'
      : week ? 'Your week is waiting. Sign in and it’s saved as your active plan.' : null);
  }, []);

  async function send(): Promise<boolean> {
    if (!email.trim()) { setErr('Enter your email first.'); return false; }
    setErr(''); setBusy(true);
    try {
      const db = browserClient();
      const { error } = await db.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (!error) { try { localStorage.setItem(ASKED_FOR, JSON.stringify({ next, at: Date.now() })); } catch { /* storage off */ } }
      if (error) {
        console.error(error);
        // A limit says which one (this address, this network, or the app's
        // emails for the hour); anything else is the address.
        setErr(limitMessage(error, CONTACT_EMAIL) ?? 'Couldn’t send the code. Check the address and try again.');
        return false;
      }
      setSent(true);
      return true;
    } catch (e) {
      console.error(e);
      setErr('Couldn’t send the code. Try again in a moment.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  const [resent, setResent] = useState(false);

  // The code in the same email signs in right here. The link can't always:
  // it opens in the mail app's browser, or Safari, never in the installed
  // app, which keeps its own sign-in apart from Safari's.
  // The last digit sends the code by itself, and the button can too: one check at a time.
  const verifying = useRef(false);
  const codeInput = useRef<HTMLInputElement>(null);
  async function verify(typed = code) {
    if (verifying.current) return;
    const token = typed.replace(/\D/g, '');
    if (token.length < CODE_LENGTH) return setErr(`Type all ${CODE_LENGTH} digits from the email.`);
    verifying.current = true; setErr(''); setBusy(true);
    try {
      const { error } = await browserClient().auth.verifyOtp({ email: email.trim(), token, type: 'email' });
      if (error) {
        // A team on one Wi-Fi checking codes together can hit the network's limit: not a wrong code.
        const limit = limitMessage(error);
        setErr(limit ?? 'That code didn’t work. Type it again, or send a new one.');
        // A wrong code is retyped from the first box; one held by a limit is kept to try again.
        if (!limit) setCode('');
        verifying.current = false; setBusy(false);
        codeInput.current?.focus();
        return;
      }
      // A full load, so every page reads the new account from the start.
      window.location.assign(landing(next));
    } catch {
      setErr('Couldn’t reach us. Check your signal and try again.');
      verifying.current = false; setBusy(false);
    }
  }

  if (sent) return (
    // A phone's width at most: on a laptop's wide page a sign-in card that
    // spans it all, boxes and button stretched to match, looked absurd.
    <form className="card max-w-md p-5" onSubmit={(e) => { e.preventDefault(); verify(); }}>
      <div role="status">
        <div className="h-card">Check your email</div>
        <p className="mt-1.5 text-body leading-relaxed text-on-surface-variant">
          We emailed a code to <b className="font-semibold text-on-surface">{email.trim()}</b>. Type it here.
          {/* The email carries a link too. In the installed app it must not be
              tapped; with something waiting, only this browser can save it. */}
          {installed
            ? <>{' '}<b className="font-semibold text-on-surface">Don&rsquo;t tap the link in the email</b>: it opens in another browser and uses up the code.</>
            : waiting ? <>{' '}That saves what&rsquo;s waiting.</> : null}
        </p>
      </div>
      <CodeBoxes value={code} inputRef={codeInput} busy={busy} invalid={!!err}
                 onChange={(digits) => {
                   setCode(digits);
                   if (digits) setErr('');
                   if (digits.length === CODE_LENGTH) verify(digits);
                 }} />
      <button type="submit" disabled={busy} className="btn-primary pressable mt-3 w-full">
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      {err && <p id="signin-error" role="alert" className="mt-3 text-body-sm font-semibold text-on-surface">{err}</p>}
      {resent && !err && <p role="status" className="mt-3 text-body-sm font-semibold text-on-surface">New code sent. Use the newest email.</p>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {/* A wrong or old code: a new one to the same address, no retyping. */}
        <button type="button" disabled={busy} onClick={() => { setCode(''); setResent(false); codeInput.current?.focus(); send().then(setResent); }}
                className="min-h-11 text-body-sm font-semibold text-on-surface-variant underline underline-offset-4">
          Send a new code
        </button>
        <button type="button" onClick={() => { setSent(false); setErr(''); setCode(''); }}
                className="min-h-11 text-body-sm font-semibold text-on-surface-variant underline underline-offset-4">
          Use a different email
        </button>
      </div>
    </form>
  );

  return (
    <form className="card max-w-md p-5" onSubmit={(e) => { e.preventDefault(); send(); }}>
      {title && <div className="h-card mb-1">{title}</div>}
      {/* The reason most people are here: they just finished a session. */}
      {waiting && <p className="mb-1 text-body font-medium leading-snug text-on-surface">{waiting}</p>}
      <p className="mb-4 text-body leading-snug text-on-surface-variant">
        {note ?? 'No password. We’ll email you a code.'}
      </p>
      <label className="text-field">
        <input
          value={email} onChange={(e) => setEmail(e.target.value)} type="email"
          placeholder="you@example.com" aria-label="Email"
          aria-invalid={err ? true : undefined} aria-describedby={err ? 'signin-error' : undefined}
          // inputMode + autoComplete get the right keyboard and offer the saved
          // address, which is most of what makes a mobile form feel native.
          inputMode="email" autoComplete="email" enterKeyHint="send"
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
        />
      </label>
      <button type="submit" disabled={busy} className="btn-primary pressable mt-3 w-full">
        {busy ? 'Sending…' : button}
      </button>
      {err && <p id="signin-error" role="alert" className="mt-3 text-body-sm font-semibold text-on-surface">{err}</p>}
      <LegalLinks parentLine={!next?.startsWith('/coach')} />
    </form>
  );
}

/**
 * The code as a row of boxes, one digit each, drawn under one real input.
 * Boxes are what people expect a code to look like; one input is what keeps
 * the keyboard's "From Mail" suggestion and pasting working, which a separate
 * input per box breaks in some browsers. The input lies over the whole row,
 * invisible, so a tap anywhere on it types; its caret is held at the end, so
 * the boxes fill left to right and Backspace empties the last one.
 */
function CodeBoxes({ value, onChange, inputRef, busy, invalid }: {
  value: string; onChange: (digits: string) => void;
  inputRef: RefObject<HTMLInputElement | null>; busy: boolean; invalid: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const set = (digits: string) => { if (digits !== value) onChange(digits); };
  const toEnd = (el: HTMLInputElement) => {
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
  };
  // In two halves, 123 456, so a code read off another screen is easy to keep your place in.
  const half = CODE_LENGTH % 2 ? CODE_LENGTH : CODE_LENGTH / 2;
  const at = Math.min(value.length, CODE_LENGTH - 1);
  const box = (i: number) => {
    const here = focused && i === at;
    return (
      <span key={i} className={`flex h-14 w-11 min-w-0 shrink items-center justify-center rounded-small border bg-surface-container-lowest font-brand text-display-sm font-bold tabular-nums text-on-surface transition-colors duration-short2 ${
        here ? 'border-primary ring-1 ring-inset ring-primary' : 'border-outline'}`}>
        {value[i] ?? (here && !busy ? <span className="h-6 w-0.5 animate-pulse bg-on-surface motion-reduce:animate-none" /> : null)}
      </span>
    );
  };
  const all = Array.from({ length: CODE_LENGTH }, (_, i) => i);
  return (
    // As wide as the boxes, which are a digit's width each (narrower on a
    // small phone), not stretched across the card; the input lies over just them.
    <div className="relative mt-4 w-fit max-w-full">
      <div aria-hidden="true" className="flex gap-3">
        <div className="flex min-w-0 gap-1.5">{all.slice(0, half).map(box)}</div>
        {half < CODE_LENGTH && <div className="flex min-w-0 gap-1.5">{all.slice(half).map(box)}</div>}
      </div>
      <input
        ref={inputRef} value={value} readOnly={busy} autoFocus
        type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" enterKeyHint="go"
        autoCorrect="off" spellCheck={false}
        aria-label={`Sign-in code, ${CODE_LENGTH} digits`} aria-invalid={invalid || undefined}
        aria-describedby={invalid ? 'signin-error' : undefined}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          // A whole code arriving at once (the keyboard's suggestion) lands
          // after anything typed: it's the newest digits that count. A digit
          // typed past the end is dropped.
          set(digits.length - value.length >= CODE_LENGTH ? digits.slice(-CODE_LENGTH) : digits.slice(0, CODE_LENGTH));
        }}
        onPaste={(e) => {
          // A pasted code replaces what's there; a line of the email with
          // the code in it pastes as just the code.
          const text = e.clipboardData.getData('text');
          const digits = text.match(new RegExp(`\\d{${CODE_LENGTH}}`))?.[0] ?? text.replace(/\D/g, '');
          e.preventDefault();
          if (busy || !digits) return;
          set(digits.length >= CODE_LENGTH ? digits.slice(0, CODE_LENGTH) : (value + digits).slice(0, CODE_LENGTH));
        }}
        onFocus={(e) => { setFocused(true); toEnd(e.currentTarget); }}
        onBlur={() => setFocused(false)}
        onSelect={(e) => toEnd(e.currentTarget)}
        // Invisible but there: transparent text and caret, no outline (the
        // box being typed in shows where you are), and no autofill tint.
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-title-sm text-transparent caret-transparent outline-none selection:bg-transparent autofill:[-webkit-text-fill-color:transparent] autofill:[transition:background-color_1000000s]"
      />
    </div>
  );
}
