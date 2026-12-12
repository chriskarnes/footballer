# Moving the database to the East Coast

December 12, 2026. Not done yet: this is the procedure. It needs your Supabase and Vercel accounts and the database password, so it's yours to run (or to run with me, step by step).

## Why

Most trainers and players are on the East Coast. Today:

- The database is in Oregon (Supabase, AWS `us-west-2`).
- The app's servers moved beside it, to Portland (`pdx1`, commit `0740cf6`).
- So each page makes one coast-to-coast trip (~70 ms) between the phone and the server, and the server's many database calls stay short.

After the move, the server and the database are both in Northern Virginia. That trip shrinks to ~10–20 ms for East Coast users, and the database calls stay short.

Supabase can't move a project between regions. The move is a new project in the East, a copy of the data into it, and the app pointed at it.

## What moves, and what doesn't

| | |
|---|---|
| **Moves with the database copy** | Every table, including academies, players, weeks, workouts, notes, billing rows, calendar tokens, logos and photos (they're stored in database columns, not in Storage). It also includes the sign-in accounts (`auth.users`), so everyone keeps the same account and history. |
| **Has to be set again by hand** | The Supabase dashboard settings below (auth, email, URLs). |
| **Unaffected** | Vercel cron, Stripe and its webhooks (they call Vercel, not Supabase), Resend, the Gemini and Anthropic keys, the domain. |
| **Everyone signs in again** | The new project signs tokens with new keys, so the old ones stop working. Sign-in is a 6-digit emailed code, so nothing is lost. Saved work stays on the account. |

## Before the day

1. **Create the new project.** Supabase → New project.
   - Region: **East US (North Virginia)**, `us-east-1`.
   - Same organization and plan as the current one.
   - Save the database password in your password manager.
2. **Set its dashboard settings to match the current project**, side by side:
   - **Authentication → Sign In / Providers → Email:**
     - **Email OTP Length: 6.** It must match `CODE_LENGTH` in `src/components/SignIn.tsx`, or every sign-in fails.
     - Also copy OTP expiry and "Confirm email".
   - **Authentication → Emails:**
     - The sign-in email template.
     - SMTP, if the current project sends through your own provider.
   - **Authentication → URL Configuration:**
     - Site URL `https://train.futbol`.
     - Redirect URLs: `https://train.futbol/**`, `https://*.train.futbol/**`, `http://localhost:3000/**`, `http://*.localhost:3000/**`.
   - **Authentication → Rate Limits:** copy them.
   - **JWT Keys:** new projects sign with asymmetric keys already. That's what lets the app check sign-ins without a trip to Supabase (see `src/lib/auth-user.ts`).
3. **Install the tools** on this Mac. Neither is here now:
   ```bash
   brew install supabase/tap/supabase libpq
   ```
4. **Dry run on a preview** (an hour, a day or two before):
   - Do the copy below into the new project.
   - In Vercel, set the three Supabase variables to the new project's values for **Preview only**.
   - Push a branch and check the preview: sign in, open Kestrel's trainer pages and a player's week, and save something.
   - Put the Preview variables back afterwards.
   - The copy needs an empty database, so delete this trial project and create the real one fresh before the day (steps 1 and 2 again, about ten minutes).

## The copy

At a quiet hour: late evening Eastern, when no one is training. Saves made to the old database after the copy starts are not carried over, so keep the window short (about 15–30 minutes with today's data).

Take both connection strings from Supabase → Connect → **Session pooler**. Use the old project's for `OLD_DB_URL` and the new one's for `NEW_DB_URL`. Each contains a password, so keep them out of files and chat.

```bash
supabase db dump --db-url "$OLD_DB_URL" -f roles.sql --role-only
```

```bash
supabase db dump --db-url "$OLD_DB_URL" -f schema.sql
```

```bash
supabase db dump --db-url "$OLD_DB_URL" -f data.sql --use-copy --data-only
```

```bash
psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "$NEW_DB_URL"
```

This is Supabase's own "move to a new project" procedure. It runs as one transaction, so if anything fails, nothing is half-copied. Then check that the counts match. Run this on both and compare:

```sql
select (select count(*) from auth.users) users, (select count(*) from academies) academies,
       (select count(*) from academy_members) members, (select count(*) from workouts) workouts;
```

## The switch

1. **Vercel → Settings → Environment Variables**, Production (and Preview), replace:
   - `NEXT_PUBLIC_SUPABASE_URL`: the new project's URL.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the new **publishable** key (`sb_publishable_…`), or the legacy anon key if the project shows one.
   - `SUPABASE_SERVICE_ROLE_KEY`: the new **secret** key (`sb_secret_…`), or the legacy service_role key.
2. **`vercel.json`:** change `"regions": ["pdx1"]` to `["iad1"]`. Commit and push: this deploy picks up the new variables too.
3. **`.env.local`** on this Mac: the same three values, so dev uses the new database.
4. **`DEPLOY.md`:** the SQL editor link has the old project ref (`ypcwazerkuvngptprlii`) in it.

## Checking it

- `curl -sI https://train.futbol | grep x-vercel-id` should read `iad1::iad1::…`.
- Sign in on a phone, then open Kestrel (`kestrel.train.futbol`). The trainer pages, a player's week, a save and the calendar feed should all work.
- Stripe: Dashboard → Webhooks, and the next event should still show 200.
- The daily cron runs at 09:00 UTC. Check its next run in Vercel → Cron Jobs.

## Afterwards

- **Pause** the old project. Don't delete it for two weeks: it's the way back. Going back means putting the old three variables and `pdx1` back, and anything saved in between would be lost.
- New migrations go to the new project from now on.
- Then delete the old project, to stop paying for two.
