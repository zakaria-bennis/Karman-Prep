-- A family on its first day (2026-12-08): Leo Park bought the Cohort today and nothing has happened
-- yet: no class held, no homework due, no exam, no score report. His parent Ana Park follows him.
-- The founder sees here that day one reads "starting", never "Off track" (Maya's family has weeks of
-- history). Re-runnable: the grant is dated now each run. Local only. Invented people.
insert into public.users (clerk_id, email, role, first_name, last_name)
values
  ('dev_seed_student_day1', 'leo.park@karman.local', 'student', 'Leo', 'Park'),
  ('dev_seed_parent_day1', 'ana.park@karman.local', 'parent', 'Ana', 'Park')
on conflict (clerk_id) do nothing;

delete from public.plan_grants where user_id = 'dev_seed_student_day1';
insert into public.plan_grants (user_id, plan_id, source, starts_at)
values ('dev_seed_student_day1', 'cohort', 'purchase', now());

insert into public.parent_student_links (parent_user_id, student_user_id)
select p.id, s.id
from public.users p, public.users s
where p.clerk_id = 'dev_seed_parent_day1' and s.clerk_id = 'dev_seed_student_day1'
on conflict do nothing;
