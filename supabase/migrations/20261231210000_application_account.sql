-- When an accepted applicant opened their tutor account from the email's link: it works once. Additive.
alter table public.tutor_applications add column if not exists account_opened_at timestamptz;
