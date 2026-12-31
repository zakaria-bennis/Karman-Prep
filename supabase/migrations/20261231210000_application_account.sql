-- When an accepted applicant opened their tutor account from the email's link: it works once. And which account it
-- opened, so the application goes when that tutor is deleted, even if their email changed since. Additive.
alter table public.tutor_applications add column if not exists account_opened_at timestamptz;
alter table public.tutor_applications
  add column if not exists account_user_id uuid references public.users (id) on delete set null;
