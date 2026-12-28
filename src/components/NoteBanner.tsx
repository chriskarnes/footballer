import Link from 'next/link';
import { ago, getLatestNote, getUnread } from '@/lib/notes';
import { getViewer } from '@/lib/viewer';
import { getTrainer } from '@/lib/player-week';
import { isRecent } from '@/lib/train-day';
import { Avatar } from './Avatar';

/**
 * The newest unread note from the player's trainer, on Me and on Train while
 * they wait for a week (with a week, Train's band carries it instead). A
 * brand block, so it reads as the academy speaking, with the trainer's face
 * beside their words. Renders nothing when there's nothing unread, or for
 * anyone who isn't a player here.
 *
 * On Train, one over a week old has had its turn; it's still here on Me.
 *
 * `latest`, on Me: with nothing unread, the newest note they've had stays as
 * a quiet row, so one read on Train can be found again.
 */
export async function NoteBanner({ latest = false }: { latest?: boolean }) {
  const all = await getUnread();
  const unread = latest || all.some((x) => isRecent(x.at)) ? all : [];
  const n = unread[0] ?? (latest ? await getLatestNote() : null);
  if (!n) return null;
  const trainer = await getTrainer().catch(() => null);
  // A note from another trainer here gets that trainer's initial, not the owner's photo.
  // By account where it's known (0042); two trainers can share a first name.
  const theirs = trainer?.id ? n.authorId === trainer.id : !!trainer?.name && n.author.split(' ')[0] === trainer.name;
  const { academy } = await getViewer();
  if (!unread.length) {
    return (
      <Link href="/me/notes" className="card pressable flex items-center gap-3.5 p-4">
        <Avatar name={n.author} src={theirs ? trainer?.photo ?? null : null} className="h-11 w-11 text-body-lg" />
        <span className="min-w-0 flex-1">
          <span className="block text-body-sm font-semibold text-on-surface-variant"><span className="sr-only">Latest note from </span>{n.author} · {ago(n.at, academy?.timeZone)}</span>
          <span className="mt-0.5 line-clamp-2 text-body font-medium leading-snug text-on-surface">{n.body}</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-on-surface-variant" fill="none"
             stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
      </Link>
    );
  }
  return (
    <Link href="/me/notes" className="pressable mb-6 mt-1 flex items-start gap-3.5 brand-card p-5 shadow-level2">
      <Avatar name={n.author} src={theirs ? trainer?.photo ?? null : null} className="h-11 w-11 text-body-lg" onBrand />
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold text-brand-accent">{n.author} · {ago(n.at, academy?.timeZone)}</span>
        <span className="mt-1 line-clamp-3 block text-title font-semibold leading-snug">{n.body}</span>
        {unread.length > 1 && (
          <span className="mt-3 block text-body font-semibold text-on-surface-brand-variant">+{unread.length - 1} more</span>
        )}
      </span>
    </Link>
  );
}
