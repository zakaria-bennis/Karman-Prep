-- A stand-in for the production tables public.catalog_pool_rows reads (migration
-- 20261204010000_catalog_pool_rows.sql), with the columns it and the pool reader use, the types they
-- have in production, and the gate (public.servable) as 20261202030000_graded_release.sql defines it.
-- For catalog-pool-rows.pg.test.ts only, on a throwaway local database.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;

create type public.quiz_subject as enum ('math', 'reading');
create type public.answer_letter as enum ('A', 'B', 'C', 'D');

create table public.quiz_questions (
  id uuid primary key,
  node_id text,
  concept_slug text,
  domain text,
  subject public.quiz_subject not null,
  topic_cluster text not null,
  is_live boolean,
  publish_status text not null default 'draft',
  difficulty_level integer not null,
  answer_format text not null default 'multiple_choice',
  passage text,
  question_text text not null,
  correct_answer text not null,
  explanation_text text not null,
  explanation_per_choice jsonb,
  origin text not null default 'original',
  pool text not null default 'practice',
  practice_plan boolean not null default false,
  release_tier text,
  generator jsonb
);

create table public.answer_choices (
  id uuid primary key,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  letter public.answer_letter not null,
  choice_text text not null,
  choice_table_data jsonb
);

create table public.answer_key_entries (
  id uuid primary key,
  question_id uuid references public.quiz_questions (id) on delete cascade,
  raw_model_response jsonb
);
create index on public.answer_key_entries (question_id);
create index on public.answer_key_entries ((raw_model_response -> 'approved_tags' ->> 'catalog_skill_id'));
create index on public.answer_key_entries
  ((raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id'));

create table public.question_skills72 (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  skill_id text not null
);

create table public.quiz_runs (
  id uuid primary key,
  student_id text not null
);
create table public.quiz_run_responses (
  id uuid primary key,
  run_id uuid not null references public.quiz_runs (id) on delete cascade,
  question_id uuid not null
);

create table public.admin_switches (key text primary key, on_value boolean not null);
insert into public.admin_switches values ('show_graded_generated', false);

create or replace function public.graded_generated_shown() returns boolean
language sql stable security invoker as $$
  select coalesce(
    (select s.on_value from public.admin_switches s where s.key = 'show_graded_generated'), false);
$$;
create or replace function public.servable(q public.quiz_questions) returns boolean
language sql stable security invoker as $$
  select q.origin is distinct from 'generated'
    or (q.release_tier = 'graded' and public.graded_generated_shown());
$$;

-- as in production, the server's role reads every table (and bypasses row level security)
grant usage on schema public to service_role;
grant select on all tables in schema public to service_role;
