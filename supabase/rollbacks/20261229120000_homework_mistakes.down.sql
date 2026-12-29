-- Undoes 20261229120000_homework_mistakes.sql. The mistake sets given as homework are deleted, done and open: the older
-- rule has no kind for them. What students answered in them stays (quiz_runs, quiz_run_responses). Put the older code
-- live first, so no new one is made in between.
set local lock_timeout = '5s';

delete from public.tutor_homework where kind = 'mistake_set';

alter table public.tutor_homework
  drop constraint if exists tutor_homework_kind_check,
  add constraint tutor_homework_kind_check
    check (kind in ('skill_practice', 'domain_quiz', 'full_length_test'));

comment on column public.tutor_homework.target_id is null;
