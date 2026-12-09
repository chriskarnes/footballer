import { AddLink } from './AddLink';
import { NoteButton } from './NoteDialog';
import { NudgeAll } from './NudgeAll';
import { PageHead } from './PageHead';
import { PLAYER_VIEWS, ViewTabs } from './ViewTabs';

/**
 * The Players header, the same on the list and the week, so switching views
 * moves nothing but what's under the tabs: the title, Nudge all, Send a note
 * and + Invite player on the right, and the two views as its last line.
 * Inside a <NoteProvider>, for Send a note.
 */
export function PlayersHead({ on, group, behind, listed, anyone, children }: {
  on: '/coach' | '/coach/week';
  /** The group the page is narrowed to: kept across the tabs, and who a note goes to. */
  group?: string;
  behind: { id: string; name: string; body: string }[];
  /** Anyone on this list, to send a note to. */
  listed: boolean;
  /** Anyone in the academy: before then, the page itself is the invite. */
  anyone: boolean;
  children?: React.ReactNode;
}) {
  return (
    // Invite is always the filled button: inviting is how an academy grows.
    // On a phone the three don't fit on a line, so it takes a row of its own
    // and the other two share the next.
    <PageHead title="Players" actionRow
              tabs={<ViewTabs tabs={PLAYER_VIEWS} on={on} query={group ? `group=${group}` : undefined} />}
              action={<>
                <NudgeAll className="flex-1 lg:flex-none" people={behind} />
                {listed && <NoteButton group={group} className="btn-ghost btn-sm pressable flex-1 lg:flex-none">Send a note</NoteButton>}
                {anyone && <AddLink href="/coach/team#invite" className="order-first w-full lg:order-none lg:w-auto">Invite player</AddLink>}
              </>}>
      {children}
    </PageHead>
  );
}
