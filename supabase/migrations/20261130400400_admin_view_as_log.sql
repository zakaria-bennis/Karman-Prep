-- Who viewed the site as whom, and when (review finding P7, 2026-11-30). One row each time an admin
-- starts "See the app as them" (a real person) or "View as" (a made-up person of a role), and each
-- time they stop. Only the server writes or reads it.
create table if not exists public.admin_view_as_log (
  id              bigint generated always as identity primary key,
  admin_user_id   uuid        references public.users(id) on delete set null,
  target_user_id  uuid        references public.users(id) on delete set null,
  target_role     text,
  event           text        not null check (event in ('start', 'stop')),
  at              timestamptz not null default now()
);

create index if not exists admin_view_as_log_admin_idx on public.admin_view_as_log (admin_user_id, at desc);
create index if not exists admin_view_as_log_target_idx on public.admin_view_as_log (target_user_id, at desc);

alter table public.admin_view_as_log enable row level security;
revoke all on public.admin_view_as_log from anon, authenticated;
