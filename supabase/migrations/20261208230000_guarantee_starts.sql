-- The guarantee's official starting score, saved once (founder, 2026-12-08: a number a parent has seen
-- never moves; a sent score report counts "right away"). src/lib/guarantee/official-start.ts reads it.
--
-- One student has at most one live start, whether it was saved under their account or under a seat
-- their parent reserved (a seat counts as the student's once it is linked to their account, whatever
-- its paid status). A start is saved at the first of these events, and later events never replace it:
--   1. a placement exam (form 99) finishing with a total: complete_exam_sitting
--   2. a "before" score report read with a total, from an SAT taken on or before the day it was sent
--      and within the written six months (GUARANTEE.baselineMonths): save_report_check
--   3. an admin marking a report real while no start is live, on the exact total the admin was shown:
--      review_report (a student's typed number becomes a start only by an admin's act on it)
-- First saved wins, in the order the saves happen (a report counts when its check finishes).
--
-- The exam result and the report check never depend on the start: if saving the start fails, they
-- still save, and guarantee_sweep (every ten minutes, and once below) saves the start it missed. The
-- sweep recovers only events 1 and 2, never an admin's verdict (review_report saves its own start in
-- one transaction). It is also how events that arrive between this migration and the deploy of the
-- code that calls these functions get their start. A start still missing after 15 minutes is listed
-- for the admin (guarantee_needs_start).
--
-- The only ways to change a start are the admin's, logged in guarantee_start_events with a reason:
--   void_guarantee_start voids every live start of the student, optionally putting one of the
--   student's own finished placement exams or reports in its place; admin_set_guarantee_start saves
--   one when none is live, from such an exam or report or from a score the admin typed after reading
--   the report by eye. Every admin act names the exact score the admin was shown. After a void with nothing in its place no event and no sweep saves a start
--   by itself: the family sees "In review" until an admin sets one (guarantee_needs_start lists them).

create table if not exists public.guarantee_starts (
  id               uuid        primary key default gen_random_uuid(),
  student_clerk_id text,
  reservation_id   uuid,
  score            int         not null check (score between 400 and 1600),
  -- admin: a score the admin typed (no exam or report holds it), logged with the admin's id
  source           text        not null check (source in ('placement', 'report', 'admin')),
  source_id        uuid,
  set_at           timestamptz not null,
  voided_at        timestamptz,
  created_at       timestamptz not null default now(),
  check (student_clerk_id is not null or reservation_id is not null),
  check ((source = 'admin') = (source_id is null))
);

-- one live start per student account and per seat; across the two keys the functions below keep one
create unique index if not exists guarantee_starts_live_student
  on public.guarantee_starts (student_clerk_id) where voided_at is null and student_clerk_id is not null;
create unique index if not exists guarantee_starts_live_seat
  on public.guarantee_starts (reservation_id) where voided_at is null and reservation_id is not null;

-- every start of an account or a seat, voided ones included (the sweep's anti-join, the readers),
-- and the start a report or exam is
create index if not exists guarantee_starts_student on public.guarantee_starts (student_clerk_id);
create index if not exists guarantee_starts_seat on public.guarantee_starts (reservation_id);
create index if not exists guarantee_starts_source on public.guarantee_starts (source_id);
-- the seats of an account, and the finished placement exams and "before" reports the sweep reads
create index if not exists seat_reservations_clerk_user_idx
  on public.seat_reservations (clerk_user_id) where clerk_user_id is not null;
create index if not exists exam_sittings_placement_done_idx
  on public.exam_sittings (completed_at) where form = 99 and completed_at is not null;
create index if not exists score_reports_before_idx
  on public.score_reports (created_at) where kind = 'before';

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

-- the sweep's failed saves: a row whose save failed waits 24 hours before the sweep tries it again, so
-- it never holds a place in the sweep's window run after run; the admin sees it under "Starts to set"
create table if not exists public.guarantee_sweep_failures (
  source    text        not null,
  source_id uuid        not null,
  at        timestamptz not null default now(),
  error     text,
  primary key (source, source_id)
);
alter table public.guarantee_sweep_failures enable row level security;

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
  -- three indexed lookups, never a scan of every start
  with o as (select public.guarantee_owner(p_clerk, p_seat) as clerk)
  select x.* from (
    select s.* from public.guarantee_starts s, o where s.student_clerk_id = o.clerk
    union
    select s.* from public.guarantee_starts s
      join public.seat_reservations r on r.id = s.reservation_id, o
     where r.clerk_user_id = o.clerk
    union
    select s.* from public.guarantee_starts s where s.reservation_id = p_seat
  ) x
  order by x.set_at, (x.source <> 'placement'), x.id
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

-- A placement exam's total as a whole score from 400 to 1600, or null: never a cast that can throw on a
-- fraction, a word or a huge number.
create or replace function public.placement_total(p_result jsonb) returns int
language sql immutable as $$
  select case
    when jsonb_typeof(p_result -> 'total') = 'number' and (p_result ->> 'total') ~ '^[0-9]{3,4}$'
         and (p_result ->> 'total')::int between 400 and 1600
    then (p_result ->> 'total')::int
  end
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
    select public.placement_total(result) as score, completed_at as at
      from public.exam_sittings
     where p_source = 'placement' and id = p_source_id and form = 99 and completed_at is not null
       and student_id = p_owner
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
-- a student's start, only an admin saves the next one. A typed score (source admin) comes only through
-- admin_set_guarantee_start: it is refused here unless it is an admin's save of a whole score in steps
-- of 10 with no source row.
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
  if p_source = 'admin' and (not p_admin or p_source_id is not null or p_score % 10 <> 0) then
    raise exception 'a typed score is a whole score from 400 to 1600 in steps of 10, set by an admin';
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
  if s.form = 99 and public.placement_total(p_result) is not null then
    begin
      perform public.set_guarantee_start(s.student_id, null, public.placement_total(p_result), 'placement',
                                         s.id, s.completed_at, 'system');
    exception when others then
      raise warning 'guarantee start not saved for sitting %: %', s.id, sqlerrm;
    end;
  end if;
  return true;
end;
$$;

-- Event 3, and the admin's verdict on a report: the verdict and the start in one transaction, so the
-- admin is told the truth. p_shown_total is the total the admin's screen showed (the student's, once
-- corrected, else the one read). If the report's numbers changed since, nothing is saved and the
-- answer is { ok: false, why: changed }: the admin looks again. Otherwise { ok, start, why, score,
-- is_start }:
--   real: "set" with the score; "already" when a start is live (is_start: it is this report); "none"
--         with why = no_total (no readable or corrected total), voided (the student's start was voided:
--         an admin sets the next one on the person page) or after (an "after" report never starts it).
--   fake: is_start says whether this report is the student's live start (it stays until voided).
create or replace function public.review_report(
  p_id uuid, p_verdict text, p_admin text, p_shown_total int
) returns jsonb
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
  select * into r from public.score_reports where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  if p_verdict = 'real'
     and (case when r.corrected_at is not null then r.student_total else r.read_total end)
         is distinct from p_shown_total then
    return jsonb_build_object('ok', false, 'why', 'changed');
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
-- one of the student's own finished placement exams or reports, on the exact score the admin was
-- shown (a report's numbers can change under the admin), or (p_source 'admin', no source id) the score
-- the admin typed after reading the report by eye, a whole score from 400 to 1600 in steps of 10. With
-- a reason, logged with the admin's id. Works for a student who exists only as a seat. Admin only
-- (checked by the server action that calls it).
create or replace function public.admin_set_guarantee_start(
  p_clerk text, p_seat uuid, p_source text, p_source_id uuid, p_shown_score int, p_reason text,
  p_admin text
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
  if p_source = 'admin' then
    if p_source_id is not null or p_shown_score is null or p_shown_score not between 400 and 1600
       or p_shown_score % 10 <> 0 then
      raise exception 'a typed score is a whole score from 400 to 1600 in steps of 10';
    end if;
    return public.set_guarantee_start(owner, p_seat, p_shown_score, 'admin', null, now(), p_admin,
                                      p_reason, true);
  end if;
  select * into src from public.guarantee_source(owner, p_seat, p_source, p_source_id);
  if src.score is null then
    raise exception 'the source is not this student''s finished placement exam or report';
  end if;
  if src.score is distinct from p_shown_score then
    raise exception 'the numbers changed: look again';
  end if;
  return public.set_guarantee_start(owner, p_seat, src.score, p_source, p_source_id, now(), p_admin,
                                    p_reason, true);
end;
$$;

-- The admin's void: every live start of the student, with a reason, and optionally one of the student's
-- own finished placement exams or reports in its place, on the exact score the admin was shown (if the
-- report's numbers changed since, nothing is saved, the void included). Admin only (checked by the
-- server action).
create or replace function public.void_guarantee_start(
  p_start uuid, p_reason text, p_admin text, p_source text, p_source_id uuid, p_shown_score int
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
    if src.score is distinct from p_shown_score then
      raise exception 'the numbers changed: look again';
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

-- Events 1 and 2 that have no start behind them: a finished placement exam with a total, or a "before"
-- report read with a total that counts by itself, whose student (account, any linked seat, or the seat
-- alone) has no start row at all, voided ones included. Older than p_older_than.
create or replace function public.guarantee_missing(p_older_than interval default interval '0')
returns table (clerk text, seat uuid, owner text, score int, source text, source_id uuid, at timestamptz)
language sql stable set search_path = public as $$
  with ev as (
    select s.student_id as clerk, null::uuid as seat, public.placement_total(s.result) as score,
           'placement'::text as source, s.id as source_id, s.completed_at as at
      from public.exam_sittings s
     where s.form = 99 and s.completed_at is not null and public.placement_total(s.result) is not null
    union all
    select r.student_clerk_id, r.reservation_id, r.read_total, 'report', r.id, r.created_at
      from public.score_reports r
     where r.kind = 'before' and public.report_starts_on_send(r)
  ), keyed as (
    select ev.*, coalesce(ev.clerk, sr.clerk_user_id) as owner
      from ev left join public.seat_reservations sr on sr.id = ev.seat
     where ev.at <= now() - p_older_than
  )
  select k.clerk, k.seat, k.owner, k.score, k.source, k.source_id, k.at
    from keyed k
   where not exists (select 1 from public.guarantee_starts g where g.student_clerk_id = k.owner)
     and not exists (select 1 from public.guarantee_starts g where g.reservation_id = k.seat)
     and not exists (
       select 1 from public.guarantee_starts g
         join public.seat_reservations s2 on s2.id = g.reservation_id
        where k.owner is not null and s2.clerk_user_id = k.owner)
$$;

-- Saves the starts events 1 and 2 should have saved and did not: rows from before this migration, the
-- gap before the code's deploy, a failed start save. At most p_limit at a time, oldest first, a
-- placement exam first at the same moment, then by id, so the locks one run holds stay bounded. One
-- bad row is skipped (a warning) and the rest go on. Never touches a student who has any start row,
-- so never one whose start an admin voided. Running it again saves nothing new. Returns how many it
-- saved.
create or replace function public.guarantee_sweep(p_limit int default 200) returns int
language plpgsql security definer set search_path = public as $$
declare
  e record;
  got uuid;
  saved int := 0;
begin
  for e in
    select m.* from public.guarantee_missing() m
     where not exists (
       select 1 from public.guarantee_sweep_failures f
        where f.source = m.source and f.source_id = m.source_id and f.at > now() - interval '24 hours')
     order by m.at, (m.source <> 'placement'), m.source_id
     limit p_limit
  loop
    begin
      got := public.set_guarantee_start(e.clerk, e.seat, e.score, e.source, e.source_id, e.at, 'sweep');
      if got is not null and exists (
        select 1 from public.guarantee_starts where id = got and source_id = e.source_id) then
        saved := saved + 1;
      end if;
    exception when others then
      raise warning 'guarantee sweep skipped % %: %', e.source, e.source_id, sqlerrm;
      -- recording the failure must never stop the run either
      begin
        insert into public.guarantee_sweep_failures (source, source_id, at, error)
        values (e.source, e.source_id, now(), sqlerrm)
        on conflict (source, source_id) do update set at = excluded.at, error = excluded.error;
      exception when others then
        raise warning 'guarantee sweep could not record % %: %', e.source, e.source_id, sqlerrm;
      end;
    end;
  end loop;
  return saved;
end;
$$;

-- Students on a guarantee who need an admin to set their start, and why:
--   voided   an admin voided the start with nothing in its place (the family sees "In review")
--   real     an admin marked a "before" report real and no start could be saved (no total)
--   missing  a finished placement exam or counted report has had no start for 15 minutes (a failed
--            save the sweep could not recover)
--   bad_total a finished placement exam whose total is not a whole score from 400 to 1600: never
--            retried, an admin looks
-- A student counts when they hold a Cohort or Private plan, or a paid or placed seat. The admin's
-- waiting count reads this, so nobody is left waiting.
create or replace function public.guarantee_needs_start()
returns table (student_clerk_id text, reservation_id uuid, why text, since timestamptz)
language sql stable security definer set search_path = public as $$
  with voided as (
    select public.guarantee_owner(s.student_clerk_id, s.reservation_id) as owner,
           s.reservation_id as seat, 'voided'::text as why, s.voided_at as since
      from public.guarantee_starts s
     where s.voided_at is not null
       and not exists (
         select 1 from public.guarantee_starts_of(s.student_clerk_id, s.reservation_id) l
          where l.voided_at is null)
  ), real_none as (
    select coalesce(r.student_clerk_id, sr.clerk_user_id) as owner, r.reservation_id as seat,
           'real'::text as why, r.reviewed_at as since
      from public.score_reports r
      left join public.seat_reservations sr on sr.id = r.reservation_id
     where r.kind = 'before' and r.review_verdict = 'real'
       and not exists (
         select 1 from public.guarantee_starts_of(r.student_clerk_id, r.reservation_id))
  ), missing as (
    select m.owner, m.seat, 'missing'::text as why, m.at as since
      from public.guarantee_missing(interval '15 minutes') m
  ), bad as (
    select s.student_id as owner, null::uuid as seat, 'bad_total'::text as why, s.completed_at as since
      from public.exam_sittings s
     where s.form = 99 and s.completed_at is not null and public.placement_total(s.result) is null
       and not exists (select 1 from public.guarantee_starts_of(s.student_id, null))
  ), all_rows as (
    select * from voided union all select * from real_none union all select * from missing
    union all select * from bad
  )
  select distinct on (a.owner, case when a.owner is null then a.seat end)
         a.owner, case when a.owner is null then a.seat end, a.why, a.since
    from all_rows a
   where (a.owner is not null and exists (
            select 1 from public.plan_grants g
             where g.plan_id in ('cohort', 'private-10', 'private-20') and g.revoked_at is null
               -- a grant that has ended no longer counts (review of PR 472, 2026-12-09)
               and (g.expires_at is null or g.expires_at > now())
               and (g.user_id = a.owner
                    or g.user_id in (select u.id::text from public.users u where u.clerk_id = a.owner))))
      or exists (
            select 1 from public.seat_reservations sr
             where sr.status in ('paid', 'placed')
               and (sr.id = a.seat or (a.owner is not null and sr.clerk_user_id = a.owner)))
   order by a.owner, case when a.owner is null then a.seat end, a.since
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
revoke all on function public.review_report(uuid, text, text, int) from public, anon, authenticated;
revoke all on function public.admin_set_guarantee_start(text, uuid, text, uuid, int, text, text) from public, anon, authenticated;
revoke all on function public.void_guarantee_start(uuid, text, text, text, uuid, int) from public, anon, authenticated;
revoke all on function public.guarantee_on_seat_linked() from public, anon, authenticated;
revoke all on function public.guarantee_missing(interval) from public, anon, authenticated;
revoke all on table public.guarantee_sweep_failures from public, anon, authenticated;
revoke all on function public.placement_total(jsonb) from public, anon, authenticated;
revoke all on function public.guarantee_sweep(int) from public, anon, authenticated;
revoke all on function public.guarantee_needs_start() from public, anon, authenticated;
grant execute on function public.guarantee_baseline_months() to service_role;
grant execute on function public.set_guarantee_start(text, uuid, int, text, uuid, timestamptz, text, text, boolean) to service_role;
grant execute on function public.save_report_check(uuid, int, int, int, date, text, text, jsonb, text, text) to service_role;
grant execute on function public.complete_exam_sitting(uuid, jsonb, int, timestamptz) to service_role;
grant execute on function public.review_report(uuid, text, text, int) to service_role;
grant execute on function public.admin_set_guarantee_start(text, uuid, text, uuid, int, text, text) to service_role;
grant execute on function public.void_guarantee_start(uuid, text, text, text, uuid, int) to service_role;
grant execute on function public.guarantee_sweep(int) to service_role;
grant execute on function public.guarantee_needs_start() to service_role;

-- The starts existing rows would have saved. It must never stop this migration: on any failure it is
-- a notice, and the job below and the admin's list cover it afterwards.
do $sweep$
begin
  perform public.guarantee_sweep();
exception when others then
  raise notice 'guarantee_sweep did not run now (%): the job and the admin list cover it', sqlerrm;
end;
$sweep$;

-- The sweep every ten minutes, so an event the code missed gets its start without anyone touching the
-- database. Guarded as daily_candidates' job is: only where pg_cron is offered, and any error becomes a
-- notice so this migration always completes.
do $cron$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.unschedule(jobid) from cron.job where jobname = 'guarantee-sweep';
    perform cron.schedule(
      'guarantee-sweep',
      '*/10 * * * *',
      $job$set statement_timeout = '60s'; select public.guarantee_sweep()$job$
    );
  else
    raise notice 'pg_cron is not available: guarantee_sweep runs only when called';
  end if;
exception when others then
  raise notice 'pg_cron could not be set up (%): guarantee_sweep runs only when called', sqlerrm;
end;
$cron$;
