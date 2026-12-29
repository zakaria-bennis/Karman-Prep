-- A tutor gives a mistake set as homework (founder, 2026-12-29: "Mix, or one skill"): up to twenty of the student's
-- own older mistakes, chosen when the student starts it (src/lib/play/server/play-runs.ts startReview).
--
-- tutor_homework gets a fourth kind, 'mistake_set'. target_id is one skill's id (src/lib/skills/ids72.ts), or 'mixed'
-- for a set across skills, so the rule that only a full-length test has no target stays as it is. The row is marked
-- completed when the set is handed in. No column, index, policy or grant changes: row level security and who may
-- write are those the table has. Every row there is passes the wider rule, so nothing is rewritten.
--
-- Safe beside the code that is live before the next deploy: it never writes this kind, and nothing makes a row of it
-- until the new code is live. If such a row is read by that code (a page still open, or after going back), it is listed
-- by its title and due date; the student's row says 98 questions and opens the exam list. No page fails.
-- lock_timeout makes it fail at once instead of queueing behind a long read. Safe twice.
-- Rollback: supabase/rollbacks/20261229120000_homework_mistakes.down.sql
set local lock_timeout = '5s';

alter table public.tutor_homework
  drop constraint if exists tutor_homework_kind_check,
  add constraint tutor_homework_kind_check
    check (kind in ('skill_practice', 'domain_quiz', 'full_length_test', 'mistake_set'));

comment on column public.tutor_homework.target_id
  is 'skill_practice: a skill id. domain_quiz: a Domain id. mistake_set: a skill id, or mixed. full_length_test: none.';
