import { render, type Look } from './email-shell';

/**
 * What each email says. Plain words, one thing to do, and nothing about a
 * child beyond their first name. The rules for who gets one are in
 * email-rules.ts; the sending is in notify.ts.
 */
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** To the platform's admins: someone filled in Get started. */
export function newRequestEmail(p: { to: string; name: string; email: string; academy: string; details: string[]; message: string; link: string }) {
  return render({
    to: p.to, subject: oneLine(`New trainer request: ${p.academy}`), title: 'New trainer request',
    paras: [
      `${p.name} (${p.email}) asked for a page for ${p.academy}.`,
      ...(p.details.length ? [p.details.join(' · ')] : []),
      ...(p.message ? [{ quote: p.message }] : []),
      { label: 'Open the request', href: p.link },
      `Reply to this email to write to ${p.name.split(' ')[0]}.`,
    ],
  });
}

/** To a trainer an admin approved: the link that makes the academy theirs. */
export function claimEmail(p: { to: string; first: string; academy: string; address: string; link: string }) {
  return render({
    to: p.to, subject: oneLine(`${p.academy} is ready on Train.futbol`), title: 'Your page is ready',
    paras: [
      `Hi ${p.first},`,
      `${p.academy} is ready at ${p.address}. Open this link and sign in with this email address to make it yours.`,
      { label: 'Claim your page', href: p.link },
      'A short checklist then walks you through your first drills, a session and a program, and your players’ invite link.',
      'Any questions, just reply to this email.',
    ],
  });
}

type Footed = { off: string; look: Look };
const foot = (why: string, off: string) => [why, { label: 'Turn these emails off', href: off }];

/** To an academy's trainers: someone's asking to join. */
export function joinAskEmail(p: Footed & { to: string; who: string; role: 'player' | 'trainer'; message: string; link: string }) {
  const as = p.role === 'trainer' ? ' as a trainer' : '';
  return render({
    to: p.to, look: p.look, subject: oneLine(`${p.who} wants to join ${p.look.name}${as}`), title: `${p.who} wants to join`,
    paras: [
      p.role === 'trainer'
        ? `${p.who} opened your trainer link and asked to join. If you let them in, they’ll see every player and every note.`
        : `${p.who} asked to join ${p.look.name}. They can’t train until you let them in.`,
      ...(p.message ? [{ quote: p.message }] : []),
      { label: 'Answer the request', href: p.link },
    ],
    foot: foot(`You get this because you train at ${p.look.name}.`, p.off),
  });
}

/** To someone let in. */
export function letInEmail(p: Footed & { to: string; role: 'player' | 'trainer'; link: string }) {
  return render({
    to: p.to, look: p.look, subject: oneLine(`You’re in at ${p.look.name}`), title: 'You’re in',
    paras: p.role === 'trainer'
      ? [`You’re a trainer at ${p.look.name} now. Your players, groups and library are ready.`, { label: 'Open your players', href: p.link }]
      : [`${p.look.name} let you in. Open the app and sign in with this email address to see your training.`, { label: 'Open the app', href: p.link }],
    foot: foot(`You get this because you asked to join ${p.look.name}.`, p.off),
  });
}

/** A trainer's note or nudge. `player` is set when the inbox is a parent's or guardian's. */
export function noteEmail(p: Footed & { to: string; from: string; body: string; player: string | null; link: string }) {
  return render({
    to: p.to, look: p.look,
    subject: oneLine(p.player ? `A note for ${p.player} from ${p.from}` : `A note from ${p.from}`),
    title: p.player ? `A note for ${p.player}` : `A note from ${p.from}`,
    paras: [...(p.player ? [`From ${p.from}:`] : []), { quote: p.body }, { label: 'Open the app', href: p.link }],
    foot: foot(`You get this because ${p.player ?? 'you'} train${p.player ? 's' : ''} with ${p.look.name}. Replies don’t reach your trainer.`, p.off),
  });
}
