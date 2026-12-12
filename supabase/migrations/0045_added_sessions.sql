-- 0045: sessions a trainer adds on top of a player's week.
--
--   made_by 'added'  A session the trainer put on top of this week, however
--                    the week is set (a program, built weeks, or nothing
--                    yet): one from their Library, or a single drill. Like
--                    the player's own extras (0015) it sits on top: no
--                    program or rebuild replaces it, and going back to the
--                    program doesn't take it away. Unlike them it is set,
--                    since the trainer asked for it: it counts in "x of y
--                    done" and can be missed. It is never "built": the
--                    daily job still builds a week for a player who has
--                    only these.
--   group_id         Added for a whole group at once (homework after the
--                    session they just had): which group, so the group's
--                    page can list it and take it back from everyone
--                    together. Null when added for one player. A group
--                    deleted leaves its sessions in players' weeks.
--
-- replace_built_week (0035) is unchanged: a rebuild passes the added
-- sessions in p_keep, so they're kept and don't read as "week changed".
--
-- Run after the app that uses these is deployed (until it runs, adding says
-- it isn't switched on yet). Safe to run more than once.

alter table player_week_sessions drop constraint if exists player_week_sessions_made_by_check;
alter table player_week_sessions add constraint player_week_sessions_made_by_check
  check (made_by in ('rules', 'ai', 'trainer', 'player', 'added'));

alter table player_week_sessions add column if not exists group_id uuid references groups(id) on delete set null;
create index if not exists player_week_sessions_group_idx on player_week_sessions (group_id, week_of) where group_id is not null;
