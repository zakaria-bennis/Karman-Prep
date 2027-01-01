-- A quiz keeps which questions it asks, no longer a whole copy of each.
--
-- Why: quiz_runs.snapshots held every question a set might ask in full, about 150 kB a set, and every
-- answer read all of it back. A new set keeps a short card for each question (src/lib/assembler/
-- run-cards.ts) and its words are read from the bank when they are shown. A set made before this keeps its
-- full copies and is read as it always was.
--
-- What a student was asked must not change under them, so:
--   * question_past keeps a question as it was before a change to what was asked: its words, choices,
--     figures or key. A change to the explanation alone is not kept: older sets then show the new one.
--   * questions_as_asked(ids, times) gives each question as it was at that time.
--   * run_with_question(run, student, question) is all an answer waits for: the run, its answers, the
--     words of the question being answered, and what the answer is checked against.
--   * answered_cards(run) is the short form of a run's answered questions, for the Mistake Log's list.
--
-- The code that was live before this migration works on it unchanged: no column, row or function it uses
-- is touched. Plain Postgres. Safe to run twice.
-- Rollback: supabase/rollbacks/20270101010000_question_past.down.sql

create table if not exists public.question_past (
  question_id uuid not null,
  -- the question was like this until then
  until timestamptz not null default now(),
  body jsonb not null,
  primary key (question_id, until)
);
alter table public.question_past enable row level security;
revoke all on table public.question_past from public, anon, authenticated;
grant select, insert, delete on table public.question_past to service_role;
comment on table public.question_past is
  'A question as it was before its words, choices, figures or key changed, for the quizzes that had asked it (questions_as_asked). Written only by triggers.';

-- What a quiz needs of a question, with its choices: the fields src/lib/assembler/run-cards.ts reads. These
-- three are plpgsql for one reason: its plans are kept, a "language sql" function is planned at every call.
create or replace function public.question_body(q public.quiz_questions)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  return jsonb_build_object(
    'id', q.id, 'node_id', q.node_id, 'question_text', q.question_text,
    'question_type', q.question_type, 'difficulty', q.difficulty,
    'difficulty_level', q.difficulty_level, 'answer_format', q.answer_format, 'hint', q.hint,
    'image_url', q.image_url, 'image_alt', q.image_alt, 'subject', q.subject, 'domain', q.domain,
    'topic_cluster', q.topic_cluster, 'display_order', q.display_order,
    'passage_intro', q.passage_intro, 'passage', q.passage, 'passage_a', q.passage_a,
    'passage_b', q.passage_b, 'figure_kind', q.figure_kind,
    'figure_table_data', q.figure_table_data, 'figure_chart_data', q.figure_chart_data,
    'figure_geometry_data', q.figure_geometry_data, 'figure_svg', q.figure_svg,
    'figure_spec', q.figure_spec
  ) || jsonb_build_object(
    'correct_answer', q.correct_answer, 'numeric_tolerance', q.numeric_tolerance,
    'explanation_text', q.explanation_text, 'explanation_per_choice', q.explanation_per_choice,
    'desmos_strategy', q.desmos_strategy, 'explanation_figure', q.explanation_figure,
    'explanation_parts', q.explanation_parts,
    'source_provider', q.source_provider, 'source_document_id', q.source_document_id,
    'source_provider_version_id', q.source_provider_version_id,
    'source_version', q.source_version, 'source_page', q.source_page,
    'source_section', q.source_section, 'source_module', q.source_module,
    'source_question_number', q.source_question_number,
    'answer_choices', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id, 'question_id', c.question_id, 'letter', c.letter,
          'choice_text', c.choice_text, 'choice_table_data', c.choice_table_data,
          'choice_figure_spec', c.choice_figure_spec
        ) order by c.letter, c.id)
      from public.answer_choices c
      where c.question_id = q.id
    ), '[]'::jsonb)
  );
end;
$$;

-- Keeps the question as it is before the change now being made; only the first change in a transaction
-- counts. Runs as its owner, so an admin's edit needs no right to question_past.
create or replace function public.keep_question_past()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if tg_table_name = 'answer_choices' then
    v_id := old.question_id;
  else
    v_id := old.id;
  end if;
  if not exists (
    select 1 from public.question_past p where p.question_id = v_id and p.until = now()
  ) then
    insert into public.question_past (question_id, until, body)
    select q.id, now(), public.question_body(q)
    from public.quiz_questions q
    -- only one a quiz may have asked
    where q.id = v_id and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
    on conflict do nothing;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists keep_question_past on public.quiz_questions;
create trigger keep_question_past
before update on public.quiz_questions
for each row when (
  (old.question_text, old.question_type, old.answer_format, old.correct_answer, old.numeric_tolerance,
   old.passage_intro, old.passage, old.passage_a, old.passage_b, old.image_url, old.subject,
   old.figure_kind, old.figure_table_data, old.figure_chart_data, old.figure_geometry_data,
   old.figure_svg, old.figure_spec)
  is distinct from
  (new.question_text, new.question_type, new.answer_format, new.correct_answer, new.numeric_tolerance,
   new.passage_intro, new.passage, new.passage_a, new.passage_b, new.image_url, new.subject,
   new.figure_kind, new.figure_table_data, new.figure_chart_data, new.figure_geometry_data,
   new.figure_svg, new.figure_spec)
)
execute function public.keep_question_past();

drop trigger if exists keep_question_past_gone on public.quiz_questions;
create trigger keep_question_past_gone
before delete on public.quiz_questions
for each row execute function public.keep_question_past();

drop trigger if exists keep_question_past on public.answer_choices;
create trigger keep_question_past
before update on public.answer_choices
for each row when (
  (old.question_id, old.letter, old.choice_text, old.choice_table_data, old.choice_figure_spec)
  is distinct from
  (new.question_id, new.letter, new.choice_text, new.choice_table_data, new.choice_figure_spec)
)
execute function public.keep_question_past();

drop trigger if exists keep_question_past_gone on public.answer_choices;
create trigger keep_question_past_gone
before delete on public.answer_choices
for each row execute function public.keep_question_past();

-- Question p_ids[i] as it was at p_times[i], in the order asked. One that is nowhere is left out.
create or replace function public.questions_as_asked(p_ids uuid[], p_times timestamptz[])
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  return (select coalesce(
    jsonb_agg(jsonb_build_object('n', w.n, 'question', w.body) order by w.n), '[]'::jsonb)
  from (
    select a.n, coalesce(
      (select p.body from public.question_past p
       where p.question_id = a.id and p.until > a.at order by p.until limit 1),
      (select public.question_body(q) from public.quiz_questions q where q.id = a.id)
    ) as body
    from unnest(p_ids, p_times) with ordinality as a(id, at, n)
  ) w
  where w.body is not null);
end;
$$;

-- All an answer waits for, in one read: the student's run, its answers so far, the words of the question being
-- answered, their saved levels, how many answers they saved in the last minute, quarter of an hour and hour (the
-- pace guard; what is handed in all at once is not counted: src/lib/assembler/pace-guard.ts), and, for a run that
-- picks its next question as it goes, when they last answered each question it may ask.
create or replace function public.run_with_question(p_run uuid, p_student text, p_question uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  r public.quiz_runs;
begin
  select * into r from public.quiz_runs q where q.id = p_run and q.student_id = p_student;
  if not found then return null; end if;
  return to_jsonb(r) || jsonb_build_object(
    'question',
    public.questions_as_asked(array[p_question], array[r.started_at]) -> 0 -> 'question',
    'answers', (
      select coalesce(jsonb_agg(to_jsonb(a) order by a.ordinal), '[]'::jsonb)
      from public.quiz_run_responses a where a.run_id = r.id),
    'levels', (
      select coalesce(jsonb_agg(jsonb_build_object('skill_id', l.skill_id, 'level', l.level, 'run', l.run,
        'answered', l.answered, 'last_practiced_at', l.last_practiced_at)), '[]'::jsonb)
      from public.student_skill_levels l where l.student_id = p_student),
    'pace', (
      select jsonb_build_array(
        count(*) filter (where a.answered_at >= now() - interval '1 minute'),
        count(*) filter (where a.answered_at >= now() - interval '15 minutes'),
        count(*))
      from public.quiz_run_responses a join public.quiz_runs o on o.id = a.run_id
      where a.student_id = p_student and a.answered_at >= now() - interval '1 hour'
        and o.kind not in ('time-trial', 'diagnostic') and o.form ->> 'grading' is distinct from 'end'),
    'seen', case when r.form ? 'adaptive' and r.completed_at is null then (
      select coalesce(jsonb_object_agg(s.question_id, s.at), '{}'::jsonb)
      from (
        select a.question_id, max(a.answered_at) as at
        from public.quiz_run_responses a
        where a.student_id = p_student and a.question_id in (
          select coalesce(e.x ->> 'q', e.x -> 'student' ->> 'id')::uuid
          from jsonb_array_elements(r.snapshots) as e(x))
        group by a.question_id) s) end);
end;
$$;

-- A run's answered questions, short: a card as it is saved, and as much of an older set's full copy.
create or replace function public.answered_cards(r public.quiz_runs)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    case when e.x ? 'q' then e.x
    else jsonb_build_object(
      'q', e.x -> 'student' -> 'id', 'k', e.x -> 'binding' -> 'catalogSkillId',
      'd', e.x -> 'student' -> 'difficulty_level', 'whole', e.x ? 'answer')
    end order by e.o), '[]'::jsonb)
  from jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where coalesce(e.x ->> 'q', e.x -> 'student' ->> 'id') in (
    select a.question_id::text from public.quiz_run_responses a where a.run_id = r.id
  );
$$;

revoke all on function public.question_body(public.quiz_questions) from public, anon, authenticated;
revoke all on function public.keep_question_past() from public, anon, authenticated;
revoke all on function public.questions_as_asked(uuid[], timestamptz[])
  from public, anon, authenticated;
revoke all on function public.run_with_question(uuid, text, uuid)
  from public, anon, authenticated;
revoke all on function public.answered_cards(public.quiz_runs) from public, anon, authenticated;
grant execute on function public.question_body(public.quiz_questions) to service_role;
grant execute on function public.questions_as_asked(uuid[], timestamptz[]) to service_role;
grant execute on function public.run_with_question(uuid, text, uuid) to service_role;
grant execute on function public.answered_cards(public.quiz_runs) to service_role;

-- The older practice sessions are read by student in the order of their ids. With no such index the database walked
-- everyone's sessions to find one student's, at each opening of Today and each start.
create index if not exists catalog_practice_sessions_student_id_idx
  on public.catalog_practice_sessions (student_id, id);

notify pgrst, 'reload schema';
