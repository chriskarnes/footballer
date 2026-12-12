# Making Train.futbol fast

December 12, 2026. Written as research, then worked through the same day.

## Where it stands

| # | | Status |
|---|---|---|
| 1 | Servers beside the database | **Done**: `pdx1`, pushed in `0740cf6`. |
| 2 | One render per save | **Done**: 22 extra refreshes removed, in `9e8e4da`. Narrowing `revalidatePath('/', 'layout')` was left: every page is dynamic, so it costs nothing extra. |
| 3 | Reads asked together | **Done** in `9e8e4da`: Players 1142 → 742 ms, a player 1040 → 658, a group 953 → 705, This week 1129 → 857 (dev, median of five). |
| 3 | Sign-in check without a trip | **Code done** (`src/lib/auth-user.ts`): every server-side check uses `getClaims`, no package upgrade needed. **Yours:** Supabase → Project Settings → JWT Keys, move to the new signing keys. Until then it works exactly as before. Don't revoke the old secret while the app still uses the legacy anon and service_role keys. |
| 4 | A player's week from their own rows | **Done**: their memberships, programs, plan and days are read for them alone, once per page (Train and Library used to read the whole academy each). |
| 5 | Static marketing site | **Done**: the site has its own root layout (`app/(site)`), the app's pages moved to `app/(app)` with the same addresses. All six pages are built at deploy; Players rebuilds hourly for the self-serve link. |
| 6 | Faster security rules, indexes | **Written**: `supabase/migrations/0046_faster_rules.sql`. Tested against all 45 migrations in a scratch Postgres. **Yours to run.** |
| 7 | Cold starts | **Fluid compute on** in `vercel.json`. The 118 s request: Vercel → Logs, filter by duration, if it's still within your plan's log history. |
| 8 | Fonts | **Done**: `next/font` (`src/lib/fonts.ts`), preloaded, with fallbacks sized to match. |
| 8 | Speed Insights | **Held for you**: the privacy page says "we don't use advertising or analytics trackers". Speed Insights sets no cookies, but it does send load times from every visitor's phone to Vercel. Your call. |
| 8 | JavaScript size | **Looked, not changed**: the Supabase browser library (63 KB gzipped) loads on every page, for the tab bar's role check and the offline save queue. Deferring it risks the offline queue not knowing who's signed in at a field with no signal, so it needs its own careful change. |
| — | Database to the East Coast | **Steps written**: `docs/move-database-east.md`. Needs your accounts. |

## What's making it slow

**The servers and the database are on opposite sides of the country.**
The app's server code runs on Vercel in Washington DC (`iad1`, read from the live site's `x-vercel-id` header). The Supabase database is in Oregon (AWS `us-west-2`, from the database's address). Every database call crosses the country and back, about 70 ms each.

A page doesn't make one call. It makes rounds of them, and each round waits for the one before:

| Page | Rounds in a row (approx.) | Network wait from distance alone |
|---|---|---|
| Players tab (`/coach`) | layout 4–5, page 4–5 | ~0.6 s |
| A player's page | about the same | ~0.6 s |
| Train (player home) | layout 4–5, page 6–8 | ~0.8–0.9 s |
| Any save in the trainer area | the whole page, **twice** (see #2) | ~1.2 s |

That is before Supabase does any work, before the page is sent, and before the phone draws it.

Measured on the live site, signed out:
- Warm pages answered in 0.2–0.3 s.
- The first request after a quiet spell took 1.5 s.
- One request to the marketing home page took **118 seconds**. It didn't happen again (the retry took 1.6 s), but it's worth finding in Vercel's logs (#7).

Trainer and player pages need a sign-in, so they couldn't be timed from outside. The round counts above come from reading the code.

---

## The plan, biggest win first

### 1. Run the servers next to the database
**Effort:** 5 minutes. **Gain:** the largest by far. Every round trip goes from ~70 ms to a few ms, on every page and every save.

- Set the function region to Portland (`pdx1`), beside us-west-2. Either:
  - add `"regions": ["pdx1"]` to `vercel.json`, or
  - change it under Vercel → Project → Settings → Functions → Region.
- Redeploy.
- Nothing else changes: the daily cron, Stripe webhooks and email all keep working.
- Afterwards, check that `x-vercel-id` on a live page starts with `pdx1`.

### 2. Stop building the page twice on every save
**Effort:** small to medium. **Gain:** about half the server work after every trainer save, and saves feel snappier.

- Trainer actions call `revalidatePath('/coach', 'layout')` (`src/app/coach/actions.ts`, 9 places) or `revalidatePath('/', 'layout')` (`plan-actions.ts:38`, `content-actions.ts:50`).
- In this Next version that already sends the refreshed page back with the action's answer. The docs say it "updates the UI immediately".
- The client then calls `router.refresh()` as well (45 places, for example `PlayerPlan.tsx:181`), which builds the whole page again: every query, every round.
- **Fix:** drop `router.refresh()` wherever the action already revalidates. Where only a refresh is wanted, call `refresh()` from `next/cache` inside the action.
- Also narrow `revalidatePath('/', 'layout')` to the pages that actually changed. Today it marks every page in the app as stale.

### 3. Run independent queries together instead of one after another
**Effort:** medium. **Gain:** cuts the round count roughly in half. That still matters after #1, because Supabase's own time per query is paid per round too.

- **Root layout** (`src/app/layout.tsx:145–165`), which runs on every page:
  - `libraryFor`, `speedAllowed`, `myMembership`, `getTrainer` and `myConsentGate` run one after another. Put them in one `Promise.all`.
  - `loadDefaults` is called by both `library-gate.ts` and `speed-gate.ts` and isn't wrapped in React `cache()`, so the same row is read twice.
- **Players tab** (`src/app/coach/page.tsx:48–72`):
  - `rosterMarks` and the billing read wait for `loadContent`, but don't need it. Start them together.
- **`loadPlayers`** (`src/lib/coach-data.ts:30–38`):
  - `loadCompletions` waits for the `academy_players` call only to check that someone exists. Start both together and skip the empty case afterwards.
- **Train page** (`src/app/page.tsx`):
  - `trainingLocked`, `getPlayerState`, `unanswered`, `libraryAllowed`, `getExercises`, `isChildPlayer` and `getMyWeek` are awaited in turn. Most don't depend on each other.
- **Sign-in check** (`src/lib/viewer.ts:18`):
  - `auth.getUser()` asks Supabase's servers on every request.
  - Newer `@supabase/ssr` and `supabase-js` have `auth.getClaims()`, which checks the sign-in locally once the project uses the new JWT signing keys.
  - That removes one round from every page. Needs a package upgrade and a switch in the Supabase dashboard.

### 4. Build a player's week from their own data, not the whole academy's
**Effort:** medium. **Gain:** a faster Train page, and it stays fast as academies grow.

- `readMyWeek` (`src/lib/player-week.ts`) calls `loadContent`, which runs 13 queries across the whole academy: every group, membership, plan, schedule and built session for every player. It does that just to build one player's week.
- Filter those queries to the player and their groups.
- `player_schedules` has no academy filter at all (`academy-data.ts:64`).

### 5. Serve the marketing site as static pages
**Effort:** medium. **Gain:** the front door loads instantly from Vercel's CDN, with no server work and no cold starts.

- Every page, the marketing site included, is rendered per request (`cache-control: private, no-store`). The root layout reads `headers()` to tell the site and the academies apart, which makes everything dynamic.
- That's why `train.futbol/` took 1.6 s cold, and once 118 s.
- **Fix:** give `/site` its own root layout (a route group with its own `layout.tsx`) that never reads headers or the academy. Next can then build it once at deploy.

### 6. Database: faster security rules and a few indexes
**Effort:** one migration, written by me and run by you. **Gain:** small today with tens of players; it grows with the number of academies and players.

- **Security rules.** The rules call `auth.uid()` 119 times and never in the `(select auth.uid())` form. Supabase's guidance is to wrap it, so Postgres works it out once per query instead of once per row. The same applies to helpers like `is_staff()` inside rules.
- **Indexes.** Add these for filters the app runs on every trainer page and that have no index yet:
  - `group_members (academy_id)`
  - `player_programs (academy_id)`
  - `addons (academy_id, week_of)`
- Already covered by their primary keys: `player_plans`, `join_requests`, `academy_invites` and `note_recipients`.
- `workouts`, the biggest table, is already indexed well.

### 7. Cold starts and the 118-second request
**Effort:** small. **Gain:** removes the worst-case waits.

- Check Vercel's logs for the slow request: the function's duration will show whether it was waiting on something.
- Make sure Fluid compute is on (Vercel → Settings → Functions). It keeps functions warm between requests and is the default for new projects.
- #1 and #5 both shrink this too.

### 8. Measure, then the smaller things
- **Speed Insights.** Turn on Vercel Speed Insights (one package) to get real load times from real phones, before and after.
- **Production build.** Run one and look at how much JavaScript each page sends. There are 98 client components, and `PlayerPlan.tsx` is large. Not done tonight.
- **Fonts.** Load them with `next/font` instead of `@fontsource` CSS imports (`layout.tsx:5–6`). Fonts are then preloaded and the text doesn't jump when they arrive.

---

## Suggested order
1. **#1, the region.** Biggest win, lowest risk. Deploy it on its own and feel the difference.
2. **#2 and #3, together in one change.** The double render and the waterfalls. Checked on Kestrel the same way as the UX passes.
3. **#7 and #8,** to measure where things stand.
4. **#4, #5 and #6,** once there are numbers to compare against.
