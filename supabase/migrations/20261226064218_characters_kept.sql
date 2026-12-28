-- An unlocked character stays unlocked for good (founder, 2026-12-26: "Yes, for good"), whatever happens to its
-- challenge afterwards. Which ones a student has unlocked is kept beside the rest of their Rewards, on the same row, so
-- it is read under the same rule (only their own) and goes when the person is erased.
--
-- Only adds: one column with a default, and one function. The code live before this names the columns it reads and
-- writes, so it sees neither; nobody's row changes, and a challenge met earlier is kept the next time the student opens
-- the portal.

alter table public.portal_rewards
  add column if not exists unlocked text[] not null default '{}' check (cardinality(unlocked) <= 100);

-- Keeps characters whose challenge the server has just seen met. It can only add, the same one twice is one, and two
-- requests at once both count. Nothing else writes the column.
create or replace function public.portal_unlock(p_student text, p_faces text[]) returns text[]
language sql
set search_path = public
as $$
  insert into public.portal_rewards as r (student_id, unlocked)
  values (p_student, (select coalesce(array_agg(distinct f order by f), '{}') from unnest(p_faces) f))
  on conflict (student_id) do update
    set unlocked = (select array_agg(distinct f order by f) from unnest(r.unlocked || excluded.unlocked) f)
  returning unlocked;
$$;

revoke all on function public.portal_unlock(text, text[]) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.portal_unlock(text, text[]) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.portal_unlock(text, text[]) from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.portal_unlock(text, text[]) to service_role';
  end if;
end $$;
