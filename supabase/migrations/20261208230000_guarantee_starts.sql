-- The guarantee's official starting score, saved once (founder, 2026-12-08: a number a parent has seen
-- never moves; a sent score report counts "right away"). src/lib/guarantee/official-start.ts reads it.
--
-- One student has at most one live start, whether it was saved under their account or under a seat
-- their parent reserved (a seat counts as the student's once it is linked to their account, whatever
-- its paid status). A start is saved at the first of these events, and later events never replace it:
--   1. a placement exam (form 99) finishing with a total: complete_exam_sitting
--   2. a "before" score report read with a total, from an SAT taken on or before the day it was sent
--      and within the written six months (GUARANTEE.baselineMonths): save_report_check
--   3. an admin marking a report real while no start is live: review_report
-- First saved wins, in the order the saves happen (a report counts when its check finishes).
--
-- The exam result and the report check never depend on the start: if saving the start fails, they
-- still save, and guarantee_sweep (every ten minutes, and once below) saves the start it missed. The
-- sweep is also how events that arrive between this migration and the deploy of the code that calls
-- these functions get their start.
--
-- The only ways to change a start are the admin's, logged in guarantee_start_events with a reason:
--   void_guarantee_start voids every live start of the student, optionally putting one of the
--   student's own finished placement exams or reports in its place; admin_set_guarantee_start saves
--   one when none is live. After a void with nothing in its place no event and no sweep saves a start
--   by itself: the family sees "In review" until an admin sets one (guarantee_needs_start lists them).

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

-- one live start per student account and per seat; across the two keys the functions below keep one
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

-- GUARANTEE.baselineMonths in offer.ts; a test keeps the two equal (guarantee-starts.pg.test.ts)
create or replace function public.guarantee_baseline_months() returns int
language sql immutable as $$ select 6 $$;

-- The student's account: the one given, or the account a seat is linked to (any status). Null for a
-- seat no account has claimed yet.
create or replace function public.guarantee_owner(p_clerk text, p_seat uuid) returns text
language sql stable set search_path = public as $$
  select coalesce(p_clerk, (select clerk_user_id from public.seat_reservations where id = p_seat))
$$;

-- Every start of a student, live or voided: under the account, under any seat linked to it, or under
-- the seat itself. Earliest first; at the same moment a placement exam first, then by id.
create or replace function public.guarantee_starts_of(p_clerk text, p_seat uuid)
returns setof public.guarantee_starts
language sql stable set search_path = public as $$
  select s.*
    from public.guarantee_starts s
   cross join (select public.guarantee_owner(p_clerk, p_seat) as clerk) o
   where (o.clerk is not null and s.student_clerk_id = o.clerk)
      or (o.clerk is not null and s.reservation_id in (
            select id from public.seat_reservations where clerk_user_id = o.clerk))
      or (p_seat is not null and s.reservation_id = p_seat)
   order by s.set_at, (s.source <> 'placement'), s.id
$$;

-- One student at a time: the seat first, then the account (read after the seat's lock, so a seat
-- linked at the same moment is seen). Every writer below takes the locks in this order.
create or replace function public.guarantee_lock(p_clerk text, p_seat uuid) returns text
language plpgsql set search_path = public as $$
declare
  owner text;
begin
  if p_seat is not null then
    perform pg_advisory_xact_lock(hashtext('guarantee_start:seat:' || p_seat::text));
  end if;
  owner := public.guarantee_owner(p_clerk, p_seat);
  if owner is not null then
    perform pg_advisory_xact_lock(hashtext('guarantee_start:clerk:' || owner));
  end if;
  return owner;
end;
$$;

-- Whether a "before" report starts the guarantee by itself the moment it is read: a readable total,
-- not ruled fake, from an SAT taken on or before the day it was sent (US Central) and no more than the
-- written months before it.
create or replace function public.report_starts_on_send(r public.score_reports) returns boolean
language sql stable set search_path = public as $$
  select r.kind = 'before'
     and r.review_verdict is distinct from 'fake'
     and r.read_total between 400 and 1600
     and r.read_test_date is not null
     and r.read_test_date <= (r.created_at at time zone 'America/Chicago')::date
     and r.read_test_date >= ((r.created_at at time zone 'America/Chicago')::date
                              - make_interval(months => public.guarantee_baseline_months()))::date
$$;

-- The score and moment a source would give a start, when it is this student's own finished placement
-- exam or "before" report (under the account or any of its seats) and not ruled fake. Null otherwise.
create or replace function public.guarantee_source(
  p_owner text, p_seat uuid, p_source text, p_source_id uuid, out score int, out at timestamptz
)
language sql stable set search_path = public as $$
  select x.score, x.at from (
    select (result ->> 'total')::int as score, completed_at as at
      from public.exam_sittings
     where p_source = 'placement' and id = p_source_id and form = 99 and completed_at is not null
       and jsonb_typeof(result -> 'total') = 'number' and student_id = p_owner
    union all
    select case when corrected_at is not null then student_total else read_total end, created_at
      from public.score_reports
     where p_source = 'report' and id = p_source_id and kind = 'before'
       and review_verdict is distinct from 'fake'
       and ((p_owner is not null and student_clerk_id = p_owner)
            or (p_seat is not null and reservation_id = p_seat)
            or (p_owner is not null and reservation_id in (
                  select id from public.seat_reservations where clerk_user_id = p_owner)))
  ) x
  where x.score between 400 and 1600
  limit 1
$$;

-- Saves a start unless the student has one live: the first wins. Returns the live start's id, or null
-- when nothing was saved. An automatic save (p_admin false) never follows a void: after an admin voids
-- a student's start, only an admin saves the next one.
create or replace function public.set_guarantee_start(
  p_clerk text, p_seat uuid, p_score int, p_source text, p_source_id uuid, p_at timestamptz,
  p_actor text, p_reason text default null, p_admin boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  owner text;
  live uuid;
begin
  if p_score is null or p_score not between 400 and 1600 then
    return null;
  end if;
  owner := public.guarantee_lock(p_clerk, p_seat);
  select id into live from public.guarantee_starts_of(owner, p_seat) where voided_at is null limit 1;
  if live is not null then
    return live;
  end if;
  if not p_admin and exists (select 1 from public.guarantee_starts_of(owner, p_seat)) then
    return null;
  end if;
  insert into public.guarantee_starts (student_clerk_id, reservation_id, score, source, source_id, set_at)
  values (owner, case when owner is null then p_seat end, p_score, p_source, p_source_id, p_at)
  returning id into live;
  insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
  values (live, 'set', p_score, p_source, p_source_id, p_actor, p_reason);
  return live;
end;
$$;

-- Event 2: a report's check is saved and, when it counts, the start with it. The check always saves:
-- a failure saving the start is a warning, and the sweep saves it later.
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
    begin
      perform public.set_guarantee_start(r.student_clerk_id, r.reservation_id, r.read_total, 'report',
                                         r.id, r.created_at, 'system');
    exception when others then
      raise warning 'guarantee start not saved for report %: %', r.id, sqlerrm;
    end;
  end if;
  return r;
end;
$$;

-- Event 1: a sitting is finished and, for a placement exam with a total, the start with it. False when
-- the sitting was already finished. The result always saves, as above.
create or replace function public.complete_exam_sitting(
  p_id uuid, p_result jsonb, p_coins int, p_completed_at timestamptz
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  s public.exam_sittings;
begin
  update public.exam_sittings
     set completed_at = p_completed_at, result = p_result, coins = p_coins
   where id = p_id and completed_at is null
  returning * into s;
  if not found then
    return false;
  end if;
  if s.form = 99 and jsonb_typeof(p_result -> 'total') = 'number' then
    begin
      perform public.set_guarantee_start(s.student_id, null, (p_result ->> 'total')::int, 'placement',
                                         s.id, s.completed_at, 'system');
    exception when others then
      raise warning 'guarantee start not saved for sitting %: %', s.id, sqlerrm;
    end;
  end if;
  return true;
end;
$$;

-- Event 3, and the admin's verdict on a report: the verdict and the start in one transaction, so the
-- admin is told the truth. Returns { ok, start: set | already | none, why, score, is_start }:
--   real: "set" with the score; "already" when a start is live (is_start: it is this report); "none"
--         with why = no_total (no readable or corrected total), voided (the student's start was voided:
--         an admin sets the next one on the person page) or after (an "after" report never starts it).
--   fake: is_start says whether this report is the student's live start (it stays until voided).
create or replace function public.review_report(p_id uuid, p_verdict text, p_admin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.score_reports;
  owner text;
  live public.guarantee_starts;
  score int;
begin
  if p_verdict not in ('real', 'fake') then
    raise exception 'verdict must be real or fake';
  end if;
  update public.score_reports
     set review_verdict = p_verdict, reviewed_by = p_admin, reviewed_at = now()
   where id = p_id
  returning * into r;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  if p_verdict = 'fake' then
    return jsonb_build_object('ok', true, 'is_start', exists (
      select 1 from public.guarantee_starts
       where source = 'report' and source_id = r.id and voided_at is null));
  end if;
  if r.kind <> 'before' then
    return jsonb_build_object('ok', true, 'start', 'none', 'why', 'after');
  end if;
  owner := public.guarantee_lock(r.student_clerk_id, r.reservation_id);
  select * into live from public.guarantee_starts_of(owner, r.reservation_id)
   where voided_at is null limit 1;
  if live.id is not null then
    return jsonb_build_object('ok', true, 'start', 'already', 'score', live.score,
                              'is_start', live.source = 'report' and live.source_id = r.id);
  end if;
  score := case when r.corrected_at is not null then r.student_total else r.read_total end;
  if score is null or score not between 400 and 1600 then
    return jsonb_build_object('ok', true, 'start', 'none', 'why', 'no_total');
  end if;
  if exists (select 1 from public.guarantee_starts_of(owner, r.reservation_id)) then
    return jsonb_build_object('ok', true, 'start', 'none', 'why', 'voided');
  end if;
  perform public.set_guarantee_start(owner, r.reservation_id, score, 'report', r.id, now(), p_admin,
                                     null, true);
  return jsonb_build_object('ok', true, 'start', 'set', 'score', score);
end;
$$;

-- The admin saves a start when the student has none live (after a void, or a report with no total):
-- one of the student's own finished placement exams or reports, with a reason. Admin only (checked by
-- the server action that calls it).
create or replace function public.admin_set_guarantee_start(
  p_clerk text, p_seat uuid, p_source text, p_source_id uuid, p_reason text, p_admin text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  owner text;
  src record;
begin
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'a reason is required';
  end if;
  owner := public.guarantee_lock(p_clerk, p_seat);
  if exists (select 1 from public.guarantee_starts_of(owner, p_seat) where voided_at is null) then
    raise exception 'a start is already live';
  end if;
  select * into src from public.guarantee_source(owner, p_seat, p_source, p_source_id);
  if src.score is null then
    raise exception 'the source is not this student''s finished placement exam or report';
  end if;
  return public.set_guarantee_start(owner, p_seat, src.score, p_source, p_source_id, now(), p_admin,
                                    p_reason, true);
end;
$$;

-- The admin's void: every live start of the student, with a reason, and optionally one of the student's
-- own finished placement exams or reports in its place. Admin only (checked by the server action).
create or replace function public.void_guarantee_start(
  p_start uuid, p_reason text, p_admin text, p_source text, p_source_id uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  old public.guarantee_starts;
  owner text;
  s public.guarantee_starts;
  src record;
  new_id uuid;
begin
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'a reason is required';
  end if;
  select * into old from public.guarantee_starts where id = p_start;
  if not found then
    raise exception 'no live start';
  end if;
  owner := public.guarantee_lock(old.student_clerk_id, old.reservation_id);
  if not exists (select 1 from public.guarantee_starts where id = p_start and voided_at is null) then
    raise exception 'no live start';
  end if;
  if p_source is not null then
    select * into src from public.guarantee_source(owner, old.reservation_id, p_source, p_source_id);
    if src.score is null then
      raise exception 'the replacement is not this student''s finished placement exam or report';
    end if;
  end if;
  for s in select * from public.guarantee_starts_of(owner, old.reservation_id) where voided_at is null
  loop
    update public.guarantee_starts set voided_at = now() where id = s.id;
    insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
    values (s.id, 'void', s.score, s.source, s.source_id, p_admin, p_reason);
  end loop;
  if p_source is null then
    return null;
  end if;
  insert into public.guarantee_starts (student_clerk_id, reservation_id, score, source, source_id, set_at)
  values (owner, case when owner is null then old.reservation_id end, src.score, p_source, p_source_id,
          src.at)
  returning id into new_id;
  insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
  values (new_id, 'replace', src.score, p_source, p_source_id, p_admin, p_reason);
  return new_id;
end;
$$;

-- When a seat is linked to an account, the student keeps one start: the earliest stays, any other is
-- voided with a logged reason.
create or replace function public.guarantee_on_seat_linked() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  s public.guarantee_starts;
  kept boolean := false;
begin
  perform public.guarantee_lock(new.clerk_user_id, new.id);
  for s in select * from public.guarantee_starts_of(new.clerk_user_id, new.id) where voided_at is null
  loop
    if not kept then
      kept := true;
      continue;
    end if;
    update public.guarantee_starts set voided_at = now() where id = s.id;
    insert into public.guarantee_start_events (start_id, action, score, source, source_id, actor, reason)
    values (s.id, 'void', s.score, s.source, s.source_id, 'system',
            'The seat was linked to the student''s account. The earlier start stays.');
  end loop;
  return new;
end;
$$;

drop trigger if exists guarantee_seat_linked on public.seat_reservations;
create trigger guarantee_seat_linked
  after update of clerk_user_id on public.seat_reservations
  for each row
  when (new.clerk_user_id is not null and new.clerk_user_id is distinct from old.clerk_user_id)
  execute function public.guarantee_on_seat_linked();

-- Saves every start the events above would have saved and did not: rows from before this migration,
-- events the code missed (the gap before its deploy, or a failed start save), in the order they
-- happened, a placement exam first at the same moment, then by id. Never saves one for a student whose
-- start an admin voided. Running it again saves nothing new. Returns how many it saved.
create or replace function public.guarantee_sweep() returns int
language plpgsql security definer set search_path = public as $$
declare
  e record;
  before int;
  saved int := 0;
begin
  for e in
    select * from (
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
    ) x
    order by x.at, (x.source <> 'placement'), x.source_id
  loop
    select count(*) into before from public.guarantee_starts;
    perform public.set_guarantee_start(e.clerk, e.seat, e.score, e.source, e.source_id, e.at, 'sweep');
    if (select count(*) from public.guarantee_starts) > before then
      saved := saved + 1;
    end if;
  end loop;
  return saved;
end;
$$;

-- Students whose start an admin voided with nothing in its place: the family sees "In review" until an
-- admin sets one. The admin's waiting count reads this, so nobody is left there.
create or replace function public.guarantee_needs_start()
returns table (student_clerk_id text, reservation_id uuid, voided_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (k.owner, k.seat) k.owner, k.seat, k.voided_at
    from (
      select public.guarantee_owner(s.student_clerk_id, s.reservation_id) as owner,
             case when public.guarantee_owner(s.student_clerk_id, s.reservation_id) is null
                  then s.reservation_id end as seat,
             s.voided_at, s.reservation_id as any_seat
        from public.guarantee_starts s
       where s.voided_at is not null
    ) k
   where not exists (
     select 1 from public.guarantee_starts_of(k.owner, k.any_seat) l where l.voided_at is null)
   order by k.owner, k.seat, k.voided_at desc
$$;

-- Only the server (service role) calls any of these; no signed-in client needs one.
revoke all on function public.guarantee_baseline_months() from public, anon, authenticated;
revoke all on function public.guarantee_owner(text, uuid) from public, anon, authenticated;
revoke all on function public.guarantee_starts_of(text, uuid) from public, anon, authenticated;
revoke all on function public.guarantee_lock(text, uuid) from public, anon, authenticated;
revoke all on function public.report_starts_on_send(public.score_reports) from public, anon, authenticated;
revoke all on function public.guarantee_source(text, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.set_guarantee_start(text, uuid, int, text, uuid, timestamptz, text, text, boolean) from public, anon, authenticated;
revoke all on function public.save_report_check(uuid, int, int, int, date, text, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.complete_exam_sitting(uuid, jsonb, int, timestamptz) from public, anon, authenticated;
revoke all on function public.review_report(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_set_guarantee_start(text, uuid, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.void_guarantee_start(uuid, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.guarantee_on_seat_linked() from public, anon, authenticated;
revoke all on function public.guarantee_sweep() from public, anon, authenticated;
revoke all on function public.guarantee_needs_start() from public, anon, authenticated;
grant execute on function public.guarantee_baseline_months() to service_role;
grant execute on function public.set_guarantee_start(text, uuid, int, text, uuid, timestamptz, text, text, boolean) to service_role;
grant execute on function public.save_report_check(uuid, int, int, int, date, text, text, jsonb, text, text) to service_role;
grant execute on function public.complete_exam_sitting(uuid, jsonb, int, timestamptz) to service_role;
grant execute on function public.review_report(uuid, text, text) to service_role;
grant execute on function public.admin_set_guarantee_start(text, uuid, text, uuid, text, text) to service_role;
grant execute on function public.void_guarantee_start(uuid, text, text, text, uuid) to service_role;
grant execute on function public.guarantee_sweep() to service_role;
grant execute on function public.guarantee_needs_start() to service_role;

-- The starts every existing row would have saved.
select public.guarantee_sweep();

-- The sweep every ten minutes, so an event the code missed gets its start without anyone touching the
-- database. Guarded as daily_candidates' job is: only where pg_cron is offered, and any error becomes a
-- notice so this migration always completes.
do $cron$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.unschedule(jobid) from cron.job where jobname = 'guarantee-sweep';
    perform cron.schedule('guarantee-sweep', '*/10 * * * *', $job$select public.guarantee_sweep()$job$);
  else
    raise notice 'pg_cron is not available: guarantee_sweep runs only when called';
  end if;
exception when others then
  raise notice 'pg_cron could not be set up (%): guarantee_sweep runs only when called', sqlerrm;
end;
$cron$;
