# Launch kit

The other things you'll need, in the order you'll reach for them.

1. [Pre-launch checklist](#1-pre-launch-checklist)
2. [The 90-second screen video](#2-the-90-second-screen-video)
3. [A 15-minute demo](#3-a-15-minute-demo)
4. [What trainers will ask](#4-what-trainers-will-ask)
5. [Setting up a new trainer](#5-setting-up-a-new-trainer)
6. [The message a trainer sends to parents](#6-the-message-a-trainer-sends-to-parents)
7. [One-page summary](#7-one-page-summary)
8. [Instagram: the first two weeks](#8-instagram-the-first-two-weeks)
9. [Tracking sheet](#9-tracking-sheet)
10. [Asking for a testimonial](#10-asking-for-a-testimonial)

---

## 1. Pre-launch checklist

**Decide**

- [x] The price, as the site says it: free for the trainer, each player's family pays
      $10 a month; or $5 a player, billed to a trainer who charges their own way. Every player's first 7 days are free.
- [x] The founding offer: the first 3 months free, for the first 3 trainers
- [x] /trainers states the price. /players shows no price, on purpose.
- [ ] Which inbox trainers reply to, and set `NEXT_PUBLIC_CONTACT_EMAIL` to it

**Product**

- [ ] Run the real-phone checks at the top of `TODO.md`
- [ ] Go through the whole trainer path as a stranger: /start, approval, the claim
      email, setup, adding a player, the player joining
- [ ] On one of your own pages, subscribe as a parent with Stripe's test card, then
      cancel, and check the player's access follows
- [ ] Switch Stripe to live: clear the test customers and subscriptions from the
      database, put in the live keys, add the live webhook and its signing secret,
      and save the customer portal settings in live mode
- [ ] Make one real $10 payment as a parent, then cancel it
- [ ] Add payments, cancelling and refunds to the terms page
- [ ] Have the privacy and terms pages reviewed, the children's section especially
- [ ] Check your hosting and database plans allow commercial use and don't pause

**Materials**

- [ ] Fill in the `[brackets]` in the deck and the emails
- [ ] Record the 90-second screen video (below)
- [ ] Take five clean screenshots: a player's week, a session with a video, the
      trainer's player list, a trainer's branded page, the reminder
- [ ] Make a second demo page set up as a trainer would have it, with your own or
      trainer zero's drills, so you can show the trainer area without the licensed
      library
- [ ] Create an Instagram account for Train.futbol and put train.futbol/trainers in
      the profile

**Measuring**

- [ ] Turn on page analytics for the marketing pages
- [ ] Start the tracking sheet (section 9)

---

## 2. The 90-second screen video

The most useful thing you can make. It goes in messages, in ads and on the site.
Record your phone screen and talk over it. One take is fine.

| Time | Show | Say |
|---|---|---|
| 0:00 | A trainer's page opening | "This is a trainer's page on Train.futbol. Their name, their colors." |
| 0:10 | Picking sessions for a player's week | "After a session, the trainer picks two or three short sessions for the week." |
| 0:25 | The player's side: today's session | "The player opens the link. Today's session is there." |
| 0:35 | A drill with the video playing, then checked off | "Each drill has the trainer's video and the reps. They check it off when it's done." |
| 0:55 | The trainer's player list | "The trainer sees every player's week on one line: on track, missed a session, no training in ten days." |
| 1:10 | Tapping Nudge beside a player, then Send | "One tap writes the reminder. Send it." |
| 1:20 | train.futbol/trainers | "Ten dollars a player a month, and the first week is free. I set up your page with you. train.futbol." |

Use your own drills or a trainer's in the recording, not the licensed library.

---

## 3. A 15-minute demo

Before a demo, reset Kestrel so its weeks are this week's: `npm run seed:kestrel`.

**Minutes 0 to 3: ask, don't show.**

- How many players do you train? Private, groups, or both?
- What do you give them to do between sessions? How do you send it?
- How do you know if they did it?

Write down their words. You'll use them in the last five minutes.

**Minutes 3 to 8: the player's side.** Hand them your phone with a session open. Let
them tap through a drill and check it off. Say little.

**Minutes 8 to 12: the trainer's side.** Show the player list, then build a week for
one player in front of them. Use what they told you: "You said you send YouTube links
by text. This is that same video, here."

**Minutes 12 to 15: the ask.**

- "What would you want in your first three sessions?"
- "I'll set your page up myself. It's free for you: each player's family pays $10 a
  month. Or it's $5 a player, billed to you, if you'd rather charge your players your
  own way. Every player's first 7 days are free."
- "Which would suit you?" If they ask how it's paid: at $10 the player's family pays
  by card and you pay nothing; at $5 you pay for your players and charge them however
  you like. Write down the answer; it's the most useful thing you'll learn.
- "Can we do the setup on [day]? I need 20 minutes and your drill list."

Leave with a date, not "I'll think about it".

---

## 4. What trainers will ask

**"I don't have time to set this up."**
You don't have to. Send me a voice memo of three sessions you already run and I'll
build them. It takes you 20 minutes.

**"My players won't do it."**
Some won't. Now you'll know which ones, and so will their parents. The ones who do will
improve faster, and that's what parents notice.

**"I already send videos by text / WhatsApp."**
That works for sending. It doesn't tell you who did the work, and the drills get buried
in the thread. This keeps the week in one place and shows you who finished.

**"I don't have videos of my drills."**
Film them on your phone, held sideways, next time you're on the field. Ten drills
takes twenty minutes. Put them on YouTube as unlisted and paste the links; a drill's
video is a link, not a file you upload here. A session works without video too.

**"Some of my players come and go."**
Switch a player to inactive in your player list. They stay on your list, nobody is
charged for them, and you switch them back on when they return.

**"How do I know who has paid?"**
Your player list shows it beside each name: paying, free with the days left, not
paying, or payment failed. If you charge players yourself, you can mark each one
paid.

**"Is it another app parents have to download?"**
No. It opens from a link and works like an app.

**"Who owns my drills and my players?"**
You do. Your page has your name on it. Other trainers can't see your drills or your
players, and neither can your players' clubs.

**"$10 a player adds up."**
At $10 it's the player's family who pays, by card, not you. If you'd rather it came
from you, it's $5 a player and you charge your players however you like.

**"Will parents pay $10 a month?"**
A family whose player trains with you weekly already pays you $320 to $500 a month.
This is $10 on top, for a plan that makes those sessions count. The first 7 days are
free, so they see their player using it before they pay, and they can cancel any time.

**"I don't want my clients charged by someone else."**
Then take the $5 price: $5 a player a month, billed to you, and your families pay
nothing to us. You can fold it into your package price.

**"Won't they book fewer sessions if they can train at home?"**
The drills are homework for your session, not a replacement for it. Players who
practise see progress, and parents who see progress keep booking. Tell families the
at-home sessions come with regular training, not instead of it.

**"What about kids' privacy?"**
A parent signs in with their own email for younger players. Players see only their own
training. There are no ads and no public profiles. [Confirm this against the privacy
page once it has been reviewed.]

**"Do I get a share of what families pay?"**
Not at the moment. What you gain is players who practise, improve and keep booking.

**"Can players pay me through it?"**
No. Families pay Train.futbol for the at-home plan. You keep charging for your
sessions the way you do now.

**"I coach a club team. Can I use it?"**
It's built for private trainers right now. Take their details and come back to them.

---

## 5. Setting up a new trainer

Aim for the trainer's players to have a session to do within 48 hours of the yes.

- [ ] Approve their request and send the claim link
- [ ] Get from them: page name and address, colors, three or four sessions, video links
- [ ] Agree who pays: families ($10 a month after the free days) or the trainer ($5 a
      player)
- [ ] Set it in the admin, on their academy's page under Billing. A new page starts
      as families pay. For a founding trainer, set the free days to 90 before their
      first player joins.
- [ ] Build their drills and sessions for them
- [ ] 20-minute call: they add two players themselves, build one week, and see the
      player list
- [ ] Give them the parent message below and their invite link
- [ ] Day 3: check how many players joined. If under half, ask what's in the way.
- [ ] Day 7: send them a screenshot of their own player list with a short note
- [ ] Day 14: the check-in email in `trainer-emails.md`
- [ ] When the families' free days end: check how many subscribed, and ask the
      trainer about the ones who didn't

---

## 6. The message a trainer sends to parents

Getting players on is where most trainers stall, so give them the words.

> Hi [Parent],
>
> I'm starting something new for [Player]. After each session I'll set two or three
> short sessions for the week, 15 to 30 minutes each, with videos of the drills. They
> do them at home and check them off, and I can see what they've done before I see
> them next.
>
> Here's the link to join: [invite link]
>
> There's no app to download. It's free for the first 7 days. After that it's $10 a
> month, paid by card to Train.futbol, and you can cancel any time.
>
> For players under 13, please sign in with your own email. Tell me which days
> [Player] has practice and games and the sessions will fit around them.
>
> [Trainer name]

For a founding trainer, change "7 days" to "3 months". If the trainer is covering
it, replace the two price sentences with "It's included in your training."

---

## 7. One-page summary

For printing, or pasting into a message when someone asks "what is it?"

> **Train.futbol: one session a week, training all week.**
>
> For private soccer trainers. You see each player about once a week. Train.futbol is
> for the other six days.
>
> **How it works**
> 1. After your session, pick two or three short sessions for the player's week.
> 2. They train at home, with your videos, 15 to 30 minutes at a time.
> 3. You see who did it. One tap writes a reminder to who didn't.
>
> **What you get**
> - Your own page at yourname.train.futbol, with your name and colors
> - Sessions built from the drills you already teach
> - Each player's week on one line, before you see them next
> - Groups, individual players, or both
> - Nothing for players to download
>
> **Price:** Free for you. Each player's family pays $10 a month. Or $5 a player,
> billed to you, if you'd rather charge your players your own way. Every player's first 7 days are free. No setup fee, no contract.
> Founding trainers: your first 3 months free.
>
> **Start:** train.futbol/start · [your email]

---

## 8. Instagram: the first two weeks

Three posts a week. Each one is useful to a trainer even if they never sign up.

| # | Post | Format |
|---|---|---|
| 1 | "You see each player once a week. What happens on the other six days?" | The week-strip graphic from the deck |
| 2 | The 90-second screen video, cut to 30 seconds | Reel |
| 3 | "Three at-home sessions any player can do in 15 minutes" (your own drills) | Carousel |
| 4 | How a trainer builds a player's week in one minute | Screen recording |
| 5 | "What do you send players home with?" Ask trainers to answer | Question post |
| 6 | Trainer zero's page, and one line from them | Photo and quote |

After that, repeat the pattern: one post about the problem, one showing the product,
one that features a trainer. Tag every trainer you feature.

---

## 9. Tracking sheet

One row per trainer. Columns:

| Column | Notes |
|---|---|
| Name | |
| Where you found them | Introduction, Instagram, Maps, in person, ad |
| City | |
| Players (their estimate) | |
| First contact | Date and channel |
| Follow-up 1, Follow-up 2 | Dates |
| Replied | Yes or no |
| Demo | Date |
| Page set up | Date |
| Players joined | Count, at day 7 and day 14 |
| Sessions finished last week | Count |
| Status | Contacted, talking, demo booked, set up, active, not now |
| Who pays | Families, or the trainer |
| Families' free days end | Date |
| Families subscribed | Count, and as a share of players joined |
| Notes | Their words about what they want |

A second tab for the Friday numbers from `go-to-market.md`.

---

## 10. Asking for a testimonial

Ask at two weeks, when a trainer has seen their player list fill in. Record it on
their phone at the field, 20 to 30 seconds.

Questions that get usable answers:

1. What did you do about homework before this?
2. What's different now?
3. What would you say to another trainer thinking about it?

Get their written OK to use their name, their words and the video on the site and in
ads. If a player appears in the video, get the parent's written OK too.
