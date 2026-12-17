-- Replaces stored exams in one step (exam rebuild, 2026-12-06).
--
-- scripts/exams/build-forms.ts --write used to delete and insert exam rows and set question pools in
-- separate requests, so a failure halfway left exams half built, and nothing stopped it from changing an
-- exam a student was sitting. exam_forms_replace does it all in one transaction:
--
-- 1. Locks the named exams' rows (a sitting cannot start on them meanwhile: starting a sitting needs a
--    key-share lock on its exam row) and refuses if any named exam has a sitting in progress.
-- 2. Upserts each named exam (exam_forms rows are never deleted: finished sittings point at them) and
--    replaces its questions with p_items. built_at is now, or the given one (a restore puts it back).
-- 3. Holds every question the named exams now hold ('test' for scored, 'tryout' for trial), and sends
--    back to 'practice' only the questions this call took out of the named exams that no exam holds
--    any more. A question held for any other reason is never touched.
-- 4. With p_practice_plan (restore only), sets the Practice plan's fixed set to exactly those ids.
--
-- A question may sit in only one exam (exam_form_items.unique(question_id)), so a duplicate fails the
-- whole step and nothing changes.
--
-- Returns {"forms": n, "items": n, "held": n, "released": n}.
-- Additive: one new function, no table changes. Service role only.
-- Rollback: supabase/rollbacks/20261206090000_exam_forms_replace.down.sql

create or replace function public.exam_forms_replace(
  p_forms jsonb,
  p_items jsonb,
  p_practice_plan uuid[] default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_forms smallint[];
  v_busy smallint[];
  v_removed uuid[];
  v_items integer;
  v_held integer;
  v_released integer;
begin
  if jsonb_typeof(p_forms) is distinct from 'array' or jsonb_array_length(p_forms) = 0 then
    raise exception 'bad_input: p_forms must be a non-empty array';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'bad_input: p_items must be an array';
  end if;

  select array_agg(distinct (f ->> 'form')::smallint order by (f ->> 'form')::smallint)
    into v_forms
    from jsonb_array_elements(p_forms) f;

  if exists (
    select 1 from jsonb_array_elements(p_items) i
     where not ((i ->> 'form')::smallint = any (v_forms))
  ) then
    raise exception 'bad_input: an item names an exam not in p_forms';
  end if;

  -- Wait for, then block, sittings starting on these exams.
  perform 1 from public.exam_forms where form = any (v_forms) order by form for update;

  select array_agg(distinct form order by form) into v_busy
    from public.exam_sittings
   where form = any (v_forms) and completed_at is null;
  if v_busy is not null then
    raise exception 'in_use: exams % have a sitting in progress', v_busy;
  end if;

  -- The questions the named exams hold now; those no exam holds after the swap go back to practice.
  select coalesce(array_agg(question_id), '{}') into v_removed
    from public.exam_form_items where form = any (v_forms);

  delete from public.exam_form_items where form = any (v_forms);

  insert into public.exam_forms as e (form, level, seed, report, built_at)
  select (f ->> 'form')::smallint, f ->> 'level', f ->> 'seed',
         coalesce(f -> 'report', '{}'::jsonb), coalesce((f ->> 'built_at')::timestamptz, now())
    from jsonb_array_elements(p_forms) f
  on conflict (form) do update
     set level = excluded.level, seed = excluded.seed, report = excluded.report,
         built_at = excluded.built_at;

  insert into public.exam_form_items (form, section, module, position, question_id, trial)
  select (i ->> 'form')::smallint, i ->> 'section', i ->> 'module', (i ->> 'position')::smallint,
         (i ->> 'question_id')::uuid, coalesce((i ->> 'trial')::boolean, false)
    from jsonb_array_elements(p_items) i;
  get diagnostics v_items = row_count;

  update public.quiz_questions q
     set pool = case when x.trial then 'tryout' else 'test' end
    from public.exam_form_items x
   where x.question_id = q.id
     and x.form = any (v_forms)
     and q.pool is distinct from (case when x.trial then 'tryout' else 'test' end);

  update public.quiz_questions q
     set pool = 'practice'
   where q.id = any (v_removed)
     and q.pool in ('test', 'tryout')
     and not exists (select 1 from public.exam_form_items x where x.question_id = q.id);
  get diagnostics v_released = row_count;

  select count(*) into v_held from public.quiz_questions where pool in ('test', 'tryout');

  if p_practice_plan is not null then
    update public.quiz_questions set practice_plan = false
     where practice_plan and not (id = any (p_practice_plan));
    update public.quiz_questions set practice_plan = true
     where not practice_plan and id = any (p_practice_plan);
  end if;

  return jsonb_build_object(
    'forms', coalesce(array_length(v_forms, 1), 0),
    'items', v_items,
    'held', v_held,
    'released', v_released
  );
end;
$$;

revoke all on function public.exam_forms_replace(jsonb, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.exam_forms_replace(jsonb, jsonb, uuid[]) to service_role;

comment on function public.exam_forms_replace(jsonb, jsonb, uuid[]) is
  'Replaces the named exams and their questions in one step and holds exactly the questions exams hold; refuses an exam with a sitting in progress (scripts/exams/build-forms.ts, restore-forms.ts). Service role only.';

notify pgrst, 'reload schema';
