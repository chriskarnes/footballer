-- 0047: emails that tell people something needs them.
--
--   profiles.email_off  The account's own switch (Me → My profile, or the
--                       link at the foot of each email): no emails about
--                       notes, requests or being let in. Sign-in codes and
--                       the parent's or guardian's agreement still go.
--   email_log           One row for each of those emails sent: what kind, to
--                       whom, and when. Never what it said. It's what holds
--                       the daily limits (the sign-in codes go through the
--                       same email account, so notes mustn't use it up), and
--                       stops one request being emailed about twice. Rows go
--                       after 30 days, or with the account.
--
-- Run after the app that uses these is deployed. Until it runs, only the
-- platform's own emails go (a new Get started request, a claim link): players
-- and trainers aren't emailed, and the switch isn't shown.
--
-- Safe to run more than once.

alter table profiles add column if not exists email_off boolean not null default false;

create table if not exists email_log (
  id         bigint generated always as identity primary key,
  kind       text not null check (char_length(kind) between 1 and 20),
  -- Who it went to; null for an address with no account yet (a claim link).
  user_id    uuid references auth.users(id) on delete cascade,
  academy_id uuid references academies(id) on delete cascade,
  -- Who it was about: the person asking to join.
  about_id   uuid references auth.users(id) on delete cascade,
  sent_at    timestamptz not null default now()
);
create index if not exists email_log_sent_idx on email_log (sent_at);
create index if not exists email_log_user_idx on email_log (user_id, sent_at);
create index if not exists email_log_about_idx on email_log (about_id, sent_at) where about_id is not null;

-- Only the server's own key reads or writes it.
alter table email_log enable row level security;
revoke all on email_log from anon, authenticated;
grant select, insert, delete on email_log to service_role;
