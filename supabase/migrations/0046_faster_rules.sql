-- 0046: faster security rules, and three indexes for the trainer pages.
--
-- Nothing any rule allows or refuses changes. What changes is how much work
-- Postgres does to answer them.
--
--   auth.uid()  Written bare in a rule, Postgres works out who's asking again
--               for every row it looks at. Written (select auth.uid()) it's
--               worked out once per query and reused. That's Supabase's own
--               advice, and the gap grows with the table: a trainer's page
--               reads every row of their academy.
--   is_admin()  The same: it asks one question, whose answer is the same for
--               every row.
--
-- is_staff(academy_id) and the like are left as they are. They're asked
-- about the row's own academy, so they can't be worked out once ahead of it.
--
-- Rather than retype every rule (118 places, and one typo would open or shut
-- a table), each rule is rewritten in place from the database's own copy of
-- it. A rule that already has the faster form is left alone, so running this
-- twice changes nothing the second time. If any rewritten rule didn't parse,
-- the whole migration would stop and nothing would change.

create or replace function pg_temp.faster(e text) returns text
language plpgsql immutable as $$
begin
  if e is null then return null; end if;
  if e !~* 'select\s+auth\.uid\(\)' then
    e := replace(e, 'auth.uid()', '(select auth.uid())');
  end if;
  if e !~* 'select\s+(public\.)?is_admin\(\)' then
    e := regexp_replace(e, '(public\.)?is_admin\(\)', '(select public.is_admin())', 'g');
  end if;
  return e;
end $$;

do $$
declare
  p record;
  q text;
  c text;
  n int := 0;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
  loop
    q := pg_temp.faster(p.qual);
    c := pg_temp.faster(p.with_check);
    if q is not distinct from p.qual and c is not distinct from p.with_check then continue; end if;
    -- Only the parts the rule has: a read rule has no WITH CHECK, an insert
    -- rule no USING. Who it's for and what it covers stay as they were.
    execute format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename)
      || case when q is not null then format(' using (%s)', q) else '' end
      || case when c is not null then format(' with check (%s)', c) else '' end;
    n := n + 1;
  end loop;
  raise notice '0046: % rules rewritten', n;
end $$;

-- Every trainer page reads these by academy, and nothing indexed them that
-- way: group_members and addons only by player, player_programs only by its
-- key (player, program). Small now; they're read on every trainer page.
create index if not exists group_members_academy_idx on group_members (academy_id);
create index if not exists player_programs_academy_idx on player_programs (academy_id);
create index if not exists addons_academy_idx on addons (academy_id, week_of);
