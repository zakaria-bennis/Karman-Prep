-- The new application to teach (founder, 2027-01-01): what it asks now, the private link to a laptop, and the three
-- rounds (the application, a teaching call, an exam). Additive: the page that is live goes on working on this table.
alter table public.tutor_applications
  add column if not exists first_name text check (length(first_name) <= 60),
  add column if not exists last_name text check (length(last_name) <= 60),
  add column if not exists adult boolean not null default false,
  add column if not exists country text check (length(country) <= 60),
  add column if not exists state text check (length(state) <= 40),
  -- found from the device's clock and kept only when the country has it; never asked
  add column if not exists zone text check (length(zone) <= 60),
  add column if not exists allowed text check (allowed in ('Yes', 'No')),
  add column if not exists visa text check (visa in ('Yes', 'No')),
  add column if not exists hours text check (length(hours) <= 20),
  add column if not exists times text[] not null default '{}' check (cardinality(times) <= 21),
  add column if not exists starts date,
  -- {"computer": "Yes", ...}
  add column if not exists setup jsonb not null default '{}' check (length(setup::text) <= 400),
  add column if not exists heard text check (length(heard) <= 40),
  -- the screen they are on, and one more with every change, so a second window knows it is behind
  add column if not exists step text not null default 'you' check (length(step) <= 12),
  add column if not exists rev integer not null default 0,
  -- SHA-256 of what a browser holds. The application's own browser, the one the link was opened on, and the link.
  add column if not exists owner_hash text,
  add column if not exists guest_hash text,
  add column if not exists link_hash text,
  add column if not exists link_until timestamptz,
  -- round two: the teaching call
  add column if not exists call_times timestamptz[] check (cardinality(call_times) <= 12),
  add column if not exists call_join text check (length(call_join) <= 500),
  add column if not exists call_at timestamptz,
  add column if not exists call_held_at timestamptz,
  add column if not exists call_card_at timestamptz,
  add column if not exists interview_why text not null default '' check (length(interview_why) <= 4000),
  add column if not exists interview_student text not null default '' check (length(interview_student) <= 4000),
  add column if not exists through_at timestamptz,
  -- round three: the exam
  add column if not exists exam_times timestamptz[] check (cardinality(exam_times) <= 12),
  add column if not exists exam_join text check (length(exam_join) <= 500),
  add column if not exists exam_at timestamptz,
  add column if not exists exam_held_at timestamptz,
  add column if not exists exam_card_at timestamptz,
  add column if not exists exam_score smallint check (exam_score between 400 and 1600 and exam_score % 10 = 0),
  add column if not exists decide_by date,
  -- when the videos, the score report and the resume were deleted because their time was over
  add column if not exists files_gone_at timestamptz;

create unique index if not exists tutor_applications_owner_idx
  on public.tutor_applications (owner_hash) where owner_hash is not null;
create unique index if not exists tutor_applications_guest_idx
  on public.tutor_applications (guest_hash) where guest_hash is not null;
create unique index if not exists tutor_applications_link_idx
  on public.tutor_applications (link_hash) where link_hash is not null;

-- one more place to stand: 'exam'
alter table public.tutor_applications drop constraint if exists tutor_applications_status_check;
alter table public.tutor_applications add constraint tutor_applications_status_check
  check (status in ('started', 'new', 'call', 'exam', 'accepted', 'declined'));
