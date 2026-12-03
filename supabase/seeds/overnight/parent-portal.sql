-- Parent portal (2026-11-29 night): Rachel Johnson (dev_seed_parent_maya) also follows Sofia Garcia,
-- the cohort student, so the portal's switch between two children can be tried; and a short chat
-- between Maya and her tutor David, so the tutor chat a parent reads has something in it.
-- Re-runnable. Local only.
insert into public.parent_student_links (parent_user_id, student_user_id)
select p.id, s.id
from public.users p, public.users s
where p.clerk_id = 'dev_seed_parent_maya' and s.clerk_id = 'dev_seed_student_cohort'
on conflict do nothing;

insert into public.direct_messages (id, sender_id, recipient_id, content, moderation_status, created_at)
select v.id::uuid, (select id from public.users where clerk_id = v.sender),
       (select id from public.users where clerk_id = v.recipient), v.content, 'approved', now() - v.ago::interval
from (values
  ('6d1f0a52-9a43-4c1e-8f0b-000000000001', 'dev_seed_student_private', 'dev_seed_tutor_david',
   'Hi David, I finished the transitions set. Can we go over the two I missed on Thursday?', '2 days 3 hours'),
  ('6d1f0a52-9a43-4c1e-8f0b-000000000002', 'dev_seed_tutor_david', 'dev_seed_student_private',
   'Great work. Yes, we will start with those. Try the Daily 10 before then too.', '2 days 2 hours'),
  ('6d1f0a52-9a43-4c1e-8f0b-000000000003', 'dev_seed_student_private', 'dev_seed_tutor_david',
   'Will do, thanks!', '2 days 1 hour')
) as v(id, sender, recipient, content, ago)
on conflict (id) do nothing;
