# Trainer side: UX check and plan

December 28, 2026, against commit `dedb2cf`, on the local dev server with the Kestrel demo, signed in as its owner. No app code was changed.

**Seen on screen (laptop and phone):** Players, This week, Nudge all, Send a note, letting someone in, a group and its details, a player on a program and one on built weeks, changing a plan, adding to a week, programs, the session builder, picking sessions for a week, drills, the "new" forms, Settings and the player preview. Saves were blocked in the browser, so nothing was stored or sent.
**Only read in code:** what happens after someone is let in, how nudges are sent, what a program change does mid-week.
**Not checked:** a real phone, a screen reader, a trainer who isn't the owner, a large academy. It was a Monday and the demo players haven't trained for a week or more, so nearly everyone showed as behind.

Each item is marked **Seen** (on screen) or **Read** (in code).

**Update, same day:** All four runs are built. Run D needs migration `0049_next_program.sql`; until it runs, a group's next program is picked from the Monday, as before.

## Problems, most important first

### Fix before launch

**1. Leaving a page throws away unsaved work, without asking. Seen.**
I took a drill out of a session, tapped the back link and the change was gone. Renaming a group and changing a switch in Settings did the same. The other forms have no guard in the code either: drills, programs, Colors and logo.
On a phone the back link is now the only way out of the session builder, so it's easier to hit by mistake.
*Fix:* one shared "Leave without saving?" with Keep editing and Leave, shown only when something has changed. It covers links inside the app, the browser's back button and closing the tab.
*Where:* a new shared hook, used in `SessionEditor`, `PickSession`, `DrillForm`, `DrillSessions`, `GroupForm`, `ProgramForm`, `SettingsForm`, `BrandingAdmin`. **Size M.**

**2. Nudges ignore what day it is. Seen.**
Nudge all offered to tell all 17 players to train today. Only 5 had a session today. Five were meeting the trainer that day, and most of the others had practice. Caleb is told "your first session is ready… today" when it's set for tomorrow.
*Fix:* write the nudge from the player's own week: "today" only when they have a session today and no practice, game or meeting; otherwise name the day ("Your next one is Tuesday: First Touch 2").
*Where:* `lib/nudge.ts` and its four callers. **Size S to M.**

**3. Nudge all can nudge the same player twice. Read.**
It includes everyone behind, even those nudged earlier that day, and doesn't say so. Each nudge can also be an email to a family. "Nudged Tue · seen" shows on the Players list only, not in the Nudge all window or on the group and player pages.
*Fix:* show "Nudged today" beside the name in the window, and start with anyone nudged in the last two days unticked. Show the same line on the group and player pages.
*Where:* `NudgeAll.tsx`, `coach/week`, `coach/groups/[id]`, `coach/players/[id]`, with `lib/nudged.ts`. **Size S.**

**4. "Let in" acts on one tap, and the message is cut off. Seen.**
On a phone, Priya's message stops at "plays for Nort…" and there's no way to open it; the full text only shows on mouse hover. "Let in" then adds the person at once, next to "Decline", which is just as quick. These are strangers asking to join a group of children.
*Fix:* show the whole message. "Let in" opens a small sheet with the name, the message and where to put them, then one button. "Decline" asks first.
*Where:* `JoinRequests.tsx`. **Size S to M.**

### Fix soon after

**5. The next program can't be lined up. Seen.**
"U12 Technical finishes its program Sunday. Pick the next one from Monday." It asks for something and gives no way to do it. The trainer has to remember on Monday, when the week has already started. Players get rules-built sessions until then, so nobody is left empty.
*Fix:* let a group hold a next program that starts the Monday after. "Pick what's next" then works in the last week.
*Where:* `lib/program-end.ts`, `GroupForm.tsx`, `lib/academy-week.ts`, and **a migration**. **Size M to L.**

**6. Going back loses your place. Seen.**
Filter Players to a group, open a player, tap "Players": the filter is gone. The same goes for a search in Drills. Working through a group means filtering again every time. The browser's own back button does keep it.
*Fix:* the back link returns to the list as it was left.
*Where:* `BackLink.tsx` (`Trail`), used by every detail page. **Size S.**

**7. Monday morning looks like a failure. Seen.**
The biggest thing on Players is "0 of 17 trained this week", before most players have had a session to do. It will say 0 at the start of every week.
*Fix:* until anyone has trained this week, show last week's count instead: "11 of 17 trained last week".
*Where:* `coach/page.tsx`. **Size S.**

**8. A tap on a group chip moves the player at once. Seen on screen, action read in code.**
Under Change plan, the group chips look like the choices beside them, which wait to be saved. These don't: one tap takes a player out of a group, and that group's sessions leave their week.
*Fix:* adding stays one tap. Taking out asks first, as "Stop program" already does.
*Where:* `PlayerTraining.tsx`. **Size S.**

### Polish

**9. "Show all 17" touches the "Add players" button** on a program. Seen. *Where:* `ProgramPlayers.tsx`. **Size S.**

**10. Small tap targets on phones.** Seen. Player names on This week are 23px tall. "Add to this week", "Duplicate", "Add a session", "New drill", "Show a code to scan" and "Replace this link" are about 21px. The app's own rule is 40 to 44. *Fix:* more height around the same text. **Size S.**

**11. The phone player list is long.** Seen. 17 players take about 2,900px, partly because "No training in 17 days" wraps under a narrow column. *Fix:* let the status use the full width so each row loses a line. Order, Nudge and search stay. *Where:* `Roster.tsx`. **Size S.**

**12. A drill page has two Save buttons.** Seen. One saves the drill, the other saves which sessions it's in, and neither says which. *Fix:* call the second "Save sessions". Item 1 covers leaving with either unsaved. *Where:* `DrillSessions.tsx`. **Size S.**

## Plan

| Run | What | Items | Size | Migration |
|---|---|---|---|---|
| **A. Nothing lost, nothing by accident** (built) | Ask before leaving, let in with a second look, group chips | 1, 4, 8 | M | No |
| **B. Nudges that fit the day** (built) | Right day, no double nudges, a fairer Monday | 2, 3, 7 | M | No |
| **C. Quicker to work through** (built) | Keep the filter, tap targets, shorter list, small fixes | 6, 9, 10, 11, 12 | M | No |
| **D. Line up the next program** (built) | Pick it during the last week | 5 | M to L | **Yes** |

A and B before launch. C can follow. D matters once the first groups reach the end of a program.

**Check afterwards:** leave each form both changed and unchanged; nudges for each kind of day (session, practice, game, meeting, nothing), with tests; letting in with and without groups; and the same screens on a real phone.

## What works well

- "Needs you" puts the trainer's own jobs and the players to chase in one place, each with its button.
- Every nudge is shown before it goes, and can be unticked.
- Changing a running group's program or start date warns first and names both weeks.
- Save stays in view in the session builder, Settings and Colors and logo.
- A player's page answers "what are they doing and have they done it" on one screen.
- No button or field on the seven phone pages I measured was missing a name for screen readers.
