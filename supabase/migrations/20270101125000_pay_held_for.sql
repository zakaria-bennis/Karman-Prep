-- Why a session's pay is on hold, so that only the hold the site placed by itself is taken off by itself
-- (src/lib/tutor-pay/hold.ts). Null on a hold means the admin placed it by hand: only he releases it. A hold from
-- before this column reads the same way, so none is taken off by itself.
--   attendance  Zoom's record did not show the session as held
--   canceled    the session was canceled after its pay was made
--   moved       the session was moved to a later time after its pay was made
--
-- Safe beside the code that is live before the next deploy: it neither reads nor writes it.
-- Rollback: supabase/rollbacks/20270101125000_pay_held_for.down.sql

set lock_timeout = '5s';
alter table public.sessions
  add column if not exists pay_held_for text
  check (pay_held_for in ('attendance', 'canceled', 'moved'));
comment on column public.sessions.pay_held_for is
  'Why the site put this pay on hold by itself. Null: no hold, or one the admin placed by hand.';
reset lock_timeout;
