-- 0048: Speed & Stamina is off unless a trainer turns it on.
--
--   - player_speed now defaults to false, and is turned off for every academy
--     that has it on today. Until now it was on by default, so "on" was never
--     a choice a trainer had made.
--   - A calendar feed goes by the same rule: no Speed unless it's on.
--
-- It deletes nothing. A player's speed year, finished sessions and test
-- results stay, and are there if their trainer turns Speed on.
--
-- Run after the app that goes with it is deployed. Safe to run twice: the
-- academies are only turned off the first time, while the old default is
-- still there, so a trainer who has turned it on since keeps it.

do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'academy_plan_defaults'
      and column_name = 'player_speed' and column_default = 'true'
  ) then
    update public.academy_plan_defaults set player_speed = false where player_speed;
    alter table public.academy_plan_defaults alter column player_speed set default false;
  end if;
end $$;

create or replace function public.calendar_speed_on(p_token text, p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select d.player_speed
    from calendar_feeds f
    join academies a on a.slug = p_slug
    join academy_members m on m.academy_id = a.id and m.user_id = f.user_id and m.role = 'player'
    join academy_plan_defaults d on d.academy_id = a.id
    where f.token = p_token
  ), false);
$$;
revoke all on function public.calendar_speed_on(text, text) from public;
grant execute on function public.calendar_speed_on(text, text) to anon, authenticated;
