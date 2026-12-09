-- The guarantee's official starting score, saved once (founder, 2026-12-08: a number a parent has seen
-- never moves; a sent score report counts "right away"). src/lib/guarantee/official-start.ts reads it.
--
-- A start is saved at the first of these events, and later events never replace it:
--   1. a placement exam (form 99) finishing with a total: complete_exam_sitting
--   2. a "before" score report read with a total, from an SAT taken within the written six months
--      (GUARANTEE.baselineMonths) of when it was sent: save_report_check
--   3. an admin marking a report real while no start is saved: clear_report_start
-- The backfill at the end saves, for every student, the start these events would have saved.
-- Each event saves its own record and the start in one transaction, so a crash cannot leave one
-- without the other. A student's correction, a second report and routine admin clicks never change a
-- saved start. The one way to change it is void_guarantee_start: admin only, with a reason, logged.

create table if not exists public.guarantee_starts (
  id               uuid        primary key default gen_random_uuid(),
  student_clerk_id text,
  reservation_id   uuid,
  score            int         not null check (score between 400 and 1600),
  source           text        not null check (source in ('placement', 'report')),
  source_id        uuid        not null,
  set_at           timestamptz not null,
  voided_at        timestamptz,
  created_at       timestamptz not null default now(),
  check (student_clerk_id is not null or reservation_id is not null)
);

-- one live start per student account and per seat
create unique index if not exists guarantee_starts_live_student
  on public.guarantee_starts (student_clerk_id) where voided_at is null and student_clerk_id is not null;
create unique index if not exists guarantee_starts_live_seat
  on public.guarantee_starts (reservation_id) where voided_at is null and reservation_id is not null;

-- append-only: what set, voided or replaced each start, by whom and why
create table if not exists public.guarantee_start_events (
  id        uuid        primary key default gen_random_uuid(),
  start_id  uuid        not null references public.guarantee_starts (id),
  action    text        not null check (action in ('set', 'void', 'replace')),
  score     int,
  source    text,
  source_id uuid,
  actor     text        not null,
  reason    text,
  at        timestamptz not null default now()
);

alter table public.guarantee_starts enable row level security;
alter table public.guarantee_start_events enable row level security;
-- the server reads and writes with the service role; nobody else touches either table
drop policy if exists "guarantee_starts_service" on public.guarantee_starts;
create policy "guarantee_starts_service" on public.guarantee_starts for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
drop policy if exists "guarantee_start_events_service_read" on public.guarantee_start_events;
create policy "guarantee_start_events_service_read" on public.guarantee_start_events for select
  using (auth.role() = 'service_role');
drop policy if exists "guarantee_start_events_service_insert" on public.guarantee_start_events;
create policy "guarantee_start_events_service_insert" on public.guarantee_start_events for insert
  with check (auth.role() = 'service_role');

-- GUARANTEE.baselineMonths in offer.ts; a test keeps the two equal (official-start-sql.test.ts)
create or replace function public.guarantee_baseline_months() returns int
language sql immutable as $$ select 6 $$;

-- The account a seat belongs to, when it has one and was paid for.
create or replace function public.guarantee_seat_owner(p_seat uuid) returns text
language sql stable set search_path = public as $$
  select clerk_user_id from public.seat_reservations
   where id = p_seat and status in ('paid', 'placed') and clerk_user_id is not null
$$;

-- The live start for a student account or a seat, counting the account's paid seats and the seat's
-- account, so a student never gets a second one through the other key.
create or replace function public.guarantee_live_start(p_clerk text, p_seat uuid) returns uuid
language sql stable set search_path = public as $$
  select s.id from public.guarantee_starts s
   where s.voided_at is null
     and (
       (p_clerk is not null and s.student_clerk_id = p_clerk)
       or (p_clerk is not null and s.reservation_id in (
             select id from public.seat_reservations
              where clerk_user_id = p_clerk and status in ('paid', 'placed')))
       or (p_seat is not null and s.reservation_id = p_seat)
       or (p_seat is not null and s.student_clerk_id = public.guarantee_seat_owner(p_seat))
     )
   order by s.set_at
   limit 1
$$;

-- Saves a start unless one is live: the first wins. Returns the live start's id either way.
create or replace function public.set_guarantee_start(
  p_clerk text, p_seat uuid, p_score int, p_source text, p_source_id uuid, p_at timestamptz,
  p_actor text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  live uuid;
  key_clerk text := coalesce(p_clerk, public.guarantee_seat_owner(p_seat));
  key_seat uuid := case when coalesce(p_clerk, public.guarantee_seat_owner(p_seat)) is null then p_seat end;
begin
  if p_score is null or p_score not between 400 and 1600 then
    return public.guarantee_live_start(p_clerk, p_seat);
  end if;
  -- one student at a time, so two events at the same moment cannot both save
  perform pg_advisory_xact_lock(hashtext('guarantee_start:' || coalesce(key_clerk, key_seat::text)));
  live := public.guarantee_live_start(p_clerk, p_seat);
  if live is not null then
    return live;
  end if;
  insert into public.guarantee_starts (student_clerk_id, reservation_id, score, source, source_id, set_at)
  values (key_clerk, key_seat, p_score, p_source, p_source_id, p_at)
  returning id into live;
  insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor)
  values (live, 'set', p_score, p_source, p_source_id, p_actor);
  return live;
end;
$$;

-- Whether a "before" report starts the guarantee by itself the moment it is read: a readable total
-- from an SAT taken within the written months before it was sent, and not ruled fake.
create or replace function public.report_starts_on_send(r public.score_reports) returns boolean
language sql stable set search_path = public as $$
  select r.kind = 'before'
     and r.review_verdict is distinct from 'fake'
     and r.read_total between 400 and 1600
     and r.read_test_date is not null
     and r.read_test_date >= ((r.created_at at time zone 'America/Chicago')::date
                              - make_interval(months => public.guarantee_baseline_months()))::date
$$;

-- Event 2: a report's check is saved and, when it counts, the start with it, in one transaction.
create or replace function public.save_report_check(
  p_id uuid, p_read_total int, p_read_reading_writing int, p_read_math int, p_read_test_date date,
  p_read_name text, p_verdict text, p_flags jsonb, p_model_note text, p_model text
) returns public.score_reports
language plpgsql security definer set search_path = public as $$
declare
  r public.score_reports;
begin
  update public.score_reports
     set read_total = p_read_total, read_reading_writing = p_read_reading_writing,
         read_math = p_read_math, read_test_date = p_read_test_date, read_name = p_read_name,
         verdict = p_verdict, flags = p_flags, model_note = p_model_note, model = p_model,
         checked_at = now()
   where id = p_id
  returning * into r;
  if found and public.report_starts_on_send(r) then
    perform public.set_guarantee_start(r.student_clerk_id, r.reservation_id, r.read_total, 'report',
                                       r.id, r.created_at, 'system');
  end if;
  return r;
end;
$$;

-- Event 1: a sitting is finished and, for a placement exam with a total, the start with it.
-- False when the sitting was already finished.
create or replace function public.complete_exam_sitting(
  p_id uuid, p_result jsonb, p_coins int, p_completed_at timestamptz
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  s public.exam_sittings;
  total int;
begin
  update public.exam_sittings
     set completed_at = p_completed_at, result = p_result, coins = p_coins
   where id = p_id and completed_at is null
  returning * into s;
  if not found then
    return false;
  end if;
  if s.form = 99 and jsonb_typeof(p_result -> 'total') = 'number' then
    total := (p_result ->> 'total')::int;
    perform public.set_guarantee_start(s.student_id, null, total, 'placement', s.id, s.completed_at,
                                       'system');
  end if;
  return true;
end;
$$;

-- Event 3: an admin marks a report real. It saves the start only when none is live; the report's
-- own numbers (the student's, once corrected) and the moment of the admin's look.
create or replace function public.clear_report_start(p_report uuid, p_admin text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  r public.score_reports;
  score int;
begin
  select * into r from public.score_reports where id = p_report;
  if not found or r.kind <> 'before' then
    return null;
  end if;
  score := case when r.corrected_at is not null then r.student_total else r.read_total end;
  return public.set_guarantee_start(r.student_clerk_id, r.reservation_id, score, 'report', r.id,
                                    now(), p_admin);
end;
$$;

-- The one way to change a saved start: void it, with a reason, and optionally save another in its
-- place from the same student's finished placement exam or "before" report. Admin only (checked by
-- the server action that calls it).
create or replace function public.void_guarantee_start(
  p_start uuid, p_reason text, p_admin text, p_source text, p_source_id uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  old public.guarantee_starts;
  new_id uuid;
  score int;
  v_at timestamptz;
  owner_clerk text;
begin
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'a reason is required';
  end if;
  update public.guarantee_starts set voided_at = now()
   where id = p_start and voided_at is null
  returning * into old;
  if not found then
    raise exception 'no live start';
  end if;
  insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
  values (old.id, 'void', old.score, old.source, old.source_id, p_admin, p_reason);
  if p_source is null then
    return null;
  end if;
  owner_clerk := coalesce(old.student_clerk_id, public.guarantee_seat_owner(old.reservation_id));
  if p_source = 'placement' then
    select (result ->> 'total')::int, completed_at into score, v_at from public.exam_sittings
     where id = p_source_id and form = 99 and completed_at is not null
       and jsonb_typeof(result -> 'total') = 'number' and student_id = owner_clerk;
  elsif p_source = 'report' then
    select case when corrected_at is not null then student_total else read_total end, created_at
      into score, v_at from public.score_reports
     where id = p_source_id and kind = 'before' and review_verdict is distinct from 'fake'
       and (student_clerk_id = owner_clerk or reservation_id = old.reservation_id
            or public.guarantee_seat_owner(reservation_id) = owner_clerk);
  end if;
  if score is null then
    raise exception 'the replacement is not this student''s finished placement exam or report';
  end if;
  insert into public.guarantee_starts (student_clerk_id, reservation_id, score, source, source_id, set_at)
  values (old.student_clerk_id, old.reservation_id, score, p_source, p_source_id, v_at)
  returning id into new_id;
  insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
  values (new_id, 'replace', score, p_source, p_source_id, p_admin, p_reason);
  return new_id;
end;
$$;

revoke all on function public.set_guarantee_start(text, uuid, int, text, uuid, timestamptz, text) from public, anon, authenticated;
revoke all on function public.save_report_check(uuid, int, int, int, date, text, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.complete_exam_sitting(uuid, jsonb, int, timestamptz) from public, anon, authenticated;
revoke all on function public.clear_report_start(uuid, text) from public, anon, authenticated;
revoke all on function public.void_guarantee_start(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.set_guarantee_start(text, uuid, int, text, uuid, timestamptz, text) to service_role;
grant execute on function public.save_report_check(uuid, int, int, int, date, text, text, jsonb, text, text) to service_role;
grant execute on function public.complete_exam_sitting(uuid, jsonb, int, timestamptz) to service_role;
grant execute on function public.clear_report_start(uuid, text) to service_role;
grant execute on function public.void_guarantee_start(uuid, text, text, text, uuid) to service_role;

-- Backfill: every start the events above would have saved, in the order they happened. Running it
-- again saves nothing new (the first start stays).
do $$
declare
  e record;
begin
  for e in
    select student_id as clerk, null::uuid as seat, (result ->> 'total')::int as score,
           'placement' as source, id as source_id, completed_at as at
      from public.exam_sittings
     where form = 99 and completed_at is not null and jsonb_typeof(result -> 'total') = 'number'
    union all
    select r.student_clerk_id, r.reservation_id, r.read_total, 'report', r.id, r.created_at
      from public.score_reports r
     where public.report_starts_on_send(r)
    union all
    -- a report an admin marked real that did not start the guarantee by itself
    select r.student_clerk_id, r.reservation_id,
           case when r.corrected_at is not null then r.student_total else r.read_total end,
           'report', r.id, r.reviewed_at
      from public.score_reports r
     where r.kind = 'before' and r.review_verdict = 'real' and r.reviewed_at is not null
       and not public.report_starts_on_send(r)
    order by at
  loop
    perform public.set_guarantee_start(e.clerk, e.seat, e.score, e.source, e.source_id, e.at, 'backfill');
  end loop;
end;
$$;
