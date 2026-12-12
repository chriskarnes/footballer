import { NoteButton } from './NoteDialog';
import { InviteButton } from './InviteDialog';
import { PageHead } from './PageHead';
import { PLAYER_VIEWS, ViewTabs } from './ViewTabs';

/**
 * The Players header, the same on the list and the week, so switching views
 * moves nothing but what's under the tabs: the title, + Invite player and
 * Send a note on the right, and the two views as its last line. Nudge all
 * isn't here: it's beside the words that say who needs one (the list's
 * Needs you card, the week's line under the title). Inside a
 * <NoteProvider>, for Send a note.
 */
export function PlayersHead({ on, group, invite, listed, anyone, children }: {
  on: '/coach' | '/coach/week';
  /** The group the page is narrowed to: kept across the tabs, and who a note goes to. */
  group?: string;
  /** The player invite link's path (/join/…), opened in place; null before there is one. */
  invite: string | null;
  /** Anyone on this list, to send a note to. */
  listed: boolean;
  /** Anyone in the academy: before then, the page itself is the invite. */
  anyone: boolean;
  children?: React.ReactNode;
}) {
  return (
    // Invite is always the filled button: inviting is how an academy grows.
    // On a phone the two share one row under the title, Invite first.
    <PageHead title="Players" actionRow
              tabs={<ViewTabs tabs={PLAYER_VIEWS} on={on} query={group ? `group=${group}` : undefined} />}
              action={<>
                {anyone && <InviteButton path={invite} className="flex-1 lg:flex-none" />}
                {listed && <NoteButton group={group} className="btn-ghost btn-sm pressable flex-1 lg:flex-none">Send a note</NoteButton>}
              </>}>
      {children}
    </PageHead>
  );
}
