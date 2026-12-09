# The training model: from "what do I need to work on" to drills to a session

This explains how Forge (train.futbol, a youth soccer training app) decides what a player should work on, which drills to use and how a session or week comes together. It is here so another app can understand the model. It is not a porting guide, and the drill content itself doesn't matter: any library of tagged drills works.

---

## The core idea

**The AI interprets requests and writes the wording; ordinary code picks the drills and decides progression.**

- When a player types "20 min, first touch, at home, before practice", the AI turns that into a structured request. The AI never chooses a drill. Code filters and ranks the library.
- In a coach-built week, plain rules decide what steps up, what holds and what eases off. An optional AI pass may choose the *new* drills, but only from a candidate list the rules have already ranked, and it writes the session names and notes. Code then checks and repairs what the AI sends back, and anything wrong falls back to the rules.
- Every feature works with no AI at all. The AI adds polish; the rules are the product.

Why: it gives the same result for the same inputs, it's instant and free, it can be tested, and the AI can't reference a drill that doesn't exist.

A second idea runs through everything: **hard limits filter, preferences score.** A drill or session that fails a limit (wrong place, missing equipment, too long, injured) is not a worse choice. It isn't a choice at all. Everything that gets through is ranked by a score.

---

## Vocabulary

**Focus areas.** These are 15 tags in two groups:

- Technical (ball skills): first_touch, ball_mastery, juggling, dribbling, passing, finishing, crossing, weak_foot
- Physical (athletic): speed, agility, power, strength, core, conditioning, mobility

A drill or session can carry several tags. The technical/physical split matters for day types in the weekly plan.

**Drill (library form).** A drill has tags plus a primary focus, length in seconds, touches and touches per minute, intensity (low, moderate or high), space needed (minimal, small area, half pitch or full pitch), whether it can be done at home, whether it needs a gym, equipment, level, and the program it came from.

**Drill (trainer form).** This is simpler: tags, minutes, an "amount" string such as `3 × 10 each foot` or `45 sec`, and an optional `harder_id` that points to the next drill in a progression.

**Session spec.** This is the structured request: `{ minutes, focus[], place: any|home|pitch|gym, level, priority: touches|balanced }`.

**Library session.** A ready-made session with tags, total minutes, touches, equipment, whether it can be done at home, and whether it reaches the 1,000-touch goal.

**Plan intake.** These are the answers behind a weekly plan:

- availability for each of 7 days (rest, technical, physical or both)
- weaknesses, in order of importance
- season phase (off, pre or in)
- equipment owned
- home only (yes or no)
- injured (yes or no)
- level
- an optional target length

---

## Three layers, from smallest to largest

| Layer | Question it answers | Unit it picks | Who drives it |
|---|---|---|---|
| 1. Session ("Train Now") | "I have 20 minutes, what do I do?" | individual drills, **generated** | the player |
| 2. Weekly plan (self-serve) | "What should my week look like?" | whole library sessions, **prescribed** | the player |
| 3. Coach-built week | "What's this player's next week, building on last week?" | the trainer's drills, **with progression** | the trainer (rules plus an optional AI pass) |

---

## Layer 1: Need → request → drills → session

### Step 1: Work out the need (a session spec)

The player answers with buttons or in their own words.

- **Buttons:** minutes (10/15/20/30/45), focus (more than one allowed), place, level, priority.
- **Defaults when not given:** place `any`, level `any`, priority `touches` (most ball contact).
- **"Anything":** the option for a player who doesn't know what to work on, which at this age is most of them. It does *not* mean all 15 areas, because one drill from each would make a scattered session. It draws 3 random ball skills from first touch, ball mastery, dribbling, passing, juggling and finishing, fresh on every build.
- **Quick start:** one tap gives 15 minutes with "Anything". It's short enough that saying yes is easy.
- **Free text:** a small, cheap model (structured extraction, not reasoning) is *forced* to answer by calling one tool, `set_session_spec`. Its rules:
  - Fill only the fields the player implied and leave the rest null. Nulls are removed, so "not mentioned" stays different from "chosen".
  - Send the spec chosen so far along with the message. The answer is merged over it, so a conversation refines the spec step by step.
  - Read generously. "Before practice" means a short session, "more confident on the ball" means ball_mastery + first_touch, "get faster" means speed, and any mention of touches or reps means priority `touches`.
  - Reply with one short, friendly sentence, and never name a drill.
  - Clamp minutes to 5–180.

### Step 2: Choose drills (code only)

**Filter (hard limits).** A drill is eligible only if all of these are true:

- it has at least one of the requested focus tags
- home → can be done at home; pitch → needs a goal or half/full pitch space; gym → needs a gym
- the level matches, unless the level is `any`
- it is 20 seconds or longer, and no more than 105% of the session's time
- when the priority is touches, it actually has touches (a drill with no ball gives no touches)

**One group per focus area.** A session asked for with two focuses contains both. Within each group:

- **touches priority:** sort by touches per minute, with ±15% jitter
- **balanced:** shuffle

**How many drills at most:**

- touches: `round(minutes / 2.2)`, kept between 4 and 16 (many short, high-touch drills)
- balanced: `round(minutes / 4)`, kept between 3 and 12

**Filling.** Take one drill from each group in turn.

- On the first pass, use at most one drill from each source program (for variety). The second pass drops that rule.
- Stop at 94% of the time or at the drill limit. Never go over the time.

**Order.** Low intensity first, then moderate, then high; core and strength go last. The idea is to do technical work while fresh, put the hard work in the middle and finish with core and strength.

**Rounds.** If the drills fill less than 60% of the time (short circuits are common for core and ball mastery), repeat the whole circuit `floor(time / used)` times instead of adding more drills.

**Seeded randomness.** All jitter comes from a small seeded random-number generator, so "another mix" gives a different result while the same seed always gives the same session.

**Swapping one drill.** The replacement must still pass the filter, must not already be in the session, and must fit in the time left *for one round*: (time ÷ rounds) minus the other drills. With touches priority, it is picked at random from the top 30% by touches per minute.

**Nothing fits.** The app tells the player and asks them to change something. It does not quietly loosen the limits.

The touch goal is 1,000 per session. Touch counts are estimates, rounded for display and written out in full ("1,000", not "1k").

---

## Layer 2: The weekly plan (self-serve)

Here the unit is a **whole library session**, not a generated list of drills. Layer 1 generates; the weekly plan prescribes.

### Session length

- Set by season phase: off-season 45 minutes, pre-season 35, in-season 25. As games start to matter, volume comes down.
- If there's training history, the **median** of past session lengths replaces this. A median is used so one long Sunday doesn't move it.

### Day slots from availability

- rest → a rest day (stored on purpose, because a rest day is a decision)
- technical or physical → one slot of that type
- both → a technical slot first, then a physical slot, because technical work suffers most when a player is tired
- **injured** → every physical slot becomes technical. This replaces physical work instead of just filtering it, because a mixed session tagged agility can still re-injure someone.

### Which sessions are allowed (hard limits)

A session is allowed only if all of these are true:

- it has at least one tag of the day's type
- it can be done at home, if the player is home only
- **every** piece of equipment it needs is owned ("none" counts as owned)
- if the player is injured, it isn't purely physical

### Score (preferences)

```
score = 3 × weaknessFit + 1.5 × kindFit − |length − target| / target + 0.15 (if it reaches the touch goal) + jitter (0 to 0.15)
```

- **weaknessFit = Σ over the player's weaknesses that the session covers of (1 / rank) / (1 + times that weakness is already booked this week).**
  - Rank alone means the top weakness would win every slot, so a player who names three would only ever work on one.
  - Dividing by "already booked" keeps weakness #1 ahead early in the week, then lets #2 and #3 win slots once #1 has had its share.
- **kindFit** is the *share* of a session's tags that match the day's type. Eligibility only needs one matching tag, so a ball-control session with one agility tag can pass for a physical day. Scoring by share puts the truly physical sessions on physical days and keeps the loosely tagged ones as a fallback.
- **Length** only breaks ties. A well-targeted 70-minute session won't get done on a 25-minute in-season day.

### Building the week

- Days are filled in order, Monday first, taking the highest-scoring allowed session.
- A session is **never repeated within a week** while any other allowed session is left. Once those run out, a repeat is allowed, because an empty training day is worse than a repeat.
- If nothing fits a day, it says "Nothing in the library fits this day" instead of quietly becoming a rest day.
- Every day carries a visible reason, such as "Targets Dribbling and Passing". The week also lists any weaknesses the library couldn't cover.

### Swapping one day

The swap recalculates how much each weakness is booked by the *other* days, ranks again, and picks at random from the top `max(3, 20%)`. It never takes a session used elsewhere in the week, and it never just hands back the best one (that would be the session already there).

### Pre-filling the answers (don't ask what's already known)

- **Weaknesses:** what the player set in their profile wins, because a stated intention beats a habit. Otherwise use the focus areas they've trained most, top 3.
- **Length:** the median of past sessions.
- **Training days:** weekdays they have actually *finished* a session on, in the academy's time zone. Otherwise use a starter week: Mon technical, Tue physical, Wed technical, Fri technical, with Thu, Sat and Sun as rest, keeping weekends clear for games.
- **Injured:** never guessed, always asked.
- Each answer is marked as known or unknown, so the screen can show where its guesses came from and ask only about the rest.

---

## Layer 3: The coach-built week, with progression

A trainer builds a player's next week from the trainer's own drills. The rules always run; the AI pass is optional.

### Shape

- A number of sessions (default 3) of a set number of minutes (30, 45 or 60, kept between 30 and 60).
- Each session leans on one of the player's focus tags, taking turns. Only tags that some drill actually covers can lead a session.
- Session names come from the lean, or else the most common tag, or else "Ball work". Two with the same name get numbered.

### Placing sessions around the player's soccer

A player's week can include games, team practice, days with their trainer and group meetings. Days are filled from the best group down, taking every day in one group before moving to the next:

1. days with no soccer that aren't the day after a game
2. days with no soccer
3. any day that isn't a game day
4. any day

Within a group, sessions are spread evenly and centred, so 2 sessions out of 7 days land on Tue and Fri rather than Mon and Thu. When a week is built mid-week, it starts from today and never uses a day that already has a finished session. Two sessions share a day only when there are more sessions than days.

### Reading last week (only if it was the week just before)

- **Judged sessions:** ones that were done, or whose day has passed. A session still to come is *not* counted as skipped. That mistake once made a Tuesday rebuild read the week as "1 of 3 done, struggling".
- **Struggling:** fewer than half the judged sessions done.
- **Lighter week:** after 3 built weeks in a row (lighter weeks don't count), the 4th is lighter. It is 65% of the length, uses familiar drills and has no step-ups.
- **For each drill from last week:** its step, whether it was done (session done *and* the drill ticked off, if drills were ticked individually), and whether it **earned** a step-up. It earns one if it was done, didn't feel "hard", the player wasn't struggling, and it isn't a lighter week.

### Progression for a kept drill

- **Not earned** → `hold`, same step.
- **Earned and below step 3** → `up`, one step higher.
- **At the top, with a harder version named** → `harder`: the harder drill takes over at step 0, and the easier one is retired.
- **At the top, with none** → `same`. A level the trainer set by hand above the top is never lowered for doing the drill well.
- A drill that comes back after a break resumes at its last known step.

**What a step means for a drill's amount:** about +15% per step on the main number:

- the reps in `3 × 50`
- the seconds in `45 sec`
- otherwise the first number that isn't minutes

Numbers of 20 or more are rounded to the nearest 5, and minutes are never changed (sessions are sized by minutes). If there's no number to raise, the amount reads "… · level N".

### Filling each session: kept drills + new drills

1. **Kept drills.** Take up to 2 of last week's drills for this session's lean, done ones first. In a lighter week, take as many as fit. Drills that are mastered (at the top, with no harder version) aren't kept automatically.
2. **New drills.** Rank every drill by this score:
   - +6 if it has the lean tag
   - +2 for each of the player's focus tags it has
   - −1 if it has no tags
   - if it was used in the last 2 weeks: **+4** in a lighter or struggling week (they want familiar drills), **−3** otherwise (they want new ones)
   - −8 for each time it's already used this week
   - plus a stable tie-break from (player + week), so results differ between players and weeks but repeat exactly for the same ones

   Fill until the session is within −2 to +3 minutes of the target.
   - A harder version waits until its easier drill hands over to it, unless nothing else fits.
   - Retired drills are skipped.
3. **If nothing fits at all,** use the shortest drill.

Every drill in the week carries a change label: `new`, `same`, `up`, `harder` or `hold`. The player and trainer see what changed and why.

### The optional AI pass, and how it's kept in bounds

- **What the AI is sent:** the rules' week, with each session's kept drills, their changes and their stepped-up amounts. It also gets the focus areas, whether it's a lighter week, how last week went ("2 of 3") and a ranked candidate list of 30–80 drills (by the same scoring, excluding kept drills).
- **What it sends back, for each session:** `new_drill_ids` (from the candidates only), a name of 1–3 words, and a one-sentence note to the player of under 15 words that mentions step-ups simply ("Wall passes go up to 60 each foot").
- **The player's name is never sent.** The AI writes `{name}` and the server fills it in afterwards.
- **The repair step (`fitToTarget`):**
  - kept drills and their steps can't be changed
  - drop IDs that are invalid, repeated or already kept
  - if a session is too long, cut new drills from the end; if too short, add the best focus match
  - trim the name to 40 characters and the note to 140
  - any session that's missing or malformed keeps the rules' version
- **Timeouts, errors and usage caps** (per player per week, per academy per month) all fall back to the rules.

### One-off "just for you" drill

The trainer can ask for one extra drill for a player. The AI picks a single drill ID from the trainer's list, given the player's week, recent work and days since they last trained. The ID is checked against the list. Without the AI, the rule is: the shortest drill they haven't done lately, with a note that changes depending on whether they're behind ("just this one today") or on track ("one extra for you").

---

## Principles worth keeping

1. **The AI interprets and writes the wording; code selects and progresses.** The AI only ever picks from a list the code has already checked, and its output is repaired, not trusted.
2. **Limits filter; preferences score.** Keep the two separate.
3. **Seed the randomness,** so you get variety on request and the same result for the same inputs.
4. **Be honest in the output:** say when nothing fits, list weaknesses that weren't covered, and show the reason for each pick.
5. **Spread across weaknesses** with diminishing returns, not pure ranking.
6. **Repetition plus variety:** keep about 2 familiar drills, add new ones, and step up only what was done and didn't feel hard.
7. **Don't count the future as failure:** only judge sessions whose day has passed.
8. **Build in easing off:** in-season sessions are shorter, the quick start is 15 minutes, there's a lighter week every 4th week, and a struggling player gets familiar drills with no step-ups.
9. **Fill in what you know and ask about the rest,** and never guess anything safety-related (injury).

---

## Where it lives in this repo (for reference)

- `src/lib/types.ts`: the vocabulary above
- `src/lib/session-builder.ts`: Layer 1 drill selection, swapping and rounds
- `src/app/api/coach/route.ts`: free text → session spec
- `src/components/Coach.tsx`: buttons, defaults, "Anything", quick start
- `src/lib/plan-builder.ts`: Layer 2 weekly plan, scoring, pre-fill
- `src/lib/week-builder.ts`: Layer 3 progression, `progressAmount`, `fitToTarget`
- `src/lib/academy-week.ts`: `placeDays` (scheduling around soccer)
- `src/lib/ai-week.ts`, `src/app/coach/suggest.ts`: the AI passes
- `tests/week-builder.test.ts`, `tests/session-builder.test.ts`: the edge cases above, as tests

The three builders use no frameworks and make no network calls: they are pure functions of their inputs.
