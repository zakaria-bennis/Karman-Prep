-- How many students are active, which sets how high the AI's daily stop is (founder, 2026-12-31;
-- src/lib/ai/day-stop.ts). One row, one number, nobody's name or id.
--   students    the last count. Null: not counted yet, and the stop is at its lowest
--   counted_at  when that was
--   tried_at    when a count was last begun: at most one an hour (src/lib/ai/watch-spending.ts)
--
-- Active: a student with a real sign-in who answered a question in the last seven days, wherever answers are
-- saved (the same places as answers_per_day). Left out: who only signed up, who opened a quiz and answered nothing, made-up accounts (only a real
-- sign-in's id begins with user_), and testers (a plan picked with the testing switch, or an access code).
--
-- Each student is looked up through the indexes that are there, and the search stops at their first answer.
--
-- Safe beside the code that is live before the next deploy: it knows neither the table nor the function.
-- Rollback: supabase/rollbacks/20270102020000_ai_active_students.down.sql
create table if not exists public.ai_active_students (
  id smallint primary key default 1 check (id = 1),
  students integer check (students >= 0),
  counted_at timestamptz,
  tried_at timestamptz not null default '-infinity'
);
insert into public.ai_active_students (id) values (1) on conflict (id) do nothing;
alter table public.ai_active_students enable row level security;
revoke all on public.ai_active_students from public, anon, authenticated;
grant select, update on public.ai_active_students to service_role;
comment on table public.ai_active_students
  is 'One row: how many students were active in the last seven days. Sets the daily stop of the AI. Server only.';

create or replace function public.count_active_students() returns integer
language sql
volatile
set search_path = ''
as $$
  update public.ai_active_students k
  set counted_at = now(), students = (
    select count(*)
    from public.users u
    where u.role = 'student'
      and u.clerk_id like 'user\_%'
      and not exists (select 1 from public.tester_plans t where t.user_id = u.clerk_id)
      and not exists (
        select 1 from public.plan_grants g
        where g.user_id = u.clerk_id and g.source = 'admin' and g.source_ref like 'code:%'
      )
      and (
        exists (
          select 1 from public.quiz_run_responses a
          where a.student_id = u.clerk_id and a.answered_at >= now() - interval '7 days'
            -- a time trial keeps its unanswered questions as blank rows: not answers
            and a.student_answer <> ''
        )
        or exists (
          select 1 from public.exam_responses a
          where a.student_id = u.clerk_id and a.updated_at >= now() - interval '7 days'
            and a.answer is not null
        )
        or exists (
          select 1 from public.catalog_practice_responses a
          where a.student_id = u.clerk_id and a.answered_at >= now() - interval '7 days'
        )
        or exists (
          select 1 from public.daily_challenge_answers a
          where a.student_id = u.clerk_id and a.answered_at >= now() - interval '7 days'
        )
      )
  )
  where k.id = 1
  returning k.students
$$;
revoke all on function public.count_active_students() from public, anon, authenticated;
grant execute on function public.count_active_students() to service_role;
