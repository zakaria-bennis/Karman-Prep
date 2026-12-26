-- Undo 20261224090100_tutor_applications.sql. Deploy the older code first: /teach writes here. Every application is
-- lost, so save the table before. The private bucket stays: a bucket that holds files cannot be dropped from SQL, and
-- without the policy and the code nothing reaches it. Empty and remove it by hand in the Supabase dashboard.
drop policy if exists "tutor_applications_service_all" on storage.objects;
drop table if exists public.tutor_applications;
