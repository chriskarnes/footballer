# Player app: UX check and plan

> **Status, 2026-12-28:** Runs A and B are built (items 1, 2, 4–9 and 12). Run C (3) is built too: Speed is off for everyone unless a trainer turns it on, and then it steps aside on days with practice, a game or their trainer (options 1 and 3 together; needs migration 0048). Run D (10, 11) is built as well, December 28.

December 28, 2026, against commit `a907909`, on the local dev server with the Kestrel demo. No app code was changed.

**Seen on screen (phone width):** Train for five players, a session from first tick to finish, stopping early, a finish with no signal, a finish the server refuses, a past session, Library and search, Speed before and during a year, a Speed session, test day, Me, notes, profile, history, calendar, sign-in, Ask to join, a dead invite, offline and not-found. Some also at 320px, in dark mode and on a laptop. Saves were held back in the browser, so no training was recorded.
**Only read in code:** waiting for a first week, paywall, consent, a week that's finished, game day, extra session, joining from a working invite.
**Not checked:** a real phone, a screen reader, large text settings, other trainers' colors. It was a Monday with nothing due, so Train with a big Start wasn't on screen.

## Problems, most important first

### Fix before launch

**1. Train says "Rest day" when it isn't. Seen.**
Leo has team practice on Mondays and Zoe meets Matt at 4:30 today. Both are told "Rest day". For Zoe, "Next with Matt: today 4:30 pm" is on the same card. Only game days are checked.
*Fix:* say "Practice day" or "Training with Matt", from the soccer days and the group's meeting day. "Rest day" only when nothing is on.
*Where:* `TrainerWeek.tsx` (`gameDay` and the title). **Size S.**

**2. If the server refuses a finished session, the big button throws it away. Seen with a faked refusal.**
The screen cheers "Nice work!", the main button is "Leave without saving", and "Try again" is a small link. The ticks have already been cleared, so leaving loses the session. It should be rare: no signal and server crashes are handled well.
*Fix:* title "Not saved yet", Try again as the big button, leaving as the quiet one, no "how was it" until it's saved, and ticks kept until the save is answered.
*Where:* `Runner.tsx:338`, `:395`, `:417`, `:482-507`. **Size S.**

**3. Speed ignores the player's week. Seen.**
Speed runs on fixed days: Monday, Tuesday, Thursday, Friday, Saturday. Leo has practice Monday and Thursday and a game Saturday, and Speed gives him a session on all three. Saturday's is a 4v4 he can't do alone. Meanwhile Train says "Rest day" and Speed says "Today: Start". Train never mentions Speed.
*Fix:* see the decision below.
*Where:* `speed.ts:104`, `speed-year.ts:122`, `TrainerWeek.tsx`. **Size S to L.**

**4. A finished session opens as if it was never done. Seen.**
Tapping "Passing Range, Tuesday" under Your training opens the session at "0 of 5 done", first drill open. The player can't see what they did, and it looks lost.
*Fix:* open it as done, with the day, the drills they ticked and "Do it again". The session screen already has this view for sessions done this week.
*Where:* `train/[kind]/[id]/page.tsx` (`completedDay`), `session/[id]/page.tsx`, `Runner.tsx`. **Size M.**

### Fix soon after

**5. An old note stays at the top of Train with no date. Seen.**
Tyler's Train leads with a note about "a couple of weeks" away and a session that isn't in this week. It stays until it's opened.
*Fix:* show when it was sent. After seven days it leaves Train and stays on Me. **Size S.** *Where:* `TrainerWeek.tsx` (`TrainerSays`).

**6. "+ Extra session" makes one straight away and it can't be removed. Read.**
One tap builds a session, adds it to the week and opens it. Players have no way to take it off, and it uses one of their extras.
*Fix:* ask first: "Add an extra session today?" Removing one may need a database change, so leave that for later. **Size S.** *Where:* `AddSession.tsx`.

**7. On a day with nothing due, training early is hidden. Seen.**
The top card has no button. The sessions below do open, but they look like checkboxes with no arrow.
*Fix:* a quiet "Do it today" under "Next up tomorrow", not on game days. Put an arrow on each row. No big Start: that was removed on purpose. **Size S.** *Where:* `TrainerWeek.tsx`.

**8. A ticked drill can't be opened again. Seen.**
Tick too early, or want the steps for a second round, and the only way back is to untick it. Its amount disappears too.
*Fix:* keep the arrow and let it open, still faded. **Size S.** *Where:* `Runner.tsx:604`.

**9. Soccer days are asked last, and Me gets one wrong. Seen.**
Sessions are placed around these days, but Caleb is asked at the very bottom of Train. On Me, Leo's Wednesday shows "Free" although he meets Matt then. The app does know about the meeting when it places sessions; Me just doesn't show it.
*Fix:* ask above the week. Mark group days as "Trainer" on Me. **Size S to M.** *Where:* `TrainerWeek.tsx`, `SoccerDays.tsx`.

### Polish

**10. Library is 19 rows that look the same. Seen.** Five drill topics hold one drill each. An open program starts at week 1 and doesn't mark the week they're on. *Fix:* the player's program as the main block, open at their week; topics in two columns. Already planned as Run 4 of the redesign. **Size M.**

**11. Some screens still have the old look.** The Speed start sheet and the paywall use the old heading type (read). Profile, notes, history and calendar have no colored header while their parent tabs do (seen). Part of Runs 4 and 6. **Size M.**

**12. A dead invite is a dead end. Seen.** It offers "Go to Train", which asks a new player to sign in. *Fix:* add "Ask to join". **Size S.** *Where:* `join/[code]/page.tsx`.

## Plan

| Run | What | Items | Size |
|---|---|---|---|
| **A. Tell the truth** | Right day names, safe finish, past sessions open as done, dated notes | 1, 2, 4, 5 | M |
| **B. Easier to use** | Extra session asks first, train early, reopen a drill, soccer days | 6, 7, 8, 9, 12 | M |
| **C. Speed fits the week** | After the decision below | 3 | S to L |
| **D. Finish the look** | Redesign Runs 4 and 6, player screens | 10, 11 | L |

A before launch. No run needs a migration as written.

**Check after A and B:** the same screens again, plus tests for each kind of day (practice, meeting, game, nothing), a refused save that's retried, and a real phone session outdoors.

## Speed: decided December 28, options 1 and 3

| Option | What happens | Size |
|---|---|---|
| **1. Speed steps aside (recommended)** | On practice, meeting and game days, and days with a session from their trainer, Speed doesn't say "Today". The sessions stay listed as optional. | S to M |
| 2. Speed moves to free days | Sessions are placed around their week. Speed's order and rest days matter, so it needs rules for full weeks, and the calendar has to match. | L |
| 3. Off unless the trainer turns it on | Simplest, but changes the earlier choice to have it on by default. | S |

## What works well

- Ticking a drill opens the next one and keeps the count in view.
- Finishing with no signal keeps the session on the phone and says so.
- Library search finds drills and sessions as you type.
- Nothing ran off the side at 320px, and dark mode was readable on the three screens checked.
- Empty and error screens say what happened in plain words.
