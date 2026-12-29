-- 0049: a group's next program, lined up while this one is still running.
--
--   next_program_id  What the group does after its program.
--   next_starts_on   The Monday it takes over: the one after the last week
--                    of the program before it, worked out when it's saved.
--
-- From that Monday the app reads the next program as the group's program,
-- by the academy's own clock, so nothing has to run at midnight. Three weeks
-- later the daily job writes it into program_id and starts_on.
--
-- calendar_academy (0036) hands over whole group rows, so a player's
-- calendar has the new program's weeks too.
--
-- Run after the app that uses these is deployed. Until it runs, a group's
-- next program is picked from the Monday, as before. Safe to run more than
-- once.

alter table groups add column if not exists next_program_id uuid references academy_programs(id) on delete set null;
alter table groups add column if not exists next_starts_on date;

-- A group's programs, this one and the next, must be the academy's own.
drop policy if exists "groups write" on groups;
create policy "groups write" on groups for all
  using (public.is_staff(academy_id))
  with check (public.is_staff(academy_id)
    and (program_id is null or exists (select 1 from academy_programs p where p.id = program_id and p.academy_id = groups.academy_id))
    and (next_program_id is null or exists (select 1 from academy_programs p where p.id = next_program_id and p.academy_id = groups.academy_id)));
