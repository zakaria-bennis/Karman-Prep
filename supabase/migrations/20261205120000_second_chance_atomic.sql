-- A Second chance is paid for and marked in one step (coin follow-ups 2, review, 2026-12-05).
--
-- The app used to spend the pass (portal_use_pass) and mark the run's form in separate writes, so two
-- requests at once (or one that died between them) could rescue without paying, or pay without
-- rescuing. portal_spend_second_chance locks the run's row, so calls on one run go one at a time, and
-- in one transaction spends one held "Second chance" pass through portal_use_pass and sets
-- form.play.rescued. From here on, a run's form.play.rescued means the Second chance is paid.
--
-- Returns:
--   'spent'   a pass was spent and the question is marked now
--   'already' this question was marked already (paid before): no pass spent
--   'other'   a different question was marked: one a set, no pass spent
--   'none'    no pass held: nothing changed
--   'missing' no such run for this student, or not a skill set: nothing changed
--
-- Additive: no table changes. Old app code never calls it, so rolling the app back is safe.

create or replace function public.portal_spend_second_chance(
  p_student text,
  p_run uuid,
  p_question text
) returns text
language plpgsql
set search_path = public
as $$
declare
  v_play jsonb;
  v_rescued text;
begin
  if p_student is null or p_run is null or p_question is null or p_question = '' then
    raise exception 'bad_input';
  end if;
  -- calls on the same run wait here for each other; a waiting call reads the row as last committed
  select form -> 'play' into v_play
    from public.quiz_runs
    where id = p_run and student_id = p_student
    for update;
  if not found or v_play ->> 'mode' is distinct from 'set' then
    return 'missing';
  end if;
  v_rescued := v_play ->> 'rescued';
  if v_rescued = p_question then
    return 'already';
  end if;
  if v_rescued is not null then
    return 'other';
  end if;
  -- the pass's name as Rewards sells it (src/lib/play/server/second-chance.ts)
  if not public.portal_use_pass(p_student, 'Second chance') then
    return 'none';
  end if;
  -- a patch of one key: nothing else on the form is written
  update public.quiz_runs
    set form = jsonb_set(form, '{play,rescued}', to_jsonb(p_question))
    where id = p_run;
  return 'spent';
end;
$$;

revoke all on function public.portal_spend_second_chance(text, uuid, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.portal_spend_second_chance(text, uuid, text) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.portal_spend_second_chance(text, uuid, text) from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.portal_spend_second_chance(text, uuid, text) to service_role';
  end if;
end $$;
