-- Tutor portal (2026-11-30): test practice for the Private test student Maya
-- (dev_seed_student_private), so the tutor's brief and session mode have real answers to read. It
-- copies the Pro test student's finished runs and answers (real bank questions), moved into the
-- last few days, with every third answer turned wrong, and one flagged question. Re-runnable:
-- the copies are keyed `tutor-seed:` and replaced each time. Test accounts only.

delete from public.quiz_runs where student_id = 'dev_seed_student_private' and run_key like 'tutor-seed:%';

with src as (
  select r.*, row_number() over (order by r.started_at) as n
    from public.quiz_runs r
   where r.student_id = 'dev_seed_student_pro' and r.completed_at is not null
), copied as (
  insert into public.quiz_runs (id, student_id, kind, run_key, scope, form, snapshots, sequence, started_at, completed_at, result)
  select gen_random_uuid(), 'dev_seed_student_private', s.kind, 'tutor-seed:' || s.id, s.scope, s.form, s.snapshots, s.sequence,
         now() - ((s.n % 4) + 1) * interval '1 day' - interval '2 hours',
         now() - ((s.n % 4) + 1) * interval '1 day' - interval '1 hour',
         null
    from src s
  returning id, run_key, started_at
)
insert into public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, used_hint, response_time_seconds, answered_at, level_before, level_after)
select c.id, x.ordinal, x.section_key, x.question_id, x.skill_id, x.difficulty, x.student_answer,
       case when x.ordinal % 3 = 0 then false else x.is_correct end,
       x.used_hint, x.response_time_seconds, c.started_at + x.ordinal * interval '1 minute', x.level_before, x.level_after
  from copied c
  join public.quiz_run_responses x on x.run_id = substring(c.run_key from 12)::uuid;

-- one question Maya flagged for her tutor
delete from public.flagged_questions where student_id = 'dev_seed_student_private' and flag_note = 'Why is it not B?';
insert into public.flagged_questions (question_id, student_id, node_id, flag_note, resolved)
select x.question_id, 'dev_seed_student_private', 'tutor', 'Why is it not B?', false
  from public.quiz_runs r
  join public.quiz_run_responses x on x.run_id = r.id
 where r.student_id = 'dev_seed_student_private' and r.run_key like 'tutor-seed:%' and x.is_correct = false
 limit 1;
