# App redesign: bringing the player and trainer sides up to the marketing site

December 26, 2026. Built from two separate audits (one per side), run against commit `be5de8f` with the Kestrel demo. No app code was changed.

**Mockup:** `docs/design/app-mock-2026-12-26.html` (open it in a browser). It's a drawing, not the app: Train, a session, Library, the trainer's Players page, and the same look in navy and gold, sky blue and white.

**Seen on screen:** 12 player screens on a phone, 5 on a laptop; 13 trainer screens on a laptop, 11 on a phone; 5 in dark mode.
**Only read in code:** finishing a session, join, sign-in, consent, paywall, offline, dialogs, billing, empty states, open setup steps.
**Not tested:** any real page in a brand other than claret, long names in the new type, laptop widths near 1024px.

---

**Status, December 28:** Runs 0 to 4 are built, and the player half of Run 6. Left out of Run 4: Speed's own block and year tiles, since Speed is now off unless a trainer turns it on. Still to do: Run 5 and the trainer half of Run 6 (setup, empty states, dialogs, billing, Colors and logo).

## The idea

Both audits, working separately, found the same thing: the app wears the marketing site's old look. Wide capitals, a glow on the band, white cards on white. The site is now tall type, flat blocks of color, big rounded tiles and few words.

Five rules carry it across:

1. **The site's shapes and type, the trainer's colors.** The site is navy and gold because that's Train.futbol. A trainer's app uses their two colors in the same places. Navy and gold appear only where there's no trainer: bare-domain sign-in, unclaimed addresses, and academies that haven't picked colors (black today).
2. **Full color means "this is the main thing".** Train and a session get the solid block. Library, Speed, Me and every trainer page get a short pale band. This is the same home-and-inner-page split just made on the site.
3. **Tall type for names and numbers only.** Never in table rows, buttons, form labels, drill steps, notes or errors.
4. **Loud for done, quiet for missed.** A finished session gets the filled mark. A missed one gets a dashed outline.
5. **The trainer's side stays a tool.** Color and type go in the sidebar, headers, summaries and empty states. Rows keep today's height.

---

## Decisions needed first

| # | Question | Recommendation |
|---|---|---|
| 1 | Solid sidebar and tab bar in the trainer's color? | **Yes.** It's the biggest single change. Pale and white brands get an outline. Dark mode keeps today's quieter tint. |
| 2 | Pale headers on Library, Speed and Me? | **Yes.** The cost is less trainer color on three tabs. |
| 3 | Missed sessions go quiet on the trainer's week? | **Yes**, keeping the red, amber or green dot beside each name. The cost: a gap is a little slower to spot in the grid. |
| 4 | Minutes in the app? | **Keep them where they help someone choose**: before Start, on sessions still to do, in the session builder. **Drop them** from finished rows, history and the finish screen. |

---

## Shared foundation

**Fonts.** Anton and Inter everywhere, replacing Roboto Flex and Noto Sans. That's about 60KB up front instead of 95KB, so pages get lighter. It only pays off if both sides switch together. Anton has no Cyrillic: those names use a fallback, which needs a look.

**Type sizes**

| Use | Player | Trainer |
|---|---|---|
| Session title | 44 on Train, 40 in the session | |
| Page title | 36 | 36 laptop, 32 phone |
| Section heading | Anton 26 | Inter 16 bold |
| Tile title | 22–28 | 24–26 |
| Big number | 44 (price 66) | 48 (price 56) |
| Navigation | Inter 12, as now | Anton 18 |

Session names over about 42 characters drop to 32. They always wrap and are never cut off. A title the trainer can edit stays in Inter, because forced capitals hide what's being typed.

**Color roles**, worked out in `src/lib/brand-colors.ts` and fixed to navy and gold for the site:

| Role | Site | Trainer's app |
|---|---|---|
| Block | navy | main color |
| Accent | gold | second color, unaltered |
| Pale | pale blue | 14% tint of the main color |
| Paper (page) | #F2F6FB | about 4% tint |

Known traps: a white brand's tints come out pure white, so use neutral grey. Yellow text on its own pale tint fails contrast (4.25:1), so use the existing darker role. `--app-brand-accent` is adjusted for text and can turn grey, so blocks need the raw second color. Dark mode's pale must be a light mix; a full one was "a slab of claret".

**Shape.** 28px blocks, 24px tiles, 20px insets. In light mode tiles are white on paper with no outline or shadow. A grey page was tried on the trainer side before and "washed everything out" (`globals.css:161`), so this needs a check on the real Players page before it spreads.

**Parts.** `Block`, `PageBand`, `Tile`, `RowList`, `Tag`, `WeekMarks`, `Tick`, `BigNumber`, and one button style at 44px or taller (40px in table rows). The site's own app pictures should use the same parts, so they stay true to the product.

---

## The runs

Sizes: **S** one or two files, **M** three to six, **L** more, or every state of a page. No migrations. Runs 1 to 3 go live together: the font change touches every screen, so shipping it alone would look half-done.

### Run 0. Bugs found on the way · S · can ship today

- **Me:** the player's avatar is the same color as the band behind it, so it disappears. `me/page.tsx:251`, add `onBrand`.
- **Drill page:** the title loses its last letter ("10-yard acceleration"). `DrillForm.tsx:126`. The cause isn't confirmed; probably the hidden copy that sizes the field is narrower than the field's text.
- **Speed phase:** names are cut off ("Bodyweight and small ju…"), and "33m" beside "100 m" reads as meters. Wrap the names, write "33 min". `speed/[phaseId]/page.tsx:48,55`.

### Run 1. Foundation · L · medium risk

Fonts, color roles, tiles, buttons and shared parts. Remove the glow and grain (`BrandBand.tsx:21`), wide capitals and boxed labels (`BandText.tsx`).
**Check:** all eight ready-made palettes plus white, yellow and black, light and dark, for contrast. Add a test that computes it.

### Run 2. Player: Train, session, finish · L · medium risk

- **Train** (`TodayCard`, `TrainerWeek`): flat block with rounded foot, name at 44, Start as it is, 32px week marks. "Your week" becomes one tile with divided rows. The empty ring loses its faint tick, which looks tappable but isn't.
- **Session** (`Runner.tsx:515-663`): the block holds the name, drill count and one progress segment per drill. Drills share one tile. The open drill gets a pale panel with its amount at 28, readable from the grass. A slim bar with "2 of 5" stays while scrolling. No video means no gap. More than ten drills uses a plain bar.
- **Finish** (`Runner.tsx:396-490`): full block, "Nice work!" at 56, today's mark filling in, drills done instead of minutes.
- **Tab bar** (`TabBar.tsx`): solid, with the current tab in a white capsule.
- **Take care with:** scroll-to-next uses a fixed 112px; saved, queued and failed states must all survive.

### Run 3. Trainer: frame, Players, This week · L · medium risk

- **Frame** (`CoachFrame.tsx`): solid sidebar, name in tall type, current place in a white pill. On phones, a 56px brand bar, which also fixes the back button sitting hard under the logo.
- **Header** (`PageHead.tsx`): pale band. The back button becomes a "Players / Caleb M." trail.
- **Players:** "6 of 17 trained this week" as a block, with Needs you filling the empty space beside it. "1 of 4" gets its own column, so rows stop wrapping. Grey avatars. Invite stays the only filled button. Phones keep the one-line summary, because the list already starts low.
- **This week** (`StatusTag.tsx`): done is filled, missed is dashed, to do is grey.

### Run 4. Player: Library, Me, Speed · M · low risk

- **Library** (`AcademyLibrary.tsx`): search in the band, the player's current program as the one block, other programs in one tile, drill topics as a two-column grid. It's 19 identical rows today.
- **Me:** one block with three numbers replaces three small cards. Order: note, numbers, soccer week, training, account.
- **Speed:** a block for today's session or Start, and the year as four numbered tiles. Reword "An athlete who fails a gate", since children read it.

### Run 5. Trainer: program, groups, player, builder · L · medium risk

- **Program:** weeks in two or three columns, not one long stack with half the screen empty. The week a group is on becomes the block.
- **Groups:** fewer facts per card. The group meeting today is the block.
- **Group and player pages:** name, status and actions in the band; empty days shrink from 64px to 44px.
- **Session builder:** counts and warnings said once. On phones, hide the tab bar while editing so Save sits at the bottom.
- **Library tables:** left as they are, except tiles in the trainer's colors instead of random purple and green.

### Run 6. Everything around the edges · M · medium risk

- Join, sign-in, consent, locked and offline screens get the band; the paywall gets the block. Consent keeps plain text and two equally clear choices. Wording on pay screens stays.
- Trainer setup, empty states, dialogs and billing.
- Colors and logo: the preview must match the new app and show the sidebar.
- The phone's browser bar color, which is always the main color now, set per page.
- Offline: check it without its fonts.

**Later, not now:** a two-column Train on laptops. Players are mostly on phones.

---

## What stays

- One obvious Start. Separate tick and open buttons, 52px ticks. No tab bar during a session. Tap-to-cycle soccer days.
- The trainer's player order, one-line rows, underlined Nudge, search and filters, underlined tabs, Save always in view, two-pane builder.
- Square chips for choosing and round buttons for doing. The site's round chips would undo a fix already made here.
- Grey "Nothing set", dark-mode cards, short entrances, no timers, no photos.

## Where the two audits disagreed

- **Section headings.** The player audit wanted tall type and the trainer audit wanted plain. Both are right for their side, so they differ on purpose.
- **Minutes.** The player audit went row by row and the trainer audit only covered lists. Decision 4 is one rule for both.
